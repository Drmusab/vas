// Canonical Release-Evidence Bridge for VAS Analyze & Strategy (WPI-01 Slice 6B).
// Strictly Frontend-Only & Pure TypeScript.
// Connects canonical Channels release evidence to Analyze (Overview, Retention, Audience, Opportunities,
// Experiments, Learning) and Strategy by reference ONLY — NEVER fabricating metrics, retention curves,
// lift estimates, or revenue numbers, and NEVER duplicating release payloads.

import type { ScopedReleaseEvidenceRef } from '../channels/scoped-bridge.ts';
import type { PublicationRef } from './domain.ts';
import type { HypothesisRecord } from './experiments-v18-domain.ts';
import type { LearningCandidate } from './learning-v19-domain.ts';

export interface ScopedReleaseAnalysisSummary {
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly linkedReleaseCount: number;
  readonly publishedReleaseCount: number;
  readonly simulatedPublishedReleaseCount: number;
  readonly realVerifiedReleaseCount: 0;
  readonly draftOrPendingReleaseCount: number;
  readonly importedMetricCount: 0;
  readonly telemetryStatus: 'no-external-telemetry-imported';
  readonly evidenceStatus: 'not-dispatched' | 'simulated-only' | 'user-reported-unverified';
  readonly releaseRefs: readonly ScopedReleaseEvidenceRef[];
}

export interface ScopedStrategyEvidenceRef {
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly releaseRefs: readonly ScopedReleaseEvidenceRef[];
  readonly hypothesisIds: readonly string[];
  readonly learningCandidateIds: readonly string[];
  readonly telemetryStatus: 'no-external-telemetry-imported';
}

function primaryAssetTuple(ref: ScopedReleaseEvidenceRef): { assetId: string; versionId: string } {
  const first = ref.assetRevisionRefs[0] ?? `${ref.sourceStoryRef}@${ref.sourceRevisionRef}`;
  const at = first.indexOf('@');
  if (at > 0) {
    return { assetId: first.slice(0, at), versionId: first.slice(at + 1) };
  }
  return { assetId: first, versionId: ref.sourceRevisionRef };
}

function mapPlatformLabel(platformRef?: string): string {
  switch (platformRef) {
    case 'youtube':
      return 'YouTube';
    case 'instagram':
      return 'Instagram';
    case 'tiktok':
      return 'TikTok';
    case 'linkedin':
      return 'LinkedIn';
    case 'x':
      return 'X';
    case 'facebook':
      return 'Facebook';
    default:
      return platformRef ? platformRef.toUpperCase() : 'YouTube';
  }
}

/**
 * Projects a canonical Channels ScopedReleaseEvidenceRef into a read-only Analyze PublicationRef.
 * Explicitly sets freshnessState = 'import-pending' and previewSource = { kind: 'unavailable' },
 * distinguishes simulated vs user-reported publication evidence via dataOrigin, never fabricates
 * publishedAt timestamps for undispatched releases, and NEVER creates synthetic MetricObservations.
 */
export function projectScopedPublicationFromReleaseRef(
  ref: ScopedReleaseEvidenceRef,
): PublicationRef {
  const asset = primaryAssetTuple(ref);
  const simulatedEvidence =
    ref.isSimulated ||
    ref.origin === 'synthetic-fixture' ||
    ref.evidenceAuthenticity === 'simulated-receipt';
  return {
    publicationId: `pub-rel-${ref.releaseRevisionId}`,
    workspaceId: ref.workspaceId,
    projectId: ref.projectId,
    channelId: ref.targetChannelRef,
    channelName: ref.targetChannelRef,
    title: ref.title,
    platform: mapPlatformLabel(ref.platformRef),
    contentFormat: 'long-form',
    topicTag: 'scoped-session-release',
    distributionMode: 'organic',
    publishedArtifactRef: {
      entityId: asset.assetId,
      revisionId: asset.versionId,
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      module: 'Media Library',
      label: `Canonical asset ${asset.assetId}@${asset.versionId}`,
    },
    productionRevisionRef: {
      entityId: ref.releaseRevisionId,
      revisionId: ref.sourceRevisionRef,
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      module: 'Channels',
      label: `Channels release ${ref.releaseRevisionId} (${ref.publicationOutcome} · ${ref.evidenceAuthenticity})`,
    },
    publishedAt: ref.publishedAt ?? '',
    previewSource: {
      kind: 'unavailable',
      reason: simulatedEvidence
        ? 'Simulated local Channels release reference only — no real platform publication or external telemetry imported.'
        : 'Canonical Channels release reference only — no external platform telemetry or media stream imported.',
    },
    dataOrigin: simulatedEvidence ? 'synthetic-fixture' : 'manual-import',
    freshnessState: 'import-pending',
  };
}

