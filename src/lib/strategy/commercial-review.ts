import { canonical } from '../channels/publishing/contract.ts';
import {
  activeObjectives,
  addEvent,
  day,
  deny,
  doctrine,
  lock,
  modes,
  ref,
  same,
  scoped,
  version,
  yes,
  type Desk,
  type Context,
} from './domain.ts';
import { recordDecision } from './decisions.ts';
import { registryVersion, evaluateCapabilityRequirements } from './assessment.ts';
import { fromMajor } from '../shared/economics/money.ts';
import { validateInvestmentLimits } from '../shared/economics/validation.ts';
import { evidenceFor } from './commercial-evidence.ts';
import { selected, statement, investment } from './commercial-selectors.ts';
import type { CommercialProposal, EconomicDecision, Request } from './commercial.ts';
export const decisionFor = (s: Desk, p: CommercialProposal) =>
  s.decisions.find(
    (d): d is EconomicDecision => 'proposalRef' in d && d.proposalRef === ref(p) && same(s, d),
  );
export const submission = (s: Desk, p: CommercialProposal) =>
  s.economy.submissions.find((x) => x.proposal === ref(p));
export function statusFor(s: Desk, p: CommercialProposal) {
  if (s.economy.superseded.includes(ref(p))) return 'Superseded';
  return decisionFor(s, p)?.status ?? (submission(s, p) ? 'Submitted' : 'Draft');
}
type Check = {
  title: string;
  state: 'Pass' | 'Warning' | 'Blocked' | 'Unknown';
  source: string;
  detail: string;
  required: boolean;
};
export function evaluateMonetizationReadiness(s: Desk, p: CommercialProposal) {
  const f = selected(s),
    e = s.economy,
    model = f?.models.find((m) => ref(m) === p.model),
    commercial = p.intent === 'Commercial pilot';
  const checks: Check[] = [];
  function check(
    title: string,
    source: string,
    ok: boolean | null,
    detail: string,
    required = true,
  ) {
    checks.push({
      title,
      source,
      detail,
      required,
      state: ok ? 'Pass' : !required ? 'Warning' : ok === null ? 'Unknown' : 'Blocked',
    });
  }
  const packet = evidenceFor(s);
  const skills = p.capabilities.map(
    (id) =>
      evaluateCapabilityRequirements(s, {
        required: id,
        optional: '',
        skillRevision: p.registryRef,
      })[0],
  );
  const fresh = day(s) < packet.validUntil && same(s, packet),
    permitted =
      packet.accessible &&
      [s.allocation.governance, s.sharePermission, s.derivedPermission, s.permission].every(
        (z) => z === 'Allowed',
      );
  const reviewed =
    fresh &&
    permitted &&
    packet.reviewed &&
    packet.model === p.model &&
    packet.id === p.proofRef &&
    s.signal === 'Available' &&
    !s.newConflict;
  const authority =
    !!f &&
    !!model &&
    same(s, p) &&
    same(s, model) &&
    !e.superseded.includes(ref(p)) &&
    p.scenario === ref(f) &&
    !e.snapshots.some((x) => x.id === f.id && x.revision > f.revision) &&
    canonical(p.assumptions) === canonical(f.inputs.map(ref)) &&
    model.policy === p.policy &&
    model.objective === p.objective &&
    p.policy === ref(doctrine(s)) &&
    activeObjectives(s).some((o) => ref(o) === p.objective && o.status === 'Approved');
  check(
    'Revision & scope',
    p.scenario,
    authority,
    'Use the latest model, objective, doctrine and assumption revisions.',
  );
  check(
    'Evidence revision',
    packet.id,
    p.proofRef === packet.id && fresh && permitted,
    'Revisit the proposal after any change of evidence.',
  );
  check(
    'Governance',
    'Policy / DEMO v1',
    permitted && fresh && s.signal !== 'Restricted',
    'Requires current, allowed sharing, derivation and review authority.',
  );
  check(
    'Rights & licensing',
    'Media Library / RIGHTS v1',
    fresh && s.allocation.rights === 'Allowed' && permitted,
    'Summary review only. No license transfer.',
  );
  check(
    'Platform eligibility',
    model?.eligibility ?? 'Missing',
    reviewed ? true : null,
    'Account verification required before commercial work.',
    commercial,
  );
  check(
    'Country availability',
    'Channels / REGION v1',
    reviewed ? true : null,
    'Verify the account region for this offer.',
    commercial,
  );
  check(
    'Payout setup',
    'Channels / SETUP v1',
    reviewed ? true : null,
    'Confirm program setup with the account owner.',
    commercial,
  );
  check(
    'Demand validation',
    'Analyze / DEMAND v1',
    reviewed,
    'Requests for examples alone cannot establish willingness to pay.',
    commercial,
  );
  const { total, hours } = investment(p);
  check(
    'Investment limit',
    'Strategy / ' + ref(p),
    validateInvestmentLimits(total, p.cap, hours * 60, packet.capacity) &&
      p.loss.minorUnits <= p.cap.minorUnits,
    'Setup and monthly costs must fit the spending cap.',
  );
  check(
    'Strategic capacity',
    p.capacityRef,
    p.capacityRef === 'Growth Opportunities / PILOT-CAP v1' &&
      Number.isSafeInteger(hours) &&
      hours <= packet.capacity &&
      p.days <= p.months * 31 &&
      p.months <= 3,
    '42 hours over at most three months. No reservation.',
  );
  check(
    'Command Center limits',
    'Strategy / ' + s.capacity + ' hours · USD ' + s.budget,
    validateInvestmentLimits(total, fromMajor(s.budget), hours * 60, s.capacity),
    'The pilot must fit simulated capacity and cash limits. Investigation commits no funds.',
    commercial,
  );
  check(
    'Financial evidence',
    p.scenario,
    !!f && statement(s, f).isComplete && !!model?.included && model.lifecycle !== 'Retired',
    'Include the model and resolve missing or overlapping amounts.',
    commercial,
  );
  check(
    'Trust boundary',
    p.policy,
    !!p.trust.trim() &&
      !/hidden sponsor|undisclosed|guaranteed income/i.test(
        [p.offer, p.trust, p.rationale].join(' '),
      ),
    'Clear disclosure and independent editorial review required.',
  );
  check(
    'Offer integrity',
    p.model,
    !!model &&
      !!p.offer.trim() &&
      !!model.gap.trim() &&
      !!model.free.trim() &&
      !!p.alternative.trim() &&
      (!commercial || p.offer === model.value),
    'A change to the approved value proposition needs new evidence.',
  );
  check(
    'Fulfillment',
    p.capacityRef,
    s.allocation.production === 'Allowed' && !!model?.fulfillment.trim() && reviewed,
    'Confirm production capacity and support commitments.',
    commercial,
  );
  check(
    'Disclosure',
    p.policy,
    reviewed && !!model?.constraint.trim(),
    'Review disclosure placement and incentives.',
    commercial,
  );
  check(
    'Editorial independence',
    p.policy,
    reviewed && !s.newConflict,
    'Protect the free explanation and independent recommendations.',
    commercial,
  );
  check(
    'Capability references',
    p.registryRef,
    p.registryRef === registryVersion && skills.length > 0 && skills.every((z) => z.ready),
    'Registry and simulated permission check only. No skill execution.',
    commercial,
  );
  const proofs = checks.map((c) => c.title + ' · ' + c.source + ' · ' + c.state);
  return {
    checks,
    proofs,
    ok: checks.every((c) => c.state === 'Pass' || !c.required),
    commercial,
    reviewed,
    skills,
  };
}
const valid = (s: Desk, p: CommercialProposal) =>
  s.economy.proposals.some((z) => same(s, z) && canonical(z) === canonical(p));
