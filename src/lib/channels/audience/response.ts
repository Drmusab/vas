import type { OperationContract } from '../../ai-system/domain.ts';
import { evaluatePermissionPolicy } from '../../ai-system/context-governance-budget-engine.ts';
import { validateCapabilitySnapshot } from '../connected-channels-v28-engine.ts';
import { canonical, digest, utc } from '../publishing/contract.ts';
import { publication } from './context.ts';
import {
  audit,
  hour,
  stamp,
  type Community,
  type Draft,
  type Interaction,
  type Scope,
  type Attempt,
  type Receipt,
} from './domain.ts';
import { available, thread } from './registry.ts';

const policies = {
  youtube: { id: 'DEMO-YT-COMMENT@1', kind: 'Comment', hours: 24 },
  linkedin: { id: 'DEMO-LI-COMMENT@1', kind: 'Comment', hours: null },
};
export function windowFor(i: Interaction, now: string) {
  const p =
    i.platformId === 'youtube'
      ? policies.youtube
      : i.platformId === 'linkedin'
        ? policies.linkedin
        : null;
  const start = i.created ? utc(i.created) : NaN;
  const delta = utc(now) - start;
  const applies = p && p.kind === i.kind && i.visibility === 'Public';
  const valid = applies && delta >= 0;
  const remaining = valid && p.hours !== null ? Math.max(0, p.hours * hour - delta) : null;
  const expires = valid && p.hours !== null ? new Date(start + p.hours * hour).toISOString() : null;
  const status = !p
    ? 'Policy unavailable'
    : !applies
      ? 'Not applicable'
      : !valid
        ? 'Missing qualifying event'
        : remaining === null
          ? 'Unrestricted'
          : remaining
            ? 'Open'
            : 'Expired';
  return {
    id: p?.id ?? null,
    start: i.created,
    expires,
    remaining,
    status,
    ok: status === 'Open' || status === 'Unrestricted',
  };
}

