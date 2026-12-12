// Pure TypeScript Analytical Engines for VAS Analyze — Audience V17 (Section 24).
// Keeps all calculations deterministic and outside Svelte components.
// Enforces partition integrity, sample-denominator honesty, anti-migration guardrails,
// zero-reference affinity protection, privacy suppression, and non-destructive handoffs.

import type { ActionProposal, ID } from './domain.ts';
import {
  AUDIENCE_DESTINATION_TO_ACTION_MODULE,
  type AffinityResult,
  type AudienceAffinityInput,
  type AudienceAlignmentAssessment,
  type AudienceBlindSpot,
  type AudienceCalculationResult,
  type AudienceContradiction,
  type AudienceCountObservation,
  type AudienceDriftEvent,
  type AudienceFeedbackKind,
  type AudienceFeedbackRef,
  type AudienceFinding,
  type AudienceHandoffProposal,
  type AudienceNeedSignal,
  type AudienceObservationUnit,
  type AudiencePopulationScope,
  type AudienceRelationshipObservation,
  type AudienceSegment,
  type AudienceSnapshot,
  type FeedbackClassification,
  type StrategyAudienceAssumption,
} from './audience-v17-domain.ts';

// ============================================================================
// 1. POPULATION, SCOPE, UNIT & PARTITION INTEGRITY VALIDATION (Sections 9 & 10)
// ============================================================================

export function validatePopulationScope(
  scope: AudiencePopulationScope,
  expectedWorkspaceId: ID,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (scope.workspaceId !== expectedWorkspaceId) {
    errors.push(
      `Cross-workspace mismatch: PopulationScope "${scope.id}" (${scope.workspaceId}) outside "${expectedWorkspaceId}".`,
    );
  }
  if (!scope.populationDefinition.trim()) {
    errors.push(`PopulationScope "${scope.id}" lacks an explicit populationDefinition.`);
  }
  if (Date.parse(scope.periodEnd) <= Date.parse(scope.periodStart)) {
    errors.push(
      `PopulationScope "${scope.id}" has invalid reporting period [${scope.periodStart}..${scope.periodEnd}].`,
    );
  }
  return { valid: errors.length === 0, errors };
}

export function validateObservationUnit(
  unitA: AudienceObservationUnit,
  unitB: AudienceObservationUnit,
): { compatible: boolean; reason?: string } {
  if (unitA !== unitB) {
    return {
      compatible: false,
      reason: `Incompatible observation units: "${unitA}" cannot be combined or divided directly with "${unitB}".`,
    };
  }
  return { compatible: true };
}

export function validateReportingWindow(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
  toleranceDays = 2,
): { comparable: boolean; daysA: number; daysB: number; reason?: string } {
  const msA = Date.parse(endA) - Date.parse(startA);
  const msB = Date.parse(endB) - Date.parse(startB);
  if (!Number.isFinite(msA) || !Number.isFinite(msB) || msA <= 0 || msB <= 0) {
    return {
      comparable: false,
      daysA: 0,
      daysB: 0,
      reason: 'Invalid reporting window timestamps.',
    };
  }
  const daysA = Math.round(msA / 86_400_000);
  const daysB = Math.round(msB / 86_400_000);
  if (Math.abs(daysA - daysB) > toleranceDays) {
    return {
      comparable: false,
      daysA,
      daysB,
      reason: `Unequal reporting window lengths (${daysA}d vs ${daysB}d exceed ±${toleranceDays}d tolerance).`,
    };
  }
  return { comparable: true, daysA, daysB };
}

export function validateAudienceMetricCompatibility(input: {
  observations: readonly AudienceCountObservation[];
  scopes: readonly AudiencePopulationScope[];
  attemptGlobalUniqueViewerSum?: boolean;
}): {
  compatible: boolean;
  crossPlatformOverlapDisclosure?: string;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (input.observations.length <= 1) return { compatible: true, reasons: [] };

  const units = new Set(input.observations.map((o) => o.observationUnit));
  if (units.size > 1) {
    reasons.push(`Cannot aggregate heterogeneous observation units: [${[...units].join(', ')}].`);
  }

  const platforms = new Set(
    input.observations
      .map((o) => input.scopes.find((s) => s.id === o.populationScopeRef)?.platform)
      .filter(Boolean),
  );

  // Critical Rule (Section 9.3): Never sum platform-level unique-viewer counts as globally unique viewers!
  const firstUnit = input.observations[0].observationUnit;
  if (
    platforms.size > 1 &&
    (firstUnit === 'unique-viewer' || firstUnit === 'estimated-unique-viewer')
  ) {
    if (input.attemptGlobalUniqueViewerSum !== false) {
      reasons.push(
        `Cross-platform integrity violation: platform-level "${firstUnit}" counts across [${[...platforms].join(', ')}] cannot be summed into globally unique viewers without cross-platform identity resolution (prohibited).`,
      );
    }
  }

  return {
    compatible: reasons.length === 0,
    crossPlatformOverlapDisclosure:
      platforms.size > 1
        ? `Observations span multiple platforms (${[...platforms].join(', ')}); individuals active on more than one platform may be counted multiple times.`
        : undefined,
    reasons,
  };
}

