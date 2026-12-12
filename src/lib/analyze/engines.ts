// Unified Barrel Exporting All Pure TypeScript Analytical Engines for VAS Analyze V14 (Section 18).

export {
  aggregateMetricObservations,
  buildMatchedBaseline,
  calculateContentAge,
  calculateMetricDelta,
  calculateOutlierRatio,
  deduplicateObservations,
  evaluateBaselineValidity,
  evaluateDataCoverage,
  resolveMetricDefinition,
  validateAggregationCompatibility,
  validateMetricObservation,
} from './metric-baseline-engine.ts';

export {
  calculateRetentionDifference,
  evaluateFindingEvidence,
  identifyDataQualityFindings,
  resolveContentTimeBindings,
  resolvePublicationAlignment,
  validateEvidencePassport,
  validateRetentionSeries,
} from './retention-evidence-engine.ts';

export {
  calculateSupportedEffectEstimate,
  detectLearningDrift,
  evaluateExperimentGuardrails,
  evaluateExperimentValidity,
  prepareActionProposal,
  propagateEvidenceInvalidation,
  resolveLearningApplicability,
  validateActionHandoff,
  validateExperimentDesign,
  validateExperimentTransition,
  validateLearningRecord,
} from './experiment-learning-engine.ts';

export * from './retention-v15-engine.ts';
export * from './audience-v17-engine.ts';
export * from './opportunities-v16-engine.ts';
export * from './experiments-v18-engine.ts';
export * from './learning-v19-engine.ts';
