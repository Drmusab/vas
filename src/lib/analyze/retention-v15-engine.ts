// Pure TypeScript Analytical Engines for VAS Analyze — Content & Retention V15 (Section 19).
// Strictly deterministic, side-effect-free calculations outside Svelte markup.
// Never fabricates missing telemetry, never claims causation, and keeps pointwise deviation,
// within-interval change, and excess interval change strictly distinct.

import type { ActionProposal, ContentTimeBinding, ID, PublicationRef } from './domain.ts';
import type {
  CalibrationOutcome,
  CohortRetentionCurve,
  ContentTimeRange,
  CriticalMomentSegment,
  DiagnosticEvidence,
  FrictionDimension,
  FrictionEvidenceStatus,
  FrictionFingerprint,
  FrictionHypothesis,
  HistoricalPredictionRecord,
  PublishedRevisionBinding,
  RetentionBaselineCurve,
  RetentionCalculationResult,
  RetentionComparison,
  RetentionCurveFingerprint,
  RetentionDetectorRule,
  RetentionEvent,
  RetentionFinding,
  RetentionIntegrityIssue,
  RetentionMetricSemanticsKind,
  RetentionSample,
  RetentionSemanticTrackItem,
  RetentionSnapshot,
  RetentionTemporalAlignmentMode,
  RevisionBindingState,
} from './retention-v15-domain.ts';

const ALL_FRICTION_DIMENSIONS: readonly FrictionDimension[] = [
  'cognitive',
  'narrative',
  'expectation',
  'visual',
  'audio',
  'structural',
  'payoff',
  'playback',
  'external',
];

const PERCENT_COMPATIBLE_KINDS: readonly RetentionMetricSemanticsKind[] = [
  'audience-watch-ratio',
  'remaining-audience-pct',
  'completion-rate',
];

// ============================================================================
// 1. RETENTION VALIDATION & COVERAGE
// ============================================================================