export function summarizeScopedReleaseEvidence(params: {
  workspaceId: string;
  projectId: string | null;
  releaseRefs: readonly ScopedReleaseEvidenceRef[];
}): ScopedReleaseAnalysisSummary {
  const scoped = params.releaseRefs.filter(
    (r) =>
      r.workspaceId === params.workspaceId &&
      (!params.projectId || r.projectId === params.projectId),
  );
  const published = scoped.filter((r) => r.publicationOutcome === 'published');
  const simulatedPublished = published.filter(
    (r) => r.isSimulated || r.evidenceAuthenticity === 'simulated-receipt',
  ).length;
  const hasUserReported = scoped.some((r) => r.evidenceAuthenticity === 'user-reported');
  const evidenceStatus: ScopedReleaseAnalysisSummary['evidenceStatus'] =
    published.length === 0
      ? 'not-dispatched'
      : simulatedPublished > 0
        ? 'simulated-only'
        : hasUserReported
          ? 'user-reported-unverified'
          : 'simulated-only';
  return {
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    linkedReleaseCount: scoped.length,
    publishedReleaseCount: published.length,
    simulatedPublishedReleaseCount: simulatedPublished,
    realVerifiedReleaseCount: 0,
    draftOrPendingReleaseCount: scoped.length - published.length,
    importedMetricCount: 0,
    telemetryStatus: 'no-external-telemetry-imported',
    evidenceStatus,
    releaseRefs: scoped,
  };
}

/**
 * Builds an honest, falsifiable V18 HypothesisRecord pinned strictly to a canonical Channels release.
 * Contains zero fabricated effect sizes, sample counts, or simulated winners.
 */
