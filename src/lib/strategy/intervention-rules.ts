import { canonical } from '../channels/publishing/contract.ts';
import { pilotMetric } from '../analyze/intervention-references.ts';
import type { PermissionEvaluationResult } from '../ai-system/domain.ts';
import { day, ref, same, activeObjectives, doctrine, result, type Desk } from './domain.ts';
import { evaluateDoctrineAlignment, validateStrategicObjective } from './doctrine.ts';
import { evaluateCapabilityRequirements, registryVersion } from './assessment.ts';
import { validMinutes, duration, hours } from './capacity.ts';
import { applied, mandate, skill } from './intervention-source.ts';
import {
  owners,
  type GrowthInterventionPlan as Plan,
  type InterventionStep,
  type Stage,
  type Receipt,
  type Proof,
  type ReviewStatus,
} from './intervention.ts';

export const lookup = (s: Desk, key: string) => s.books.plans.find((z) => ref(z) === key);
export const current = (s: Desk) => lookup(s, s.books.heads[s.books.selected]);
export const reviewOf = (s: Desk, p: Plan) =>
  s.books.history.findLast((r) => r.plan === ref(p) && same(s, r));
export const status = (s: Desk, p: Plan): ReviewStatus => reviewOf(s, p)?.status ?? 'Draft';
export const isHead = (s: Desk, p: Plan) =>
  s.books.heads[p.id] === ref(p) && canonical(lookup(s, ref(p))) === canonical(p);
export const proof = (s: Desk, p: Plan, type: Proof['type']) =>
  s.books.proofs.findLast(
    (r) =>
      same(r, p) &&
      same(s, p) &&
      r.plan === ref(p) &&
      r.type === type &&
      Date.parse(r.at) <= Date.parse(s.now) &&
      Date.parse(s.now) < Date.parse(r.expires),
  );
export const receiptsFor = (s: Desk, p: Plan) =>
  s.books.packets.filter((h) => same(h, s) && h.sourceEntityRef === ref(p));
export const lastEvent = (s: Desk, id: string) => s.books.events.findLast((e) => e.packet === id);
export const unresolved = (s: Desk, p: Plan) =>
  receiptsFor(s, p).some(
    (h) =>
      !['Completed', 'Returned', 'Rejected', 'Failed', 'Cancelled'].includes(
        lastEvent(s, h.id)?.action ?? '',
      ),
  );
