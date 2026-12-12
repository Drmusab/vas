// Unified Barrel for Required Pure TypeScript Services (Section 47).

export {
  arePortTypesCompatible,
  compareWorkflowRevisions,
  detectGraphCycles,
  detectRecursiveSubgraphs,
  resolveCompatibleNodes,
  resolveDependencyClosure,
  resolveSubgraphManifest,
  validateConnection,
  validateGraph,
  validateNodeDefinition,
  validateNodeParameters,
  type CompatibleNodeSuggestion,
  type ConnectionValidationResult,
  type CycleDetectionResult,
  type DependencyClosureResult,
  type GraphValidationContext,
  type WorkflowRevisionDiff,
} from './graph-validation.ts';

export {
  applyGraphPatch,
  consumeMockBudget,
  evaluateAgentPolicy,
  previewGraphPatch,
  reserveMockBudget,
  validateGraphPatch,
  type AgentPolicyEvaluation,
  type ApplyGraphPatchResult,
  type BudgetDelta,
  type BudgetReservationResult,
  type GraphPatchPreviewResult,
} from './patch-council.ts';

export {
  correlateNodeAttempt,
  evaluateApprovalScope,
  evaluateCancellationState,
  invalidateStaleApprovals,
  prepareExecutionPlan,
  prepareRetryPlan,
  reduceRunEvent,
  validateRunTransition,
  type ApprovalEvaluationResult,
  type CancellationAssessment,
  type ExecutionPlanPreparationResult,
  type ReducedRunState,
  type RetryPlanPreparationResult,
} from './execution.ts';

export {
  buildRegistrationProposal,
  buildStudioHandoffPreview,
  calculateGraphImpact,
  exportWorkflowManifest,
  propagateStaleState,
  resolveTemporalBinding,
  validateArtifactLineage,
  validateWorkflowImportManifest,
  type ArtifactLineageValidation,
  type GraphImpactReport,
  type ImportManifestValidationResult,
  type PropagatedStaleState,
  type TemporalBindingResolution,
} from './temporal-artifacts.ts';
