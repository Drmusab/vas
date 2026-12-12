// Pure TypeScript Metric Semantic Engine & Matched Baseline / Outlier Engine (Section 18).
// Enforces: missing !== 0, no summing cumulative snapshots, no mixing currencies, no unweighted ratio averaging,
// no summing non-additive unique viewers, no dividing by zero baselines, and strict content-age separation.

import type {
  CalculationResult,
  ComparisonBaseline,
  ContentFormat,
  ID,
  MetricDefinition,
  MetricObservation,
  PublicationRef,
} from './domain.ts';

export function resolveMetricDefinition(
  definitions: readonly MetricDefinition[],
  metricDefinitionId: ID,
  version?: string,
): MetricDefinition | undefined {
  return definitions.find(
    (d) => d.id === metricDefinitionId && (version === undefined || d.version === version),
  );
}

export function validateMetricObservation(
  obs: MetricObservation,
  definition?: MetricDefinition,
): { valid: boolean; isMissing: boolean; isLegitimateZero: boolean; errors: readonly string[] } {
  const errors: string[] = [];

  if (!obs.workspaceId.trim() || !obs.publicationId.trim()) {
    errors.push('MetricObservation requires non-empty workspaceId and publicationId.');
  }
  if (Date.parse(obs.periodEnd) < Date.parse(obs.periodStart)) {
    errors.push(
      `Invalid observation window: periodEnd (${obs.periodEnd}) precedes periodStart (${obs.periodStart}).`,
    );
  }
  if (obs.value !== null && !Number.isFinite(obs.value)) {
    errors.push(`Non-finite metric value (${String(obs.value)}) is rejected.`);
  }
  if (obs.numerator !== undefined && !Number.isFinite(obs.numerator)) {
    errors.push('Non-finite numerator is rejected.');
  }
  if (obs.denominator !== undefined && (!Number.isFinite(obs.denominator) || obs.denominator < 0)) {
    errors.push('Negative or non-finite denominator is rejected.');
  }
  if (definition) {
    if (obs.metricDefinitionVersion !== definition.version) {
      errors.push(
        `Observation metric version "${obs.metricDefinitionVersion}" is incompatible with definition "${definition.id}@${definition.version}".`,
      );
    }
    if (obs.unit !== definition.unit) {
      errors.push(
        `Observation unit "${obs.unit}" does not match definition unit "${definition.unit}".`,
      );
    }
  }

  const isMissing =
    obs.value === null ||
    obs.availability === 'unavailable' ||
    obs.availability === 'unsupported' ||
    obs.availability === 'import-required' ||
    obs.availability === 'permission-required';

  const isLegitimateZero = !isMissing && obs.value === 0;

  return {
    valid: errors.length === 0,
    isMissing,
    isLegitimateZero,
    errors,
  };
}

export function validateAggregationCompatibility(
  observations: readonly MetricObservation[],
  definition?: MetricDefinition,
): { compatible: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  if (observations.length === 0) {
    return { compatible: false, reasons: ['No observations supplied for aggregation.'] };
  }
  if (!definition) {
    return {
      compatible: false,
      reasons: ['MetricDefinition is missing; cannot verify aggregation rule.'],
    };
  }

  if (definition.aggregationRule === 'non-additive') {
    if (observations.length > 1) {
      reasons.push(
        `Metric "${definition.name}" uses aggregationRule "non-additive" (e.g., unique viewers across overlapping populations) and cannot be summed.`,
      );
    }
  }

  const defIds = new Set(observations.map((o) => o.metricDefinitionId));
  const versions = new Set(observations.map((o) => o.metricDefinitionVersion));
  if (defIds.size > 1 || !defIds.has(definition.id)) {
    reasons.push('Cannot aggregate observations from different metric definitions.');
  }
  if (versions.size > 1 || !versions.has(definition.version)) {
    reasons.push(
      `Incompatible metric definition versions detected (${[...versions].join(', ')}); expected ${definition.version}.`,
    );
  }

  const units = new Set(observations.map((o) => o.unit));
  if (units.size > 1) {
    reasons.push(`Incompatible units detected (${[...units].join(', ')}).`);
  }

  const currencies = new Set(observations.map((o) => o.currencyCode).filter(Boolean));
  if (currencies.size > 1) {
    reasons.push(
      `Cannot silently combine different reporting currencies (${[...currencies].join(', ')}).`,
    );
  }

  if (
    observations.length > 1 &&
    observations.some(
      (o) => o.aggregationWindow === 'cumulative' || o.aggregationWindow === 'snapshot',
    ) &&
    definition.aggregationRule === 'sum-compatible'
  ) {
    const pubIds = new Set(observations.map((o) => o.publicationId));
    if (pubIds.size < observations.length) {
      reasons.push(
        'Cannot sum multiple cumulative or snapshot observations for the same publication across overlapping windows.',
      );
    }
  }

  if (definition.aggregationRule === 'weighted-ratio' && observations.length > 1) {
    if (
      observations.some(
        (o) =>
          o.value !== null &&
          (o.denominator === undefined || o.denominator <= 0 || o.numerator === undefined),
      )
    ) {
      reasons.push(
        `Metric "${definition.name}" requires positive denominators and numerators for weighted-ratio aggregation; unweighted ratio averaging is prohibited.`,
      );
    }
  }

  return { compatible: reasons.length === 0, reasons };
}

