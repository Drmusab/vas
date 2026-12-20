import { growthReferences, opportunityPin } from '../analyze/growth-opportunities.ts';
import type { PermissionEvaluationResult } from '../ai-system/domain.ts';
import {
  activeObjectives,
  day,
  doctrine,
  ref,
  result,
  same,
  scoped,
  type Context,
  type Desk,
  type Policy,
} from './domain.ts';
import { evaluateCapabilityRequirements, registryVersion } from './assessment.ts';
import { detectDoctrineContradictions, validateStrategicObjective } from './doctrine.ts';
import { calculateFinancialScenario } from './economics.ts';
import {
  cycleScope,
  inCycle,
  levels,
  type GrowthThesis,
  type AllocationDraft,
  type GateStatus,
  type GrowthCommitmentLevel,
  type GrowthCommitmentProposal,
  type StrategicGateEvaluation,
} from './allocation.ts';
import { findChild, sliceFor, validateAllocationPlan, currentPlan, duration } from './capacity.ts';

export const catalog = (s: Desk) => (s.loaded ? growthReferences(s) : []);
export const source = (s: Desk, pin: string) => catalog(s).find((z) => opportunityPin(z) === pin);
export const chosen = (s: Desk, d = s.draft.allocation) =>
  d.theses.find((t) => t.id === s.allocation.thesis);
export const applicable = (s: Desk, d = s.draft.allocation) =>
  d.theses.find((t) => t.opportunities.includes(s.allocation.opportunity));
export const latestProposals = (s: Desk) =>
  s.allocation.proposals.filter((p, i, a) => a.findLastIndex((v) => v.id === p.id) === i);
export const reviewed = (s: Desk, id: string | null) =>
  s.decisions.find(
    (r): r is import('./allocation.ts').AllocationDecision =>
      'proposal' in r && ref(r) === id && same(s, r) && r.status === 'Approved',
  );
export const authorized = (s: Desk) =>
  latestProposals(s).filter(
    (p) => p.status === 'Approved' && reviewed(s, p.decision) && inCycle(p, cycleScope),
  );