export function validateRetentionSnapshot(
  snapshot: RetentionSnapshot,
  publication: PublicationRef,
): { valid: boolean; errors: readonly string[]; warnings: readonly string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (snapshot.workspaceId !== publication.workspaceId) {
    errors.push(
      `Cross-workspace violation: Snapshot "${snapshot.id}" (${snapshot.workspaceId}) mismatches publication workspace (${publication.workspaceId}).`,
    );
  }
  if (snapshot.publicationId !== publication.publicationId) {
    errors.push(
      `Snapshot "${snapshot.id}" references publication "${snapshot.publicationId}", expected "${publication.publicationId}".`,
    );
  }
  if (
    !publication.durationMs ||
    publication.durationMs <= 0 ||
    !Number.isFinite(publication.durationMs)
  ) {
    errors.push(
      `Publication "${publication.publicationId}" has invalid duration (${publication.durationMs}).`,
    );
  }
  if (
    snapshot.publishedArtifactRef.entityId !== publication.publishedArtifactRef.entityId ||
    snapshot.publishedArtifactRef.revisionId !== publication.publishedArtifactRef.revisionId
  ) {
    errors.push(
      `Snapshot artifact (${snapshot.publishedArtifactRef.entityId}@${snapshot.publishedArtifactRef.revisionId}) mismatches published artifact (${publication.publishedArtifactRef.entityId}@${publication.publishedArtifactRef.revisionId}).`,
    );
  }
  if (snapshot.availability === 'stale') {
    warnings.push(
      `Snapshot "${snapshot.id}" is marked stale; refresh Channels import before final sign-off.`,
    );
  }
  if (snapshot.overlapsSnapshotIds && snapshot.overlapsSnapshotIds.length > 0) {
    warnings.push(
      `Snapshot "${snapshot.id}" has overlapping reporting windows with [${snapshot.overlapsSnapshotIds.join(', ')}]; differences across overlapping snapshots are non-independent.`,
    );
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateRetentionSamples(
  samples: readonly RetentionSample[],
  snapshot: RetentionSnapshot,
  durationMs: number,
): {
  valid: boolean;
  missingBinCount: number;
  legitimateZeroCount: number;
  duplicateBinIds: readonly ID[];
  overlappingBinIds: readonly ID[];
  hasAbove100WatchRatio: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  const duplicateBinIds: ID[] = [];
  const overlappingBinIds: ID[] = [];
  let missingBinCount = 0;
  let legitimateZeroCount = 0;
  let hasAbove100WatchRatio = false;

  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return {
      valid: false,
      missingBinCount: 0,
      legitimateZeroCount: 0,
      duplicateBinIds: [],
      overlappingBinIds: [],
      hasAbove100WatchRatio: false,
      errors: [`Invalid publication durationMs (${durationMs}).`],
    };
  }

  const seenRanges = new Set<string>();
  const sorted = [...samples].sort((a, b) => a.range.startMs - b.range.startMs);

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (
      !Number.isInteger(s.range.startMs) ||
      !Number.isInteger(s.range.endMs) ||
      s.range.startMs < 0 ||
      s.range.endMs <= s.range.startMs ||
      s.range.endMs > durationMs
    ) {
      errors.push(`Invalid sample interval [${s.range.startMs}..${s.range.endMs}) on "${s.id}".`);
    }

    const key = `${s.range.startMs}:${s.range.endMs}`;
    if (seenRanges.has(key)) {
      duplicateBinIds.push(s.id);
      errors.push(`Duplicate measurement bin [${s.range.startMs}..${s.range.endMs}) on "${s.id}".`);
    }
    seenRanges.add(key);

    if (
      i > 0 &&
      s.range.startMs < sorted[i - 1].range.endMs &&
      key !== `${sorted[i - 1].range.startMs}:${sorted[i - 1].range.endMs}`
    ) {
      overlappingBinIds.push(s.id);
      errors.push(
        `Overlapping measurement bin "${s.id}" [${s.range.startMs}..${s.range.endMs}) intersects prior bin ending at ${sorted[i - 1].range.endMs}ms.`,
      );
    }

    if (s.value === null || s.availability !== 'available') {
      missingBinCount++;
      continue;
    }

    if (!Number.isFinite(s.value) || s.value < 0) {
      errors.push(`Invalid negative or non-finite retention value (${s.value}) on "${s.id}".`);
      continue;
    }

    if (s.value === 0) {
      legitimateZeroCount++;
    }

    if (s.value > 100) {
      hasAbove100WatchRatio = true;
      if (snapshot.metricKind === 'remaining-audience-pct') {
        errors.push(
          `Monotonic remaining-audience percentage cannot exceed 100% (observed ${s.value}% on "${s.id}").`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    missingBinCount,
    legitimateZeroCount,
    duplicateBinIds,
    overlappingBinIds,
    hasAbove100WatchRatio,
    errors,
  };
}

export function validateMetricCompatibility(input: {
  observedMetricKind: RetentionMetricSemanticsKind;
  observedMetricVersion: string;
  observedUnit: string;
  baselineMetricKind: RetentionMetricSemanticsKind;
  baselineMetricVersion: string;
  baselineUnit: string;
}): {
  compatible: boolean;
  unit: 'percentage-point' | 'ratio-difference' | 'index-difference';
  reasons: readonly string[];
} {
  const reasons: string[] = [];

  if (input.observedMetricVersion !== input.baselineMetricVersion) {
    reasons.push(
      `Incompatible metric definition versions: observed "${input.observedMetricVersion}" vs baseline "${input.baselineMetricVersion}".`,
    );
  }

  if (input.observedUnit !== input.baselineUnit) {
    reasons.push(
      `Incompatible measurement units: observed "${input.observedUnit}" vs baseline "${input.baselineUnit}".`,
    );
  }

  const obsIsPct = PERCENT_COMPATIBLE_KINDS.includes(input.observedMetricKind);
  const baseIsPct = PERCENT_COMPATIBLE_KINDS.includes(input.baselineMetricKind);

  if (input.observedMetricKind !== input.baselineMetricKind) {
    reasons.push(
      `Incompatible retention metric semantics: "${input.observedMetricKind}" cannot be subtracted directly from "${input.baselineMetricKind}".`,
    );
  } else if (!obsIsPct && !baseIsPct && input.observedMetricKind !== 'relative-retention-index') {
    reasons.push(
      `Metric kind "${input.observedMetricKind}" does not support direct comparative subtraction.`,
    );
  }

  const unit =
    input.observedUnit === 'index'
      ? 'index-difference'
      : input.observedUnit === 'ratio'
        ? 'ratio-difference'
        : 'percentage-point';

  return {
    compatible: reasons.length === 0,
    unit,
    reasons,
  };
}

export function validateDetectionPolicy(
  rule: RetentionDetectorRule,
  snapshot: RetentionSnapshot,
): { compatible: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  if (!rule.compatibleMetricKinds.includes(snapshot.metricKind)) {
    reasons.push(
      `Detector rule "${rule.id}" (${rule.eventKind}) requires [${rule.compatibleMetricKinds.join(', ')}], incompatible with snapshot metric "${snapshot.metricKind}".`,
    );
  }
  if (rule.minimumValidBins <= 0 || rule.windowMs <= 0 || !Number.isFinite(rule.threshold)) {
    reasons.push(
      `Detector rule "${rule.id}" has invalid window, minimumValidBins, or threshold configuration.`,
    );
  }
  return { compatible: reasons.length === 0, reasons };
}

export function evaluateObservationCoverage(
  samples: readonly RetentionSample[],
  range: ContentTimeRange,
): {
  validMs: number;
  missingMs: number;
  totalRangeMs: number;
  coverageRatio: number;
  validBinCount: number;
  missingBinCount: number;
} {
  const totalRangeMs = Math.max(0, range.endMs - range.startMs);
  if (totalRangeMs === 0) {
    return {
      validMs: 0,
      missingMs: 0,
      totalRangeMs: 0,
      coverageRatio: 0,
      validBinCount: 0,
      missingBinCount: 0,
    };
  }

  let validMs = 0;
  let missingMs = 0;
  let validBinCount = 0;
  let missingBinCount = 0;

  for (const s of samples) {
    const ovStart = Math.max(range.startMs, s.range.startMs);
    const ovEnd = Math.min(range.endMs, s.range.endMs);
    if (ovEnd <= ovStart) continue;
    const span = ovEnd - ovStart;
    if (s.value !== null && s.availability === 'available') {
      validMs += span;
      validBinCount++;
    } else {
      missingMs += span;
      missingBinCount++;
    }
  }

  return {
    validMs,
    missingMs,
    totalRangeMs,
    coverageRatio: Number(Math.min(1, validMs / totalRangeMs).toFixed(3)),
    validBinCount,
    missingBinCount,
  };
}

// ============================================================================
// 2. PUBLISHED REVISION BINDING & TEMPORAL MAPPING
// ============================================================================

export function evaluateMappingCoverage(
  mappedRanges: readonly ContentTimeRange[],
  durationMs: number,
): { mappedMs: number; coverageRatio: number } {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || mappedRanges.length === 0) {
    return { mappedMs: 0, coverageRatio: 0 };
  }
  const clipped = mappedRanges
    .map((r) => ({
      startMs: Math.max(0, Math.min(durationMs, r.startMs)),
      endMs: Math.max(0, Math.min(durationMs, r.endMs)),
    }))
    .filter((r) => r.endMs > r.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  let mergedMs = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const r of clipped) {
    if (curStart < 0) {
      curStart = r.startMs;
      curEnd = r.endMs;
    } else if (r.startMs <= curEnd) {
      curEnd = Math.max(curEnd, r.endMs);
    } else {
      mergedMs += curEnd - curStart;
      curStart = r.startMs;
      curEnd = r.endMs;
    }
  }
  if (curStart >= 0) mergedMs += curEnd - curStart;

  return {
    mappedMs: mergedMs,
    coverageRatio: Number((mergedMs / durationMs).toFixed(3)),
  };
}

export function validatePublishedRevision(input: {
  binding: PublishedRevisionBinding | undefined;
  publication: PublicationRef;
  expectedWorkspaceId: ID;
}): {
  effectiveState: RevisionBindingState;
  rawRetentionAllowed: true;
  semanticDiagnosticsAllowed: boolean;
  handoffAllowed: boolean;
  coverageRatio: number;
  newerDraftSeparationNote?: string;
  reasons: readonly string[];
} {
  // Fundamental fallback (Section 10): A mapping failure NEVER erases valid raw retention observations!
  if (!input.binding) {
    return {
      effectiveState: 'unmapped',
      rawRetentionAllowed: true,
      semanticDiagnosticsAllowed: false,
      handoffAllowed: false,
      coverageRatio: 0,
      reasons: [
        'No PublishedRevisionBinding registered; raw retention inspection remains active while semantic overlays and upstream handoffs are disabled.',
      ],
    };
  }

  const b = input.binding;
  const reasons: string[] = [...b.limitations];

  if (
    b.workspaceId !== input.expectedWorkspaceId ||
    b.publicationId !== input.publication.publicationId
  ) {
    return {
      effectiveState: 'revision-mismatch',
      rawRetentionAllowed: true,
      semanticDiagnosticsAllowed: false,
      handoffAllowed: false,
      coverageRatio: 0,
      reasons: ['Workspace or publication identity mismatch on PublishedRevisionBinding.'],
    };
  }

  if (
    b.publishedArtifactRef.entityId !== input.publication.publishedArtifactRef.entityId ||
    b.publishedArtifactRef.revisionId !== input.publication.publishedArtifactRef.revisionId ||
    b.productionRevisionRef.entityId !== input.publication.productionRevisionRef.entityId ||
    b.productionRevisionRef.revisionId !== input.publication.productionRevisionRef.revisionId
  ) {
    return {
      effectiveState: 'revision-mismatch',
      rawRetentionAllowed: true,
      semanticDiagnosticsAllowed: false,
      handoffAllowed: false,
      coverageRatio: 0,
      reasons: [
        `Revision mismatch: binding references ${b.publishedArtifactRef.revisionId}/${b.productionRevisionRef.revisionId}, whereas published artifact requires ${input.publication.publishedArtifactRef.revisionId}/${input.publication.productionRevisionRef.revisionId}.`,
      ],
    };
  }

  if (!input.publication.durationMs || b.durationMs !== input.publication.durationMs) {
    return {
      effectiveState: 'revision-mismatch',
      rawRetentionAllowed: true,
      semanticDiagnosticsAllowed: false,
      handoffAllowed: false,
      coverageRatio: 0,
      reasons: [
        `Duration mismatch: binding duration (${b.durationMs}ms) differs from published duration (${input.publication.durationMs ?? 0}ms).`,
      ],
    };
  }

  const cov = evaluateMappingCoverage(b.mappedRanges, b.durationMs);
  let effectiveState: RevisionBindingState = b.state;
  if (
    cov.coverageRatio === 0 &&
    effectiveState !== 'revision-mismatch' &&
    effectiveState !== 'stale'
  ) {
    effectiveState = 'unmapped';
  } else if (cov.coverageRatio > 0 && cov.coverageRatio < 1 && effectiveState === 'verified') {
    effectiveState = 'partially-mapped';
  }

  const newerDraftParts: string[] = [];
  if (
    b.scriptRevisionRef &&
    b.currentEditableScriptRevisionRef &&
    b.scriptRevisionRef.revisionId !== b.currentEditableScriptRevisionRef.revisionId
  ) {
    newerDraftParts.push(
      `Published cut used ${b.scriptRevisionRef.entityId}@${b.scriptRevisionRef.revisionId}; current editable Script ${b.currentEditableScriptRevisionRef.revisionId} remains separate.`,
    );
  }
  if (
    input.publication.latestUnpublishedStudioRevisionRef &&
    input.publication.latestUnpublishedStudioRevisionRef.revisionId !==
      input.publication.productionRevisionRef.revisionId
  ) {
    newerDraftParts.push(
      `Pinned to Studio cut ${input.publication.productionRevisionRef.revisionId} (newer unpublished Studio draft ${input.publication.latestUnpublishedStudioRevisionRef.revisionId} excluded).`,
    );
  }

  const semanticDiagnosticsAllowed =
    effectiveState === 'verified' ||
    effectiveState === 'partially-mapped' ||
    effectiveState === 'approximate-alignment';

  const handoffAllowed =
    effectiveState === 'verified' ||
    effectiveState === 'partially-mapped' ||
    effectiveState === 'approximate-alignment';

  return {
    effectiveState,
    rawRetentionAllowed: true,
    semanticDiagnosticsAllowed,
    handoffAllowed,
    coverageRatio: cov.coverageRatio,
    newerDraftSeparationNote: newerDraftParts.length > 0 ? newerDraftParts.join(' ') : undefined,
    reasons,
  };
}

export function resolvePublishedTimeMapping(
  binding: PublishedRevisionBinding | undefined,
  range: ContentTimeRange,
): { mapped: boolean; state: RevisionBindingState; reason?: string } {
  if (!binding) {
    return { mapped: false, state: 'unmapped', reason: 'No revision binding available.' };
  }
  if (
    binding.state === 'revision-mismatch' ||
    binding.state === 'unmapped' ||
    binding.state === 'stale'
  ) {
    return {
      mapped: false,
      state: binding.state,
      reason: `Semantic mapping disabled in "${binding.state}" state.`,
    };
  }
  const covered = binding.mappedRanges.some(
    (mr) => range.startMs >= mr.startMs && range.endMs <= mr.endMs,
  );
  if (!covered) {
    return {
      mapped: false,
      state: 'partially-mapped',
      reason: `Interval [${range.startMs}..${range.endMs}) falls outside mapped production ranges.`,
    };
  }
  return { mapped: true, state: binding.state };
}

export function resolveSemanticBindings(input: {
  publication: PublicationRef;
  binding: PublishedRevisionBinding | undefined;
  timeBindings: readonly ContentTimeBinding[];
  nominalBinDurationMs: number;
}): readonly RetentionSemanticTrackItem[] {
  const pubItems = input.timeBindings.filter(
    (tb) => tb.publicationId === input.publication.publicationId,
  );

  return pubItems.map((tb) => {
    const range: ContentTimeRange = { startMs: tb.startMs, endMs: tb.endMs };
    const mapCheck = resolvePublishedTimeMapping(input.binding, range);
    const coarseBin = input.nominalBinDurationMs >= 1000;
    const effectivePrecision: 'bin-level' | 'approximate' | 'unresolved' = !mapCheck.mapped
      ? 'unresolved'
      : input.binding?.state === 'approximate-alignment' || tb.precision === 'approximate'
        ? 'approximate'
        : coarseBin
          ? 'bin-level'
          : 'bin-level';

    return {
      id: tb.id,
      layerKind: tb.layerKind,
      label: tb.label,
      range,
      sourceRef: tb.sourceRef,
      ownerModule: tb.canonicalOwnerModule,
      ownerHref: tb.sourceModuleHref,
      precision: effectivePrecision,
      disabledByRevisionBinding: !mapCheck.mapped,
      detail: !mapCheck.mapped ? `${mapCheck.reason ?? 'Unmapped'} (${tb.detail})` : tb.detail,
    };
  });
}

// ============================================================================
// 3. DETERMINISTIC RETENTION EVENT DETECTION ENGINE (Section 11)
// ============================================================================

interface DetectedCandidate {
  kind: RetentionEvent['kind'];
  range: ContentTimeRange;
  focusMs: number;
  severity: 'low' | 'medium' | 'high';
  magnitude: number;
  rule: RetentionDetectorRule;
  sampleIds: readonly ID[];
}

function classifySeverity(mag: number, rule: RetentionDetectorRule): 'low' | 'medium' | 'high' {
  const absMag = Math.abs(mag);
  if (absMag >= rule.severityThresholds.high) return 'high';
  if (absMag >= rule.severityThresholds.medium) return 'medium';
  return 'low';
}

export function detectHookLoss(
  samples: readonly RetentionSample[],
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const hookBins = samples.filter(
    (s) => s.range.startMs < rule.windowMs && s.value !== null && s.availability === 'available',
  );
  if (hookBins.length < rule.minimumValidBins) return [];
  const first = hookBins[0];
  const last = hookBins[hookBins.length - 1];
  const drop = (first.value ?? 100) - (last.value ?? 100);
  if (drop < rule.threshold) return [];
  return [
    {
      kind: 'hook-loss',
      range: { startMs: first.range.startMs, endMs: last.range.endMs },
      focusMs: last.range.startMs,
      severity: classifySeverity(drop, rule),
      magnitude: Number(drop.toFixed(1)),
      rule,
      sampleIds: hookBins.map((b) => b.id),
    },
  ];
}

export function detectAbruptDrops(
  samples: readonly RetentionSample[],
  baseline: RetentionBaselineCurve | undefined,
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const out: DetectedCandidate[] = [];
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (
      prev.value === null ||
      cur.value === null ||
      prev.availability !== 'available' ||
      cur.availability !== 'available'
    ) {
      continue;
    }
    if (cur.range.startMs > prev.range.endMs && rule.missingDataPolicy === 'reject-window') {
      continue;
    }
    const obsDrop = prev.value - cur.value;
    let effectiveDrop = obsDrop;
    if (rule.requiresBaseline) {
      if (
        !baseline ||
        baseline.validity === 'incompatible' ||
        baseline.validity === 'insufficient-data'
      ) {
        continue;
      }
      const bCur = baseline.samples.find(
        (bs) => bs.range.startMs <= cur.range.startMs && bs.range.endMs >= cur.range.endMs,
      );
      if (!bCur || bCur.value === null) continue;
      effectiveDrop = Math.max(obsDrop, bCur.value - cur.value);
    }

    if (effectiveDrop >= rule.threshold) {
      out.push({
        kind: 'abrupt-drop',
        range: cur.range,
        focusMs: Math.round((cur.range.startMs + cur.range.endMs) / 2),
        severity: classifySeverity(effectiveDrop, rule),
        magnitude: Number(effectiveDrop.toFixed(1)),
        rule,
        sampleIds: [prev.id, cur.id],
      });
    }
  }
  return out;
}

export function detectGradualDrift(
  samples: readonly RetentionSample[],
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const out: DetectedCandidate[] = [];
  for (let i = 0; i + rule.minimumPersistenceBins <= samples.length; i++) {
    const slice = samples.slice(i, i + rule.minimumPersistenceBins);
    if (slice.some((s) => s.value === null || s.availability !== 'available')) {
      if (rule.missingDataPolicy === 'reject-window') continue;
    }
    const valid = slice.filter((s) => s.value !== null && s.availability === 'available');
    if (valid.length < rule.minimumValidBins) continue;
    let monotonicNonIncreasing = true;
    for (let k = 1; k < valid.length; k++) {
      if ((valid[k].value ?? 0) > (valid[k - 1].value ?? 0)) {
        monotonicNonIncreasing = false;
        break;
      }
    }
    if (!monotonicNonIncreasing) continue;
    const totalDecline = (valid[0].value ?? 0) - (valid[valid.length - 1].value ?? 0);
    const durMin = Math.max(
      0.25,
      (valid[valid.length - 1].range.endMs - valid[0].range.startMs) / 60_000,
    );
    const slopePerMin = totalDecline / durMin;
    if (slopePerMin >= rule.threshold) {
      out.push({
        kind: 'gradual-drift',
        range: { startMs: valid[0].range.startMs, endMs: valid[valid.length - 1].range.endMs },
        focusMs: valid[Math.floor(valid.length / 2)].range.startMs,
        severity: classifySeverity(slopePerMin, rule),
        magnitude: Number(slopePerMin.toFixed(1)),
        rule,
        sampleIds: valid.map((v) => v.id),
      });
    }
  }
  return out;
}

export function detectLocalRecovery(
  samples: readonly RetentionSample[],
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const out: DetectedCandidate[] = [];
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (
      prev.value === null ||
      cur.value === null ||
      prev.availability !== 'available' ||
      cur.availability !== 'available'
    ) {
      continue;
    }
    const gain = cur.value - prev.value;
    if (gain >= rule.threshold && cur.value <= 100) {
      out.push({
        kind: 'local-recovery',
        range: cur.range,
        focusMs: Math.round((cur.range.startMs + cur.range.endMs) / 2),
        severity: classifySeverity(gain, rule),
        magnitude: Number(gain.toFixed(1)),
        rule,
        sampleIds: [prev.id, cur.id],
      });
    }
  }
  return out;
}

