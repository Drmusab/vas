// Pure TypeScript Scoped Bridge connecting approved Studio Hub deliverables
// to canonical Channels V27/V29 Distribution and Publishing contracts.
// Strictly frontend-only: never executes live platform APIs, never auto-publishes,
// and enforces non-compensatory approval, registration, rights, and Readiness gates.

import type {
  ApprovedAssetRevisionRef,
  ApprovedStorySourceRef,
  ChannelsFixtureDataset,
  DistributionPlan,
  DistributionVariantBinding,
  PublicationRecord,
  ReleasePackage,
  RightsEvidenceRecordRef,
  VariantMetadataSnapshot,
} from './domain.ts';
import type { DistributionIntentPayload } from './distribution-v29-domain.ts';
import { calculateReleaseFingerprint } from './engine.ts';

export interface StudioDeliverableRef {
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly candidateId: string;
  readonly versionLabel: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceDocumentBindingId: string;
  readonly sourceDocumentRevisionId: string;
  readonly registeredAssetRef?: {
    readonly assetId: string;
    readonly assetVersionId: string;
    readonly workspaceId?: string;
    readonly projectId?: string;
    readonly mediaType?: 'video' | 'audio' | 'image' | 'graphics';
    readonly rightsStatus?: 'CLEARED_FOR_USE' | 'DOCUMENTED' | 'RESTRICTED' | 'EXPIRED' | 'UNKNOWN';
  };
  readonly reviewState: 'pending' | 'approved' | 'rejected' | 'stale';
  readonly registrationState: 'not-requested' | 'requested' | 'simulated-registered' | 'blocked';
  readonly rightsCleared: boolean;
  readonly readinessGateApproved: boolean;
  readonly readinessDecision?: string;
  readonly readinessConditionsMet?: boolean;
  readonly readinessExcludedScopes?: readonly string[];
}

export interface ReadinessSnapshotLike {
  readonly status: string;
  readonly current: boolean;
  readonly a?: {
    readonly decision: string;
    readonly scope: {
      readonly allowed: readonly string[];
      readonly prohibited: readonly string[];
      readonly excluded: readonly string[];
    };
  };
  readonly live?: {
    readonly rows: ReadonlyArray<{ readonly blocks: boolean }>;
  };
}

export function evaluateReadinessForDownstream(
  snapshot: ReadinessSnapshotLike | null | undefined,
  target: 'studio' | 'channels',
): {
  readonly eligible: boolean;
  readonly decision: string;
  readonly conditionsMet: boolean;
  readonly excludedScopes: readonly string[];
  readonly reason: string;
} {
  if (!snapshot) {
    return {
      eligible: false,
      decision: 'Not evaluated',
      conditionsMet: false,
      excludedScopes: [],
      reason: 'Project Readiness gate has not been evaluated or signed.',
    };
  }
  const decision = snapshot.status;
  if (!snapshot.current || !snapshot.a) {
    return {
      eligible: false,
      decision,
      conditionsMet: false,
      excludedScopes: [],
      reason: `Project Readiness gate is "${decision}" and has no current signed authorization.`,
    };
  }
  if (decision === 'GO') {
    return {
      eligible: true,
      decision: 'GO',
      conditionsMet: true,
      excludedScopes: [],
      reason: 'Current signed Readiness GO authorization verified.',
    };
  }
  if (decision === 'CONDITIONAL GO') {
    const allowed = snapshot.a.scope.allowed;
    const excluded = snapshot.a.scope.excluded;
    const prohibited = snapshot.a.scope.prohibited;
    const hasBlockingRows = snapshot.live?.rows.some((r) => r.blocks) ?? false;

    if (target === 'studio') {
      const studioProhibited = prohibited.some((p) => /start studio execution/i.test(p));
      const ok = allowed.length > 0 && !studioProhibited;
      return {
        eligible: ok,
        decision: 'CONDITIONAL GO',
        conditionsMet: ok && excluded.length === 0 && !hasBlockingRows,
        excludedScopes: excluded,
        reason: ok
          ? 'Conditional Readiness authorization permits constrained Studio scope.'
          : 'Conditional Readiness authorization excludes Studio execution.',
      };
    }

    const releaseExcluded = [
      ...excluded,
      ...prohibited.filter((p) => /release|publish|distribution|archive/i.test(p)),
    ];
    const conditionsMet = !hasBlockingRows && releaseExcluded.length === 0 && allowed.length > 0;
    return {
      eligible: conditionsMet,
      decision: 'CONDITIONAL GO',
      conditionsMet,
      excludedScopes: releaseExcluded,
      reason: conditionsMet
        ? 'All conditional Readiness requirements satisfied for Channels staging.'
        : `Readiness CONDITIONAL GO has unmet release conditions or excluded scope(s): ${releaseExcluded.join(', ') || 'open blocking requirement'}.`,
    };
  }

  return {
    eligible: false,
    decision,
    conditionsMet: false,
    excludedScopes: [],
    reason: `Project Readiness gate status "${decision}" does not authorize ${target} progression.`,
  };
}

