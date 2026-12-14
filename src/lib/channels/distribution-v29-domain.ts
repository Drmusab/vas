// Strict TypeScript Domain Contracts for VAS — Channels / Distribution V29:
// Narrative Distribution Engineering, Semantic Coverage & Multi-Platform Deployment Intelligence.
// Reuses & extends canonical Channels V27 and Connected Channels V28 contracts.
// STRICTLY FRONTEND ONLY. Zero credentials, zero live publishing, zero Python/LLM execution.

import type {
  ChannelDeliveryMode,
  ChannelsDecisionAssessment,
  DistributionFormatCategory,
} from './domain.ts';

// ---------------------------------------------------------------------------
// 5.1 & 26.1 Workbench Modes & Shared Domain Enumerations
// ---------------------------------------------------------------------------

export type DistributionWorkbenchMode =
  | 'atlas'
  | 'matrix'
  | 'waves'
  | 'coverage'
  | 'journey'
  | 'scenarios'
  | 'lifecycle'
  | 'handoff';

export type DistributionBottomDockTab =
  | 'closed'
  | 'integrity'
  | 'scenarios'
  | 'debt'
  | 'impact'
  | 'handoff';

export type DistributionPlanStatus =
  | 'draft'
  | 'under-review'
  | 'approved'
  | 'superseded'
  | 'archived';

export type CommunicationPurpose =
  | 'discover'
  | 'understand'
  | 'discuss'
  | 'deepen'
  | 'apply'
  | 'return';

export const ALL_COMMUNICATION_PURPOSES: readonly CommunicationPurpose[] = [
  'discover',
  'understand',
  'discuss',
  'deepen',
  'apply',
  'return',
] as const;

export type IntendedDeliveryMode = ChannelDeliveryMode | 'undecided';

export type DistributionEligibility = 'eligible' | 'conditional' | 'blocked' | 'unknown';

export type PreparationState = 'missing' | 'in-preparation' | 'available' | 'superseded';

export type BindingAssignmentState = 'not-assigned' | 'assigned' | 'excluded';

export type BindingReviewState = 'draft' | 'under-review' | 'approved' | 'rejected';

export type ValidationOutcome = 'pass' | 'warn' | 'block' | 'unknown' | 'not-applicable';

export type CoverageState = 'covered' | 'partial' | 'missing' | 'unknown' | 'not-required';

export type DistributionRelationship =
  | 'derived-from'
  | 'assigned-to'
  | 'serves-purpose'
  | 'complements'
  | 'depends-on'
  | 'directs-to'
  | 'localizes'
  | 'substitutes'
  | 'supersedes';

export type ContentValidityClassification =
  | 'evergreen'
  | 'time-sensitive'
  | 'event-bound'
  | 'superseded'
  | 'rights-restricted'
  | 'retired'
  | 'unknown-validity';

export type DerivativeLifecycleClass =
  | 'proposed-derivative'
  | 'preparation-required'
  | 'approved-deliverable'
  | 'superseded-derivative'
  | 'missing-derivative'
  | 'withdrawn-or-restricted';

// ---------------------------------------------------------------------------
// 7. Source Family & Content Lineage References (Owned Upstream, Consumed Here)
// ---------------------------------------------------------------------------

export interface ContentFamilyVariantRef {
  readonly id: string; // e.g., MV-024, SC-024-A, CC-024, TH-024, NL-024, LP-024, AR-024
  readonly revisionId: string; // e.g., MV-024@r3
  readonly workspaceId: string;
  readonly contentFamilyId: string;
  readonly storyRef: string;
  readonly sourceRevisionRef: string; // e.g., ST-024@v7
  readonly title: string;
  readonly formatCategory: DistributionFormatCategory;
  readonly durationOrLengthLabel: string;
  readonly derivativeClass: DerivativeLifecycleClass;
  readonly preparationState: PreparationState;
  readonly claimRefs: readonly string[];
  readonly conceptRefs: readonly string[];
  readonly coveredCaveatRefs: readonly string[];
  readonly omittedMandatoryCaveatRefs: readonly string[];
  readonly sourceTimeRange: string | null;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string | null;
  readonly repurposingManifestRef: string | null;
  readonly productionDeliverableRef: string | null;
  readonly languageTag: string; // BCP 47 e.g., 'en-US', 'ar-IQ'
  readonly localeLabel: string;
  readonly textDirection: 'ltr' | 'rtl';
  readonly canonicalOwnerModule:
    | 'Story Intelligence'
    | 'Script'
    | 'Media Intelligence'
    | 'Media Library'
    | 'Studio Hub'
    | 'Creative Workflows';
  readonly rightsEvidenceRefs: readonly string[];
  readonly approvedSourceStatement: string;
  readonly variantStatement: string;
  readonly isMasterStoryDeliverable: boolean;
  readonly isSimulated: boolean;
}

