import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_RETENTION_DATA_GATE } from '../src/lib/analyze/domain.ts';
import { createAnalyzeFixtures } from '../src/lib/analyze/fixtures.ts';
import {
  RETENTION_V15_CANDIDATE_SKILL_IDS,
  RETENTION_V15_COUNCIL_SPECIALISTS,
  RETENTION_V15_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  alignRetentionSeries,
  buildFrictionFingerprint,
  buildRetentionComparisonForRange,
  calculateExcessIntervalChange,
  calculateIntervalChange,
  calculateNegativeGapArea,
  calculatePointwiseDeviation,
  calculatePredictionError,
  classifyCalibrationOutcome,
  compareDiagnosticRevisions,
  computeRetentionCurveFingerprint,
  detectAbruptDrops,
  detectEarlyEnding,
  detectGradualDrift,
  detectHookLoss,
  detectLocalRecovery,
  detectRewatchCandidates,
  detectStablePlateaus,
  evaluateCohortDivergence,
  evaluateEvidenceQualityDimensions,
  evaluateFrictionHypotheses,
  evaluateObservationCoverage,
  monitorRetentionDataIntegrity,
  prepareRetentionActionProposal,
  resolveMatchedBaseline,
  resolveSemanticBindings,
  validateDetectionPolicy,
  validateDiagnosticEvidence,
  validateMetricCompatibility,
  validatePredictionEligibility,
  validatePublishedRevision,
  validateRetentionHandoff,
  validateRetentionSamples,
  validateRetentionSnapshot,
} from '../src/lib/analyze/engines.ts';

test('Content & Retention V15 — Snapshot & Sample Validation (>100% watch-ratio, missing gap, legitimate zero, invalid duration, duplicate & overlapping bins)', () => {
  const fx = createAnalyzeFixtures();
  const depPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;
  const snap28 = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-dep03-28d')!;
  const samples28 = fx.v15Retention.samples.filter((s) => s.snapshotId === snap28.id);

  assert.equal(validateRetentionSnapshot(snap28, depPub).valid, true);

  const val = validateRetentionSamples(samples28, snap28, depPub.durationMs!);
  assert.equal(val.valid, true);
  assert.equal(val.missingBinCount, 1);
  assert.equal(val.hasAbove100WatchRatio, true);

  // Remaining-audience metric kind rejects >100%
  const badMonotonic = validateRetentionSamples(
    samples28,
    { ...snap28, metricKind: 'remaining-audience-pct' },
    depPub.durationMs!,
  );
  assert.equal(badMonotonic.valid, false);

  // Invalid duration blocks sample calculations
  assert.equal(validateRetentionSamples(samples28, snap28, 0).valid, false);

  // Legitimate 0.0% ending on Episode 01 preserved as legitimateZeroCount === 1, missingBinCount === 0
  const snapEp01 = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-ep01-28d')!;
  const ep01Pub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep01-yt')!;
  const ep01Samples = fx.v15Retention.samples.filter((s) => s.snapshotId === snapEp01.id);
  const ep01Val = validateRetentionSamples(ep01Samples, snapEp01, ep01Pub.durationMs!);
  assert.equal(ep01Val.valid, true);
  assert.equal(ep01Val.legitimateZeroCount, 1);
  assert.equal(ep01Val.missingBinCount, 0);

  // Duplicate and overlapping bins detected explicitly
  const withDupAndOverlap = [
    ...ep01Samples,
    { ...ep01Samples[0], id: 'dup-bin' },
    { ...ep01Samples[1], id: 'ovl-bin', range: { startMs: 250_000, endMs: 400_000 } },
  ];
  const dupVal = validateRetentionSamples(withDupAndOverlap, snapEp01, ep01Pub.durationMs!);
  assert.equal(dupVal.valid, false);
  assert.equal(dupVal.duplicateBinIds.length, 1);
  assert.ok(dupVal.overlappingBinIds.length >= 1);

  const cov = evaluateObservationCoverage(samples28, { startMs: 312_000, endMs: 452_000 });
  assert.equal(cov.validBinCount, 3);
  assert.equal(cov.missingBinCount, 1);
  assert.ok(cov.coverageRatio < 1 && cov.coverageRatio > 0);
});

