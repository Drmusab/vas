// Strict TypeScript Domain Contracts for VAS — Channels V27:
// Multi-Platform Creative Distribution, Release Engineering & Channel Operations Intelligence.
// STRICTLY FRONTEND ONLY. No credentials, tokens, OAuth flows, live social APIs, or backend workers.

import type { MetricDefinition } from '../analyze/domain.ts';

export type { MetricDefinition };
export * from './connected-channels-v28-domain.ts';
export * from './distribution-v29-domain.ts';

// ---------------------------------------------------------------------------
// 25.1 Core Enumerations & Primitives
// ---------------------------------------------------------------------------

export type ChannelDeliveryMode = 'direct' | 'assisted' | 'manual';

export type ChannelOperation =
  | 'publish'
  | 'schedule'
  | 'read-analytics'
  | 'read-comments'
  | 'reply'
  | 'update-post'
  | 'delete-post'
  | 'read-publication-status';

export const ALL_CHANNEL_OPERATIONS: readonly ChannelOperation[] = [
  'publish',
  'schedule',
  'read-analytics',
  'read-comments',
  'reply',
  'update-post',
  'delete-post',
  'read-publication-status',
] as const;

export type CapabilityAvailability = 'supported' | 'restricted' | 'unsupported' | 'unknown';

export type EvidenceFreshness = 'current' | 'stale' | 'expired' | 'unknown';

export type ChannelDataOrigin =
  | 'synthetic-fixture'
  | 'local-deterministic'
  | 'user-reported'
  | 'imported-unverified'
  | 'imported-reviewed';

export type ChannelOperationalStatus =
  'operational' | 'attention-required' | 'restricted' | 'blocked' | 'unknown';

export type DistributionFormatCategory =
  | 'long-form-video'
  | 'short-form-video'
  | 'image-or-carousel'
  | 'text-post'
  | 'thread'
  | 'article-or-newsletter'
  | 'livestream-derived-clip';

export const ALL_DISTRIBUTION_FORMAT_CATEGORIES: readonly DistributionFormatCategory[] = [
  'long-form-video',
  'short-form-video',
  'image-or-carousel',
  'text-post',
  'thread',
  'article-or-newsletter',
  'livestream-derived-clip',
] as const;

// ---------------------------------------------------------------------------
// Structured Validator Decision Result (Section 26)
// ---------------------------------------------------------------------------

export interface ChannelsDecisionAssessment<TOutcome extends string = string> {
  readonly outcome: TOutcome;
  readonly reasonCodes: readonly string[];
  readonly summary: string;
  readonly evidenceRefs: readonly string[];
  readonly affectedEntities: readonly string[];
  readonly recommendedRemediation: readonly string[];
  readonly limitations: readonly string[];
}

// ---------------------------------------------------------------------------
// 25.2 Platform, Account and Destination (Zero Secrets / Tokens)
// ---------------------------------------------------------------------------

export interface FormatProfile {
  readonly id: string;
  readonly platformRef: string;
  readonly category: DistributionFormatCategory;
  readonly displayName: string;
  readonly aspectRatio: string;
  readonly maxDurationSec: number | null;
  readonly maxCharacters: number | null;
  readonly safeAreaGuidance: string;
  readonly linkPlacementRule: string;
  readonly requiresCoverAsset: boolean;
}

export interface PlatformRequirementsRevision {
  readonly id: string;
  readonly platformRef: string;
  readonly revision: string;
  readonly effectiveDate: string;
  readonly staleAfterDays: number;
  readonly mandatoryDisclosures: readonly string[];
  readonly requiresCaption: boolean;
  readonly requiresAccessibilityAltOrCaptions: boolean;
  readonly notes: string;
}

export interface PlatformDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly shortBadge: string;
  readonly targetTier: 'core' | 'extended';
  readonly illustrativeFormats: readonly string[];
  readonly formatProfileRefs: readonly string[];
  readonly requirementsRevisionRefs: readonly string[];
  readonly integrationDisclosure: string;
}

export interface ChannelAccount {
  readonly id: string;
  readonly platformRef: string;
  displayName: string;
  accountType: string | null;
  workspaceAccessRefs: readonly string[];
  channelRefs: readonly string[];
  connectionRefs: readonly string[];
  readonly origin: ChannelDataOrigin;
}

