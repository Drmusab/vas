import {
  active,
  categories,
  connected,
  ends,
  sameScope,
  type Plan,
  type Requirement,
  type Deliverable,
  type WorkPackage,
  type Finding,
  type Node,
  type Conflict,
  type Proposal,
} from './models.ts';
export function cycles(p: Plan) {
  const successors = new Map<string, string[]>();
  for (const n of p.nodes) if (n.kind === 'Work package') successors.set(n.id, []);
  for (const l of p.links)
    if (l.kind === 'Dependency' && successors.has(l.to)) successors.get(l.from)?.push(l.to);
  const order = new Map<string, number>(),
    stack: string[] = [],
    onStack = new Set<string>(),
    result = new Set<string>();
  // Tarjan components distinguish members of a cycle from packages that only depend on it.
  function visit(id: string): number {
    const index = order.size;
    order.set(id, index);
    stack.push(id);
    onStack.add(id);
    let earliest = index;
    const nextIds = successors.get(id)!;
    for (const next of nextIds) {
      const seen = order.get(next);
      if (seen === undefined) earliest = Math.min(earliest, visit(next));
      else if (onStack.has(next)) earliest = Math.min(earliest, seen);
    }
    if (earliest === index) {
      const members: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        members.push(member);
      } while (member !== id);
      if (members.length > 1 || nextIds.includes(id)) for (const key of members) result.add(key);
    }
    return earliest;
  }
  for (const id of successors.keys()) if (!order.has(id)) visit(id);
  return result;
}
export function sourceHealth(p: Plan, origin: Requirement['origins'][number]) {
  if (origin.kind === 'manual')
    return origin.rationale.trim() && origin.author.trim()
      ? 'Manual rationale'
      : 'Missing rationale';
  const s = p.sources.find((s) => s.id === origin.source);
  return !s
    ? 'Missing source'
    : !sameScope(p, s)
      ? 'Outside scope'
      : s.revision !== origin.revision
        ? 'Stale'
        : 'Current';
}
export function impact(p: Plan, source: string) {
  const requirements = p.nodes
    .filter(
      (n): n is Requirement =>
        n.kind === 'Requirement' &&
        n.origins.some((o) => o.kind === 'external' && o.source === source),
    )
    .map((n) => n.id);
  const packages = [...new Set(requirements.flatMap((id) => connected(p, id, 'Assignment')))];
  const deliverables = [...new Set(requirements.flatMap((id) => connected(p, id, 'Satisfaction')))];
  return {
    requirements,
    packages,
    deliverables,
    criteria: p.criteria.filter((c) => deliverables.includes(c.deliverable)).map((c) => c.id),
  };
}
export function conflicts(p: Plan) {
  const list: Conflict[] = [];
  for (const d of p.nodes.filter((n) => n.kind === 'Deliverable')) {
    const ids = connected(p, d.id, 'Satisfaction', true);
    const rs = p.nodes.filter(
      (n): n is Requirement => n.kind === 'Requirement' && ids.includes(n.id) && active(n),
    );
    function add(
      rule: string,
      a: Requirement,
      b: Requirement,
      message: string,
      classification: string,
    ) {
      const records = [a.id, b.id].sort(),
        key = [rule, d.id, ...records].join('/');
      if (list.some((c) => c.key === key)) return;
      const basis = JSON.stringify([
        d.id,
        ...[a, b]
          .sort((x, y) => x.id.localeCompare(y.id))
          .map((r) => [r.id, r.policy, r.constraints, r.purpose]),
      ]);
      list.push({ key, basis, classification, message, records, deliverable: d.id });
    }
    for (const a of rs)
      for (const b of rs) {
        if (a.policy === 'Authentic archive' && b.policy === 'Synthetic reconstruction')
          add(
            'representation',
            a,
            b,
            'Historical evidence and synthetic reconstruction share one delivery variant.',
            'Potential semantic conflict',
          );
        for (const x of a.constraints)
          for (const y of b.constraints) {
            if (
              x.kind === 'Max seconds' &&
              y.kind === 'Required seconds' &&
              Number(y.text) > Number(x.text)
            )
              add(
                'duration',
                a,
                b,
                'Required screen time exceeds its maximum.',
                'Confirmed structural conflict',
              );
            if (
              a.id !== b.id &&
              x.kind === 'Resolution' &&
              y.kind === 'Resolution' &&
              x.text.trim().toLowerCase() !== y.text.trim().toLowerCase()
            )
              add(
                'resolution',
                a,
                b,
                'Two resolutions govern the same output variant.',
                'Confirmed structural conflict',
              );
          }
      }
  }
  return list;
}
export function disposition(p: Plan, key: string, basis: string) {
  return p.decisions.findLast((d) => d.key === key && d.basis === basis);
}
export function suggestions(p: Plan): Proposal[] {
  const result: Proposal[] = [];
  for (const d of p.nodes.filter((n): n is Deliverable => n.kind === 'Deliverable')) {
    const ids = connected(p, d.id, 'Satisfaction', true),
      rs = p.nodes.filter(
        (n): n is Requirement => n.kind === 'Requirement' && active(n) && ids.includes(n.id),
      );
    const origins = [
      ...new Set(
        rs.flatMap((r) => r.origins.flatMap((o) => (o.kind === 'external' ? [o.source] : []))),
      ),
    ];
    function propose(
      rule: string,
      title: string,
      rationale: string,
      policy: Requirement['policy'],
    ) {
      if (rs.some((r) => r.policy === policy)) return;
      result.push({
        id: rule + '/' + d.id,
        rule,
        title,
        rationale,
        sources: origins,
        target: d.id,
        package: connected(p, d.id, 'Ownership', true)[0] ?? '',
        policy,
        basis: JSON.stringify([d.output, d.accessible, origins, rs.map((r) => [r.id, r.policy])]),
        confidence: 'Explicit input match',
      });
    }
    if (
      d.output === 'Animation' &&
      origins.some((id) => p.sources.find((s) => s.id === id)?.role === 'Data-driven animation')
    )
      propose(
        'science.provenance',
        'Identify and cite the example data',
        'A data-driven Storyboard panel supplies an animation without a data provenance obligation.',
        'Data provenance',
      );
    if (d.output === 'Archive')
      propose(
        'archive.rights',
        'Document the archive clearance terms',
        'This archive delivery lacks a rights obligation.',
        'Archive clearance',
      );
    if (d.output === 'Synthetic reconstruction')
      propose(
        'synthetic.disclosure',
        'Label the synthetic reconstruction',
        'The synthetic output lacks a representation and disclosure requirement.',
        'Synthetic disclosure',
      );
    if (d.output === 'Voiceover')
      propose(
        'voice.language',
        'Specify language and pronunciation',
        'A voice master needs an explicit language brief.',
        'Pronunciation',
      );
    if (d.accessible)
      propose(
        'access.captions',
        'Specify the accessibility treatment',
        'Accessibility is declared for this output.',
        'Accessibility',
      );
  }
  return result;
}
export function analyze(p: Plan) {
  const findings: Finding[] = [],
    nodes = new Map(p.nodes.map((n) => [n.id, n]));
  const requirements = p.nodes.filter((n): n is Requirement => n.kind === 'Requirement'),
    packages = p.nodes.filter((n): n is WorkPackage => n.kind === 'Work package'),
    deliverables = p.nodes.filter((n): n is Deliverable => n.kind === 'Deliverable');
  const add = (
    rule: string,
    target: string,
    message: string,
    action: string,
    related: string[] = [],
    level: Finding['level'] = 'Blocker',
  ) =>
    findings.push({
      key: [rule, target, ...related].join('/'),
      rule,
      target,
      message,
      action,
      related,
      level,
    });
  for (const n of p.nodes) {
    if (!sameScope(p, n))
      add(
        'scope.entity',
        n.id,
        'Record belongs to another workspace, project, series or episode.',
        'Review the intended scope before adopting this record.',
      );
    if (!n.title.trim() || !n.purpose.trim())
      add(
        'spec.identity',
        n.id,
        'Title or purpose is missing.',
        'Define the expected obligation and why it exists.',
      );
  }
  const keys = new Set<string>();
  for (const l of p.links) {
    const k = [l.kind, l.from, l.to].join('/');
    if (keys.has(k))
      add('link.duplicate', l.from, 'Duplicate relationship.', 'Keep one justified link.', [l.to]);
    keys.add(k);
    const [a, b] = ends[l.kind];
    if (nodes.get(l.from)?.kind !== a || nodes.get(l.to)?.kind !== b) {
      const target = nodes.has(l.from) ? l.from : l.to;
      add(
        'link.invalid',
        target,
        'Missing or incompatible relationship endpoint.',
        'Correct the linked IDs.',
        [target === l.from ? l.to : l.from],
      );
    }
  }
  const cyclic = cycles(p);
  for (const id of cyclic)
    add(
      'package.cycle',
      id,
      'Circular work package dependency.',
      'Inspect and remove an invalid dependency.',
    );
  for (const r of requirements.filter(active)) {
    if (r.ownerSurface && r.ownerSurface !== 'Blueprint')
      add(
        'scope.owner',
        r.id,
        'Obligation belongs to ' + r.ownerSurface + '.',
        'Review the intended owner and retain only a Blueprint production specification.',
      );
    const assigned = connected(p, r.id, 'Assignment'),
      outs = connected(p, r.id, 'Satisfaction');
    if (
      assigned.length &&
      outs.some(
        (id) => !connected(p, id, 'Ownership', true).some((owner) => assigned.includes(owner)),
      )
    )
      add(
        'coverage.path',
        r.id,
        'Output ownership has no path through an assigned package.',
        'Justify an additional assignment or revise the coverage link.',
      );
    if (!categories.some((c) => c === r.category))
      add(
        'scope.category',
        r.id,
        'Category is outside Production Blueprint.',
        'Review module ownership.',
      );
    if (!r.origins.length)
      add(
        'source.absent',
        r.id,
        'Origin is missing.',
        'Link a source or provide a manual rationale.',
      );
    for (const o of r.origins) {
      const state = sourceHealth(p, o);
      if (!['Current', 'Manual rationale'].includes(state))
        add(
          'source.' + state,
          r.id,
          state,
          'Inspect the source and reassess this obligation.',
          o.kind === 'external' ? [o.source] : [],
        );
    }
    if (!connected(p, r.id, 'Assignment').length)
      add('requirement.unassigned', r.id, 'No owning work package.', 'Assign a package.');
    if (!connected(p, r.id, 'Satisfaction').length)
      add(
        'requirement.uncovered',
        r.id,
        'No satisfying deliverable.',
        'Link a deliverable contract.',
      );
    for (const c of r.constraints)
      if (
        !c.text.trim() ||
        (['Max seconds', 'Required seconds'].includes(c.kind) &&
          !(Number.isFinite(Number(c.text)) && Number(c.text) > 0))
      )
        add(
          'constraint.invalid',
          r.id,
          'Constraint has an invalid value.',
          'Enter a clear constraint or positive duration.',
          [c.id],
        );
  }
  for (const w of packages) {
    if (!w.scope.trim())
      add('package.scope', w.id, 'Package scope is empty.', 'Define its boundaries.');
    if (
      !connected(p, w.id, 'Assignment', true).some((id) => {
        const n = nodes.get(id);
        return n && active(n);
      })
    )
      add(
        'package.empty',
        w.id,
        w.exception || 'No active obligations.',
        'Assign requirements before compiling.',
      );
    if (!connected(p, w.id, 'Ownership').length)
      add('package.output', w.id, 'Package has no deliverables.', 'Assign an expected output.');
  }
  for (const d of deliverables) {
    if (
      !connected(p, d.id, 'Satisfaction', true).some((id) => {
        const n = nodes.get(id);
        return n && active(n);
      })
    )
      add(
        'deliverable.orphan',
        d.id,
        'Deliverable has no active requirement.',
        'Link a production obligation.',
      );
    if (!connected(p, d.id, 'Ownership', true).length)
      add(
        'deliverable.owner',
        d.id,
        'Output has no accountable package.',
        'Assign package ownership.',
      );
    if (!d.format.trim() || !d.spec.trim())
      add(
        'deliverable.spec',
        d.id,
        'Expected format or technical specification is missing.',
        'Complete the output contract.',
      );
    for (const i of d.inputs)
      if (!i.resolved || !i.label.trim())
        add(
          'input.unresolved',
          d.id,
          'Unresolved input · ' + i.label,
          'Specify the production input.',
          [i.id],
        );
    if (!p.criteria.some((c) => c.deliverable === d.id && c.required && c.description.trim()))
      add(
        'criteria.missing',
        d.id,
        'No required acceptance criterion.',
        'Define a verifiable condition.',
      );
  }
  for (const c of p.criteria)
    if (
      !nodes.has(c.deliverable) ||
      !c.description.trim() ||
      (['Passed', 'Failed'].includes(c.status) && !c.evidence.trim())
    )
      add(
        'criteria.invalid',
        c.deliverable,
        'Criterion lacks a definition or recorded evidence.',
        'Inspect the criterion and evidence.',
        [c.id],
      );
  const conflictsFound = conflicts(p);
  for (const c of conflictsFound) {
    const resolution = disposition(p, c.key, c.basis);
    if (!resolution || !['Intentional variation', 'Resolved'].includes(resolution.action))
      add(
        'conflict',
        c.deliverable,
        c.message,
        'Compare both requirements and record the editorial decision.',
        c.records,
      );
  }
  const candidates = suggestions(p);
  for (const s of candidates)
    if (!['Intentional omission', 'Rejected'].includes(disposition(p, s.id, s.basis)?.action ?? ''))
      add('gap.' + s.rule, s.target, s.rationale, 'Review the proposed obligation.', [], 'Review');
  for (const a of p.assumptions)
    if (
      !['Confirmed', 'Superseded'].includes(a.state) ||
      (a.state === 'Confirmed' && !a.evidence.trim())
    )
      for (const id of a.related)
        add(
          'assumption',
          id,
          a.statement,
          'Inspect the assumption and its evidence.',
          [a.id],
          'Review',
        );
  for (const r of requirements.filter(active)) {
    const match = requirements.find(
      (n) =>
        active(n) && n.id < r.id && n.title.trim().toLowerCase() === r.title.trim().toLowerCase(),
    );
    if (match)
      add(
        'duplicate.candidate',
        r.id,
        'Possible duplicate obligation · ' + match.id,
        'Compare scope and wording.',
        [match.id],
        'Review',
      );
  }
  const byTarget = new Map<string, Finding[]>();
  for (const f of findings) {
    const group = byTarget.get(f.target);
    if (group) group.push(f);
    else byTarget.set(f.target, [f]);
  }
  const issues = (id: string) => byTarget.get(id) ?? [],
    clean = (id: string) => !issues(id).some((f) => f.level === 'Blocker');
  const specification = (n: Node) =>
    issues(n.id).some((f) => f.rule === 'source.Stale')
      ? 'Stale'
      : !n.purpose.trim() && n.kind === 'Requirement' && !n.origins.length
        ? 'Unassessed'
        : clean(n.id)
          ? 'Complete'
          : 'Incomplete';
  function coverage(r: Requirement) {
    if (!active(r)) return 'Excluded with justification';
    const outs = connected(p, r.id, 'Satisfaction');
    if (issues(r.id).some((f) => f.rule.startsWith('source.') || f.rule.startsWith('scope.')))
      return 'Unverifiable';
    if (!outs.length) return 'Uncovered';
    return clean(r.id) && outs.every((id) => nodes.has(id) && clean(id))
      ? 'Covered'
      : 'Partially covered';
  }
  const eligible = requirements.filter(active);
  return {
    requirements,
    packages,
    deliverables,
    findings,
    issues,
    specification,
    coverage,
    conflicts: conflictsFound,
    candidates,
    counts: {
      eligible: eligible.length,
      covered: eligible.filter((r) => coverage(r) === 'Covered').length,
      deliverables: deliverables.length,
      complete: deliverables.filter((d) => clean(d.id)).length,
      withCriteria: deliverables.filter((d) =>
        p.criteria.some((c) => c.deliverable === d.id && c.required && c.description.trim()),
      ).length,
    },
  };
}