export function detectRewatchCandidates(
  samples: readonly RetentionSample[],
  snapshot: RetentionSnapshot,
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  if (!validateDetectionPolicy(rule, snapshot).compatible) return [];
  const out: DetectedCandidate[] = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.value === null || s.availability !== 'available') continue;
    if (s.value >= 100 + rule.threshold) {
      out.push({
        kind: 'rewatch-candidate',
        range: s.range,
        focusMs: Math.round((s.range.startMs + s.range.endMs) / 2),
        severity: classifySeverity(s.value - 100, rule),
        magnitude: Number(s.value.toFixed(1)),
        rule,
        sampleIds: [s.id],
      });
    }
  }
  return out;
}

export function detectStablePlateaus(
  samples: readonly RetentionSample[],
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const out: DetectedCandidate[] = [];
  for (let i = 0; i + rule.minimumPersistenceBins <= samples.length; i++) {
    const slice = samples.slice(i, i + rule.minimumPersistenceBins);
    if (slice.some((s) => s.value === null || s.availability !== 'available')) continue;
    const vals = slice.map((s) => s.value!);
    const spread = Math.max(...vals) - Math.min(...vals);
    if (spread <= rule.threshold) {
      out.push({
        kind: 'stable-plateau',
        range: { startMs: slice[0].range.startMs, endMs: slice[slice.length - 1].range.endMs },
        focusMs: slice[Math.floor(slice.length / 2)].range.startMs,
        severity: 'low',
        magnitude: Number(spread.toFixed(1)),
        rule,
        sampleIds: slice.map((s) => s.id),
      });
    }
  }
  return out;
}

export function detectEarlyEnding(
  samples: readonly RetentionSample[],
  durationMs: number,
  rule: RetentionDetectorRule,
): readonly DetectedCandidate[] {
  const tailStart = Math.max(0, durationMs - rule.windowMs);
  const tail = samples.filter(
    (s) => s.range.endMs > tailStart && s.value !== null && s.availability === 'available',
  );
  if (tail.length < rule.minimumValidBins) return [];
  const drop = (tail[0].value ?? 0) - (tail[tail.length - 1].value ?? 0);
  if (drop < rule.threshold) return [];
  return [
    {
      kind: 'early-ending',
      range: { startMs: tail[0].range.startMs, endMs: tail[tail.length - 1].range.endMs },
      focusMs: tail[tail.length - 1].range.startMs,
      severity: classifySeverity(drop, rule),
      magnitude: Number(drop.toFixed(1)),
      rule,
      sampleIds: tail.map((t) => t.id),
    },
  ];
}

// ============================================================================
// 4. COMPARISON, POINTWISE VS INTERVAL DELTA, LOSS BUDGET & FINGERPRINT
// ============================================================================

export function resolveMatchedBaseline(input: {
  snapshot: RetentionSnapshot;
  publication: PublicationRef;
  baselines: readonly RetentionBaselineCurve[];
  requestedBaselineId?: ID;
}): RetentionCalculationResult<RetentionBaselineCurve> {
  const candidates = input.baselines.filter(
    (b) =>
      b.workspaceId === input.publication.workspaceId &&
      b.publicationId === input.publication.publicationId,
  );
  const selected =
    (input.requestedBaselineId
      ? candidates.find((b) => b.id === input.requestedBaselineId)
      : undefined) ?? candidates[0];

  if (!selected) {
    return {
      status: 'insufficient-data',
      reasons: [
        `No matched baseline curve registered for publication "${input.publication.publicationId}".`,
      ],
    };
  }

  const compat = validateMetricCompatibility({
    observedMetricKind: input.snapshot.metricKind,
    observedMetricVersion: input.snapshot.metricDefinitionRef.revisionId,
    observedUnit: input.snapshot.valueUnit,
    baselineMetricKind: selected.metricKind,
    baselineMetricVersion: selected.metricDefinitionRef.revisionId,
    baselineUnit: selected.valueUnit,
  });

  if (!compat.compatible) {
    return {
      status: 'incompatible',
      reasons: compat.reasons,
    };
  }

  if (selected.validity === 'incompatible') {
    return {
      status: 'incompatible',
      reasons:
        selected.limitations.length > 0 ? selected.limitations : ['Baseline marked incompatible.'],
    };
  }

  if (
    selected.validity === 'insufficient-data' ||
    selected.sampleSize < selected.minimumRequiredSample
  ) {
    return {
      status: 'insufficient-data',
      reasons: [
        `Baseline cohort sample size (${selected.sampleSize}) is below minimum required (${selected.minimumRequiredSample}).`,
      ],
    };
  }

  return {
    status: 'ok',
    value: selected,
    methodRef: `analyze.retention.baseline.${selected.calculationMethod}@v15`,
    evidenceRefs: [selected.id, ...selected.includedPublicationIds],
    limitations: selected.limitations,
  };
}

export function calculatePointwiseDeviation(input: {
  observed: number | null;
  baseline: number | null;
  observedAvailability?: string;
  compatibility: ReturnType<typeof validateMetricCompatibility>;
}): RetentionCalculationResult<number> {
  if (!input.compatibility.compatible) {
    return { status: 'incompatible', reasons: input.compatibility.reasons };
  }
  if (
    input.observed === null ||
    input.baseline === null ||
    !Number.isFinite(input.observed) ||
    !Number.isFinite(input.baseline) ||
    (input.observedAvailability && input.observedAvailability !== 'available')
  ) {
    return {
      status: 'insufficient-data',
      reasons: [
        'Pointwise deviation requires finite available observed and baseline measurements at t.',
      ],
    };
  }

  return {
    status: 'ok',
    value: Number((input.observed - input.baseline).toFixed(1)),
    methodRef: 'analyze.retention.pointwise-deviation@v15',
    evidenceRefs: [],
    limitations: [
      'Pointwise difference at inspection timestamp t; distinct from within-interval change.',
    ],
  };
}

export function calculateIntervalChange(input: {
  startValue: number | null;
  endValue: number | null;
}): RetentionCalculationResult<number> {
  if (
    input.startValue === null ||
    input.endValue === null ||
    !Number.isFinite(input.startValue) ||
    !Number.isFinite(input.endValue)
  ) {
    return {
      status: 'insufficient-data',
      reasons: ['Within-interval change requires valid start and end boundary measurements.'],
    };
  }
  return {
    status: 'ok',
    value: Number((input.endValue - input.startValue).toFixed(1)),
    methodRef: 'analyze.retention.interval-change@v15',
    evidenceRefs: [],
    limitations: ['End minus Start within the selected interval.'],
  };
}