export interface ChannelDestination {
  readonly id: string;
  readonly platformRef: string;
  readonly accountRef: string;
  displayName: string;
  handleLabel: string;
  externalChannelId: string | null;
  connectionRef: string | null;
  readonly workspaceAccessRefs: readonly string[];
  readonly configuredTimezone?: string | null;
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 25.3 Connection Metadata
// ---------------------------------------------------------------------------

export type ChannelConnectionStatus =
  | 'not-connected'
  | 'connected'
  | 'authorization-required'
  | 'expired'
  | 'restricted'
  | 'revoked'
  | 'disconnected'
  | 'unknown';

export interface ChannelConnectionRef {
  readonly id: string;
  readonly accountRef: string;
  readonly adapterRevisionRef: string | null;
  readonly status: ChannelConnectionStatus;
  readonly grantedScopeRefs: readonly string[];
  readonly checkedAt: string | null;
  readonly expiresAt: string | null;
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 25.4 Platform Capability Snapshot & Drift
// ---------------------------------------------------------------------------

export interface PlatformCapabilitySnapshot {
  readonly id: string;
  readonly platformRef: string;
  readonly accountRef: string;
  readonly channelRef: string;
  readonly connectionRef: string | null;
  readonly operation: ChannelOperation;
  readonly availability: CapabilityAvailability;
  readonly requiredScopeRefs: readonly string[];
  readonly effectivePermissionRefs: readonly string[];
  readonly restrictionRefs: readonly string[];
  readonly deliveryModes: readonly ChannelDeliveryMode[];
  readonly requirementsRevisionRef: string | null;
  readonly sourceDocumentRef: string | null;
  readonly adapterRevisionRef: string | null;
  readonly checkedAt: string;
  readonly expiresAt: string | null;
  readonly origin: ChannelDataOrigin;
}

export interface CapabilityDriftFinding {
  readonly id: string;
  readonly channelRef: string;
  readonly operation: ChannelOperation;
  readonly driftKind:
    | 'expired-authorization'
    | 'removed-publishing-permission'
    | 'account-eligibility-changed'
    | 'platform-requirements-changed'
    | 'adapter-incompatibility'
    | 'revoked-operation-support'
    | 'stale-capability-evidence';
  readonly severity: 'critical' | 'high' | 'medium';
  readonly summary: string;
  readonly affectedVariantRefs: readonly string[];
  readonly affectedReleaseRefs: readonly string[];
  readonly affectedScheduledRefs: readonly string[];
  readonly affectedManualRefs: readonly string[];
  readonly affectedCommunityRefs: readonly string[];
  readonly detectedAt: string;
}

// ---------------------------------------------------------------------------
// Upstream Canonical Source, Asset, Metadata, Rights, Calendar References
// (Owned by Script/Story, Media Library, Media Intelligence, Calendar — Referenced Here)
// ---------------------------------------------------------------------------

export interface ApprovedStorySourceRef {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly seriesRef: string | null;
  readonly seriesTitle: string | null;
  readonly episodeRef: string | null;
  readonly title: string;
  readonly revisionId: string;
  readonly revisionLabel: string;
  readonly latestAvailableRevisionId: string;
  readonly latestAvailableRevisionLabel: string;
  readonly latestChangeSummary: string | null;
  readonly approvedForDistribution: boolean;
  readonly requiredClaimIds: readonly string[];
  readonly requiredQualificationNotes: readonly string[];
  readonly requiredSafetyDisclaimers: readonly string[];
  readonly canonicalOwnerModule: 'Story Intelligence' | 'Script';
  readonly origin: ChannelDataOrigin;
}

export interface ApprovedAssetRevisionRef {
  readonly id: string;
  readonly revisionId: string;
  readonly workspaceId: string;
  readonly label: string;
  readonly mediaKind: 'video' | 'short-video' | 'image' | 'carousel' | 'document' | 'thumbnail';
  readonly aspectRatio: string;
  readonly durationSec: number | null;
  readonly localAssetAvailable: boolean;
  readonly localPosterAvailable: boolean;
  readonly withdrawn: boolean;
  readonly canonicalOwnerModule: 'Media Library';
}

export interface RightsEvidenceRecordRef {
  readonly id: string;
  readonly workspaceId: string;
  readonly assetRevisionRef: string;
  readonly status: 'cleared' | 'missing' | 'expired' | 'restricted-territory';
  readonly licenseSummary: string;
  readonly allowedPlatforms: readonly string[];
  readonly expiresAt: string | null;
  readonly canonicalOwnerModule: 'Media Library';
}

export interface VariantMetadataSnapshot {
  readonly id: string;
  readonly revisionId: string;
  readonly workspaceId: string;
  title: string;
  caption: string;
  description: string;
  hashtags: readonly string[];
  ctaText: string;
  ctaUrl: string | null;
  coverAssetRevisionRef: string | null;
  includedClaimIds: readonly string[];
  includedQualifications: readonly string[];
  includedDisclaimers: readonly string[];
  accessibilityCaptionsReady: boolean;
  visibility: 'public' | 'unlisted' | 'subscribers-only' | 'restricted';
}

export interface CanonicalCalendarEventRef {
  readonly id: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly scheduledLocalIso: string;
  readonly timezone: string;
  readonly normalizedUtcIso: string;
  readonly windowLabel: string;
  readonly dstAmbiguous: boolean;
  readonly status: 'confirmed' | 'tentative' | 'past-window' | 'conflict-flagged';
  readonly canonicalOwnerModule: 'Calendar';
}

// ---------------------------------------------------------------------------
// 25.5 & 25.6 Distribution Plan, Variant Binding, Genome & Coverage
// ---------------------------------------------------------------------------

export interface DistributionPlan {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly title: string;
  readonly sourceStoryRef: string;
  readonly sourceRevisionRef: string;
  readonly seriesRef: string | null;
  readonly episodeRef: string | null;
  readonly strategicGoalRefs: readonly string[];
  readonly plannedFormatCategories: readonly DistributionFormatCategory[];
  readonly variantBindingRefs: readonly string[];
  readonly revision: number;
  readonly status: 'draft' | 'under-review' | 'approved' | 'superseded' | 'archived';
  readonly createdAt: string;
}

export type VariantBindingStatus =
  'planned' | 'awaiting-production' | 'available' | 'review-required' | 'blocked' | 'superseded';

export interface DistributionVariantBinding {
  readonly id: string;
  readonly distributionPlanRef: string;
  readonly sourceRevisionRef: string;
  readonly canonicalVariantRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string;
  readonly targetChannelRef: string;
  readonly formatProfileRef: string;
  readonly messageIntegrityEvidenceRefs: readonly string[];
  readonly rightsEvidenceRefs: readonly string[];
  readonly requiredDisclosureRefs: readonly string[];
  readonly proposedDeliveryMode: ChannelDeliveryMode;
  readonly estimatedPrepMinutes: number;
  readonly remainingDependencies: readonly string[];
  readonly status: VariantBindingStatus;
}

export interface DistributionGenomeProjection {
  readonly variantBindingId: string;
  readonly storyOriginRef: string;
  readonly approvedSourceRevisionRef: string;
  readonly canonicalVariantRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string;
  readonly destinationAccountRef: string;
  readonly destinationChannelRef: string;
  readonly platformRef: string;
  readonly formatProfileRef: string;
  readonly platformRequirementsRevisionRef: string | null;
  readonly rightsEvidenceRefs: readonly string[];
  readonly requiredDisclosureRefs: readonly string[];
  readonly deliveryMode: ChannelDeliveryMode;
  readonly linkedReleasePackageRefs: readonly string[];
}

export type DistributionCoverageStatus =
  | 'planned'
  | 'not-required'
  | 'awaiting-production'
  | 'available'
  | 'review-required'
  | 'blocked'
  | 'released';

export interface DistributionCoverageCell {
  readonly formatCategory: DistributionFormatCategory;
  readonly plannedByPlan: boolean;
  readonly status: DistributionCoverageStatus;
  readonly variantBindingIds: readonly string[];
  readonly destinationLabels: readonly string[];
  readonly explanation: string;
}

export interface MessageIntegrityReport {
  readonly variantBindingId: string;
  readonly status: 'preserved' | 'review-required' | 'missing-source';
  readonly missingQualifications: readonly string[];
  readonly missingDisclaimers: readonly string[];
  readonly missingClaims: readonly string[];
  readonly ctaConsistent: boolean;
  readonly titleContentConsistent: boolean;
  readonly notes: readonly string[];
}

export interface ReleaseBlastRadiusItem {
  readonly entityKind:
    | 'variant-binding'
    | 'draft-release'
    | 'authorized-release'
    | 'scheduled-release'
    | 'manual-package'
    | 'published-record';
  readonly entityId: string;
  readonly destinationLabel: string;
  readonly pinnedSourceRevision: string;
  readonly upstreamLatestRevision: string;
  readonly impactClassification:
    | 'pinned-version-still-valid'
    | 'new-source-version-available'
    | 'updated-release-revision-required'
    | 'mandatory-review-required'
    | 'release-suspended-invalidated-evidence';
  readonly explanation: string;
}

// ---------------------------------------------------------------------------
// 25.7 – 25.9 Release Package, Authorization Binding & 15 Preflight Gates
// ---------------------------------------------------------------------------

export type ReleasePackageStatus =
  'draft' | 'under-review' | 'ready' | 'blocked' | 'authorized' | 'suspended' | 'superseded';

export type ReleaseQueueOperationalStatus =
  | 'draft'
  | 'review-required'
  | 'ready'
  | 'awaiting-authorization'
  | 'authorized-in-simulation'
  | 'awaiting-schedule'
  | 'scheduled'
  | 'manual-ready'
  | 'blocked'
  | 'dispatching-simulation'
  | 'processing-simulation'
  | 'outcome-unknown'
  | 'verified-simulation';

export interface PublicationSettingsSnapshot {
  readonly id: string;
  readonly visibility: 'public' | 'unlisted' | 'subscribers-only' | 'restricted';
  readonly commentsPolicy: 'enabled' | 'moderated' | 'disabled';
  readonly notifySubscribers: boolean;
  readonly intentionalRepost: boolean;
  readonly repostJustification: string | null;
  readonly campaignTag: string | null;
}

export interface ReleasePackage {
  readonly id: string;
  readonly revisionId: string;
  readonly revision: number;
  readonly title: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly distributionPlanRef: string;
  readonly variantBindingRef: string;
  readonly sourceStoryRef: string;
  readonly sourceRevisionRef: string;
  readonly contentVariantRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string;
  readonly targetChannelRef: string;
  readonly targetAccountRef: string;
  readonly capabilitySnapshotRefs: readonly string[];
  readonly platformRequirementsRevisionRef: string;
  readonly deliveryMode: ChannelDeliveryMode;
  readonly publicationSettingsRef: string;
  readonly rightsEvidenceRefs: readonly string[];
  readonly disclosureRefs: readonly string[];
  readonly calendarEventRef: string | null;
  readonly releaseWindowLabel: string;
  readonly releaseFingerprint: string | null;
  readonly immutableLocked: boolean;
  readonly supersedesRevisionId: string | null;
  readonly status: ReleasePackageStatus;
  readonly createdAt: string;
}

export interface ReleaseAuthorizationBinding {
  readonly id: string;
  readonly governanceAuthorizationRef: string;
  readonly releaseRevisionRef: string;
  readonly releaseFingerprint: string;
  readonly destinationChannelRef: string;
  readonly operation: ChannelOperation;
  readonly deliveryMode: ChannelDeliveryMode;
  readonly authorizedByRole: string;
  readonly validFrom: string;
  readonly expiresAt: string | null;
  readonly revoked: boolean;
  readonly origin: ChannelDataOrigin;
}

export type ReleaseGateCategory =
  | 'source-approval'
  | 'asset-availability'
  | 'source-revision-integrity'
  | 'destination-eligibility'
  | 'platform-format-requirements'
  | 'metadata-completeness'
  | 'caption-requirements'
  | 'rights-evidence'
  | 'disclosure-requirements'
  | 'privacy-and-safety'
  | 'accessibility-requirements'
  | 'message-integrity'
  | 'scheduling-consistency'
  | 'capability-freshness'
  | 'human-authorization';

export interface ReleaseGateEvaluation extends ReleaseValidationResult {
  readonly category: ReleaseGateCategory;
  readonly label: string;
  readonly ruleRevision: string;
  readonly responsibleOwner: string;
  readonly remediationProposal: string;
}

export interface ReleaseValidationResult {
  readonly id: string;
  readonly releaseRevisionRef: string;
  readonly gateDefinitionRef: string;
  readonly mandatory: boolean;
  readonly outcome: 'pass' | 'warn' | 'block' | 'unknown' | 'not-applicable';
  readonly evidenceRefs: readonly string[];
  readonly reasonCodes: readonly string[];
  readonly validatedAt: string;
  readonly origin: ChannelDataOrigin;
}

export interface ReleaseReadinessStages {
  readonly contentValidation: 'ready' | 'review-required' | 'blocked';
  readonly destinationCapability: 'eligible' | 'restricted' | 'blocked' | 'unknown';
  readonly releasePreflight: 'passed' | 'warnings' | 'blocked';
  readonly humanAuthorization:
    'authorized-in-simulation' | 'awaiting-authorization' | 'invalidated';
  readonly scheduleOrManualReadiness:
    'scheduled' | 'manual-ready' | 'awaiting-schedule' | 'blocked';
  readonly dispatchEligibility: 'eligible-in-simulation' | 'manual-handoff-only' | 'blocked';
  readonly publicationVerification:
    | 'not-published'
    | 'verification-pending'
    | 'user-reported'
    | 'verified-in-simulation'
    | 'outcome-unknown';
  readonly headlineVerdict:
    | 'content-ready'
    | 'destination-eligible'
    | 'awaiting-authorization'
    | 'authorized-in-simulation'
    | 'manual-ready'
    | 'blocked'
    | 'outcome-requires-reconciliation'
    | 'verified-in-simulation';
}

export interface ReleaseCollisionFinding {
  readonly id: string;
  readonly severity: 'hard-block' | 'warning' | 'reviewed-repost';
  readonly kind:
    | 'duplicate-pending-intent'
    | 'same-payload-queued'
    | 'conflicting-schedule-window'
    | 'stale-release-revision'
    | 'wrong-account-binding'
    | 'withdrawn-asset-reuse'
    | 'unknown-outcome-pending';
  readonly releaseRevisionRefs: readonly string[];
  readonly destinationChannelRef: string;
  readonly summary: string;
  readonly remediation: string;
}

// ---------------------------------------------------------------------------
// 25.10 – 25.13 Publication Record, Receipt & Manual Publishing Passport
// ---------------------------------------------------------------------------

export type PublicationExecutionState =
  | 'not-started'
  | 'scheduled'
  | 'dispatching'
  | 'processing'
  | 'completed'
  | 'cancel-requested'
  | 'cancelled'
  | 'failed'
  | 'unknown';

export type PublicationOutcome =
  | 'not-published'
  | 'published'
  | 'failed-confirmed'
  | 'outcome-unknown'
  | 'removed'
  | 'unavailable';

export type PublicationVerificationState =
  'not-required' | 'pending' | 'user-reported' | 'verified' | 'verification-failed' | 'unknown';

export type ReconciliationState =
  'not-required' | 'required' | 'investigating' | 'resolved' | 'unresolved';

export interface PublicationRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly releasePackageRevisionRef: string;
  readonly destinationChannelRef: string;
  readonly publicationIntentRef: string;
  readonly operationRef: string | null;
  readonly attemptRefs: readonly string[];
  readonly providerIdempotencySupported: boolean;
  readonly externalPublicationId: string | null;
  readonly externalUrl: string | null;
  readonly receiptRefs: readonly string[];
  readonly executionState: PublicationExecutionState;
  readonly publicationOutcome: PublicationOutcome;
  readonly verificationState: PublicationVerificationState;
  readonly reconciliationState: ReconciliationState;
  readonly publishedAt: string | null;
  readonly lastVerifiedAt: string | null;
  readonly origin: ChannelDataOrigin;
}

export interface PublicationReceipt {
  readonly id: string;
  readonly publicationRecordRef: string;
  readonly operationRef: string | null;
  readonly attemptRef: string | null;
  readonly destinationChannelRef: string;
  readonly kind:
    | 'synthetic'
    | 'user-reported'
    | 'provider-acknowledgement'
    | 'provider-confirmation'
    | 'remote-verification';
  readonly externalPublicationId: string | null;
  readonly evidenceRefs: readonly string[];
  readonly summary: string;
  readonly observedAt: string;
  readonly origin: ChannelDataOrigin;
}

export interface ManualDeliveryPackage {
  readonly id: string;
  readonly workspaceId: string;
  readonly releaseRevisionRef: string;
  readonly destinationChannelRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string;
  readonly instructionRefs: readonly string[];
  readonly instructions: readonly string[];
  readonly disclosureRefs: readonly string[];
  readonly requiredCredits: readonly string[];
  readonly releaseFingerprint: string;
  readonly status:
    | 'draft'
    | 'review-required'
    | 'manual-ready'
    | 'handed-off'
    | 'publication-reported'
    | 'verification-pending'
    | 'reconciled';
  readonly userReportedExternalUrl: string | null;
  readonly userReportedExternalId: string | null;
  readonly reportedAt: string | null;
  readonly publicationRecordRef: string | null;
}

// ---------------------------------------------------------------------------
// 17.4 Native vs. VAS Three-Way Remote Drift Comparison
// ---------------------------------------------------------------------------

export interface RemotePublicationSnapshotSummary {
  readonly title: string;
  readonly captionExcerpt: string;
  readonly thumbnailRef: string;
  readonly visibility: string;
  readonly availabilityState: 'live' | 'removed' | 'moderation-restricted' | 'unavailable';
  readonly capturedAt: string;
}

export interface RemotePublicationDriftRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly publicationRecordRef: string;
  readonly destinationChannelRef: string;
  readonly driftFields: readonly (
    'title' | 'caption' | 'thumbnail' | 'visibility' | 'removed' | 'moderation'
  )[];
  readonly originallyApproved: RemotePublicationSnapshotSummary;
  readonly lastKnownRemote: RemotePublicationSnapshotSummary;
  readonly currentObservedRemote: RemotePublicationSnapshotSummary;
  readonly resolutionProposal:
    | 'unresolved-mismatch'
    | 'accept-remote-observation'
    | 'investigate-difference'
    | 'prepare-authorized-modification';
}