// Section 10.3: Partition Integrity Guard — Donut / 100% Stacked Bar allowed ONLY when verified mutually exclusive & exhaustive!
export function validatePartitionIntegrity(input: {
  segments: readonly AudienceSegment[];
  observations: readonly AudienceCountObservation[];
  expectedPartitionGroupId: ID;
}): {
  exclusiveVisualAllowed: boolean;
  totalDenominator: number | null;
  sumNumerators: number;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (input.segments.length < 2) {
    return {
      exclusiveVisualAllowed: false,
      totalDenominator: null,
      sumNumerators: 0,
      reasons: ['At least two segments are required to form a population partition.'],
    };
  }

  for (const seg of input.segments) {
    if (
      seg.overlapState !== 'exclusive-within-partition' ||
      seg.partitionGroupId !== input.expectedPartitionGroupId
    ) {
      reasons.push(
        `Segment "${seg.label}" has overlapState "${seg.overlapState}" (partition "${seg.partitionGroupId ?? 'none'}"); overlapping or unknown segments cannot be rendered in a 100% donut/stacked chart.`,
      );
    }
  }

  const matchedObs = input.segments.map((seg) =>
    input.observations.find((o) => o.segmentRef?.segmentId === seg.id),
  );

  if (matchedObs.some((o) => !o)) {
    reasons.push('One or more partition segments lack a measured count observation.');
    return { exclusiveVisualAllowed: false, totalDenominator: null, sumNumerators: 0, reasons };
  }

  const validObs = matchedObs as AudienceCountObservation[];
  if (validObs.some((o) => o.suppressionState === 'suppressed')) {
    reasons.push(
      'Privacy-suppressed segment present; exclusive 100% chart disabled to prevent complementary subtraction disclosure.',
    );
  }
  if (validObs.some((o) => o.numerator === null || o.denominator === null || o.denominator <= 0)) {
    reasons.push('Missing numerator or population denominator on partition observation.');
    return { exclusiveVisualAllowed: false, totalDenominator: null, sumNumerators: 0, reasons };
  }

  const denoms = new Set(validObs.map((o) => o.denominator));
  const snaps = new Set(
    validObs.map((o) => `${o.snapshotRef.entityId}@${o.snapshotRef.revisionId}`),
  );
  const scopes = new Set(validObs.map((o) => o.populationScopeRef));
  if (denoms.size > 1 || snaps.size > 1 || scopes.size > 1) {
    reasons.push(
      'Partition segments do not share an identical denominator, snapshot, and population scope.',
    );
  }

  const totalDenominator = validObs[0].denominator!;
  const sumNumerators = validObs.reduce((acc, o) => acc + (o.numerator ?? 0), 0);
  if (Math.abs(sumNumerators - totalDenominator) > 1) {
    reasons.push(
      `Partition numerators sum to ${sumNumerators.toLocaleString()}, which is not collectively exhaustive for declared population ${totalDenominator.toLocaleString()}.`,
    );
  }

  return {
    exclusiveVisualAllowed: reasons.length === 0,
    totalDenominator,
    sumNumerators,
    reasons,
  };
}

// ============================================================================
// 2. COHORT INTELLIGENCE & COMPOSITION DYNAMICS (Sections 10 & 11)
// ============================================================================

export function resolveSegmentDefinition(
  segments: readonly AudienceSegment[],
  segmentId: ID,
  version?: string,
): AudienceSegment | undefined {
  return segments.find(
    (s) => s.id === segmentId && (version === undefined || s.definitionVersion === version),
  );
}

export function compareSegmentDefinitions(
  older: AudienceSegment,
  newer: AudienceSegment,
): { compatibleForTrend: boolean; versionChanged: boolean; reason?: string } {
  if (older.id !== newer.id) {
    return {
      compatibleForTrend: false,
      versionChanged: true,
      reason: 'Different segment identities.',
    };
  }
  if (older.workspaceId !== newer.workspaceId) {
    return {
      compatibleForTrend: false,
      versionChanged: true,
      reason: 'Cross-workspace segment mismatch.',
    };
  }
  if (older.definitionVersion !== newer.definitionVersion) {
    return {
      compatibleForTrend: false,
      versionChanged: true,
      reason: `Segment "${newer.label}" definition changed (${older.definitionVersion} → ${newer.definitionVersion}); historical trend comparison blocked until explicitly remapped.`,
    };
  }
  return { compatibleForTrend: true, versionChanged: false };
}