export type PublicationEvidenceAuthenticity =
  'not-dispatched' | 'simulated-receipt' | 'user-reported';

export interface ScopedReleaseEvidenceRef {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly releaseId: string;
  readonly releaseRevisionId: string;
  readonly title: string;
  readonly sourceStoryRef: string;
  readonly sourceRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly targetChannelRef: string;
  readonly platformRef?: string;
  readonly deliveryMode: ReleasePackage['deliveryMode'];
  readonly releaseStatus: ReleasePackage['status'];
  readonly publicationId: string | null;
  readonly publicationOutcome: PublicationRecord['publicationOutcome'] | 'not-dispatched';
  readonly verificationState: PublicationRecord['verificationState'] | 'not-applicable';
  readonly evidenceAuthenticity: PublicationEvidenceAuthenticity;
  readonly isSimulated: boolean;
  readonly publishedAt: string | null;
  readonly receiptIds: readonly string[];
  readonly origin: 'local-deterministic' | 'synthetic-fixture';
}

export function validateStudioDeliverableForChannels(deliverable: StudioDeliverableRef): {
  readonly eligible: boolean;
  readonly blockingReasons: readonly string[];
} {
  const blocking: string[] = [];
  if (deliverable.reviewState !== 'approved') {
    blocking.push(
      `Studio candidate "${deliverable.versionLabel}" must pass human Creative Approval (current: "${deliverable.reviewState}").`,
    );
  }
  if (deliverable.registrationState !== 'simulated-registered' || !deliverable.registeredAssetRef) {
    blocking.push(
      `Studio candidate "${deliverable.versionLabel}" must be registered in canonical Library before staging a release package.`,
    );
  } else {
    if (
      deliverable.registeredAssetRef.workspaceId &&
      deliverable.registeredAssetRef.workspaceId !== deliverable.workspaceId
    ) {
      blocking.push('Registered asset belongs to a different workspace.');
    }
    if (
      deliverable.registeredAssetRef.projectId &&
      deliverable.registeredAssetRef.projectId !== deliverable.projectId
    ) {
      blocking.push('Registered asset belongs to a different project.');
    }
    if (deliverable.registeredAssetRef.rightsStatus !== 'CLEARED_FOR_USE') {
      blocking.push(
        `Registered asset "${deliverable.registeredAssetRef.assetId}" has rights status "${deliverable.registeredAssetRef.rightsStatus ?? 'UNKNOWN'}" (must be CLEARED_FOR_USE).`,
      );
    }
  }
  if (!deliverable.rightsCleared) {
    blocking.push('Deliverable rights clearance is revoked or unresolved.');
  }
  if (!deliverable.readinessGateApproved) {
    blocking.push('Project Readiness authorization gate is missing or stale.');
  }
  const rd = deliverable.readinessDecision;
  if (
    rd &&
    [
      'STALE',
      'NO-GO',
      'Expired',
      'Rejected',
      'Incomplete',
      'Awaiting authorization',
      'Not evaluated',
    ].includes(rd)
  ) {
    blocking.push(`Project Readiness gate is "${rd}" and cannot authorize Channels staging.`);
  }
  if (rd === 'CONDITIONAL GO') {
    const excluded = deliverable.readinessExcludedScopes ?? [];
    if (deliverable.readinessConditionsMet !== true || excluded.length > 0) {
      blocking.push(
        `Project Readiness gate is CONDITIONAL GO with unmet release requirements${excluded.length ? ` (excluded: ${excluded.join(', ')})` : ''}.`,
      );
    }
  }
  return { eligible: blocking.length === 0, blockingReasons: blocking };
}

export function computeScopedReleaseKey(params: {
  workspaceId: string;
  projectId: string;
  candidateId: string;
  sourceDocumentRevisionId: string;
  targetChannelRef: string;
}): string {
  return [
    params.workspaceId,
    params.projectId,
    params.candidateId,
    params.sourceDocumentRevisionId,
    params.targetChannelRef,
  ].join('|');
}