export function deduplicateObservations(observations: readonly MetricObservation[]): {
  deduplicated: readonly MetricObservation[];
  duplicateIds: readonly ID[];
} {
  const seenIds = new Set<ID>();
  const seenSemanticKeys = new Set<string>();
  const deduplicated: MetricObservation[] = [];
  const duplicateIds: ID[] = [];

  for (const obs of observations) {
    const semanticKey = `${obs.workspaceId}|${obs.publicationId}|${obs.metricDefinitionId}|${obs.metricDefinitionVersion}|${obs.periodStart}|${obs.periodEnd}|${obs.sourceId}|${JSON.stringify(obs.dimensions)}`;
    if (seenIds.has(obs.id) || seenSemanticKeys.has(semanticKey)) {
      duplicateIds.push(obs.id);
      continue;
    }
    seenIds.add(obs.id);
    seenSemanticKeys.add(semanticKey);
    deduplicated.push(obs);
  }

  return { deduplicated, duplicateIds };
}

export function aggregateMetricObservations(
  observations: readonly MetricObservation[],
  definition?: MetricDefinition,
): CalculationResult<{ value: number; deduplicatedCount: number; duplicateIds: readonly ID[] }> {
  if (!definition) {
    return { status: 'invalid-input', reasons: ['Missing MetricDefinition.'] };
  }

  const { deduplicated, duplicateIds } = deduplicateObservations(observations);
  const validAvailable = deduplicated.filter((o) => {
    const check = validateMetricObservation(o, definition);
    return check.valid && !check.isMissing && o.value !== null;
  });

  if (validAvailable.length === 0) {
    const incompatibleVersion = deduplicated.some(
      (o) => o.metricDefinitionVersion !== definition.version,
    );
    if (incompatibleVersion) {
      return {
        status: 'incompatible',
        reasons: [`Observations use incompatible version for "${definition.name}".`],
      };
    }
    return {
      status: 'insufficient-data',
      reasons: [
        `No available observations for "${definition.name}" (missing data is never coerced to zero).`,
      ],
    };
  }

  const compat = validateAggregationCompatibility(validAvailable, definition);
  if (!compat.compatible) {
    return { status: 'incompatible', reasons: compat.reasons };
  }

  const limitations: string[] = [];
  if (duplicateIds.length > 0) {
    limitations.push(
      `Excluded ${duplicateIds.length} duplicate observation record(s) to prevent double counting.`,
    );
  }
  if (validAvailable.some((o) => o.availability === 'stale')) {
    limitations.push('Includes stale observation(s); refresh Channel import when available.');
  }

  if (definition.aggregationRule === 'sum-compatible') {
    const sum = validAvailable.reduce((acc, o) => acc + (o.value ?? 0), 0);
    return {
      status: 'ok',
      value: { value: sum, deduplicatedCount: validAvailable.length, duplicateIds },
      methodRef: 'analyze.metric.sum-compatible@v14',
      evidenceRefs: validAvailable.map((o) => o.id),
      limitations,
    };
  }

  if (definition.aggregationRule === 'weighted-ratio') {
    if (validAvailable.length === 1) {
      return {
        status: 'ok',
        value: {
          value: validAvailable[0].value!,
          deduplicatedCount: 1,
          duplicateIds,
        },
        methodRef: 'analyze.metric.single-observation@v14',
        evidenceRefs: [validAvailable[0].id],
        limitations,
      };
    }
    const totalNum = validAvailable.reduce((acc, o) => acc + (o.numerator ?? 0), 0);
    const totalDen = validAvailable.reduce((acc, o) => acc + (o.denominator ?? 0), 0);
    if (totalDen <= 0) {
      return {
        status: 'not-computable',
        reasons: ['Total denominator is zero; weighted ratio cannot be computed.'],
      };
    }
    const scale = definition.unit === '%' ? 100 : 1;
    return {
      status: 'ok',
      value: {
        value: Number(((totalNum / totalDen) * scale).toFixed(2)),
        deduplicatedCount: validAvailable.length,
        duplicateIds,
      },
      methodRef: 'analyze.metric.weighted-ratio@v14',
      evidenceRefs: validAvailable.map((o) => o.id),
      limitations,
    };
  }

  if (definition.aggregationRule === 'latest-observation') {
    const sorted = [...validAvailable].sort(
      (a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt),
    );
    return {
      status: 'ok',
      value: { value: sorted[0].value!, deduplicatedCount: 1, duplicateIds },
      methodRef: 'analyze.metric.latest-snapshot@v14',
      evidenceRefs: [sorted[0].id],
      limitations,
    };
  }

  if (validAvailable.length === 1) {
    return {
      status: 'ok',
      value: { value: validAvailable[0].value!, deduplicatedCount: 1, duplicateIds },
      methodRef: 'analyze.metric.single@v14',
      evidenceRefs: [validAvailable[0].id],
      limitations,
    };
  }

  return {
    status: 'incompatible',
    reasons: [
      `Aggregation rule "${definition.aggregationRule}" prohibits multi-record combination without raw population weights.`,
    ],
  };
}