export function calculateExcessIntervalChange(input: {
  observedStart: number | null;
  observedEnd: number | null;
  baselineStart: number | null;
  baselineEnd: number | null;
  compatibility: ReturnType<typeof validateMetricCompatibility>;
}): RetentionCalculationResult<{
  observedChange: number;
  baselineChange: number;
  excessChange: number;
}> {
  if (!input.compatibility.compatible) {
    return { status: 'incompatible', reasons: input.compatibility.reasons };
  }
  const obs = calculateIntervalChange({
    startValue: input.observedStart,
    endValue: input.observedEnd,
  });
  const base = calculateIntervalChange({
    startValue: input.baselineStart,
    endValue: input.baselineEnd,
  });
  if (obs.status !== 'ok' || base.status !== 'ok') {
    return {
      status: 'insufficient-data',
      reasons: [
        'Excess interval change requires valid start and end values on both observed and baseline curves.',
      ],
    };
  }
  return {
    status: 'ok',
    value: {
      observedChange: obs.value,
      baselineChange: base.value,
      excessChange: Number((obs.value - base.value).toFixed(1)),
    },
    methodRef: 'analyze.retention.excess-interval-change@v15',
    evidenceRefs: [],
    limitations: [
      'Excess Change = (Observed End − Observed Start) − (Baseline End − Baseline Start).',
    ],
  };
}

export function alignRetentionSeries(input: {
  snapshot: RetentionSnapshot;
  samples: readonly RetentionSample[];
  baseline: RetentionBaselineCurve | undefined;
  mode: RetentionTemporalAlignmentMode;
  segments?: readonly CriticalMomentSegment[];
}): RetentionCalculationResult<
  readonly {
    label: string;
    range: ContentTimeRange;
    observed: number | null;
    baseline: number | null;
    delta: number | null;
    p25Band?: number | null;
    p75Band?: number | null;
    availability: string;
    precisionNote?: string;
  }[]
> {
  if (input.samples.length === 0) {
    return {
      status: 'insufficient-data',
      reasons: ['Observed snapshot contains zero retention samples.'],
    };
  }

  if (!input.baseline) {
    return {
      status: 'ok',
      value: input.samples.map((s) => ({
        label: `${Math.round(s.range.startMs / 1000)}s`,
        range: s.range,
        observed: s.value,
        baseline: null,
        delta: null,
        availability: s.availability,
      })),
      methodRef: `analyze.retention.align.${input.mode}@v15`,
      evidenceRefs: [input.snapshot.id],
      limitations: ['No matched baseline selected; observed series displayed standalone.'],
    };
  }

  const compat = validateMetricCompatibility({
    observedMetricKind: input.snapshot.metricKind,
    observedMetricVersion: input.snapshot.metricDefinitionRef.revisionId,
    observedUnit: input.snapshot.valueUnit,
    baselineMetricKind: input.baseline.metricKind,
    baselineMetricVersion: input.baseline.metricDefinitionRef.revisionId,
    baselineUnit: input.baseline.valueUnit,
  });

  if (!compat.compatible) {
    return { status: 'incompatible', reasons: compat.reasons };
  }

  if (input.mode === 'semantic-segment') {
    if (!input.segments || input.segments.length === 0) {
      return {
        status: 'unmapped',
        reasons: [
          'Semantic-segment comparison requires reviewed Story Intelligence segment labels.',
        ],
      };
    }

    const segRows = input.segments.map((seg) => {
      if (seg.precision === 'missing') {
        return {
          label: seg.label,
          range: seg.range,
          observed: null,
          baseline: null,
          delta: null,
          availability: 'unavailable',
          precisionNote: 'Semantic label missing in Story Intelligence.',
        };
      }
      const obsInSeg = input.samples.filter(
        (s) =>
          s.range.startMs < seg.range.endMs &&
          s.range.endMs > seg.range.startMs &&
          s.value !== null &&
          s.availability === 'available',
      );
      const baseInSeg = input.baseline!.samples.filter(
        (bs) =>
          bs.range.startMs < seg.range.endMs &&
          bs.range.endMs > seg.range.startMs &&
          bs.value !== null,
      );
      const obsMean =
        obsInSeg.length > 0
          ? Number((obsInSeg.reduce((a, b) => a + (b.value ?? 0), 0) / obsInSeg.length).toFixed(1))
          : null;
      const baseMean =
        baseInSeg.length > 0
          ? Number(
              (baseInSeg.reduce((a, b) => a + (b.value ?? 0), 0) / baseInSeg.length).toFixed(1),
            )
          : null;
      return {
        label: seg.label,
        range: seg.range,
        observed: obsMean,
        baseline: baseMean,
        delta:
          obsMean !== null && baseMean !== null ? Number((obsMean - baseMean).toFixed(1)) : null,
        availability: obsMean !== null ? 'available' : 'unavailable',
        precisionNote:
          seg.precision === 'approximate'
            ? 'Approximate semantic boundary alignment.'
            : 'Reviewed Story Intelligence function match.',
      };
    });

    return {
      status: 'ok',
      value: segRows,
      methodRef: 'analyze.retention.align.semantic-segment@v15',
      evidenceRefs: [input.snapshot.id, input.baseline.id],
      limitations: ['Compares equivalent editorial functions across matched cohort segments.'],
    };
  }

  const rows = input.samples.map((s) => {
    const midMs = (s.range.startMs + s.range.endMs) / 2;
    const midRatio = (s.elapsedRatioStart + s.elapsedRatioEnd) / 2;
    const matchedBase =
      input.mode === 'normalized-time'
        ? input.baseline!.samples.find(
            (bs) => midRatio >= bs.elapsedRatioStart && midRatio <= bs.elapsedRatioEnd,
          )
        : input.baseline!.samples.find(
            (bs) => midMs >= bs.range.startMs && midMs <= bs.range.endMs,
          );

    const baseVal = matchedBase?.value ?? null;
    const validObs = s.value !== null && s.availability === 'available' ? s.value : null;
    const delta =
      validObs !== null && baseVal !== null && input.baseline!.validity !== 'insufficient-data'
        ? Number((validObs - baseVal).toFixed(1))
        : null;

    return {
      label: `${Math.round(s.range.startMs / 1000)}s`,
      range: s.range,
      observed: validObs,
      baseline: baseVal,
      delta,
      p25Band: matchedBase?.p25Band ?? null,
      p75Band: matchedBase?.p75Band ?? null,
      availability: s.availability,
    };
  });

  return {
    status: 'ok',
    value: rows,
    methodRef: `analyze.retention.align.${input.mode}@v15`,
    evidenceRefs: [input.snapshot.id, input.baseline.id],
    limitations: ['Missing observed bins remain null gaps and are never interpolated.'],
  };
}

export function buildRetentionComparisonForRange(input: {
  id: ID;
  snapshot: RetentionSnapshot;
  samples: readonly RetentionSample[];
  baseline: RetentionBaselineCurve | undefined;
  range: ContentTimeRange;
  focusMs: number;
  alignmentMode: RetentionTemporalAlignmentMode;
}): RetentionComparison {
  if (!input.baseline) {
    return {
      id: input.id,
      observedSnapshotRef: { entityId: input.snapshot.id, revisionId: input.snapshot.revisionId },
      baselineRef: { entityId: 'none', revisionId: 'none' },
      range: input.range,
      focusMs: input.focusMs,
      alignmentMode: input.alignmentMode,
      unit: 'percentage-point',
      observedAtFocus: null,
      baselineAtFocus: null,
      pointwiseDeviation: null,
      observedIntervalChange: null,
      baselineIntervalChange: null,
      excessIntervalChange: null,
      coverageRatio: evaluateObservationCoverage(input.samples, input.range).coverageRatio,
      status: 'insufficient-data',
      methodRef: { entityId: 'analyze.retention.comparison', revisionId: 'v15' },
      limitations: ['Matched baseline unavailable.'],
    };
  }

  const compat = validateMetricCompatibility({
    observedMetricKind: input.snapshot.metricKind,
    observedMetricVersion: input.snapshot.metricDefinitionRef.revisionId,
    observedUnit: input.snapshot.valueUnit,
    baselineMetricKind: input.baseline.metricKind,
    baselineMetricVersion: input.baseline.metricDefinitionRef.revisionId,
    baselineUnit: input.baseline.valueUnit,
  });

  const cov = evaluateObservationCoverage(input.samples, input.range);

  if (!compat.compatible || input.baseline.validity === 'incompatible') {
    return {
      id: input.id,
      observedSnapshotRef: { entityId: input.snapshot.id, revisionId: input.snapshot.revisionId },
      baselineRef: { entityId: input.baseline.id, revisionId: input.baseline.revisionId },
      range: input.range,
      focusMs: input.focusMs,
      alignmentMode: input.alignmentMode,
      unit: compat.unit,
      observedAtFocus: null,
      baselineAtFocus: null,
      pointwiseDeviation: null,
      observedIntervalChange: null,
      baselineIntervalChange: null,
      excessIntervalChange: null,
      coverageRatio: cov.coverageRatio,
      status: 'incompatible',
      methodRef: { entityId: 'analyze.retention.comparison', revisionId: 'v15' },
      limitations: [...compat.reasons, ...input.baseline.limitations],
    };
  }

  if (
    input.baseline.validity === 'insufficient-data' ||
    input.baseline.sampleSize < input.baseline.minimumRequiredSample ||
    cov.validBinCount === 0
  ) {
    return {
      id: input.id,
      observedSnapshotRef: { entityId: input.snapshot.id, revisionId: input.snapshot.revisionId },
      baselineRef: { entityId: input.baseline.id, revisionId: input.baseline.revisionId },
      range: input.range,
      focusMs: input.focusMs,
      alignmentMode: input.alignmentMode,
      unit: compat.unit,
      observedAtFocus: null,
      baselineAtFocus: null,
      pointwiseDeviation: null,
      observedIntervalChange: null,
      baselineIntervalChange: null,
      excessIntervalChange: null,
      coverageRatio: cov.coverageRatio,
      status: 'insufficient-data',
      methodRef: { entityId: 'analyze.retention.comparison', revisionId: 'v15' },
      limitations: [
        `Insufficient baseline sample (${input.baseline.sampleSize}/${input.baseline.minimumRequiredSample}) or missing observed interval.`,
      ],
    };
  }

  const focusSample =
    input.samples.find((s) => input.focusMs >= s.range.startMs && input.focusMs < s.range.endMs) ??
    input.samples.find(
      (s) => s.range.startMs < input.range.endMs && s.range.endMs > input.range.startMs,
    );

  const focusBase = focusSample
    ? input.baseline.samples.find(
        (bs) =>
          (focusSample.range.startMs + focusSample.range.endMs) / 2 >= bs.range.startMs &&
          (focusSample.range.startMs + focusSample.range.endMs) / 2 <= bs.range.endMs,
      )
    : undefined;

  const obsAtFocus =
    focusSample && focusSample.value !== null && focusSample.availability === 'available'
      ? focusSample.value
      : null;
  const baseAtFocus = focusBase?.value ?? null;

  const pw = calculatePointwiseDeviation({
    observed: obsAtFocus,
    baseline: baseAtFocus,
    observedAvailability: focusSample?.availability,
    compatibility: compat,
  });

  const intervalObs = input.samples.filter(
    (s) =>
      s.range.startMs < input.range.endMs &&
      s.range.endMs > input.range.startMs &&
      s.value !== null &&
      s.availability === 'available',
  );
  const intervalBase = input.baseline.samples.filter(
    (bs) =>
      bs.range.startMs < input.range.endMs &&
      bs.range.endMs > input.range.startMs &&
      bs.value !== null,
  );

  const obsStart = intervalObs[0]?.value ?? null;
  const obsEnd = intervalObs.length > 1 ? intervalObs[intervalObs.length - 1].value : null;
  const baseStart = intervalBase[0]?.value ?? null;
  const baseEnd = intervalBase.length > 1 ? intervalBase[intervalBase.length - 1].value : null;

  const excess = calculateExcessIntervalChange({
    observedStart: obsStart,
    observedEnd: obsEnd,
    baselineStart: baseStart,
    baselineEnd: baseEnd,
    compatibility: compat,
  });

  return {
    id: input.id,
    observedSnapshotRef: { entityId: input.snapshot.id, revisionId: input.snapshot.revisionId },
    baselineRef: { entityId: input.baseline.id, revisionId: input.baseline.revisionId },
    range: input.range,
    focusMs: input.focusMs,
    alignmentMode: input.alignmentMode,
    unit: compat.unit,
    observedAtFocus: obsAtFocus,
    baselineAtFocus: baseAtFocus,
    pointwiseDeviation: pw.status === 'ok' ? pw.value : null,
    observedIntervalChange: excess.status === 'ok' ? excess.value.observedChange : null,
    baselineIntervalChange: excess.status === 'ok' ? excess.value.baselineChange : null,
    excessIntervalChange: excess.status === 'ok' ? excess.value.excessChange : null,
    coverageRatio: cov.coverageRatio,
    status:
      input.baseline.validity === 'limited' || cov.coverageRatio < 1 ? 'limited' : 'comparable',
    methodRef: { entityId: 'analyze.retention.comparison', revisionId: 'v15' },
    limitations: input.baseline.limitations,
  };
}