export function applySuppressionPolicy(
  obs: AudienceCountObservation,
  minimumSampleThreshold = 100,
): {
  suppressed: boolean;
  displayCount: number | null;
  reason?: string;
} {
  const isPersonUnit = obs.observationUnit !== 'feedback-item' && obs.observationUnit !== 'view';
  if (
    obs.suppressionState === 'suppressed' ||
    (isPersonUnit &&
      obs.numerator !== null &&
      obs.numerator > 0 &&
      obs.numerator < minimumSampleThreshold) ||
    (obs.sampleSize !== null && obs.sampleSize > 0 && obs.sampleSize < minimumSampleThreshold)
  ) {
    return {
      suppressed: true,
      displayCount: null,
      reason:
        obs.suppressionReason ??
        `Suppressed by privacy policy (cohort sample below minimum threshold n < ${minimumSampleThreshold}).`,
    };
  }
  return { suppressed: false, displayCount: obs.numerator };
}

export function calculatePopulationShare(
  obs: AudienceCountObservation,
  minimumSampleThreshold = 100,
): AudienceCalculationResult<{ sharePercent: number; numerator: number; denominator: number }> {
  const sup = applySuppressionPolicy(obs, minimumSampleThreshold);
  if (sup.suppressed) {
    return { status: 'suppressed', reasons: [sup.reason ?? 'Suppressed by privacy policy.'] };
  }
  if (
    obs.availability !== 'available' ||
    obs.numerator === null ||
    obs.denominator === null ||
    !Number.isFinite(obs.numerator) ||
    !Number.isFinite(obs.denominator) ||
    obs.denominator <= 0 ||
    obs.numerator < 0 ||
    obs.numerator > obs.denominator
  ) {
    return {
      status: 'insufficient-data',
      reasons: [
        'Valid non-negative numerator and positive population denominator are required to compute population share.',
      ],
    };
  }

  return {
    status: 'ok',
    value: {
      sharePercent: Number(((obs.numerator / obs.denominator) * 100).toFixed(1)),
      numerator: obs.numerator,
      denominator: obs.denominator,
    },
    methodRef: 'analyze.audience.population-share@v17',
    evidenceRefs: [obs.id, ...obs.evidenceRefs],
    limitations: ['Share of declared population scope only; never generalized across platforms.'],
  };
}

export function calculateShareChange(input: {
  previousObs: AudienceCountObservation;
  currentObs: AudienceCountObservation;
  previousSegment: AudienceSegment;
  currentSegment: AudienceSegment;
}): AudienceCalculationResult<{
  previousSharePct: number;
  currentSharePct: number;
  percentagePointDelta: number;
}> {
  const defCheck = compareSegmentDefinitions(input.previousSegment, input.currentSegment);
  if (!defCheck.compatibleForTrend) {
    return { status: 'incompatible', reasons: [defCheck.reason ?? 'Segment definition changed.'] };
  }
  const prev = calculatePopulationShare(input.previousObs);
  const curr = calculatePopulationShare(input.currentObs);
  if (prev.status === 'suppressed' || curr.status === 'suppressed') {
    return {
      status: 'suppressed',
      reasons: ['Privacy suppression blocks share-change disclosure.'],
    };
  }
  if ('reasons' in prev) {
    return prev;
  }
  if ('reasons' in curr) {
    return curr;
  }

  return {
    status: 'ok',
    value: {
      previousSharePct: prev.value.sharePercent,
      currentSharePct: curr.value.sharePercent,
      percentagePointDelta: Number((curr.value.sharePercent - prev.value.sharePercent).toFixed(1)),
    },
    methodRef: 'analyze.audience.share-change-pp@v17',
    evidenceRefs: [input.previousObs.id, input.currentObs.id],
    limitations: [
      'Aggregate population-share shift in percentage points — does NOT prove individual viewers migrated between cohorts.',
    ],
  };
}

export function calculateRelativeGrowth(input: {
  previousCount: number | null;
  currentCount: number | null;
  previousSegment: AudienceSegment;
  currentSegment: AudienceSegment;
}): AudienceCalculationResult<{ absoluteDelta: number; relativeGrowthPct: number }> {
  const defCheck = compareSegmentDefinitions(input.previousSegment, input.currentSegment);
  if (!defCheck.compatibleForTrend) {
    return { status: 'incompatible', reasons: [defCheck.reason ?? 'Segment definition changed.'] };
  }
  if (
    input.previousCount === null ||
    input.currentCount === null ||
    !Number.isFinite(input.previousCount) ||
    !Number.isFinite(input.currentCount)
  ) {
    return { status: 'insufficient-data', reasons: ['Missing previous or current count.'] };
  }
  if (input.previousCount <= 0) {
    return {
      status: 'not-computable',
      reasons: ['Relative percentage growth is undefined when previous count is zero.'],
    };
  }
  const absoluteDelta = input.currentCount - input.previousCount;
  const relativeGrowthPct = Number(((absoluteDelta / input.previousCount) * 100).toFixed(1));
  return {
    status: 'ok',
    value: { absoluteDelta, relativeGrowthPct },
    methodRef: 'analyze.audience.relative-count-growth@v17',
    evidenceRefs: [input.previousSegment.id],
    limitations: ['Relative count growth (%) is distinct from population-share change (pp).'],
  };
}