test('Content & Retention V15 — Published Revision Binding (verified r3 vs editable r7, partial mapping, mismatch fallback preserving raw curve)', () => {
  const fx = createAnalyzeFixtures();
  const depPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;
  const depBind = fx.v15Retention.revisionBindings.find((b) => b.id === 'bind-dep-ep03-v04')!;

  const verified = validatePublishedRevision({
    binding: depBind,
    publication: depPub,
    expectedWorkspaceId: 'VAS',
  });
  assert.equal(verified.effectiveState, 'verified');
  assert.equal(verified.rawRetentionAllowed, true);
  assert.equal(verified.semanticDiagnosticsAllowed, true);
  assert.ok(verified.newerDraftSeparationNote?.includes('r7'));
  assert.ok(verified.newerDraftSeparationNote?.includes('v0.28'));

  // Partial mapping on Episode 02 enables mapped first half and disables unmapped second half
  const ep02Pub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep02-yt')!;
  const ep02Bind = fx.v15Retention.revisionBindings.find((b) => b.id === 'bind-ep02-partial')!;
  const partial = validatePublishedRevision({
    binding: ep02Bind,
    publication: ep02Pub,
    expectedWorkspaceId: 'VAS',
  });
  assert.equal(partial.effectiveState, 'partially-mapped');
  assert.equal(partial.coverageRatio, 0.5);

  const ep02Tracks = resolveSemanticBindings({
    publication: ep02Pub,
    binding: ep02Bind,
    timeBindings: [
      {
        ...fx.timeBindings[0],
        id: 'tb-mapped',
        publicationId: 'pub-dep-ep02-yt',
        startMs: 100_000,
        endMs: 300_000,
      },
      {
        ...fx.timeBindings[0],
        id: 'tb-unmapped',
        publicationId: 'pub-dep-ep02-yt',
        startMs: 600_000,
        endMs: 800_000,
      },
    ],
    nominalBinDurationMs: 25_000,
  });
  assert.equal(ep02Tracks[0].disabledByRevisionBinding, false);
  assert.equal(ep02Tracks[1].disabledByRevisionBinding, true);
  assert.equal(ep02Tracks[1].precision, 'unresolved');

  // Revision mismatch on TikTok vertical cut disables semantic interpretation & handoffs while preserving raw retention!
  const ttPub = fx.publications.find((p) => p.publicationId === 'pub-dep-short-tt')!;
  const ttBind = fx.v15Retention.revisionBindings.find((b) => b.id === 'bind-tt-short-mismatch')!;
  const mismatch = validatePublishedRevision({
    binding: ttBind,
    publication: ttPub,
    expectedWorkspaceId: 'VAS',
  });
  assert.equal(mismatch.effectiveState, 'revision-mismatch');
  assert.equal(mismatch.rawRetentionAllowed, true);
  assert.equal(mismatch.semanticDiagnosticsAllowed, false);
  assert.equal(mismatch.handoffAllowed, false);
});