export function calculateSegmentDeficit(input: {
  observed: number | null;
  baseline: number | null;
  durationMs: number;
}): number | null {
  if (
    input.observed === null ||
    input.baseline === null ||
    !Number.isFinite(input.observed) ||
    !Number.isFinite(input.baseline) ||
    input.durationMs <= 0
  ) {
    return null;
  }
  const gapPp = Math.max(input.baseline - input.observed, 0);
  return Number((gapPp * (input.durationMs / 1000)).toFixed(1));
}

// Section 17.8: Retention Loss Budget in percentage-point seconds, NEVER double-counting overlapping events!
export function calculateNegativeGapArea(input: {
  snapshot: RetentionSnapshot;
  samples: readonly RetentionSample[];
  baseline: RetentionBaselineCurve | undefined;
  candidateRanges?: readonly ContentTimeRange[];
}): RetentionCalculationResult<{
  negativeGapPpSeconds: number;
  validCoverageSeconds: number;
  averageDeficitPp: number;
  unit: 'percentage-point-seconds';
}> {
  if (!input.baseline) {
    return {
      status: 'insufficient-data',
      reasons: ['Retention Loss Budget requires a valid baseline curve.'],
    };
  }

  const compat = validateMetricCompatibility({
    observedMetricKind: input.snapshot.metricKind,
    observedMetricVersion: input.snapshot.metricDefinitionRef.revisionId,
    observedUnit: input.snapshot.valueUnit,
    baselineMetricKind: input.baseline.metricKind,
    baselineMetricVersion: input.baseline.metricDefinitionRef.revisionId,
    baselineUnit: input.baseline.valueUnit,
  });

  if (!compat.compatible || compat.unit !== 'percentage-point') {
    return {
      status: 'incompatible',
      reasons: [
        'Retention Loss Budget in pp·seconds requires compatible percentage-based observed and baseline curves.',
      ],
    };
  }

  // Merge candidate ranges if supplied so overlapping events NEVER double-count deficit!
  let mergedFilter: ContentTimeRange[] | null = null;
  if (input.candidateRanges && input.candidateRanges.length > 0) {
    const sorted = [...input.candidateRanges]
      .filter((r) => r.endMs > r.startMs)
      .sort((a, b) => a.startMs - b.startMs);
    mergedFilter = [];
    for (const r of sorted) {
      const last = mergedFilter[mergedFilter.length - 1];
      if (!last || r.startMs > last.endMs) {
        mergedFilter.push({ ...r });
      } else {
        last.endMs = Math.max(last.endMs, r.endMs);
      }
    }
  }

  let totalPpSec = 0;
  let validSec = 0;

  for (const s of input.samples) {
    if (s.value === null || s.availability !== 'available') continue;
    const midMs = (s.range.startMs + s.range.endMs) / 2;
    const baseSample = input.baseline.samples.find(
      (bs) => midMs >= bs.range.startMs && midMs <= bs.range.endMs,
    );
    if (!baseSample || baseSample.value === null) continue;

    const activeWindows = mergedFilter
      ? mergedFilter
          .map((mf) => ({
            startMs: Math.max(s.range.startMs, mf.startMs),
            endMs: Math.min(s.range.endMs, mf.endMs),
          }))
          .filter((w) => w.endMs > w.startMs)
      : [s.range];

    for (const w of activeWindows) {
      const sec = (w.endMs - w.startMs) / 1000;
      validSec += sec;
      totalPpSec += Math.max(baseSample.value - s.value, 0) * sec;
    }
  }

  if (validSec === 0) {
    return {
      status: 'insufficient-data',
      reasons: ['Zero valid overlapping observed/baseline seconds for Loss Budget calculation.'],
    };
  }

  return {
    status: 'ok',
    value: {
      negativeGapPpSeconds: Number(totalPpSec.toFixed(1)),
      validCoverageSeconds: Number(validSec.toFixed(1)),
      averageDeficitPp: Number((totalPpSec / validSec).toFixed(2)),
      unit: 'percentage-point-seconds',
    },
    methodRef: 'analyze.retention.negative-gap-area@v15',
    evidenceRefs: [input.snapshot.id, input.baseline.id],
    limitations: [
      'Expressed strictly in percentage-point seconds (never equated to lost unique viewers, watch-hours, or revenue). Overlapping event windows are merged once.',
    ],
  };
}

export function computeRetentionCurveFingerprint(
  snapshot: RetentionSnapshot,
  samples: readonly RetentionSample[],
): RetentionCurveFingerprint {
  const valid = samples.filter((s) => s.value !== null && s.availability === 'available');
  if (valid.length === 0) {
    return {
      snapshotId: snapshot.id,
      initialLevelPct: null,
      openingDeclinePp: null,
      steepestSegmentSlopePpPerMin: null,
      localPeakCount: 0,
      maxReplayPeakPct: null,
      plateauDurationSec: 0,
      recoveryCount: 0,
      endingRetentionPct: null,
      summary: 'No valid retention samples available for curve shape characterization.',
    };
  }

  const initialLevelPct = valid[0].value!;
  const within60s = valid.filter((s) => s.range.endMs <= 90_000);
  const openingDeclinePp =
    within60s.length > 1
      ? Number((within60s[0].value! - within60s[within60s.length - 1].value!).toFixed(1))
      : 0;

  let steepestSlope = 0;
  let localPeakCount = 0;
  let maxReplayPeak: number | null = null;
  let plateauMs = 0;
  let recoveryCount = 0;

  for (let i = 1; i < valid.length; i++) {
    const prev = valid[i - 1];
    const cur = valid[i];
    const diff = cur.value! - prev.value!;
    const mins = Math.max(0.1, (cur.range.endMs - prev.range.startMs) / 60_000);
    const slope = diff / mins;
    if (slope < steepestSlope) steepestSlope = slope;
    if (diff >= 3.0 && cur.value! <= 100) recoveryCount++;
    if (Math.abs(diff) <= 2.5) plateauMs += cur.range.endMs - cur.range.startMs;
    if (cur.value! > 100) {
      localPeakCount++;
      maxReplayPeak = Math.max(maxReplayPeak ?? 0, cur.value!);
    }
  }

  const endingRetentionPct = valid[valid.length - 1].value!;

  return {
    snapshotId: snapshot.id,
    initialLevelPct,
    openingDeclinePp,
    steepestSegmentSlopePpPerMin: Number(steepestSlope.toFixed(1)),
    localPeakCount,
    maxReplayPeakPct: maxReplayPeak,
    plateauDurationSec: Math.round(plateauMs / 1000),
    recoveryCount,
    endingRetentionPct,
    summary: `Initial ${initialLevelPct}%, opening shift −${openingDeclinePp} pp, ${recoveryCount} recovery interval(s), ${Math.round(plateauMs / 1000)}s stable plateau, closing ${endingRetentionPct}%. (Measured curve geometry only — not psychological friction.)`,
  };
}

export function evaluateCohortDivergence(
  cohorts: readonly CohortRetentionCurve[],
  snapshot: RetentionSnapshot,
): RetentionCalculationResult<
  readonly {
    cohortA: string;
    cohortB: string;
    dimension: string;
    maxDivergencePp: number;
    maxDivergenceRange: ContentTimeRange;
  }[]