export function calculateMetricDelta(input: {
  currentValue: number | null;
  baselineValue: number | null;
  definition: MetricDefinition;
}): CalculationResult<{
  absoluteDelta: number;
  relativeDeltaPct: number | null;
  displayMode: 'percentage-points' | 'relative-percent';
  formattedDelta: string;
}> {
  if (input.currentValue === null || input.baselineValue === null) {
    return {
      status: 'insufficient-data',
      reasons: ['Current or baseline observation is unavailable.'],
    };
  }
  if (!Number.isFinite(input.currentValue) || !Number.isFinite(input.baselineValue)) {
    return { status: 'invalid-input', reasons: ['Non-finite values cannot be compared.'] };
  }

  const absoluteDelta = Number((input.currentValue - input.baselineValue).toFixed(2));
  const isRateMetric = input.definition.unit === '%';

  if (isRateMetric) {
    const sign = absoluteDelta > 0 ? '+' : '';
    return {
      status: 'ok',
      value: {
        absoluteDelta,
        relativeDeltaPct:
          input.baselineValue > 0
            ? Number(
                (((input.currentValue - input.baselineValue) / input.baselineValue) * 100).toFixed(
                  1,
                ),
              )
            : null,
        displayMode: 'percentage-points',
        formattedDelta: `${sign}${absoluteDelta.toFixed(1)} pp`,
      },
      methodRef: 'analyze.delta.percentage-points@v14',
      evidenceRefs: [],
      limitations: ['Reported in percentage points (pp) to avoid exaggerating rate shifts.'],
    };
  }

  if (input.baselineValue === 0) {
    return {
      status: 'not-computable',
      reasons: ['Baseline value is zero; relative percentage delta is undefined.'],
    };
  }

  const relativeDeltaPct = Number(
    (((input.currentValue - input.baselineValue) / input.baselineValue) * 100).toFixed(1),
  );
  const sign = relativeDeltaPct > 0 ? '+' : '';

  return {
    status: 'ok',
    value: {
      absoluteDelta,
      relativeDeltaPct,
      displayMode: 'relative-percent',
      formattedDelta: `${sign}${relativeDeltaPct.toFixed(1)}%`,
    },
    methodRef: 'analyze.delta.relative-percent@v14',
    evidenceRefs: [],
    limitations: [],
  };
}