// ---------------------------------------------------------------------------
// 25.14 – 25.16 Native Metric Snapshots, Community & Competitors
// ---------------------------------------------------------------------------

export interface ChannelMetricSnapshot {
  readonly id: string;
  readonly workspaceId: string;
  readonly platformRef: string;
  readonly destinationChannelRef: string;
  readonly publicationRef: string | null;
  readonly metricDefinitionRef: string;
  readonly metricDefinitionVersion: string;
  readonly metricLabel: string;
  readonly value: number | null;
  readonly unit: string;
  readonly numerator: number | null;
  readonly denominator: number | null;
  readonly denominatorKind: 'reach' | 'followers' | 'impressions' | 'views' | 'none';
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly observedAt: string;
  readonly availability:
    'available' | 'partial' | 'stale' | 'unavailable' | 'unsupported' | 'permission-required';
  readonly comparabilityGroup: string;
  readonly provenanceRef: string;
  readonly origin: ChannelDataOrigin;
}

export type AudienceInteractionCategory =
  | 'question'
  | 'source-request'
  | 'correction'
  | 'clarification'
  | 'content-suggestion'
  | 'accessibility'
  | 'complaint'
  | 'policy-concern'
  | 'appreciation'
  | 'other';

export type AudienceRouteDestination =
  | 'Research Lab'
  | 'Idea Lab'
  | 'Analyze → Audience'
  | 'Series Studio'
  | 'Media Intelligence'
  | 'Channels → Operations'
  | 'Local Community Review';

