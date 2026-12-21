import { basePolicy, fixtures, targets, templateRevision } from './catalog.ts';
import { drift, evaluate, handoff, policyDiff, restrict, validateWaiver } from './engine.ts';
import {
  clone,
  evidenceIds,
  fingerprint,
  freeze,
  later,
  people,
  startClock,
  unique,
  type Audit,
  type Authorization,
  type Draft,
  type Effective,
  type Evaluation,
  type Inputs,
  type Policy,
  type Request,
  type Scope,
  type Target,
} from './models.ts';

export const examples = [
  'Editorial review',
  'All checks passed',
  'Approved GO',
  'Approved conditional',
  'Expired authorization',
  'Script revision changed',
  'Cosmetic description',
  'Rights revoked',
  'Policy changed',
  'Conflicting receipts',
  'Missing capability',
  'Expired evidence',
  'Missing receipt',
  'Failed hard stop',
  'Waiver review',
  'Reviewer role check',
  'Empty gate',
  'Unknown policy',
  'Unsupported template',
] as const;
export type Example = (typeof examples)[number];
type Session = {
  policies: Policy[];
  evaluations: Evaluation[];
  decisions: Authorization[];
  request: Request | null;
  invalid: string[];
  draft: Draft;
  past: Draft[];
  future: Draft[];
};
export const scopeName = (t: Target, id: string) =>
  t.operations.find((o) => o.id === id)?.label ?? id;