export function stageStudioDeliverableIntoChannelsDataset(
  dataset: ChannelsFixtureDataset,
  deliverable: StudioDeliverableRef,
  targetChannelId: string,
): {
  readonly ok: boolean;
  readonly duplicate?: boolean;
  readonly reason?: string;
  readonly releasePackage?: ReleasePackage;
  readonly intentPayload?: DistributionIntentPayload;
  readonly distributionPlan?: DistributionPlan;
  readonly storySource?: ApprovedStorySourceRef;
} {
  const check = validateStudioDeliverableForChannels(deliverable);
  if (!check.eligible || !deliverable.registeredAssetRef) {
    return {
      ok: false,
      reason:
        check.blockingReasons[0] ?? 'Studio deliverable is not eligible for Channels release.',
    };
  }

  const dest = dataset.destinations.find(
    (d) => d.id === targetChannelId && d.workspaceAccessRefs.includes(deliverable.workspaceId),
  );
  if (!dest) {
    return {
      ok: false,
      reason: `Destination channel "${targetChannelId}" is not configured in workspace "${deliverable.workspaceName}". Create a credential-free local channel first.`,
    };
  }

  const slug =
    `${deliverable.projectId}-${deliverable.candidateId}-${dest.id}`
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 44) || 'scoped';
  const storyId = `ST-SCOPED-${deliverable.projectId}`;
  const sourceRevId = `${deliverable.versionLabel}@${deliverable.sourceDocumentRevisionId}`;
  const assetPin = `${deliverable.registeredAssetRef.assetId}@${deliverable.registeredAssetRef.assetVersionId}`;
  const releaseId = `REL-SCOPED-${slug}`;

  // Strict idempotency: prevent duplicate ReleasePackage for the same (workspace, project, candidate, docRevision, channel)
  const existing = dataset.releasePackages.find(
    (r) =>
      r.workspaceId === deliverable.workspaceId &&
      r.projectId === deliverable.projectId &&
      r.targetChannelRef === dest.id &&
      r.sourceStoryRef === storyId &&
      r.sourceRevisionRef === sourceRevId &&
      r.assetRevisionRefs.includes(assetPin),
  );
  if (existing) {
    return {
      ok: false,
      duplicate: true,
      reason: `Release package "${existing.revisionId}" is already staged for ${dest.displayName} at ${sourceRevId}.`,
      releasePackage: existing,
    };
  }

  const platformReqs =
    dataset.platformRequirements.find((r) => r.platformRef === dest.platformRef) ??
    dataset.platformRequirements[0];
  const formatProfile =
    dataset.formatProfiles.find((f) => f.platformRef === dest.platformRef) ??
    dataset.formatProfiles[0];
  const pubCap = dataset.capabilitySnapshots.find(
    (c) => c.channelRef === dest.id && c.operation === 'publish',
  );
  const deliveryMode: ReleasePackage['deliveryMode'] = pubCap?.deliveryModes.includes('direct')
    ? 'direct'
    : 'manual';

  const storySource: ApprovedStorySourceRef = {
    id: storyId,
    workspaceId: deliverable.workspaceId,
    projectId: deliverable.projectId,
    seriesRef: null,
    seriesTitle: deliverable.workspaceName,
    episodeRef: null,
    title: deliverable.projectTitle,
    revisionId: sourceRevId,
    revisionLabel: `${deliverable.versionLabel} (${deliverable.sourceDocumentRevisionId})`,
    latestAvailableRevisionId: sourceRevId,
    latestAvailableRevisionLabel: `${deliverable.versionLabel} (${deliverable.sourceDocumentRevisionId})`,
    latestChangeSummary: null,
    approvedForDistribution: true,
    requiredClaimIds: [],
    requiredQualificationNotes: [],
    requiredSafetyDisclaimers: [],
    canonicalOwnerModule: 'Script',
    origin: 'local-deterministic',
  };

  const assetRefRecord: ApprovedAssetRevisionRef = {
    id: deliverable.registeredAssetRef.assetId,
    revisionId: deliverable.registeredAssetRef.assetVersionId,
    workspaceId: deliverable.workspaceId,
    label: `${deliverable.title} (${deliverable.versionLabel})`,
    mediaKind: 'video',
    aspectRatio: '16:9',
    durationSec: 30,
    localAssetAvailable: true,
    localPosterAvailable: true,
    withdrawn: false,
    canonicalOwnerModule: 'Media Library',
  };

  const rightsId = `RIGHTS-SCOPED-${slug}`;
  const rightsRecord: RightsEvidenceRecordRef = {
    id: rightsId,
    workspaceId: deliverable.workspaceId,
    assetRevisionRef: assetPin,
    status: 'cleared',
    licenseSummary: `Cleared via canonical Library & Studio deliverable ${deliverable.candidateId}@${deliverable.versionLabel}.`,
    allowedPlatforms: [dest.platformRef, 'youtube', 'instagram', 'tiktok', 'linkedin', 'x'],
    expiresAt: '2030-12-31T23:59:59Z',
    canonicalOwnerModule: 'Media Library',
  };

  const metaId = `META-SCOPED-${slug}-r1`;
  const metadataSnapshot: VariantMetadataSnapshot = {
    id: metaId,
    revisionId: 'r1',
    workspaceId: deliverable.workspaceId,
    title: `${deliverable.projectTitle} — ${deliverable.versionLabel}`,
    caption: deliverable.summary || `Approved release cut for ${deliverable.projectTitle}.`,
    description: `${deliverable.summary} (Pinned to Studio ${deliverable.candidateId}@${deliverable.versionLabel} & Library ${assetPin}).`,
    hashtags: ['#VAS', '#Documentary'],
    ctaText: `Watch ${deliverable.projectTitle}`,
    ctaUrl: null,
    coverAssetRevisionRef: assetPin,
    includedClaimIds: [],
    includedQualifications: [],
    includedDisclaimers: [],
    accessibilityCaptionsReady: true,
    visibility: 'public',
  };

  const planId = `DPLAN-SCOPED-${deliverable.projectId}`;
  const variantId = `VAR-SCOPED-${slug}`;
  const existingPlan = dataset.distributionPlans.find(
    (p) => p.id === planId && p.workspaceId === deliverable.workspaceId,
  );
  const distributionPlan: DistributionPlan = existingPlan
    ? {
        ...existingPlan,
        sourceRevisionRef: sourceRevId,
        variantBindingRefs: [...new Set([...existingPlan.variantBindingRefs, variantId])],
      }
    : {
        id: planId,
        workspaceId: deliverable.workspaceId,
        projectId: deliverable.projectId,
        title: `${deliverable.projectTitle} — Distribution Plan`,
        sourceStoryRef: storyId,
        sourceRevisionRef: sourceRevId,
        seriesRef: null,
        episodeRef: null,
        strategicGoalRefs: [],
        plannedFormatCategories: ['long-form-video'],
        variantBindingRefs: [variantId],
        revision: 1,
        status: 'approved',
        createdAt: dataset.evaluationClockIso,
      };

  const variantBinding: DistributionVariantBinding = {
    id: variantId,
    distributionPlanRef: planId,
    sourceRevisionRef: sourceRevId,
    canonicalVariantRevisionRef: `CVAR-SCOPED-${slug}-v1`,
    assetRevisionRefs: [assetPin],
    metadataRevisionRef: metaId,
    targetChannelRef: dest.id,
    formatProfileRef: formatProfile?.id ?? 'FMT-YT-LONG',
    messageIntegrityEvidenceRefs: [`INT-STUDIO-${deliverable.candidateId}`],
    rightsEvidenceRefs: [rightsId],
    requiredDisclosureRefs: [...(platformReqs?.mandatoryDisclosures ?? [])],
    proposedDeliveryMode: deliveryMode,
    estimatedPrepMinutes: 15,
    remainingDependencies: [],
    status: 'available',
  };

  const releaseRevId = `${releaseId}-r1`;
  const baseRelease: Omit<ReleasePackage, 'releaseFingerprint'> = {
    id: releaseId,
    revisionId: releaseRevId,
    revision: 1,
    title: `${deliverable.projectTitle} (${deliverable.versionLabel} · ${dest.displayName})`,
    workspaceId: deliverable.workspaceId,
    projectId: deliverable.projectId,
    distributionPlanRef: planId,
    variantBindingRef: variantId,
    sourceStoryRef: storyId,
    sourceRevisionRef: sourceRevId,
    contentVariantRevisionRef: variantBinding.canonicalVariantRevisionRef,
    assetRevisionRefs: [assetPin],
    metadataRevisionRef: metaId,
    targetChannelRef: dest.id,
    targetAccountRef: dest.accountRef,
    capabilitySnapshotRefs: pubCap ? [pubCap.id] : [],
    platformRequirementsRevisionRef: platformReqs?.id ?? 'REQ-YOUTUBE-2026Q4',
    deliveryMode,
    publicationSettingsRef: dataset.publicationSettings[0]?.id ?? 'PSET-PUBLIC-STD',
    rightsEvidenceRefs: [rightsId],
    disclosureRefs: [...(platformReqs?.mandatoryDisclosures ?? [])],
    calendarEventRef: null,
    releaseWindowLabel: 'On-demand after human publishing authorization (simulated)',
    immutableLocked: false,
    supersedesRevisionId: null,
    status: 'draft',
    createdAt: dataset.evaluationClockIso,
  };
  const releasePackage: ReleasePackage = {
    ...baseRelease,
    releaseFingerprint: calculateReleaseFingerprint(baseRelease),
  };

  const intentPayload: DistributionIntentPayload = {
    id: `INT-SCOPED-${slug}-r1`,
    workspaceId: deliverable.workspaceId,
    distributionPlanRevisionRef: `${planId}@r1`,
    destinationBindingRevisionRef: `${variantId}@r1`,
    sourceRevisionRefs: [`${storyId}@${sourceRevId}`],
    contentVariantRevisionRef: variantBinding.canonicalVariantRevisionRef,
    assetRevisionRefs: [assetPin],
    metadataRevisionRef: metaId,
    destinationChannelRef: dest.id,
    platformFormatRef: formatProfile?.id ?? 'FMT-YT-LONG',
    locale: 'en-US',
    marketRef: 'global',
    objectiveRefs: [],
    communicationPurpose: 'understand',
    waveRef: null,
    deliveryModePreference: deliveryMode,
    connectionRouteRef: dest.connectionRef,
    capabilitySnapshotRef: pubCap?.id ?? null,
    requirementsRevisionRef: platformReqs?.id ?? null,
    dependencyRefs: [],
    pendingPrerequisiteRefs: [],
    calendarRequestRef: null,
    reviewEvidenceRefs: [`STUDIO-APPROVAL-${deliverable.candidateId}@${deliverable.versionLabel}`],
    integrityEvidenceRefs: variantBinding.messageIntegrityEvidenceRefs,
    rightsEvidenceRefs: [rightsId],
    validationResultRefs: [`STUDIO-QC-${deliverable.candidateId}@${deliverable.versionLabel}`],
    readiness: 'planning-ready',
    grantsPublishingAuthority: false,
    immutableFrozen: true,
    createdAt: dataset.evaluationClockIso,
    isSimulated: true,
  };

  // Upsert canonical records into dataset without mutating other workspaces
  dataset.stories = [
    ...dataset.stories.filter(
      (s) => !(s.id === storyId && s.workspaceId === deliverable.workspaceId),
    ),
    storySource,
  ];
  if (
    !dataset.assets.some(
      (a) =>
        a.id === assetRefRecord.id &&
        a.revisionId === assetRefRecord.revisionId &&
        a.workspaceId === deliverable.workspaceId,
    )
  ) {
    dataset.assets = [...dataset.assets, assetRefRecord];
  }
  dataset.rightsRecords = [...dataset.rightsRecords.filter((r) => r.id !== rightsId), rightsRecord];
  dataset.metadataSnapshots = [
    ...dataset.metadataSnapshots.filter((m) => m.id !== metaId),
    metadataSnapshot,
  ];
  dataset.distributionPlans = [
    ...dataset.distributionPlans.filter(
      (p) => !(p.id === planId && p.workspaceId === deliverable.workspaceId),
    ),
    distributionPlan,
  ];
  dataset.variantBindings = [
    ...dataset.variantBindings.filter((v) => v.id !== variantId),
    variantBinding,
  ];
  dataset.releasePackages = [...dataset.releasePackages, releasePackage];
  dataset.v29Distribution.intentPayloads = [
    ...dataset.v29Distribution.intentPayloads,
    intentPayload,
  ];

  return {
    ok: true,
    releasePackage,
    intentPayload,
    distributionPlan,
    storySource,
  };
}