// V28 allows package preparation on this route. No permission to post is inferred.
export function capability({ d, ws }: Scope, c: Community, i: Interaction) {
  const a = d.v28Connected,
    dest = i.destinationChannelRef;
  const channel = a.destinations.find((x) => x.id === dest && x.platformRef === i.platformId);
  const binding = a.workspaceBindings.find(
    (x) => x.workspaceId === ws && x.destinationRef === dest,
  );
  const link = a.connectionLinks.find(
    (x) => x.destinationRef === dest && x.isPrimaryRoute && x.status === 'active',
  );
  const connection = a.connections.find(
    (x) => x.id === link?.connectionRef && x.platformRef === i.platformId,
  );
  const snapshot = a.currentSnapshots.find(
    (x) =>
      x.connectionRef === connection?.id &&
      x.platformRef === i.platformId &&
      x.destinationRef === dest &&
      x.operation === 'reply',
  );
  const validation = validateCapabilitySnapshot({ snapshot, clockIso: c.now });
  const read = a.currentSnapshots.find(
    (x) =>
      x.connectionRef === connection?.id &&
      x.platformRef === i.platformId &&
      x.destinationRef === dest &&
      x.operation === 'read-comments',
  );
  const credential = a.credentialProjections.find(
    (x) => x.id === connection?.credentialStatusRef && x.connectionRef === connection?.id,
  );
  const grant = a.grants.find(
    (x) =>
      link?.grantRefs.includes(x.id) &&
      x.connectionRef === connection?.id &&
      x.platformRef === i.platformId &&
      x.status === 'granted' &&
      !!x.expiresAt &&
      utc(x.expiresAt) > utc(c.now) &&
      utc(x.observedAt) <= utc(c.now) &&
      read?.requiredScopeRefs.every(
        (r) => x.grantedScopeRefs.includes(r) && read.effectivePermissionRefs.includes(r),
      ),
  );
  const canRead = !!(
    grant &&
    read &&
    read.technicalAvailability === 'supported' &&
    read.applicationEntitlement === 'entitled' &&
    read.grantStatus === 'granted' &&
    read.quotaState === 'within-quota' &&
    validateCapabilitySnapshot({ snapshot: read, clockIso: c.now }).outcome === 'snapshot-valid' &&
    utc(read.observedAt) <= utc(c.now) &&
    credential?.state === 'valid' &&
    credential.expiresAt &&
    utc(credential.expiresAt) > utc(c.now)
  );
  const allowed = !!(
    canRead &&
    i.visibility === 'Public' &&
    ws === i.workspaceId &&
    ws === c.workspaceId &&
    c.permissionEpoch % 2 === 0 &&
    channel?.registrationStatus === 'active' &&
    channel.identityStatus === 'verified' &&
    binding?.status === 'active' &&
    binding.allowedOperations.includes('read-comments') &&
    binding.allowedDeliveryModes.includes('manual') &&
    connection?.lifecycle === 'connected' &&
    snapshot?.adapterRevisionRef &&
    snapshot.supportsManualPackagePrep &&
    snapshot.supportedDeliveryModes.includes('manual') &&
    snapshot.restrictionRefs.includes('VAS_POLICY_HUMAN_MANUAL_REPLY_ONLY') &&
    validation.outcome === 'snapshot-valid' &&
    utc(snapshot.observedAt) <= utc(c.now)
  );
  return {
    allowed,
    canRead,
    read,
    grant,
    snapshot,
    binding,
    validation,
    reason:
      i.visibility === 'Private'
        ? 'Private messaging unsupported'
        : allowed
          ? 'Manual preparation only'
          : c.permissionEpoch % 2
            ? 'Permission suspended'
            : validation.outcome !== 'snapshot-valid'
              ? validation.outcome
              : !canRead
                ? 'Missing current read grant'
                : 'No permitted manual route',
  };
}
export const manualStage: OperationContract = {
  id: 'audience.stage-manual-package',
  revisionId: 'local-stage@1',
  name: 'Human manual handoff rehearsal',
  targetOwner: 'Channels',
  resourceKind: 'interaction',
  requiredAuthorityMode: 'stage',
  approvalPhase: 'proposal-approval',
  requiredParameterKeys: ['interaction', 'snapshot', 'draft', 'revision', 'recipient'],
  mutatesCanonicalDomain: false,
  idempotentRetrySupported: false,
};
function governance(ws: string, i: Interaction, now: string, policy: string) {
  const { id: operationContractId, resourceKind } = manualStage;
  return evaluatePermissionPolicy(
    {
      actorRef: { id: 'DEMO-EDITOR', kind: 'human' },
      agentRevisionRef: { entityId: 'community-review', revisionId: 'demo-1' },
      workspaceId: ws,
      targetWorkspaceId: i.workspaceId,
      projectId: null,
      operationContractId,
      resourceKind,
      resourceId: i.id,
      expectedResourceRevisionId: stamp(i),
      actualResourceRevisionId: stamp(i),
      targetOwner: manualStage.targetOwner,
      providerId: null,
      dataClassification: i.visibility === 'Private' ? 'restricted-local' : 'public',
      requestedAuthorityMode: manualStage.requiredAuthorityMode,
      evaluatedAt: now,
    },
    {
      id: policy,
      revisionId: manualStage.revisionId,
      name: manualStage.name,
      defaultEffect: 'deny',
      safetyProhibitions: [],
      rules: [
        {
          id: 'manual-review',
          operationContractId,
          effect: 'require-approval',
          resourceKind,
          allowedResourceIds: [i.id],
          allowedWorkspaceIds: [ws],
          allowedProviderIds: [],
          authorityMode: 'stage',
          expiresAt: null,
        },
      ],
    },
    [ws],
  );
}