export interface PreparationRequestProposal {
  readonly id: string;
  readonly workspaceId: string;
  readonly planRevisionRef: string;
  readonly targetOwnerModule: ContentFamilyVariantRef['canonicalOwnerModule'];
  readonly sourceRevisionRef: string;
  readonly requestedVariantRef: string | null;
  readonly obligationRef: string | null;
  readonly requestedFormatCategory: DistributionFormatCategory;
  readonly languageTag: string;
  readonly requirementSummary: string;
  readonly status: 'draft-proposal' | 'handed-off-for-review';
  readonly createdAt: string;
}

// ---------------------------------------------------------------------------
// 26.2 Distribution Plan (V29 Enriched Campaign Record)
// ---------------------------------------------------------------------------

export interface V29DistributionPlan {
  readonly id: string; // e.g., DST-024
  readonly revision: number;
  readonly revisionId: string; // e.g., DST-024@v2
  readonly workspaceId: string;
  readonly campaignLabel: string; // e.g., AI Agents Series S02
  readonly seriesRef: string | null;
  readonly episodeRef: string | null;
  readonly legacyV27PlanRef: string | null;

  title: string;
  readonly projectRefs: readonly string[];
  readonly sourceRevisionRefs: readonly string[];
  readonly contentFamilyRefs: readonly string[];
  readonly objectiveRefs: readonly string[];
  readonly obligationRefs: readonly string[];

  destinationBindingRevisionRefs: readonly string[];
  waveRevisionRefs: readonly string[];
  dependencyRefs: readonly string[];
  journeyEdgeRefs: readonly string[];

  preparationBudgetHours: number | null;
  readonly preparationBudgetRef: string | null;

  readonly validationResultRefs: readonly string[];
  readonly reviewEvidenceRefs: readonly string[];

  status: DistributionPlanStatus;
  readonly historicalApprovedAt: string | null;
  readonly supersedesRevisionRef: string | null;
  readonly createdAt: string;
  readonly isSimulated: boolean;
}

// ---------------------------------------------------------------------------
// 26.3 Destination Binding
// ---------------------------------------------------------------------------

export interface DestinationBinding {
  readonly id: string; // e.g., DB-001
  readonly revision: number;
  readonly revisionId: string; // e.g., DB-001@r2

  readonly workspaceId: string;
  readonly planId: string;

  readonly sourceRevisionRefs: readonly string[];
  readonly contentVariantRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string | null;

  readonly destinationChannelRef: string; // Canonical V27/V28 destination ID (e.g., CHN-YT-MAIN)
  readonly platformFormatRef: string; // Canonical FormatProfile ID (e.g., FMT-YT-LONG, FMT-YT-SHORT)

  connectionRouteRef: string | null;
  capabilitySnapshotRef: string | null;
  readonly requirementsRevisionRef: string | null;

  readonly objectiveRefs: readonly string[];
  primaryPurpose: CommunicationPurpose;
  secondaryPurposes: readonly CommunicationPurpose[];

  locale: string; // BCP 47
  marketRef: string | null;

  readonly occurrenceRef: string; // Supports explicit repeat distribution (Section 9.6 & 20.4)
  waveRef: string | null;

  readonly obligationRefs: readonly string[];
  dependencyRefs: readonly string[];
  readonly integrityResultRefs: readonly string[];

  assignmentState: BindingAssignmentState;
  intendedDeliveryMode: IntendedDeliveryMode;
  reviewState: BindingReviewState;