export function invalidateScopedChannelReleasesOnDrift(
  dataset: ChannelsFixtureDataset,
  params: {
    readonly workspaceId: string;
    readonly projectId: string;
    readonly assetId: string;
    readonly currentAssetVersionId: string;
    readonly currentRightsCleared: boolean;
  },
): { readonly invalidatedReleaseIds: readonly string[] } {
  const invalidatedReleaseIds: string[] = [];
  const publishedReleaseRefs = new Set(
    dataset.publicationRecords
      .filter((p) => p.workspaceId === params.workspaceId && p.publicationOutcome === 'published')
      .map((p) => p.releasePackageRevisionRef),
  );

  let releasesChanged = false;
  const nextReleases = dataset.releasePackages.map((rel) => {
    if (rel.workspaceId !== params.workspaceId || rel.projectId !== params.projectId) {
      return rel;
    }
    const referencesAsset = rel.assetRevisionRefs.some((pin) =>
      pin.startsWith(`${params.assetId}@`),
    );
    if (!referencesAsset) return rel;

    const exactCurrentPin = `${params.assetId}@${params.currentAssetVersionId}`;
    const versionDrifted = !rel.assetRevisionRefs.includes(exactCurrentPin);
    const rightsRevoked = !params.currentRightsCleared;
    if (!versionDrifted && !rightsRevoked) return rel;

    invalidatedReleaseIds.push(rel.revisionId);
    // Preserve historical published packages; block un-published ones from dispatching!
    if (publishedReleaseRefs.has(rel.revisionId) || rel.status === 'blocked') {
      return rel;
    }
    releasesChanged = true;
    return { ...rel, status: 'blocked' as const };
  });

  if (invalidatedReleaseIds.length > 0) {
    const invSet = new Set(invalidatedReleaseIds);
    if (!params.currentRightsCleared) {
      dataset.rightsRecords = dataset.rightsRecords.map((r) =>
        r.workspaceId === params.workspaceId && r.assetRevisionRef.startsWith(`${params.assetId}@`)
          ? { ...r, status: 'restricted-territory' as const }
          : r,
      );
    }
    dataset.authorizations = dataset.authorizations.map((auth) =>
      invSet.has(auth.releaseRevisionRef) && !auth.revoked ? { ...auth, revoked: true } : auth,
    );
    if (releasesChanged) {
      dataset.releasePackages = nextReleases;
    }
  }

  return { invalidatedReleaseIds };
}

