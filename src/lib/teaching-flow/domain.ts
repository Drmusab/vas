import { previewOrigin } from '../types/production.ts';
import type {
  Action,
  Draft,
  Finding,
  FlowData,
  Handoff,
  Proposal,
  Review,
  Reviewed,
  Unit,
  Variant,
} from './models.ts';
export const copy = <T>(v: T): T => structuredClone(v);
export function restoreDraft(data: FlowData, snapshot: Draft) {
  const revision = data.draft.revision + 1;
  data.draft = copy(snapshot);
  data.draft.revision = revision;
}
export function timed(d: Draft) {
  let startMs = 0;
  return d.units.map((u) => {
    const row = {
      ...u,
      startMs,
      endMs: startMs + Math.max(0, Number.isFinite(u.durationMs) ? u.durationMs : 0),
    };
    startMs = row.endMs;
    return row;
  });
}
export function move<T extends { id: string }>(items: T[], id: string, delta: number) {
  const i = items.findIndex((x) => x.id === id),
    j = i + delta;
  if (i < 0 || j < 0 || j >= items.length) return false;
  [items[i], items[j]] = [items[j], items[i]];
  return true;
}
export function touch(d: Draft, u?: Reviewed) {
  d.revision++;
  if (u) u.revision++;
}
export function cyclic(d: Pick<Draft, 'dependencies'>) {
  const visiting = new Set<string>(),
    seen = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (seen.has(id)) return false;
    visiting.add(id);
    if (d.dependencies.filter((e) => e.from === id).some((e) => visit(e.to))) return true;
    visiting.delete(id);
    seen.add(id);
    return false;
  };
  return d.dependencies.some((e) => visit(e.from));
}
export function required(d: Draft, u: Unit) {
  const all = new Set(u.requires),
    visited = new Set<string>();
  const parents = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    for (const e of d.dependencies.filter((e) => e.to === id)) {
      all.add(e.from);
      parents(e.from);
    }
  };
  [...u.introduces, ...u.requires].forEach(parents);
  return [...all];
}
export function deferred(d: Draft, c: string, u: Unit) {
  const i = d.units.findIndex((x) => x.id === u.id);
  return d.deferrals.some(
    (x) =>
      x.conceptId === c &&
      x.rationale.trim() &&
      d.units.findIndex((y) => y.id === x.from) >= 0 &&
      d.units.findIndex((y) => y.id === x.from) <= i &&
      d.units.findIndex((y) => y.id === x.to) > i &&
      d.units.find((y) => y.id === x.to)?.explains.includes(c),
  );
}
export function missing(d: Draft, u: Unit) {
  const prior = d.units.slice(
    0,
    d.units.findIndex((x) => x.id === u.id),
  );
  return required(d, u).filter(
    (c) =>
      !d.lens.known.includes(c) &&
      !prior.some((x) => x.explains.includes(c)) &&
      !u.explains.includes(c) &&
      !deferred(d, c, u),
  );
}
export function debt(d: Draft) {
  const units = timed(d);
  return d.concepts.flatMap((c) => {
    const first = units.find((u) => [...u.mentions, ...u.requires, ...u.introduces].includes(c.id));
    if (!first || d.lens.known.includes(c.id)) return [];
    const explanation = units.find((u) => u.explains.includes(c.id));
    const plan = d.deferrals.find(
      (x) =>
        x.conceptId === c.id &&
        x.from === first.id &&
        x.to === explanation?.id &&
        x.rationale.trim(),
    );
    const status =
      explanation && explanation.startMs <= first.startMs
        ? 'Resolved'
        : !explanation
          ? 'Unresolved'
          : plan
            ? plan.accepted
              ? 'Acceptable Delay'
              : 'Planned Deferral'
            : 'Needs Review';
    return [
      {
        concept: c,
        first,
        explanation,
        plan,
        status,
        distanceMs: explanation ? Math.max(0, explanation.startMs - first.startMs) : null,
      },
    ];
  });
}
export function density(d: Draft, u: Unit) {
  if (
    u.terms === null ||
    !Number.isFinite(u.terms) ||
    u.terms < 0 ||
    u.durationMs <= 0 ||
    !Number.isFinite(u.durationMs)
  )
    return {
      level: 'Unknown',
      points: 0,
      reasons: ['No usable term annotation or duration.'],
      rate: 0,
    };
  const rate = u.terms / (u.durationMs / 60000);
  const parts = [
    [rate > 5 ? 2 : rate > 2 ? 1 : 0, 'Annotated terms/min: ' + rate.toFixed(1)],
    [Math.min(2, missing(d, u).length), 'Unmet prerequisites: ' + missing(d, u).length],
    [u.visualDemand > 2 ? 1 : 0, 'Simultaneous visual elements: ' + u.visualDemand],
    [
      u.function === 'Core Explanation' && u.durationMs > 120000 ? 1 : 0,
      'Continuous explanation over 120s: ' +
        (u.function === 'Core Explanation' && u.durationMs > 120000 ? 'yes' : 'no'),
    ],
  ] as const;
  const points = parts.reduce((s, p) => s + p[0], 0);
  return {
    level: points >= 4 ? 'Elevated' : points >= 2 ? 'Moderate' : 'Low',
    points,
    rate,
    reasons: parts.map((p) => p[1] + ' (+' + p[0] + ')'),
  };
}
export function coverage(d: Draft, sources?: FlowData['sources']) {
  const mapped = d.objectives.filter((o) =>
    o.unitIds.some((id) => d.units.some((u) => u.id === id)),
  ).length;
  const needs = d.units.flatMap((u) => required(d, u)),
    unmet = d.units.flatMap((u) => missing(d, u));
  const visuals = d.units.filter((u) => u.visualRequired);
  const checks = d.objectives.filter((o) => o.requiresCheck);
  return {
    objectives: [mapped, d.objectives.length],
    prerequisites: [needs.length - unmet.length, needs.length],
    visuals: [
      visuals.filter(
        (u) =>
          u.visual.trim() &&
          u.visualRef &&
          (!sources || sources[u.visualRef]?.available) &&
          Math.abs(u.visualOffsetMs) <= 2000 &&
          !u.unexplainedVisual,
      ).length,
      visuals.length,
    ],
    checks: [
      checks.filter((o) =>
        d.checks.some(
          (c) =>
            c.objectiveId === o.id &&
            d.units.some((u) => u.id === c.unitId) &&
            c.prompt.trim() &&
            c.reasoning.trim(),
        ),
      ).length,
      checks.length,
    ],
  };
}
export function freshness(data: FlowData, r: Reviewed) {
  const refs = Object.entries(r.refs);
  if (!refs.length) return 'Unlinked';
  if (
    refs.some(
      ([id]) =>
        !data.sources[id]?.available ||
        data.sources[id].workspaceId !== data.workspaceId ||
        data.sources[id].assetId !== data.assetId,
    )
  )
    return 'Broken reference';
  if (refs.some(([id, v]) => data.sources[id].revision !== v)) return 'Source changed';
  if (r.reviewedRevision !== data.draft.revision) return 'Sequence changed';
  return 'Current';
}
export function review(data: FlowData): Finding[] {
  const d = data.draft,
    found: Finding[] = [];
  const add = (
    rule: string,
    targetId: string,
    unitId: string,
    conceptId: string,
    severity: Finding['severity'],
    text: string,
    basis: string,
    suggestion: string,
  ) => {
    const id = rule + ':' + targetId + ':' + conceptId;
    found.push({
      id,
      rule,
      targetId,
      unitId,
      conceptId,
      severity,
      text,
      basis,
      suggestion,
      fingerprint: JSON.stringify([
        text,
        basis,
        d.lens,
        unitId ? d.units.find((u) => u.id === unitId)?.revision : 0,
      ]),
    });
  };
  if (d.mode === 'Instructional Design' && !d.objectives.length)
    add(
      'TF01',
      'flow',
      '',
      '',
      'Review',
      'No learning objectives',
      'Instructional Design mode.',
      'Add an intended outcome.',
    );
  for (const o of d.objectives) {
    const linked = d.units.filter((u) => o.unitIds.includes(u.id));
    if (!linked.length)
      add(
        'TF02',
        o.id,
        '',
        '',
        'Review',
        'Unmapped objective: ' + o.title,
        '0 valid linked units.',
        'Map a unit to this objective.',
      );
    if (
      o.requiresExample &&
      !linked.some((u) =>
        ['Worked Example', 'Demonstration', 'Guided Practice'].includes(u.function),
      )
    )
      add(
        'TF05',
        o.id,
        linked[0]?.id ?? '',
        '',
        'Review',
        'Required example is missing',
        o.title + ' requires an example.',
        'Link or plan a worked example.',
      );
    if (
      o.requiresCheck &&
      !d.checks.some(
        (c) =>
          c.objectiveId === o.id &&
          d.units.some((u) => u.id === c.unitId) &&
          c.prompt.trim() &&
          c.reasoning.trim(),
      )
    )
      add(
        'TF06',
        o.id,
        linked[0]?.id ?? '',
        '',
        'Review',
        'Required comprehension check is missing',
        o.title + ' requires a check with expected reasoning.',
        'Draft a checkpoint.',
      );
  }
  if (cyclic(d))
    add(
      'TF04',
      'dependencies',
      '',
      '',
      'Blocking',
      'Circular prerequisite dependency',
      'Directed prerequisite graph contains a cycle.',
      'Remove or revise a prerequisite edge.',
    );
  for (const e of d.dependencies)
    if (
      !d.concepts.some((c) => c.id === e.from) ||
      !d.concepts.some((c) => c.id === e.to) ||
      !e.rationale.trim()
    )
      add(
        'TF03',
        e.from + '-' + e.to,
        '',
        '',
        'Blocking',
        'Invalid prerequisite reference',
        'Missing concept or edge rationale.',
        'Repair the dependency.',
      );
  for (const u of d.units) {
    for (const c of missing(d, u))
      add(
        'TF03',
        u.id,
        u.id,
        c,
        'Review',
        'Prerequisite needs explanation',
        d.concepts.find((x) => x.id === c)?.title +
          ' is not known, explained earlier, or deliberately deferred.',
        'Define the prerequisite in this unit or earlier.',
      );
    if (!Number.isFinite(u.durationMs) || u.durationMs <= 0)
      add(
        'TF10',
        u.id,
        u.id,
        '',
        'Blocking',
        'Invalid planned duration',
        String(u.durationMs) + 'ms.',
        'Enter a positive finite duration.',
      );
    const f = freshness(data, u);
    if (f === 'Broken reference' || f === 'Unlinked' || f === 'Source changed')
      add(
        'TF11',
        u.id,
        u.id,
        '',
        f === 'Broken reference' ? 'Blocking' : 'Review',
        f,
        JSON.stringify(u.refs) +
          ' → ' +
          Object.keys(u.refs)
            .map((id) => id + ' r' + (data.sources[id]?.revision ?? '?'))
            .join(', '),
        'Inspect sources and explicitly revalidate.',
      );
    const v = coverage({ ...d, units: [u] }).visuals;
    if (
      u.visualRequired &&
      (!u.visual.trim() || !u.visualRef || !data.sources[u.visualRef]?.available)
    )
      add(
        'TF09',
        u.id,
        u.id,
        '',
        'Review',
        'Visual explanation needs a plan',
        'Visual required; description or available source reference missing.',
        'Propose a visual treatment.',
      );
    if (
      u.visual.trim() &&
      (Math.abs(u.visualOffsetMs) > 2000 || u.redundantText || u.unexplainedVisual)
    )
      add(
        'TF09-channel',
        u.id,
        u.id,
        '',
        'Advisory',
        'Dual-channel annotation needs review',
        'Offset ' +
          u.visualOffsetMs +
          'ms; redundant text ' +
          u.redundantText +
          '; unexplained visual ' +
          u.unexplainedVisual +
          '; planned coverage ' +
          v.join('/'),
        'Inspect timing and visual relevance.',
      );
    const pressure = density(d, u);
    if (pressure.level === 'Elevated')
      add(
        'TF15',
        u.id,
        u.id,
        '',
        'Advisory',
        'Elevated annotated information density',
        pressure.reasons.join('; '),
        'Consider segmenting or pre-training.',
      );
    if (
      u.status === 'Approved' &&
      (u.reviewedRevision !== d.revision ||
        !data.decisions.some((x) => x.targetId === u.id && x.to === 'Approved'))
    )
      add(
        'TF12',
        u.id,
        u.id,
        '',
        'Review',
        'Unit approval needs revalidation',
        'Approval is tied to an earlier sequence or has no decision record.',
        'Reopen the unit for review.',
      );
  }
  for (const row of debt(d))
    if (['Unresolved', 'Needs Review'].includes(row.status))
      add(
        'TF07',
        row.concept.id,
        row.first.id,
        row.concept.id,
        'Review',
        'Knowledge debt: ' + row.status,
        row.concept.title +
          ' first mentioned at ' +
          row.first.startMs +
          'ms; explanation ' +
          (row.explanation?.startMs ?? 'unassigned'),
        'Explain the concept or document a deliberate deferral.',
      );
  for (const m of d.misconceptions)
    if (m.status === 'Open' || m.status === 'Draft accepted')
      add(
        'TF08',
        m.id,
        m.unitId,
        '',
        m.severity,
        'Misconception annotation: ' + m.category,
        m.original + ' — ' + m.rationale,
        'Review the proposed clarification.',
      );
  for (const p of data.proposals) {
    if (
      p.status === 'Approved' &&
      !data.decisions.some((x) => x.targetId === p.id && x.to === 'Approved')
    )
      add(
        'TF12',
        p.id,
        '',
        '',
        'Blocking',
        'Approval has no decision record',
        p.id,
        'Reopen and record a human review.',
      );
    if (
      !p.request.trim() ||
      !p.rationale.trim() ||
      !p.unitIds.length ||
      p.unitIds.some((id) => !d.units.some((u) => u.id === id))
    )
      add(
        'TF13',
        p.id,
        '',
        '',
        'Review',
        'Incomplete handoff proposal',
        p.id + ' requires request, rationale and valid units.',
        'Complete the proposal before review.',
      );
  }
  return found;
}
export function activeFindings(data: FlowData) {
  return review(data).filter(
    (f) =>
      !data.findingReviews.some(
        (r) => r.findingId === f.id && r.fingerprint === f.fingerprint && r.status === 'Dismissed',
      ),
  );
}
export function applyAction(d: Draft, a: Action) {
  if (a.kind === 'flow') {
    const replacement = copy(a.draft);
    replacement.revision = d.revision;
    Object.assign(d, replacement);
  } else if (a.kind === 'clarify') {
    const m = d.misconceptions.find((x) => x.id === a.id);
    if (m) {
      m.clarification = a.text;
      m.status = 'Reviewed';
      m.reviewNote = 'Clarification adopted locally after proposal review.';
    }
  } else {
    const u = d.units.find((x) => x.id === a.unitId);
    if (!u) throw Error('The teaching unit is unavailable.');
    if (a.kind === 'define') {
      u.introduces = [...new Set([...u.introduces, a.conceptId])];
      u.explains = [...new Set([...u.explains, a.conceptId])];
    }
    if (a.kind === 'visual') {
      u.visual = a.text;
      u.visualRef = Object.keys(u.refs)[0] ?? '';
      u.unexplainedVisual = false;
      u.visualOffsetMs = 0;
    }
    if (a.kind === 'note') u.notes = a.text;
    if (a.kind === 'checkpoint')
      d.checks.push({
        id: 'check-' + (d.checks.length + 1) + '-' + d.revision,
        title: 'Explain the decision',
        type: 'Explain back',
        objectiveId: a.objectiveId,
        unitId: u.id,
        concepts: [...u.requires],
        prompt: 'Explain the decision and one condition that would change it.',
        reasoning: 'Identify the constraint, justify the decision, and state a limit.',
        feedback: 'Review the reasoning and revisit the explanation if a constraint is missing.',
        status: 'Draft',
        revision: 1,
        reviewedRevision: d.revision + 1,
        refs: copy(u.refs),
      });
    u.revision++;
  }
  d.revision++;
}
export function propose(
  data: FlowData,
  title: string,
  unitIds: string[],
  action: Action,
  request: string,
  rationale: string,
  origin = 'Manual',
): Proposal {
  const refs = Object.assign(
    {},
    ...data.draft.units.filter((u) => unitIds.includes(u.id)).map((u) => u.refs),
  ) as Record<string, number>;
  const p: Proposal = {
    id: 'TF-P' + ++data.serial,
    title,
    unitIds,
    findingIds: [],
    destination: 'Script',
    request,
    rationale,
    baseRevision: data.draft.revision,
    action,
    origin,
    status: 'Draft',
    revision: 1,
    reviewedRevision: data.draft.revision,
    refs,
  };
  data.proposals.push(p);
  return p;
}
export function proposalFresh(data: FlowData, p: Proposal) {
  return (
    freshness(data, p) === 'Current' &&
    (p.appliedRevision === data.draft.revision || p.baseRevision === data.draft.revision)
  );
}
export function blockers(
  data: FlowData,
  kind: 'unit' | 'objective' | 'check' | 'proposal',
  r: Reviewed,
) {
  const issues: string[] = [];
  if (freshness(data, r) !== 'Current')
    issues.push('References and sequence must be current. Revalidate after inspection.');
  if (kind === 'proposal') {
    const p = r as Proposal;
    if (!proposalFresh(data, p))
      issues.push('Proposal was prepared against another sequence revision.');
    if (
      !p.request.trim() ||
      !p.rationale.trim() ||
      !p.unitIds.length ||
      p.unitIds.some((id) => !data.draft.units.some((u) => u.id === id))
    )
      issues.push('A complete request, rationale and valid units are required.');
  }
  if (kind === 'check') {
    const c = data.draft.checks.find((c) => c.id === r.id);
    if (
      !c?.prompt.trim() ||
      !c.reasoning.trim() ||
      !data.draft.units.some((u) => u.id === c.unitId)
    )
      issues.push('Check needs a prompt, expected reasoning and a valid unit.');
  }
  const ids =
    kind === 'proposal'
      ? (r as Proposal).unitIds
      : kind === 'unit'
        ? [r.id]
        : kind === 'objective'
          ? (data.draft.objectives.find((o) => o.id === r.id)?.unitIds ?? [])
          : [data.draft.checks.find((c) => c.id === r.id)?.unitId ?? ''];
  for (const f of activeFindings(data).filter(
    (f) => f.severity === 'Blocking' && (!f.unitId || ids.includes(f.unitId)),
  ))
    issues.push(f.text);
  return [...new Set(issues)];
}
export function decide(
  data: FlowData,
  kind: 'unit' | 'objective' | 'check' | 'proposal',
  r: Reviewed,
  to: Review,
  reason: string,
) {
  const allowed: Record<Review, Review[]> = {
    Draft: ['Needs Review'],
    'Needs Review': ['Approved', 'Rejected'],
    Approved: ['Needs Review'],
    Rejected: ['Needs Review'],
  };
  if (!allowed[r.status].includes(to))
    throw Error('Reopen for review before changing this decision.');
  if (!reason.trim()) throw Error('Enter a review rationale.');
  if (to === 'Approved') {
    const issues = blockers(data, kind, r);
    if (issues.length) throw Error(issues.join(' '));
  }
  data.decisions.push({
    id: 'TF-D' + ++data.serial,
    targetId: r.id,
    kind,
    from: r.status,
    to,
    reviewer: 'Local producer',
    rationale: reason,
    at: new Date().toISOString(),
    entityRevision: r.revision,
    flowRevision: data.draft.revision,
    refs: copy(r.refs),
  });
  r.status = to;
}
export function revalidate(data: FlowData, r: Reviewed) {
  if (
    !Object.keys(r.refs).length ||
    Object.keys(r.refs).some(
      (id) =>
        !data.sources[id]?.available ||
        data.sources[id].workspaceId !== data.workspaceId ||
        data.sources[id].assetId !== data.assetId,
    )
  )
    throw Error('Resolve missing or foreign references before revalidation.');
  const before = copy(r.refs);
  r.refs = Object.fromEntries(Object.keys(r.refs).map((id) => [id, data.sources[id].revision]));
  r.reviewedRevision = data.draft.revision;
  r.revision++;
  if ('baseRevision' in r) {
    (r as Proposal).baseRevision = data.draft.revision;
  }
  data.decisions.push({
    id: 'TF-D' + ++data.serial,
    targetId: r.id,
    kind: 'revalidation',
    from: r.status,
    to: r.status === 'Approved' ? 'Needs Review' : r.status,
    reviewer: 'Local producer',
    rationale:
      'Inspected current source snapshots and sequence. Previous capture: ' +
      JSON.stringify(before),
    at: new Date().toISOString(),
    entityRevision: r.revision,
    flowRevision: data.draft.revision,
    refs: copy(r.refs),
  });
  if (r.status === 'Approved') r.status = 'Needs Review';
}
export function applyProposal(data: FlowData, p: Proposal) {
  if (p.status !== 'Approved' || !proposalFresh(data, p) || p.appliedRevision)
    throw Error('An approved, current, unapplied proposal is required.');
  applyAction(data.draft, p.action);
  p.appliedRevision = data.draft.revision;
  p.reviewedRevision = data.draft.revision;
}
export function handoff(data: FlowData, p: Proposal): Handoff {
  if (p.status !== 'Approved' || blockers(data, 'proposal', p).length)
    throw Error('Approve a complete current proposal before preparing its handoff.');
  const h: Handoff = {
    id: 'TF-H' + ++data.serial,
    ...previewOrigin(
      { workspaceId: data.workspaceId, projectId: data.id },
      'teachingProposal',
      p.id,
      p.revision,
    ),
    proposalId: p.id,
    approvalDecisionId: data.decisions.findLast((x) => x.targetId === p.id && x.to === 'Approved')!
      .id,
    destination: p.destination,
    status: 'Preview Only — Not Sent',
    workspaceId: data.workspaceId,
    assetId: data.assetId,
    flowRevision: data.draft.revision,
    proposalRevision: p.revision,
    unitIds: copy(p.unitIds),
    refs: copy(p.refs),
    units: timed(data.draft)
      .filter((u) => p.unitIds.includes(u.id))
      .map(({ startMs, endMs, ...u }) => ({ ...copy(u), planned: { startMs, endMs } })),
    request: p.request,
    rationale: p.rationale,
    dependencies: copy(data.draft.dependencies),
    concerns: activeFindings(data)
      .filter((f) => !f.unitId || p.unitIds.includes(f.unitId))
      .map((f) => f.id + ': ' + f.text),
    createdAt: new Date().toISOString(),
  };
  data.handoffs.push(h);
  return h;
}
export function handoffStale(data: FlowData, h: Handoff) {
  return (
    data.proposals.find((p) => p.id === h.proposalId)?.status !== 'Approved' ||
    data.decisions.findLast((x) => x.targetId === h.proposalId && x.to === 'Approved')?.id !==
      h.approvalDecisionId ||
    h.flowRevision !== data.draft.revision ||
    Object.entries(h.refs).some(
      ([id, v]) => !data.sources[id]?.available || data.sources[id].revision !== v,
    ) ||
    data.proposals.find((p) => p.id === h.proposalId)?.revision !== h.proposalRevision
  );
}
export function variant(data: FlowData, preset: string): Variant {
  const d = copy(data.draft);
  if (preset === 'Example first')
    move(d.units, d.units.find((u) => u.function === 'Worked Example')?.id ?? '', -1);
  if (preset === 'Definition first') {
    const c = d.concepts.find((c) => c.id === 'authority');
    if (c) {
      d.units[0].introduces.push(c.id);
      d.units[0].explains.push(c.id);
    }
  }
  if (preset === 'Segmented explanation') {
    const u = d.units.find((u) => u.function === 'Core Explanation');
    if (u && u.durationMs >= 2000) {
      const i = d.units.indexOf(u);
      const next = copy(u);
      next.id = u.id + '-part2';
      let part = 2;
      while (d.units.some((unit) => unit.id === next.id)) next.id = u.id + '-part' + ++part;
      next.title += ' · application';
      next.function = 'Recap';
      next.durationMs = Math.floor(u.durationMs / 2);
      u.durationMs -= next.durationMs;
      next.introduces = [];
      next.explains = [];
      next.terms = 1;
      d.units.splice(i + 1, 0, next);
    }
  }
  if (preset === 'Visual first')
    d.units
      .filter((u) => u.visualRequired)
      .forEach((u) => {
        u.visual = 'Stepwise diagram with labels introduced alongside narration.';
        u.visualRef = Object.keys(u.refs)[0] ?? '';
        u.redundantText = false;
        u.visualOffsetMs = 0;
      });
  if (preset === 'Add checkpoint') {
    const u = d.units[2];
    if (u)
      applyAction(d, {
        kind: 'checkpoint',
        unitId: u.id,
        objectiveId: d.objectives.find((o) => o.requiresCheck)?.id ?? '',
      });
  }
  return {
    baseRevision: data.draft.revision,
    draft: d,
    name: preset,
    rationale: '',
    preferred: '',
  };
}
export function metrics(d: Draft) {
  return {
    duration: timed(d).at(-1)?.endMs ?? 0,
    coverage: coverage(d),
    unmet: d.units.reduce((s, u) => s + missing(d, u).length, 0),
    elevated: d.units.filter((u) => density(d, u).level === 'Elevated').length,
    visualRequests: d.units.filter((u) => u.visualRequired).length,
    missingVisuals: d.units.filter((u) => u.visualRequired && !u.visual.trim()).length,
  };
}