  readonly reviewEvidenceRefs: readonly string[];
  rationale: string;
  readonly readOnlyPublicationRecordRef: string | null;

  readonly isSimulated: boolean;
}

// ---------------------------------------------------------------------------
// 26.4 & 26.5 Distribution Obligation & Narrative Coverage Assessment
// ---------------------------------------------------------------------------

export interface DistributionObligation {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly kind:
    | 'concept'
    | 'objective'
    | 'deliverable'
    | 'caveat'
    | 'locale'
    | 'accessibility'
    | 'review';
  readonly requirementRef: string;
  readonly label: string;
  readonly canonicalOwnerModule: string;
  readonly mandatory: boolean;
  readonly purposeScope: CommunicationPurpose | null;
  readonly localeScope: string | null;
  readonly destinationScopeRef: string | null;
  readonly objectiveRefs: readonly string[];
  readonly sourceRefs: readonly string[];
  readonly weight: number;
  readonly description: string;
}

export interface NarrativeCoverageAssessment {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly obligationRef: string;
  readonly scope: 'master-story' | 'supporting-variants' | 'entire-plan';
  readonly state: CoverageState;
  readonly assessmentBasis: 'planned' | 'available' | 'reviewed-eligible';
  readonly supportingBindingRevisionRefs: readonly string[];
  readonly evidenceRefs: readonly string[];
  readonly missingRequirementRefs: readonly string[];
  readonly recommendedOwnerModule: string;
  readonly blocking: boolean;
  readonly limitations: readonly string[];
}

export interface CoverageRatioSummary {
  readonly scope: 'master-story' | 'supporting-variants' | 'entire-plan';
  readonly basis: 'planned' | 'available' | 'reviewed-eligible';
  readonly fullyCoveredCount: number;
  readonly partialCount: number;
  readonly missingCount: number;
  readonly unknownCount: number;
  readonly excludedNotRequiredCount: number;
  readonly requiredDenominator: number;
  readonly percentage: number | null; // null when requiredDenominator === 0 ('Not applicable')
  readonly displayLabel: string;
  readonly formulaExplanation: string;
}

// ---------------------------------------------------------------------------
// 26.6 & 26.7 Distribution Waves & Dependency Engine
// ---------------------------------------------------------------------------

export interface DistributionWave {
  readonly id: string; // e.g., W01..W06
  readonly revision: number;
  readonly planId: string;
  readonly code: string;
  readonly title: string;
  relativeOrder: number;
  readonly purpose:
    | 'anticipation'
    | 'anchor-launch'
    | 'amplification'
    | 'discussion'
    | 'deepening'
    | 'rediscovery'
    | 'custom';
  readonly rationale: string;
  readonly calendarRequestRef: string | null;
}

export type DistributionDependencyTarget =
  | { readonly kind: 'binding'; readonly ref: string }
  | { readonly kind: 'wave'; readonly ref: string }
  | { readonly kind: 'publication'; readonly ref: string }
  | { readonly kind: 'asset-revision'; readonly ref: string }
  | { readonly kind: 'review'; readonly ref: string };

export interface DistributionDependency {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly dependent: DistributionDependencyTarget;
  readonly prerequisite: DistributionDependencyTarget;
  readonly condition:
    | 'verified-publication'
    | 'verified-link'
    | 'approved-deliverable'
    | 'approved-review'
    | 'wave-prerequisite'
    | 'minimum-delay'
    | 'revision-compatible'
    | 'validity-window';
  readonly mandatory: boolean;
  readonly minimumDelaySeconds: number | null;
  readonly currentlySatisfiedInFixture: boolean;
  readonly futureConditionalAcceptable: boolean;
  readonly evidenceRefs: readonly string[];
  readonly notes: string;
}

export interface CycleDetectionResult {
  readonly hasCycle: boolean;
  readonly cyclePaths: readonly (readonly string[])[];
  readonly affectedBindingRefs: readonly string[];
  readonly affectedWaveRefs: readonly string[];
  readonly invalidEndpointDependencyIds: readonly string[];
  readonly negativeDelayDependencyIds: readonly string[];
  readonly blockingReason: string | null;
  readonly proposedResolution: string | null;
}