> {
  const compatible = cohorts.filter(
    (c) =>
      c.snapshotRef.entityId === snapshot.id &&
      c.filterCompatible &&
      c.availability === 'available' &&
      c.metricDefinitionRef.revisionId === snapshot.metricDefinitionRef.revisionId,
  );
  if (compatible.length < 2) {
    return {
      status: 'insufficient-data',
      reasons: [
        'At least two filter-compatible aggregate cohorts are required for divergence comparison.',
      ],
    };
  }

  const pairs: {
    cohortA: string;
    cohortB: string;
    dimension: string;
    maxDivergencePp: number;
    maxDivergenceRange: ContentTimeRange;
  }[] = [];

  for (let i = 0; i < compatible.length; i++) {
    for (let j = i + 1; j < compatible.length; j++) {
      const a = compatible[i];
      const b = compatible[j];
      if (a.cohortDimension !== b.cohortDimension) continue;
      let maxDiv = 0;
      let maxRange: ContentTimeRange = { startMs: 0, endMs: 0 };
      for (const sa of a.samples) {
        const sb = b.samples.find(
          (x) => x.range.startMs === sa.range.startMs && x.range.endMs === sa.range.endMs,
        );
        if (sa.value === null || !sb || sb.value === null) continue;
        const div = Math.abs(sa.value - sb.value);
        if (div > maxDiv) {
          maxDiv = Number(div.toFixed(1));
          maxRange = sa.range;
        }
      }
      pairs.push({
        cohortA: a.cohortLabel,
        cohortB: b.cohortLabel,
        dimension: a.cohortDimension,
        maxDivergencePp: maxDiv,
        maxDivergenceRange: maxRange,
      });
    }
  }

  return {
    status: 'ok',
    value: pairs,
    methodRef: 'analyze.retention.cohort-divergence@v15',
    evidenceRefs: compatible.map((c) => c.id),
    limitations: ['Aggregate cohort comparison only; zero individual viewer tracking.'],
  };
}

// ============================================================================
// 5. FRICTION DIAGNOSTICS, EVIDENCE QUALITY & DIAGNOSTIC DIFF (Sections 14, 15, 17.10)
// ============================================================================

export function validateDiagnosticEvidence(
  evidence: readonly DiagnosticEvidence[],
  eventId: ID,
): {
  supporting: readonly DiagnosticEvidence[];
  challenging: readonly DiagnosticEvidence[];
  contextual: readonly DiagnosticEvidence[];
} {
  const scoped = evidence.filter((e) => e.eventId === eventId);
  return {
    supporting: scoped.filter((e) => e.direction === 'supports'),
    challenging: scoped.filter((e) => e.direction === 'challenges'),
    contextual: scoped.filter((e) => e.direction === 'context-only'),
  };
}

export function evaluateFrictionHypotheses(
  hypotheses: readonly FrictionHypothesis[],
  eventId: ID,
): {
  scopedHypotheses: readonly FrictionHypothesis[];
  hasCompetingExplanations: boolean;
  hasContradictorySignals: boolean;
  anyClaimsCausalityError: boolean;
} {
  const scoped = hypotheses.filter((h) => h.eventId === eventId);
  return {
    scopedHypotheses: scoped,
    hasCompetingExplanations: scoped.length > 1,
    hasContradictorySignals: scoped.some(
      (h) => h.contradictingEvidenceIds.length > 0 || h.evidenceStatus === 'contradictory-signals',
    ),
    anyClaimsCausalityError: scoped.some((h) => h.causalityEstablished !== false),
  };
}

export function buildFrictionFingerprint(input: {
  id: ID;
  event: RetentionEvent;
  hypotheses: readonly FrictionHypothesis[];
  evidence: readonly DiagnosticEvidence[];
  unmeasuredDimensions?: Readonly<Record<FrictionDimension, string>>;
  heuristicIndexByDimension?: Readonly<Partial<Record<FrictionDimension, number>>>;
}): FrictionFingerprint {
  const scopedHyp = input.hypotheses.filter((h) => h.eventId === input.event.id);

  const dimensions = ALL_FRICTION_DIMENSIONS.map((dim) => {
    const dimHyps = scopedHyp.filter((h) => h.dimension === dim);
    const unmeasuredReason = input.unmeasuredDimensions?.[dim];

    if (unmeasuredReason && dimHyps.length === 0) {
      return {
        dimension: dim,
        observedSignal: 'Telemetry unavailable / not measured',
        proposedExplanation: unmeasuredReason,
        evidenceStatus: 'not-measured' as FrictionEvidenceStatus,
        hypothesisIds: [],
        supportingRefs: [],
        contradictoryRefs: [],
        missingMeasurements: [unmeasuredReason],
        applicableRange: input.event.range,
        // Critical Rule (Section 14.2 & 18.10): Missing evidence NEVER defaults to a friction score of 0!
        diagnosticIndex: undefined,
        reviewStatus: 'proposed' as const,
        limitations: [
          'Unmeasured dimension; excluded from numeric heuristic indices (never defaulted to 0).',
        ],
      };
    }

    if (dimHyps.length === 0) {
      return {
        dimension: dim,
        observedSignal: 'No diagnostic signal registered for interval',
        proposedExplanation: 'Not assessed for this retention event.',
        evidenceStatus: 'not-assessed' as FrictionEvidenceStatus,
        hypothesisIds: [],
        supportingRefs: [],
        contradictoryRefs: [],
        missingMeasurements: [],
        applicableRange: input.event.range,
        diagnosticIndex: undefined,
        reviewStatus: 'proposed' as const,
        limitations: ['Not assessed.'],
      };
    }

    const primary = dimHyps[0];
    const sup = [...new Set(dimHyps.flatMap((h) => h.supportingEvidenceIds))];
    const con = [...new Set(dimHyps.flatMap((h) => h.contradictingEvidenceIds))];
    const miss = [...new Set(dimHyps.flatMap((h) => h.missingMeasurements))];
    const heuristicIdx = input.heuristicIndexByDimension?.[dim];

    return {
      dimension: dim,
      observedSignal:
        sup.length > 0
          ? `${sup.length} supporting reference(s)${con.length > 0 ? `, ${con.length} challenging` : ''}`
          : 'Contextual alignment only',
      proposedExplanation: primary.statement,
      evidenceStatus: primary.evidenceStatus,
      hypothesisIds: dimHyps.map((h) => h.id),
      supportingRefs: sup,
      contradictoryRefs: con,
      missingMeasurements: miss,
      applicableRange: input.event.range,
      diagnosticIndex: heuristicIdx,
      calculationMethodRef:
        heuristicIdx !== undefined
          ? { entityId: 'analyze.friction.synthetic-heuristic-index', revisionId: 'v15' }
          : undefined,
      reviewStatus: primary.reviewStatus,
      limitations: [
        'Diagnostic hypothesis index only — never a causal probability or psychological state measurement.',
      ],
    };
  });

  return {
    id: input.id,
    eventId: input.event.id,
    dimensions,
    diagnosticOnly: true,
    disclaimer:
      'Friction Fingerprint organizes competing diagnostic hypotheses from aligned creative context. Unmeasured dimensions remain unassessed (never 0), and heuristic indices never establish causation.',
  };
}

export function evaluateEvidenceQualityDimensions(input: {
  snapshot: RetentionSnapshot | undefined;
  comparison: RetentionComparison | undefined;
  bindingState: RevisionBindingState;
  evidence: readonly DiagnosticEvidence[];
  hypotheses: readonly FrictionHypothesis[];
  event: RetentionEvent | undefined;
}): {
  measurementEvidenceLabel: 'Strong' | 'Moderate' | 'Limited';
  explanatoryEvidenceLabel: 'Hypothesis Only (Experiment Required)' | 'Contested' | 'Unassessed';
  dimensions: readonly {
    label: string;
    state: 'verified' | 'partial' | 'warning' | 'missing';
    detail: string;
  }[];
} {
  const supCount = input.evidence.filter((e) => e.direction === 'supports').length;
  const chalCount = input.evidence.filter((e) => e.direction === 'challenges').length;

  const dimensions: {
    label: string;
    state: 'verified' | 'partial' | 'warning' | 'missing';
    detail: string;
  }[] = [
    {
      label: 'Metric Provenance',
      state: input.snapshot ? 'verified' : 'missing',
      detail: input.snapshot
        ? `${input.snapshot.metricDefinitionRef.entityId}@${input.snapshot.metricDefinitionRef.revisionId} (${input.snapshot.origin})`
        : 'Missing snapshot',
    },
    {
      label: 'Observation Completeness',
      state: !input.comparison
        ? 'missing'
        : input.comparison.coverageRatio >= 0.99
          ? 'verified'
          : input.comparison.coverageRatio > 0
            ? 'partial'
            : 'missing',
      detail: input.comparison
        ? `${Math.round(input.comparison.coverageRatio * 100)}% interval sample coverage`
        : 'Not evaluated',
    },
    {
      label: 'Baseline Comparability',
      state:
        input.comparison?.status === 'comparable'
          ? 'verified'
          : input.comparison?.status === 'limited'
            ? 'partial'
            : 'warning',
      detail: input.comparison ? `Status: ${input.comparison.status}` : 'No baseline',
    },
    {
      label: 'Temporal Alignment',
      state:
        input.bindingState === 'verified'
          ? 'verified'
          : input.bindingState === 'partially-mapped' ||
              input.bindingState === 'approximate-alignment'
            ? 'partial'
            : 'warning',
      detail: `Binding: ${input.bindingState}`,
    },
    {
      label: 'Supporting Evidence',
      state: supCount >= 2 ? 'verified' : supCount === 1 ? 'partial' : 'warning',
      detail: `${supCount} source-linked supporting item(s)`,
    },
    {
      label: 'Contradictory Evidence',
      state: chalCount > 0 ? 'partial' : 'verified',
      detail:
        chalCount > 0
          ? `${chalCount} challenging signal(s) preserved`
          : '0 contradictory items recorded',
    },
    {
      label: 'Confounder & Telemetry Coverage',
      state: 'warning',
      detail: 'Playback buffer QoE & traffic-mix shifts remain unmeasured/observational',
    },
    {
      label: 'Human Review State',
      state: input.event?.reviewStatus === 'reviewed' ? 'verified' : 'partial',
      detail: `Status: ${input.event?.reviewStatus ?? 'proposed'}`,
    },
  ];

  const measurementEvidenceLabel =
    input.snapshot &&
    input.comparison?.status === 'comparable' &&
    input.comparison.coverageRatio >= 0.99
      ? 'Strong'
      : input.snapshot
        ? 'Moderate'
        : 'Limited';

  const explanatoryEvidenceLabel =
    input.hypotheses.length === 0
      ? 'Unassessed'
      : chalCount > 0
        ? 'Contested'
        : 'Hypothesis Only (Experiment Required)';

  return {
    measurementEvidenceLabel,
    explanatoryEvidenceLabel,
    dimensions,
  };
}