// ============================================================================
// 3. VOICE OF AUDIENCE, MULTILINGUAL REVIEW & NEEDS INTELLIGENCE (Sections 13–15)
// ============================================================================

export function validateFeedbackReference(
  fb: AudienceFeedbackRef,
  expectedWorkspaceId: ID,
): { valid: boolean; visibleInUi: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (fb.workspaceId !== expectedWorkspaceId) {
    errors.push(`Cross-workspace feedback reference "${fb.id}" rejected.`);
  }
  if (fb.origin !== 'synthetic-fixture') {
    errors.push(
      `Feedback "${fb.id}" must declare synthetic-fixture origin in frontend simulation.`,
    );
  }
  if (!fb.redactedExcerpt.trim()) {
    errors.push(`Feedback "${fb.id}" has an empty redacted excerpt.`);
  }
  return {
    valid: errors.length === 0,
    visibleInUi: errors.length === 0 && fb.privacyState === 'redacted',
    errors,
  };
}

export function resolveReviewedClassification(
  classifications: readonly FeedbackClassification[],
  feedbackId: ID,
): FeedbackClassification | undefined {
  const matches = classifications.filter((c) => c.feedbackRef === feedbackId);
  return matches.find((c) => c.method === 'human-review') ?? matches[0];
}

export function deduplicateFeedbackReferences(items: readonly AudienceFeedbackRef[]): {
  deduplicated: readonly AudienceFeedbackRef[];
  duplicateClusterIds: readonly ID[];
  removedDuplicateCount: number;
} {
  const seenGroups = new Set<ID>();
  const deduplicated: AudienceFeedbackRef[] = [];
  const duplicateClusterIds: ID[] = [];
  let removedDuplicateCount = 0;

  for (const item of items) {
    if (item.privacyState === 'suppressed') continue;
    if (item.duplicateGroupId) {
      if (seenGroups.has(item.duplicateGroupId)) {
        removedDuplicateCount++;
        if (!duplicateClusterIds.includes(item.duplicateGroupId)) {
          duplicateClusterIds.push(item.duplicateGroupId);
        }
        continue;
      }
      seenGroups.add(item.duplicateGroupId);
    }
    deduplicated.push(item);
  }

  return { deduplicated, duplicateClusterIds, removedDuplicateCount };
}

export function groupFeedbackByTheme(
  items: readonly AudienceFeedbackRef[],
  classifications: readonly FeedbackClassification[],
): Readonly<Record<AudienceFeedbackKind, readonly AudienceFeedbackRef[]>> {
  const buckets: Record<AudienceFeedbackKind, AudienceFeedbackRef[]> = {
    question: [],
    'clarification-request': [],
    'practical-need': [],
    correction: [],
    'continuation-request': [],
    preference: [],
    disagreement: [],
    'expectation-mismatch': [],
    appreciation: [],
    accessibility: [],
  };

  const { deduplicated } = deduplicateFeedbackReferences(items);
  for (const fb of deduplicated) {
    const cls = resolveReviewedClassification(classifications, fb.id);
    if (!cls) continue;
    // Multi-label support: a single feedback item can belong to multiple classifications!
    for (const kind of cls.classifications) {
      buckets[kind].push(fb);
    }
  }

  return buckets;
}

export function calculateThemePrevalence(input: {
  matchingFeedbackCount: number | null;
  eligibleSampledComments: number | null;
}): AudienceCalculationResult<{
  prevalenceAmongSampledCommentsPct: number;
  validInterpretation: string;
  prohibitedInterpretation: string;
}> {
  if (
    input.matchingFeedbackCount === null ||
    input.eligibleSampledComments === null ||
    !Number.isFinite(input.matchingFeedbackCount) ||
    !Number.isFinite(input.eligibleSampledComments) ||
    input.eligibleSampledComments <= 0 ||
    input.matchingFeedbackCount < 0 ||
    input.matchingFeedbackCount > input.eligibleSampledComments
  ) {
    return {
      status: 'insufficient-data',
      reasons: [
        'Theme prevalence requires non-negative theme count and positive eligible sampled comment denominator.',
      ],
    };
  }

  const pct = Number(
    ((input.matchingFeedbackCount / input.eligibleSampledComments) * 100).toFixed(1),
  );
  return {
    status: 'ok',
    value: {
      prevalenceAmongSampledCommentsPct: pct,
      validInterpretation: `${pct}% of eligible sampled comments (${input.matchingFeedbackCount}/${input.eligibleSampledComments}) contained this theme.`,
      prohibitedInterpretation: `Invalid to claim ${pct}% of all viewers hold this preference (silent majority unobserved).`,
    },
    methodRef: 'analyze.audience.theme-sample-prevalence@v17',
    evidenceRefs: [],
    limitations: [
      'Multi-label themes may sum to >100% across categories; never render as a 100% donut chart.',
    ],
  };
}

