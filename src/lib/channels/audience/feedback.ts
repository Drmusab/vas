import { buildCrossModuleHandoff } from '../engine.ts';
import { utc } from '../publishing/contract.ts';
import {
  targets,
  category,
  audit,
  type FeedbackEvidencePacket,
  type Scope,
  type Interaction,
  type Community,
  type Target,
} from './domain.ts';
import { available, thread } from './registry.ts';
import { publication } from './context.ts';
import { edit, thanks, eligibility, save } from './response.ts';

// Reviewed projection is scoped to this exact private fixture and revision. No arbitrary free text crosses modules.
export function projection(c: Community, i: Interaction, target: Target) {
  if (!Object.hasOwn(targets, target) || !available(c, i) || !c.records.includes(i) || i.outgoing)
    return null;
  if (i.visibility === 'Private')
    return i.id === 'INT-048' && i.revision === 1 && target === 'Story Intelligence'
      ? 'Could you show a practical example of retrieval?'
      : null;
  if (
    /@|https?:|\d{7,}/i.test(i.body) ||
    ['Possible spam', 'Privacy'].includes(i.category) ||
    ['Possible spam', 'Privacy'].includes(category(c, i))
  )
    return null;
  return i.body;
}
export function capture(
  scope: Scope,
  c: Community,
  i: Interaction,
  target: Target,
  reviewed: boolean,
  counter: string | null = null,
) {
  const observation = projection(c, i, target),
    ctx = publication(scope, i),
    t = thread(c, i);
  const other = c.records.find(
    (x) =>
      x.id === counter && x.id !== i.id && x.visibility === 'Public' && projection(c, x, target),
  );
  if (
    !reviewed ||
    !observation ||
    scope.ws !== c.workspaceId ||
    (counter && (!other || i.visibility === 'Private'))
  )
    return null;
  const existing = c.packets.find(
    (p) =>
      p.interaction === i.id &&
      p.target === target &&
      !['Invalidated', 'Declined'].includes(p.stage),
  );
  if (existing) return existing;
  const p: FeedbackEvidencePacket = {
    id: 'FEP-' + (c.packets.length + 1),
    revision: 1,
    workspaceId: scope.ws,
    interaction: i.id,
    nativeRevision: i.revision,
    snapshot: t.snapshot,
    target,
    publication: ctx.record?.id ?? null,
    publishedRevision: ctx.pinned?.id ?? null,
    sources: [...ctx.sources],
    category: category(c, i),
    observation,
    interpretation: 'Reviewer hypothesis · ' + targets[target],
    counter,
    counterRevision: other?.revision ?? null,
    coverage:
      'One imported observation · reach unknown · not representative' +
      (t.gaps.length ? ' · ' + t.gaps.join(', ') : ''),
    privacy: i.visibility === 'Private' ? 'Redacted excerpt only' : 'Public excerpt reviewed',
    expires: i.retainUntil,
    created: c.now,
    stage: 'Proposed',
    resolution: null,
  };
  c.packets.unshift(p);
  audit(c, i.id, p.id + ' · privacy and context reviewed');
  return c.packets[0];
}
export function resolutionRef(scope: Scope, c: Community, p: FeedbackEvidencePacket) {
  const i = c.records.find((x) => x.id === p.interaction);
  if (
    !i ||
    !available(c, i) ||
    scope.ws !== p.workspaceId ||
    p.target !== 'Research Lab' ||
    !p.publishedRevision
  )
    return null;
  const ctx = publication(scope, i);
  return ctx.current && p.publishedRevision === ctx.pinned?.id ? ctx.evidence : null;
}
type Step =
  | 'Route'
  | 'Accept'
  | 'Decline'
  | 'Resolve'
  | 'Insufficient evidence'
  | 'Follow-up'
  | 'Reopen'
  | 'Withdraw';