// ---------------------------------------------------------------------------
// 26.8 Audience Journey Edge
// ---------------------------------------------------------------------------

export interface JourneyEdge {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly sourceBindingRef: string;
  readonly target:
    | { readonly kind: 'binding'; readonly ref: string }
    | { readonly kind: 'publication'; readonly ref: string }
    | { readonly kind: 'approved-resource'; readonly ref: string };
  readonly mechanism:
    | 'native-related-content'
    | 'clickable-post-link'
    | 'profile-link'
    | 'tracking-url'
    | 'textual-cta'
    | 'series-continuation'
    | 'no-verified-route';
  readonly ctaText: string;
  readonly ctaRef: string | null;
  readonly linkRef: string | null;
  readonly capabilityEvidenceRefs: readonly string[];
  readonly validationOutcome: ValidationOutcome;
  readonly reasonCodes: readonly string[];
  readonly isIntendedJourney: true;
}

// ---------------------------------------------------------------------------
// 26.9 Message Integrity Assessment
// ---------------------------------------------------------------------------

export interface MessageIntegrityAssessment {
  readonly id: string;
  readonly sourceRevisionRefs: readonly string[];
  readonly variantRevisionRef: string;
  readonly assessedBindingRevisionRef: string | null;
  readonly dimension:
    | 'claim-fidelity'
    | 'caveat-preservation'
    | 'context-sufficiency'
    | 'source-traceability'
    | 'evidence-boundary'
    | 'terminology-consistency'
    | 'localization-fidelity'
    | 'rights-compatibility'
    | 'cta-consistency'
    | 'disclosure';
  readonly outcome: ValidationOutcome;
  readonly mandatory: boolean;
  readonly sourceEvidenceRefs: readonly string[];
  readonly reviewEvidenceRefs: readonly string[];
  readonly assessmentMethod:
    | 'structural-validation'
    | 'human-review-reference'
    | 'simulated-semantic-review';
  readonly approvedSourceStatement: string;
  readonly reviewedVariantStatement: string;
  readonly explanation: string;
  readonly remediationOwnerModule: ContentFamilyVariantRef['canonicalOwnerModule'];
  readonly isSimulated: boolean;
}

// ---------------------------------------------------------------------------
// 26.10 – 26.12 Preparation Work Items, Scenarios & Marginal Contribution
// ---------------------------------------------------------------------------

export interface PreparationWorkItem {
  readonly id: string;
  readonly taskRef: string;
  readonly label: string;
  readonly kind:
    | 'shared-production'
    | 'destination-adaptation'
    | 'localization'
    | 'review'
    | 'manual-delivery';
  readonly ownerModuleRef: string;
  readonly estimatedRemainingHours: number | null; // null = unknown (never treated as 0!)
  readonly prerequisiteWorkItemRefs: readonly string[];
  readonly requiredByBindingRevisionRefs: readonly string[];
  readonly status: 'planned' | 'in-progress' | 'completed' | 'blocked';
  readonly estimateSourceRef: string | null;
  readonly isSimulated: boolean;
}

export interface DistributionScenario {
  readonly id: string;
  readonly basePlanRevisionRef: string;
  readonly templateKind:
    | 'lean'
    | 'balanced'
    | 'extended'
    | 'custom'
    | 'manual-first'
    | 'anchor-only';
  name: string;
  selectedBindingRevisionRefs: readonly string[];
  readonly requiredWorkItemRefs: readonly string[];
  preparationBudgetHours: number | null;
  readonly assumptionRefs: readonly string[];
  readonly createdAt: string;
}

export interface ScenarioEvaluation {
  readonly scenarioRef: string;
  readonly scenarioName: string;
  readonly uniqueDestinationCount: number;
  readonly bindingCount: number;
  readonly knownRemainingHours: number;
  readonly completedWorkItemCount: number;
  readonly sharedWorkHoursCountedOnce: number;
  readonly destinationSpecificHours: number;
  readonly reviewHours: number;
  readonly localizationHours: number;
  readonly manualDeliveryHours: number;
  readonly unknownEstimateCount: number;
  readonly remainingBudgetHours: number | null;
  readonly mandatoryObligationCount: number;
  readonly fullyCoveredObligationCount: number;
  readonly reviewedCoveragePct: number | null;
  readonly missingObligationRefs: readonly string[];
  readonly dependencyFindingRefs: readonly string[];
  readonly blockingFindingRefs: readonly string[];
  readonly feasibility: DistributionEligibility;
  readonly reasonCodes: readonly string[];
  readonly limitations: readonly string[];
}