export function buildNeedsEvidenceSummary(need: AudienceNeedSignal): {
  prevalenceResult: ReturnType<typeof calculateThemePrevalence>;
  dimensions: readonly { label: string; value: string }[];
} {
  const prevalenceResult = calculateThemePrevalence({
    matchingFeedbackCount: need.matchingFeedbackCount,
    eligibleSampledComments: need.eligibleSampleDenominator,
  });

  return {
    prevalenceResult,
    dimensions: [
      {
        label: 'Sample Frequency',
        value:
          prevalenceResult.status === 'ok'
            ? `${need.matchingFeedbackCount} / ${need.eligibleSampleDenominator} (${prevalenceResult.value.prevalenceAmongSampledCommentsPct}% of sampled comments)`
            : 'Unavailable',
      },
      {
        label: 'Cross-Publication Recurrence',
        value: `${need.publicationsRepresentedCount} publication(s)`,
      },
      { label: 'Temporal Persistence', value: need.temporalPersistence },
      { label: 'Source Diversity', value: need.sourceDiversity },
      { label: 'Explicitness', value: need.explicitness },
      {
        label: 'Contradictory Evidence',
        value: `${need.contradictingEvidenceIds.length} counter-item(s)`,
      },
      { label: 'Cohort Linkage', value: need.segmentLinkageState },
    ],
  };
}

// ============================================================================
// 4. AUDIENCE AFFINITY INTELLIGENCE (Section 16)
// ============================================================================

export function validateAffinityInputs(input: AudienceAffinityInput): {
  valid: boolean;
  statusIfInvalid?:
    'insufficient-data' | 'incompatible' | 'undefined-reference-rate' | 'suppressed';
  reasons: readonly string[];
} {
  if (input.suppressionState === 'suppressed') {
    return {
      valid: false,
      statusIfInvalid: 'suppressed',
      reasons: ['Cell suppressed by sample-privacy threshold.'],
    };
  }
  if (!input.periodCompatible) {
    return {
      valid: false,
      statusIfInvalid: 'incompatible',
      reasons: ['Segment and reference reporting periods or platforms are incompatible.'],
    };
  }
  if (
    input.segmentInterestedUnits === null ||
    input.segmentEligibleUnits === null ||
    input.referenceInterestedUnits === null ||
    input.referenceEligibleUnits === null ||
    input.segmentEligibleUnits < input.minimumEligibleSample ||
    input.referenceEligibleUnits < input.minimumEligibleSample
  ) {
    return {
      valid: false,
      statusIfInvalid: 'insufficient-data',
      reasons: [
        `Missing denominator or eligible sample below threshold (${input.minimumEligibleSample}).`,
      ],
    };
  }
  if (input.referenceInterestedUnits <= 0) {
    return {
      valid: false,
      statusIfInvalid: 'undefined-reference-rate',
      reasons: [
        'Reference interest rate is zero; relative affinity division is undefined (never Infinity).',
      ],
    };
  }
  if (
    input.segmentInterestedUnits < 0 ||
    input.segmentInterestedUnits > input.segmentEligibleUnits ||
    input.referenceInterestedUnits > input.referenceEligibleUnits
  ) {
    return {
      valid: false,
      statusIfInvalid: 'incompatible',
      reasons: ['Interested unit count exceeds eligible denominator.'],
    };
  }
  return { valid: true, reasons: [] };
}

export function calculateAffinityIndex(input: AudienceAffinityInput): AffinityResult {
  const check = validateAffinityInputs(input);
  if (!check.valid) {
    return {
      status: check.statusIfInvalid ?? 'insufficient-data',
      reasons: check.reasons,
    };
  }

  const segRate = input.segmentInterestedUnits! / input.segmentEligibleUnits!;
  const refRate = input.referenceInterestedUnits! / input.referenceEligibleUnits!;
  const index = Number((segRate / refRate).toFixed(2));

  // Section 16.4: Never disguise engagement-per-impression as interest prevalence!
  const metricKindLabel =
    input.signalKind === 'engagement-per-impression'
      ? 'Relative Engagement Ratio'
      : 'Relative Interest Affinity';

  return {
    status: input.signalKind === 'engagement-per-impression' ? 'limited' : 'comparable',
    index,
    segmentRate: Number((segRate * 100).toFixed(1)),
    referenceRate: Number((refRate * 100).toFixed(1)),
    metricKindLabel,
    limitations: [
      ...input.limitations,
      `${metricKindLabel} (${index}×) describes historical relative prevalence — never a probability of future video success.`,
    ],
  };
}