export function submitCommercial(q: Context, p: CommercialProposal) {
  const { s } = q,
    g = evaluateMonetizationReadiness(s, p);
  if (!valid(s, p) || !scoped(q) || !g.ok || statusFor(s, p) !== 'Draft')
    return deny('Resolve mandatory checks or revise this submission.');
  s.economy.submissions.push(
    lock({ scenario: p.scenario, proposal: ref(p), proofs: g.proofs, stamp: s.now }),
  );
  s.economy.review = ref(p);
  s.mode = modes[0];
  addEvent(s, 'Economic review requested', ref(p), p.intent, [p.scenario, p.model]);
  return yes('Submitted for simulated Growth Command Center review');
}
export function decideCommercial(
  q: Context,
  p: CommercialProposal,
  status: EconomicDecision['status'],
  reason: string,
) {
  const { s } = q,
    g = evaluateMonetizationReadiness(s, p);
  if (
    !valid(s, p) ||
    !scoped(q) ||
    !reason.trim() ||
    statusFor(s, p) !== 'Submitted' ||
    s.mode !== modes[0]
  )
    return deny('Use the submitted proposal in Growth Command Center and record a reason.');
  if (
    status === 'Approved' &&
    (!g.ok || canonical(g.proofs) !== canonical(submission(s, p)?.proofs))
  )
    return deny('Evidence or scope changed. Revisit the proposal before approval.');
  const r: EconomicDecision = {
    ...version(s, 'DEC-' + ++s.sequence, s.now),
    proposalRef: ref(p),
    scenarioRef: p.scenario,
    status,
    reason,
    reviewer: 'Demo strategy editor',
    approvedAt: status === 'Approved' ? s.now : null,
    proofs: g.proofs,
    authority: p.intent + ' · planning only',
  };
  recordDecision(s, r, [
    ref(p),
    p.scenario,
    p.model,
    p.objective,
    p.policy,
    ...p.assumptions,
    ...g.proofs,
  ]);
  s.economy.review = '';
  s.economy.focus = ref(p);
  s.mode = modes[3];
  s.economy.episode = false;
  return yes(ref(r) + ' · ' + status + ' · ' + r.authority);
}
export const destinationsFor = (p: CommercialProposal) =>
  p.intent === 'Investigation'
    ? ['Research Lab', 'Analyze / Experiments']
    : [
        'Growth Opportunities',
        'Growth Playbooks',
        'Production Plan',
        'Series Studio',
        'AI System',
        'Analyze / Experiments',
      ];
