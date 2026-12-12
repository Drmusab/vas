import {
  fields,
  readField,
  type Plan,
  type Shot,
  type Source,
  type Finding,
  type Coverage,
} from './models.ts';

export function sourceStatus(s: Shot['anchors'][number], sources: Source[]) {
  const current = sources.find((r) => r.id === s.id && r.kind === s.kind);
  return !current?.available ? 'Missing' : current.version !== s.version ? 'Stale' : 'Current';
}
export function findings(plan: Plan, s: Shot, sources: Source[]): Finding[] {
  const out: Finding[] = [];
  const add = (
    rule: string,
    severity: Finding['severity'],
    condition: string,
    action: string,
    ref = '',
  ) => out.push({ shot: s.id, rule, severity, condition, action, ref });
  if (!s.description.trim() || !s.intent.trim())
    add(
      'identity.intent',
      'Warning',
      'Editorial purpose or description missing',
      'Describe the intended visual.',
    );
  if (!plan.scenes.some((sc) => sc.id === s.scene))
    add('identity.scene', 'Blocker', 'Editorial scene missing', 'Assign a valid scene.', s.scene);
  if (
    !s.number.trim() ||
    plan.shots.some(
      (other) => other.id !== s.id && other.scene === s.scene && other.number === s.number,
    )
  )
    add(
      'identity.number',
      'Warning',
      'Missing or duplicate shot number',
      'Assign a unique number within the scene.',
      s.number,
    );
  if (!Number.isFinite(s.ms) || s.ms < 250 || s.ms > 3600000)
    add('timing.screen', 'Warning', 'Invalid screen duration', 'Enter 0.25 to 3,600 seconds.');
  for (const f of fields[s.spec.kind])
    if (!readField(s.spec, f).trim())
      add(
        'spec.' + f,
        'Warning',
        f + ' missing',
        'Complete the ' + s.spec.kind + ' specification.',
        f,
      );
  if (!s.setup.trim())
    add('spec.setup', 'Warning', 'Production setup unassigned', 'Assign a setup or pipeline.');
  for (const kind of ['Storyboard', 'Script'])
    if (!s.anchors.some((a) => a.kind === kind))
      add(
        'anchor.' + kind,
        'Warning',
        'No ' + kind + ' reference',
        'Attach a current ' + kind + ' reference.',
      );
  for (const a of s.anchors) {
    const state = sourceStatus(a, sources);
    if (state !== 'Current')
      add(
        'source.' + state,
        state === 'Missing' ? 'Blocker' : 'Review',
        a.kind + ' ' + state.toLowerCase() + ' · ' + a.id,
        'Inspect the captured and current revisions.',
        a.id,
      );
  }
  for (const k of ['Asset', 'Resource', 'Rights', 'Feasibility'])
    if (!s.requirements.some((r) => r.kind === k))
      add(
        'requirement.absent',
        'Warning',
        k + ' assessment missing',
        'Define this production requirement.',
        k,
      );
  for (const r of s.requirements) {
    if (r.state === 'Available') continue;
    if (r.state === 'Not required' && !(s.spec.kind === 'Archive / stock' && r.kind === 'Rights'))
      continue;
    add(
      'requirement.' + r.kind,
      r.state === 'Missing' || (r.kind === 'Rights' && r.state !== 'Unknown')
        ? 'Blocker'
        : 'Warning',
      r.label + ' · ' + r.state,
      'Review the requirement or choose a viable alternate route.',
      r.id,
    );
  }
  for (const id of s.depends) {
    const d = plan.shots.find((x) => x.id === id);
    if (!d || d.execution === 'Cancelled')
      add(
        'prerequisite.invalid',
        'Blocker',
        'Unavailable prerequisite ' + id,
        'Choose a replacement prerequisite.',
        id,
      );
  }
  if (s.execution === 'Cancelled')
    add(
      'execution.cancelled',
      'Blocker',
      'Shot cancelled',
      'Reopen execution or assign alternate coverage.',
    );
  if (s.execution === 'Needs rework')
    add(
      'execution.rework',
      'Review',
      'Execution needs rework',
      'Inspect the receipt and revise the specification.',
    );
  if (s.review === 'Rejected')
    add('review.rejected', 'Blocker', 'Specification rejected', 'Revise and request review.');
  else if (s.review !== 'Approved')
    add(
      'review.pending',
      'Review',
      'Editorial approval pending',
      'Record a specification decision.',
    );
  if (s.critical && !s.fallback.trim())
    add(
      'critical.fallback',
      'Warning',
      'Critical shot has no fallback',
      'Define an alternative that preserves its purpose.',
    );
  if (s.critical && !s.why.trim())
    add(
      'critical.reason',
      'Warning',
      'Critical protection lacks rationale',
      'Document the narrative or coverage risk.',
    );
  if (
    s.priority === 'Essential' &&
    !plan.coverage.some(
      (c) =>
        c.scene === s.scene && c.state !== 'Intentionally omitted' && c.eligible.includes(s.id),
    )
  )
    add(
      'coverage.unassigned',
      'Warning',
      'Essential shot has no coverage assignment',
      'Link a coverage requirement or document a deliberate exception.',
    );
  return out;
}
export function exceptionFor(plan: Plan, s: Shot, f: Finding) {
  return (
    f.rule === 'coverage.unassigned' &&
    plan.decisions.some(
      (d) =>
        d.shot === s.id && d.shotRevision === s.revision && d.after === 'Intentional ' + f.rule,
    )
  );
}
function classify(s: Shot, issues: Finding[]) {
  const state = issues.some((f) => f.severity === 'Blocker')
    ? 'Blocked'
    : issues.some((f) => f.rule === 'source.Stale')
      ? 'Stale'
      : !s.anchors.length && s.requirements.every((r) => r.state === 'Unknown')
        ? 'Unknown'
        : issues.length
          ? 'Incomplete'
          : 'Ready';
  return { state, issues };
}
export type Assessment = ReturnType<typeof classify>;