export interface AudienceInteractionRef {
  readonly id: string;
  readonly workspaceId: string;
  readonly destinationChannelRef: string;
  readonly publicationRef: string | null;
  readonly redactedContentRef: string;
  readonly redactedExcerpt: string;
  readonly authorAnonHandle: string;
  category: AudienceInteractionCategory;
  readonly priority: 'high' | 'medium' | 'low';
  readonly responsibleOwner: string;
  reviewStatus: 'pending' | 'under-review' | 'handoff-proposed' | 'resolved' | 'dismissed';
  responseDraftText: string;
  responseDraftRef: string | null;
  readonly routedModule: AudienceRouteDestination;
  handoffProposalRefs: readonly string[];
  readonly observedAt: string;
  readonly origin: ChannelDataOrigin;
}

export type CompetitorTaxonomyTag =
  | 'direct-competitor'
  | 'audience-competitor'
  | 'format-competitor'
  | 'topic-competitor'
  | 'aspirational-benchmark'
  | 'adjacent-creator'
  | 'emerging-competitor';

export interface CompetitorProfile {
  readonly tracking?: import('./competitors/domain.ts').Tracking;
  readonly id: string;
  readonly workspaceId: string;
  readonly displayName: string;
  readonly taxonomyTags: readonly CompetitorTaxonomyTag[];
  readonly publicPlatformRefs: readonly string[];
  readonly relevantDomains: readonly string[];
  readonly observedFormats: readonly string[];
  readonly editorialPositioning: string;
  readonly reasonForObservation: string;
  readonly topicProximity: 'high' | 'medium' | 'low';
  readonly formatSimilarity: 'high' | 'medium' | 'low';
  readonly observedCadenceLabel: string;
  readonly contentDepthClassification: string;
  readonly visualPresentationNotes: string;
  readonly reviewStatus: 'reviewed' | 'unreviewed' | 'needs-refresh';
  readonly origin: ChannelDataOrigin;
}