export function prepareCommercialRequest(
  s: Desk,
  p: CommercialProposal,
  target: string,
): Request | null {
  const d = decisionFor(s, p),
    g = evaluateMonetizationReadiness(s, p);
  if (
    !valid(s, p) ||
    !d ||
    statusFor(s, p) !== 'Approved' ||
    !g.ok ||
    !destinationsFor(p).includes(target) ||
    canonical(d.proofs) !== canonical(g.proofs)
  )
    return null;
  return {
    workspaceId: s.workspaceId,
    channelRef: s.channelRef,
    id: [s.workspaceId, s.channelRef, ref(p), ref(d), target].join('/'),
    title: p.title,
    sourceEntityRef: ref(p),
    target,
    createdAt: s.now,
    authority: ref(d) + ' · ' + d.authority,
    scenario: p.scenario,
    assumptions: p.assumptions,
    status: 'Proposed',
    requiresHumanReview: true,
    payloadSummary:
      p.intent === 'Investigation'
        ? 'Request evidence only · ' + p.criteria
        : 'Prepare a scoped plan for review · ' + p.offer + ' · ' + p.stop,
  };
}
export function handoffCommercial(s: Desk, p: CommercialProposal, h: Request) {
  const next = prepareCommercialRequest(s, p, h.target);
  if (!next || canonical(h) !== canonical(next) || s.economy.requests.some((z) => z.id === h.id))
    return deny('Duplicate request or changed approval scope.');
  s.economy.requests.push(lock(h));
  addEvent(s, 'Simulated request', ref(p), h.target, [h.id, h.authority, p.scenario]);
  return yes('Proposed locally · no execution or spending authority');
}
