import { studioSpec } from './catalog.ts';
import { ref } from '../types/production.ts';
import {
  evidenceIds,
  fingerprint,
  people,
  templates,
  unique,
  type Target,
  type Policy,
  type Inputs,
  type Rule,
  type Row,
  type Scope,
  type Probe,
  type Evaluation,
  type Finding,
  type Blocker,
  type Capabilities,
  type Waiver,
  type Authorization,
} from './models.ts';
const millis = (s: string) => Date.parse(s);
export function probe(c: Capabilities | null, deliverable: string): Probe {
  const findings: string[] = [];
  if (!c)
    return {
      revision: 'Unavailable',
      deliverable,
      findings: ['Studio capability snapshot missing'],
    };
  for (const field of ['media', 'assets', 'tracks', 'features'] as const)
    for (const need of studioSpec[field])
      if (!c[field].includes(need)) findings.push('Missing ' + field + ' · ' + need);
  for (const field of ['schema', 'audio', 'fps', 'height'] as const)
    if (c[field] !== studioSpec[field])
      findings.push('Incompatible ' + field + ' · requires ' + studioSpec[field]);
  if (!c.deliverables.includes(deliverable))
    findings.push('Unrecognized deliverable · ' + deliverable);
  return { revision: c.revision, deliverable, findings };
}
export function validateWaiver(w: Waiver, r: Rule, t: Target, p: Policy, key: string, at: string) {
  return (
    r.waivable &&
    r.criticality !== 'Hard stop' &&
    w.target === t.id &&
    w.rule === r.id &&
    w.policy === p.id &&
    w.version === p.version &&
    w.scope === r.scope &&
    w.evidenceKey === key &&
    !!w.rationale.trim() &&
    people.some((u) => u.id === w.reviewer && p.roles.includes(u.role)) &&
    millis(w.expires) > millis(at)
  );
}
function resolve(r: Rule, t: Target, p: Policy, i: Inputs, at: string, report: Probe | null): Row {
  const src = i.sources.find(
    (s) => s.project === t.project && s.module === r.module && s.entity === r.entity,
  );
  const all = i.receipts.filter(
    (e) =>
      e.project === t.project &&
      e.module === r.module &&
      e.entity === r.entity &&
      e.type === r.type &&
      e.category === r.category &&
      (e.provenance === 'Upstream fixture' ||
        e.provenance === 'Imported local manifest' ||
        (e.provenance === 'Local attestation' && r.method === 'Manual review')) &&
      e.scope === r.scope,
  );
  const material = src ? fingerprint(src) : 'Missing source';
  const current = all.filter((e) => e.revision === src?.revision && e.fingerprint === material);
  const valid = current.filter(
    (e) =>
      millis(e.verified) <= millis(at) &&
      millis(at) - millis(e.verified) < r.maxAgeHours * 3600000 &&
      (!e.expires || millis(e.expires) > millis(at)),
  );
  const cited = valid.length ? valid : current.length ? current : all;
  const row: Row = {
    rule: r,
    status: 'Missing',
    reason: 'Supply a matching receipt for ' + r.entity + '.',
    receiptIds: unique(cited.map((e) => e.id)),
    revision: src?.revision ?? 'Unavailable',
    verified:
      cited
        .map((e) => e.verified)
        .sort()
        .at(-1) ?? '',
    blocks: false,
    fingerprint: '',
  };
  if (!src) row.reason = 'The expected source snapshot is unavailable.';
  else if (all.length && !current.length) {
    row.status = 'Stale evidence';
    row.reason = 'Receipt revision or material fields differ from the current source.';
  } else if (current.length && !valid.length) {
    row.status = 'Stale evidence';
    row.reason = 'Receipt is expired, dated in the future or outside the policy freshness window.';
  } else if (valid.length) {
    const states = new Set(valid.map((e) => e.result));
    row.status = states.size > 1 ? 'Contradiction' : valid[0].result;
    row.reason =
      row.status === 'Contradiction'
        ? 'Applicable receipts disagree on this source revision.'
        : valid[0].detail;
  }
  if (r.method === 'Deterministic probe' && report?.findings.length) {
    row.status = row.status === 'Passed' ? 'Contradiction' : i.capabilities ? 'Failed' : 'Missing';
    row.reason = report.findings.join(' · ');
  }
  row.fingerprint = JSON.stringify([
    r.id,
    row.revision,
    material,
    row.status,
    cited.map((e) => [e.id, e.result, e.verified, e.expires, e.fingerprint]).sort(),
    r.method === 'Deterministic probe' ? report : null,
  ]);
  if (row.status !== 'Passed' && row.status !== 'Contradiction' && r.waivable) {
    const w = i.waivers.findLast((w) => validateWaiver(w, r, t, p, row.fingerprint, at));
    if (w) {
      row.status = 'Waived';
      row.waiver = w.id;
      row.reason += ' Scoped exception · ' + w.rationale;
    } else if (row.status === 'Not evaluated') {
      row.status = 'Waiver review';
      row.reason += ' · Explicit review required.';
    }
  }
  row.blocks = r.criticality !== 'Optional' && row.status !== 'Passed' && row.status !== 'Waived';
  return row;
}
export function scopeFor(t: Target, allowed: string[]): Scope {
  const yes = t.operations.filter((o) => allowed.includes(o.id)),
    no = t.operations.filter((o) => !allowed.includes(o.id));
  const included = unique(yes.flatMap((o) => o.scopes));
  return {
    allowed: unique(yes.map((o) => o.id)),
    prohibited: unique([...t.forbidden, ...no.map((o) => o.id)]),
    included,
    excluded: unique(no.flatMap((o) => o.scopes).filter((s) => !included.includes(s))),
  };
}
export function restrict(t: Target, e: Evaluation, ids: string[]): Scope {
  const permitted = unique(ids);
  if (
    !permitted.length ||
    permitted.some((id) => !e.scope.allowed.includes(id)) ||
    t.operations.some(
      (o) => permitted.includes(o.id) && o.depends.some((d) => !permitted.includes(d)),
    )
  )
    throw Error(
      'Select a nonempty independent subset of the eligible operations and their prerequisites.',
    );
  return scopeFor(t, permitted);
}
export function evaluate(
  t: Target,
  p: Policy | undefined,
  inputs: Inputs,
  at: string,
  expected = p?.version,
): Evaluation {
  const reasons: string[] = [];
  const e: Evaluation = {
    id: '',
    project: t.project,
    target: t.id,
    policy: p?.id ?? t.policyId,
    version: expected ?? 'Unavailable',
    at,
    outcome: 'Incomplete',
    rows: [],
    scope: scopeFor(t, []),
    contradictions: [],
    probe: null,
    key: '',
    reasons,
  };
  if (
    !p ||
    p.id !== t.policyId ||
    p.action !== t.action ||
    p.version !== expected ||
    !templates.some((name) => name === p.template) ||
    !Number.isFinite(millis(at)) ||
    !p.roles.length ||
    !p.validityHours ||
    new Set(p.rules.map((r) => r.id)).size !== p.rules.length
  ) {
    reasons.push('Unsupported target, policy revision, clock or approval configuration.');
    return e;
  }
  if (!p.rules.length || !t.operations.length) {
    e.outcome = 'Not evaluated';
    reasons.push('No applicable gate requirements or operations.');
    return e;
  }
  if (p.rules.some((r) => r.method === 'Deterministic probe'))
    e.probe = probe(inputs.capabilities, t.deliverables[0]);
  e.rows = p.rules.map((r) => resolve(r, t, p, inputs, at, e.probe));
  const common = e.rows.filter((r) => r.rule.scope === 'Gate' && r.blocks);
  const states = new Map<string, boolean>();
  function safe(id: string, path: Set<string>): boolean {
    if (states.has(id)) return states.get(id)!;
    const o = t.operations.find((o) => o.id === id);
    if (!o || !o.scopes.length || path.has(id)) return false;
    const blockedScope = e.rows.some((r) => r.blocks && o.scopes.includes(r.rule.scope));
    const allowed =
      !common.length &&
      !blockedScope &&
      !t.forbidden.includes(id) &&
      !t.forbidden.includes(o.label) &&
      o.requires.every((req) => {
        const r = e.rows.find((row) => row.rule.id === req);
        return !!r && !r.blocks;
      }) &&
      o.depends.every((d) => safe(d, new Set([...path, id])));
    states.set(id, allowed);
    return allowed;
  }
  const unbound = e.rows.filter(
    (r) =>
      r.blocks &&
      r.rule.scope !== 'Gate' &&
      !t.operations.some((o) => o.requires.includes(r.rule.id)),
  );
  const ambiguous =
    new Set(t.operations.map((o) => o.id)).size !== t.operations.length ||
    t.operations.some((o) => !o.id || !o.scopes.length);
  const available =
    unbound.length || ambiguous
      ? []
      : t.operations.filter((o) => safe(o.id, new Set())).map((o) => o.id);
  const waived = e.rows.some((r) => r.waiver);
  const full = available.length === t.operations.length;
  const conditional = p.conditional && available.length > 0;
  e.outcome =
    full && !waived
      ? 'Eligible'
      : conditional
        ? 'Eligible with constraints'
        : full && waived
          ? 'Eligible with constraints'
          : e.rows.some(
                (r) =>
                  r.blocks && ['Missing', 'Not evaluated', 'Stale evidence'].includes(r.status),
              )
            ? 'Incomplete'
            : 'Blocked';
  if (waived && !p.conditional) {
    e.outcome = 'Blocked';
    reasons.push('Policy does not permit authorization under an exception.');
  }
  if (e.outcome.startsWith('Eligible')) e.scope = scopeFor(t, available);
  for (const row of e.rows.filter((r) => r.status !== 'Passed'))
    reasons.push(row.rule.title + ' · ' + row.reason);
  if (unbound.length || ambiguous)
    reasons.push('Unable to establish independent operation coverage.');
  if (!full && !unbound.length && !common.length)
    reasons.push('Operations with unresolved or unknown prerequisites are excluded.');
  if (!reasons.length)
    reasons.push('All ' + e.rows.length + ' applicable checks passed for ' + t.title + '.');
  for (const r of e.rows.filter((r) => r.status === 'Contradiction'))
    e.contradictions.push({
      id: 'CON-' + r.rule.id,
      entities: [r.rule.entity],
      receipts: r.receiptIds,
      reason: r.reason,
      action: r.rule.fix,
      severity: 'Blocker',
    });
  const ready = e.rows.find((r) => r.rule.id === 'handoff' && r.status === 'Passed'),
    rights = e.rows.find((r) => r.rule.id === 'rights' && r.blocks);
  if (ready && rights)
    e.contradictions.push({
      id: 'CON-HANDOFF',
      entities: [ready.rule.entity, rights.rule.entity],
      receipts: [...ready.receiptIds, ...rights.receiptIds],
      reason: 'The package is assembled, but Scene 04 still lacks clearance.',
      action: 'Exclude the archive from internal cuts until clearance arrives.',
      severity: 'Review',
    });
  e.key = JSON.stringify([
    t,
    p,
    e.rows.map((r) => [r.fingerprint, r.status, r.waiver]),
    e.scope,
    e.outcome,
  ]);
  return e;
}
export function orderedActions(rows: Row[]): Blocker[] {
  const byId = new Map(rows.map((r) => [r.rule.id, r]));
  const result: Blocker[] = [],
    done = new Set<string>(),
    visiting = new Set<string>();
  function visit(r: Row): void {
    if (done.has(r.rule.id)) return;
    visiting.add(r.rule.id);
    let unresolved = !r.rule.owner;
    for (const id of r.rule.prerequisites) {
      const pred = byId.get(id);
      if (!pred || visiting.has(id)) {
        unresolved = true;
        continue;
      }
      if (pred.status !== 'Passed') {
        visit(pred);
        if (result.some((b) => b.rules.includes(id) && b.status === 'Manual routing'))
          unresolved = true;
      }
    }
    visiting.delete(r.rule.id);
    done.add(r.rule.id);
    const key = [r.rule.owner, r.rule.entity, r.rule.fix].join('/'),
      old = result.find((b) => b.id === key);
    if (old) {
      old.rules = unique([...old.rules, r.rule.id]);
      old.dependencies = unique([...old.dependencies, ...r.rule.prerequisites]);
      if (unresolved) old.status = 'Manual routing';
      return;
    }
    result.push({
      id: key,
      rules: [r.rule.id],
      owner: r.rule.owner || 'Unassigned',
      action: r.rule.fix,
      severity: r.rule.criticality,
      dependencies: r.rule.prerequisites,
      entities: [r.rule.entity],
      status: unresolved ? 'Manual routing' : r.blocks ? 'Open blocker' : 'Advisory',
      trigger: 'Re-evaluate after a current ' + r.rule.type + ' receipt.',
    });
  }
  for (const r of rows.filter((r) => r.status !== 'Passed' && r.status !== 'Waived')) visit(r);
  return result;
}
export function policyDiff(before: Policy, after: Policy) {
  const describe = (r: Rule) =>
    [r.criticality, r.waivable ? 'waivable' : 'fixed', r.scope, r.maxAgeHours + ' h'].join(' · ');
  const out: string[] = [];
  for (const r of after.rules) {
    const old = before.rules.find((o) => o.id === r.id);
    if (!old) out.push('Added · ' + r.title);
    else if (describe(old) !== describe(r))
      out.push(r.title + ' · ' + describe(old) + ' → ' + describe(r));
  }
  for (const r of before.rules)
    if (!after.rules.some((o) => o.id === r.id)) out.push('Removed · ' + r.title);
  if (before.roles.join() !== after.roles.join()) out.push('Approvers · ' + after.roles.join(', '));
  if (before.conditional !== after.conditional)
    out.push('Conditional scope · ' + (after.conditional ? 'Allowed' : 'Disabled'));
  if (before.template !== after.template) out.push('Template · ' + after.template);
  return out;
}
export function drift(old: Evaluation, now: Evaluation): Finding[] {
  const changed: Finding[] = [];
  if (old.version !== now.version || old.policy !== now.policy)
    changed.push({
      id: 'policy',
      entities: [now.policy],
      receipts: [],
      reason: 'Policy change · ' + old.version + ' → ' + now.version,
      action: 'Review the new policy.',
      severity: 'Blocker',
    });
  for (const r of now.rows) {
    const prev = old.rows.find((x) => x.rule.id === r.rule.id);
    if (
      prev &&
      (prev.fingerprint !== r.fingerprint || prev.status !== r.status || prev.waiver !== r.waiver)
    )
      changed.push({
        id: r.rule.id,
        entities: [r.rule.entity],
        receipts: unique([...r.receiptIds, ...prev.receiptIds]),
        reason:
          (r.revision !== prev.revision
            ? r.rule.module === 'Blueprint'
              ? 'Requirement change'
              : 'Relevant content change'
            : r.status === 'Stale evidence'
              ? 'Expired or superseded evidence'
              : r.status !== prev.status
                ? 'Evidence result change'
                : 'Evidence revision change') +
          ' · ' +
          r.rule.title +
          ' · ' +
          r.reason,
        action: r.rule.fix,
        severity: 'Blocker',
      });
  }
  if (!changed.length && old.key !== now.key)
    changed.push({
      id: 'unknown',
      entities: [now.target],
      receipts: evidenceIds(now),
      reason: 'Scope, policy definition or unknown impact changed.',
      action: 'Review and re-evaluate.',
      severity: 'Blocker',
    });
  return changed;
}
export function handoff(t: Target, e: Evaluation, a: Authorization | undefined, current: boolean) {
  if (
    !a ||
    !current ||
    a.target !== t.id ||
    e.target !== t.id ||
    e.project !== t.project ||
    a.policy !== e.policy ||
    a.version !== e.version ||
    !a.approvals.length ||
    !(millis(a.expires) > millis(e.at)) ||
    a.key !== e.key ||
    a.decision === 'NO-GO' ||
    (e.probe?.findings.length ?? 0) > 0
  )
    throw Error('A current authorization and compatible receiving scope are required.');
  const checked = restrict(t, e, a.scope.allowed);
  if (JSON.stringify(checked) !== JSON.stringify(a.scope))
    throw Error('Authorized scope no longer matches.');
  return {
    state: 'Local handoff preview',
    schemaVersion: 1,
    source: ref({ workspaceId: t.workspace, projectId: t.project }, 'gate', t.id, a.evaluation),
    destination: t.id === 'EDIT' ? 'Studio' : t.title,
    evaluation: a.evaluation,
    decision: a.decision,
    approvals: a.approvals.map(({ user, role, at }) => ({ user, role, at })),
    project: t.project,
    target: t.title,
    passport: a.id,
    policy: a.policy,
    version: a.version,
    deliverables: t.deliverables,
    allowed: checked.allowed.map((id) => t.operations.find((o) => o.id === id)!.label),
    prohibited: checked.prohibited,
    included: checked.included,
    excluded: checked.excluded,
    capability: e.probe,
    receipts: a.evidence,
    expires: a.expires,
  };
}