export interface MarginalContributionReport {
  readonly bindingRevisionRef: string;
  readonly action: 'add' | 'remove';
  readonly additionalUniqueConceptCoverage: readonly string[];
  readonly lostUniqueConceptCoverageIfRemoved: readonly string[];
  readonly deltaKnownEffortHours: number;
  readonly deltaReviewHours: number;
  readonly deltaUnknownEstimates: number;
  readonly qualitativeReachRationale: string; // Never a numeric reach/viral forecast!
  readonly newlyIntroducedObligations: readonly string[];
}

// ---------------------------------------------------------------------------
// 12.5, 18, 20, 22 Debt, Redundancy, Substitution, Validity & Playbooks
// ---------------------------------------------------------------------------

export interface DistributionDebtItem {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly category:
    | 'missing-derivative'
    | 'missing-localized-output'
    | 'required-review'
    | 'incomplete-concept-coverage'
    | 'unresolved-caveat'
    | 'missing-destination'
    | 'unsatisfied-dependency'
    | 'stale-capability-evidence'
    | 'resource-shortfall';
  readonly mandatory: boolean;
  readonly affectedRef: string;
  readonly summary: string;
  readonly ownerModuleRef: string;
  readonly remediation: string;
}

export interface VariantRedundancyFinding {
  readonly bindingARef: string;
  readonly bindingBRef: string;
  readonly sharedConceptRefs: readonly string[];
  readonly sameDestination: boolean;
  readonly samePurpose: boolean;
  readonly sameLocale: boolean;
  readonly classification:
    | 'possible-redundant-overlap'
    | 'justified-complementary-difference';
  readonly explanation: string;
}

export interface ChannelSubstitutionCandidate {
  readonly unavailableBindingRef: string;
  readonly proposedDestinationChannelRef: string;
  readonly proposedFormatProfileRef: string;
  readonly proposedDeliveryMode: ChannelDeliveryMode;
  readonly eligibility: DistributionEligibility;
  readonly additionalEffortHours: number;
  readonly retainedConceptRefs: readonly string[];
  readonly lostConceptRefs: readonly string[];
  readonly reasonCodes: readonly string[];
  readonly requiresPublishingReview: true;
}

export interface NegativeDistributionRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly priorDecisionKind:
    | 'rejected-variant'
    | 'excluded-destination-pattern'
    | 'unsuccessful-campaign-approach';
  readonly sourceFindingOrLearningRef: string;
  readonly owningEvidenceModule: 'Analyze → Learning' | 'Analyze → Experiments' | 'Channels';
  readonly summary: string;
  readonly reconsiderationCondition: string;
}

export interface ContentValidityPassport {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly storyRef: string;
  readonly sourceRevisionRef: string;
  readonly classification: ContentValidityClassification;
  readonly reviewEvidenceRefs: readonly string[];
  readonly lastReviewedAt: string;
  readonly expiresAt: string | null;
  readonly rightsEvidenceRefs: readonly string[];
  readonly territoryRestrictions: readonly string[];
  readonly successorOrCorrectionRef: string | null;
  readonly applicableDestinationRefs: readonly string[];
  readonly redistributionLimitations: readonly string[];
  readonly priorAnalyzeObservationRef: string | null;
}

export interface DistributionPlaybook {
  readonly id: string;
  readonly name: string;
  readonly category:
    | 'Educational Explainer'
    | 'Documentary'
    | 'Podcast'
    | 'Technical Tutorial'
    | 'Series Episode'
    | 'Evergreen Knowledge'
    | 'News and Corrections';
  readonly requiredPurposes: readonly CommunicationPurpose[];
  readonly suggestedFormatCategories: readonly DistributionFormatCategory[];
  readonly wavePatternCodes: readonly string[];
  readonly mandatoryDeliverableNotes: readonly string[];
  readonly assumedPrepBudgetHours: number;
  readonly description: string;
}