export function evaluateDataCoverage(
  observations: readonly MetricObservation[],
  expectedMetricIds: readonly ID[],
): {
  availableMetricIds: readonly ID[];
  missingMetricIds: readonly ID[];
  staleMetricIds: readonly ID[];
  coverageRatio: number;
} {
  const availableMetricIds: ID[] = [];
  const missingMetricIds: ID[] = [];
  const staleMetricIds: ID[] = [];

  for (const metricId of expectedMetricIds) {
    const matches = observations.filter((o) => o.metricDefinitionId === metricId);
    const hasAvailable = matches.some(
      (m) =>
        m.value !== null &&
        (m.availability === 'available' ||
          m.availability === 'partial' ||
          m.availability === 'stale'),
    );
    if (hasAvailable) {
      availableMetricIds.push(metricId);
      if (matches.some((m) => m.availability === 'stale')) {
        staleMetricIds.push(metricId);
      }
    } else {
      missingMetricIds.push(metricId);
    }
  }

  return {
    availableMetricIds,
    missingMetricIds,
    staleMetricIds,
    coverageRatio:
      expectedMetricIds.length > 0 ? availableMetricIds.length / expectedMetricIds.length : 0,
  };
}

export function calculateContentAge(
  publishedAtIso: string,
  referenceClockIso: string,
): {
  valid: boolean;
  ageMs: number;
  ageDays: number;
} {
  const pubMs = Date.parse(publishedAtIso);
  const refMs = Date.parse(referenceClockIso);
  if (!Number.isFinite(pubMs) || !Number.isFinite(refMs) || refMs < pubMs) {
    return { valid: false, ageMs: 0, ageDays: 0 };
  }
  const ageMs = refMs - pubMs;
  return {
    valid: true,
    ageMs,
    ageDays: Math.floor(ageMs / 86_400_000),
  };
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
}