export class Repository {
  clock = startClock;
  inputs: Inputs = fixtures();
  targets = clone(targets);
  sessions: Record<string, Session> = {};
  audit: Audit[] = [];
  sequence = 0;
  private next(prefix: string) {
    return prefix + '-' + String(++this.sequence).padStart(4, '0');
  }
  constructor(example: Example | 'Import' = 'Editorial review') {
    if (example === 'Import') {
      this.targets = [];
      this.inputs = { sources: [], receipts: [], capabilities: null, waivers: [] };
      return;
    }
    for (const t of this.targets) this.add(t, basePolicy(t));
    const t = this.target('EDIT'),
      p = this.policy(t);
    if (
      example === 'All checks passed' ||
      example === 'Approved GO' ||
      example === 'Rights revoked'
    ) {
      this.observe('rights', 'Passed');
      this.observe('access', 'Passed');
    }
    if (example === 'Missing capability') this.inputs.capabilities = null;
    if (example === 'Conflicting receipts') this.simulate('Add conflicting rights receipt');
    if (example === 'Missing receipt')
      this.inputs.receipts = this.inputs.receipts.filter((r) => r.type !== 'blueprint');
    if (example === 'Failed hard stop') this.observe('blueprint', 'Failed');
    if (example === 'Expired evidence')
      this.inputs.receipts = this.inputs.receipts.map((r) =>
        r.type === 'script' ? { ...r, expires: later(this.clock, -1) } : r,
      );
    if (example === 'Empty gate') {
      this.sessions.EDIT.policies = [{ ...p, rules: [] }];
    }
    if (example === 'Unknown policy') {
      this.sessions.EDIT.policies = [{ ...p, action: 'Unsupported action' }];
    }
    if (example === 'Unsupported template') {
      this.sessions.EDIT.policies = [freeze({ ...p, template: 'Unregistered' })];
    }
    this.inputs.receipts = this.inputs.receipts.map((r) => freeze(r));
    for (const gate of this.targets) this.run(gate);
    if (example === 'Reviewer role check')
      this.request(
        t,
        this.live(t).scope.allowed,
        'Role verification for independent editing.',
        true,
      );
    const seed = (target: Target, user: string) => {
      const v = this.view(target);
      if (!v.live.scope.allowed.length) return;
      this.request(target, v.live.scope.allowed, 'Recorded example sign-off.', true);
      this.sign(target, user, true);
    };
    seed(this.target('MG'), 'jo');
    if (
      [
        'Approved GO',
        'Approved conditional',
        'Expired authorization',
        'Script revision changed',
        'Cosmetic description',
        'Rights revoked',
        'Policy changed',
      ].includes(example)
    )
      seed(t, 'mara');
    if (example === 'Expired authorization') this.advance(49);
    if (example === 'Script revision changed') this.simulate('Revise approved script');
    if (example === 'Cosmetic description') this.simulate('Rename script description');
    if (example === 'Rights revoked') this.simulate('Revoke archive clearance');
    if (example === 'Policy changed') {
      this.edit(t, { extraReview: true });
      this.applyPolicy(t, true);
    }
  }
  add(t: Target, p: Policy) {
    if (this.sessions[t.id]) throw Error('Gate identity is already in use.');
    if (!this.targets.some((x) => x.id === t.id)) this.targets = [...this.targets, t];
    this.sessions[t.id] = {
      policies: [freeze(clone(p))],
      evaluations: [],
      decisions: [],
      request: null,
      invalid: [],
      draft: {
        allowed: t.operations.map((o) => o.id),
        note: '',
        template: p.template === 'Unregistered' ? 'Documentary' : p.template,
        conditional: p.conditional,
        extraReview: false,
        waiverRule: 'access',
        waiverReason: '',
        waiverHours: 12,
      },
      past: [],
      future: [],
    };
    this.event(t, 'Gate created', p.version, 'Gate target and scoped policy loaded.');
  }
  target(id: string) {
    const t = this.targets.find((t) => t.id === id);
    if (!t) throw Error('Unknown gate target.');
    return t;
  }
  policy(t: Target) {
    return this.sessions[t.id].policies.at(-1)!;
  }
  event(
    t: Target,
    event: string,
    revision: string,
    detail: string,
    refs: string[] = [],
    actor = 'Local workspace',
  ) {
    this.audit.push(
      freeze({
        id: this.next('EVT'),
        target: t.id,
        event,
        revision,
        at: this.clock,
        actor,
        detail,
        refs: [...refs],
      }),
    );
  }
  live(t: Target) {
    return evaluate(t, this.policy(t), this.inputs, this.clock);
  }
  view(t: Target) {
    const s = this.sessions[t.id],
      live = this.live(t),
      saved = s.evaluations.at(-1),
      a = s.decisions.at(-1),
      p = this.policy(t);
    const changes = saved ? drift(saved, live) : [];
    const current = !!(
      a &&
      a.key === live.key &&
      !s.invalid.includes(a.id) &&
      Date.parse(a.expires) > Date.parse(this.clock) &&
      a.decision !== 'NO-GO'
    );
    let status: Effective;
    if (!saved || live.outcome === 'Not evaluated') status = 'Not evaluated';
    else if (current && a) status = a.decision;
    else if (changes.length) status = 'STALE';
    else if (a && a.evaluation === saved.id && Date.parse(a.expires) <= Date.parse(this.clock))
      status = 'Expired';
    else if (a && a.evaluation === saved.id && s.invalid.includes(a.id)) status = 'STALE';
    else if (s.request) status = 'Awaiting approval';
    else if (a?.decision === 'NO-GO' && a.evaluation === saved.id) status = 'Rejected';
    else if (live.outcome === 'Blocked') status = 'NO-GO';
    else if (live.outcome === 'Incomplete') status = 'Incomplete';
    else status = 'Awaiting authorization';
    return { live, saved, a, p, current, status, changes, session: s };
  }
  run(t: Target) {
    const s = this.sessions[t.id],
      e = this.live(t);
    e.id = this.next('EVAL');
    this.event(t, 'Evaluation started', e.version, 'Resolved policy and source revisions.');
    s.evaluations.push(freeze(clone(e)));
    s.request = null;
    s.draft = { ...s.draft, allowed: [...e.scope.allowed] };
    s.past = [];
    s.future = [];
    this.event(
      t,
      s.evaluations.length > 1 ? 'Re-evaluation completed' : 'Evaluation completed',
      e.version,
      e.outcome,
      evidenceIds(e),
    );
    if (e.rows.some((r) => r.blocks))
      this.event(
        t,
        'Blocker detected',
        e.version,
        e.rows
          .filter((r) => r.blocks)
          .map((r) => r.rule.title)
          .join(', '),
        evidenceIds(e),
      );
    if (e.outcome === 'Eligible with constraints')
      this.event(
        t,
        'Scope proposed',
        e.version,
        e.scope.allowed.map((id) => scopeName(t, id)).join(', '),
      );
    return e;
  }
  edit(t: Target, patch: Partial<Draft>) {
    const s = this.sessions[t.id],
      next = { ...s.draft, ...clone(patch) };
    if (JSON.stringify(s.draft) === JSON.stringify(next)) return;
    s.past = [...s.past.slice(-79), clone(s.draft)];
    s.future = [];
    s.draft = next;
  }
  undo(t: Target, redo = false) {
    const s = this.sessions[t.id],
      from = redo ? s.future : s.past,
      to = redo ? s.past : s.future,
      old = from.pop();
    if (old) {
      to.push(clone(s.draft));
      s.draft = old;
    }
  }
  request(t: Target, ids: string[], reason: string, confirmed: boolean) {
    const { saved, live, p, status, session: s } = this.view(t);
    if (!confirmed || !reason.trim())
      throw Error('Confirm the reviewed scope and record a rationale.');
    if (
      !saved ||
      status === 'STALE' ||
      status === 'Expired' ||
      saved.key !== live.key ||
      !live.outcome.startsWith('Eligible') ||
      s.request
    )
      throw Error(
        'Re-evaluate the gate and review a current eligible scope before requesting authorization.',
      );
    const scope = restrict(t, live, ids);
    if (scope.allowed.length !== t.operations.length && !p.conditional)
      throw Error('This policy requires the full scope.');
    const waiverLimits = live.rows.flatMap((r) =>
      this.inputs.waivers.filter((w) => w.id === r.waiver).map((w) => w.expires),
    );
    s.request = {
      id: this.next('REQ'),
      target: t.id,
      evaluation: saved.id,
      key: live.key,
      scope,
      reason: reason.trim(),
      approvals: [],
      expires: [later(this.clock, p.validityHours), ...waiverLimits].sort()[0],
    };
    this.event(t, 'Authorization requested', p.version, reason, [s.request.id, saved.id]);
  }
  sign(t: Target, person: string, confirmed: boolean, reject = false, reason = '') {
    const s = this.sessions[t.id],
      q = s.request,
      p = this.policy(t),
      user = people.find((u) => u.id === person),
      live = this.live(t);
    if (
      !confirmed ||
      !q ||
      q.key !== live.key ||
      q.evaluation !== s.evaluations.at(-1)?.id ||
      Date.parse(q.expires) <= Date.parse(this.clock) ||
      !user ||
      !p.roles.includes(user.role)
    )
      throw Error(
        'A current request, permitted local role and explicit confirmation are required.',
      );
    restrict(t, live, q.scope.allowed);
    if (!reject && q.approvals.some((a) => a.role === user.role))
      throw Error('That role has already signed.');
    if (reject && !reason.trim()) throw Error('Record a rejection rationale.');
    const approval = freeze({
      id: this.next('SIGN'),
      user: user.id,
      role: user.role,
      at: this.clock,
    });
    q.approvals = [...q.approvals, approval];
    this.event(
      t,
      reject ? 'Rejection recorded' : 'Role signed',
      p.version,
      user.role,
      [approval.id, q.id],
      user.name,
    );
    if (!reject && !p.roles.every((r) => q.approvals.some((a) => a.role === r))) return;
    const prev = s.decisions.at(-1);
    const a: Authorization = {
      id: this.next('GP-' + t.id),
      target: t.id,
      policy: p.id,
      version: p.version,
      key: live.key,
      evaluation: q.evaluation,
      at: this.clock,
      expires: q.expires,
      scope: reject
        ? {
            allowed: [],
            included: [],
            excluded: unique(t.operations.flatMap((o) => o.scopes)),
            prohibited: unique([...t.forbidden, ...t.operations.map((o) => o.id)]),
          }
        : clone(q.scope),
      decision: reject
        ? 'NO-GO'
        : live.outcome === 'Eligible' && q.scope.allowed.length === t.operations.length
          ? 'GO'
          : 'CONDITIONAL GO',
      approvals: clone(q.approvals),
      reason: reject ? reason : q.reason,
      evidence: evidenceIds(live),
      revisions: Object.fromEntries(live.rows.map((r) => [r.rule.entity, r.revision])),
    };
    if (prev)
      this.event(t, 'Decision superseded', prev.version, 'Replaced by ' + a.id, [prev.id, a.id]);
    s.decisions.push(freeze(a));
    s.request = null;
    this.event(
      t,
      reject ? 'Authorization rejected' : 'Authorization approved',
      p.version,
      a.decision + ' · ' + a.reason,
      [a.id, ...a.approvals.map((r) => r.id)],
      user.name,
    );
  }
  private monitor(detail: string) {
    for (const t of this.targets) {
      const s = this.sessions[t.id],
        v = this.view(t),
        a = v.a;
      if (
        s.request &&
        (s.request.key !== v.live.key || Date.parse(s.request.expires) <= Date.parse(this.clock))
      ) {
        this.event(t, 'Request invalidated', v.p.version, detail, [s.request.id]);
        s.request = null;
      }
      if (a && !s.invalid.includes(a.id) && a.decision !== 'NO-GO' && !v.current) {
        s.invalid.push(a.id);
        this.event(
          t,
          Date.parse(a.expires) <= Date.parse(this.clock)
            ? 'Authorization expired'
            : 'Authorization became stale',
          a.version,
          detail,
          [a.id, ...v.changes.flatMap((d) => d.receipts)],
        );
      }
    }
  }
  invalidatePackage(sourceId: string, detail: string) {
    const t = this.targets.find((t) => t.id === 'PACKAGE');
    const source = this.inputs.sources.find((s) => s.entity === sourceId);
    if (!t || !source || source.facts.reviewRequired) return false;
    source.facts = { ...source.facts, reviewRequired: detail };
    this.event(t, 'Evidence changed', source.revision, detail, [source.entity]);
    this.monitor(detail);
    return true;
  }
  advance(hours: number) {
    if (!Number.isFinite(hours) || hours <= 0) throw Error('Select a positive clock advance.');
    this.clock = later(this.clock, hours);
    this.monitor('Local evaluation clock advanced.');
  }
  observe(id: string, result: 'Passed' | 'Failed') {
    const rule = targets.flatMap((t) => basePolicy(t).rules).find((r) => r.id === id);
    const source = this.inputs.sources.find(
      (s) => s.module === rule?.module && s.entity === rule.entity,
    );
    if (!source || !rule) throw Error('Fixture source unavailable.');
    source.revision = this.next('REV');
    source.facts = { ...source.facts, verification: result === 'Passed' ? 'Confirmed' : 'Revoked' };
    this.inputs.receipts.push(
      freeze({
        id: this.next('RCPT-DEMO'),
        project: source.project,
        module: source.module,
        entity: source.entity,
        revision: source.revision,
        type: id,
        scope: rule.scope,
        verified: this.clock,
        expires: later(this.clock, 144),
        fingerprint: fingerprint(source),
        result,
        category: rule.category,
        provenance: 'Upstream fixture',
        detail: 'Scenario evidence · ' + source.facts.verification,
      }),
    );
  }
  simulate(change: string) {
    const ruleId = change.includes('script')
      ? 'script'
      : change.includes('clearance') || change.includes('rights')
        ? 'rights'
        : change.includes('Blueprint')
          ? 'blueprint'
          : change.includes('Runway')
            ? 'runway'
            : 'setup';
    const rule = basePolicy(this.target('EDIT')).rules.find((r) => r.id === ruleId)!,
      src = this.inputs.sources.find(
        (s) => s.entity === rule.entity && s.project === this.target('EDIT').project,
      )!;
    if (change === 'Rename script description') src.label += ' · copy edit';
    else if (change === 'Revoke archive clearance') this.observe('rights', 'Failed');
    else if (change === 'Supply fixture clearance') this.observe('rights', 'Passed');
    else if (change === 'Add conflicting rights receipt') {
      const r = this.inputs.receipts.findLast(
        (r) => r.type === 'rights' && r.revision === src.revision,
      )!;
      this.inputs.receipts.push(
        freeze({
          ...r,
          id: this.next('CONFLICT'),
          verified: this.clock,
          result: r.result === 'Passed' ? 'Failed' : 'Passed',
          detail: 'Conflicting fixture usage statement.',
        }),
      );
    } else if (change === 'Remove Studio capability snapshot') this.inputs.capabilities = null;
    else if (
      ['Revise approved script', 'Revise Blueprint contract', 'Revise Runway schedule'].includes(
        change,
      )
    ) {
      src.revision = this.next('REV');
      src.facts = { ...src.facts, change: src.revision };
    } else throw Error('Unknown fixture change.');
    for (const t of this.targets.filter(
      (t) => t.project === src.project && this.policy(t).rules.some((r) => r.id === ruleId),
    ))
      this.event(t, 'Evidence changed', src.revision, change, [src.entity]);
    this.monitor(change);
  }
  previewPolicy(t: Target) {
    const p = this.policy(t),
      s = this.sessions[t.id];
    const next = templateRevision(
      p,
      s.draft.template,
      s.draft.conditional,
      s.draft.extraReview,
      '2.' + (4 + s.policies.length),
    );
    return {
      next,
      diff: policyDiff(p, next),
      evaluation: evaluate(t, next, this.inputs, this.clock),
    };
  }
  applyPolicy(t: Target, confirmed: boolean) {
    const d = this.previewPolicy(t);
    if (!confirmed || !d.diff.length) throw Error('Review a changed policy before applying it.');
    this.sessions[t.id].policies.push(freeze(d.next));
    this.event(t, 'Policy changed', d.next.version, d.diff.join(' · '));
    this.monitor('Policy revision changed.');
  }
  waive(t: Target, user: string, confirmed: boolean) {
    const { p, live, session: s } = this.view(t),
      d = s.draft,
      r = live.rows.find((r) => r.rule.id === d.waiverRule);
    if (
      !confirmed ||
      !r ||
      r.status === 'Passed' ||
      r.status === 'Waived' ||
      r.status === 'Contradiction' ||
      !(d.waiverHours > 0 && d.waiverHours <= p.validityHours)
    )
      throw Error('Select an unresolved waivable requirement and a bounded validity period.');
    const w = {
      id: this.next('WAIVER'),
      target: t.id,
      policy: p.id,
      version: p.version,
      rule: r.rule.id,
      reviewer: user,
      scope: r.rule.scope,
      rationale: d.waiverReason,
      expires: later(this.clock, d.waiverHours),
      evidenceKey: r.fingerprint,
    };
    if (!validateWaiver(w, r.rule, t, p, w.evidenceKey, this.clock))
      throw Error('Waiver requires a permitted rule, scope, rationale and reviewer role.');
    this.inputs.waivers.push(freeze(w));
    this.event(
      t,
      'Scoped waiver recorded',
      p.version,
      w.rationale,
      [w.id, ...r.receiptIds],
      people.find((u) => u.id === user)!.name,
    );
    this.monitor('Scoped exception changed.');
  }
  passport(t: Target, id?: string) {
    const v = this.view(t),
      a = id ? v.session.decisions.find((a) => a.id === id) : v.a,
      e = a ? v.session.evaluations.find((e) => e.id === a.evaluation) : v.saved;
    if (!e || (id && !a)) throw Error('Choose an evaluated gate or decision receipt.');
    return {
      id: a?.id ?? 'REVIEW-' + e.id,
      project: t.project,
      target: t.title,
      action: t.action,
      policy: e.policy,
      version: e.version,
      evaluation: e.id,
      evaluatedAt: e.at,
      outcome: e.outcome,
      authorization: a?.decision ?? 'Unsigned',
      validity: a
        ? a.id !== v.a?.id
          ? 'Superseded'
          : v.current
            ? 'Current'
            : a.decision === 'NO-GO'
              ? 'Rejected'
              : Date.parse(a.expires) <= Date.parse(this.clock)
                ? 'Expired'
                : 'Stale'
        : 'Unsigned',
      decidedAt: a?.at ?? null,
      expires: a?.expires ?? null,
      approvers: (a?.approvals ?? []).map((s) => ({
        ...s,
        label: people.find((p) => p.id === s.user)?.name,
      })),
      rationale: a?.reason ?? '',
      scope: a?.scope ?? null,
      proposedScope: e.scope,
      deliverables: t.deliverables,
      revisions: Object.fromEntries(e.rows.map((r) => [r.rule.entity, r.revision])),
      evidence: evidenceIds(e),
      waivers: e.rows.flatMap((r) => this.inputs.waivers.filter((w) => w.id === r.waiver)),
      provenance: 'Local workflow demonstration',
    };
  }
  preview(t: Target) {
    const v = this.view(t);
    return handoff(t, v.live, v.a, v.current);
  }
}
export function scopeSummary(scope: Scope, t: Target) {
  return scope.allowed.map((id) => scopeName(t, id)).join(', ') || 'None';
}

export function createSessionReadiness(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}): Repository {
  const repo = new Repository('Import');
  const target: Target = {
    id: 'PROJECT',
    workspace: seed.workspaceId,
    title: `${seed.title} · Readiness Gate`,
    project: seed.projectId,
    stage: 'Awaiting Blueprint & Runway intake',
    action: 'review-package',
    policyId: 'POL-PROJECT',
    deliverables: [],
    operations: [
      {
        id: 'inspect',
        label: 'Inspect project readiness gate',
        requires: ['blueprint', 'runway'],
        depends: [],
        scopes: [seed.projectId],
      },
    ],
    forbidden: ['Start studio execution', 'External release', 'External distribution'],
  };
  const policy: Policy = {
    id: target.policyId,
    name: 'Project readiness policy',
    version: '1.0',
    template: 'Documentary',
    action: target.action,
    conditional: false,
    validityHours: 48,
    roles: ['Production lead'],
    rules: [],
  };
  repo.add(target, policy);
  repo.run(target);
  return repo;
}