// ---------------------------------------------------------------------------
// 26.13 – 26.16 Validation Findings, Revision Impact & Immutable Intent Handoff
// ---------------------------------------------------------------------------

export interface DistributionValidationFinding {
  readonly id: string;
  readonly planRevisionRef: string;
  readonly bindingRevisionRef: string | null;
  readonly gate:
    | 'source'
    | 'destination'
    | 'capability'
    | 'rights'
    | 'integrity'
    | 'coverage'
    | 'dependency'
    | 'validity'
    | 'resource'
    | 'workspace'
    | 'handoff';
  readonly mandatory: boolean;
  readonly outcome: ValidationOutcome;
  readonly reasonCode: string;
  readonly explanation: string;
  readonly evidenceRefs: readonly string[];
  readonly affectedRefs: readonly string[];
  readonly remediationOwnerRef: string | null;
  readonly evaluatedAt: string;
}

export interface DistributionImpactItem {
  readonly affectedEntityRef: string;
  readonly entityKind:
    | 'variant'
    | 'asset-revision'
    | 'destination-binding'
    | 'coverage-assessment'
    | 'integrity-review'
    | 'wave'
    | 'journey-edge'
    | 'distribution-intent'
    | 'release-package'
    | 'historical-publication';
  readonly label: string;
  readonly ownerModuleRef: string;
  readonly impact:
    | 'affected'
    | 'potentially-affected'
    | 'unaffected'
    | 'unknown'
    | 'revalidation-required';
  readonly reasonCodes: readonly string[];
  readonly evidenceRefs: readonly string[];
}

export interface DistributionImpactReport {
  readonly id: string;
  readonly workspaceId: string;
  readonly triggerKind:
    | 'claim-correction'
    | 'source-story-revision'
    | 'rights-withdrawal'
    | 'capability-loss'
    | 'localization-drift'
    | 'content-expiration';
  readonly previousRevisionRef: string;
  readonly currentRevisionRef: string;
  readonly changeRefs: readonly string[];
  readonly items: readonly DistributionImpactItem[];
  readonly generatedAt: string;
}

export interface DistributionIntentPayload {
  readonly id: string; // Deterministic ID for duplicate-handoff protection!
  readonly workspaceId: string;
  readonly distributionPlanRevisionRef: string;
  readonly destinationBindingRevisionRef: string;
  readonly sourceRevisionRefs: readonly string[];
  readonly contentVariantRevisionRef: string;
  readonly assetRevisionRefs: readonly string[];
  readonly metadataRevisionRef: string | null;
  readonly destinationChannelRef: string;
  readonly platformFormatRef: string;
  readonly locale: string;
  readonly marketRef: string | null;
  readonly objectiveRefs: readonly string[];
  readonly communicationPurpose: CommunicationPurpose;
  readonly waveRef: string | null;
  readonly deliveryModePreference: ChannelDeliveryMode;
  readonly connectionRouteRef: string | null;
  readonly capabilitySnapshotRef: string | null;
  readonly requirementsRevisionRef: string | null;
  readonly dependencyRefs: readonly string[];
  readonly pendingPrerequisiteRefs: readonly string[];
  readonly calendarRequestRef: string | null;
  readonly reviewEvidenceRefs: readonly string[];
  readonly integrityEvidenceRefs: readonly string[];
  readonly rightsEvidenceRefs: readonly string[];
  readonly validationResultRefs: readonly string[];
  readonly readiness: 'planning-ready' | 'conditional-planning-ready';
  readonly grantsPublishingAuthority: false;
  readonly immutableFrozen: true;
  readonly createdAt: string;
  readonly isSimulated: boolean;
}

export interface DistributionIntentEvent {
  readonly id: string;
  readonly intentRef: string;
  readonly kind:
    | 'prepared'
    | 'handed-off'
    | 'acknowledged'
    | 'returned-for-review'
    | 'invalidated'
    | 'superseded';
  readonly evidenceRefs: readonly string[];
  readonly reason: string | null;
  readonly occurredAt: string;
}

