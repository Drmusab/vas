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
  readonly draftOrPendingReleaseCount: number;
  readonly importedMetricCount: 0;
  readonly telemetryStatus: 'no-external-telemetry-imported';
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

/**
 * Projects a canonical Channels ScopedReleaseEvidenceRef into a read-only Analyze PublicationRef.
 * Explicitly sets freshnessState = 'import-pending' and previewSource = { kind: 'unavailable' }
 * and NEVER creates synthetic MetricObservations or RetentionSeries.
 */
export function projectScopedPublicationFromReleaseRef(
  ref: ScopedReleaseEvidenceRef,
): PublicationRef {
  const asset = primaryAssetTuple(ref);
  return {
    publicationId: `pub-rel-${ref.releaseRevisionId}`,
    workspaceId: ref.workspaceId,
    projectId: ref.projectId,
    channelId: ref.targetChannelRef,
    channelName: ref.targetChannelRef,
    title: ref.title,
    platform: 'YouTube',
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
      label: `Channels release ${ref.releaseRevisionId} (${ref.publicationOutcome})`,
    },
    publishedAt: ref.publishedAt ?? '2026-12-13T18:00:00Z',
    previewSource: {
      kind: 'unavailable',
      reason:
        'Canonical Channels release reference only — no external platform telemetry or media stream imported.',
    },
    dataOrigin: 'manual-import',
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
  const published = scoped.filter((r) => r.publicationOutcome === 'published').length;
  return {
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    linkedReleaseCount: scoped.length,
    publishedReleaseCount: published,
    draftOrPendingReleaseCount: scoped.length - published,
    importedMetricCount: 0,
    telemetryStatus: 'no-external-telemetry-imported',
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
    originalObservation: `Linked to canonical Channels release ${params.releaseRef.releaseRevisionId} (${params.releaseRef.publicationOutcome} / ${params.releaseRef.verificationState}) on ${params.releaseRef.targetChannelRef}. Zero external performance telemetry imported yet.`,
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
        label: `Canonical Release Evidence (${params.releaseRef.publicationOutcome})`,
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
    originalObservation: `Recorded against canonical release ${params.releaseRef.releaseRevisionId} (asset ${asset.assetId}@${asset.versionId}, outcome: ${params.releaseRef.publicationOutcome}). No fabricated telemetry.`,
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
      .filter((h) => h.workspaceId === params.workspaceId)
      .map((h) => h.id),
    learningCandidateIds: params.learningCandidates
      .filter((c) => c.workspaceId === params.workspaceId)
      .map((c) => c.id),
    telemetryStatus: 'no-external-telemetry-imported',
  };
}