export function buildMatchedBaseline(input: {
  id: ID;
  targetPublication: PublicationRef;
  candidatePublications: readonly PublicationRef[];
  observations: readonly MetricObservation[];
  metricDefinition: MetricDefinition;
  targetContentAgeDays: number;
  ageToleranceDays?: number;
  minimumRequiredSample?: number;
  referenceClockIso: string;
}): ComparisonBaseline {
  const tolerance = input.ageToleranceDays ?? 3;
  const minSample = input.minimumRequiredSample ?? 3;
  const includedPublicationIds: ID[] = [];
  const excludedPublications: { publicationId: ID; reason: string }[] = [];
  const matchedValues: number[] = [];

  for (const cand of input.candidatePublications) {
    if (cand.publicationId === input.targetPublication.publicationId) continue;

    if (cand.workspaceId !== input.targetPublication.workspaceId) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: 'Cross-workspace publication excluded.',
      });
      continue;
    }
    if (cand.platform !== input.targetPublication.platform) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Platform mismatch (${cand.platform} vs ${input.targetPublication.platform}).`,
      });
      continue;
    }
    if (cand.channelId !== input.targetPublication.channelId) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Channel mismatch (${cand.channelId} vs ${input.targetPublication.channelId}).`,
      });
      continue;
    }
    if (cand.contentFormat !== (input.targetPublication.contentFormat as ContentFormat)) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Content format mismatch (${cand.contentFormat} vs ${input.targetPublication.contentFormat}).`,
      });
      continue;
    }
    if (cand.distributionMode !== input.targetPublication.distributionMode) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Distribution mismatch (${cand.distributionMode} vs ${input.targetPublication.distributionMode}; paid boost confounds organic baseline).`,
      });
      continue;
    }

    const candAge = calculateContentAge(cand.publishedAt, input.referenceClockIso);
    if (!candAge.valid || candAge.ageDays < input.targetContentAgeDays - tolerance) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Unequal content age (${candAge.ageDays}d accrued vs required ${input.targetContentAgeDays}d window).`,
      });
      continue;
    }

    const obs = input.observations.find(
      (o) =>
        o.publicationId === cand.publicationId &&
        o.metricDefinitionId === input.metricDefinition.id &&
        o.metricDefinitionVersion === input.metricDefinition.version &&
        o.value !== null &&
        o.availability === 'available' &&
        (o.contentAgeDays === undefined ||
          Math.abs(o.contentAgeDays - input.targetContentAgeDays) <= tolerance),
    );

    if (!obs || obs.value === null) {
      excludedPublications.push({
        publicationId: cand.publicationId,
        reason: `Missing compatible ${input.metricDefinition.id}@${input.metricDefinition.version} observation at ${input.targetContentAgeDays}d content age.`,
      });
      continue;
    }

    includedPublicationIds.push(cand.publicationId);
    matchedValues.push(obs.value);
  }

  const sampleSize = includedPublicationIds.length;
  const med = sampleSize >= minSample ? median(matchedValues) : null;

  return {
    id: input.id,
    revisionId: 'bl-rev-1',
    workspaceId: input.targetPublication.workspaceId,
    label: `Matched ${input.targetPublication.platform} ${input.targetPublication.contentFormat} Baseline (${input.targetContentAgeDays}d Content Age)`,
    metricDefinitionRef: {
      entityId: input.metricDefinition.id,
      revisionId: input.metricDefinition.version,
    },
    comparisonType: 'matched-cohort',
    includedPublicationIds,
    excludedPublications,
    contentAgeMs: input.targetContentAgeDays * 86_400_000,
    sampleSize,
    minimumRequiredSample: minSample,
    statistic: 'median',
    value: med,
    matchingCriteria: [
      `Platform = ${input.targetPublication.platform}`,
      `Channel = ${input.targetPublication.channelId}`,
      `Format = ${input.targetPublication.contentFormat}`,
      `Distribution = ${input.targetPublication.distributionMode}`,
      `Content Age = ${input.targetContentAgeDays}d (±${tolerance}d)`,
      `Metric Definition = ${input.metricDefinition.id}@${input.metricDefinition.version}`,
    ],
    limitations:
      sampleSize < minSample
        ? [
            `Insufficient matched publications (${sampleSize}/${minSample}); matching rules are never silently relaxed.`,
          ]
        : [
            'Observational cohort median; topic demand and seasonal shifts remain potential confounders.',
          ],
    validity: sampleSize >= minSample ? 'comparable' : 'insufficient-data',
    dataSnapshotRef: { entityId: 'snap-analyze-v14-01', revisionId: 'rev-1' },
  };
}

export function evaluateBaselineValidity(baseline: ComparisonBaseline): {
  usable: boolean;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (baseline.validity === 'incompatible' || baseline.validity === 'insufficient-data') {
    reasons.push(...baseline.limitations);
  }
  if (baseline.sampleSize < baseline.minimumRequiredSample) {
    reasons.push(
      `Baseline sampleSize (${baseline.sampleSize}) is below minimumRequiredSample (${baseline.minimumRequiredSample}).`,
    );
  }
  if (baseline.value === null || !Number.isFinite(baseline.value)) {
    reasons.push('Baseline statistic value is unavailable.');
  }
  return { usable: reasons.length === 0, reasons };
}

export function calculateOutlierRatio(input: {
  targetObservation?: MetricObservation;
  baseline: ComparisonBaseline;
  targetPublicationAgeDays: number;
  ageToleranceDays?: number;
}): CalculationResult<{ ratio: number; formattedRatio: string }> {
  const tolerance = input.ageToleranceDays ?? 3;
  if (!input.targetObservation || input.targetObservation.value === null) {
    return {
      status: 'insufficient-data',
      reasons: ['Target publication observation is missing or unavailable.'],
    };
  }

  const baseEval = evaluateBaselineValidity(input.baseline);
  if (!baseEval.usable || input.baseline.value === null) {
    return {
      status: 'insufficient-data',
      reasons: baseEval.reasons,
    };
  }

  if (input.baseline.value <= 0) {
    return {
      status: 'not-computable',
      reasons: ['Baseline median is zero; Outlier Ratio division by zero is not computable.'],
    };
  }

  if (
    input.targetObservation.metricDefinitionId !== input.baseline.metricDefinitionRef.entityId ||
    input.targetObservation.metricDefinitionVersion !==
      input.baseline.metricDefinitionRef.revisionId
  ) {
    return {
      status: 'incompatible',
      reasons: ['Target observation metric definition/version is incompatible with baseline.'],
    };
  }

  if (input.baseline.contentAgeMs !== undefined) {
    const baselineAgeDays = Math.round(input.baseline.contentAgeMs / 86_400_000);
    if (Math.abs(input.targetPublicationAgeDays - baselineAgeDays) > tolerance) {
      return {
        status: 'incompatible',
        reasons: [
          `Unequal content age: publication is ${input.targetPublicationAgeDays}d old, whereas baseline requires ${baselineAgeDays}d (±${tolerance}d).`,
        ],
      };
    }
  }

  const ratio = Number((input.targetObservation.value / input.baseline.value).toFixed(2));
  return {
    status: 'ok',
    value: { ratio, formattedRatio: `${ratio.toFixed(2)}×` },
    methodRef: 'analyze.outlier.matched-median-ratio@v14',
    evidenceRefs: [input.targetObservation.id, baselineRefId(input.baseline)],
    limitations: input.baseline.limitations,
  };
}

function baselineRefId(b: ComparisonBaseline): ID {
  return `${b.id}@${b.revisionId}`;
}