// ---------------------------------------------------------------------------
// 8, 9 & 24 Narrative Atlas Graph, Routing Matrix Slots & AI Distribution Advisor
// ---------------------------------------------------------------------------

export type DistributionAtlasNodeKind =
  | 'story-source'
  | 'content-variant'
  | 'destination-binding'
  | 'communication-purpose'
  | 'channel-destination'
  | 'distribution-intent';

export interface DistributionAtlasNode {
  readonly id: string;
  readonly layerIndex: 0 | 1 | 2 | 3 | 4 | 5;
  readonly kind: DistributionAtlasNodeKind;
  readonly label: string;
  readonly subtitle: string;
  readonly statusBadge: string;
  readonly statusTone: 'pass' | 'warn' | 'block' | 'info' | 'muted';
  readonly linkedBindingId: string | null;
  readonly linkedVariantId: string | null;
  readonly linkedDestinationId: string | null;
  readonly hasMissingObligation: boolean;
  readonly hasStaleDependency: boolean;
}

export interface DistributionAtlasEdge {
  readonly id: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly relationship: DistributionRelationship;
  readonly label: string;
  readonly mandatory: boolean;
  readonly status: 'active' | 'conditional' | 'blocked';
}

export interface RoutingMatrixDestinationSlot {
  readonly slotId: string; // e.g., CHN-YT-MAIN::FMT-YT-LONG
  readonly destinationChannelRef: string;
  readonly v28Code: string;
  readonly destinationLabel: string;
  readonly platformRef: string;
  readonly formatProfileRef: string;
  readonly formatLabel: string;
}

export interface BatchAssignmentPreviewItem {
  readonly variantRevisionRef: string;
  readonly destinationChannelRef: string;
  readonly formatProfileRef: string;
  readonly outcome:
    | 'ready-to-stage-draft'
    | 'duplicate-binding-blocked'
    | 'incompatible-format-blocked'
    | 'destination-ineligible-blocked'
    | 'conditional-manual-or-prep';
  readonly explanation: string;
  readonly reasonCodes: readonly string[];
}

export interface DistributionAdvisorRecommendation {
  readonly id: string;
  readonly contextualRole:
    | 'Distribution Architect'
    | 'Narrative Integrity Critic'
    | 'Platform Fit Advisor'
    | 'Journey & CTA Advisor'
    | 'Portfolio Efficiency Advisor'
    | 'Localization Advisor';
  readonly canonicalAgentRef: string;
  readonly canonicalSkillRefs: readonly string[];
  readonly observation: string;
  readonly affectedPlanRef: string;
  readonly affectedBindingRefs: readonly string[];
  readonly supportingEvidenceRefs: readonly string[];
  readonly explicitAssumptions: readonly string[];
  readonly proposedAction: string;
  readonly expectedPlanningBenefit: string;
  readonly resourceImplications: string;
  readonly obligationImpact: string;
  readonly alternatives: readonly string[];
  readonly limitations: string;
  readonly requiredReview: string;
  readonly destinationOwner: string;
  readonly authorityLabel: 'Proposal only — Subordinate to deterministic validation & human review';
}

export interface DistributionV29Dataset {
  plans: V29DistributionPlan[];
  contentFamilyVariants: ContentFamilyVariantRef[];
  bindings: DestinationBinding[];
  obligations: DistributionObligation[];
  waves: DistributionWave[];
  dependencies: DistributionDependency[];
  journeyEdges: JourneyEdge[];
  integrityAssessments: MessageIntegrityAssessment[];
  workItems: PreparationWorkItem[];
  scenarios: DistributionScenario[];
  validityPassports: ContentValidityPassport[];
  readonly playbooks: readonly DistributionPlaybook[];
  readonly negativeHistory: readonly NegativeDistributionRecord[];
  readonly advisorRecommendations: readonly DistributionAdvisorRecommendation[];
  readonly matrixSlots: readonly RoutingMatrixDestinationSlot[];
  preparationProposals: PreparationRequestProposal[];
  intentPayloads: DistributionIntentPayload[];
  intentEvents: DistributionIntentEvent[];
  impactReports: DistributionImpactReport[];
}

export type V29Decision<T extends string = string> = ChannelsDecisionAssessment<T>;