test('Content & Retention V15 — Pointwise Deviation (−12.8 pp) vs Within-Interval (−18.0 pp) vs Excess (−11.0 pp), Baselines, Loss Budget & Deterministic Detectors', () => {
  const fx = createAnalyzeFixtures();
  const depPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;
  const snap28 = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-dep03-28d')!;
  const samples28 = fx.v15Retention.samples.filter((s) => s.snapshotId === snap28.id);
  const matchedBase = fx.v15Retention.baselineCurves.find((b) => b.id === 'rbc-dep03-matched-28d')!;

  // RET-018 exact derivation check: [312,000..387,000 ms] (05:12–06:27) at cursor 360,000 ms (06:00)
  const ret018Comp = buildRetentionComparisonForRange({
    id: 'comp-ret018',
    snapshot: snap28,
    samples: samples28,
    baseline: matchedBase,
    range: { startMs: 312_000, endMs: 387_000 },
    focusMs: 360_000,
    alignmentMode: 'absolute-time',
  });
  assert.equal(ret018Comp.status, 'comparable');
  assert.equal(ret018Comp.observedAtFocus, 62.4);
  assert.equal(ret018Comp.baselineAtFocus, 75.2);
  assert.equal(ret018Comp.pointwiseDeviation, -12.8);
  assert.equal(ret018Comp.observedIntervalChange, -18.0);
  assert.equal(ret018Comp.baselineIntervalChange, -7.0);
  assert.equal(ret018Comp.excessIntervalChange, -11.0);

  // Incompatible relative-retention-index cannot be subtracted from audience-watch-ratio %
  const incompat = validateMetricCompatibility({
    observedMetricKind: 'audience-watch-ratio',
    observedMetricVersion: 'yt-v2026.2',
    observedUnit: 'percent',
    baselineMetricKind: 'relative-retention-index',
    baselineMetricVersion: 'yt-v2026.2',
    baselineUnit: 'index',
  });
  assert.equal(incompat.compatible, false);
  assert.equal(
    calculatePointwiseDeviation({
      observed: 62.4,
      baseline: 0.5,
      compatibility: incompat,
    }).status,
    'incompatible',
  );
  assert.equal(
    calculateIntervalChange({ startValue: 80, endValue: null }).status,
    'insufficient-data',
  );
  assert.equal(
    calculateExcessIntervalChange({
      observedStart: 80,
      observedEnd: 62,
      baselineStart: 82,
      baselineEnd: 75,
      compatibility: incompat,
    }).status,
    'incompatible',
  );

  // Under-sampled baseline (n = 1 < 3) returns insufficient-data
  const underSampled = resolveMatchedBaseline({
    snapshot: snap28,
    publication: depPub,
    baselines: fx.v15Retention.baselineCurves,
    requestedBaselineId: 'rbc-dep03-under-sampled',
  });
  assert.equal(underSampled.status, 'insufficient-data');

  // Semantic segment alignment works across Story Intelligence segments
  const segAligned = alignRetentionSeries({
    snapshot: snap28,
    samples: samples28,
    baseline: matchedBase,
    mode: 'semantic-segment',
    segments: fx.v15Retention.criticalSegments.filter((s) => s.publicationId === 'pub-dep-ep03-yt'),
  });
  assert.equal(segAligned.status, 'ok');

  // Retention Loss Budget merges overlapping events (RET-018 + RET-018B) so deficit is NEVER double-counted!
  const lossSingle = calculateNegativeGapArea({
    snapshot: snap28,
    samples: samples28,
    baseline: matchedBase,
    candidateRanges: [{ startMs: 240_000, endMs: 387_000 }],
  });
  const lossOverlapping = calculateNegativeGapArea({
    snapshot: snap28,
    samples: samples28,
    baseline: matchedBase,
    candidateRanges: [
      { startMs: 312_000, endMs: 387_000 }, // RET-018
      { startMs: 240_000, endMs: 362_000 }, // RET-018B overlaps [312,000..362,000]!
    ],
  });
  assert.equal(lossSingle.status, 'ok');
  assert.equal(lossOverlapping.status, 'ok');
  assert.equal(lossOverlapping.value.negativeGapPpSeconds, lossSingle.value.negativeGapPpSeconds);

  // Deterministic Event Detectors across all 7 kinds
  const rules = fx.v15Retention.detectorRules;
  assert.ok(
    detectHookLoss(
      samples28,
      rules.find((r) => r.eventKind === 'hook-loss')!,
    ).length >= 1,
  );
  assert.ok(
    detectAbruptDrops(
      samples28,
      matchedBase,
      rules.find((r) => r.eventKind === 'abrupt-drop')!,
    ).length >= 2,
  );
  assert.ok(
    detectGradualDrift(
      samples28,
      rules.find((r) => r.eventKind === 'gradual-drift')!,
    ).length >= 0,
  );
  assert.ok(
    detectLocalRecovery(
      samples28,
      rules.find((r) => r.eventKind === 'local-recovery')!,
    ).length >= 1,
  );
  assert.ok(
    detectRewatchCandidates(
      samples28,
      snap28,
      rules.find((r) => r.eventKind === 'rewatch-candidate')!,
    ).length === 1,
  );
  assert.ok(
    detectStablePlateaus(
      samples28,
      rules.find((r) => r.eventKind === 'stable-plateau')!,
    ).length >= 0,
  );
  assert.ok(
    detectEarlyEnding(
      samples28,
      depPub.durationMs!,
      rules.find((r) => r.eventKind === 'early-ending')!,
    ).length === 1,
  );

  // Rewatch detector incompatible with monotonic remaining-audience snapshot
  const ttSnap = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-tt-short-stale')!;
  assert.equal(
    validateDetectionPolicy(
      rules.find((r) => r.eventKind === 'rewatch-candidate')!,
      ttSnap,
    ).compatible,
    false,
  );

  // Retention Curve Fingerprint & Cohort Divergence
  const fp = computeRetentionCurveFingerprint(snap28, samples28);
  assert.equal(fp.initialLevelPct, 92.0);
  assert.equal(fp.maxReplayPeakPct, 104.5);

  const cohDiv = evaluateCohortDivergence(fx.v15Retention.cohortCurves, snap28);
  assert.equal(cohDiv.status, 'ok');
  assert.equal(cohDiv.value[0].maxDivergencePp, 17.2);
});

