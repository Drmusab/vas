// Unified Barrel Exporting All 31 Required Pure TypeScript Services for Studio V13 (Section 58).

export {
  evaluateCapabilityEvidence,
  resolveCapabilityRoutes,
  resolveDocumentBinding,
  resolveStudioContext,
  validateDocumentScope,
  validateInterchangeCompatibility,
  validateTemporalReference,
  type CapabilityEvidenceEvaluation,
  type StudioContextResolution,
} from './capabilities-routing.ts';

export {
  classifyOperationRisk,
  evaluateAuthorizationScope,
  evaluateDocumentOwnership,
  invalidateStaleAuthorization,
  isMutatingOperation,
  prepareCreativeCommand,
  previewProposalImpact,
  validateAssetReferences,
  validateCreativeCommand,
  validateExecutionProposal,
  validateOperationParameters,
  validateRevisionGuard,
} from './proposals-commands.ts';

export {
  calculateDependencyImpact,
  evaluateRetryEligibility,
  evaluateUnknownOutcome,
  propagateStaleAssociations,
  reconcileDocumentSnapshot,
  reduceJobEvent,
  reduceSessionEvent,
  validateCommandReceipt,
  type SessionEventReduction,
  type StudioDependencyImpact,
} from './sessions-reconciliation.ts';

export {
  buildHandoffManifest,
  buildRegistrationProposal,
  compareArtifactVersions,
  compareDocumentRevisions,
  evaluateDeliveryEligibility,
  evaluateQualityChecks,
  validateDeclarativeStudioImport,
} from './review-delivery.ts';