export function compareDiagnosticRevisions(
  older: RetentionFinding,
  newer: RetentionFinding,
): {
  changedFields: readonly string[];
  addedHypotheses: readonly ID[];
  removedHypotheses: readonly ID[];
  addedEvidence: readonly ID[];
  statusTransition: string;
  baselineChanged: boolean;
  mappingStateChanged: boolean;
  actionChanged: boolean;
} {
  const changedFields: string[] = [];
  if (older.observation !== newer.observation) changedFields.push('observation');
  if (older.interpretation !== newer.interpretation) changedFields.push('interpretation');
  if (older.status !== newer.status) changedFields.push('status');
  if (older.mappingState !== newer.mappingState) changedFields.push('mappingState');
  if (older.baselineRef?.entityId !== newer.baselineRef?.entityId)
    changedFields.push('baselineRef');
  if (older.proposedInvestigation !== newer.proposedInvestigation) {
    changedFields.push('proposedInvestigation');
  }
  if (older.alternativeExplanations.join('|') !== newer.alternativeExplanations.join('|')) {
    changedFields.push('alternativeExplanations');
  }

  return {
    changedFields,
    addedHypotheses: newer.hypothesisIds.filter((id) => !older.hypothesisIds.includes(id)),
    removedHypotheses: older.hypothesisIds.filter((id) => !newer.hypothesisIds.includes(id)),
    addedEvidence: newer.diagnosticEvidenceIds.filter(
      (id) => !older.diagnosticEvidenceIds.includes(id),
    ),
    statusTransition: `${older.status} → ${newer.status}`,
    baselineChanged: older.baselineRef?.entityId !== newer.baselineRef?.entityId,
    mappingStateChanged: older.mappingState !== newer.mappingState,
    actionChanged: older.actionProposalId !== newer.actionProposalId,
  };
}

// ============================================================================
// 6. PREDICTION-TO-REALITY CALIBRATION ENGINE (Section 16)
// ============================================================================

export function validatePredictionEligibility(input: {
  prediction: HistoricalPredictionRecord | undefined;
  snapshot: RetentionSnapshot;
  bindingState: RevisionBindingState;
}): { eligible: boolean; outcomeIfIneligible?: CalibrationOutcome; reasons: readonly string[] } {
  if (!input.prediction) {
    return {
      eligible: false,
      outcomeIfIneligible: 'prediction-unavailable',
      reasons: ['No pre-publish prediction registered for this semantic segment.'],
    };
  }

  const p = input.prediction;
  const reasons: string[] = [];

  if (
    p.workspaceId !== input.snapshot.workspaceId ||
    p.publicationId !== input.snapshot.publicationId
  ) {
    reasons.push('Prediction workspace or publication mismatches evaluated snapshot.');
  }

  if (
    p.publishedArtifactRef.entityId !== input.snapshot.publishedArtifactRef.entityId ||
    p.publishedArtifactRef.revisionId !== input.snapshot.publishedArtifactRef.revisionId
  ) {
    reasons.push(
      `Prediction targets artifact ${p.publishedArtifactRef.revisionId}, whereas snapshot evaluates ${input.snapshot.publishedArtifactRef.revisionId}.`,
    );
  }

  if (input.bindingState === 'revision-mismatch' || input.bindingState === 'unmapped') {
    reasons.push(
      `Published revision binding is "${input.bindingState}"; segment alignment unavailable.`,
    );
  }

  if (
    p.unit !== 'percentage-point' ||
    !PERCENT_COMPATIBLE_KINDS.includes(input.snapshot.metricKind) ||
    p.metricDefinitionRef.revisionId !== input.snapshot.metricDefinitionRef.revisionId
  ) {
    reasons.push(
      `Incompatible prediction metric/unit (${p.metricDefinitionRef.entityId}@${p.metricDefinitionRef.revisionId}, ${p.unit}) vs snapshot (${input.snapshot.metricDefinitionRef.entityId}@${input.snapshot.metricDefinitionRef.revisionId}).`,
    );
  }

  // Critical Rule (Section 16.2): Prediction timestamp MUST precede evaluated outcome timestamp!
  const predMs = Date.parse(p.predictedAt);
  const obsEndMs = Date.parse(input.snapshot.observationEnd);
  if (!Number.isFinite(predMs) || !Number.isFinite(obsEndMs) || predMs >= obsEndMs) {
    reasons.push(
      `Post-outcome prediction rejected: prediction timestamp (${p.predictedAt}) is not strictly prior to outcome observation (${input.snapshot.observationEnd}).`,
    );
  }

  return {
    eligible: reasons.length === 0,
    outcomeIfIneligible: reasons.length > 0 ? 'not-comparable' : undefined,
    reasons,
  };
}

export function calculatePredictionError(input: {
  predictedLossPp: number | null;
  observedLossPp: number | null;
}): RetentionCalculationResult<number> {
  if (
    input.predictedLossPp === null ||
    input.observedLossPp === null ||
    !Number.isFinite(input.predictedLossPp) ||
    !Number.isFinite(input.observedLossPp)
  ) {
    return {
      status: 'insufficient-data',
      reasons: [
        'Prediction error requires finite percentage-point predicted and observed loss values.',
      ],
    };
  }
  // Section 16.3: Prediction Error = Observed Loss − Predicted Loss
  return {
    status: 'ok',
    value: Number((input.observedLossPp - input.predictedLossPp).toFixed(1)),
    methodRef: 'analyze.retention.prediction-error-pp@v15',
    evidenceRefs: [],
    limitations: [
      'Signed error = Observed Loss − Predicted Loss (negative means prediction overestimated loss).',
    ],
  };
}

export function classifyCalibrationOutcome(input: {
  prediction: HistoricalPredictionRecord | undefined;
  snapshot: RetentionSnapshot;
  bindingState: RevisionBindingState;
  observedLossPp: number | null;
  tolerancePp: number;
  eventThresholdPp: number;
  completeCoveragePolicy?: boolean;
}): {
  outcome: CalibrationOutcome;
  predictionErrorPp: number | null;
  reasons: readonly string[];
} {
  if (!input.prediction || input.prediction.predictedLossPp === null) {
    if (
      input.completeCoveragePolicy &&
      input.observedLossPp !== null &&
      input.observedLossPp >= input.eventThresholdPp
    ) {
      return {
        outcome: 'missed-event',
        predictionErrorPp: null,
        reasons: [
          'Complete prediction-coverage policy active and unpredicted loss exceeded event threshold.',
        ],
      };
    }
    return {
      outcome: 'prediction-unavailable',
      predictionErrorPp: null,
      reasons: [
        'No pre-publish prediction recorded; missing predictions are not classified as missed events without complete coverage policy.',
      ],
    };
  }

  const elig = validatePredictionEligibility({
    prediction: input.prediction,
    snapshot: input.snapshot,
    bindingState: input.bindingState,
  });
  if (!elig.eligible) {
    return {
      outcome: elig.outcomeIfIneligible ?? 'not-comparable',
      predictionErrorPp: null,
      reasons: elig.reasons,
    };
  }

  if (input.observedLossPp === null || !Number.isFinite(input.observedLossPp)) {
    return {
      outcome: 'observation-unavailable',
      predictionErrorPp: null,
      reasons: ['Observed loss measurement is unavailable for target segment.'],
    };
  }

  const errRes = calculatePredictionError({
    predictedLossPp: input.prediction.predictedLossPp,
    observedLossPp: input.observedLossPp,
  });
  if (errRes.status !== 'ok') {
    return { outcome: 'not-comparable', predictionErrorPp: null, reasons: errRes.reasons };
  }

  const err = errRes.value;
  const pred = input.prediction.predictedLossPp;
  const obs = input.observedLossPp;

  if (pred >= input.eventThresholdPp && obs < input.tolerancePp) {
    return {
      outcome: 'false-alarm',
      predictionErrorPp: err,
      reasons: [
        `Predicted high-risk loss (${pred} pp), but observed loss (${obs} pp) remained minimal.`,
      ],
    };
  }
  if (pred < input.tolerancePp && obs >= input.eventThresholdPp) {
    return {
      outcome: 'missed-event',
      predictionErrorPp: err,
      reasons: [`Predicted low loss (${pred} pp), but observed significant loss (${obs} pp).`],
    };
  }
  if (Math.abs(err) <= input.tolerancePp) {
    return {
      outcome: 'within-tolerance',
      predictionErrorPp: err,
      reasons: [
        `Signed error (${err >= 0 ? '+' : ''}${err} pp) is within ±${input.tolerancePp} pp policy tolerance (single segment — not proof of general model accuracy).`,
      ],
    };
  }
  if (err > input.tolerancePp) {
    return {
      outcome: 'underestimated-risk',
      predictionErrorPp: err,
      reasons: [`Observed loss exceeded predicted loss by +${err} pp.`],
    };
  }
  return {
    outcome: 'overestimated-risk',
    predictionErrorPp: err,
    reasons: [
      `Prediction overestimated observed loss by ${Math.abs(err).toFixed(1)} pp (${err} pp signed error).`,
    ],
  };
}

// ============================================================================
// 7. DATA INTEGRITY MONITOR & EVIDENCE-TO-ACTION BRIDGE (Sections 17.9 & 23)
// ============================================================================