export function validateOpportunityReferences(s: Desk, t: GrowthThesis) {
  const issues: string[] = [];
  if (
    !same(s, t) ||
    !t.opportunities.length ||
    new Set(t.opportunities).size !== t.opportunities.length
  )
    issues.push('Use distinct in-scope opportunities.');
  for (const key of t.opportunities) {
    const o = source(s, key);
    if (
      !o ||
      o.status !== 'eligible' ||
      o.freshness !== 'current' ||
      s.allocation.withdrawn === key
    )
      issues.push(key + ' is unavailable or ineligible.');
  }
  return result(issues);
}
export function validateGrowthThesis(s: Desk, t: GrowthThesis) {
  const doc = doctrine(s),
    issues = validateOpportunityReferences(s, t).issues;
  if (
    t.archived ||
    t.doctrine !== ref(doc) ||
    !doc.audiences.some((a) => a.Name === t.audience) ||
    !t.pillars.length ||
    t.pillars.some((id) => !doc.pillars.some((x) => x.id === id && x.active))
  )
    issues.push('Reconcile thesis, audience and pillar with the approved doctrine.');
  if (
    !t.objectives.length ||
    t.objectives.some(
      (id) =>
        !activeObjectives(s).some((o) => ref(o) === id && validateStrategicObjective(s, o).ok),
    )
  )
    issues.push('Link current approved objectives.');
  if (
    [
      t.title,
      t.rationale,
      t.need,
      t.value,
      t.mechanism,
      t.assumptions,
      t.falsification,
      t.criteria,
      t.cost,
    ].some((v) => !v.trim())
  )
    issues.push(
      'Document the mechanism, assumptions, trade-offs, evaluation and falsification conditions.',
    );
  if (!Number.isFinite(Date.parse(t.reviewDue)) || t.reviewDue <= day(s))
    issues.push('Thesis review is due.');
  if (
    t.hypotheses.some(
      (id) => !s.decisions.some((r) => 'plan' in r && ref(r.plan.hypothesis) === id && same(r, s)),
    )
  )
    issues.push('Hypothesis revision is missing.');
  return result(issues);
}
export function evaluatePrerequisiteEligibility(s: Desk, key: string) {
  return result(
    s.allocation.relations
      .filter(
        (r) =>
          inCycle(r, cycleScope) &&
          r.target === key &&
          r.kind === 'Prerequisite' &&
          r.status !== 'Contradicted' &&
          !s.allocation.completed.includes(r.source),
      )
      .map((r) => 'Awaiting ' + r.source + ' · ' + r.reason),
  );
}
export function detectOpportunityConflicts(s: Desk, d: AllocationDraft, key: string) {
  const issues = evaluatePrerequisiteEligibility(s, key).issues;
  if (d.theses.filter((t) => t.opportunities.includes(key)).length > 1)
    issues.push('Overlapping thesis assignment.');
  for (const r of s.allocation.relations) {
    if (
      !inCycle(r, d.plan) ||
      r.status === 'Contradicted' ||
      !['Audience conflict', 'Substitute', 'Competing'].includes(r.kind) ||
      ![r.source, r.target].includes(key)
    )
      continue;
    const other = key === r.source ? r.target : r.source;
    if ((findChild(d.plan, other)?.minutes ?? 0) > 0) issues.push(other + ' · ' + r.reason);
  }
  return result(issues);
}
const active = levels.filter((x) => x !== 'Defer');
const material: GrowthCommitmentLevel[] = ['Validate', 'Commit'];
const permission = (p: Policy): GateStatus => {
  const effect: PermissionEvaluationResult['effect'] =
    p === 'Allowed' ? 'allow' : p === 'Denied' ? 'deny' : 'require-approval';
  return effect === 'allow' ? 'pass' : effect === 'deny' ? 'block' : 'unknown';
};
export function allocationSkills(s: Desk, key: string) {
  const required = key === 'OPP-021@r1' ? 'series-universe-skill' : 'content-decision-skill';
  const opts = [
    'channel-positioning-uvp-skill',
    'content-pillars-skill',
    'franchise-to-channel-strategy-skill',
    'channel-goal-scorecard-skill',
    'niche-selection-skill',
    'creator-experimentation-learning-loop-skill',
  ];
  return [required, ...opts].map(
    (id, i) =>
      evaluateCapabilityRequirements(s, { required, optional: id, skillRevision: registryVersion })[
        i ? 1 : 0
      ],
  );
}
export function evaluateDoctrineAlignment(s: Desk, t: GrowthThesis, d: AllocationDraft) {
  const doc = doctrine(s);
  const conflict =
    detectDoctrineContradictions(s, doc).some((r) => r.block) ||
    /mislead|clickbait|hide sponsorship|guaranteed (results|profits|success)/i.test(
      [t.mechanism, t.title, t.rationale, t.value].join(' '),
    );
  return (
    !conflict &&
    t.doctrine === ref(doc) &&
    d.plan.doctrine === ref(doc) &&
    doc.status === 'Approved'
  );
}
export function evaluateCommitmentEligibility(
  q: Context,
  d: AllocationDraft,
  t: GrowthThesis,
  key: string,
  approved = false,
) {
  const { s } = q,
    a = s.allocation,
    o = source(s, key),
    sl = sliceFor(d.plan, ref(t)),
    child = sl?.children.find((c) => c.opportunity === key);
  const level = child?.requested ?? t.requested,
    minutes = child?.minutes ?? 0,
    doc = doctrine(s),
    gates: StrategicGateEvaluation[] = [];
  function add(
    name: string,
    owner: string,
    requirement: string,
    status: GateStatus,
    reason: string,
    evidence: string[],
    applies: readonly GrowthCommitmentLevel[] = active,
    mandatory = true,
    validUntil = t.reviewDue,
  ) {
    const appliesHere = applies.includes(level);
    gates.push({
      ...cycleScope,
      id: name + ' · ' + key + ' · ' + ref(d.plan),
      subject: ref(t),
      name,
      owner,
      requirement,
      status: appliesHere ? status : 'not-applicable',
      reason: appliesHere ? reason : 'No resources authorized at this level.',
      mandatory: appliesHere && mandatory,
      evidence,
      applies: [...applies],
      at: s.now,
      validUntil,
      isSimulated: true,
    });
  }
  const ok = (v: boolean): GateStatus => (v ? 'pass' : 'block');
  const scope =
    scoped(q) &&
    same(s, t) &&
    same(s, d.plan) &&
    inCycle(d.plan, cycleScope) &&
    !!child &&
    !!o &&
    t.opportunities.includes(key);
  add(
    'Scope',
    'Analyze / Opportunities',
    'Scoped V16 revision',
    ok(scope),
    scope ? 'Source linked' : 'Missing or mismatched source, channel or pool.',
    [key],
    levels,
  );
  const aligned = evaluateDoctrineAlignment(s, t, d);
  add(
    'Doctrine',
    'Doctrine & Positioning',
    'Respect editorial boundaries',
    ok(aligned),
    aligned ? 'Doctrine aligned' : 'Doctrine revision or editorial conflict.',
    [ref(doc)],
  );
  const valid = validateGrowthThesis(s, t);
  add(
    'Objectives',
    'Strategy',
    'Current objectives and testable thesis',
    ok(valid.ok),
    valid.reason,
    t.objectives,
  );
  const unsupported =
    !o ||
    !o.supportingEvidenceRefs.length ||
    ['insufficient', 'not-assessed'].includes(o.evidenceStatus);
  const stale =
    s.window !== 28 ||
    (o && Date.parse(s.now) - Date.parse(o.updatedAt) > 30 * 86400000) ||
    !['Available', 'Partial'].includes(s.signal);
  const priorOutcomes = a.outcomes.filter((z) =>
    a.proposals.some((p) => p.decision === z.decision && p.opportunity === key),
  );
  const contradicted =
    s.newConflict ||
    o?.evidenceStatus === 'contradicted' ||
    priorOutcomes.at(-1)?.result.validity === 'not-supported';
  const adequate =
    !unsupported &&
    !stale &&
    !contradicted &&
    o?.evidenceStatus === 'supported' &&
    s.signal === 'Available';
  const evidenceStatus = adequate
    ? 'pass'
    : level === 'Explore'
      ? 'warn'
      : level === 'Commit' || contradicted || unsupported || stale
        ? 'block'
        : 'warn';
  add(
    'Evidence',
    'Analyze / Opportunities',
    'Relevant evidence for the requested level',
    evidenceStatus,
    contradicted
      ? 'Contradictory finding. Reassess the thesis.'
      : stale
        ? 'Window or observation is stale or unavailable.'
        : adequate
          ? 'Scoped evidence supports testing this direction.'
          : (o?.evidenceStatus ?? 'Missing') + ' · bounded investigation or validation only.',
    [
      ...t.support,
      ...t.counter,
      ...priorOutcomes.map((z) => z.result.id),
      ...(s.newConflict ? ['AF-COUNTER'] : []),
    ],
  );
  const rights = permission(a.rights);
  add(
    'Rights',
    'Media Library',
    'Permitted use',
    rights,
    rights === 'pass' ? 'Illustrative rights receipt' : 'Rights unknown or denied.',
    ['MEDIA-DEMO-12'],
  );
  const safe = [a.governance, s.permission, s.derivedPermission, s.sharePermission];
  const safety = safe.some((v) => v === 'Denied')
    ? 'block'
    : safe.every((v) => v === 'Allowed')
      ? 'pass'
      : 'unknown';
  add(
    'Quality & safety',
    'AI System / Governance',
    'Derive, share and propose',
    safety,
    safety === 'pass' ? 'Simulated policy allows this request.' : 'Permission denied or unknown.',
    ['GOV-DEMO-12'],
  );
  const production = permission(a.production);
  add(
    'Feasibility',
    'Production Plan',
    'Operational prerequisites',
    production,
    production === 'pass' ? 'Demo prerequisites available.' : 'Feasibility unavailable.',
    ['PP-12'],
    material,
  );
  const plan = validateAllocationPlan(s, d);
  const cap =
    level === 'Defer'
      ? minutes === 0
      : minutes > 0 &&
        (level !== 'Explore' || minutes <= 480) &&
        (level !== 'Validate' || minutes <= 960);
  const affected = authorized(s).filter(
    (p) =>
      p.opportunity !== key &&
      (findChild(d.plan, p.opportunity)?.minutes !== p.proposedTotalMinutes ||
        findChild(d.plan, p.opportunity)?.requested !== p.requested ||
        !d.theses.find((t) => t.opportunities.includes(p.opportunity) && ref(t) === p.thesis)),
  );
  add(
    'Capacity',
    'Production Plan',
    'Explore ≤ 8h · Validate ≤ 16h · protect reserve',
    !cap
      ? 'block'
      : level === 'Defer'
        ? 'pass'
        : !d.envelope || a.missingEnvelope
          ? 'unknown'
          : ok(plan.ok && !affected.length),
    !cap
      ? 'Check target hours for ' + level
      : level === 'Defer'
        ? 'Zero new hours.'
        : affected.length
          ? 'Review release of ' + affected.map((p) => p.opportunity).join(', ') + ' first.'
          : plan.reason,
    [d.plan.envelope],
    levels,
    true,
    d.envelope?.expiresAt,
  );
  const collision = detectOpportunityConflicts(s, d, key);
  add(
    'Dependencies',
    'Strategy',
    'Resolve collisions and prerequisites',
    collision.ok ? 'pass' : level === 'Explore' ? 'warn' : 'block',
    collision.reason,
    [key],
  );
  const skills = allocationSkills(s, key);
  add(
    'Capability',
    'AI System / Skills',
    'Required skill reference and authority',
    skills.some((k) => k.block) ? 'block' : skills.some((k) => !k.ready) ? 'warn' : 'pass',
    skills.some((k) => k.block)
      ? 'Required capability is unavailable.'
      : skills.some((k) => !k.ready)
        ? 'Optional capability unavailable.'
        : 'Prototype references only.',
    skills.map((k) => k.id),
  );
  const scenario = s.draft.scenarios.find((f) => f.label === s.focusScenario)!;
  const economics = calculateFinancialScenario(scenario);
  add(
    'Economics',
    'Monetization & Economics',
    'Explicit scenario assumptions',
    economics.issues.length
      ? 'unknown'
      : (economics.economicContribution ?? 0) < 0
        ? 'warn'
        : 'pass',
    economics.issues.join(' ') ||
      'Conditional contribution ' + scenario.currency + ' ' + economics.economicContribution,
    [ref(scenario)],
    material,
  );
  const tags = t.primary === 'Tags Hygiene' || key === 'OPP-045@r1';
  if (tags)
    add(
      'Metadata',
      'Analyze / Opportunities',
      'Material defect for substantial tag effort',
      ok(minutes <= 120 || !!o?.supportingEvidenceRefs.some((r) => r.entityId === 'AF-TAGS')),
      'Over 2h requires a documented material defect.',
      t.support,
    );
  add(
    'Approval',
    'Growth Command Center',
    'Human decision before handoff',
    approved ? 'pass' : 'unknown',
    approved ? 'Reviewed record linked.' : 'Human review required before adoption.',
    [ref(d.plan)],
    levels,
    true,
  );
  const issues = gates
    .filter((g) => g.name !== 'Approval' && g.mandatory && ['unknown', 'block'].includes(g.status))
    .map((g) => g.name + ' · ' + g.reason);
  if (!t.cost.trim() || !t.criteria.trim() || !t.falsification.trim())
    issues.push('Record opportunity cost, evaluation and falsification conditions.');
  return {
    ...result(issues, level + ' · ' + duration(minutes) + ' ready for review'),
    gates,
    level,
    minutes,
    skills,
  };
}
export function evaluateSunsetConditions(s: Desk, p: GrowthCommitmentProposal) {
  const issues: string[] = [],
    d = s.draft.allocation;
  if (!same(s, p) || !inCycle(p, d.plan) || !reviewed(s, p.decision) || p.status !== 'Approved')
    issues.push('No active approval.');
  if (!authorized(s).some((x) => ref(x) === ref(p))) issues.push('Commitment superseded.');
  if (!source(s, p.opportunity) || s.allocation.withdrawn === p.opportunity)
    issues.push('Source opportunity unavailable.');
  if (day(s) >= p.reviewDue) issues.push('Review deadline reached.');
  if (
    d.plan.doctrine !== ref(doctrine(s)) ||
    !s.allocation.revisions.some(
      (x) => ref(x.plan) === p.plan && x.plan.doctrine === ref(doctrine(s)),
    )
  )
    issues.push('Doctrine changed.');
  if (
    s.newConflict ||
    (p.requested === 'Commit' && s.signal !== 'Available') ||
    !['Available', 'Partial'].includes(s.signal) ||
    s.window !== 28 ||
    s.allocation.outcomes.some(
      (z) => z.decision === p.decision && z.result.validity === 'not-supported',
    )
  )
    issues.push('Evidence expired or contradicted.');
  if (
    !d.envelope ||
    s.allocation.missingEnvelope ||
    ref(d.envelope) !== p.envelope ||
    Date.parse(d.envelope.expiresAt) <= Date.parse(s.now) ||
    !currentPlan(s)
  )
    issues.push('Capacity needs review.');
  if (
    [
      s.permission,
      s.derivedPermission,
      s.sharePermission,
      s.allocation.governance,
      s.allocation.rights,
      s.allocation.production,
    ].some((v) => v !== 'Allowed') ||
    allocationSkills(s, p.opportunity).some((k) => k.block)
  )
    issues.push('Permissions, rights or capability changed.');
  if (!detectOpportunityConflicts(s, d, p.opportunity).ok || !validateAllocationPlan(s, d).ok)
    issues.push('Resolve current resource or dependency conflict.');
  const target = findChild(d.plan, p.opportunity);
  const thesis = d.theses.find((t) => ref(t) === p.thesis);
  if (
    !thesis ||
    !evaluateDoctrineAlignment(s, thesis, d) ||
    !validateGrowthThesis(s, thesis).ok ||
    target?.minutes !== p.proposedTotalMinutes ||
    target.requested !== p.requested
  )
    issues.push('Thesis or target changed. Review a new revision.');
  if (!s.draft.scenarios.some((f) => ref(f) === p.scenario))
    issues.push('Economic assumptions changed.');
  return result(issues, 'Current');
}