export function validateStrategicReferences(s: Desk, p: Plan) {
  const m = mandate(s, p),
    o = activeObjectives(s).find((z) => ref(z) === p.objective),
    issues: string[] = [];
  if (
    !m ||
    !same(s, p) ||
    !same(p, m) ||
    s.books.withdrawn ||
    m.sourceEntityRef !== p.decision ||
    m.thesis !== p.thesis ||
    m.opportunity !== p.opportunity ||
    m.objective !== p.objective ||
    m.family !== p.family ||
    m.plan === '' ||
    m.envelope !== p.envelope ||
    m.cycle !== p.cycle ||
    p.due !== m.due ||
    m.doctrine !== p.doctrine
  )
    issues.push(
      'Approved strategic direction or capacity reference is unavailable or incompatible.',
    );
  if (m?.issue) issues.push(m.issue);
  if (
    !o ||
    o.status !== 'Approved' ||
    !validateStrategicObjective(s, o).ok ||
    p.audience !== o.audience ||
    ref(doctrine(s)) !== p.doctrine ||
    doctrine(s).status !== 'Approved'
  )
    issues.push('Recheck objective, audience and doctrine.');
  if (day(s) >= p.due) issues.push('Strategic review deadline reached.');
  return result(issues, 'Current approved references');
}
export function validateInterventionPrerequisites(steps: InterventionStep[]) {
  const ids = steps.map((t) => t.id),
    issues: string[] = [];
  if (!steps.length || new Set(ids).size !== steps.length || ids.some((x) => !x))
    issues.push('Use unique, stable step IDs.');
  const seen = new Set<string>(),
    stack = new Set<string>();
  function walk(id: string) {
    if (stack.has(id)) {
      issues.push('Cyclic dependency at ' + id);
      return;
    }
    if (seen.has(id)) return;
    stack.add(id);
    for (const dep of steps.find((x) => x.id === id)?.prerequisites ?? []) {
      if (!ids.includes(dep)) issues.push('Unknown prerequisite ' + dep);
      else if (dep === id) issues.push('Self-dependency at ' + id);
      else {
        if (ids.indexOf(dep) > ids.indexOf(id)) issues.push(dep + ' must precede ' + id);
        walk(dep);
      }
    }
    stack.delete(id);
    seen.add(id);
  }
  ids.forEach(walk);
  return result(issues, 'Valid sequence');
}
export function evaluateCapacityCompatibility(s: Desk, p: Plan) {
  const budget = mandate(s, p)?.minutes ?? 0;
  const held = s.books.plans.filter(
    (z) =>
      z.commitment === p.commitment &&
      same(p, z) &&
      ref(z) !== ref(p) &&
      (receiptsFor(s, z).some(
        (h) =>
          h.operation === 'Deployment' &&
          !['Completed', 'Returned', 'Rejected', 'Failed', 'Cancelled'].includes(
            lastEvent(s, h.id)?.action ?? '',
          ),
      ) ||
        (z.id !== p.id &&
          s.books.heads[z.id] === ref(z) &&
          !['Archived', 'Rejected', 'Deferred'].includes(status(s, z)))),
  );
  const other = held.reduce((n, z) => n + z.minutes, 0);
  const remaining = budget - other - p.minutes;
  return {
    ...result(
      !validMinutes(p.minutes) || !p.minutes || !budget || remaining < 0
        ? [
            'Requested ' +
              duration(p.minutes) +
              ' plus ' +
              duration(other) +
              ' held exceeds or lacks a valid ' +
              duration(budget) +
              ' allocation.',
          ]
        : [],
      duration(remaining) + ' available after this request',
    ),
    budget,
    other,
    remaining,
    held: held.map(ref),
  };
}
export const fallbackId = (p: Plan) => (p.family === 'PB-05' ? skill.series : skill.packaging);
export function validateCapabilitySubstitution(s: Desk, p: Plan, id: string) {
  const granted =
    s.permission === 'Allowed' && s.allocation.governance === 'Allowed' && !s.books.denied;
  return result(
    id === fallbackId(p) &&
      granted &&
      p.steps.some(
        (t) =>
          t.required.includes(id) &&
          t.id === 'S3' &&
          (p.family === 'PB-05'
            ? t.owner === 'Series Studio' && t.output === 'Series brief'
            : t.owner === 'Pre-Production' && t.output === 'Packaging brief'),
      )
      ? []
      : ['No authorized equivalent editorial output.'],
    'Human editor reviews the same brief and supplies the same evidence.',
  );
}
export function resolveCapabilityRequirements(s: Desk, p: Plan) {
  return [...new Set(p.steps.flatMap((z) => [...z.required, ...z.optional]))].map((id) => {
    const steps = p.steps.filter((z) => z.required.includes(id) || z.optional.includes(id));
    const optional = !steps.some((z) => z.required.includes(id));
    const cap = evaluateCapabilityRequirements(s, {
      required: id,
      optional: id,
      skillRevision: p.skillRevision,
    })[optional ? 1 : 0];
    const effect: PermissionEvaluationResult['effect'] =
      s.books.denied || s.permission === 'Denied' || s.allocation.governance === 'Denied'
        ? 'deny'
        : s.permission === 'Allowed' && s.allocation.governance === 'Allowed'
          ? 'allow'
          : 'require-approval';
    const available = cap.available && cap.simulated !== 'Failed' && s.books.missing !== id;
    const substitute = p.human.includes(id) && validateCapabilitySubstitution(s, p, id).ok;
    const match = substitute ? proof(s, p, 'Substitute') : proof(s, p, 'Capabilities');
    const capable =
      substitute || (available && cap.compatible && cap.budget && id !== fallbackId(p));
    const ready = !!match && capable && effect === 'allow';
    return {
      id,
      steps: steps.map((z) => z.id),
      purpose: steps.map((t) => t.spec).join(' '),
      outputs: steps.map((t) => t.output),
      optional,
      available,
      substitute,
      ready,
      receipt: match?.id ?? null,
      registry: cap.lifecycle,
      revision: p.skillRevision,
      validation: ready
        ? 'Scope reviewed'
        : !available && !substitute
          ? 'Missing'
          : !capable
            ? 'Needs alternative'
            : 'Needs review',
      authorization:
        effect === 'deny' ? 'Denied' : effect === 'allow' ? 'Scope allowed' : 'Unknown',
    };
  });
}
export function evaluateKnowledgeApplicability(s: Desk, p: Plan) {
  const k = applied(s, p),
    b = s.books,
    m = mandate(s, p);
  const expected = k?.knowledge.revisionNumber === (b.updated ? 2 : 1);
  const context = [
    ['Platform', 'YouTube', k?.record.scope.platforms[0]],
    ['Workspace', s.workspaceId, k?.record.workspaceId],
    ['Channel', s.channelRef, k?.channelRef],
    ['Language', b.language, k?.language],
    ['Market', 'Global', k?.market],
    ['Niche', b.niche, k?.record.scope.topicTags[0]],
    ['Audience', p.audience, k?.audience],
    ['Format', 'long-form', k?.record.scope.contentFormats[0]],
    ['Maturity', 'Established', k?.maturity],
    ['Objective', p.objective, m?.objective],
    ['Doctrine', ref(doctrine(s)), p.doctrine],
    ['Capabilities', registryVersion, p.skillRevision],
    ['Resource constraints', p.envelope, m?.envelope],
    ['Evidence window', String(s.window), '28'],
  ].map(([label, local, origin]) => ({
    label,
    local,
    origin,
    match: !!origin && origin === local,
  }));
  const differences = context.filter((z) => !z.match).map((z) => z.label);
  const adapted = p.adaptation.trim().length > 0;
  const restricted = s.derivedPermission !== 'Allowed' || s.allocation.rights !== 'Allowed';
  const stale =
    !expected ||
    s.newConflict ||
    s.signal !== 'Available' ||
    !k?.record.supportingEvidenceIds.length;
  const incompatible = differences.some((z) => z !== 'Audience' && z !== 'Language');
  const pin = proof(s, p, 'Applicability'),
    receipt = pin?.evidence === p.knowledge + ' · ' + b.language ? pin : undefined;
  const state = !k
    ? 'Unknown'
    : restricted
      ? 'Restricted'
      : incompatible
        ? 'Incompatible'
        : stale
          ? 'Insufficient evidence'
          : differences.length && !adapted
            ? 'Requires adaptation'
            : !receipt
              ? 'Requires local validation'
              : 'Applicable within reviewed scope';
  const reason = !expected
    ? 'Knowledge revision changed. Pin the available revision and reassess.'
    : state;
  return {
    state,
    reason,
    rows: context,
    differences,
    expected,
    canReview: !!k && !restricted && !incompatible && !stale && (!differences.length || adapted),
    ok: state === 'Applicable within reviewed scope',
    evidence: k?.record.supportingEvidenceIds ?? [],
    limits: k?.record.limitations ?? [],
    receipt,
  };
}
export function validateMeasurementContract(s: Desk, p: Plan) {
  const x = p.measurement,
    metric = pilotMetric(s, p.family),
    baseline = proof(s, p, 'Baseline'),
    protocol = proof(s, p, 'Protocol'),
    issues: string[] = [];
  if (
    !metric ||
    s.books.metricMissing ||
    s.derivedPermission !== 'Allowed' ||
    x.metric !== metric.metric.id + '@' + metric.metric.version ||
    x.population !== metric.metric.eligiblePopulation ||
    x.window !== metric.window ||
    !same(x, p) ||
    x.revision !== p.revision ||
    x.hypothesis !== p.hypothesis ||
    x.objective !== p.objective ||
    !x.criterion.trim() ||
    !x.guardrail.trim() ||
    !x.minimum.trim() ||
    !x.checkpoint.trim()
  )
    issues.push(
      'Metric definition, scope or reviewed observation window is unavailable or incompatible.',
    );
  if (
    s.signal !== 'Available' ||
    s.newConflict ||
    !baseline ||
    !metric?.baseline ||
    baseline.evidence !== metric.baseline.entityId + '@' + metric.baseline.revisionId
  )
    issues.push('Compatible baseline pending.');
  if (!protocol || protocol.evidence !== x.protocol) issues.push('Protocol review pending.');
  return { ...result(issues, 'Scoped measurement reviewed'), baseline, protocol, metric };
}
export function validateEscalationProposal(s: Desk, p: Plan) {
  if (p.tier === 'L0') return result(['Investigation permits preparatory requests only.']);
  if (p.tier === 'L3' || p.tier === 'L4') {
    const r = s.books.evaluations.find((z) => z.plan === p.previous);
    return result([
      ...(r?.result.validity === 'supported' && r.guard === 'Compliant'
        ? []
        : ['A favorable reviewed result and guardrail evidence are required.']),
      'Replication or scale requires a new strategic decision and capacity authority.',
    ]);
  }
  return result([]);
}
export function validateInterventionPlan(s: Desk, p: Plan) {
  const issues = validateInterventionPrerequisites(p.steps).issues;
  if (
    !p.mechanism.trim() ||
    !p.scope.trim() ||
    !p.plan.Title.trim() ||
    !p.hypothesis ||
    !p.steps.length ||
    p.steps.some(
      (x) =>
        !x.intent.trim() ||
        !x.spec.trim() ||
        !x.receipt.trim() ||
        !x.rationale.trim() ||
        !owners.includes(x.owner) ||
        x.knowledge !== p.knowledge ||
        !x.context.includes(p.objective) ||
        !x.required.length,
    )
  )
    issues.push('Complete intents, outputs, context, owners and capabilities.');
  const design = p.steps.find((x) => x.id === 'S3');
  if (
    !design ||
    !design.required.includes(fallbackId(p)) ||
    design.owner === 'Strategy' ||
    !p.steps.some((x) => x.owner === 'Analyze / Experiments' && x.output === 'Evaluation') ||
    !p.steps.some((x) => x.owner === 'Production Plan' && x.output === 'Production contract') ||
    p.steps.some((x) => !x.condition.trim() || x.required.some((id) => x.optional.includes(id)))
  )
    issues.push(
      'Keep the design capability, production contract, evaluation and distinct required outputs.',
    );
  if (!p.stops.length || p.stops.some((z) => !z.criterion.trim()))
    issues.push('Define stop criteria.');
  const alignment = evaluateDoctrineAlignment(s, {
    ...p,
    status: 'Proposed',
    hours: hours(p.minutes),
    required: p.steps[0]?.required[0] ?? '',
    optional: '',
  });
  issues.push(...alignment.issues);
  if (
    p.steps.some((z) =>
      /clickbait|mislead|guaranteed results|hide sponsorship/i.test(z.intent + ' ' + z.spec),
    )
  )
    issues.push('An output conflicts with editorial requirements.');
  return result(issues, 'Complete declarative sequence');
}
export function evaluateApprovalFreshness(s: Desk, p: Plan) {
  const r = reviewOf(s, p);
  return result(
    !r ||
      !isHead(s, p) ||
      r.status !== 'Approved' ||
      r.commitment !== p.commitment ||
      r.decision !== p.decision ||
      r.scope !== p.scope ||
      !r.authorization ||
      Date.parse(r.expires) <= Date.parse(s.now)
      ? ['Exact current approval required.']
      : [],
    'Approved · ' + r?.id,
  );
}
export function evaluateReadinessStage(s: Desk, p: Plan, stage: Stage, preApproval = false) {
  const checks: Receipt[] = [],
    deploy = stage === 'Deployment',
    prep = !deploy,
    composition = stage === 'Composition';
  const add = (
    name: string,
    owner: Receipt['owner'],
    ok: boolean,
    reason: string,
    evidence: string[],
    required = true,
    skip = false,
  ) => {
    const id =
      ref(p) +
      ' · ' +
      stage +
      ' · ' +
      name +
      ' · ' +
      s.now +
      ' · ' +
      evidence.join('/') +
      ' · ' +
      (skip ? 'N/A' : ok ? 'Pass' : reason);
    const expires = s.books.proofs
      .filter((z) => evidence.includes(z.id))
      .reduce(
        (earliest, z) => (Date.parse(z.expires) < Date.parse(earliest) ? z.expires : earliest),
        p.due,
      );
    checks.push({
      workspaceId: s.workspaceId,
      channelRef: s.channelRef,
      id,
      plan: ref(p),
      stage,
      requirement: name,
      owner,
      mandatory: required && !skip,
      outcome: skip
        ? 'Not applicable'
        : ok
          ? 'Pass'
          : reason.includes('Unknown')
            ? 'Unknown'
            : reason.includes('pending') || reason.includes('required')
              ? 'Pending'
              : 'Fail',
      reason: skip
        ? composition
          ? 'Structural review only. Sharing and capacity are checked separately.'
          : 'No audience exposure at this stage.'
        : reason,
      evidence,
      at: s.now,
      expires,
      limit: 'Simulated strategic review only',
      isSimulated: true,
    });
  };
  const refs = validateStrategicReferences(s, p),
    plan = validateInterventionPlan(s, p),
    cap = evaluateCapacityCompatibility(s, p),
    app = evaluateKnowledgeApplicability(s, p),
    skills = resolveCapabilityRequirements(s, p),
    mc = validateMeasurementContract(s, p),
    feasible = proof(s, p, 'Feasibility'),
    approval = evaluateApprovalFreshness(s, p);
  const permit =
    !s.books.denied &&
    [
      s.permission,
      s.derivedPermission,
      s.sharePermission,
      s.allocation.governance,
      s.allocation.rights,
    ].every((z) => z === 'Allowed');
  add('Strategic references', 'Strategy', refs.ok, refs.reason, [
    p.decision,
    p.commitment,
    p.doctrine,
  ]);
  add('Composition & doctrine', 'Strategy', plan.ok, plan.reason, [ref(p)]);
  add(
    'Committed capacity',
    'Production Plan',
    cap.ok,
    cap.reason,
    [p.envelope, ...cap.held],
    true,
    composition,
  );
  add(
    'Permission & rights',
    'AI System',
    permit,
    permit ? 'Local scope allowed' : 'Unknown or denied authorization.',
    ['DEMO-SCOPE'],
    true,
    composition,
  );
  add(
    'Applicability',
    'Analyze / Learning',
    app.ok,
    app.reason,
    [p.knowledge, app.receipt?.id ?? ''],
    true,
    prep,
  );
  add(
    'Required capabilities',
    'AI System',
    skills.every((x) => x.optional || x.ready),
    'Required outputs ' +
      (skills.every((x) => x.optional || x.ready) ? 'reviewed' : 'pending · check alternatives'),
    skills.flatMap((x) => (x.receipt ? [x.receipt] : [])),
    true,
    prep,
  );
  add(
    'Measurement',
    'Analyze / Experiments',
    mc.ok,
    mc.reason,
    [mc.baseline?.id ?? '', mc.protocol?.id ?? ''],
    true,
    prep,
  );
  add(
    'Feasibility',
    'Production Plan',
    !!feasible && s.allocation.production === 'Allowed',
    feasible ? 'Check production scope' : 'Feasibility pending',
    [feasible?.id ?? ''],
    true,
    prep,
  );
  if (!prep) {
    const tier = validateEscalationProposal(s, p);
    add('Tier', 'Strategy', tier.ok, tier.reason, [p.tier]);
  }
  if (deploy && !preApproval)
    add('Plan approval', 'Strategy', approval.ok, approval.reason, [reviewOf(s, p)?.id ?? '']);
  for (const z of skills.filter((x) => x.optional && !x.ready))
    add('Optional · ' + z.id, 'AI System', false, z.validation, [z.id], false);
  return summarizeReadiness(checks, stage);
}
export function summarizeReadiness(checks: Receipt[], stage: Stage) {
  const required = checks.filter((x) => x.mandatory);
  if (!required.length) return { ...result(['No required checks.']), checks, total: 0, passed: 0 };
  return {
    ...result(
      required.filter((x) => x.outcome !== 'Pass').map((x) => x.requirement + ' · ' + x.reason),
      'Ready for ' + stage.toLowerCase(),
    ),
    checks,
    total: required.length,
    passed: required.filter((x) => x.outcome === 'Pass').length,
  };
}
export function validatePlanApproval(s: Desk, p: Plan) {
  return evaluateReadinessStage(s, p, 'Deployment', true);
}