export function edit(c: Community, i: Interaction, patch: Partial<Draft> | 'Undo' | 'Redo') {
  const e = c.edits[i.id];
  if (!e || !available(c, i) || !c.records.includes(i)) return;
  const before = { ...e.draft };
  if (patch === 'Undo' || patch === 'Redo') {
    const undo = patch === 'Undo',
      next = (undo ? e.undo : e.redo).pop();
    if (!next) return;
    (undo ? e.redo : e.undo).push(before);
    e.draft = { ...next };
  } else {
    const next = { ...before, ...patch };
    if (canonical(before) === canonical(next)) return;
    e.undo.push(before);
    e.undo = e.undo.slice(-60);
    e.redo = [];
    e.draft = next;
  }
  e.revision++;
  e.authorization = null;
}
export function save(c: Community, i: Interaction) {
  const e = c.edits[i.id];
  if (!e || !available(c, i) || e.saved === e.revision) return;
  e.history.unshift({ revision: e.revision, draft: { ...e.draft } });
  e.saved = e.revision;
}
export const thanks = 'Thank you for the question. Which part would you like clarified?';
export const arabic = 'شكرًا على سؤالك. ما الجزء الذي تود توضيحه؟';
export function contentChecks(d: Draft, i: Interaction, context: ReturnType<typeof publication>) {
  const body = d.body.trim();
  const acknowledgment = d.locale === 'ar' ? arabic : thanks;
  const quoted =
    d.locale === 'en' &&
    context.current &&
    !!context.quote &&
    body === context.quote &&
    d.evidence === context.evidence;
  const issues: string[] = [];
  if (!body) issues.push('Empty response');
  if (
    /\b(guarantee\w*|promise\w*|will|tomorrow|soon|next week)\b|’ll|'ll|سننشر|سوف|نعد|غدًا/iu.test(
      body,
    )
  )
    issues.push('Unsupported commitment');
  if (
    i.visibility !== 'Public' ||
    d.mode === 'Private' ||
    d.recipient !== i.actor ||
    /@|https?:|\d{7,}/i.test(body)
  )
    issues.push('Privacy or recipient mismatch');
  if (body && !quoted && body !== acknowledgment)
    issues.push(
      'Unverified wording · use the exact attributed description or clarification template',
    );
  if (d.evidence && d.evidence !== context.evidence) issues.push('Missing or stale evidence');
  return issues;
}
export function actionKey(i: Interaction, occurrence: string) {
  return canonical([i.workspaceId, i.destinationChannelRef, i.key, 'reply', occurrence]);
}
export function eligibility(scope: Scope, c: Community, i: Interaction) {
  const e = c.edits[i.id];
  if (!e || scope.ws !== c.workspaceId || !available(c, i) || !c.records.includes(i)) return null;
  const ctx = publication(scope, i),
    t = thread(c, i),
    cap = capability(scope, c, i),
    window = windowFor(i, c.now);
  const policy = cap.binding?.policyRef ?? '';
  const decision = governance(scope.ws, i, c.now, policy);
  const key = actionKey(i, e.occurrence);
  const attempts = c.attempts.filter((a) => a.key === key);
  const last = attempts.at(-1);
  const receipt = c.receipts.filter((r) => r.attempt === last?.id).at(-1);
  const pending = c.attempts.find(
    (a) =>
      a.interaction === i.id &&
      !c.receipts.some((r) => r.attempt === a.id && r.outcome !== 'Unknown'),
  );
  const issues = contentChecks(e.draft, i, ctx);
  const blockers = [...issues, ...t.gaps];
  if (!ctx.current) blockers.push(ctx.status);
  if (!window.ok) blockers.push(window.status);
  if (!cap.allowed) blockers.push(cap.reason);
  if (e.draft.mode !== 'Manual') blockers.push('No direct reply grant');
  if (c.refresh !== 'Imported' || !(utc(c.now) - utc(c.lastImport) < 6 * hour))
    blockers.push('Refresh required');
  if (decision.effect !== 'require-approval' || !policy) blockers.push('Governance denied');
  if (e.alternative) blockers.push('Conflicting draft');
  if (e.moderation && e.moderation.state !== 'Rejected' && e.moderation.action !== 'Retain')
    blockers.push('Moderation conflict');
  if (pending) blockers.push('Unknown outcome · reconcile first');
  if (receipt?.outcome === 'Confirmed' || t.outgoing.length) blockers.push('Existing response');
  if (
    e.occurrence === 'Follow-up' &&
    !c.packets.some(
      (p) => p.interaction === i.id && p.resolution?.followUp && p.stage === 'Resolved',
    )
  )
    blockers.push('No reviewed resolution');
  const material = canonical({
    key,
    revision: e.revision,
    draft: e.draft,
    visibility: i.visibility,
    interaction: stamp(i),
    snapshot: t.snapshot,
    recipient: i.actor,
    policy,
    policyRevision: window.id,
    qualifier: window.start,
    operation: manualStage.revisionId,
    readRef: cap.read ?? null,
    grant: cap.grant ?? null,
    capability: cap.snapshot ?? null,
    binding: cap.binding ?? null,
    epoch: c.permissionEpoch,
    publication: ctx.record?.id ?? null,
    revisionRef: ctx.pinned?.id ?? null,
    fingerprint: ctx.pinned?.fingerprint ?? null,
    source: ctx.quote,
    moderation: e.moderation,
    reviewOwner: e.owner,
    alternative: e.alternative,
  });
  const review = e.reviews[0],
    auth = e.authorization;
  const approved = !!review && review.outcome === 'Approved' && review.material === material;
  const authorized = !!(
    approved &&
    auth &&
    auth.review === review.id &&
    auth.policy === policy &&
    utc(c.now) < utc(auth.expires)
  );
  const gates = [...new Set(blockers)];
  if (!approved)
    gates.push(review && review.material !== material ? 'Stale review' : 'Human review required');
  if (!authorized) gates.push(auth ? 'Authorization expired or stale' : 'Authorization required');
  return {
    key,
    ctx,
    t,
    cap,
    policy,
    window,
    issues,
    blockers,
    gates,
    approved,
    authorized,
    material,
    review,
    pending,
    last,
    receipt,
    decision,
    canAct: gates.length === 0,
  };
}
export async function reviewDraft(
  scope: Scope,
  c: Community,
  i: Interaction,
  accept: boolean,
  current = () => true,
) {
  const before = eligibility(scope, c, i);
  if (!before || (accept && before.blockers.length)) return false;
  const hash = await digest(JSON.parse(before.material));
  if (!current()) return false;
  const check = eligibility(scope, c, i);
  if (!check || check.material !== before.material || (accept && check.blockers.length))
    return false;
  const e = c.edits[i.id];
  save(c, i);
  e.authorization = null;
  e.reviews.unshift({
    id: 'REV-' + i.id + '-' + (e.reviews.length + 1),
    material: check.material,
    digest: hash,
    reviewedAt: c.now,
    revision: e.revision,
    snapshot: check.t.snapshot,
    reviewer: e.owner,
    outcome: accept ? 'Approved' : 'Returned',
    reasons: accept
      ? ['Wording, evidence, privacy, commitments and tone reviewed']
      : check.blockers.length
        ? check.blockers
        : ['Editorial changes requested'],
  });
  audit(c, i.id, accept ? 'Human review approved' : 'Returned for revision');
  return true;
}
export function authorize(scope: Scope, c: Community, i: Interaction) {
  const check = eligibility(scope, c, i);
  if (!check?.approved || check.blockers.length) return false;
  c.edits[i.id].authorization = {
    id: 'AUTH-' + check.review.id + '-' + (c.events.length + 1),
    review: check.review.id,
    expires: new Date(utc(c.now) + hour).toISOString(),
    policy: check.policy,
  };
  audit(c, i.id, 'Authorized manual preparation for one hour');
  return true;
}
function record(c: Community, a: Attempt, outcome: Receipt['outcome'], origin: Receipt['origin']) {
  c.receipts.push({
    id: 'RCPT-' + (c.receipts.length + 1),
    attempt: a.id,
    outcome,
    origin,
    external: outcome === 'Confirmed' ? 'DEMO-REPLY-' + a.id : null,
    at: c.now,
  });
  audit(c, a.interaction, origin + ' · ' + outcome);
}
// A synchronous local claim precedes the simulated result. There is no network call.
export function rehearse(scope: Scope, c: Community, i: Interaction, lost: boolean) {
  const check = eligibility(scope, c, i),
    e = c.edits[i.id];
  if (!check?.canAct || !e.authorization || !check.cap.snapshot?.adapterRevisionRef) return false;
  const a: Attempt = {
    id: 'ACT-' + (c.attempts.length + 1),
    interaction: i.id,
    key: check.key,
    number: (check.last?.number ?? 0) + 1,
    previous: check.last?.id ?? null,
    draftRevision: e.revision,
    snapshot: check.t.snapshot,
    digest: check.review.digest,
    reviewRef: check.review.id,
    authorizationRef: e.authorization.id,
    capability: check.cap.snapshot.id,
    destination: i.destinationChannelRef,
    adapter: check.cap.snapshot.adapterRevisionRef,
    at: c.now,
    occurrence: e.occurrence,
  };
  c.attempts.push(a);
  e.authorization = null;
  record(c, a, lost ? 'Unknown' : 'Confirmed', 'Manual rehearsal');
  return true;
}
export function reconcile(c: Community, id: string, found: boolean) {
  const a = c.attempts.find((x) => x.id === id);
  if (!a || c.receipts.filter((x) => x.attempt === id).at(-1)?.outcome !== 'Unknown') return false;
  record(c, a, found ? 'Confirmed' : 'Absent', 'Reconciliation');
  return true;
}