export function buildAffinityMatrix(input: {
  topics: readonly { id: string; label: string }[];
  formats: readonly { id: string; label: string }[];
  measurements: readonly AudienceAffinityInput[];
  segmentId: ID;
}): readonly {
  topicId: string;
  topicLabel: string;
  cells: readonly {
    formatId: string;
    formatLabel: string;
    input?: AudienceAffinityInput;
    result: AffinityResult;
  }[];
}[] {
  return input.topics.map((topic) => ({
    topicId: topic.id,
    topicLabel: topic.label,
    cells: input.formats.map((fmt) => {
      const m = input.measurements.find(
        (x) =>
          x.segmentRef.segmentId === input.segmentId &&
          x.topicRef === topic.id &&
          x.formatRef === fmt.id,
      );
      if (!m) {
        return {
          formatId: fmt.id,
          formatLabel: fmt.label,
          result: {
            status: 'insufficient-data',
            reasons: [
              'No observations recorded for this Topic × Format combination (never fabricated).',
            ],
          },
        };
      }
      return {
        formatId: fmt.id,
        formatLabel: fmt.label,
        input: m,
        result: calculateAffinityIndex(m),
      };
    }),
  }));
}

export function compareAffinityResults(
  resA: AffinityResult,
  resB: AffinityResult,
): {
  pattern: 'shared-affinity' | 'distinct-preference' | 'opposing-pattern' | 'insufficient-evidence';
  summary: string;
} {
  if (
    (resA.status !== 'comparable' && resA.status !== 'limited') ||
    (resB.status !== 'comparable' && resB.status !== 'limited')
  ) {
    return {
      pattern: 'insufficient-evidence',
      summary:
        'Cannot compare affinity divergence when either segment cell is unavailable, incompatible, or suppressed.',
    };
  }
  if (resA.metricKindLabel !== resB.metricKindLabel) {
    return {
      pattern: 'insufficient-evidence',
      summary: 'Cannot compare Interest Prevalence against Engagement Ratio.',
    };
  }
  if (resA.index >= 1.2 && resB.index >= 1.2) {
    return {
      pattern: 'shared-affinity',
      summary: `Both segments show positive affinity (${resA.index}× and ${resB.index}×).`,
    };
  }
  if ((resA.index >= 1.2 && resB.index <= 0.85) || (resB.index >= 1.2 && resA.index <= 0.85)) {
    return {
      pattern: 'opposing-pattern',
      summary: `Divergent relative affinity (${resA.index}× vs ${resB.index}×).`,
    };
  }
  return {
    pattern: 'distinct-preference',
    summary: `Segment indices: ${resA.index}× vs ${resB.index}× (descriptive difference only).`,
  };
}

// ============================================================================
// 5. RELATIONSHIP, DRIFT, ALIGNMENT & CONTRADICTIONS (Sections 12, 17, 18, 19)
// ============================================================================

export function validateRelationshipObservation(obs: AudienceRelationshipObservation): {
  valid: boolean;
  claimsPsychologicalLoyaltyError: boolean;
} {
  const text = (obs.interpretation ?? '').toLowerCase();
  const claimsPsychologicalLoyaltyError =
    text.includes('proves viewer loyalty') || text.includes('guaranteed loyal');
  return {
    valid: obs.metricObservationRefs.length > 0 && !claimsPsychologicalLoyaltyError,
    claimsPsychologicalLoyaltyError,
  };
}