export interface CompetitorObservation {
  readonly id: string;
  readonly workspaceId: string;
  readonly competitorRef: string;
  readonly category:
    | 'format'
    | 'frequency'
    | 'topic'
    | 'series'
    | 'packaging'
    | 'public-performance'
    | 'distribution';
  readonly observation: string;
  readonly publicSourceRefs: readonly string[];
  readonly metricSnapshotRefs: readonly string[];
  readonly publicViewCountObserved: number | null;
  readonly privateMetricClaimAttempted?: string | null;
  readonly limitations: readonly string[];
  readonly recommendedHandoffTargets: readonly (
    'Idea Lab' | 'Research Lab' | 'Analyze → Opportunities' | 'Strategy' | 'Media Intelligence'
  )[];
  readonly observedAt: string;
  readonly reviewStatus: 'unreviewed' | 'reviewed' | 'disputed' | 'insufficient-evidence';
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 25.17 & 25.18 Incidents, Reconciliation, Cross-Platform Journey & AI Council
// ---------------------------------------------------------------------------

export type ChannelIncidentKind =
  | 'authentication-expired'
  | 'capability-revoked'
  | 'platform-rejection'
  | 'media-processing-failure'
  | 'missing-remote-receipt'
  | 'rate-limit'
  | 'partial-release'
  | 'policy-conflict'
  | 'manual-handoff-pending'
  | 'remote-state-changed'
  | 'data-sync-gap'
  | 'destination-mismatch'
  | 'revision-mismatch'
  | 'duplicate-publication-risk'
  | 'authorization-invalidated';

export type ChannelIncidentStatus =
  | 'detected'
  | 'under-review'
  | 'reconciliation-required'
  | 'recovery-proposed'
  | 'awaiting-authorization'
  | 'resolved'
  | 'closed'
  | 'unresolved'
  | 'external-dependency'
  | 'deferred'
  | 'reopened';

export interface ChannelIncident {
  readonly id: string;
  readonly workspaceId: string;
  readonly kind: ChannelIncidentKind;
  readonly title: string;
  readonly severity: 'critical' | 'high' | 'medium' | 'low';
  readonly businessImpact: string;
  readonly affectedReleaseRefs: readonly string[];
  readonly affectedDestinationRefs: readonly string[];
  readonly operationRefs: readonly string[];
  readonly runsObservabilityTraceRef: string | null;
  readonly evolutionLabCaseProposalId: string | null;
  readonly evidenceRefs: readonly string[];
  readonly responsibleOwner: string;
  readonly recommendedNextStep: string;
  status: ChannelIncidentStatus;
  readonly createdAt: string;
}

export interface ReconciliationProposal {
  readonly id: string;
  readonly workspaceId: string;
  readonly incidentRef: string;
  readonly publicationRecordRef: string;
  proposedAction:
    | 'inspect-status'
    | 'request-user-evidence'
    | 'match-publication'
    | 'confirm-failure'
    | 'request-authorized-retry'
    | 'accept-remote-observation'
    | 'escalate';
  readonly evidenceRefs: readonly string[];
  readonly reasonCodes: readonly string[];
  readonly duplicateRisk: 'low' | 'high' | 'unknown';
  readonly requiresAuthorization: boolean;
  readonly notes: string;
  status: 'draft' | 'under-review' | 'approved-in-simulation' | 'rejected' | 'superseded';
}

export interface CrossPlatformJourneyStep {
  readonly id: string;
  readonly workspaceId: string;
  readonly campaignId: string;
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly ctaRef: string;
  readonly linkRef: string;
  readonly intendedObjective: string;
  readonly attributionState:
    | 'planned-journey'
    | 'verified-link-presence'
    | 'observed-referral'
    | 'reported-conversion'
    | 'unknown-attribution';
  readonly privacyNote: string;
}

export interface ChannelCouncilRecommendation {
  readonly id: string;
  readonly workspaceId: string;
  readonly taskContext:
    | 'simple-manual-handoff'
    | 'multi-platform-release'
    | 'high-risk-rights-release'
    | 'community-scientific-correction'
    | 'competitor-distribution-shift';
  readonly activeContextualRoles: readonly (
    | 'Deterministic Validator Only'
    | 'Distribution Advisor'
    | 'Platform Compliance Critic'
    | 'Community Advisor'
    | 'Competitive Intelligence Analyst'
    | 'Release Validator'
    | 'Channel Strategy Advisor'
    | 'Evidence Critic'
  )[];
  readonly canonicalAgentRefs: readonly string[];
  readonly proposalTitle: string;
  readonly recommendation: string;
  readonly authorityBoundary:
    | 'proposal-only'
    | 'calendar-handoff-proposal'
    | 'editable-draft'
    | 'human-review-required'
    | 'separate-explicit-authorization';
  readonly targetEntityRef: string;
  readonly origin: 'synthetic-fixture';
}

export interface SkillMapBridgeRef {
  readonly canonicalSkillId: string;
  readonly displayName: string;
  readonly revisionLabel: string;
  readonly owningModule: 'AI System → Skills & Tools';
  readonly lifecycleStage: string;
  readonly auditQuality: number;
  readonly scriptCount: number;
  readonly findingCount: number;
  readonly qualificationState: 'historical-prototype-reference' | 'structurally-audited-prototype';
  readonly purpose: string;
  readonly relevantViews: readonly (
    | 'overview'
    | 'connected-channels'
    | 'distribution'
    | 'publishing'
    | 'audience'
    | 'competitors'
    | 'operations'
  )[];
  readonly scriptReferences: readonly string[];
  readonly knownLimitations: string;
}

export interface CrossModuleHandoffPreview {
  readonly id: string;
  readonly workspaceId: string;
  readonly sourceModule: 'Channels';
  readonly destinationModule:
    | 'Channels → Connected Channels'
    | 'Channels → Distribution'
    | 'AI System → Skills & Tools'
    | 'AI System → Agents'
    | 'Analyze'
    | 'Analyze → Audience'
    | 'Analyze → Opportunities'
    | 'Analyze → Experiments'
    | 'Analyze → Learning'
    | 'Research Lab'
    | 'Idea Lab'
    | 'Series Studio'
    | 'Media Intelligence'
    | 'Script'
    | 'Story Intelligence'
    | 'Studio Hub'
    | 'Creative Workflows'
    | 'Calendar'
    | 'Strategy'
    | 'Channels → Publishing'
    | 'Channels → Operations'
    | 'AI System → Governance'
    | 'AI System → Runs & Observability'
    | 'AI System → Evolution Lab';
  readonly destinationHref: string;
  readonly sourceEntityRef: string;
  readonly title: string;
  readonly payloadSummary: string;
  readonly requiresHumanReview: true;
  readonly status: 'preview-staged' | 'acknowledged-locally';
  readonly createdAt: string;
}

// ---------------------------------------------------------------------------
// 28. Provider-Neutral Inert Adapter Interface (Mock Only in Frontend)
// ---------------------------------------------------------------------------

export interface ChannelAdapterInterface {
  readonly adapterId: string;
  readonly adapterKind:
    | 'native-platform-mock'
    | 'publishing-service-mock'
    | 'assisted-delivery-mock'
    | 'manual-delivery-mock'
    | 'data-import-mock';
  readonly runtimeMode: 'inert-frontend-mock';
  readonly liveExternalExecutionEnabled: false;
  readonly supportedPlatformRefs: readonly string[];
  readonly notes: string;
}

export interface ChannelsScenarioPreset {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly targetView:
    | 'overview'
    | 'connected-channels'
    | 'distribution'
    | 'publishing'
    | 'audience'
    | 'competitors'
    | 'operations';
  readonly workspaceId: string;
  readonly focusChannelId?: string;
  readonly focusReleaseRevisionId?: string;
  readonly focusIncidentId?: string;
  readonly description: string;
}

export interface ChannelsWorkspaceOption {
  readonly id: string;
  readonly label: string;
  readonly subtitle: string;
}

export interface ChannelsFixtureDataset {
  readonly evaluationClockIso: string;
  readonly skillsMapRepoSnapshotDate: string;
  readonly skillsMapAnalysisReferenceDate: string;
  workspaces: ChannelsWorkspaceOption[];
  readonly platforms: readonly PlatformDefinition[];
  readonly formatProfiles: readonly FormatProfile[];
  readonly platformRequirements: readonly PlatformRequirementsRevision[];
  readonly adapters: readonly ChannelAdapterInterface[];
  accounts: ChannelAccount[];
  destinations: ChannelDestination[];
  connections: ChannelConnectionRef[];
  capabilitySnapshots: PlatformCapabilitySnapshot[];
  stories: ApprovedStorySourceRef[];
  assets: ApprovedAssetRevisionRef[];
  rightsRecords: RightsEvidenceRecordRef[];
  metadataSnapshots: VariantMetadataSnapshot[];
  calendarEvents: CanonicalCalendarEventRef[];
  distributionPlans: DistributionPlan[];
  variantBindings: DistributionVariantBinding[];
  publicationSettings: PublicationSettingsSnapshot[];
  releasePackages: ReleasePackage[];
  authorizations: ReleaseAuthorizationBinding[];
  publicationRecords: PublicationRecord[];
  publicationReceipts: PublicationReceipt[];
  manualPackages: ManualDeliveryPackage[];
  remoteDriftRecords: RemotePublicationDriftRecord[];
  readonly metricDefinitions: readonly MetricDefinition[];
  metricSnapshots: ChannelMetricSnapshot[];
  audienceInteractions: AudienceInteractionRef[];
  competitors: CompetitorProfile[];
  competitorObservations: CompetitorObservation[];
  incidents: ChannelIncident[];
  reconciliationProposals: ReconciliationProposal[];
  journeys: CrossPlatformJourneyStep[];
  readonly councilRecommendations: readonly ChannelCouncilRecommendation[];
  readonly skillBridges: readonly SkillMapBridgeRef[];
  handoffPreviews: CrossModuleHandoffPreview[];
  readonly scenarioPresets: readonly ChannelsScenarioPreset[];
  v28Connected: import('./connected-channels-v28-domain.ts').ConnectedChannelsV28Dataset;
  v29Distribution: import('./distribution-v29-domain.ts').DistributionV29Dataset;
}