export function monitorRetentionDataIntegrity(input: {
  workspaceId: ID;
  publication: PublicationRef | undefined;
  snapshot: RetentionSnapshot | undefined;
  samples: readonly RetentionSample[];
  binding: PublishedRevisionBinding | undefined;
  baseline: RetentionBaselineCurve | undefined;
  cohorts: readonly CohortRetentionCurve[];
}): readonly RetentionIntegrityIssue[] {
  const issues: RetentionIntegrityIssue[] = [];
  if (!input.publication || !input.snapshot) return issues;

  const snapVal = validateRetentionSnapshot(input.snapshot, input.publication);
  for (const err of snapVal.errors) {
    issues.push({
      id: `ri-snap-${input.snapshot.id}-${issues.length}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: err.includes('Cross-workspace')
        ? 'cross-workspace-violation'
        : err.includes('duration')
          ? 'invalid-duration'
          : 'revision-mismatch',
      severity: 'blocking',
      summary: err,
      impact: 'Blocks comparative attribution and cross-module handoffs.',
    });
  }

  const sampleVal = validateRetentionSamples(
    input.samples,
    input.snapshot,
    input.publication.durationMs ?? 0,
  );
  if (sampleVal.duplicateBinIds.length > 0) {
    issues.push({
      id: `ri-dup-${input.snapshot.id}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: 'duplicate-bins',
      severity: 'blocking',
      summary: `${sampleVal.duplicateBinIds.length} duplicate retention measurement bin(s) detected.`,
      impact: 'Prevents area integration until deduplicated.',
    });
  }
  if (sampleVal.overlappingBinIds.length > 0) {
    issues.push({
      id: `ri-ovl-${input.snapshot.id}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: 'overlapping-bins',
      severity: 'warning',
      summary: `${sampleVal.overlappingBinIds.length} overlapping measurement bin(s) detected (${sampleVal.overlappingBinIds.join(', ')}).`,
      impact: 'Loss budget merges overlapping ranges to prevent double-counting.',
    });
  }
  if (sampleVal.missingBinCount > 0) {
    issues.push({
      id: `ri-gap-${input.snapshot.id}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: 'missing-intervals',
      severity: 'info',
      summary: `${sampleVal.missingBinCount} missing retention bin(s) preserved as explicit uninterpolated gap(s).`,
      impact: 'Pointwise deltas are omitted inside missing intervals.',
    });
  }

  const revVal = validatePublishedRevision({
    binding: input.binding,
    publication: input.publication,
    expectedWorkspaceId: input.workspaceId,
  });
  if (!revVal.semanticDiagnosticsAllowed) {
    issues.push({
      id: `ri-bind-${input.publication.publicationId}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: 'revision-mismatch',
      severity: 'warning',
      summary: `Published revision binding is "${revVal.effectiveState}".`,
      impact:
        'Raw retention curve remains inspectable; semantic overlays and creative handoffs are disabled.',
    });
  }

  if (input.snapshot.availability === 'stale') {
    issues.push({
      id: `ri-stale-${input.snapshot.id}`,
      workspaceId: input.workspaceId,
      publicationId: input.publication.publicationId,
      snapshotId: input.snapshot.id,
      kind: 'stale-observation',
      severity: 'warning',
      summary: `Retention snapshot "${input.snapshot.id}" is marked stale.`,
      impact: 'Requires renewed snapshot validation prior to Learning promotion.',
    });
  }

  if (input.baseline) {
    const compat = validateMetricCompatibility({
      observedMetricKind: input.snapshot.metricKind,
      observedMetricVersion: input.snapshot.metricDefinitionRef.revisionId,
      observedUnit: input.snapshot.valueUnit,
      baselineMetricKind: input.baseline.metricKind,
      baselineMetricVersion: input.baseline.metricDefinitionRef.revisionId,
      baselineUnit: input.baseline.valueUnit,
    });
    if (
      !compat.compatible ||
      input.baseline.validity === 'incompatible' ||
      input.baseline.validity === 'insufficient-data'
    ) {
      issues.push({
        id: `ri-base-${input.baseline.id}`,
        workspaceId: input.workspaceId,
        publicationId: input.publication.publicationId,
        snapshotId: input.snapshot.id,
        kind: 'baseline-incompatibility',
        severity: 'warning',
        summary:
          compat.reasons[0] ??
          `Baseline "${input.baseline.label}" validity is "${input.baseline.validity}".`,
        impact: 'Delta curve is suppressed for incompatible or under-sampled baselines.',
      });
    }
  }

  for (const c of input.cohorts) {
    if (!c.filterCompatible || c.availability === 'unsupported') {
      issues.push({
        id: `ri-coh-${c.id}`,
        workspaceId: input.workspaceId,
        publicationId: input.publication.publicationId,
        snapshotId: input.snapshot.id,
        kind: 'unsupported-cohort',
        severity: 'info',
        summary: `Cohort "${c.cohortLabel}" is incompatible or unsupported (${c.limitations}).`,
        impact: 'Excluded from Cohort Friction Divergence overlay.',
      });
    }
  }

  return issues;
}

const DESTINATION_HREF_BY_TARGET: Readonly<
  Record<
    | ActionProposal['destinationModule']
    | 'teaching-flow'
    | 'experiments'
    | 'learning'
    | 'ai-system',
    { module: ActionProposal['destinationModule']; href: string }
  >
> = {
  'story-intelligence': {
    module: 'story-intelligence',
    href: '/pre-production/story/narrative-structure',
  },
  'teaching-flow': {
    module: 'story-intelligence',
    href: '/pre-production/story/teaching-flow',
  },
  script: { module: 'script', href: '/pre-production/script' },
  storyboard: { module: 'storyboard', href: '/pre-production/storyboard' },
  studio: { module: 'studio', href: '/studio/review-compare' },
  channels: { module: 'channels', href: '/channels' },
  experiments: { module: 'strategy', href: '/analyze/experiments' },
  learning: { module: 'strategy', href: '/analyze/learning' },
  'ai-system': { module: 'creative-workflows', href: '/ai-system' },
  'series-studio': { module: 'series-studio', href: '/series-studio/episodes' },
  idea: { module: 'idea', href: '/pre-production/ideas' },
  research: { module: 'research', href: '/pre-production/research' },
  'creative-workflows': {
    module: 'creative-workflows',
    href: '/pre-production/creative-workflows/editor',
  },
  strategy: { module: 'strategy', href: '/strategy' },
};

export function prepareRetentionActionProposal(input: {
  id: ID;
  publication: PublicationRef;
  binding: PublishedRevisionBinding | undefined;
  snapshot: RetentionSnapshot;
  event: RetentionEvent;
  hypothesis: FrictionHypothesis | undefined;
  evidencePassportId: ID;
  baselineRef?: { entityId: ID; revisionId: ID };
  destinationKey:
    | 'story-intelligence'
    | 'teaching-flow'
    | 'script'
    | 'storyboard'
    | 'studio'
    | 'channels'
    | 'experiments'
    | 'learning'
    | 'ai-system'
    | 'series-studio';
  targetRef?: { entityId: ID; revisionId: ID };
  currentCanonicalTargetRevisionId?: ID;
  suggestedAction?: string;
}): RetentionCalculationResult<ActionProposal> {
  const revCheck = validatePublishedRevision({
    binding: input.binding,
    publication: input.publication,
    expectedWorkspaceId: input.publication.workspaceId,
  });

  if (!revCheck.handoffAllowed && input.destinationKey !== 'channels') {
    return {
      status: 'unmapped',
      reasons: [
        `Cannot prepare content-time handoff while PublishedRevisionBinding is "${revCheck.effectiveState}". Raw retention remains inspectable, but upstream creative targets cannot be bound safely.`,
      ],
    };
  }

  const dest = DESTINATION_HREF_BY_TARGET[input.destinationKey];
  const isStale =
    Boolean(input.targetRef && input.currentCanonicalTargetRevisionId) &&
    input.targetRef!.revisionId !== input.currentCanonicalTargetRevisionId;

  const startSec = Math.round(input.event.range.startMs / 1000);
  const endSec = Math.round(input.event.range.endMs / 1000);

  const proposal: ActionProposal = {
    id: input.id,
    revisionId: 'ap-v15-rev-1',
    workspaceId: input.publication.workspaceId,
    title:
      input.destinationKey === 'learning'
        ? `Learning Draft (Descriptive Only) — ${input.event.id} [${startSec}s–${endSec}s]`
        : `Retention Handoff (${input.destinationKey}) — ${input.event.id} [${startSec}s–${endSec}s]`,
    destinationModule: dest.module,
    destinationHref: dest.href,
    targetRef: input.targetRef,
    currentCanonicalTargetRevisionId: input.currentCanonicalTargetRevisionId,
    evidenceIds: [input.evidencePassportId, input.snapshot.id, input.event.id],
    findingRefs: [{ entityId: input.event.id, revisionId: input.event.revisionId }],
    learningRecordRefs: [],
    summary:
      input.suggestedAction?.trim() ||
      (input.destinationKey === 'learning'
        ? `Capture reviewed descriptive observation on ${input.publication.title} (${input.publication.publishedArtifactRef.revisionId}) as a scoped Learning draft — never a validated causal rule without replication.`
        : (input.hypothesis?.suggestedTest ??
          `Investigate ${input.event.title} on ${input.publication.publishedArtifactRef.entityId}@${input.publication.publishedArtifactRef.revisionId}.`)),
    rationale:
      input.hypothesis?.statement ??
      `Observed ${input.event.kind} across [${startSec}s–${endSec}s] relative to ${input.baselineRef?.entityId ?? 'snapshot'}.`,
    expectedBenefit:
      'Test targeted creative hypothesis in upcoming revision without mutating published V04.',
    uncertainties: [
      'Causality not established from post-publish observational retention.',
      ...(input.hypothesis?.alternativeExplanations ?? input.event.limitations),
    ],
    qualityGuardrails: [
      'Preserve verified Research Lab claims and scope caveats.',
      'Approval authorizes local handoff preview only — never auto-edits Script, Studio, Channels, or AI weights.',
    ],
    guardrailBlocked: false,
    requiresApproval: true,
    status: isStale ? 'stale' : 'draft',
  };

  return {
    status: 'ok',
    value: proposal,
    methodRef: 'analyze.retention.prepare-handoff@v15',
    evidenceRefs: [input.evidencePassportId, input.event.id],
    limitations: [
      'Requires explicit human approval; never modifies upstream artifacts automatically.',
    ],
  };
}

export function validateRetentionHandoff(input: {
  proposal: ActionProposal;
  activeWorkspaceId: ID;
  findingStatus?: string;
}): {
  valid: boolean;
  authorizedForPreviewOnly: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (input.proposal.workspaceId !== input.activeWorkspaceId) {
    errors.push(
      `Cross-workspace mismatch: proposal "${input.proposal.id}" (${input.proposal.workspaceId}) cannot hand off from "${input.activeWorkspaceId}".`,
    );
  }
  if (input.proposal.status === 'stale' || input.findingStatus === 'stale') {
    errors.push(
      'Stale diagnostic revision or target artifact requires renewed review before handoff.',
    );
  }
  if (input.proposal.guardrailBlocked) {
    errors.push('Quality guardrail violation blocks handoff.');
  }
  if (input.proposal.evidenceIds.length === 0) {
    errors.push('Handoff proposal must reference an EvidencePassport and RetentionSnapshot.');
  }
  const authorizedForPreviewOnly =
    errors.length === 0 &&
    (input.proposal.status === 'approved-for-handoff' ||
      input.proposal.status === 'handoff-prepared');

  return {
    valid: errors.length === 0,
    authorizedForPreviewOnly,
    errors,
  };
}
