// Pure TypeScript Semantic Retention, Published Revision Alignment, Evidence Passport,
// and Data Quality Observatory Engines (Sections 11, 16, 18).

import type {
  AnalyticalFinding,
  CalculationResult,
  ContentFormat,
  ContentTimeBinding,
  DataQualityFinding,
  EvidencePassport,
  ID,
  MetricDefinition,
  MetricObservation,
  PublicationRef,
  PublicationTimeAlignment,
  RetentionSeries,
} from './domain.ts';
import { deduplicateObservations } from './metric-baseline-engine.ts';

const NON_TEMPORAL_TEXT_FORMATS: readonly ContentFormat[] = [
  'article',
  'newsletter',
  'text-post',
  'image-post',
  'thread',
];

export function validateRetentionSeries(
  series: RetentionSeries,
  publication: PublicationRef,
): {
  valid: boolean;
  missingBinCount: number;
  hasReplayPeakAbove100: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];

  if (NON_TEMPORAL_TEXT_FORMATS.includes(publication.contentFormat)) {
    errors.push(
      `Platform format "${publication.contentFormat}" does not support video/audio temporal retention curves.`,
    );
  }

  if (
    series.publishedArtifactRef.entityId !== publication.publishedArtifactRef.entityId ||
    series.publishedArtifactRef.revisionId !== publication.publishedArtifactRef.revisionId
  ) {
    errors.push(
      `RetentionSeries artifact (${series.publishedArtifactRef.entityId}@${series.publishedArtifactRef.revisionId}) mismatches published artifact (${publication.publishedArtifactRef.entityId}@${publication.publishedArtifactRef.revisionId}).`,
    );
  }

  let missingBinCount = 0;
  let hasReplayPeakAbove100 = false;

  for (const pt of series.points) {
    if (pt.endMs <= pt.startMs || pt.startMs < 0) {
      errors.push(`Invalid retention bin interval [${pt.startMs}..${pt.endMs}].`);
    }
    if (pt.value === null || pt.availability !== 'available') {
      missingBinCount++;
      continue;
    }
    if (!Number.isFinite(pt.value) || pt.value < 0) {
      errors.push(`Invalid negative or non-finite retention value (${pt.value}).`);
    }
    if (pt.value > 100) {
      hasReplayPeakAbove100 = true;
      if (series.metricKind === 'remaining-audience') {
        errors.push(
          `Remaining-audience monotonically bounded metric cannot exceed 100% (observed ${pt.value}%).`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    missingBinCount,
    hasReplayPeakAbove100,
    errors,
  };
}

export function resolvePublicationAlignment(input: {
  publication: PublicationRef;
  alignments: readonly PublicationTimeAlignment[];
  requestedPublishedTimeMs?: number;
}): {
  status: 'aligned' | 'partial' | 'stale' | 'unresolved';
  alignment?: PublicationTimeAlignment;
  mappedProductionTimeMs?: number;
  newerUnpublishedDraftWarning?: string;
  reasons: readonly string[];
} {
  const match = input.alignments.find(
    (a) =>
      a.publicationId === input.publication.publicationId &&
      a.publishedArtifactRef.entityId === input.publication.publishedArtifactRef.entityId &&
      a.publishedArtifactRef.revisionId === input.publication.publishedArtifactRef.revisionId,
  );

  const newerDraftWarning =
    input.publication.latestUnpublishedStudioRevisionRef &&
    input.publication.latestUnpublishedStudioRevisionRef.revisionId !==
      input.publication.productionRevisionRef.revisionId
      ? `Retention stays pinned to published production revision ${input.publication.productionRevisionRef.entityId}@${input.publication.productionRevisionRef.revisionId} (never auto-attached to newer Studio draft ${input.publication.latestUnpublishedStudioRevisionRef.revisionId}).`
      : undefined;

  if (!match || match.status === 'unresolved' || match.method === 'unresolved') {
    return {
      status: 'unresolved',
      alignment: match,
      newerUnpublishedDraftWarning: newerDraftWarning,
      reasons: match?.limitations ?? [
        `No verified temporal alignment maps published artifact ${input.publication.publishedArtifactRef.entityId}@${input.publication.publishedArtifactRef.revisionId} to production revisions.`,
      ],
    };
  }

  let mappedProductionTimeMs: number | undefined;
  if (input.requestedPublishedTimeMs !== undefined) {
    const seg = match.mappings.find(
      (m) =>
        input.requestedPublishedTimeMs! >= m.publishedStartMs &&
        input.requestedPublishedTimeMs! <= m.publishedEndMs,
    );
    if (seg) {
      const offset = input.requestedPublishedTimeMs - seg.publishedStartMs;
      mappedProductionTimeMs = Math.min(seg.productionEndMs, seg.productionStartMs + offset);
    }
  }

  return {
    status: match.status,
    alignment: match,
    mappedProductionTimeMs,
    newerUnpublishedDraftWarning: newerDraftWarning,
    reasons: match.limitations,
  };
}

export function resolveContentTimeBindings(input: {
  publication: PublicationRef;
  series?: RetentionSeries;
  alignment?: PublicationTimeAlignment;
  bindings: readonly ContentTimeBinding[];
}): readonly (ContentTimeBinding & { effectivePrecisionNote: string })[] {
  const pubBindings = input.bindings.filter(
    (b) =>
      b.publicationId === input.publication.publicationId &&
      b.publishedArtifactRef.entityId === input.publication.publishedArtifactRef.entityId &&
      b.publishedArtifactRef.revisionId === input.publication.publishedArtifactRef.revisionId,
  );

  const smallestBinMs =
    input.series && input.series.points.length > 0
      ? Math.min(...input.series.points.map((p) => p.endMs - p.startMs))
      : 10_000;

  return pubBindings.map((b) => {
    if (!input.alignment || input.alignment.status === 'unresolved') {
      return {
        ...b,
        precision: 'unresolved' as const,
        effectivePrecisionNote: 'Temporal alignment to production cut is unresolved.',
      };
    }
    // Never claim frame-level retention precision when platform retention bins are coarse (>= 1000ms)
    const downgraded =
      b.precision === 'exact-reference' && smallestBinMs >= 1000 ? 'bin-level' : b.precision;
    return {
      ...b,
      precision: downgraded,
      effectivePrecisionNote:
        smallestBinMs >= 1000
          ? `Retention measured in ${(smallestBinMs / 1000).toFixed(0)}s platform bins (frame-level causality is never claimed).`
          : 'Aligned reference.',
    };
  });
}

export function calculateRetentionDifference(series: RetentionSeries): CalculationResult<
  readonly {
    startMs: number;
    endMs: number;
    observed: number | null;
    baseline: number | null;
    deltaPercentagePoints: number | null;
  }[]
> {
  if (series.points.length === 0) {
    return { status: 'insufficient-data', reasons: ['Retention series contains zero bins.'] };
  }

  const diffs = series.points.map((pt) => {
    if (
      pt.value === null ||
      pt.availability !== 'available' ||
      pt.baselineValue === undefined ||
      pt.baselineValue === null
    ) {
      return {
        startMs: pt.startMs,
        endMs: pt.endMs,
        observed: pt.value,
        baseline: pt.baselineValue ?? null,
        deltaPercentagePoints: null,
      };
    }
    return {
      startMs: pt.startMs,
      endMs: pt.endMs,
      observed: pt.value,
      baseline: pt.baselineValue,
      deltaPercentagePoints: Number((pt.value - pt.baselineValue).toFixed(1)),
    };
  });

  return {
    status: 'ok',
    value: diffs,
    methodRef: 'analyze.retention.bin-delta-pp@v14',
    evidenceRefs: [series.id],
    limitations: ['Missing retention bins remain null gaps and are never interpolated.'],
  };
}

export function validateEvidencePassport(
  passport: EvidencePassport,
  expectedWorkspaceId: ID,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (passport.workspaceId !== expectedWorkspaceId) {
    errors.push(
      `EvidencePassport "${passport.id}" belongs to workspace "${passport.workspaceId}", outside "${expectedWorkspaceId}".`,
    );
  }
  if (passport.observationRefs.length === 0 && passport.publicationRefs.length === 0) {
    errors.push(
      `EvidencePassport "${passport.id}" must cite at least one observation or publication reference.`,
    );
  }
  if (!passport.dataSnapshotRef.entityId || !passport.dataSnapshotRef.revisionId) {
    errors.push(`EvidencePassport "${passport.id}" is missing a versioned dataSnapshotRef.`);
  }
  if (passport.limitations.length === 0) {
    errors.push(`EvidencePassport "${passport.id}" must state explicit analytical limitations.`);
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateFindingEvidence(
  finding: AnalyticalFinding,
  passport?: EvidencePassport,
): { valid: boolean; warnings: readonly string[]; errors: readonly string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!passport) {
    errors.push(
      `Finding "${finding.id}" is missing EvidencePassport "${finding.evidencePassportId}".`,
    );
    return { valid: false, warnings, errors };
  }
  if (passport.workspaceId !== finding.workspaceId) {
    errors.push('Cross-workspace EvidencePassport reference rejected.');
  }
  if (
    finding.attributionLevel === 'experiment-supported-within-scope' &&
    passport.evidenceKind !== 'experimental'
  ) {
    errors.push(
      `Finding "${finding.id}" claims "experiment-supported-within-scope", which is prohibited on "${passport.evidenceKind}" evidence.`,
    );
  }
  if (finding.alternativeExplanations.length === 0) {
    warnings.push(
      'Analytical findings should list at least one plausible alternative explanation.',
    );
  }

  return { valid: errors.length === 0, warnings, errors };
}

export function identifyDataQualityFindings(input: {
  workspaceId: ID;
  publications: readonly PublicationRef[];
  observations: readonly MetricObservation[];
  definitions: readonly MetricDefinition[];
  alignments: readonly PublicationTimeAlignment[];
}): readonly DataQualityFinding[] {
  const findings: DataQualityFinding[] = [];
  const wsObs = input.observations.filter((o) => o.workspaceId === input.workspaceId);
  const wsPubs = input.publications.filter((p) => p.workspaceId === input.workspaceId);

  const { duplicateIds } = deduplicateObservations(wsObs);
  if (duplicateIds.length > 0) {
    findings.push({
      id: `dq-dup-${input.workspaceId}`,
      workspaceId: input.workspaceId,
      category: 'duplicate-record',
      severity: 'warning',
      summary: `Detected ${duplicateIds.length} duplicate observation record(s) (${duplicateIds.join(', ')}); automatically deduplicated prior to aggregation.`,
      remediation: 'Inspect Channels import batch history for overlapping CSV/API snapshots.',
    });
  }

  for (const obs of wsObs) {
    const def = input.definitions.find((d) => d.id === obs.metricDefinitionId);
    if (obs.availability === 'unavailable' || obs.value === null) {
      findings.push({
        id: `dq-missing-${obs.id}`,
        workspaceId: input.workspaceId,
        publicationId: obs.publicationId,
        category: obs.availability === 'unsupported' ? 'unsupported-metric' : 'missing-value',
        severity: obs.availability === 'unsupported' ? 'info' : 'warning',
        summary: `Metric "${def?.name ?? obs.metricDefinitionId}" is "${obs.availability}" on ${obs.publicationId} (preserved as null, never coerced to 0).`,
        remediation: 'Keep metric marked unavailable or import first-party Channel snapshot.',
      });
    } else if (obs.availability === 'stale') {
      findings.push({
        id: `dq-stale-${obs.id}`,
        workspaceId: input.workspaceId,
        publicationId: obs.publicationId,
        category: 'freshness-stale',
        severity: 'warning',
        summary: `Observation "${obs.id}" (${def?.name ?? obs.metricDefinitionId}) is stale (observed ${obs.observedAt}).`,
        remediation: 'Refresh Channel sync before finalizing baseline comparisons.',
      });
    }

    if (def && obs.metricDefinitionVersion !== def.version) {
      findings.push({
        id: `dq-ver-${obs.id}`,
        workspaceId: input.workspaceId,
        publicationId: obs.publicationId,
        category: 'definition-incompatibility',
        severity: 'blocking',
        summary: `Observation "${obs.id}" uses deprecated definition ${obs.metricDefinitionId}@${obs.metricDefinitionVersion} (active is ${def.version}).`,
        remediation: 'Separate legacy definition observations from current cohort aggregations.',
      });
    }

    if (
      def?.aggregationRule === 'weighted-ratio' &&
      obs.value !== null &&
      (obs.denominator === undefined || obs.denominator <= 0)
    ) {
      findings.push({
        id: `dq-den-${obs.id}`,
        workspaceId: input.workspaceId,
        publicationId: obs.publicationId,
        category: 'missing-denominator',
        severity: 'warning',
        summary: `Ratio observation "${obs.id}" lacks a positive denominator (${def.denominatorLabel}); blocked from multi-video weighted pooling.`,
        remediation:
          'Supply denominator counts (e.g., impressions) to enable weighted-ratio pooling.',
      });
    }
  }

  const revenueCurrencies = new Set(
    wsObs.filter((o) => o.currencyCode).map((o) => o.currencyCode!),
  );
  if (revenueCurrencies.size > 1) {
    findings.push({
      id: `dq-curr-${input.workspaceId}`,
      workspaceId: input.workspaceId,
      category: 'currency-mismatch',
      severity: 'blocking',
      summary: `Multiple reporting currencies present (${[...revenueCurrencies].join(', ')}); cross-currency revenue summation is blocked.`,
      remediation: 'Group revenue reporting by native currencyCode.',
    });
  }

  for (const pub of wsPubs) {
    const al = input.alignments.find((a) => a.publicationId === pub.publicationId);
    if (al && (al.status === 'unresolved' || al.status === 'partial')) {
      findings.push({
        id: `dq-align-${pub.publicationId}`,
        workspaceId: input.workspaceId,
        publicationId: pub.publicationId,
        category: 'revision-mismatch',
        severity: al.status === 'unresolved' ? 'warning' : 'info',
        summary: `Publication "${pub.title}" temporal alignment to ${pub.productionRevisionRef.entityId}@${pub.productionRevisionRef.revisionId} is "${al.status}".`,
        remediation:
          'Provide explicit segment mapping before attributing retention bins to Studio edits.',
      });
    }
  }

  return findings;
}
