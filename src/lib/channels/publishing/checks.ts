import { validatePublishingWindowGate } from '../../calendar/handoff-gate.ts';
import type { CalendarSchedulingWindow } from '../../calendar/model.ts';
import type { ChannelsFixtureDataset as Dataset } from '../domain.ts';
import { detectDependencyCycles, resolvePrerequisiteState } from '../distribution-v29-engine.ts';
import type { ReadinessSnapshotLike } from '../scoped-bridge.ts';
import {
  utc,
  intentIssue,
  available,
  routeEvidence,
  canonical,
  type Revision,
  type Risk,
  type Finding,
  type Check,
} from './contract.ts';

export interface PublishingPreflightOptions {
  readonly canonicalWindows?: readonly CalendarSchedulingWindow[];
  readonly readinessSnapshot?: ReadinessSnapshotLike | null;
}

export function preflight(
  d: Dataset,
  r: Revision,
  workspace: string,
  now: string,
  risk: Risk,
  authorization: string,
  held: boolean,
  simulation: boolean,
  options?: PublishingPreflightOptions,
) {
  const p = r.payload,
    i = p.intent,
    v = d.v29Distribution,
    a = d.v28Connected;
  const channel = i.destinationChannelRef;
  const dest = a.destinations.find((x) => x.id === channel);
  const profile = d.formatProfiles.find(
    (x) => x.id === i.platformFormatRef && x.platformRef === dest?.platformRef,
  );
  const req = d.platformRequirements.find(
    (x) => x.id === i.requirementsRevisionRef && x.platformRef === dest?.platformRef,
  );
  const binding = v.bindings.find(
    (x) => x.revisionId === i.destinationBindingRevisionRef && x.workspaceId === workspace,
  );
  const plan = v.plans.find(
    (x) => x.revisionId === i.distributionPlanRevisionRef && x.workspaceId === workspace,
  );
  const meta = d.metadataSnapshots.find(
    (x) => x.id === i.metadataRevisionRef && x.workspaceId === workspace,
  );
  const route = routeEvidence(d, i, now);
  const capability = a.currentSnapshots.find(
    (x) =>
      x.id === i.capabilitySnapshotRef &&
      x.destinationRef === channel &&
      x.connectionRef === i.connectionRouteRef &&
      x.operation === 'publish',
  );
  const active = a.workspaceBindings.find(
    (x) => x.workspaceId === workspace && x.destinationRef === channel && x.status === 'active',
  );
  const rows: Finding[] = [];
  function gate(
    gate: string,
    result: boolean | Check,
    evidence: readonly string[],
    reason: string,
    owner: string,
    remedy: string,
    until: string | null = null,
    mandatory = true,
  ) {
    const outcome = typeof result === 'boolean' ? (result ? 'pass' : 'block') : result;
    rows.push({
      gate,
      outcome,
      mandatory,
      reason: outcome === 'pass' ? 'Current evidence accepted' : reason,
      evidence: [...evidence],
      owner,
      remedy,
      revision: r.id,
      evaluatedAt: now,
      validUntil: until,
      code: gate.toUpperCase() + '_' + outcome.toUpperCase(),
    });
  }
  const issue = simulation
    ? plan &&
      ['approved', 'under-review'].includes(plan.status) &&
      binding?.reviewState === 'approved' &&
      binding.contentVariantRevisionRef === i.contentVariantRevisionRef &&
      binding.destinationChannelRef === channel &&
      binding.assignmentState === 'assigned'
      ? ''
      : 'Unapproved or changed binding'
    : intentIssue(d, i, workspace);
  gate(
    'Workspace',
    workspace === p.workspace && i.workspaceId === workspace && !!active,
    [workspace, active?.id ?? 'No binding'],
    'Workspace access unavailable',
    'Connected Channels',
    'Check workspace binding',
  );
  gate(
    'Distribution',
    !issue,
    [i.id, i.distributionPlanRevisionRef, i.destinationBindingRevisionRef],
    issue,
    'Distribution',
    'Request a reviewed handoff',
  );
  gate(
    'Identity',
    !!dest &&
      dest.registrationStatus === 'active' &&
      dest.identityStatus === 'verified' &&
      !!p.externalChannel &&
      dest.externalDestinationId === p.externalChannel &&
      dest.identifierNamespace === p.namespace &&
      d.destinations.some(
        (x) =>
          x.id === channel &&
          x.accountRef === p.account &&
          x.workspaceAccessRefs.includes(workspace),
      ) &&
      d.accounts.some(
        (x) =>
          x.id === p.account &&
          x.workspaceAccessRefs.includes(workspace) &&
          x.channelRefs.includes(channel),
      ),
    [channel, p.account, p.externalChannel ?? 'No external identity'],
    'Destination unverified or changed',
    'Connected Channels',
    'Verify exact account and channel',
  );
  gate(
    'Source',
    risk !== 'Source correction' &&
      i.sourceRevisionRefs.length > 0 &&
      i.sourceRevisionRefs.every((ref) =>
        d.stories.some(
          (s) =>
            s.workspaceId === workspace &&
            s.id + '@' + s.revisionId === ref &&
            s.approvedForDistribution &&
            s.latestAvailableRevisionId === s.revisionId,
        ),
      ) &&
      v.contentFamilyVariants.some(
        (x) =>
          x.revisionId === i.contentVariantRevisionRef &&
          x.workspaceId === workspace &&
          x.preparationState === 'available' &&
          x.derivativeClass === 'approved-deliverable' &&
          i.sourceRevisionRefs.includes(x.sourceRevisionRef),
      ),
    [...i.sourceRevisionRefs, i.contentVariantRevisionRef],
    'Unapproved or superseded source',
    'Studio',
    'Review the source and approved deliverable',
  );
  const missing = p.media.filter((m) => !available(d, workspace, m.ref, risk));
  gate(
    'Media',
    !!profile &&
      p.media.length > 0 &&
      (p.format.kind !== 'thread' || p.format.segments.length > 0) &&
      (p.format.kind !== 'carousel' || p.format.items.length > 0) &&
      !missing.length &&
      i.assetRevisionRefs.every((ref, j) => p.media[j]?.ref === ref) &&
      (!profile.requiresCoverAsset ||
        (!!p.metadata.coverAssetRevisionRef &&
          p.media.some((m) => m.ref === p.metadata.coverAssetRevisionRef))) &&
      (p.format.kind !== 'video' ||
        (!!p.format.duration && p.format.duration <= (profile.maxDurationSec ?? Infinity))),
    p.media.map((m) => m.ref),
    'Missing file, cover or incompatible format',
    'Media Library',
    'Restore the approved media and verify specifications',
  );
  gate(
    'Digest',
    p.media.every((m) => !!m.digest) ? 'pass' : 'warn',
    p.media.map((m) => m.ref),
    'Optional byte digests unavailable. Revision references only',
    'Media Library',
    'Supply a digest when available',
    null,
    false,
  );
  gate(
    'Metadata',
    !!meta &&
      canonical(meta) === canonical(p.metadata) &&
      !!meta.title.trim() &&
      !!meta.caption.trim() &&
      meta.caption.length <= (profile?.maxCharacters ?? Infinity) &&
      !!i.reviewEvidenceRefs.length,
    [p.metadata.id, ...i.reviewEvidenceRefs],
    'Missing or unapproved metadata',
    'Distribution',
    'Obtain a reviewed metadata revision',
  );
  const rights = i.rightsEvidenceRefs.map((ref) =>
    d.rightsRecords.find((x) => x.id === ref && x.workspaceId === workspace),
  );
  gate(
    'Rights',
    risk !== 'Revoked rights' &&
      !!dest &&
      rights.length > 0 &&
      rights.every(
        (x) =>
          x?.status === 'cleared' &&
          x.allowedPlatforms.includes(dest.platformRef) &&
          (!x.expiresAt || utc(x.expiresAt) > utc(now)),
      ),
    i.rightsEvidenceRefs,
    'Missing, restricted or revoked rights',
    'Media Library',
    'Confirm platform and territory clearance',
    rights
      .map((x) => x?.expiresAt)
      .filter(Boolean)
      .sort()[0] ?? null,
  );
  gate(
    'Integrity',
    route?.integrityOutcome === 'pass' && i.integrityEvidenceRefs.length > 0,
    i.integrityEvidenceRefs,
    'Content review incomplete or mandatory qualification missing',
    'Story Intelligence',
    'Review claim context',
  );
  gate(
    'Accessibility',
    p.metadata.accessibilityCaptionsReady,
    [p.metadata.id],
    'Missing captions or alternative text',
    'Studio',
    'Review accessibility',
  );
  gate(
    'Disclosure',
    req ? req.mandatoryDisclosures.every((x) => p.disclosures.includes(x)) : 'unknown',
    p.disclosures,
    'Mandatory disclosures unknown or incomplete',
    'Distribution',
    'Supply required labels',
  );
  const stale =
    risk === 'Stale capability' ||
    (!!req &&
      !(
        utc(req.effectiveDate) <= utc(now) &&
        utc(req.effectiveDate) + req.staleAfterDays * 86400000 > utc(now)
      )) ||
    (!!capability?.expiresAt && !(utc(now) < utc(capability.expiresAt)));
  const ok =
    !!capability &&
    !!req &&
    capability.requirementsRevisionRef === req.id &&
    capability.platformRef === dest?.platformRef &&
    utc(capability.observedAt) <= utc(now) &&
    capability.adapterRevisionRef === p.adapter &&
    capability.supportedDeliveryModes.includes(p.route) &&
    active?.allowedDeliveryModes.includes(p.route) &&
    route?.resolvedDeliveryOptions.some((x) => x.mode === p.route && x.outcome === 'eligible') &&
    p.format.kind !== 'unsupported' &&
    (p.route === 'manual'
      ? capability.supportsManualPackagePrep
      : capability.applicableFormatRefs.includes(i.platformFormatRef) &&
        capability.grantStatus === 'granted' &&
        capability.technicalAvailability === 'supported');
  gate(
    'Platform',
    risk === 'Unknown requirement' || !capability || !req ? 'unknown' : stale ? 'stale' : !!ok,
    [
      i.platformFormatRef,
      i.capabilitySnapshotRef ?? 'Missing snapshot',
      i.requirementsRevisionRef ?? 'Unknown requirements',
      ...(route?.reasonCodes ?? []),
    ],
    'Check the selected route and current requirements',
    'Connected Channels',
    'Refresh capability evidence',
    capability?.expiresAt ?? null,
  );
  const deps =
    binding &&
    resolvePrerequisiteState({
      binding,
      dependencies: v.dependencies,
      publications: d.publicationRecords,
    });
  const refs = [...new Set([...i.dependencyRefs, ...i.pendingPrerequisiteRefs])];
  const cycleCheck =
    !simulation && plan
      ? detectDependencyCycles({
          bindings: v.bindings.filter((b) => b.planId === plan.id && b.workspaceId === workspace),
          waves: v.waves.filter((w) => w.planId === plan.id),
          dependencies: v.dependencies.filter((dep) => dep.planRevisionRef === plan.revisionId),
        })
      : null;
  const satisfied = simulation
    ? refs.every((ref) => ['DEP-W03-ON-DB001', 'DEP-W04-ON-W02', 'DEP-OPT-W01'].includes(ref))
    : !cycleCheck?.hasCycle &&
      deps?.allMandatorySatisfiedNow &&
      refs.every((ref) =>
        v.dependencies.some((x) => x.id === ref && (!x.mandatory || x.currentlySatisfiedInFixture)),
      );
  gate(
    'Dependencies',
    risk !== 'Pending dependency' && !!satisfied,
    [...refs, ...(simulation && refs.length ? ['Historical rehearsal clearance only'] : [])],
    cycleCheck?.hasCycle
      ? (cycleCheck.blockingReason ?? 'Circular mandatory prerequisite detected')
      : 'Mandatory prerequisite pending',
    'Distribution',
    'Confirm anchor evidence and required delays',
  );
  const scheduleGate = validatePublishingWindowGate({
    workspaceId: workspace,
    releaseRevisionId: r.id,
    route: p.route,
    window: p.window,
    expectedCalendarRequestRef: i.calendarRequestRef,
    simulation,
    riskMissedDeadline: risk === 'Missed deadline',
    nowIso: now,
    canonicalWindows: options?.canonicalWindows,
    legacyCalendarEvents: d.calendarEvents,
    readinessSnapshot: options?.readinessSnapshot,
  });
  gate(
    'Schedule',
    scheduleGate.pass,
    scheduleGate.evidence,
    scheduleGate.reason,
    'Calendar',
    'Request a new authorized window',
    scheduleGate.validUntil,
  );
  gate(
    'Hold',
    !held,
    [r.id],
    'Local dispatch hold',
    'Publishing',
    'Review before releasing the hold',
  );
  gate(
    'Authorization',
    authorization === 'Applicable'
      ? 'pass'
      : authorization === 'Not requested'
        ? 'pending'
        : authorization === 'Expired'
          ? 'stale'
          : 'block',
    [r.fingerprint],
    authorization,
    'Governance',
    'Review the exact action and fingerprint',
  );
  const blockers = rows.filter((x) => x.mandatory && x.outcome !== 'pass');
  return {
    rows,
    blockers,
    missing,
    contentReady: !blockers.some(
      (x) => !['Platform', 'Dependencies', 'Schedule', 'Authorization', 'Hold'].includes(x.gate),
    ),
  };
}