function assessor(plan: Plan, sources: Source[]) {
  const byId = new Map(plan.shots.map((s) => [s.id, s]));
  const memo = new Map<string, Assessment>();
  const visiting = new Set<string>();
  function inspect(s: Shot): Assessment {
    const known = memo.get(s.id);
    if (known) return known;
    const issues = findings(plan, s, sources).filter((f) => !exceptionFor(plan, s, f));
    visiting.add(s.id);
    for (const id of s.depends) {
      const dependency = byId.get(id);
      if (!dependency || dependency.execution === 'Cancelled') continue;
      const state = visiting.has(id) ? 'Blocked' : inspect(dependency).state;
      if (state !== 'Ready')
        issues.push({
          shot: s.id,
          ref: id,
          rule: 'prerequisite.readiness',
          severity: state === 'Blocked' ? 'Blocker' : 'Review',
          condition: 'Prerequisite ' + id + ' is ' + state.toLowerCase(),
          action: 'Review the prerequisite or select a feasible replacement.',
        });
    }
    visiting.delete(s.id);
    const result = classify(s, issues);
    memo.set(s.id, result);
    return result;
  }
  return inspect;
}
export function assess(plan: Plan, shot: Shot, sources: Source[]) {
  return assessor(plan, sources)(shot);
}
export function assessPlan(plan: Plan, sources: Source[]) {
  const inspect = assessor(plan, sources);
  return new Map(plan.shots.map((s) => [s.id, inspect(s)]));
}
export function coverageResult(c: Coverage, plan: Plan, checks: Map<string, Assessment>) {
  const ids = [...new Set(c.eligible)].filter((id) =>
    plan.shots.some(
      (s) => s.id === id && s.scene === c.scene && (c.method === 'Any' || s.spec.kind === c.method),
    ),
  );
  const states = ids.map((id) => checks.get(id)?.state);
  return c.state === 'Intentionally omitted' && c.reason.trim()
    ? 'Not applicable'
    : states.includes('Ready')
      ? 'Covered'
      : !ids.length
        ? 'Missing'
        : states.every((s) => s === 'Blocked')
          ? 'Blocked'
          : 'Partially covered';
}
export function validateDependencies(plan: Plan) {
  const visiting = new Set<string>(),
    done = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) throw Error('Shot prerequisites form a cycle.');
    if (done.has(id)) return;
    const s = plan.shots.find((s) => s.id === id);
    if (!s) throw Error('Unknown prerequisite ' + id);
    visiting.add(id);
    s.depends.forEach(visit);
    visiting.delete(id);
    done.add(id);
  }
  plan.shots.forEach((s) => visit(s.id));
}
export function setupGroups(plan: Plan) {
  const groups = new Map<
    string,
    { key: string; name: string; method: Shot['spec']['kind']; shots: Shot[]; reason: string }
  >();
  for (const s of plan.shots) {
    const kind = s.spec.kind;
    const compatible =
      kind === 'Live action'
        ? ['Camera setup', 'Lens', 'Lighting', 'Location', 'Blocking']
        : kind === 'Motion graphics'
          ? ['Motion style', 'Style reference', 'Delivery spec']
          : kind === 'Archive / stock'
            ? ['Rights reference', 'Delivery format']
            : kind === 'Screen capture'
              ? ['Application', 'Resolution']
              : kind === 'AI generation'
                ? ['Reference IDs', 'Consistency constraints']
                : [fields[kind][0]];
    const signature = compatible.map((f) => readField(s.spec, f).trim());
    const key = JSON.stringify([
      kind,
      s.setup,
      ...signature,
      !s.setup || signature.some((v) => !v) ? s.id : '',
    ]);
    const g = groups.get(key) ?? {
      key,
      name: s.setup || 'Unassigned',
      method: kind,
      shots: [],
      reason: compatible.map((f, i) => f + ' · ' + (signature[i] || 'unspecified')).join(' / '),
    };
    g.shots.push(s);
    groups.set(key, g);
  }
  return [...groups.values()];
}
export function proposeOrder(plan: Plan) {
  validateDependencies(plan);
  const groups = setupGroups(plan);
  const target = groups.flatMap((g) => g.shots);
  const result: string[] = [],
    done = new Set<string>();
  while (result.length < target.length) {
    const next = target.find((s) => !done.has(s.id) && s.depends.every((id) => done.has(id)));
    if (!next) throw Error('No valid execution order.');
    done.add(next.id);
    result.push(next.id);
  }
  return result;
}