export function compareAudienceSnapshots(input: {
  baselineSnapshot: AudienceSnapshot;
  comparisonSnapshot: AudienceSnapshot;
  baselineObservations: readonly AudienceCountObservation[];
  comparisonObservations: readonly AudienceCountObservation[];
  segments: readonly AudienceSegment[];
}): {
  windowCheck: ReturnType<typeof validateReportingWindow>;
  rows: readonly {
    segmentId: ID;
    label: string;
    shareDelta: ReturnType<typeof calculateShareChange>;
    countGrowth: ReturnType<typeof calculateRelativeGrowth>;
  }[];
  antiMigrationDisclaimer: string;
} {
  const windowCheck = validateReportingWindow(
    input.baselineSnapshot.periodStart,
    input.baselineSnapshot.periodEnd,
    input.comparisonSnapshot.periodStart,
    input.comparisonSnapshot.periodEnd,
  );

  const rows = input.comparisonSnapshot.segmentRefs.map((sRef) => {
    const currSeg =
      resolveSegmentDefinition(input.segments, sRef.segmentId, sRef.definitionVersion) ??
      input.segments.find((s) => s.id === sRef.segmentId)!;
    const baseRef = input.baselineSnapshot.segmentRefs.find((b) => b.segmentId === sRef.segmentId);
    const prevSeg = baseRef
      ? (resolveSegmentDefinition(input.segments, baseRef.segmentId, baseRef.definitionVersion) ??
        currSeg)
      : currSeg;

    const prevObs = input.baselineObservations.find(
      (o) => o.segmentRef?.segmentId === sRef.segmentId,
    );
    const currObs = input.comparisonObservations.find(
      (o) => o.segmentRef?.segmentId === sRef.segmentId,
    );

    const shareDelta: ReturnType<typeof calculateShareChange> = !windowCheck.comparable
      ? { status: 'incompatible', reasons: [windowCheck.reason ?? 'Incompatible windows.'] }
      : prevObs && currObs
        ? calculateShareChange({
            previousObs: prevObs,
            currentObs: currObs,
            previousSegment: prevSeg,
            currentSegment: currSeg,
          })
        : { status: 'insufficient-data', reasons: ['Missing historical cohort observation.'] };

    const countGrowth: ReturnType<typeof calculateRelativeGrowth> = !windowCheck.comparable
      ? { status: 'incompatible', reasons: [windowCheck.reason ?? 'Incompatible windows.'] }
      : calculateRelativeGrowth({
          previousCount: prevObs?.numerator ?? null,
          currentCount: currObs?.numerator ?? null,
          previousSegment: prevSeg,
          currentSegment: currSeg,
        });

    return {
      segmentId: sRef.segmentId,
      label: currSeg.label,
      shareDelta,
      countGrowth,
    };
  });

  return {
    windowCheck,
    rows,
    antiMigrationDisclaimer:
      'Aggregate cohort share changes reflect population composition dynamics only — never proof that specific individual New viewers transitioned into Regular viewers.',
  };
}

export function detectDefinitionChanges(
  events: readonly AudienceDriftEvent[],
): readonly AudienceDriftEvent[] {
  return events.filter(
    (e) => e.category === 'definition-change' || e.isMethodologicalOrDefinitionShift,
  );
}

export function validateStrategyReference(
  assumption: StrategyAudienceAssumption,
  expectedWorkspaceId: ID,
): { valid: boolean; staleAgainstStrategy: boolean } {
  return {
    valid: assumption.workspaceId === expectedWorkspaceId,
    staleAgainstStrategy:
      assumption.strategyRevisionRef.revisionId !== assumption.currentCanonicalStrategyRevisionId,
  };
}

export function evaluateTargetAlignment(
  assessments: readonly AudienceAlignmentAssessment[],
): readonly (AudienceAlignmentAssessment & {
  effectiveStatus: AudienceAlignmentAssessment['status'];
})[] {
  return assessments.map((a) => {
    const isStale =
      a.strategyRevisionRef.revisionId !== a.currentCanonicalStrategyRevisionId ||
      a.reviewStatus === 'stale';
    return {
      ...a,
      effectiveStatus: isStale ? 'stale' : a.status,
    };
  });
}

export function resolveContradictorySignals(contradiction: AudienceContradiction): {
  preservesBothSides: boolean;
  hasCoOccurringSameViewerItems: boolean;
  segmentLinkageKnown: boolean;
} {
  return {
    preservesBothSides:
      contradiction.sideAExcerpts.length > 0 && contradiction.sideBExcerpts.length > 0,
    hasCoOccurringSameViewerItems: contradiction.coOccurringFeedbackRefs.length > 0,
    segmentLinkageKnown: contradiction.segmentLinkageState === 'supported',
  };
}

// ============================================================================
// 6. BLIND SPOT DETECTOR, SILENT AUDIENCE & HANDOFF GOVERNANCE (Sections 20 & 28)
// ============================================================================

export function evaluateSampleCoverage(input: {
  sampledFeedbackCount: number | null;
  distinctCommentersCount: number | null;
  totalViewerPopulation: number | null;
  sameScopeAndWindow: boolean;
}): {
  commenterParticipationPct: number | null;
  silentAudiencePct: number | null;
  summary: string;
} {
  if (
    !input.sameScopeAndWindow ||
    input.distinctCommentersCount === null ||
    input.totalViewerPopulation === null ||
    input.totalViewerPopulation <= 0 ||
    input.distinctCommentersCount > input.totalViewerPopulation
  ) {
    return {
      commenterParticipationPct: null,
      silentAudiencePct: null,
      summary:
        'Commenter-to-viewer participation ratio is not computable (distinct commenter count or compatible viewer denominator unavailable). Silent audience preferences remain unknown and are never fabricated.',
    };
  }

  const partPct = Number(
    ((input.distinctCommentersCount / input.totalViewerPopulation) * 100).toFixed(2),
  );
  const silentPct = Number((100 - partPct).toFixed(2));
  return {
    commenterParticipationPct: partPct,
    silentAudiencePct: silentPct,
    summary: `Distinct commenters (${input.distinctCommentersCount.toLocaleString()}) represent ${partPct}% of ${input.totalViewerPopulation.toLocaleString()} monthly viewers; ${silentPct}% silent viewers did not comment and their unexpressed preferences are never inferred.`,
  };
}