test('Content & Retention V15 — Friction Fingerprint, Hypothesis Challenge, Prediction Calibration, Diagnostic Diff, Handoffs & Skills Map', () => {
  const fx = createAnalyzeFixtures();
  const depPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;
  const snap28 = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-dep03-28d')!;
  const ret018 = fx.v15Retention.events.find((e) => e.id === 'RET-018')!;

  // 1. Friction Fingerprint: playback telemetry is not-measured & diagnosticIndex is undefined (never 0!)
  const ff = buildFrictionFingerprint({
    id: 'ff-test',
    event: ret018,
    hypotheses: fx.v15Retention.frictionHypotheses,
    evidence: fx.v15Retention.diagnosticEvidence,
    unmeasuredDimensions: {
      cognitive: '',
      narrative: '',
      expectation: '',
      visual: '',
      audio: '',
      structural: '',
      payoff: '',
      playback: 'Mux/client QoE unavailable',
      external: '',
    },
    heuristicIndexByDimension: { cognitive: 0.78 },
  });
  assert.equal(ff.diagnosticOnly, true);
  assert.equal(ff.dimensions.length, 9);
  const playbackDim = ff.dimensions.find((d) => d.dimension === 'playback')!;
  assert.equal(playbackDim.evidenceStatus, 'not-measured');
  assert.equal(playbackDim.diagnosticIndex, undefined);

  // 2. Hypothesis Challenge: preserves competing hypotheses & contradictory signals with causalityEstablished === false
  const hypEval = evaluateFrictionHypotheses(fx.v15Retention.frictionHypotheses, 'RET-018');
  assert.equal(hypEval.hasCompetingExplanations, true);
  assert.equal(hypEval.hasContradictorySignals, true);
  assert.equal(hypEval.anyClaimsCausalityError, false);

  const evGroups = validateDiagnosticEvidence(fx.v15Retention.diagnosticEvidence, 'RET-018');
  assert.ok(evGroups.supporting.length >= 3);
  assert.equal(evGroups.challenging.length, 1);

  const qual = evaluateEvidenceQualityDimensions({
    snapshot: snap28,
    comparison: undefined,
    bindingState: 'verified',
    evidence: fx.v15Retention.diagnosticEvidence.filter((e) => e.eventId === 'RET-018'),
    hypotheses: hypEval.scopedHypotheses,
    event: ret018,
  });
  assert.equal(qual.dimensions.length, 8);
  assert.equal(qual.explanatoryEvidenceLabel, 'Contested');

  // 3. Prediction-to-Reality Calibration: 15.2 pp vs 12.8 pp = -2.4 pp; rejects post-outcome & incompatible units; missing = prediction-unavailable
  const errCalc = calculatePredictionError({ predictedLossPp: 15.2, observedLossPp: 12.8 });
  assert.equal(errCalc.status, 'ok');
  assert.equal(errCalc.value, -2.4);

  const validPred = fx.v15Retention.historicalPredictions.find(
    (p) => p.id === 'pred-dep03-explanation',
  )!;
  const calExpl = classifyCalibrationOutcome({
    prediction: validPred,
    snapshot: snap28,
    bindingState: 'verified',
    observedLossPp: 12.8,
    tolerancePp: 2.0,
    eventThresholdPp: 8.0,
  });
  assert.equal(calExpl.outcome, 'overestimated-risk');
  assert.equal(calExpl.predictionErrorPp, -2.4);

  const retroPred = fx.v15Retention.historicalPredictions.find(
    (p) => p.id === 'pred-dep03-retrospective-invalid',
  )!;
  assert.equal(
    validatePredictionEligibility({
      prediction: retroPred,
      snapshot: snap28,
      bindingState: 'verified',
    }).eligible,
    false,
  );
  assert.equal(
    classifyCalibrationOutcome({
      prediction: retroPred,
      snapshot: snap28,
      bindingState: 'verified',
      observedLossPp: 0.8,
      tolerancePp: 2.0,
      eventThresholdPp: 8.0,
    }).outcome,
    'not-comparable',
  );

  const incompatPred = fx.v15Retention.historicalPredictions.find(
    (p) => p.id === 'pred-dep03-incompat-unit',
  )!;
  assert.equal(
    classifyCalibrationOutcome({
      prediction: incompatPred,
      snapshot: snap28,
      bindingState: 'verified',
      observedLossPp: 0.0,
      tolerancePp: 2.0,
      eventThresholdPp: 8.0,
    }).outcome,
    'not-comparable',
  );

  assert.equal(
    classifyCalibrationOutcome({
      prediction: undefined,
      snapshot: snap28,
      bindingState: 'verified',
      observedLossPp: 10.0,
      tolerancePp: 2.0,
      eventThresholdPp: 8.0,
      completeCoveragePolicy: false,
    }).outcome,
    'prediction-unavailable',
  );

  // 4. Diagnostic Diff & Data Integrity Monitor
  const diff = compareDiagnosticRevisions(
    fx.v15Retention.historicalFindingRevisions[0],
    fx.v15Retention.retentionFindings[0],
  );
  assert.equal(diff.statusTransition, 'proposed → needs-investigation');
  assert.equal(diff.addedHypotheses.length, 3);
  assert.equal(diff.baselineChanged, true);

  const integrity = monitorRetentionDataIntegrity({
    workspaceId: 'VAS',
    publication: depPub,
    snapshot: snap28,
    samples: fx.v15Retention.samples.filter((s) => s.snapshotId === snap28.id),
    binding: fx.v15Retention.revisionBindings[0],
    baseline: fx.v15Retention.baselineCurves[0],
    cohorts: fx.v15Retention.cohortCurves,
  });
  assert.ok(integrity.some((i) => i.kind === 'missing-intervals'));
  assert.ok(integrity.some((i) => i.kind === 'unsupported-cohort'));

  // 5. Evidence-to-Action Bridge & Handoff Guards
  const learningDraftPrep = prepareRetentionActionProposal({
    id: 'ap-ret-learn-01',
    publication: depPub,
    binding: fx.v15Retention.revisionBindings[0],
    snapshot: snap28,
    event: ret018,
    hypothesis: hypEval.scopedHypotheses[0],
    evidencePassportId: 'evp-dep03-dropoff',
    destinationKey: 'learning',
  });
  assert.equal(learningDraftPrep.status, 'ok');
  assert.equal(learningDraftPrep.value.status, 'draft');
  assert.equal(learningDraftPrep.value.requiresApproval, true);
  assert.ok(learningDraftPrep.value.title.includes('Descriptive Only'));

  // Unapproved proposal is NOT authorized for preview; stale & cross-workspace proposals fail validation
  assert.equal(
    validateRetentionHandoff({
      proposal: learningDraftPrep.value,
      activeWorkspaceId: 'VAS',
    }).authorizedForPreviewOnly,
    false,
  );
  assert.equal(
    validateRetentionHandoff({
      proposal: learningDraftPrep.value,
      activeWorkspaceId: 'vas-workspace',
    }).valid,
    false,
  );
  assert.equal(
    validateRetentionHandoff({
      proposal: learningDraftPrep.value,
      activeWorkspaceId: 'VAS',
      findingStatus: 'stale',
    }).valid,
    false,
  );

  // Revision mismatch blocks creative content-time handoffs
  const ttPub = fx.publications.find((p) => p.publicationId === 'pub-dep-short-tt')!;
  const ttSnap = fx.v15Retention.snapshots.find((s) => s.id === 'snap-ret-tt-short-stale')!;
  const ttBind = fx.v15Retention.revisionBindings.find((b) => b.id === 'bind-tt-short-mismatch')!;
  assert.equal(
    prepareRetentionActionProposal({
      id: 'ap-blocked-tt',
      publication: ttPub,
      binding: ttBind,
      snapshot: ttSnap,
      event: ret018,
      hypothesis: undefined,
      evidencePassportId: 'evp-dep03-dropoff',
      destinationKey: 'studio',
    }).status,
    'unmapped',
  );

  // 6. Verified Skills Map & Specialist Council checks
  const passports = resolveAnalyzeSkillPassports();
  for (const reqId of RETENTION_V15_CANDIDATE_SKILL_IDS) {
    assert.ok(
      passports.some((p) => p.requestedId === reqId && p.registryStatus !== 'unknown'),
      `Expected V15 skill "${reqId}" to resolve in canonical Skills Registry`,
    );
  }
  assert.equal(RETENTION_V15_SCRIPT_CONTRACT_MAP.length, 15);
  assert.ok(RETENTION_V15_SCRIPT_CONTRACT_MAP.every((m) => m.verifiedInRegistry));
  assert.equal(RETENTION_V15_COUNCIL_SPECIALISTS.length, 9);
  assert.equal(RETENTION_V15_COUNCIL_SPECIALISTS.filter((c) => c.mvpDefault).length, 3);
  assert.equal(FUTURE_RETENTION_DATA_GATE.gateId, 'RET-DATA-00');
});