export function extractScopedReleaseEvidence(
  dataset: ChannelsFixtureDataset,
  workspaceId: string,
  projectId?: string,
): readonly ScopedReleaseEvidenceRef[] {
  const releases = dataset.releasePackages.filter(
    (r) => r.workspaceId === workspaceId && (!projectId || r.projectId === projectId),
  );
  return releases.map((rel) => {
    const pub = dataset.publicationRecords.find(
      (p) => p.workspaceId === workspaceId && p.releasePackageRevisionRef === rel.revisionId,
    );
    const dest = dataset.destinations.find((d) => d.id === rel.targetChannelRef);
    const pubReceipts = pub
      ? dataset.publicationReceipts.filter((r) => r.publicationRecordRef === pub.id)
      : [];
    const hasSyntheticReceipt = pubReceipts.some(
      (r) => r.kind === 'synthetic' || r.origin === 'synthetic-fixture',
    );
    const hasUserReportedReceipt = pubReceipts.some((r) => r.kind === 'user-reported');
    const evidenceAuthenticity: PublicationEvidenceAuthenticity = !pub
      ? 'not-dispatched'
      : hasSyntheticReceipt
        ? 'simulated-receipt'
        : hasUserReportedReceipt
          ? 'user-reported'
          : 'simulated-receipt';
    return {
      workspaceId: rel.workspaceId,
      projectId: rel.projectId,
      releaseId: rel.id,
      releaseRevisionId: rel.revisionId,
      title: rel.title,
      sourceStoryRef: rel.sourceStoryRef,
      sourceRevisionRef: rel.sourceRevisionRef,
      assetRevisionRefs: rel.assetRevisionRefs,
      targetChannelRef: rel.targetChannelRef,
      platformRef: dest?.platformRef,
      deliveryMode: rel.deliveryMode,
      releaseStatus: rel.status,
      publicationId: pub?.id ?? null,
      publicationOutcome: pub?.publicationOutcome ?? 'not-dispatched',
      verificationState: pub?.verificationState ?? 'not-applicable',
      evidenceAuthenticity,
      isSimulated: evidenceAuthenticity !== 'user-reported',
      publishedAt: pub?.publishedAt ?? null,
      receiptIds: pub?.receiptRefs ?? [],
      origin: hasSyntheticReceipt ? 'synthetic-fixture' : 'local-deterministic',
    };
  });
}