export function detectAudienceBlindSpots(
  blindSpots: readonly AudienceBlindSpot[],
  workspaceId: ID,
): readonly AudienceBlindSpot[] {
  return blindSpots.filter((b) => b.workspaceId === workspaceId);
}

export function propagateAudienceDefinitionDrift(input: {
  changedSegmentId: ID;
  findings: readonly AudienceFinding[];
}): readonly AudienceFinding[] {
  return input.findings.map((f) =>
    f.segmentRefs.some((sr) => sr.segmentId === input.changedSegmentId)
      ? {
          ...f,
          reviewStatus: 'stale' as const,
          limitations: [
            `Marked stale: referenced segment "${input.changedSegmentId}" changed definition version.`,
            ...f.limitations,
          ],
        }
      : f,
  );
}

export function prepareAudienceHandoffProposal(input: {
  id: ID;
  actionProposalId: ID;
  finding: AudienceFinding;
  targetModule: AudienceHandoffProposal['targetModule'];
  customSummary?: string;
}): AudienceCalculationResult<{
  audienceProposal: AudienceHandoffProposal;
  sharedActionProposal: ActionProposal;
}> {
  if (input.finding.reviewStatus === 'stale' || input.finding.reviewStatus === 'rejected') {
    return {
      status: 'incompatible',
      reasons: [
        `Cannot prepare handoff from a "${input.finding.reviewStatus}" AudienceFinding; re-evaluate finding against current definitions first.`,
      ],
    };
  }

  const dest = AUDIENCE_DESTINATION_TO_ACTION_MODULE[input.targetModule];
  const summary =
    input.customSummary?.trim() ||
    (input.targetModule === 'learning'
      ? `Scoped Learning Draft (Observed Preference Only) — ${input.finding.title}`
      : `${input.finding.recommendedInvestigation}`);

  const audienceProposal: AudienceHandoffProposal = {
    id: input.id,
    workspaceId: input.finding.workspaceId,
    findingRef: { entityId: input.finding.id, revisionId: input.finding.revisionId },
    targetModule: input.targetModule,
    linkedActionProposalId: input.actionProposalId,
    summary,
    rationale: input.finding.observation,
    evidenceRefs: [input.finding.evidencePassportId, ...input.finding.evidenceRefs],
    limitations: [...input.finding.populationLimitations, ...input.finding.limitations],
    requiresApproval: true,
    status: 'draft',
  };

  const sharedActionProposal: ActionProposal = {
    id: input.actionProposalId,
    revisionId: 'ap-aud-v17-1',
    workspaceId: input.finding.workspaceId,
    title: `Audience V17 → ${input.targetModule}: ${input.finding.title}`,
    destinationModule: dest.module,
    destinationHref: dest.href,
    evidenceIds: [input.finding.evidencePassportId, ...input.finding.evidenceRefs],
    findingRefs: [{ entityId: input.finding.id, revisionId: input.finding.revisionId }],
    learningRecordRefs: [],
    summary,
    rationale: input.finding.interpretation ?? input.finding.observation,
    expectedBenefit: 'Align creative/strategic planning with verified aggregate audience evidence.',
    uncertainties: [
      ...input.finding.alternativeExplanations,
      ...input.finding.populationLimitations,
    ],
    qualityGuardrails: [
      'Approval prepares a local read-only handoff preview only — never modifies Strategy, Channels, Script, Studio, or Series automatically.',
      'Comment sample findings never generalize to 100% of silent viewers.',
    ],
    guardrailBlocked: false,
    requiresApproval: true,
    status: 'draft',
  };

  return {
    status: 'ok',
    value: { audienceProposal, sharedActionProposal },
    methodRef: 'analyze.audience.prepare-handoff@v17',
    evidenceRefs: [input.finding.id, input.finding.evidencePassportId],
    limitations: ['Requires explicit human approval before local preview activation.'],
  };
}

export function validateAudienceHandoff(input: {
  proposal: AudienceHandoffProposal;
  activeWorkspaceId: ID;
}): {
  valid: boolean;
  authorizedForPreviewOnly: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (input.proposal.workspaceId !== input.activeWorkspaceId) {
    errors.push(
      `Cross-workspace mismatch: AudienceHandoffProposal "${input.proposal.id}" (${input.proposal.workspaceId}) rejected in "${input.activeWorkspaceId}".`,
    );
  }
  if (input.proposal.status === 'stale' || input.proposal.status === 'rejected') {
    errors.push(`Proposal status "${input.proposal.status}" cannot be handed off.`);
  }
  if (input.proposal.evidenceRefs.length === 0) {
    errors.push('Proposal lacks supporting EvidencePassport / observation references.');
  }
  return {
    valid: errors.length === 0,
    authorizedForPreviewOnly:
      errors.length === 0 && input.proposal.status === 'approved-for-preview',
    errors,
  };
}