export function transition(
  scope: Scope,
  c: Community,
  p: FeedbackEvidencePacket,
  step: Step,
  ref: string | null = null,
) {
  const i = c.records.find((x) => x.id === p.interaction);
  if (
    !i ||
    !c.packets.includes(p) ||
    scope.ws !== c.workspaceId ||
    p.workspaceId !== scope.ws ||
    p.stage === 'Invalidated'
  )
    return false;
  const ctx = publication(scope, i);
  const counter = c.records.find((x) => x.id === p.counter);
  const valid =
    available(c, i) &&
    utc(c.now) < utc(p.expires) &&
    i.revision === p.nativeRevision &&
    projection(c, i, p.target) === p.observation &&
    category(c, i) === p.category &&
    (!p.counter ||
      (counter && counter.revision === p.counterRevision && projection(c, counter, p.target))) &&
    (ctx.pinned?.id ?? null) === p.publishedRevision;
  const previews = scope.d.handoffPreviews;
  const receipt = previews.find(
    (h) =>
      h.sourceEntityRef === p.id && h.workspaceId === scope.ws && h.destinationModule === p.target,
  );
  if (step === 'Withdraw' || !valid) {
    p.stage = 'Invalidated';
    p.observation = '';
    p.interpretation = '';
    p.resolution = null;
    p.privacy = 'Withdrawn';
    scope.d.handoffPreviews = previews.filter(
      (h) => h.workspaceId !== scope.ws || h.sourceEntityRef !== p.id,
    );
  } else if (
    step === 'Route' &&
    p.stage === 'Proposed' &&
    !receipt &&
    p.snapshot === thread(c, i).snapshot
  ) {
    previews.unshift(
      buildCrossModuleHandoff({
        id: 'HND-AUD-' + p.id,
        workspaceId: scope.ws,
        destinationModule: p.target,
        sourceEntityRef: p.id,
        title: 'Community review · ' + p.id,
        payloadSummary:
          targets[p.target] +
          ' · ' +
          p.coverage +
          ' · ' +
          p.privacy +
          '. Reference only. Human review required.',
        createdAt: c.now,
      }),
    );
    p.stage = 'Routed';
  } else if (!receipt) return false;
  else if (step === 'Accept' && p.stage === 'Routed') {
    p.stage = 'Accepted';
    scope.d.handoffPreviews = previews.map((h) =>
      h === receipt ? { ...h, status: 'acknowledged-locally' } : h,
    );
  } else if (step === 'Decline' && p.stage === 'Routed') {
    p.stage = 'Declined';
  } else if ((step === 'Resolve' || step === 'Insufficient evidence') && p.stage === 'Accepted') {
    if (step === 'Resolve' && (!ref || ref !== resolutionRef(scope, c, p))) return false;
    p.stage = 'Resolved';
    p.resolution = {
      ref: step === 'Resolve' && ref ? ref : 'LOCAL-REVIEW-' + p.id + '-' + p.revision,
      at: c.now,
      reviewer: 'Demo receiving editor',
      explanation:
        step === 'Resolve'
          ? 'Published description located. The observation remains unverified.'
          : 'Insufficient evidence for a change. No corrective action recorded.',
      followUp: false,
    };
  } else if (step === 'Reopen' && p.stage === 'Resolved') {
    p.stage = 'Accepted';
    p.resolution = null;
  } else if (
    step === 'Follow-up' &&
    p.stage === 'Resolved' &&
    p.resolution &&
    !p.resolution.followUp
  ) {
    const gate = eligibility(scope, c, i);
    if (
      !gate ||
      gate.pending ||
      i.visibility !== 'Public' ||
      c.packets.some((x) => x.interaction === i.id && x.resolution?.followUp)
    )
      return false;
    const e = c.edits[i.id];
    save(c, i);
    e.occurrence = 'Follow-up';
    e.authorization = null;
    edit(c, i, {
      body: gate.ctx.evidence === p.resolution.ref ? gate.ctx.quote : thanks,
      evidence: gate.ctx.evidence === p.resolution.ref ? p.resolution.ref : null,
      locale: 'en',
    });
    e.revision++;
    e.undo = [];
    e.redo = [];
    p.resolution.followUp = true;
  } else return false;
  p.revision++;
  audit(
    c,
    i.id,
    p.id +
      ' · ' +
      step +
      ' · ' +
      p.stage +
      (step === 'Decline' ? ' · outside receiving scope' : ''),
  );
  return valid || step === 'Withdraw';
}
export function moderationPreview(c: Community, i: Interaction) {
  const e = c.edits[i.id],
    action = e.draft.disposition;
  const affected = e.draft.broad
    ? c.records.filter((x) => !x.outgoing && available(c, x) && x.visibility === 'Public')
    : [i];
  const protectedCount = affected.filter(
    (x) =>
      x.category === 'Disagreement' ||
      category(c, x) === 'Disagreement' ||
      x.category === 'Correction report',
  ).length;
  const remote = action === 'Delete' || action === 'Hide';
  return {
    affected,
    protectedCount,
    remote,
    blocked: remote || e.draft.broad || !e.draft.reason.trim() || !available(c, i),
    explanation: remote
      ? 'Unsupported · no moderation authority'
      : e.draft.broad
        ? 'Broad rule blocked · narrow to one record'
        : !e.draft.reason.trim()
          ? 'Supply a behavior-based rationale'
          : 'Local review only',
  };
}
export function moderate(c: Community, i: Interaction, step: 'Proposed' | 'Reviewed' | 'Rejected') {
  const e = c.edits[i.id];
  if (!e || !available(c, i) || !c.records.includes(i)) return false;
  if (step === 'Proposed') {
    if (moderationPreview(c, i).blocked || e.moderation?.state === 'Proposed') return false;
    e.moderation = {
      revision: i.revision,
      reason: e.draft.reason,
      action: e.draft.disposition,
      broad: e.draft.broad,
      state: step,
      at: c.now,
    };
  } else if (
    e.moderation &&
    e.moderation.state !== 'Rejected' &&
    (step === 'Rejected' || e.moderation.revision === i.revision)
  )
    e.moderation.state = step;
  else return false;
  e.authorization = null;
  audit(c, i.id, 'Local moderation · ' + step);
  return true;
}