export function buildScopedExperimentHypothesisDraft(params: {
  workspaceId: string;
  projectId: string | null;
  releaseRef: ScopedReleaseEvidenceRef;
  title: string;
  statement: string;
  intervention?: string;
  nowIso?: string;
  idSuffix?: string;
}): HypothesisRecord {
  const now = params.nowIso ?? '2026-12-13T18:00:00Z';
  const suffix = params.idSuffix ?? '1';
  const cleanRel = params.releaseRef.releaseRevisionId.replace(/[^a-zA-Z0-9_-]/g, '-');
  const asset = primaryAssetTuple(params.releaseRef);
  return {
    id: `HYP-SCOPED-${cleanRel}-${suffix}`,
    revisionId: 'r1',
    workspaceId: params.workspaceId,
    projectId: params.projectId ?? params.releaseRef.projectId,
    domain: 'packaging',
    title: params.title.trim(),
    originalObservation: `Linked to canonical Channels release ${params.releaseRef.releaseRevisionId} (${params.releaseRef.publicationOutcome} / ${params.releaseRef.evidenceAuthenticity} / ${params.releaseRef.verificationState}) on ${params.releaseRef.targetChannelRef}. Simulated local release lineage only — zero external performance telemetry or real platform confirmation imported yet.`,
    statement: params.statement.trim(),
    sourceFindingRefs: [
      {
        entityId: params.releaseRef.releaseRevisionId,
        revisionId: params.releaseRef.sourceRevisionRef,
        workspaceId: params.workspaceId,
        projectId: params.projectId ?? params.releaseRef.projectId,
        module: 'Channels',
        label: `Channels Release ${params.releaseRef.releaseRevisionId}`,
      },
    ],
    intervention:
      params.intervention?.trim() ||
      `Compare revised packaging against baseline asset ${asset.assetId}@${asset.versionId} after real telemetry import.`,
    comparisonConcept: `Baseline release ${params.releaseRef.releaseRevisionId} vs. proposed variant (unmeasured until telemetry import).`,
    populationScope: `${params.releaseRef.targetChannelRef} (${params.releaseRef.deliveryMode})`,
    expectedDirection: 'increase',
    candidateMetricRef: {
      entityId: 'impressions-ctr',
      revisionId: 'yt-v2026.2',
      workspaceId: params.workspaceId,
      module: 'Analyze',
      label: 'Impressions CTR (awaiting real telemetry)',
    },
    candidateGuardrailLabel: 'Average percentage viewed & viewer trust (awaiting measurement)',
    minimumUsefulEffect: null,
    supportingEvidenceRefs: [
      {
        entityId: params.releaseRef.publicationId ?? params.releaseRef.releaseRevisionId,
        revisionId: params.releaseRef.sourceRevisionRef,
        workspaceId: params.workspaceId,
        projectId: params.projectId ?? params.releaseRef.projectId,
        module: 'Channels',
        label: `Canonical Release Evidence (${params.releaseRef.publicationOutcome} · ${params.releaseRef.evidenceAuthenticity})`,
      },
    ],
    counterEvidenceRefs: [],
    alternativeExplanations: [
      'No external performance telemetry has been imported yet; effect remains unmeasured.',
    ],
    limitations: [
      'Draft hypothesis pinned to canonical release lineage only — zero fabricated metrics or sample sizes.',
      'Requires real telemetry import and human protocol approval before experimental evaluation.',
    ],
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Builds an honest V19 LearningCandidate pinned strictly to a canonical Channels release.
 * Always enters in 'candidate' status with 'evidence-incomplete' and claimsCausalEffect = false.
 */
export function buildScopedLearningCandidateDraft(params: {
  workspaceId: string;
  projectId: string | null;
  releaseRef: ScopedReleaseEvidenceRef;
  title: string;
  statement: string;
  guidance?: string;
  nowIso?: string;
  idSuffix?: string;
}): LearningCandidate {
  const now = params.nowIso ?? '2026-12-13T18:00:00Z';
  const suffix = params.idSuffix ?? '1';
  const cleanRel = params.releaseRef.releaseRevisionId.replace(/[^a-zA-Z0-9_-]/g, '-');
  const projectId = params.projectId ?? params.releaseRef.projectId;
  const asset = primaryAssetTuple(params.releaseRef);
  return {
    id: `LC-SCOPED-${cleanRel}-${suffix}`,
    revisionId: 'r1',
    workspaceId: params.workspaceId,
    sourceRef: {
      entityId: params.releaseRef.releaseRevisionId,
      revisionId: params.releaseRef.sourceRevisionRef,
      workspaceId: params.workspaceId,
      projectId,
      module: 'Channels',
      label: `Channels release ${params.releaseRef.releaseRevisionId}`,
    },
    currentCanonicalSourceRevisionId: params.releaseRef.sourceRevisionRef,
    sourceModule: 'Channels → Analyze',
    title: params.title.trim(),
    proposedStatement: params.statement.trim(),
    proposedGuidance:
      params.guidance?.trim() ||
      'Retain as unverified operational observation until empirical platform telemetry is imported and human-reviewed.',
    originalObservation: `Recorded against canonical release ${params.releaseRef.releaseRevisionId} (asset ${asset.assetId}@${asset.versionId}, outcome: ${params.releaseRef.publicationOutcome}, evidence: ${params.releaseRef.evidenceAuthenticity}). Simulated local release lineage only — no fabricated telemetry.`,
    category: 'distribution',
    knowledgeType: 'operational-lesson',
    evidenceRefs: [params.releaseRef.publicationId ?? params.releaseRef.releaseRevisionId],
    counterEvidenceRefs: [],
    proposedApplicabilityRef: null,
    proposedScope: projectId
      ? { level: 'project', workspaceId: params.workspaceId, projectId }
      : { level: 'workspace', workspaceId: params.workspaceId },
    knownLimitations: [
      'Qualitative / operational candidate only — zero external telemetry imported.',
      'Requires explicit human review before promotion to active workspace knowledge.',
    ],
    proposedExclusions: ['Other workspaces without explicit human transfer approval.'],
    claimsCausalEffect: false,
    extractionOrigin: 'human',
    readinessLabel: 'evidence-incomplete',
    requestedAction: 'request-empirical-evidence',
    duplicateOfLearningIds: [],
    status: 'candidate',
    createdAt: now,
    updatedAt: now,
  };
}

export function buildScopedStrategyEvidenceRef(params: {
  workspaceId: string;
  projectId: string | null;
  releaseRefs: readonly ScopedReleaseEvidenceRef[];
  hypotheses: readonly HypothesisRecord[];
  learningCandidates: readonly LearningCandidate[];
}): ScopedStrategyEvidenceRef {
  return {
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    releaseRefs: params.releaseRefs.filter(
      (r) =>
        r.workspaceId === params.workspaceId &&
        (!params.projectId || r.projectId === params.projectId),
    ),
    hypothesisIds: params.hypotheses
      .filter(
        (h) =>
          h.workspaceId === params.workspaceId &&
          (!params.projectId || !h.projectId || h.projectId === params.projectId),
      )
      .map((h) => h.id),
    learningCandidateIds: params.learningCandidates
      .filter(
        (c) =>
          c.workspaceId === params.workspaceId &&
          (!params.projectId ||
            c.proposedScope.level !== 'project' ||
            c.proposedScope.projectId === params.projectId),
      )
      .map((c) => c.id),
    telemetryStatus: 'no-external-telemetry-imported',
  };
}
