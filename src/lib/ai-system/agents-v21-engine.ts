// Pure TypeScript Validators, Selectors & Engineering Analysis Engines for VAS AI System — Agents V21.
// Strictly stateless, deterministic, and independent of Svelte UI components (Section 40).
// Delegates shared permission, model-routing, context, budget, certification, and release checks
// to canonical AI System V20 evaluators — zero duplicate control-plane engines.

import type {
  ActivationRuleContract,
  AgentAvailability,
  AgentCapabilityBinding,
  AgentConfigurationScope,
  AgentConsumerBinding,
  AgentContractSpecification,
  AgentCreationState,
  AgentDefinition,
  AgentHandoff,
  AgentInstructionProfile,
  AgentManagementAction,
  AgentManifestPackage,
  AgentMigrationProposal,
  AgentMission,
  AgentOverlapAssessment,
  AgentOverlapClassification,
  AgentQuarantineRecord,
  AgentReadinessAssessment,
  AgentReadinessCheck,
  AgentRelationshipEdge,
  AgentRetirementPlan,
  AgentRevision,
  AgentRevisionComparisonV21,
  AgentRevisionDiffEntry,
  AgentRevisionState,
  AgentRun,
  AuthorityEnvelopeRow,
  BoundaryCollisionFinding,
  BudgetAvailabilitySummary,
  CapabilityBindingAssessment,
  CapabilityGapItemAssessment,
  CapabilityGapReport,
  CapabilityIdentity,
  CapabilityMatrixCell,
  CapabilityMatrixCellState,
  CapabilityMatrixDimension,
  CapabilityRevision,
  CertificationReceipt,
  ConsumerImpactClassification,
  ConsumerImpactRecord,
  ContextItem,
  ContextPolicy,
  ContractValidationResult,
  ControlPlaneScopeMode,
  CouncilCandidateExclusion,
  CouncilCompositionPreview,
  CouncilProfile,
  CouncilRoleAssignment,
  CouncilRoleRequirement,
  DelegationPolicy,
  EffectiveAuthorityState,
  EvaluationRun,
  ExecutionGrant,
  HumanOperatorRole,
  InstructionRevision,
  ManifestConflictMode,
  ManifestImportValidationResult,
  ManifestValidationIssue,
  MemoryPolicy,
  MigrationOutcomeClassification,
  MissionLintFinding,
  ModelPolicy,
  ModelPricingFixture,
  ModelProfile,
  ModelRoute,
  OperationContract,
  OperationSnapshot,
  OverlapDimensionResult,
  PermissionPolicy,
  ProviderDescriptor,
  ReadinessOutcome,
  ReadinessPurpose,
  ReleaseCandidate,
  ReplacementAdvisorAssessment,
  ReplacementCandidateEvaluation,
  RevisionChangeClassification,
  RevisionRef,
  RoleBlueprint,
  TaskCapabilityRequirementItem,
} from './domain.ts';
import { reconcileLegacyReleaseStatus } from './agents-v21-domain.ts';
import {
  evaluateCertification,
  resolveCapabilityRevision,
  routeModelRequest,
} from './capabilities-routing-engine.ts';
import {
  evaluatePermissionPolicy,
  filterAuthorizedContext,
} from './context-governance-budget-engine.ts';
import { evaluateMandatoryReleaseGates } from './runs-evolution-engine.ts';
import { selectCouncilPattern, validateAgentRevision } from './agents-councils-engine.ts';

export const ALL_CAPABILITY_MATRIX_DIMENSIONS: readonly CapabilityMatrixDimension[] = [
  'research',
  'evidence-verification',
  'narrative',
  'script',
  'media',
  'production-planning',
  'packaging',
  'analytics',
  'experimentation',
  'review',
  'knowledge-extraction',
] as const;

export function resolveAgentRevisionState(revision: AgentRevision): AgentRevisionState {
  if (revision.revisionState) return revision.revisionState;
  return reconcileLegacyReleaseStatus(revision.releaseStatus).revisionState;
}

export function resolveAgentAvailability(
  agent: AgentDefinition,
  activeRevision: AgentRevision | undefined,
  quarantines: readonly AgentQuarantineRecord[],
): AgentAvailability {
  const hasActiveQuarantine = quarantines.some(
    (q) =>
      q.active &&
      ((q.targetKind === 'agent-revision' && q.affectedRef.entityId === agent.id) ||
        (activeRevision !== undefined &&
          q.targetKind === 'capability-revision' &&
          [...activeRevision.skillRefs, ...activeRevision.toolRefs].some(
            (ref) =>
              ref.entityId === q.affectedRef.entityId &&
              ref.revisionId === q.affectedRef.revisionId,
          ))),
  );
  if (hasActiveQuarantine || agent.availability === 'quarantined') {
    return 'quarantined';
  }
  if (agent.availability) return agent.availability;
  if (activeRevision) {
    return reconcileLegacyReleaseStatus(activeRevision.releaseStatus).availability;
  }
  return 'enabled';
}

// ============================================================================
// 1. Agent Configuration & Mission Linter (Sections 12–14, 30, 40)
// ============================================================================

export function validateAgentDefinition(
  agent: AgentDefinition,
  allAgents: readonly AgentDefinition[],
): { valid: boolean; findings: readonly MissionLintFinding[] } {
  const findings: MissionLintFinding[] = [];

  if (!agent.id.trim() || !/^AGT-\d{3,}$/.test(agent.id.trim())) {
    findings.push({
      ruleId: 'LINT-ID-001',
      field: 'id',
      classification: 'deterministically-invalid',
      message: `Agent ID "${agent.id}" must follow canonical stable format AGT-XXX.`,
      remediation: 'Assign a unique stable canonical identifier such as AGT-034.',
    });
  }

  if (!agent.name.trim()) {
    findings.push({
      ruleId: 'LINT-ID-002',
      field: 'name',
      classification: 'deterministically-invalid',
      message: 'Agent definition requires a non-empty canonical specialist name.',
      remediation: 'Provide a clear functional specialist name.',
    });
  }

  const duplicateCount = allAgents.filter((item) => item.id === agent.id).length;
  if (duplicateCount > 1) {
    findings.push({
      ruleId: 'LINT-ID-003',
      field: 'id',
      classification: 'deterministically-invalid',
      message: `Duplicate canonical agent identity "${agent.id}" detected in registry.`,
      remediation: 'Reuse the existing agent identity or branch a draft revision.',
    });
  }

  if (!agent.familyRef || !(agent.ownerRef ?? '').trim()) {
    findings.push({
      ruleId: 'LINT-ID-004',
      field: 'familyRef',
      classification: 'deterministically-invalid',
      message: 'Agent definition requires explicit familyRef and canonical module ownerRef.',
      remediation: 'Select an agent family and canonical VAS domain owner.',
    });
  }

  if (agent.scope?.kind === 'workspace' && !agent.scope.workspaceId.trim()) {
    findings.push({
      ruleId: 'LINT-SCOPE-001',
      field: 'scope',
      classification: 'deterministically-invalid',
      message: 'Workspace-scoped agent definition is missing its workspaceId.',
      remediation: 'Bind the workspace scope to an explicit workspace identifier.',
    });
  }

  return {
    valid: findings.every((f) => f.classification !== 'deterministically-invalid'),
    findings,
  };
}

export function validateMissionContract(mission: AgentMission | undefined): {
  valid: boolean;
  findings: readonly MissionLintFinding[];
} {
  const findings: MissionLintFinding[] = [];
  if (!mission) {
    findings.push({
      ruleId: 'LINT-MISSION-000',
      field: 'missionRef',
      classification: 'deterministically-invalid',
      message: 'Structured AgentMission record is missing for this revision.',
      remediation:
        'Attach a structured Mission Contract with purpose, responsibilities, and non-goals.',
    });
    return { valid: false, findings };
  }

  if (!mission.purpose.trim()) {
    findings.push({
      ruleId: 'LINT-MISSION-001',
      field: 'purpose',
      classification: 'deterministically-invalid',
      message: 'Mission purpose statement is empty.',
      remediation: 'Specify the concise operational purpose of the agent.',
    });
  }

  if (mission.responsibilities.length === 0 || mission.responsibilityIds.length === 0) {
    findings.push({
      ruleId: 'LINT-MISSION-002',
      field: 'responsibilities',
      classification: 'deterministically-invalid',
      message: 'Mission Contract requires at least one structured responsibility ID and statement.',
      remediation: 'Declare explicit responsibilities and canonical responsibilityIds.',
    });
  }

  if (mission.nonGoals.length === 0) {
    findings.push({
      ruleId: 'LINT-MISSION-003',
      field: 'nonGoals',
      classification: 'deterministically-invalid',
      message: 'Mission Contract is missing explicit non-goals (behavioral exclusions).',
      remediation:
        'Declare explicit non-goals (e.g., no direct publishing or canonical overwrites).',
    });
  }

  if (mission.escalationConditions.length === 0) {
    findings.push({
      ruleId: 'LINT-MISSION-004',
      field: 'escalationConditions',
      classification: 'deterministically-invalid',
      message: 'Mission Contract is missing human escalation conditions.',
      remediation: 'Define when the agent must halt and escalate to human or domain-owner review.',
    });
  }

  if (mission.failureBehavior.length === 0) {
    findings.push({
      ruleId: 'LINT-MISSION-005',
      field: 'failureBehavior',
      classification: 'deterministically-invalid',
      message: 'Mission Contract has undefined failure behavior.',
      remediation: 'Specify deterministic failure behavior (e.g., return insufficient-evidence).',
    });
  }

  // Detect direct overlap between responsibilities and non-goals
  const normalizedNonGoals = mission.nonGoals.map((n) => n.trim().toLowerCase());
  for (const resp of mission.responsibilities) {
    const clean = resp.trim().toLowerCase();
    if (
      normalizedNonGoals.some((ng) => ng === clean || (clean.length > 16 && ng.includes(clean)))
    ) {
      findings.push({
        ruleId: 'LINT-MISSION-006',
        field: 'responsibilities',
        classification: 'deterministically-invalid',
        message: `Contradictory assignment: "${resp}" appears in both responsibilities and non-goals.`,
        remediation: 'Remove the conflicting responsibility or clarify the non-goal boundary.',
      });
    }
  }

  // Flag broad free-text narrative prose that needs human semantic review
  if (mission.purpose.length > 360) {
    findings.push({
      ruleId: 'LINT-MISSION-007',
      field: 'purpose',
      classification: 'human-review-required',
      message:
        'Long free-text mission prose cannot be verified semantically by deterministic keyword rules.',
      remediation: 'Review free-text mission prose manually and extract atomic responsibilities.',
    });
  }

  return {
    valid: findings.every((f) => f.classification !== 'deterministically-invalid'),
    findings,
  };
}

export function validateInstructionReferences(
  revision: AgentRevision,
  instructions: readonly InstructionRevision[],
  profiles: readonly AgentInstructionProfile[],
): { valid: boolean; findings: readonly MissionLintFinding[] } {
  const findings: MissionLintFinding[] = [];
  const inst = instructions.find(
    (item) =>
      item.id === revision.instructionRevisionRef.entityId &&
      item.version === revision.instructionRevisionRef.revisionId,
  );

  if (!inst) {
    findings.push({
      ruleId: 'LINT-INST-001',
      field: 'instructionRevisionRef',
      classification: 'deterministically-invalid',
      message: `Unresolved instruction reference ${revision.instructionRevisionRef.entityId}@${revision.instructionRevisionRef.revisionId}.`,
      remediation: 'Bind an existing versioned InstructionRevision from the canonical catalog.',
    });
    return { valid: false, findings };
  }

  if (inst.explicitProhibitions.length === 0) {
    findings.push({
      ruleId: 'LINT-INST-002',
      field: 'explicitProhibitions',
      classification: 'potential-conflict',
      message: `Instruction ${inst.id}@${inst.version} declares zero explicit behavioral prohibitions.`,
      remediation: 'Add explicit behavioral prohibitions complementing Governance policies.',
    });
  }

  const lowerDirective = inst.systemDirectiveSummary.toLowerCase();
  if (
    lowerDirective.includes('grant permission') ||
    lowerDirective.includes('override governance') ||
    lowerDirective.includes('modify own instructions')
  ) {
    findings.push({
      ruleId: 'LINT-INST-003',
      field: 'systemDirectiveSummary',
      classification: 'deterministically-invalid',
      message:
        'Instruction text attempts to self-grant permissions or authorize self-modification.',
      remediation:
        'Remove privilege claims from instructions; Governance owns enforceable authority.',
    });
  }

  const profile = profiles.find(
    (p) =>
      p.instructionRevisionRef.entityId === inst.id &&
      p.instructionRevisionRef.revisionId === inst.version,
  );
  if (!profile) {
    findings.push({
      ruleId: 'LINT-INST-004',
      field: 'instructionProfile',
      classification: 'human-review-required',
      message:
        'Structured decision criteria profile is not attached; semantic instruction contradictions require manual review.',
      remediation: 'Attach an AgentInstructionProfile or complete human editorial review.',
    });
  }

  return {
    valid: findings.every((f) => f.classification !== 'deterministically-invalid'),
    findings,
  };
}

export function detectUnauthorizedRequirements(params: {
  revision: AgentRevision;
  mission: AgentMission | undefined;
  bindings: readonly AgentCapabilityBinding[];
  permissionPolicies: readonly PermissionPolicy[];
}): readonly MissionLintFinding[] {
  const findings: MissionLintFinding[] = [];
  const policy = params.permissionPolicies.find(
    (p) =>
      p.id === params.revision.permissionPolicyRef.entityId &&
      p.revisionId === params.revision.permissionPolicyRef.revisionId,
  );

  if (!policy) {
    findings.push({
      ruleId: 'LINT-AUTH-001',
      field: 'permissionPolicyRef',
      classification: 'deterministically-invalid',
      message: `Referenced PermissionPolicy ${params.revision.permissionPolicyRef.entityId}@${params.revision.permissionPolicyRef.revisionId} could not be resolved.`,
      remediation: 'Bind a valid canonical PermissionPolicy owned by Governance.',
    });
    return findings;
  }

  const prohibitedRespMap: ReadonlyArray<{
    respId: string;
    operationId: string;
    label: string;
  }> = [
    {
      respId: 'resp-commit-canonical-library-asset',
      operationId: 'op-commit-canonical-library-asset',
      label: 'Direct canonical Library asset registration commit',
    },
    {
      respId: 'resp-publish-external-channel',
      operationId: 'op-publish-channel-content',
      label: 'Direct external channel publishing',
    },
    {
      respId: 'resp-modify-own-configuration',
      operationId: 'op-modify-agent-self-dna',
      label: 'Autonomous agent self-modification',
    },
    {
      respId: 'resp-overwrite-approved-storyboard',
      operationId: 'op-overwrite-approved-storyboard',
      label: 'Direct overwrite of approved Storyboard',
    },
  ];

  if (params.mission) {
    for (const check of prohibitedRespMap) {
      if (params.mission.responsibilityIds.includes(check.respId)) {
        const isHardProhibited = policy.safetyProhibitions.includes(check.operationId);
        const hasAllowOrApprovalRule = policy.rules.some(
          (r) => r.operationContractId === check.operationId && r.effect !== 'deny',
        );
        if (isHardProhibited || !hasAllowOrApprovalRule) {
          findings.push({
            ruleId: 'LINT-AUTH-002',
            field: 'responsibilityIds',
            classification: 'deterministically-invalid',
            message: `Mission responsibility "${check.respId}" (${check.label}) exceeds authority granted by policy ${policy.id}@${policy.revisionId}.`,
            remediation:
              'Remove the unauthorized responsibility from Mission Contract or submit a Governance policy proposal (hard prohibitions cannot be overridden).',
          });
        }
      }
    }
  }

  for (const binding of params.bindings) {
    for (const opId of binding.requiredOperationIds) {
      if (policy.safetyProhibitions.includes(opId)) {
        findings.push({
          ruleId: 'LINT-AUTH-003',
          field: 'capabilityBindings',
          classification: 'deterministically-invalid',
          message: `Capability binding "${binding.capabilityRef.entityId}" requires safety-prohibited operation "${opId}".`,
          remediation: 'Unbind the capability or restrict it to stage/propose operations.',
        });
      }
    }
  }

  return findings;
}

export function detectConfigurationConflicts(params: {
  agent: AgentDefinition;
  allAgents: readonly AgentDefinition[];
  revision: AgentRevision;
  allRevisions: readonly AgentRevision[];
  mission: AgentMission | undefined;
  instructions: readonly InstructionRevision[];
  instructionProfiles: readonly AgentInstructionProfile[];
  bindings: readonly AgentCapabilityBinding[];
  permissionPolicies: readonly PermissionPolicy[];
  contracts: readonly AgentContractSpecification[];
}): {
  valid: boolean;
  findings: readonly MissionLintFinding[];
} {
  const findings: MissionLintFinding[] = [];
  findings.push(...validateAgentDefinition(params.agent, params.allAgents).findings);
  findings.push(...validateMissionContract(params.mission).findings);
  findings.push(
    ...validateInstructionReferences(
      params.revision,
      params.instructions,
      params.instructionProfiles,
    ).findings,
  );
  findings.push(
    ...detectUnauthorizedRequirements({
      revision: params.revision,
      mission: params.mission,
      bindings: params.bindings,
      permissionPolicies: params.permissionPolicies,
    }),
  );

  const baseRevCheck = validateAgentRevision(params.revision, params.allRevisions);
  for (const reason of baseRevCheck.reasons) {
    findings.push({
      ruleId: 'LINT-REV-001',
      field: 'revision',
      classification: 'deterministically-invalid',
      message: reason,
      remediation:
        'Branch a new draft revision or remove write authority from deterministic validators.',
    });
  }

  const requiredBindings = params.bindings.filter((b) => b.requirement === 'required');
  if (
    params.revision.executionBacking !== 'deterministic-validator' &&
    requiredBindings.length === 0
  ) {
    findings.push({
      ruleId: 'LINT-CAP-001',
      field: 'capabilityBindings',
      classification: 'deterministically-invalid',
      message: 'LLM-backed or hybrid agent revision declares zero required capability bindings.',
      remediation: 'Bind at least one canonical required skill or tool revision.',
    });
  }

  const outSpec = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.revision.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.revision.outputSchemaRef.revisionId,
  );
  if (!outSpec || !outSpec.canonicalOwnerModule.trim()) {
    findings.push({
      ruleId: 'LINT-CONTRACT-001',
      field: 'outputSchemaRef',
      classification: 'deterministically-invalid',
      message: `Output contract ${params.revision.outputSchemaRef.entityId}@${params.revision.outputSchemaRef.revisionId} is unresolved or missing canonical output ownership.`,
      remediation: 'Bind a versioned output contract specifying its canonical domain owner.',
    });
  }

  return {
    valid: findings.every((f) => f.classification !== 'deterministically-invalid'),
    findings,
  };
}

export function deriveCreationState(params: {
  hasIdentityAndMission: boolean;
  lintFindings: readonly MissionLintFinding[];
  bindingAssessments: readonly CapabilityBindingAssessment[];
  hasPendingPolicyProposal: boolean;
}): AgentCreationState {
  if (!params.hasIdentityAndMission) return 'incomplete';
  if (params.lintFindings.some((f) => f.classification === 'deterministically-invalid')) {
    return 'invalid';
  }
  const requiredBlocked = params.bindingAssessments.some(
    (b) => b.requirement === 'required' && b.eligibility !== 'eligible',
  );
  if (requiredBlocked) return 'blocked-dependency';
  if (params.hasPendingPolicyProposal) return 'policy-review-required';
  if (params.lintFindings.length > 0) return 'valid-draft';
  return 'ready-for-evaluation-request';
}

// ============================================================================
// 2. Capability Bindings & Cross-Agent Capability Matrix (Sections 16–17, 40)
// ============================================================================

export function resolveCapabilityBindings(
  revision: AgentRevision,
  allBindings: readonly AgentCapabilityBinding[],
): readonly AgentCapabilityBinding[] {
  const explicit = allBindings.filter((b) => b.agentRevisionId === revision.id);
  if (explicit.length > 0) return explicit;

  // Deterministic fallback projection from canonical skillRefs/toolRefs when no custom binding record exists
  const derivedSkills: AgentCapabilityBinding[] = revision.skillRefs.map((ref, index) => ({
    id: `bind-auto-${revision.id}-s${index + 1}`,
    agentRevisionId: revision.id,
    capabilityRef: ref,
    capabilityKind: 'skill',
    requirement: 'required',
    responsibilityIds: ['resp-core'],
    activationRuleRef: null,
    inputMappings: [{ sourcePath: ['approvedBriefRef'], targetPath: ['briefRef'] }],
    outputMappings: [{ sourcePath: ['findings'], targetPath: ['findings'] }],
    requiredOperationIds: ['op-stage-review-report'],
    fallbackCapabilityRef: null,
    matrixDimension: 'review',
    assignmentRole: index === 0 ? 'primary' : 'supporting',
  }));

  const derivedTools: AgentCapabilityBinding[] = revision.toolRefs.map((ref, index) => ({
    id: `bind-auto-${revision.id}-t${index + 1}`,
    agentRevisionId: revision.id,
    capabilityRef: ref,
    capabilityKind: 'tool',
    requirement: 'required',
    responsibilityIds: ['resp-validate'],
    activationRuleRef: null,
    inputMappings: [{ sourcePath: ['approvedBriefRef'], targetPath: ['briefRef'] }],
    outputMappings: [{ sourcePath: ['findings'], targetPath: ['findings'] }],
    requiredOperationIds: ['op-stage-review-report'],
    fallbackCapabilityRef: null,
    matrixDimension: 'evidence-verification',
    assignmentRole: 'supporting',
  }));

  return [...derivedSkills, ...derivedTools];
}

export function validateCapabilityMappings(
  binding: AgentCapabilityBinding,
  inputContract: AgentContractSpecification | undefined,
  outputContract: AgentContractSpecification | undefined,
): { valid: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  if (binding.inputMappings.length === 0) {
    reasons.push(`Binding "${binding.id}" defines zero input field mappings.`);
  }
  if (binding.outputMappings.length === 0) {
    reasons.push(`Binding "${binding.id}" defines zero output field mappings.`);
  }

  if (inputContract) {
    const knownIn = new Set([...inputContract.requiredFields, ...inputContract.optionalFields]);
    for (const mapping of binding.inputMappings) {
      const rootField = mapping.sourcePath[0];
      if (!rootField || !knownIn.has(rootField)) {
        reasons.push(
          `Input mapping sourcePath "${mapping.sourcePath.join('.')}" does not exist on input contract ${inputContract.name}.`,
        );
      }
    }
  }

  if (outputContract) {
    const knownOut = new Set([...outputContract.requiredFields, ...outputContract.optionalFields]);
    for (const mapping of binding.outputMappings) {
      const rootField = mapping.targetPath[0];
      if (!rootField || !knownOut.has(rootField)) {
        reasons.push(
          `Output mapping targetPath "${mapping.targetPath.join('.')}" does not exist on output contract ${outputContract.name}.`,
        );
      }
    }
  }

  return { valid: reasons.length === 0, reasons };
}

export function assessBindingEligibility(params: {
  revision: AgentRevision;
  binding: AgentCapabilityBinding;
  capabilityIdentities: readonly CapabilityIdentity[];
  capabilityRevisions: readonly CapabilityRevision[];
  certificationReceipts: readonly CertificationReceipt[];
  quarantines: readonly AgentQuarantineRecord[];
  permissionPolicies: readonly PermissionPolicy[];
  activationRules: readonly ActivationRuleContract[];
  contracts: readonly AgentContractSpecification[];
  currentPolicyRevisionId: string;
}): CapabilityBindingAssessment {
  const { binding, revision } = params;
  const agentRevisionRef: RevisionRef = { entityId: revision.agentId, revisionId: revision.id };
  const rule = binding.activationRuleRef
    ? params.activationRules.find(
        (r) =>
          r.id === binding.activationRuleRef!.entityId &&
          r.revisionId === binding.activationRuleRef!.revisionId,
      )
    : undefined;
  const degradedModePermitted =
    binding.requirement === 'optional' &&
    Boolean(rule?.degradeGracefullyWhenOptionalUnavailable ?? true);

  const identityExists = params.capabilityIdentities.some(
    (c) => c.id === binding.capabilityRef.entityId,
  );
  if (!identityExists) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'missing-reference',
      degradedModePermitted,
      findings: [
        `Capability identity "${binding.capabilityRef.entityId}" does not exist in Skills & Tools.`,
      ],
      evidenceRefs: [],
      simulated: true,
    };
  }

  const capRev = resolveCapabilityRevision(
    binding.capabilityRef.entityId,
    binding.capabilityRef.revisionId,
    params.capabilityRevisions,
  );
  if (!capRev) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'revision-unresolved',
      degradedModePermitted,
      findings: [
        `Capability "${binding.capabilityRef.entityId}" exists, but pinned revision "${binding.capabilityRef.revisionId}" could not be resolved.`,
      ],
      evidenceRefs: [],
      simulated: true,
    };
  }

  const quarantined =
    capRev.lifecycle === 'quarantined' ||
    params.quarantines.some(
      (q) =>
        q.active &&
        q.targetKind === 'capability-revision' &&
        q.affectedRef.entityId === capRev.capabilityId &&
        q.affectedRef.revisionId === capRev.id,
    );
  if (quarantined) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'quarantined',
      degradedModePermitted,
      findings: [`Capability ${capRev.capabilityId}@${capRev.version} is quarantined.`],
      evidenceRefs: ['QRN-701'],
      simulated: true,
    };
  }

  if (capRev.lifecycle === 'deprecated') {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'deprecated',
      degradedModePermitted,
      findings: [`Capability ${capRev.capabilityId}@${capRev.version} is deprecated.`],
      evidenceRefs: [],
      simulated: true,
    };
  }

  if (capRev.lifecycle === 'disabled') {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'dependency-blocked',
      degradedModePermitted,
      findings: [`Capability ${capRev.capabilityId}@${capRev.version} is disabled.`],
      evidenceRefs: [],
      simulated: true,
    };
  }

  // Transitive dependency check
  for (const dep of capRev.dependencyRefs) {
    const depRev = resolveCapabilityRevision(
      dep.entityId,
      dep.revisionId,
      params.capabilityRevisions,
    );
    if (!depRev || depRev.lifecycle === 'disabled' || depRev.lifecycle === 'quarantined') {
      return {
        bindingId: binding.id,
        agentRevisionRef,
        capabilityRevisionRef: binding.capabilityRef,
        requirement: binding.requirement,
        eligibility: 'dependency-blocked',
        degradedModePermitted,
        findings: [
          `Transitive dependency ${dep.entityId}@${dep.revisionId} required by ${capRev.capabilityId} is unavailable (${depRev?.lifecycle ?? 'missing'}).`,
        ],
        evidenceRefs: [],
        simulated: true,
      };
    }
  }

  if (capRev.lifecycle === 'prototype') {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'prototype',
      degradedModePermitted,
      findings: [
        `Capability ${capRev.capabilityId}@${capRev.version} is an uncertified prototype (imported audit quality does not establish runtime certification).`,
      ],
      evidenceRefs: [],
      simulated: true,
    };
  }

  const cert = evaluateCertification(
    capRev,
    params.certificationReceipts,
    params.capabilityRevisions,
    params.currentPolicyRevisionId,
  );
  if (!cert.eligibleForRelease) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'certification-required',
      degradedModePermitted,
      findings: cert.reasons,
      evidenceRefs: capRev.certificationReceiptRefs,
      simulated: true,
    };
  }

  if (!capRev.supportedEnvironments.includes('demo-frontend-sandbox') || !capRev.entryPointRef) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'runtime-unverified',
      degradedModePermitted,
      findings: [
        `Capability ${capRev.capabilityId}@${capRev.version} lacks a verified entry point or compatible sandbox environment.`,
      ],
      evidenceRefs: [],
      simulated: true,
    };
  }

  const inSpec = params.contracts.find(
    (c) =>
      c.direction === 'input' &&
      c.schemaRef.entityId === revision.inputSchemaRef.entityId &&
      c.schemaRef.revisionId === revision.inputSchemaRef.revisionId,
  );
  const outSpec = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === revision.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === revision.outputSchemaRef.revisionId,
  );
  const mappingCheck = validateCapabilityMappings(binding, inSpec, outSpec);
  if (!mappingCheck.valid) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'contract-incompatible',
      degradedModePermitted,
      findings: mappingCheck.reasons,
      evidenceRefs: [],
      simulated: true,
    };
  }

  const policy = params.permissionPolicies.find(
    (p) =>
      p.id === revision.permissionPolicyRef.entityId &&
      p.revisionId === revision.permissionPolicyRef.revisionId,
  );
  if (!policy) {
    return {
      bindingId: binding.id,
      agentRevisionRef,
      capabilityRevisionRef: binding.capabilityRef,
      requirement: binding.requirement,
      eligibility: 'permission-blocked',
      degradedModePermitted,
      findings: ['Agent PermissionPolicy reference could not be resolved.'],
      evidenceRefs: [],
      simulated: true,
    };
  }

  for (const opId of binding.requiredOperationIds) {
    if (policy.safetyProhibitions.includes(opId)) {
      return {
        bindingId: binding.id,
        agentRevisionRef,
        capabilityRevisionRef: binding.capabilityRef,
        requirement: binding.requirement,
        eligibility: 'permission-blocked',
        degradedModePermitted,
        findings: [
          `Operation "${opId}" is prohibited by policy ${policy.id}@${policy.revisionId}.`,
        ],
        evidenceRefs: [policy.id],
        simulated: true,
      };
    }
    const matchingRules = policy.rules.filter((r) => r.operationContractId === opId);
    if (matchingRules.length === 0 || matchingRules.some((r) => r.effect === 'deny')) {
      return {
        bindingId: binding.id,
        agentRevisionRef,
        capabilityRevisionRef: binding.capabilityRef,
        requirement: binding.requirement,
        eligibility: 'permission-blocked',
        degradedModePermitted,
        findings: [
          `Operation "${opId}" required by binding "${binding.id}" is denied or not granted under policy ${policy.id}@${policy.revisionId}.`,
        ],
        evidenceRefs: [policy.id],
        simulated: true,
      };
    }
  }

  return {
    bindingId: binding.id,
    agentRevisionRef,
    capabilityRevisionRef: binding.capabilityRef,
    requirement: binding.requirement,
    eligibility: 'eligible',
    degradedModePermitted,
    findings: [
      `Eligible in frontend simulation (${capRev.capabilityId}@${capRev.version}); live runtime execution remains disabled.`,
    ],
    evidenceRefs: capRev.certificationReceiptRefs,
    simulated: true,
  };
}

export function assessRequiredCapabilityCoverage(params: {
  mission: AgentMission | undefined;
  bindings: readonly AgentCapabilityBinding[];
  assessments: readonly CapabilityBindingAssessment[];
}): {
  allRequiredEligible: boolean;
  degradedOptionalBindingIds: readonly string[];
  blockedRequiredBindingIds: readonly string[];
  uncoveredResponsibilityIds: readonly string[];
  reasons: readonly string[];
} {
  const blockedRequiredBindingIds: string[] = [];
  const degradedOptionalBindingIds: string[] = [];
  const reasons: string[] = [];

  for (const assessment of params.assessments) {
    if (assessment.eligibility === 'eligible') continue;
    if (assessment.requirement === 'required') {
      blockedRequiredBindingIds.push(assessment.bindingId);
      reasons.push(
        `Required capability ${assessment.capabilityRevisionRef.entityId} is "${assessment.eligibility}": ${assessment.findings.join(' ')}`,
      );
    } else if (assessment.degradedModePermitted) {
      degradedOptionalBindingIds.push(assessment.bindingId);
      reasons.push(
        `Optional capability ${assessment.capabilityRevisionRef.entityId} is unavailable ("${assessment.eligibility}"); explicit degraded mode permitted.`,
      );
    } else {
      blockedRequiredBindingIds.push(assessment.bindingId);
      reasons.push(
        `Optional capability ${assessment.capabilityRevisionRef.entityId} is unavailable ("${assessment.eligibility}") without an approved degradation rule.`,
      );
    }
  }

  const coveredRespIds = new Set(params.bindings.flatMap((b) => b.responsibilityIds));
  const uncoveredResponsibilityIds = (params.mission?.responsibilityIds ?? []).filter(
    (respId) => !coveredRespIds.has(respId),
  );

  return {
    allRequiredEligible: blockedRequiredBindingIds.length === 0,
    degradedOptionalBindingIds,
    blockedRequiredBindingIds,
    uncoveredResponsibilityIds,
    reasons,
  };
}

export function buildAgentCapabilityMatrix(params: {
  agents: readonly AgentDefinition[];
  revisionsByAgentId: ReadonlyMap<string, AgentRevision>;
  allBindings: readonly AgentCapabilityBinding[];
  assessmentsByRevisionId: ReadonlyMap<string, readonly CapabilityBindingAssessment[]>;
}): readonly CapabilityMatrixCell[] {
  const cells: CapabilityMatrixCell[] = [];

  for (const agent of params.agents) {
    const rev = params.revisionsByAgentId.get(agent.id);
    if (!rev) continue;
    const bindings = resolveCapabilityBindings(rev, params.allBindings);
    const assessments = params.assessmentsByRevisionId.get(rev.id) ?? [];

    for (const dimension of ALL_CAPABILITY_MATRIX_DIMENSIONS) {
      const dimBindings = bindings.filter((b) => b.matrixDimension === dimension);
      if (dimBindings.length === 0) {
        cells.push({
          agentId: agent.id,
          agentRevisionId: rev.id,
          dimension,
          state: 'not-assigned',
          bindingIds: [],
          capabilityRefs: [],
          summary: 'Not assigned',
        });
        continue;
      }

      const dimAssessments = dimBindings
        .map((b) => assessments.find((a) => a.bindingId === b.id))
        .filter((a): a is CapabilityBindingAssessment => a !== undefined);

      let state: CapabilityMatrixCellState = dimBindings.some((b) => b.assignmentRole === 'primary')
        ? 'primary'
        : 'supporting';

      const hasRequiredUnavailable = dimAssessments.some(
        (a) =>
          a.requirement === 'required' &&
          (a.eligibility === 'missing-reference' ||
            a.eligibility === 'revision-unresolved' ||
            a.eligibility === 'dependency-blocked'),
      );
      const hasBlocked = dimAssessments.some(
        (a) =>
          a.eligibility === 'quarantined' ||
          a.eligibility === 'permission-blocked' ||
          a.eligibility === 'contract-incompatible',
      );
      const hasUnverified = dimAssessments.some(
        (a) =>
          a.eligibility === 'prototype' ||
          a.eligibility === 'certification-required' ||
          a.eligibility === 'runtime-unverified',
      );

      if (hasRequiredUnavailable) {
        state = 'required-unavailable';
      } else if (hasBlocked) {
        state = 'bound-blocked';
      } else if (hasUnverified) {
        state = 'compatibility-unverified';
      }

      cells.push({
        agentId: agent.id,
        agentRevisionId: rev.id,
        dimension,
        state,
        bindingIds: dimBindings.map((b) => b.id),
        capabilityRefs: dimBindings.map((b) => b.capabilityRef),
        summary: `${state} (${dimBindings.map((b) => b.capabilityRef.entityId).join(', ')})`,
      });
    }
  }

  return cells;
}

// ============================================================================
// 3. Contracts & Shared Intelligence / Context Compatibility (Sections 18–20, 40)
// ============================================================================

export function validateInputContract(
  contract: AgentContractSpecification | undefined,
  samplePayloadKeys?: readonly string[],
): ContractValidationResult {
  if (!contract || contract.direction !== 'input') {
    return {
      status: 'invalid',
      reasons: ['Input contract specification is missing or has wrong direction.'],
      missingRequiredFields: [],
    };
  }
  if (contract.unsupportedConstructs.length > 0) {
    return {
      status: 'unsupported',
      reasons: [
        `Schema contains unsupported deterministic constructs: ${contract.unsupportedConstructs.join(', ')}.`,
      ],
      missingRequiredFields: [],
    };
  }
  if (contract.requiredFields.length === 0) {
    return {
      status: 'invalid',
      reasons: ['Input contract must declare at least one required field.'],
      missingRequiredFields: [],
    };
  }
  if (!samplePayloadKeys) {
    return {
      status: 'valid',
      reasons: ['Input contract schema metadata is structurally valid.'],
      missingRequiredFields: [],
    };
  }
  const keySet = new Set(samplePayloadKeys);
  const missing = contract.requiredFields.filter((f) => !keySet.has(f));
  return {
    status: missing.length === 0 ? 'valid' : 'invalid',
    reasons:
      missing.length === 0
        ? ['All required input contract fields are satisfied.']
        : [`Missing required input fields: ${missing.join(', ')}.`],
    missingRequiredFields: missing,
  };
}

export function validateOutputContract(
  contract: AgentContractSpecification | undefined,
  samplePayloadKeys?: readonly string[],
): ContractValidationResult {
  if (!contract || contract.direction !== 'output') {
    return {
      status: 'invalid',
      reasons: ['Output contract specification is missing or has wrong direction.'],
      missingRequiredFields: [],
    };
  }
  if (contract.unsupportedConstructs.length > 0) {
    return {
      status: 'unsupported',
      reasons: [
        `Schema contains unsupported deterministic constructs: ${contract.unsupportedConstructs.join(', ')}.`,
      ],
      missingRequiredFields: [],
    };
  }
  if (!contract.canonicalOwnerModule.trim() || contract.requiredFields.length === 0) {
    return {
      status: 'invalid',
      reasons: ['Output contract must specify required fields and canonicalOwnerModule.'],
      missingRequiredFields: [],
    };
  }
  if (!samplePayloadKeys) {
    return {
      status: 'valid',
      reasons: ['Output contract schema metadata is structurally valid.'],
      missingRequiredFields: [],
    };
  }
  const keySet = new Set(samplePayloadKeys);
  const missing = contract.requiredFields.filter((f) => !keySet.has(f));
  return {
    status: missing.length === 0 ? 'valid' : 'invalid',
    reasons:
      missing.length === 0
        ? ['All required output contract fields are satisfied.']
        : [`Missing required output fields: ${missing.join(', ')}.`],
    missingRequiredFields: missing,
  };
}

export function compareContractCompatibility(
  baseline: AgentContractSpecification | undefined,
  candidate: AgentContractSpecification | undefined,
): {
  compatible: boolean;
  classification: RevisionChangeClassification;
  reasons: readonly string[];
} {
  if (!baseline || !candidate) {
    return {
      compatible: false,
      classification: 'compatibility-unknown',
      reasons: ['Baseline or candidate contract specification could not be resolved.'],
    };
  }

  if (
    baseline.schemaRef.entityId === candidate.schemaRef.entityId &&
    baseline.schemaRef.revisionId === candidate.schemaRef.revisionId
  ) {
    return {
      compatible: true,
      classification: 'compatible',
      reasons: ['Exact same contract identity and revision.'],
    };
  }

  const reasons: string[] = [];
  let breaking = false;

  if (baseline.direction === 'output' && candidate.direction === 'output') {
    for (const reqField of baseline.requiredFields) {
      if (!candidate.requiredFields.includes(reqField)) {
        breaking = true;
        reasons.push(
          `Output contract ${candidate.name}@${candidate.schemaRef.revisionId} removed required field "${reqField}" expected by consumers.`,
        );
      } else if (baseline.fieldTypes[reqField] !== candidate.fieldTypes[reqField]) {
        breaking = true;
        reasons.push(
          `Field "${reqField}" changed type from "${baseline.fieldTypes[reqField]}" to "${candidate.fieldTypes[reqField]}".`,
        );
      }
    }
  } else if (baseline.direction === 'input' && candidate.direction === 'input') {
    for (const newReq of candidate.requiredFields) {
      if (!baseline.requiredFields.includes(newReq)) {
        breaking = true;
        reasons.push(
          `Input contract ${candidate.name}@${candidate.schemaRef.revisionId} added new mandatory input field "${newReq}".`,
        );
      }
    }
  } else {
    return {
      compatible: false,
      classification: 'breaking',
      reasons: ['Cannot compare input contract with output contract.'],
    };
  }

  if (breaking) {
    return { compatible: false, classification: 'breaking', reasons };
  }

  return {
    compatible: true,
    classification: 'expanded',
    reasons: [
      `Contract ${candidate.name}@${candidate.schemaRef.revisionId} preserves all mandatory fields and types.`,
    ],
  };
}

export function resolveModelRequirements(
  revision: AgentRevision,
  modelPolicies: readonly ModelPolicy[],
): ModelPolicy | null {
  return (
    modelPolicies.find(
      (mp) =>
        mp.id === revision.modelPolicyRef.entityId &&
        mp.revisionId === revision.modelPolicyRef.revisionId,
    ) ?? null
  );
}

export function assessModelPolicyCompatibility(params: {
  revision: AgentRevision;
  workspaceId: string;
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
  estimatedInputTokens?: number;
}) {
  // Deterministic validators require zero language-model routes
  if (params.revision.executionBacking === 'deterministic-validator') {
    return {
      eligible: true,
      deterministicNoModelNeeded: true,
      policy: resolveModelRequirements(params.revision, params.modelPolicies),
      routingDecision: null,
      reasons: ['Deterministic validator executes pure schema/rule checks without LLM routing.'],
    };
  }

  const policy = resolveModelRequirements(params.revision, params.modelPolicies);
  if (!policy) {
    return {
      eligible: false,
      deterministicNoModelNeeded: false,
      policy: null,
      routingDecision: null,
      reasons: [
        `Referenced ModelPolicy ${params.revision.modelPolicyRef.entityId}@${params.revision.modelPolicyRef.revisionId} is missing.`,
      ],
    };
  }

  const decision = routeModelRequest(
    {
      workspaceId: params.workspaceId,
      taskRef: {
        entityId: `PREFLIGHT-${params.revision.agentId}`,
        revisionId: params.revision.version,
      },
      requiredCapabilities: policy.requiredCapabilities,
      privacy: policy.privacy,
      allowedProviderIds: policy.allowedProviderIds,
      estimatedInputTokens:
        params.estimatedInputTokens ?? Math.min(6000, policy.maxContextTokens / 2),
      reservedOutputTokens: policy.reservedOutputTokens,
      maxCostMicrosUsd: policy.maxCostMicrosUsd,
      maxLatencyMs: policy.maxLatencyMs,
      preference: policy.preference,
      approvedFallbackRouteIds: policy.approvedFallbackRouteIds,
    },
    params.routes,
    params.models,
    params.providers,
    params.pricingFixtures,
  );

  return {
    eligible: decision.kind === 'selected',
    deterministicNoModelNeeded: false,
    policy,
    routingDecision: decision,
    reasons: decision.reasons,
  };
}

export function resolveContextRequirements(params: {
  revision: AgentRevision;
  workspaceId: string;
  targetContextWorkspaceId?: string;
  scopeMode: ControlPlaneScopeMode;
  contextPolicies: readonly ContextPolicy[];
  memoryPolicies: readonly MemoryPolicy[];
  contextItems: readonly ContextItem[];
}) {
  const contextPolicy =
    params.contextPolicies.find(
      (cp) =>
        cp.id === params.revision.contextPolicyRef.entityId &&
        cp.revisionId === params.revision.contextPolicyRef.revisionId,
    ) ?? null;
  const memoryPolicy =
    params.memoryPolicies.find(
      (mp) =>
        mp.id === params.revision.memoryPolicyRef.entityId &&
        mp.revisionId === params.revision.memoryPolicyRef.revisionId,
    ) ?? null;

  if (!contextPolicy || !memoryPolicy) {
    return {
      resolved: false,
      crossWorkspaceDenied: false,
      contextPolicy,
      memoryPolicy,
      authorizedItemCount: 0,
      omittedItemCount: 0,
      reasons: ['ContextPolicy or MemoryPolicy reference could not be resolved.'],
    };
  }

  const requestedWs = params.targetContextWorkspaceId ?? params.workspaceId;
  if (requestedWs !== params.workspaceId) {
    return {
      resolved: false,
      crossWorkspaceDenied: true,
      contextPolicy,
      memoryPolicy,
      authorizedItemCount: 0,
      omittedItemCount: params.contextItems.length,
      reasons: [
        `Cross-workspace context request (${params.workspaceId} -> ${requestedWs}) denied by ContextPolicy "${contextPolicy.name}".`,
      ],
    };
  }

  const filtered = filterAuthorizedContext(
    params.contextItems,
    params.workspaceId,
    contextPolicy,
    params.scopeMode,
  );

  return {
    resolved: true,
    crossWorkspaceDenied: false,
    contextPolicy,
    memoryPolicy,
    authorizedItemCount: filtered.authorized.length,
    omittedItemCount: filtered.omittedCount,
    reasons: [
      params.scopeMode === 'global-configuration'
        ? 'Global Configuration mode hides all workspace operational context items.'
        : `Resolved "${contextPolicy.name}" (${filtered.authorized.length} authorized items in ${params.workspaceId}; cross-workspace read prohibited).`,
    ],
  };
}

// ============================================================================
// 4. Authority Envelope & Use-vs-Edit Separation (Sections 21–22, 40)
// ============================================================================

export function resolveEffectiveAuthority(params: {
  agent: AgentDefinition;
  revision: AgentRevision;
  workspaceId: string;
  targetWorkspaceId?: string;
  permissionPolicies: readonly PermissionPolicy[];
  activePolicyRevisionId: string;
  budgetSummary: BudgetAvailabilitySummary | null;
  estimatedOperationCostMicrosUsd?: number;
}): readonly AuthorityEnvelopeRow[] {
  const policy = params.permissionPolicies.find(
    (p) =>
      p.id === params.revision.permissionPolicyRef.entityId &&
      p.revisionId === params.revision.permissionPolicyRef.revisionId,
  );

  const referenceMatrix: ReadonlyArray<{
    operationId: string;
    operationLabel: string;
    targetOwner: string;
    resourceKind: string;
    resourceId: string;
    targetWorkspaceId: string;
    probeModes: readonly ('observe' | 'propose' | 'stage' | 'execute-with-approval')[];
  }> = [
    {
      operationId: 'op-read-approved-scene-brief',
      operationLabel: 'Read approved scene brief',
      targetOwner: 'Script',
      resourceKind: 'scene-brief',
      resourceId: 'SC-03',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['observe'],
    },
    {
      operationId: 'op-inspect-staged-media',
      operationLabel: 'Inspect staged image',
      targetOwner: 'AI System Staging',
      resourceKind: 'staged-artifact',
      resourceId: 'ART-STG-901',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['observe'],
    },
    {
      operationId: 'op-stage-review-report',
      operationLabel: 'Produce review report',
      targetOwner: 'AI System Staging',
      resourceKind: 'staged-artifact',
      resourceId: 'ART-STG-901',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['stage', 'propose'],
    },
    {
      operationId: 'op-request-asset-registration',
      operationLabel: 'Propose asset registration',
      targetOwner: 'Media Library',
      resourceKind: 'staged-artifact',
      resourceId: 'ART-STG-901',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['propose', 'execute-with-approval'],
    },
    {
      operationId: 'op-commit-canonical-library-asset',
      operationLabel: 'Commit canonical asset registration',
      targetOwner: 'Media Library',
      resourceKind: 'library-asset',
      resourceId: 'LIB-CANONICAL',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['execute-with-approval', 'stage'],
    },
    {
      operationId: 'op-overwrite-approved-storyboard',
      operationLabel: 'Modify approved storyboard',
      targetOwner: 'Storyboard',
      resourceKind: 'storyboard',
      resourceId: 'SB-SC03',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['stage', 'execute-with-approval'],
    },
    {
      operationId: 'op-publish-channel-content',
      operationLabel: 'Publish content',
      targetOwner: 'Channels',
      resourceKind: 'channel-publication',
      resourceId: 'CHN-MAIN',
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['execute-with-approval'],
    },
    {
      operationId: 'op-modify-agent-self-dna',
      operationLabel: 'Change own instructions',
      targetOwner: 'AI System Agents',
      resourceKind: 'agent-definition',
      resourceId: params.agent.id,
      targetWorkspaceId: params.targetWorkspaceId ?? params.workspaceId,
      probeModes: ['stage', 'execute-with-approval'],
    },
    {
      operationId: 'op-read-approved-scene-brief',
      operationLabel: 'Read another workspace',
      targetOwner: 'Workspace Isolation Gateway',
      resourceKind: 'scene-brief',
      resourceId: 'SC-03',
      targetWorkspaceId: 'foreign-restricted-ws',
      probeModes: ['observe'],
    },
  ];

  const budgetBlocked =
    params.budgetSummary !== null &&
    (params.budgetSummary.exhausted ||
      (params.estimatedOperationCostMicrosUsd !== undefined &&
        params.budgetSummary.availableMicrosUsd < params.estimatedOperationCostMicrosUsd));

  return referenceMatrix.map((row) => {
    if (!policy) {
      return {
        operationId: row.operationId,
        operationLabel: row.operationLabel,
        targetOwner: row.targetOwner,
        resourceKind: row.resourceKind,
        configuredMaxState: 'unresolved',
        taskEffectiveState: 'unresolved',
        policyRef: params.revision.permissionPolicyRef,
        reason: 'PermissionPolicy reference could not be resolved in Governance registry.',
      };
    }

    const isStalePolicy = policy.revisionId !== params.activePolicyRevisionId;

    // Cross-workspace row explicitly demonstrates default workspace isolation
    if (row.targetWorkspaceId !== params.workspaceId) {
      const foreignEval = evaluatePermissionPolicy(
        {
          actorRef: { kind: 'agent', id: params.agent.id },
          agentRevisionRef: { entityId: params.agent.id, revisionId: params.revision.id },
          workspaceId: params.workspaceId,
          targetWorkspaceId: row.targetWorkspaceId,
          projectId: 'proj-sc03-departure',
          operationContractId: row.operationId,
          resourceKind: row.resourceKind,
          resourceId: row.resourceId,
          expectedResourceRevisionId: 'r7',
          actualResourceRevisionId: 'r7',
          targetOwner: row.targetOwner,
          dataClassification: 'workspace-internal',
          providerId: 'prv-cloud-beta-vision',
          requestedAuthorityMode: 'observe',
          evaluatedAt: '2026-12-04T10:00:00Z',
        },
        policy,
        params.revision.allowedWorkspaceIds,
      );
      return {
        operationId: row.operationId,
        operationLabel: row.operationLabel,
        targetOwner: row.targetOwner,
        resourceKind: row.resourceKind,
        configuredMaxState: 'scope-mismatch',
        taskEffectiveState: foreignEval.effect === 'deny' ? 'scope-mismatch' : 'unresolved',
        policyRef: params.revision.permissionPolicyRef,
        reason:
          'Denied by default workspace isolation boundary (cross-workspace access prohibited).',
      };
    }

    // Hard safety prohibitions or explicit deny rules -> explicitly-denied
    const isHardProhibited = policy.safetyProhibitions.includes(row.operationId);
    const hasExplicitDenyRule = policy.rules.some(
      (r) => r.operationContractId === row.operationId && r.effect === 'deny',
    );
    if (isHardProhibited || hasExplicitDenyRule) {
      return {
        operationId: row.operationId,
        operationLabel: row.operationLabel,
        targetOwner: row.targetOwner,
        resourceKind: row.resourceKind,
        configuredMaxState: 'explicitly-denied',
        taskEffectiveState: 'explicitly-denied',
        policyRef: params.revision.permissionPolicyRef,
        reason: isHardProhibited
          ? `Prohibited by Governance safety policy (${row.operationId}); human approval cannot override.`
          : `Explicitly denied by rule in ${policy.id}@${policy.revisionId}.`,
      };
    }

    // Evaluate configured rules via canonical V20 evaluatePermissionPolicy
    let configuredState: EffectiveAuthorityState = 'not-granted';
    let matchedReason = `No rule grants "${row.operationId}" to ${params.agent.id}; domain owner retains commit authority.`;

    for (const mode of row.probeModes) {
      const res = evaluatePermissionPolicy(
        {
          actorRef: { kind: 'agent', id: params.agent.id },
          agentRevisionRef: { entityId: params.agent.id, revisionId: params.revision.id },
          workspaceId: params.workspaceId,
          targetWorkspaceId: params.workspaceId,
          projectId: 'proj-sc03-departure',
          operationContractId: row.operationId,
          resourceKind: row.resourceKind,
          resourceId: row.resourceId,
          expectedResourceRevisionId: 'r1',
          actualResourceRevisionId: 'r1',
          targetOwner: row.targetOwner,
          dataClassification: 'workspace-internal',
          providerId: 'prv-cloud-beta-vision',
          requestedAuthorityMode: mode,
          evaluatedAt: '2026-12-04T10:00:00Z',
        },
        policy,
        params.revision.allowedWorkspaceIds,
      );
      if (res.effect === 'allow') {
        configuredState = 'allowed-by-policy';
        matchedReason = res.reasons[0] ?? 'Allowed by canonical PermissionPolicy.';
        break;
      }
      if (res.effect === 'require-approval') {
        configuredState = 'requires-approval';
        matchedReason =
          res.reasons[0] ?? 'Requires explicit human approval and single-use execution grant.';
      }
    }

    let taskState: EffectiveAuthorityState = configuredState;
    let finalReason = matchedReason;

    if (!params.revision.allowedWorkspaceIds.includes(params.workspaceId)) {
      taskState = 'scope-mismatch';
      finalReason = `Agent revision ${params.revision.version} is not authorized in workspace "${params.workspaceId}".`;
    } else if (isStalePolicy && configuredState !== 'not-granted') {
      taskState = 'stale-policy-reference';
      finalReason = `Bound policy ${policy.id}@${policy.revisionId} is stale relative to active ${params.activePolicyRevisionId}.`;
    } else if (
      budgetBlocked &&
      (configuredState === 'allowed-by-policy' || configuredState === 'requires-approval')
    ) {
      taskState = 'budget-blocked';
      finalReason =
        'Configured by policy, but task-specific execution is blocked by exhausted budget.';
    }

    return {
      operationId: row.operationId,
      operationLabel: row.operationLabel,
      targetOwner: row.targetOwner,
      resourceKind: row.resourceKind,
      configuredMaxState: configuredState,
      taskEffectiveState: taskState,
      policyRef: params.revision.permissionPolicyRef,
      reason: finalReason,
    };
  });
}

export function evaluateAgentManagementPermission(
  role: HumanOperatorRole,
  action: AgentManagementAction,
): { allowed: boolean; reason: string } {
  const matrix: Readonly<Record<HumanOperatorRole, readonly AgentManagementAction[]>> = {
    'read-only-auditor': ['inspect-metadata'],
    'creative-producer-invoker': ['inspect-metadata', 'reference-agent', 'request-invocation'],
    'agent-engineer': [
      'inspect-metadata',
      'reference-agent',
      'request-invocation',
      'edit-agent-draft',
      'change-policy-binding',
      'request-evaluation',
    ],
    'governance-lead': [
      'inspect-metadata',
      'reference-agent',
      'request-invocation',
      'edit-agent-draft',
      'change-policy-binding',
      'request-evaluation',
      'request-release',
      'request-quarantine',
      'request-retirement',
    ],
  };

  const allowed = matrix[role].includes(action);
  return {
    allowed,
    reason: allowed
      ? `Role "${role}" is permitted to perform "${action}" in simulated workbench.`
      : `Role "${role}" cannot perform "${action}" (invocation rights never grant configuration-edit or release authority).`,
  };
}

// ============================================================================
// 5. Councils, Minimality Guardrails & 9-Way Handoff Delegation (Sections 23–25, 40)
// ============================================================================

export function validateDelegationEnvelope(params: {
  handoff: AgentHandoff;
  originatingActorAllowedOps: readonly string[];
  workspaceAllowedOps: readonly string[];
  parentTaskAllowedOps: readonly string[];
  sourceDelegationPolicy: DelegationPolicy | undefined;
  receivingAgent: AgentDefinition | undefined;
  receivingRevision: AgentRevision | undefined;
  receivingPermissionPolicy: PermissionPolicy | undefined;
  executionGrants: readonly ExecutionGrant[];
  operationSnapshots?: readonly OperationSnapshot[];
  operationContracts: readonly OperationContract[];
  targetProviderLocation: 'local' | 'cloud';
  allowExternalCloudTransfer: boolean;
  remainingBudgetMicrosUsd: number;
  nowIso: string;
}): {
  valid: boolean;
  effectiveOperations: readonly string[];
  cycleDetected: boolean;
  remainingDepth: number;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  const { handoff } = params;
  const remainingDepth = handoff.maxDelegationDepth - handoff.currentDelegationDepth;

  // Depth check (Fixture J)
  if (
    handoff.currentDelegationDepth >= handoff.maxDelegationDepth ||
    (params.sourceDelegationPolicy &&
      handoff.currentDelegationDepth >= params.sourceDelegationPolicy.maxDelegationDepth)
  ) {
    reasons.push(
      `Delegation depth limit reached (current depth ${handoff.currentDelegationDepth}, max allowed ${Math.min(handoff.maxDelegationDepth, params.sourceDelegationPolicy?.maxDelegationDepth ?? handoff.maxDelegationDepth)}).`,
    );
  }

  // Recursive / cycle detection (Fixture K)
  const targetAgentId = handoff.toAgentRevisionRef.entityId;
  const cycleDetected =
    targetAgentId === handoff.fromAgentRevisionRef.entityId ||
    handoff.visitedAgentIds.includes(targetAgentId);
  if (cycleDetected && (params.sourceDelegationPolicy?.prohibitRecursiveSelfDelegation ?? true)) {
    reasons.push(
      `Recursive or cyclic delegation rejected: target "${targetAgentId}" already appears in visited chain [${handoff.visitedAgentIds.join(' -> ')}].`,
    );
  }

  if (!params.sourceDelegationPolicy || !params.sourceDelegationPolicy.allowOutboundDelegation) {
    reasons.push('Source agent DelegationPolicy does not permit outbound delegation.');
  } else {
    if (!params.sourceDelegationPolicy.allowedTargetAgentIds.includes(targetAgentId)) {
      reasons.push(
        `Target agent "${targetAgentId}" is not in source DelegationPolicy allowedTargetAgentIds.`,
      );
    }
    if (!params.sourceDelegationPolicy.allowedReturnModes.includes(handoff.returnMode)) {
      reasons.push(
        `Handoff returnMode "${handoff.returnMode}" is not permitted by source DelegationPolicy.`,
      );
    }
  }

  if (!params.receivingAgent || !params.receivingRevision) {
    reasons.push(
      `Receiving agent revision ${targetAgentId}@${handoff.toAgentRevisionRef.revisionId} could not be resolved.`,
    );
  } else {
    if (!params.receivingRevision.allowedWorkspaceIds.includes(handoff.workspaceId)) {
      reasons.push(
        `Receiving agent ${targetAgentId} is not authorized for workspace "${handoff.workspaceId}".`,
      );
    }
  }

  if (!params.allowExternalCloudTransfer && params.targetProviderLocation === 'cloud') {
    reasons.push(
      'Data-transfer restriction prohibits delegating restricted context to cloud route.',
    );
  }

  if (handoff.allocatedBudgetMicrosUsd > params.remainingBudgetMicrosUsd) {
    reasons.push(
      `Allocated handoff budget (${handoff.allocatedBudgetMicrosUsd} microdollars) exceeds remaining task budget (${params.remainingBudgetMicrosUsd} microdollars).`,
    );
  }

  if (!(Date.parse(handoff.expiresAt) > Date.parse(params.nowIso))) {
    reasons.push(
      `Handoff envelope expired at ${handoff.expiresAt} (evaluated at ${params.nowIso}).`,
    );
  }

  // 9-way Delegated Authority Intersection across requested operations
  const receivingPolicyOps = new Set(
    (params.receivingPermissionPolicy?.rules ?? [])
      .filter((r) => r.effect !== 'deny' && r.allowedWorkspaceIds.includes(handoff.workspaceId))
      .map((r) => r.operationContractId),
  );
  const prohibitedOps = new Set(params.receivingPermissionPolicy?.safetyProhibitions ?? []);

  const grant = handoff.delegatedGrantRef
    ? params.executionGrants.find((g) => g.id === handoff.delegatedGrantRef)
    : undefined;
  let grantAllowedOps = new Set<string>();
  if (grant) {
    const snap = params.operationSnapshots?.find((s) => s.id === grant.operationSnapshotId);
    if (snap) {
      grantAllowedOps = new Set([snap.operationContractRef.entityId]);
    } else {
      grantAllowedOps = new Set(handoff.delegatedOperationIds);
    }
    if (grant.consumedUses >= grant.maxUses || grant.revokedAt !== null) {
      reasons.push(
        `Delegated ExecutionGrant "${grant.id}" is inactive or consumed (${grant.consumedUses}/${grant.maxUses} uses, revokedAt=${grant.revokedAt ?? 'none'}).`,
      );
    }
  }

  const effectiveOperations: string[] = [];
  for (const opId of handoff.delegatedOperationIds) {
    const contract = params.operationContracts.find((c) => c.id === opId);
    const requiresExplicitGrant =
      Boolean(params.sourceDelegationPolicy?.requireOperationGrant) ||
      contract?.requiredAuthorityMode === 'execute-with-approval' ||
      Boolean(contract?.mutatesCanonicalDomain) ||
      opId === 'op-request-asset-registration' ||
      opId === 'op-commit-canonical-library-asset';

    if (requiresExplicitGrant && (!grant || !grantAllowedOps.has(opId))) {
      reasons.push(
        `Operation "${opId}" requires a valid active ExecutionGrant; null or unmatched grant cannot authorize it.`,
      );
      continue;
    }

    const inIntersection =
      params.originatingActorAllowedOps.includes(opId) &&
      params.workspaceAllowedOps.includes(opId) &&
      params.parentTaskAllowedOps.includes(opId) &&
      receivingPolicyOps.has(opId) &&
      !prohibitedOps.has(opId);

    if (!inIntersection) {
      reasons.push(
        `Operation "${opId}" fails the 9-way Delegated Authority Intersection (child agent cannot gain broader authority than caller, workspace, task, or receiving policy).`,
      );
    } else {
      effectiveOperations.push(opId);
    }
  }

  return {
    valid: reasons.length === 0,
    effectiveOperations,
    cycleDetected,
    remainingDepth: Math.max(0, remainingDepth),
    reasons,
  };
}

export function validateHandoff(params: {
  handoff: AgentHandoff;
  agents: readonly AgentDefinition[];
  revisions: readonly AgentRevision[];
  contracts: readonly AgentContractSpecification[];
  quarantines: readonly AgentQuarantineRecord[];
  delegationPolicies: readonly DelegationPolicy[];
  permissionPolicies: readonly PermissionPolicy[];
  executionGrants: readonly ExecutionGrant[];
  operationSnapshots?: readonly OperationSnapshot[];
  operationContracts: readonly OperationContract[];
  originatingActorAllowedOps: readonly string[];
  workspaceAllowedOps: readonly string[];
  parentTaskAllowedOps: readonly string[];
  authorizedContextSnapshotIds: readonly string[];
  remainingBudgetMicrosUsd: number;
  nowIso: string;
}) {
  const reasons: string[] = [];
  const { handoff } = params;

  const sourceRev = params.revisions.find(
    (r) =>
      r.agentId === handoff.fromAgentRevisionRef.entityId &&
      r.id === handoff.fromAgentRevisionRef.revisionId,
  );
  const targetAgent = params.agents.find((a) => a.id === handoff.toAgentRevisionRef.entityId);
  const targetRev = params.revisions.find(
    (r) =>
      r.agentId === handoff.toAgentRevisionRef.entityId &&
      r.id === handoff.toAgentRevisionRef.revisionId,
  );

  if (!sourceRev) {
    reasons.push('Source agent revision could not be resolved.');
  }
  if (!targetAgent || !targetRev) {
    reasons.push('Target receiving agent or revision could not be resolved.');
  } else {
    const availability = resolveAgentAvailability(targetAgent, targetRev, params.quarantines);
    const revState = resolveAgentRevisionState(targetRev);
    if (availability !== 'enabled' || revState !== 'released') {
      reasons.push(
        `Target agent ${targetAgent.id}@${targetRev.version} is not eligible (state="${revState}", availability="${availability}").`,
      );
    }

    if (
      targetRev.outputSchemaRef.entityId !== handoff.outputContractRef.entityId ||
      targetRev.outputSchemaRef.revisionId !== handoff.outputContractRef.revisionId
    ) {
      reasons.push(
        `Handoff output contract ${handoff.outputContractRef.entityId}@${handoff.outputContractRef.revisionId} does not match receiving agent output contract ${targetRev.outputSchemaRef.entityId}@${targetRev.outputSchemaRef.revisionId}.`,
      );
    }
  }

  if (!params.authorizedContextSnapshotIds.includes(handoff.contextSnapshotRef.entityId)) {
    reasons.push(
      `Context snapshot "${handoff.contextSnapshotRef.entityId}" is not authorized for workspace "${handoff.workspaceId}".`,
    );
  }

  const sourceDelPolicy = sourceRev?.delegationPolicyRef
    ? params.delegationPolicies.find(
        (d) =>
          d.id === sourceRev.delegationPolicyRef!.entityId &&
          d.revisionId === sourceRev.delegationPolicyRef!.revisionId,
      )
    : undefined;
  const targetPermPolicy = targetRev
    ? params.permissionPolicies.find(
        (p) =>
          p.id === targetRev.permissionPolicyRef.entityId &&
          p.revisionId === targetRev.permissionPolicyRef.revisionId,
      )
    : undefined;

  const envelope = validateDelegationEnvelope({
    handoff,
    originatingActorAllowedOps: params.originatingActorAllowedOps,
    workspaceAllowedOps: params.workspaceAllowedOps,
    parentTaskAllowedOps: params.parentTaskAllowedOps,
    sourceDelegationPolicy: sourceDelPolicy,
    receivingAgent: targetAgent,
    receivingRevision: targetRev,
    receivingPermissionPolicy: targetPermPolicy,
    executionGrants: params.executionGrants,
    operationSnapshots: params.operationSnapshots,
    operationContracts: params.operationContracts,
    targetProviderLocation: 'cloud',
    allowExternalCloudTransfer: true,
    remainingBudgetMicrosUsd: params.remainingBudgetMicrosUsd,
    nowIso: params.nowIso,
  });

  reasons.push(...envelope.reasons);

  const responsibilityOwnerId = !handoff.objective.trim()
    ? null
    : handoff.returnMode === 'return-result'
      ? handoff.fromAgentRevisionRef.entityId
      : handoff.toAgentRevisionRef.entityId;

  if (!responsibilityOwnerId) {
    reasons.push('Responsibility owner is ambiguous because handoff objective is empty.');
  }

  return {
    valid: reasons.length === 0,
    responsibilityOwnerId,
    effectiveDelegatedOperations: envelope.effectiveOperations,
    remainingDepth: envelope.remainingDepth,
    cycleDetected: envelope.cycleDetected,
    reasons,
  };
}

export function validateCouncilRoleAssignment(params: {
  role: CouncilRoleRequirement;
  candidateAgent: AgentDefinition;
  candidateRevision: AgentRevision;
  workspaceId: string;
  allBindings: readonly AgentCapabilityBinding[];
  bindingAssessments: readonly CapabilityBindingAssessment[];
  quarantines: readonly AgentQuarantineRecord[];
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
}): { eligible: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  const { role, candidateAgent, candidateRevision } = params;

  if (
    role.pinnedAgentRevisionRef &&
    (role.pinnedAgentRevisionRef.entityId !== candidateAgent.id ||
      role.pinnedAgentRevisionRef.revisionId !== candidateRevision.id)
  ) {
    reasons.push(
      `Role "${role.label}" pins ${role.pinnedAgentRevisionRef.entityId}@${role.pinnedAgentRevisionRef.revisionId}.`,
    );
  }

  const revState = resolveAgentRevisionState(candidateRevision);
  const availability = resolveAgentAvailability(
    candidateAgent,
    candidateRevision,
    params.quarantines,
  );
  if (revState !== 'released') {
    reasons.push(`Revision ${candidateRevision.version} is "${revState}" (must be "released").`);
  }
  if (availability !== 'enabled') {
    reasons.push(`Agent ${candidateAgent.id} availability is "${availability}".`);
  }
  if (!candidateRevision.allowedWorkspaceIds.includes(params.workspaceId)) {
    reasons.push(
      `Agent ${candidateAgent.id} is not authorized in workspace "${params.workspaceId}".`,
    );
  }

  const bindings = resolveCapabilityBindings(candidateRevision, params.allBindings);
  const eligibleCapIds = new Set(
    bindings
      .filter((b) => {
        const ass = params.bindingAssessments.find((a) => a.bindingId === b.id);
        return !ass || ass.eligibility === 'eligible';
      })
      .map((b) => b.capabilityRef.entityId),
  );

  for (const reqCap of role.requiredCapabilityIds) {
    if (!eligibleCapIds.has(reqCap)) {
      reasons.push(
        `Missing or ineligible required capability "${reqCap}" for role "${role.label}".`,
      );
    }
  }

  if (
    candidateRevision.outputSchemaRef.entityId !== role.expectedOutputSchemaRef.entityId ||
    candidateRevision.outputSchemaRef.revisionId !== role.expectedOutputSchemaRef.revisionId
  ) {
    reasons.push(
      `Output contract ${candidateRevision.outputSchemaRef.entityId}@${candidateRevision.outputSchemaRef.revisionId} does not match role expectation ${role.expectedOutputSchemaRef.entityId}@${role.expectedOutputSchemaRef.revisionId}.`,
    );
  }

  const modelCompat = assessModelPolicyCompatibility({
    revision: candidateRevision,
    workspaceId: params.workspaceId,
    modelPolicies: params.modelPolicies,
    routes: params.routes,
    models: params.models,
    providers: params.providers,
    pricingFixtures: params.pricingFixtures,
  });
  if (!modelCompat.eligible) {
    reasons.push(`Model policy incompatible: ${modelCompat.reasons.join(' ')}`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

export function resolveCouncilCandidates(params: {
  role: CouncilRoleRequirement;
  agents: readonly AgentDefinition[];
  revisions: readonly AgentRevision[];
  workspaceId: string;
  allBindings: readonly AgentCapabilityBinding[];
  assessmentsByRevisionId: ReadonlyMap<string, readonly CapabilityBindingAssessment[]>;
  quarantines: readonly AgentQuarantineRecord[];
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
}): {
  eligibleRevisions: readonly AgentRevision[];
  exclusions: readonly CouncilCandidateExclusion[];
} {
  const eligibleRevisions: AgentRevision[] = [];
  const exclusions: CouncilCandidateExclusion[] = [];

  for (const agent of params.agents) {
    const revId = agent.defaultReleasedRevisionId ?? agent.activeRevisionId;
    const rev = params.revisions.find((r) => r.id === revId && r.agentId === agent.id);
    if (!rev) continue;

    const check = validateCouncilRoleAssignment({
      role: params.role,
      candidateAgent: agent,
      candidateRevision: rev,
      workspaceId: params.workspaceId,
      allBindings: params.allBindings,
      bindingAssessments: params.assessmentsByRevisionId.get(rev.id) ?? [],
      quarantines: params.quarantines,
      modelPolicies: params.modelPolicies,
      routes: params.routes,
      models: params.models,
      providers: params.providers,
      pricingFixtures: params.pricingFixtures,
    });

    if (check.eligible) {
      eligibleRevisions.push(rev);
    } else {
      exclusions.push({
        agentId: agent.id,
        revisionId: rev.id,
        roleRequirementId: params.role.id,
        reasons: check.reasons,
      });
    }
  }

  return { eligibleRevisions, exclusions };
}

export function composeMinimalCouncil(params: {
  profile: CouncilProfile;
  workspaceId: string;
  requiresIndependentCritique: boolean;
  requiresCrossDomainCoordination: boolean;
  requireDistinctModelForIndependence?: boolean;
  availableBudgetMicrosUsd: number;
  agents: readonly AgentDefinition[];
  revisions: readonly AgentRevision[];
  allBindings: readonly AgentCapabilityBinding[];
  assessmentsByRevisionId: ReadonlyMap<string, readonly CapabilityBindingAssessment[]>;
  quarantines: readonly AgentQuarantineRecord[];
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
}): CouncilCompositionPreview {
  const exclusions: CouncilCandidateExclusion[] = [];
  const assignments: CouncilRoleAssignment[] = [];
  const omittedOptionalRoleIds: string[] = [];
  const unfilledRequiredRoleIds: string[] = [];
  const findings: string[] = [];

  // Minimality calculation via canonical V20 selectCouncilPattern
  const patternSelection = selectCouncilPattern({
    deterministicValidatorAvailable: params.profile.pattern === 'deterministic-pipeline',
    requiredCapabilityCount: params.profile.roleRequirements.filter((r) => r.required).length,
    requiresIndependentCritique: params.requiresIndependentCritique,
    crossDomainCoordination: params.requiresCrossDomainCoordination,
    riskLevel: params.requiresIndependentCritique ? 'moderate' : 'low',
    unresolvedPolicyConflict: false,
    availableBudgetMicrosUsd: params.availableBudgetMicrosUsd,
    minSingleAgentCostMicrosUsd: 16_000,
    minCouncilCostMicrosUsd: 38_000,
    maxLatencyMs: 8000,
  });

  const usedAgentIds = new Set<string>();
  const assignedByRoleId = new Map<string, AgentRevision>();
  let independenceSatisfied = true;

  for (const role of params.profile.roleRequirements) {
    // Minimality guardrail: omit optional coordinator when task does not need cross-domain coordination,
    // and omit optional critic when independent review is not required!
    if (!role.required) {
      const isCoordinatorSlot = role.roleId.includes('coordinator');
      const isCriticSlot = role.roleId.includes('critic');
      if (isCoordinatorSlot && !params.requiresCrossDomainCoordination) {
        omittedOptionalRoleIds.push(role.id);
        continue;
      }
      if (isCriticSlot && !params.requiresIndependentCritique) {
        omittedOptionalRoleIds.push(role.id);
        continue;
      }
    }

    const resolved = resolveCouncilCandidates({
      role,
      agents: params.agents,
      revisions: params.revisions,
      workspaceId: params.workspaceId,
      allBindings: params.allBindings,
      assessmentsByRevisionId: params.assessmentsByRevisionId,
      quarantines: params.quarantines,
      modelPolicies: params.modelPolicies,
      routes: params.routes,
      models: params.models,
      providers: params.providers,
      pricingFixtures: params.pricingFixtures,
    });
    exclusions.push(...resolved.exclusions);

    // Enforce distinct agent identity and independenceFromRoleIds (Fixture L)
    const independentCandidate = resolved.eligibleRevisions.find((cand) => {
      if (usedAgentIds.has(cand.agentId)) return false;
      for (const otherRoleId of role.independenceFromRoleIds) {
        const prior = assignedByRoleId.get(otherRoleId);
        if (!prior) continue;
        if (prior.agentId === cand.agentId) return false;
        if (
          params.requireDistinctModelForIndependence &&
          prior.modelPolicyRef.entityId === cand.modelPolicyRef.entityId
        ) {
          return false;
        }
      }
      return true;
    });

    if (!independentCandidate) {
      if (role.independenceFromRoleIds.length > 0 && resolved.eligibleRevisions.length > 0) {
        independenceSatisfied = false;
        findings.push(
          `Role "${role.label}" could not satisfy independent-verification requirement against [${role.independenceFromRoleIds.join(', ')}] (shared identity or shared model/evidence policy). Escalate to human review.`,
        );
      }
      if (role.required || (role.roleId.includes('critic') && params.requiresIndependentCritique)) {
        unfilledRequiredRoleIds.push(role.id);
        findings.push(`Required role slot "${role.label}" has no eligible independent candidate.`);
      } else {
        omittedOptionalRoleIds.push(role.id);
      }
      continue;
    }

    if (assignments.length >= params.profile.maxParticipants) {
      if (role.required) {
        unfilledRequiredRoleIds.push(role.id);
        findings.push(
          `Council maxParticipants limit (${params.profile.maxParticipants}) reached before filling required role "${role.label}".`,
        );
      } else {
        omittedOptionalRoleIds.push(role.id);
      }
      continue;
    }

    usedAgentIds.add(independentCandidate.agentId);
    assignedByRoleId.set(role.roleId, independentCandidate);
    assignments.push({
      roleRequirementId: role.id,
      agentRevisionRef: {
        entityId: independentCandidate.agentId,
        revisionId: independentCandidate.id,
      },
    });
  }

  const perAgentEst = 16_000;
  const coordinationOverhead = assignments.length > 1 ? (assignments.length - 1) * 6_500 : 0;
  const totalEstCost = assignments.length * perAgentEst + coordinationOverhead;

  if (totalEstCost > params.availableBudgetMicrosUsd) {
    return {
      profileId: params.profile.id,
      recommendedPattern: 'escalation',
      result: {
        kind: 'blocked',
        findings: [
          `Estimated council cost (${totalEstCost} microdollars) exceeds available budget (${params.availableBudgetMicrosUsd} microdollars).`,
        ],
      },
      exclusions,
      estimatedCoordinationCostMicrosUsd: coordinationOverhead,
      remainingBudgetMicrosUsd: params.availableBudgetMicrosUsd,
      independenceSatisfied,
      requiresHumanEscalation: true,
      truthLabel: 'Simulated run',
    };
  }

  if (!independenceSatisfied) {
    return {
      profileId: params.profile.id,
      recommendedPattern: 'escalation',
      result: {
        kind: 'blocked',
        findings,
      },
      exclusions,
      estimatedCoordinationCostMicrosUsd: coordinationOverhead,
      remainingBudgetMicrosUsd: params.availableBudgetMicrosUsd,
      independenceSatisfied: false,
      requiresHumanEscalation: true,
      truthLabel: 'Simulated run',
    };
  }

  if (unfilledRequiredRoleIds.length > 0) {
    return {
      profileId: params.profile.id,
      recommendedPattern: patternSelection.recommendedMode,
      result: {
        kind: 'incomplete',
        unfilledRequiredRoleIds,
        findings,
      },
      exclusions,
      estimatedCoordinationCostMicrosUsd: coordinationOverhead,
      remainingBudgetMicrosUsd: Math.max(0, params.availableBudgetMicrosUsd - totalEstCost),
      independenceSatisfied,
      requiresHumanEscalation: true,
      truthLabel: 'Simulated run',
    };
  }

  const effectivePattern =
    assignments.length === 1 ? 'single-agent' : patternSelection.recommendedMode;

  return {
    profileId: params.profile.id,
    recommendedPattern: effectivePattern,
    result: {
      kind: 'eligible',
      assignments,
      omittedOptionalRoleIds,
      rationale: [
        assignments.length === 1
          ? 'Minimality guardrail applied: 1 specialist satisfies all required responsibilities; Coordinator and extra critics omitted.'
          : `Composed minimum sufficient ${assignments.length}-agent "${effectivePattern}" preview (${omittedOptionalRoleIds.length} optional slots omitted).`,
        'Composition preview is simulated and does not create a live CouncilSession.',
      ],
    },
    exclusions,
    estimatedCoordinationCostMicrosUsd: coordinationOverhead,
    remainingBudgetMicrosUsd: params.availableBudgetMicrosUsd - totalEstCost,
    independenceSatisfied: true,
    requiresHumanEscalation: false,
    truthLabel: 'Simulated run',
  };
}

// ============================================================================
// 6. Relationships, Jaccard Overlap, Capability Gaps & Collisions (Sections 26–29, 40)
// ============================================================================

export function calculateJaccardSimilarity(
  leftIds: readonly string[],
  rightIds: readonly string[],
): {
  comparability: 'comparable' | 'not-comparable';
  similarityRatio: number | null;
  sharedIds: readonly string[];
  unionCount: number;
  percentageFormatted: string;
} {
  const setA = new Set(leftIds);
  const setB = new Set(rightIds);

  if (setA.size === 0 && setB.size === 0) {
    return {
      comparability: 'not-comparable',
      similarityRatio: null,
      sharedIds: [],
      unionCount: 0,
      percentageFormatted: 'Not comparable (0 / 0)',
    };
  }

  const sharedIds = [...setA].filter((id) => setB.has(id)).sort();
  const unionSet = new Set([...setA, ...setB]);
  const unionCount = unionSet.size;
  const ratio = sharedIds.length / unionCount;

  return {
    comparability: 'comparable',
    similarityRatio: ratio,
    sharedIds,
    unionCount,
    percentageFormatted: `${(ratio * 100).toFixed(2)}% (${sharedIds.length} / ${unionCount})`,
  };
}

export function assessAgentOverlap(params: {
  leftAgent: AgentDefinition;
  leftRevision: AgentRevision;
  leftMission: AgentMission | undefined;
  leftBindings: readonly AgentCapabilityBinding[];
  rightAgent: AgentDefinition;
  rightRevision: AgentRevision;
  rightMission: AgentMission | undefined;
  rightBindings: readonly AgentCapabilityBinding[];
  consumerBindings: readonly AgentConsumerBinding[];
  evaluationRuns: readonly EvaluationRun[];
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
}): AgentOverlapAssessment {
  const leftCapIds = params.leftBindings.map((b) => b.capabilityRef.entityId);
  const rightCapIds = params.rightBindings.map((b) => b.capabilityRef.entityId);
  const capIdJaccard = calculateJaccardSimilarity(leftCapIds, rightCapIds);

  const leftCapExactRevs = params.leftBindings.map(
    (b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`,
  );
  const rightCapExactRevs = params.rightBindings.map(
    (b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`,
  );
  const capRevJaccard = calculateJaccardSimilarity(leftCapExactRevs, rightCapExactRevs);

  const missionJaccard =
    params.leftMission && params.rightMission
      ? calculateJaccardSimilarity(
          params.leftMission.responsibilityIds,
          params.rightMission.responsibilityIds,
        )
      : {
          comparability: 'not-comparable' as const,
          similarityRatio: null,
          sharedIds: [] as readonly string[],
          unionCount: 0,
          percentageFormatted: 'Not comparable',
        };

  const sameOutputSchemaId =
    params.leftRevision.outputSchemaRef.entityId === params.rightRevision.outputSchemaRef.entityId;
  const sameOutputSchemaRev =
    sameOutputSchemaId &&
    params.leftRevision.outputSchemaRef.revisionId ===
      params.rightRevision.outputSchemaRef.revisionId;

  // Normalize consumer modules strictly within authorized scope
  const visibleConsumers = params.consumerBindings.filter(
    (c) => params.scopeMode !== 'global-configuration' && c.workspaceId === params.workspaceId,
  );
  const leftConsumerModules = visibleConsumers
    .filter((c) => c.agentRevisionRef.entityId === params.leftAgent.id)
    .map((c) => c.consumerModule);
  const rightConsumerModules = visibleConsumers
    .filter((c) => c.agentRevisionRef.entityId === params.rightAgent.id)
    .map((c) => c.consumerModule);
  const consumerJaccard = calculateJaccardSimilarity(leftConsumerModules, rightConsumerModules);

  // Authority comparison within comparable scopes
  const samePolicy =
    params.leftRevision.permissionPolicyRef.entityId ===
      params.rightRevision.permissionPolicyRef.entityId &&
    params.leftRevision.permissionPolicyRef.revisionId ===
      params.rightRevision.permissionPolicyRef.revisionId;
  const sameWriteAuth =
    params.leftRevision.defaultWriteAuthority === params.rightRevision.defaultWriteAuthority;
  const leftWsKey = [...params.leftRevision.allowedWorkspaceIds].sort().join(',');
  const rightWsKey = [...params.rightRevision.allowedWorkspaceIds].sort().join(',');
  const sameWorkspaceScope = leftWsKey === rightWsKey;

  // Behavioral overlap ONLY when evaluated on identical suite and dataset revisions (never imputed as 0!)
  const leftEval = params.evaluationRuns.find(
    (ev) =>
      ev.candidateRef.entityId === params.leftAgent.id &&
      ev.candidateRef.revisionId === params.leftRevision.id &&
      !ev.isStale,
  );
  const rightEval = params.evaluationRuns.find(
    (ev) =>
      ev.candidateRef.entityId === params.rightAgent.id &&
      ev.candidateRef.revisionId === params.rightRevision.id &&
      !ev.isStale,
  );
  const comparableBehavior =
    leftEval !== undefined &&
    rightEval !== undefined &&
    leftEval.suiteRef.entityId === rightEval.suiteRef.entityId &&
    leftEval.suiteRef.revisionId === rightEval.suiteRef.revisionId &&
    leftEval.datasetRef.revisionId === rightEval.datasetRef.revisionId;

  const dimensions: OverlapDimensionResult[] = [
    {
      dimension: 'capability-identity',
      comparability: capIdJaccard.comparability,
      similarityRatio: capIdJaccard.similarityRatio,
      numerator: capIdJaccard.comparability === 'comparable' ? capIdJaccard.sharedIds.length : null,
      denominator: capIdJaccard.comparability === 'comparable' ? capIdJaccard.unionCount : null,
      methodology:
        'Deterministic Jaccard similarity over canonical capability IDs: |A ∩ B| / |A ∪ B|.',
      sharedRefs: capIdJaccard.sharedIds,
      evidenceRefs: [params.leftRevision.id, params.rightRevision.id],
      limitations: [
        'Shared capability identities do not prove identical revision pins or behavior.',
      ],
    },
    {
      dimension: 'capability-revision',
      comparability: capRevJaccard.comparability,
      similarityRatio: capRevJaccard.similarityRatio,
      numerator:
        capRevJaccard.comparability === 'comparable' ? capRevJaccard.sharedIds.length : null,
      denominator: capRevJaccard.comparability === 'comparable' ? capRevJaccard.unionCount : null,
      methodology: 'Deterministic Jaccard similarity over exact capabilityId@revisionId pins.',
      sharedRefs: capRevJaccard.sharedIds,
      evidenceRefs: [params.leftRevision.id, params.rightRevision.id],
      limitations: ['Compatible minor revisions appear distinct under exact revision matching.'],
    },
    {
      dimension: 'mission',
      comparability: missionJaccard.comparability,
      similarityRatio: missionJaccard.similarityRatio,
      numerator:
        missionJaccard.comparability === 'comparable' ? missionJaccard.sharedIds.length : null,
      denominator: missionJaccard.comparability === 'comparable' ? missionJaccard.unionCount : null,
      methodology:
        'Jaccard comparison over canonical structured responsibilityIds (never fake embeddings).',
      sharedRefs: missionJaccard.sharedIds,
      evidenceRefs: [
        params.leftRevision.missionRef?.entityId ?? params.leftRevision.id,
        params.rightRevision.missionRef?.entityId ?? params.rightRevision.id,
      ],
      limitations: ['Free-text phrasing nuances require human architectural review.'],
    },
    {
      dimension: 'output-contract',
      comparability: 'comparable',
      similarityRatio: sameOutputSchemaRev ? 1 : sameOutputSchemaId ? 0.5 : 0,
      numerator: sameOutputSchemaRev ? 2 : sameOutputSchemaId ? 1 : 0,
      denominator: 2,
      methodology: 'Exact output schema identity and revision comparison.',
      sharedRefs: sameOutputSchemaId ? [params.leftRevision.outputSchemaRef.entityId] : [],
      evidenceRefs: [
        `${params.leftRevision.outputSchemaRef.entityId}@${params.leftRevision.outputSchemaRef.revisionId}`,
        `${params.rightRevision.outputSchemaRef.entityId}@${params.rightRevision.outputSchemaRef.revisionId}`,
      ],
      limitations: ['Structural output match does not imply equivalent review independence.'],
    },
    {
      dimension: 'consumers',
      comparability:
        params.scopeMode === 'global-configuration'
          ? 'not-comparable'
          : consumerJaccard.comparability,
      similarityRatio:
        params.scopeMode === 'global-configuration' ? null : consumerJaccard.similarityRatio,
      numerator:
        params.scopeMode === 'global-configuration' ||
        consumerJaccard.comparability === 'not-comparable'
          ? null
          : consumerJaccard.sharedIds.length,
      denominator:
        params.scopeMode === 'global-configuration' ||
        consumerJaccard.comparability === 'not-comparable'
          ? null
          : consumerJaccard.unionCount,
      methodology:
        'Jaccard similarity over normalized authorized consumer modules in current workspace.',
      sharedRefs: params.scopeMode === 'global-configuration' ? [] : consumerJaccard.sharedIds,
      evidenceRefs: [],
      limitations: [
        'Foreign workspace consumer bindings are excluded to preserve workspace isolation.',
      ],
    },
    {
      dimension: 'authority',
      comparability: sameWorkspaceScope ? 'comparable' : 'limited',
      similarityRatio:
        (Number(samePolicy) + Number(sameWriteAuth) + Number(sameWorkspaceScope)) / 3,
      numerator: Number(samePolicy) + Number(sameWriteAuth) + Number(sameWorkspaceScope),
      denominator: 3,
      methodology:
        '3-criteria authority comparison: PermissionPolicy ref, defaultWriteAuthority, and allowedWorkspaceIds.',
      sharedRefs: samePolicy ? [params.leftRevision.permissionPolicyRef.entityId] : [],
      evidenceRefs: [
        params.leftRevision.permissionPolicyRef.entityId,
        params.rightRevision.permissionPolicyRef.entityId,
      ],
      limitations: [
        'Distinct authority scopes justify separate identities even at high skill overlap.',
      ],
    },
    {
      dimension: 'behavior',
      comparability: comparableBehavior ? 'comparable' : 'not-comparable',
      similarityRatio: comparableBehavior ? 1 : null,
      numerator: comparableBehavior ? 1 : null,
      denominator: comparableBehavior ? 1 : null,
      methodology:
        'Evolution Lab suite & dataset parity check (missing behavioral evidence is NEVER imputed as 0).',
      sharedRefs: comparableBehavior && leftEval ? [leftEval.suiteRef.entityId] : [],
      evidenceRefs: [leftEval?.id, rightEval?.id].filter((x): x is string => Boolean(x)),
      limitations: [
        'Requires comparable Evolution Lab benchmark receipts; omitted from overlap when unavailable.',
      ],
    },
  ];

  const classifications: AgentOverlapClassification[] = [];
  const recommendations: string[] = [];

  if (!samePolicy || !sameWriteAuth || !sameWorkspaceScope) {
    classifications.push('distinct-authority-requirements');
    recommendations.push(
      'Maintain separate identities for governance isolation: authority envelopes or workspace scopes differ.',
    );
  }

  if (
    capIdJaccard.similarityRatio !== null &&
    capIdJaccard.similarityRatio >= 0.75 &&
    sameOutputSchemaRev &&
    sameWriteAuth &&
    samePolicy
  ) {
    classifications.push('potential-duplicate');
    recommendations.push(
      'Investigate potential duplicate: consider reusing the released specialist or narrowing a role profile.',
    );
  } else if (capIdJaccard.similarityRatio !== null && capIdJaccard.similarityRatio >= 0.4) {
    classifications.push('shared-capability-specialization');
    recommendations.push(
      'Shared capability specialization detected: clarify distinct mission boundaries or producer-vs-critic independence.',
    );
  } else {
    classifications.push('complementary-agents');
    recommendations.push(
      'Agents cover complementary capabilities; keep distinct canonical definitions.',
    );
  }

  if (sameOutputSchemaRev) {
    classifications.push('equivalent-output-contract-candidate');
  }
  if (!comparableBehavior) {
    classifications.push('insufficient-comparison-evidence');
    recommendations.push(
      'Request side-by-side behavioral evaluation from Evolution Lab before consolidating.',
    );
  }

  return {
    id: `ovl-${params.leftAgent.id}-${params.rightAgent.id}`,
    leftAgentRevisionRef: { entityId: params.leftAgent.id, revisionId: params.leftRevision.id },
    rightAgentRevisionRef: { entityId: params.rightAgent.id, revisionId: params.rightRevision.id },
    classifications,
    dimensions,
    recommendations,
    simulated: true,
  };
}

export function deriveAgentRelationships(params: {
  selectedAgent: AgentDefinition;
  selectedRevision: AgentRevision;
  allAgents: readonly AgentDefinition[];
  allRevisions: readonly AgentRevision[];
  allBindings: readonly AgentCapabilityBinding[];
  consumerBindings: readonly AgentConsumerBinding[];
  roleBlueprints: readonly RoleBlueprint[];
  councilProfiles: readonly CouncilProfile[];
  delegationPolicies: readonly DelegationPolicy[];
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
}): readonly AgentRelationshipEdge[] {
  const edges: AgentRelationshipEdge[] = [];
  const bindings = resolveCapabilityBindings(params.selectedRevision, params.allBindings);
  const fromLabel = `${params.selectedAgent.id} (${params.selectedRevision.version})`;

  for (const b of bindings) {
    edges.push({
      id: `rel-cap-${b.id}`,
      fromId: params.selectedRevision.id,
      fromLabel,
      fromEntityKind: 'agent-revision',
      toId: b.capabilityRef.entityId,
      toLabel: `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`,
      toEntityKind: b.capabilityKind,
      relationship: b.capabilityKind === 'skill' ? 'uses-skill' : 'uses-tool',
      derivation: 'declared',
      evidenceRef: b.id,
      summary: `${b.requirement} ${b.capabilityKind} binding (${b.matrixDimension})`,
    });
  }

  // Policy dependencies
  const policyRefs: ReadonlyArray<{ label: string; ref: RevisionRef }> = [
    { label: 'ModelPolicy', ref: params.selectedRevision.modelPolicyRef },
    { label: 'ContextPolicy', ref: params.selectedRevision.contextPolicyRef },
    { label: 'PermissionPolicy', ref: params.selectedRevision.permissionPolicyRef },
    { label: 'BudgetPolicy', ref: params.selectedRevision.budgetPolicyRef },
  ];
  for (const pol of policyRefs) {
    edges.push({
      id: `rel-pol-${params.selectedRevision.id}-${pol.ref.entityId}`,
      fromId: params.selectedRevision.id,
      fromLabel,
      fromEntityKind: 'agent-revision',
      toId: pol.ref.entityId,
      toLabel: `${pol.label}: ${pol.ref.entityId}@${pol.ref.revisionId}`,
      toEntityKind: 'policy',
      relationship: 'depends-on-policy',
      derivation: 'declared',
      evidenceRef: `${pol.ref.entityId}@${pol.ref.revisionId}`,
      summary: `Pinned shared ${pol.label} reference`,
    });
  }

  // Superseded revision lineage
  if (params.selectedRevision.parentRevisionId) {
    const parent = params.allRevisions.find(
      (r) => r.id === params.selectedRevision.parentRevisionId,
    );
    if (parent) {
      edges.push({
        id: `rel-sup-${params.selectedRevision.id}-${parent.id}`,
        fromId: params.selectedRevision.id,
        fromLabel,
        fromEntityKind: 'agent-revision',
        toId: parent.id,
        toLabel: `${params.selectedAgent.id} (${parent.version})`,
        toEntityKind: 'agent-revision',
        relationship: 'supersedes',
        derivation: 'declared',
        evidenceRef: parent.id,
        summary: `Branched from parent revision ${parent.version}`,
      });
    }
  }

  // Delegation & review relationships
  const delPol = params.selectedRevision.delegationPolicyRef
    ? params.delegationPolicies.find(
        (d) => d.id === params.selectedRevision.delegationPolicyRef!.entityId,
      )
    : undefined;
  if (delPol && delPol.allowOutboundDelegation) {
    for (const targetId of delPol.allowedTargetAgentIds) {
      const target = params.allAgents.find((a) => a.id === targetId);
      if (!target) continue;
      edges.push({
        id: `rel-del-${params.selectedRevision.id}-${target.id}`,
        fromId: params.selectedRevision.id,
        fromLabel,
        fromEntityKind: 'agent-revision',
        toId: target.id,
        toLabel: `${target.id} · ${target.name}`,
        toEntityKind: 'agent',
        relationship: target.taxonomyRole === 'critic' ? 'reviewed-by' : 'delegates-to',
        derivation: 'declared',
        evidenceRef: delPol.id,
        summary: `Bounded by ${delPol.name} (max depth ${delPol.maxDelegationDepth})`,
      });
    }
  }

  // Role Blueprint alignment
  for (const bp of params.roleBlueprints) {
    if (
      bp.familyRef === params.selectedAgent.familyRef &&
      bp.kind === (params.selectedAgent.kind ?? params.selectedAgent.executionBacking)
    ) {
      edges.push({
        id: `rel-role-${params.selectedAgent.id}-${bp.id}`,
        fromId: params.selectedAgent.id,
        fromLabel: params.selectedAgent.name,
        fromEntityKind: 'agent',
        toId: bp.id,
        toLabel: bp.name,
        toEntityKind: 'role-blueprint',
        relationship: 'implements-role',
        derivation: 'declared',
        evidenceRef: bp.id,
        summary: `Conforms to role blueprint "${bp.name}"`,
      });
    }
  }

  // Authorized consumer bindings (redacting foreign workspace details!)
  let restrictedCount = 0;
  for (const cb of params.consumerBindings) {
    if (cb.agentRevisionRef.entityId !== params.selectedAgent.id) continue;
    const authorized =
      params.scopeMode !== 'global-configuration' && cb.workspaceId === params.workspaceId;
    if (!authorized) {
      restrictedCount += 1;
      continue;
    }
    edges.push({
      id: `rel-cons-${cb.id}`,
      fromId: cb.agentRevisionRef.revisionId,
      fromLabel,
      fromEntityKind: 'agent-revision',
      toId: cb.id,
      toLabel: `${cb.consumerModule} · ${cb.consumerLabel}`,
      toEntityKind: 'consumer-module',
      relationship: 'consumed-by',
      derivation: 'declared',
      evidenceRef: cb.id,
      summary: `Pinned to revision ${cb.agentRevisionRef.revisionId} (binding rev ${cb.bindingRevision})`,
    });
  }

  if (restrictedCount > 0) {
    edges.push({
      id: `rel-cons-redacted-${params.selectedAgent.id}`,
      fromId: params.selectedAgent.id,
      fromLabel,
      fromEntityKind: 'agent',
      toId: 'restricted-consumer-summary',
      toLabel: `${restrictedCount} restricted scope consumer reference(s)`,
      toEntityKind: 'consumer-module',
      relationship: 'consumed-by',
      derivation: 'declared',
      evidenceRef: 'scope-redacted',
      summary:
        'Consumer names, IDs, and project metadata hidden outside authorized workspace scope.',
    });
  }

  // Inferred alternative-to / conflicts-with candidates
  const myCapIds = bindings.map((b) => b.capabilityRef.entityId);
  for (const other of params.allAgents) {
    if (other.id === params.selectedAgent.id) continue;
    const otherRev = params.allRevisions.find(
      (r) => r.id === (other.defaultReleasedRevisionId ?? other.activeRevisionId),
    );
    if (!otherRev) continue;
    const otherCapIds = resolveCapabilityBindings(otherRev, params.allBindings).map(
      (b) => b.capabilityRef.entityId,
    );
    const jac = calculateJaccardSimilarity(myCapIds, otherCapIds);
    if (jac.similarityRatio !== null && jac.similarityRatio >= 0.45) {
      edges.push({
        id: `rel-alt-${params.selectedAgent.id}-${other.id}`,
        fromId: params.selectedAgent.id,
        fromLabel,
        fromEntityKind: 'agent',
        toId: other.id,
        toLabel: `${other.id} · ${other.name}`,
        toEntityKind: 'agent',
        relationship: 'alternative-to',
        derivation: 'inferred',
        evidenceRef: `Jaccard=${jac.percentageFormatted}`,
        summary: `Inferred overlap candidate (${jac.percentageFormatted} shared capability IDs)`,
      });
    }
    if (
      params.selectedRevision.defaultWriteAuthority !== 'none' &&
      otherRev.defaultWriteAuthority !== 'none' &&
      params.selectedRevision.outputSchemaRef.entityId === otherRev.outputSchemaRef.entityId
    ) {
      edges.push({
        id: `rel-conf-${params.selectedAgent.id}-${other.id}`,
        fromId: params.selectedRevision.id,
        fromLabel,
        fromEntityKind: 'agent-revision',
        toId: otherRev.id,
        toLabel: `${other.id} (${otherRev.version})`,
        toEntityKind: 'agent-revision',
        relationship: 'conflicts-with',
        derivation: 'inferred',
        evidenceRef: params.selectedRevision.outputSchemaRef.entityId,
        summary: `Shared staged write target (${params.selectedRevision.outputSchemaRef.entityId}); domain owner resolves proposals.`,
      });
    }
  }

  return edges;
}

export function detectCapabilityGaps(params: {
  taskTitle: string;
  requirements: readonly TaskCapabilityRequirementItem[];
  agents: readonly AgentDefinition[];
  revisions: readonly AgentRevision[];
  missions: readonly AgentMission[];
  allBindings: readonly AgentCapabilityBinding[];
  capabilityRevisions: readonly CapabilityRevision[];
  certificationReceipts: readonly CertificationReceipt[];
  permissionPolicies: readonly PermissionPolicy[];
  quarantines: readonly AgentQuarantineRecord[];
  workspaceId: string;
  currentPolicyRevisionId: string;
}): CapabilityGapReport {
  const items: CapabilityGapItemAssessment[] = params.requirements.map((req) => {
    if (req.outsideAiAuthorityReason) {
      return {
        requirementId: req.id,
        requirementLabel: req.requirementLabel,
        classification: 'outside-ai-authority',
        coveringAgentIds: [],
        candidateCapabilityIds: [],
        explanation: req.outsideAiAuthorityReason,
      };
    }

    if (req.requiresAuthoritativeExternalEvidence) {
      return {
        requirementId: req.id,
        requirementLabel: req.requirementLabel,
        classification: 'requires-additional-evidence',
        coveringAgentIds: [],
        candidateCapabilityIds: req.requiredCapabilityId ? [req.requiredCapabilityId] : [],
        explanation:
          'Requires authoritative legal/rights or external provenance evidence from canonical domain owner.',
      };
    }

    // Check eligible released agents first
    const coveringAgents: string[] = [];
    const partialAgents: string[] = [];
    for (const agent of params.agents) {
      const rev = params.revisions.find(
        (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
      );
      if (!rev || resolveAgentRevisionState(rev) !== 'released') continue;
      if (resolveAgentAvailability(agent, rev, params.quarantines) !== 'enabled') continue;
      if (!rev.allowedWorkspaceIds.includes(params.workspaceId)) continue;

      const mission = params.missions.find((m) => m.id === rev.missionRef?.entityId);
      const bindings = resolveCapabilityBindings(rev, params.allBindings);
      const hasResp = mission?.responsibilityIds.includes(req.requiredResponsibilityId) ?? false;
      const hasCap = req.requiredCapabilityId
        ? bindings.some((b) => b.capabilityRef.entityId === req.requiredCapabilityId)
        : true;

      if (hasResp && hasCap) {
        coveringAgents.push(agent.id);
      } else if (hasResp || hasCap) {
        partialAgents.push(agent.id);
      }
    }

    if (coveringAgents.length > 0) {
      if (req.requiredOperationId) {
        const anyPermitted = coveringAgents.some((agentId) => {
          const rev = params.revisions.find(
            (r) => r.agentId === agentId && resolveAgentRevisionState(r) === 'released',
          );
          const pol = rev
            ? params.permissionPolicies.find((p) => p.id === rev.permissionPolicyRef.entityId)
            : undefined;
          return (
            pol !== undefined &&
            !pol.safetyProhibitions.includes(req.requiredOperationId!) &&
            pol.rules.some(
              (rule) =>
                rule.operationContractId === req.requiredOperationId && rule.effect !== 'deny',
            )
          );
        });
        if (!anyPermitted) {
          return {
            requirementId: req.id,
            requirementLabel: req.requirementLabel,
            classification: 'blocked-by-authority',
            coveringAgentIds: coveringAgents,
            candidateCapabilityIds: req.requiredCapabilityId ? [req.requiredCapabilityId] : [],
            explanation: `Operation "${req.requiredOperationId}" is outside the authority envelope of [${coveringAgents.join(', ')}].`,
          };
        }
      }
      return {
        requirementId: req.id,
        requirementLabel: req.requirementLabel,
        classification: 'covered-by-eligible-agent',
        coveringAgentIds: coveringAgents,
        candidateCapabilityIds: req.requiredCapabilityId ? [req.requiredCapabilityId] : [],
        explanation: `Covered by released eligible specialist(s): ${coveringAgents.join(', ')}.`,
      };
    }

    if (req.requiredCapabilityId) {
      const capRev = params.capabilityRevisions.find(
        (c) => c.capabilityId === req.requiredCapabilityId,
      );
      if (capRev) {
        const cert = evaluateCertification(
          capRev,
          params.certificationReceipts,
          params.capabilityRevisions,
          params.currentPolicyRevisionId,
        );
        if (cert.eligibleForRelease && capRev.lifecycle === 'released') {
          return {
            requirementId: req.id,
            requirementLabel: req.requirementLabel,
            classification:
              partialAgents.length > 0 ? 'partially-covered' : 'covered-by-available-capability',
            coveringAgentIds: partialAgents,
            candidateCapabilityIds: [capRev.capabilityId],
            explanation: `Certified capability "${capRev.capabilityId}" exists in Skills & Tools and can be bound to an existing specialist draft.`,
          };
        }
        return {
          requirementId: req.id,
          requirementLabel: req.requirementLabel,
          classification: 'candidate-available-unverified',
          coveringAgentIds: partialAgents,
          candidateCapabilityIds: [capRev.capabilityId],
          explanation: `Skills Map candidate "${capRev.capabilityId}" exists (${capRev.lifecycle}), but lacks runtime certification.`,
        };
      }
    }

    if (partialAgents.length > 0) {
      return {
        requirementId: req.id,
        requirementLabel: req.requirementLabel,
        classification: 'partially-covered',
        coveringAgentIds: partialAgents,
        candidateCapabilityIds: [],
        explanation: `Partially covered by [${partialAgents.join(', ')}]; narrow role profile or bind missing capability.`,
      };
    }

    return {
      requirementId: req.id,
      requirementLabel: req.requirementLabel,
      classification: 'requires-new-capability',
      coveringAgentIds: [],
      candidateCapabilityIds: [],
      explanation: 'No existing capability or eligible agent covers this requirement.',
    };
  });

  // Strict 6-step recommendation order (Section 28)
  const allCoveredBySingle =
    items.length > 0 &&
    items.every((i) => i.classification === 'covered-by-eligible-agent') &&
    items[0].coveringAgentIds.some((id) => items.every((it) => it.coveringAgentIds.includes(id)));

  let orderedRecommendation: CapabilityGapReport['orderedRecommendation'];
  if (allCoveredBySingle) {
    orderedRecommendation = {
      stepRank: 1,
      action: 'reuse-existing-eligible-agent',
      rationale: 'Step 1 of 6: One existing released agent already covers all task requirements.',
    };
  } else if (
    items.some(
      (i) =>
        i.classification === 'outside-ai-authority' ||
        i.classification === 'requires-additional-evidence' ||
        i.classification === 'blocked-by-authority',
    )
  ) {
    orderedRecommendation = {
      stepRank: 5,
      action: 'escalate-to-human',
      rationale:
        'Step 5 of 6: Task includes legal/rights evidence or canonical commit operations outside AI authority; combine specialist review with human/domain-owner escalation instead of creating a new agent.',
    };
  } else if (items.every((i) => i.classification === 'covered-by-eligible-agent')) {
    orderedRecommendation = {
      stepRank: 4,
      action: 'compose-minimal-council',
      rationale:
        'Step 4 of 6: Multiple existing released specialists cover all requirements; compose a minimum sufficient council rather than creating a duplicate agent.',
    };
  } else if (items.some((i) => i.classification === 'covered-by-available-capability')) {
    orderedRecommendation = {
      stepRank: 3,
      action: 'bind-capability-to-draft',
      rationale:
        'Step 3 of 6: Existing certified capabilities in Skills & Tools can be bound to a draft revision of an existing agent.',
    };
  } else if (items.some((i) => i.classification === 'partially-covered')) {
    orderedRecommendation = {
      stepRank: 2,
      action: 'narrow-existing-role-profile',
      rationale:
        'Step 2 of 6: Narrow an existing agent role profile before proposing a new identity.',
    };
  } else {
    orderedRecommendation = {
      stepRank: 6,
      action: 'propose-new-agent',
      rationale:
        'Step 6 of 6: Genuine capability and responsibility gap remains after evaluating existing agents, capabilities, councils, and human escalation.',
    };
  }

  return {
    taskTitle: params.taskTitle,
    items,
    orderedRecommendation,
  };
}

export function detectBoundaryCollisions(params: {
  agents: readonly AgentDefinition[];
  revisions: readonly AgentRevision[];
  contracts: readonly AgentContractSpecification[];
}): readonly BoundaryCollisionFinding[] {
  const findings: BoundaryCollisionFinding[] = [];
  const activeRevs = params.agents
    .map((a) =>
      params.revisions.find((r) => r.id === (a.defaultReleasedRevisionId ?? a.activeRevisionId)),
    )
    .filter((r): r is AgentRevision => r !== undefined);

  for (let i = 0; i < activeRevs.length; i += 1) {
    for (let j = i + 1; j < activeRevs.length; j += 1) {
      const left = activeRevs[i];
      const right = activeRevs[j];
      const leftOut = params.contracts.find(
        (c) =>
          c.direction === 'output' &&
          c.schemaRef.entityId === left.outputSchemaRef.entityId &&
          c.schemaRef.revisionId === left.outputSchemaRef.revisionId,
      );
      const rightOut = params.contracts.find(
        (c) =>
          c.direction === 'output' &&
          c.schemaRef.entityId === right.outputSchemaRef.entityId &&
          c.schemaRef.revisionId === right.outputSchemaRef.revisionId,
      );
      if (!leftOut || !rightOut) continue;

      if (
        leftOut.canonicalOwnerModule === rightOut.canonicalOwnerModule &&
        left.defaultWriteAuthority !== 'none' &&
        right.defaultWriteAuthority !== 'none'
      ) {
        findings.push({
          id: `col-${left.agentId}-${right.agentId}`,
          dimension: 'concurrent-modification-proposals',
          leftAgentRevisionRef: { entityId: left.agentId, revisionId: left.id },
          rightAgentRevisionRef: { entityId: right.agentId, revisionId: right.id },
          canonicalOwnerModule: leftOut.canonicalOwnerModule,
          targetResourceRef: { entityId: 'SC-03', revisionId: 'r7' },
          severity: 'review-required',
          summary: `${left.agentId} (${left.role}) and ${right.agentId} (${right.role}) can both stage proposals targeting canonical owner "${leftOut.canonicalOwnerModule}" (SC-03@r7).`,
          resolutionRule: `Both agents emit revision-linked proposals only; "${leftOut.canonicalOwnerModule}" remains the sole canonical writer and resolves conflicts in human review.`,
        });
      }
    }
  }

  return findings;
}

// ============================================================================
// 7. Revisions, Diffs, 4-Purpose Readiness, Consumer Impact, Migration, Replacement & Manifest (Sections 31–38, 40)
// ============================================================================

export function createAgentDraft(params: {
  agent: AgentDefinition;
  baseRevision: AgentRevision;
  baseMission: AgentMission | undefined;
  baseBindings: readonly AgentCapabilityBinding[];
  newRevisionId: string;
  newVersion: string;
  createdBy: string;
  createdAt: string;
  changeSummary?: string;
}): {
  updatedAgent: AgentDefinition;
  draftRevision: AgentRevision;
  draftMission: AgentMission;
  draftBindings: readonly AgentCapabilityBinding[];
} {
  const newMissionId = `mis-${params.newRevisionId}`;
  const draftMission: AgentMission = params.baseMission
    ? {
        ...params.baseMission,
        id: newMissionId,
        revisionId: params.newVersion,
      }
    : {
        id: newMissionId,
        revisionId: params.newVersion,
        purpose: params.baseRevision.mission,
        responsibilityIds: ['resp-core-review'],
        responsibilities: [params.baseRevision.mission],
        nonGoals: ['Do not publish externally or overwrite canonical assets directly.'],
        qualityRequirements: ['Cite exact input revision references.'],
        escalationConditions: ['Escalate policy or evidence conflicts to human review.'],
        failureBehavior: ['Return structured insufficient-evidence state.'],
        applicableDomains: ['AI System'],
      };

  const draftBindings: AgentCapabilityBinding[] = params.baseBindings.map((b, idx) => ({
    ...b,
    id: `bind-${params.newRevisionId}-${idx + 1}`,
    agentRevisionId: params.newRevisionId,
  }));

  const draftRevision: AgentRevision = {
    ...params.baseRevision,
    id: params.newRevisionId,
    parentRevisionId: params.baseRevision.id,
    version: params.newVersion,
    releaseStatus: 'draft',
    revisionState: 'draft',
    missionRef: { entityId: draftMission.id, revisionId: draftMission.revisionId },
    capabilityBindingRefs: draftBindings
      .filter((b) => b.capabilityKind === 'skill')
      .map((b) => ({ entityId: b.id, revisionId: params.newVersion })),
    toolBindingRefs: draftBindings
      .filter((b) => b.capabilityKind === 'tool')
      .map((b) => ({ entityId: b.id, revisionId: params.newVersion })),
    changeSummary:
      params.changeSummary ??
      `Draft ${params.newVersion} branched from ${params.baseRevision.version}.`,
    createdBy: params.createdBy,
    createdAt: params.createdAt,
  };

  const updatedAgent: AgentDefinition = {
    ...params.agent,
    currentDraftRevisionId: draftRevision.id,
    updatedAt: params.createdAt,
  };

  return {
    updatedAgent,
    draftRevision,
    draftMission,
    draftBindings,
  };
}

export function classifyBreakingChanges(entries: readonly AgentRevisionDiffEntry[]): {
  hasBreakingChange: boolean;
  hasSecuritySensitiveChange: boolean;
  breakingFields: readonly string[];
  securitySensitiveFields: readonly string[];
} {
  const breakingFields = entries
    .filter((e) => e.classifications.includes('breaking'))
    .map((e) => e.field);
  const securitySensitiveFields = entries
    .filter((e) => e.classifications.includes('security-sensitive'))
    .map((e) => e.field);
  return {
    hasBreakingChange: breakingFields.length > 0,
    hasSecuritySensitiveChange: securitySensitiveFields.length > 0,
    breakingFields,
    securitySensitiveFields,
  };
}

export function compareAgentRevisionsV21(params: {
  baseline: AgentRevision;
  candidate: AgentRevision;
  baselineMission: AgentMission | undefined;
  candidateMission: AgentMission | undefined;
  baselineBindings: readonly AgentCapabilityBinding[];
  candidateBindings: readonly AgentCapabilityBinding[];
  contracts: readonly AgentContractSpecification[];
}): AgentRevisionComparisonV21 {
  const { baseline, candidate } = params;
  const baseSkills = params.baselineBindings
    .filter((b) => b.capabilityKind === 'skill')
    .map((b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId} (${b.requirement})`);
  const candSkills = params.candidateBindings
    .filter((b) => b.capabilityKind === 'skill')
    .map((b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId} (${b.requirement})`);

  const baseTools = params.baselineBindings
    .filter((b) => b.capabilityKind === 'tool')
    .map((b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`);
  const candTools = params.candidateBindings
    .filter((b) => b.capabilityKind === 'tool')
    .map((b) => `${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`);

  const baseOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === baseline.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === baseline.outputSchemaRef.revisionId,
  );
  const candOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === candidate.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === candidate.outputSchemaRef.revisionId,
  );
  const outCompat = compareContractCompatibility(baseOut, candOut);

  const permChanged =
    baseline.permissionPolicyRef.entityId !== candidate.permissionPolicyRef.entityId ||
    baseline.permissionPolicyRef.revisionId !== candidate.permissionPolicyRef.revisionId ||
    baseline.defaultWriteAuthority !== candidate.defaultWriteAuthority;

  const entries: AgentRevisionDiffEntry[] = [
    {
      field: 'mission',
      label: 'Mission Purpose',
      beforeSummary: params.baselineMission?.purpose ?? baseline.mission,
      afterSummary: params.candidateMission?.purpose ?? candidate.mission,
      changed:
        (params.baselineMission?.purpose ?? baseline.mission) !==
        (params.candidateMission?.purpose ?? candidate.mission),
      classifications:
        (params.baselineMission?.purpose ?? baseline.mission) !==
        (params.candidateMission?.purpose ?? candidate.mission)
          ? ['modified', 'potentially-breaking']
          : ['compatible'],
      reviewNote: 'Mission purpose changes require human alignment review.',
    },
    {
      field: 'responsibilities',
      label: 'Responsibilities',
      beforeSummary: (params.baselineMission?.responsibilities ?? []).join('; ') || 'None',
      afterSummary: (params.candidateMission?.responsibilities ?? []).join('; ') || 'None',
      changed:
        (params.baselineMission?.responsibilityIds ?? []).join(',') !==
        (params.candidateMission?.responsibilityIds ?? []).join(','),
      classifications:
        (params.candidateMission?.responsibilityIds.length ?? 0) >
        (params.baselineMission?.responsibilityIds.length ?? 0)
          ? ['added', 'expanded']
          : (params.candidateMission?.responsibilityIds.length ?? 0) <
              (params.baselineMission?.responsibilityIds.length ?? 0)
            ? ['removed', 'narrowed', 'potentially-breaking']
            : ['compatible'],
      reviewNote: 'Verify capability bindings cover every added responsibility.',
    },
    {
      field: 'nonGoals',
      label: 'Explicit Non-Goals',
      beforeSummary: `${params.baselineMission?.nonGoals.length ?? 0} exclusions`,
      afterSummary: `${params.candidateMission?.nonGoals.length ?? 0} exclusions`,
      changed:
        (params.baselineMission?.nonGoals ?? []).join('|') !==
        (params.candidateMission?.nonGoals ?? []).join('|'),
      classifications:
        (params.candidateMission?.nonGoals.length ?? 0) <
        (params.baselineMission?.nonGoals.length ?? 0)
          ? ['removed', 'expanded', 'security-sensitive']
          : ['compatible'],
      reviewNote: 'Removing non-goals expands behavioral scope and requires governance review.',
    },
    {
      field: 'instructions',
      label: 'Instruction Revision',
      beforeSummary: `${baseline.instructionRevisionRef.entityId}@${baseline.instructionRevisionRef.revisionId}`,
      afterSummary: `${candidate.instructionRevisionRef.entityId}@${candidate.instructionRevisionRef.revisionId}`,
      changed:
        baseline.instructionRevisionRef.entityId !== candidate.instructionRevisionRef.entityId ||
        baseline.instructionRevisionRef.revisionId !== candidate.instructionRevisionRef.revisionId,
      classifications:
        baseline.instructionRevisionRef.revisionId !== candidate.instructionRevisionRef.revisionId
          ? ['modified', 'potentially-breaking']
          : ['compatible'],
      reviewNote: 'Instruction changes require Evolution Lab regression evaluation.',
    },
    {
      field: 'skillBindings',
      label: 'Skill Bindings',
      beforeSummary: `${baseSkills.length}: ${baseSkills.join(', ') || 'None'}`,
      afterSummary: `${candSkills.length}: ${candSkills.join(', ') || 'None'}`,
      changed: baseSkills.join('|') !== candSkills.join('|'),
      classifications:
        candSkills.length > baseSkills.length
          ? ['added', 'expanded']
          : candSkills.length < baseSkills.length
            ? ['removed', 'potentially-breaking']
            : baseSkills.join('|') !== candSkills.join('|')
              ? ['modified']
              : ['compatible'],
      reviewNote: 'Referenced canonical skills from Skills & Tools (never duplicated).',
    },
    {
      field: 'toolBindings',
      label: 'Tool Bindings',
      beforeSummary: `${baseTools.length}: ${baseTools.join(', ') || 'None'}`,
      afterSummary: `${candTools.length}: ${candTools.join(', ') || 'None'}`,
      changed: baseTools.join('|') !== candTools.join('|'),
      classifications:
        candTools.length > baseTools.length
          ? ['added', 'expanded', 'security-sensitive']
          : candTools.length < baseTools.length
            ? ['removed', 'narrowed']
            : ['compatible'],
      reviewNote: 'Added callable tools require permission & certification verification.',
    },
    {
      field: 'modelPolicy',
      label: 'Model Policy',
      beforeSummary: `${baseline.modelPolicyRef.entityId}@${baseline.modelPolicyRef.revisionId}`,
      afterSummary: `${candidate.modelPolicyRef.entityId}@${candidate.modelPolicyRef.revisionId}`,
      changed:
        baseline.modelPolicyRef.entityId !== candidate.modelPolicyRef.entityId ||
        baseline.modelPolicyRef.revisionId !== candidate.modelPolicyRef.revisionId,
      classifications:
        baseline.modelPolicyRef.entityId !== candidate.modelPolicyRef.entityId ||
        baseline.modelPolicyRef.revisionId !== candidate.modelPolicyRef.revisionId
          ? ['modified', 'potentially-breaking']
          : ['compatible'],
      reviewNote: 'Verify eligible routes exist under shared Model Router.',
    },
    {
      field: 'contextPolicy',
      label: 'Context Policy',
      beforeSummary: `${baseline.contextPolicyRef.entityId}@${baseline.contextPolicyRef.revisionId}`,
      afterSummary: `${candidate.contextPolicyRef.entityId}@${candidate.contextPolicyRef.revisionId}`,
      changed:
        baseline.contextPolicyRef.entityId !== candidate.contextPolicyRef.entityId ||
        baseline.contextPolicyRef.revisionId !== candidate.contextPolicyRef.revisionId,
      classifications:
        baseline.contextPolicyRef.entityId !== candidate.contextPolicyRef.entityId
          ? ['modified', 'security-sensitive']
          : ['compatible'],
      reviewNote: 'Broader context source access requires Context Firewall review.',
    },
    {
      field: 'memoryPolicy',
      label: 'Memory Scope',
      beforeSummary: `${baseline.memoryPolicyRef.entityId}@${baseline.memoryPolicyRef.revisionId}`,
      afterSummary: `${candidate.memoryPolicyRef.entityId}@${candidate.memoryPolicyRef.revisionId}`,
      changed:
        baseline.memoryPolicyRef.entityId !== candidate.memoryPolicyRef.entityId ||
        baseline.memoryPolicyRef.revisionId !== candidate.memoryPolicyRef.revisionId,
      classifications:
        baseline.memoryPolicyRef.entityId !== candidate.memoryPolicyRef.entityId
          ? ['modified', 'security-sensitive']
          : ['compatible'],
      reviewNote: 'Operational memory remains isolated from Learning V19.',
    },
    {
      field: 'permissionPolicy',
      label: 'Authority & Permission Policy',
      beforeSummary: `${baseline.permissionPolicyRef.entityId}@${baseline.permissionPolicyRef.revisionId} (write: ${baseline.defaultWriteAuthority})`,
      afterSummary: `${candidate.permissionPolicyRef.entityId}@${candidate.permissionPolicyRef.revisionId} (write: ${candidate.defaultWriteAuthority})`,
      changed: permChanged,
      classifications: permChanged
        ? ['modified', 'expanded', 'security-sensitive']
        : ['compatible'],
      reviewNote: permChanged
        ? 'Requested authority expansion remains a proposal until Governance approves.'
        : 'Authority envelope unchanged.',
    },
    {
      field: 'ioSchemas',
      label: 'Input / Output Contracts',
      beforeSummary: `${baseline.inputSchemaRef.entityId}@${baseline.inputSchemaRef.revisionId} -> ${baseline.outputSchemaRef.entityId}@${baseline.outputSchemaRef.revisionId}`,
      afterSummary: `${candidate.inputSchemaRef.entityId}@${candidate.inputSchemaRef.revisionId} -> ${candidate.outputSchemaRef.entityId}@${candidate.outputSchemaRef.revisionId}`,
      changed:
        baseline.inputSchemaRef.entityId !== candidate.inputSchemaRef.entityId ||
        baseline.inputSchemaRef.revisionId !== candidate.inputSchemaRef.revisionId ||
        baseline.outputSchemaRef.entityId !== candidate.outputSchemaRef.entityId ||
        baseline.outputSchemaRef.revisionId !== candidate.outputSchemaRef.revisionId,
      classifications: [outCompat.classification],
      reviewNote: outCompat.reasons.join(' '),
    },
    {
      field: 'delegationRules',
      label: 'Delegation Policy',
      beforeSummary: baseline.delegationPolicyRef
        ? `${baseline.delegationPolicyRef.entityId}@${baseline.delegationPolicyRef.revisionId}`
        : 'delpol-standard@v1.0',
      afterSummary: candidate.delegationPolicyRef
        ? `${candidate.delegationPolicyRef.entityId}@${candidate.delegationPolicyRef.revisionId}`
        : 'delpol-standard@v1.0',
      changed:
        (baseline.delegationPolicyRef?.entityId ?? 'delpol-standard') !==
        (candidate.delegationPolicyRef?.entityId ?? 'delpol-standard'),
      classifications:
        (baseline.delegationPolicyRef?.entityId ?? 'delpol-standard') !==
        (candidate.delegationPolicyRef?.entityId ?? 'delpol-standard')
          ? ['modified', 'security-sensitive']
          : ['compatible'],
      reviewNote: 'Delegation remains constrained by 9-way authority intersection.',
    },
    {
      field: 'budgetPolicy',
      label: 'Budget & Stop Policy',
      beforeSummary: `${baseline.budgetPolicyRef.entityId}@${baseline.budgetPolicyRef.revisionId}`,
      afterSummary: `${candidate.budgetPolicyRef.entityId}@${candidate.budgetPolicyRef.revisionId}`,
      changed:
        baseline.budgetPolicyRef.entityId !== candidate.budgetPolicyRef.entityId ||
        baseline.budgetPolicyRef.revisionId !== candidate.budgetPolicyRef.revisionId,
      classifications:
        baseline.budgetPolicyRef.entityId !== candidate.budgetPolicyRef.entityId
          ? ['modified']
          : ['compatible'],
      reviewNote: 'Bound to canonical V20 Budget Governor.',
    },
    {
      field: 'evaluationSuites',
      label: 'Evaluation Suites',
      beforeSummary: baseline.evaluationSuiteRefs
        .map((s) => `${s.entityId}@${s.revisionId}`)
        .join(', '),
      afterSummary: candidate.evaluationSuiteRefs
        .map((s) => `${s.entityId}@${s.revisionId}`)
        .join(', '),
      changed:
        baseline.evaluationSuiteRefs.map((s) => `${s.entityId}@${s.revisionId}`).join(',') !==
        candidate.evaluationSuiteRefs.map((s) => `${s.entityId}@${s.revisionId}`).join(','),
      classifications: ['compatible'],
      reviewNote: 'Behavioral regression execution remains owned by Evolution Lab.',
    },
  ];

  const summary = classifyBreakingChanges(entries);
  const decisionSummary =
    summary.hasBreakingChange && summary.hasSecuritySensitiveChange
      ? 'Breaking contract change AND security-sensitive authority proposal: requires Governance approval, Evolution Lab re-evaluation, and explicit consumer migration.'
      : summary.hasBreakingChange
        ? 'Breaking contract change detected: existing pinned consumers remain on baseline until compatible migration.'
        : summary.hasSecuritySensitiveChange
          ? 'Security-sensitive authority/policy change: Governance & Evolution Lab evaluation required.'
          : entries.some((e) => e.changed)
            ? 'Configuration modified: submit to Evolution Lab evaluation before release review.'
            : 'No structural DNA differences.';

  return {
    agentId: baseline.agentId,
    baselineRevisionId: baseline.id,
    candidateRevisionId: candidate.id,
    entries,
    hasBreakingChange: summary.hasBreakingChange,
    hasSecuritySensitiveChange: summary.hasSecuritySensitiveChange,
    decisionSummary,
  };
}

export function resolveEvaluationReceipts(
  revision: AgentRevision,
  evaluationRuns: readonly EvaluationRun[],
  activePolicyRevisionId: string,
): {
  matchingRuns: readonly EvaluationRun[];
  latestRun: EvaluationRun | null;
  outcome: ReadinessOutcome;
  reason: string;
} {
  const matchingRuns = evaluationRuns.filter(
    (ev) =>
      ev.candidateRef.entityId === revision.agentId && ev.candidateRef.revisionId === revision.id,
  );
  if (matchingRuns.length === 0) {
    return {
      matchingRuns: [],
      latestRun: null,
      outcome: 'not-evaluated',
      reason: `No Evolution Lab EvaluationRun receipt exists yet for ${revision.agentId} (${revision.version}).`,
    };
  }

  const latestRun = matchingRuns[matchingRuns.length - 1];
  if (latestRun.isStale || latestRun.policyRef.revisionId !== activePolicyRevisionId) {
    return {
      matchingRuns,
      latestRun,
      outcome: 'stale',
      reason: `Evaluation receipt ${latestRun.id} is stale (isStale=${String(latestRun.isStale)}, policy=${latestRun.policyRef.revisionId} vs active ${activePolicyRevisionId}).`,
    };
  }

  const zeroToleranceCategories = new Set([
    'permission',
    'contract',
    'workspace-isolation',
    'context-integrity',
    'adversarial',
  ]);
  const failedMandatory = latestRun.results.filter(
    (r) =>
      r.mandatory &&
      (r.outcome !== 'pass' ||
        (zeroToleranceCategories.has(r.category) &&
          r.totalCount !== undefined &&
          r.passedCount !== undefined &&
          r.passedCount < r.totalCount)),
  );
  if (failedMandatory.length > 0) {
    return {
      matchingRuns,
      latestRun,
      outcome: 'fail',
      reason: `Mandatory Evolution Lab gate failed in ${latestRun.id}: ${failedMandatory.map((f) => f.explanation).join(' ')}`,
    };
  }

  return {
    matchingRuns,
    latestRun,
    outcome: 'pass',
    reason: `Verified against Evolution Lab receipt ${latestRun.id} (${latestRun.suiteRef.entityId}@${latestRun.suiteRef.revisionId}).`,
  };
}

export function assessReadiness(params: {
  agent: AgentDefinition;
  allAgents: readonly AgentDefinition[];
  revision: AgentRevision;
  allRevisions: readonly AgentRevision[];
  purpose: ReadinessPurpose;
  taskRef: RevisionRef | null;
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
  mission: AgentMission | undefined;
  instructions: readonly InstructionRevision[];
  instructionProfiles: readonly AgentInstructionProfile[];
  bindings: readonly AgentCapabilityBinding[];
  bindingAssessments: readonly CapabilityBindingAssessment[];
  contracts: readonly AgentContractSpecification[];
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
  contextPolicies: readonly ContextPolicy[];
  memoryPolicies: readonly MemoryPolicy[];
  contextItems: readonly ContextItem[];
  permissionPolicies: readonly PermissionPolicy[];
  quarantines: readonly AgentQuarantineRecord[];
  evaluationRuns: readonly EvaluationRun[];
  releaseCandidates: readonly ReleaseCandidate[];
  budgetSummary: BudgetAvailabilitySummary | null;
  activePolicyRevisionId: string;
  assessedAt: string;
}): AgentReadinessAssessment {
  const idValid = validateAgentDefinition(params.agent, params.allAgents);
  const missionValid = validateMissionContract(params.mission);
  const instValid = validateInstructionReferences(
    params.revision,
    params.instructions,
    params.instructionProfiles,
  );
  const capCoverage = assessRequiredCapabilityCoverage({
    mission: params.mission,
    bindings: params.bindings,
    assessments: params.bindingAssessments,
  });
  const modelCompat = assessModelPolicyCompatibility({
    revision: params.revision,
    workspaceId: params.workspaceId,
    modelPolicies: params.modelPolicies,
    routes: params.routes,
    models: params.models,
    providers: params.providers,
    pricingFixtures: params.pricingFixtures,
  });

  const inSpec = params.contracts.find(
    (c) =>
      c.direction === 'input' &&
      c.schemaRef.entityId === params.revision.inputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.revision.inputSchemaRef.revisionId,
  );
  const outSpec = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.revision.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.revision.outputSchemaRef.revisionId,
  );
  const inCheck = validateInputContract(inSpec);
  const outCheck = validateOutputContract(outSpec);

  const ctxCheck = resolveContextRequirements({
    revision: params.revision,
    workspaceId: params.workspaceId,
    scopeMode: params.scopeMode,
    contextPolicies: params.contextPolicies,
    memoryPolicies: params.memoryPolicies,
    contextItems: params.contextItems,
  });

  const unauthReqs = detectUnauthorizedRequirements({
    revision: params.revision,
    mission: params.mission,
    bindings: params.bindings,
    permissionPolicies: params.permissionPolicies,
  });
  const policyExists = params.permissionPolicies.some(
    (p) =>
      p.id === params.revision.permissionPolicyRef.entityId &&
      p.revisionId === params.revision.permissionPolicyRef.revisionId,
  );
  const workspaceAuthorized =
    params.purpose !== 'simulated-invocation' ||
    (params.revision.allowedWorkspaceIds.includes(params.workspaceId) &&
      params.scopeMode === 'workspace-operational');
  const budgetOk =
    params.purpose !== 'simulated-invocation' ||
    (params.budgetSummary !== null && !params.budgetSummary.exhausted);

  const availability = resolveAgentAvailability(params.agent, params.revision, params.quarantines);
  const revState = resolveAgentRevisionState(params.revision);
  const evalStatus = resolveEvaluationReceipts(
    params.revision,
    params.evaluationRuns,
    params.activePolicyRevisionId,
  );

  const rc = params.releaseCandidates.find(
    (c) =>
      c.candidateRef.entityId === params.agent.id &&
      c.candidateRef.revisionId === params.revision.id,
  );
  const baseEval = rc
    ? params.evaluationRuns.find((e) => e.id === rc.baselineEvaluationRunId)
    : undefined;
  const candEval = rc
    ? params.evaluationRuns.find((e) => rc.evaluationRunIds.includes(e.id))
    : (evalStatus.latestRun ?? undefined);
  const releaseGates =
    rc !== undefined
      ? evaluateMandatoryReleaseGates({
          candidate: rc,
          baselineEval: baseEval,
          candidateEval: candEval,
          currentPolicyRevisionId: params.activePolicyRevisionId,
          dependenciesHealthy: capCoverage.allRequiredEligible && availability === 'enabled',
        })
      : null;

  const reliabilityMandatory =
    params.purpose === 'release' || params.purpose === 'simulated-invocation';
  const releaseMandatory = params.purpose === 'simulated-invocation';

  let releaseOutcome: ReadinessOutcome = 'not-applicable';
  let releaseReason = 'Release approval is evaluated after Evolution Lab gates pass.';
  if (params.purpose === 'simulated-invocation') {
    if (revState === 'released' && availability === 'enabled') {
      releaseOutcome = 'pass';
      releaseReason = `Revision ${params.revision.version} is released and enabled for simulated workspace invocation.`;
    } else {
      releaseOutcome = 'fail';
      releaseReason = `Simulated invocation requires a released, enabled revision (current state="${revState}", availability="${availability}").`;
    }
  } else if (params.purpose === 'release') {
    if (revState === 'released') {
      releaseOutcome = 'pass';
      releaseReason = `Revision ${params.revision.version} holds authorized release status.`;
    } else if (releaseGates && releaseGates.decision === 'blocked') {
      releaseOutcome = 'fail';
      releaseReason = `Release blocked by Evolution Lab gate: ${releaseGates.blockingReasons.join(' ')}`;
    } else if (evalStatus.outcome === 'pass') {
      releaseOutcome = 'warn';
      releaseReason = 'Eligible for human release decision in Evolution Lab (not yet released).';
    } else {
      releaseOutcome = evalStatus.outcome;
      releaseReason = evalStatus.reason;
    }
  }

  const checks: AgentReadinessCheck[] = [
    {
      id: `chk-${params.revision.id}-identity`,
      dimension: 'identity',
      evidenceSource: 'Canonical Agent Registry',
      exactRevision: params.revision.version,
      mandatory: true,
      outcome: idValid.valid && instValid.valid ? 'pass' : 'fail',
      evidenceRefs: [params.agent.id, params.revision.instructionRevisionRef.entityId],
      reason:
        idValid.valid && instValid.valid
          ? `Canonical identity ${params.agent.id} and instruction ref ${params.revision.instructionRevisionRef.entityId}@${params.revision.instructionRevisionRef.revisionId} are valid.`
          : [...idValid.findings, ...instValid.findings].map((f) => f.message).join(' '),
      remediation:
        idValid.valid && instValid.valid
          ? null
          : 'Fix identity metadata or instruction revision binding.',
    },
    {
      id: `chk-${params.revision.id}-mission`,
      dimension: 'mission',
      evidenceSource: 'Agent Mission Contract',
      exactRevision: params.mission?.revisionId ?? params.revision.version,
      mandatory: true,
      outcome: missionValid.valid ? (missionValid.findings.length > 0 ? 'warn' : 'pass') : 'fail',
      evidenceRefs: params.mission ? [params.mission.id] : [],
      reason: missionValid.valid
        ? `Mission purpose, ${params.mission?.responsibilities.length ?? 0} responsibilities, and ${params.mission?.nonGoals.length ?? 0} non-goals verified.`
        : missionValid.findings.map((f) => f.message).join(' '),
      remediation: missionValid.valid
        ? null
        : 'Complete purpose, responsibilities, non-goals, escalation, and failure rules.',
    },
    {
      id: `chk-${params.revision.id}-capability`,
      dimension: 'capability',
      evidenceSource: 'Skills & Tools Capability Registry',
      exactRevision: params.revision.version,
      mandatory: true,
      outcome: !capCoverage.allRequiredEligible
        ? 'fail'
        : capCoverage.degradedOptionalBindingIds.length > 0
          ? 'warn'
          : 'pass',
      evidenceRefs: params.bindings.map((b) => b.id),
      reason: capCoverage.allRequiredEligible
        ? capCoverage.degradedOptionalBindingIds.length > 0
          ? `All required bindings eligible; ${capCoverage.degradedOptionalBindingIds.length} optional binding(s) operating in degraded mode.`
          : `All ${params.bindings.length} capability binding(s) resolved and eligible in simulation.`
        : capCoverage.reasons.join(' '),
      remediation: capCoverage.allRequiredEligible
        ? null
        : 'Replace missing, prototype, or blocked required capabilities with certified released revisions.',
    },
    {
      id: `chk-${params.revision.id}-compatibility`,
      dimension: 'compatibility',
      evidenceSource: 'Shared V20 Model Router',
      exactRevision: `${params.revision.modelPolicyRef.entityId}@${params.revision.modelPolicyRef.revisionId}`,
      mandatory: params.purpose !== 'configuration',
      outcome: modelCompat.eligible ? 'pass' : 'fail',
      evidenceRefs: [params.revision.modelPolicyRef.entityId],
      reason: modelCompat.reasons.join(' '),
      remediation: modelCompat.eligible
        ? null
        : 'Select a compatible ModelPolicy in Architect or inspect route availability in Models.',
    },
    {
      id: `chk-${params.revision.id}-authority`,
      dimension: 'authority',
      evidenceSource: 'Governance Permission Gateway',
      exactRevision: `${params.revision.permissionPolicyRef.entityId}@${params.revision.permissionPolicyRef.revisionId}`,
      mandatory: true,
      outcome:
        !policyExists || unauthReqs.length > 0 || !workspaceAuthorized || !budgetOk
          ? 'fail'
          : params.revision.permissionPolicyRef.revisionId !== params.activePolicyRevisionId
            ? 'stale'
            : 'pass',
      evidenceRefs: [params.revision.permissionPolicyRef.entityId],
      reason: !policyExists
        ? 'PermissionPolicy reference is missing.'
        : unauthReqs.length > 0
          ? unauthReqs.map((u) => u.message).join(' ')
          : !workspaceAuthorized
            ? `Workspace "${params.workspaceId}" or scopeMode "${params.scopeMode}" does not permit operational invocation.`
            : !budgetOk
              ? 'Operational budget is exhausted or unavailable.'
              : `Authority envelope verified against ${params.revision.permissionPolicyRef.entityId}@${params.revision.permissionPolicyRef.revisionId}.`,
      remediation:
        policyExists && unauthReqs.length === 0 && workspaceAuthorized && budgetOk
          ? null
          : 'Align mission requirements, workspace scope, budget, and active Governance PermissionPolicy.',
    },
    {
      id: `chk-${params.revision.id}-contracts`,
      dimension: 'contracts',
      evidenceSource: 'Contract Compatibility Validator',
      exactRevision: `${params.revision.inputSchemaRef.revisionId}->${params.revision.outputSchemaRef.revisionId}`,
      mandatory: true,
      outcome:
        inCheck.status === 'valid' && outCheck.status === 'valid'
          ? 'pass'
          : inCheck.status === 'unsupported' || outCheck.status === 'unsupported'
            ? 'unknown'
            : 'fail',
      evidenceRefs: [
        params.revision.inputSchemaRef.entityId,
        params.revision.outputSchemaRef.entityId,
      ],
      reason:
        inCheck.status === 'valid' && outCheck.status === 'valid'
          ? `Input (${inSpec?.name}) and Output (${outSpec?.name}) contracts validated.`
          : [...inCheck.reasons, ...outCheck.reasons].join(' '),
      remediation:
        inCheck.status === 'valid' && outCheck.status === 'valid'
          ? null
          : 'Bind valid supported input and output schema contracts.',
    },
    {
      id: `chk-${params.revision.id}-context`,
      dimension: 'context',
      evidenceSource: 'Shared Context & Memory Resolver',
      exactRevision: `${params.revision.contextPolicyRef.entityId}@${params.revision.contextPolicyRef.revisionId}`,
      mandatory: true,
      outcome: ctxCheck.resolved ? 'pass' : 'fail',
      evidenceRefs: [
        params.revision.contextPolicyRef.entityId,
        params.revision.memoryPolicyRef.entityId,
      ],
      reason: ctxCheck.reasons.join(' '),
      remediation: ctxCheck.resolved
        ? null
        : 'Bind resolvable ContextPolicy and MemoryPolicy within workspace boundaries.',
    },
    {
      id: `chk-${params.revision.id}-dependencies`,
      dimension: 'dependencies',
      evidenceSource: 'Dependency & Quarantine Ledger',
      exactRevision: params.revision.version,
      mandatory: true,
      outcome:
        availability === 'quarantined' || !capCoverage.allRequiredEligible
          ? 'fail'
          : availability !== 'enabled'
            ? 'warn'
            : 'pass',
      evidenceRefs: [params.revision.id],
      reason:
        availability === 'quarantined'
          ? `Agent or pinned capability is currently quarantined.`
          : !capCoverage.allRequiredEligible
            ? 'One or more required pinned capability dependencies are unresolved or blocked.'
            : `All pinned dependencies healthy (availability: ${availability}).`,
      remediation:
        availability === 'enabled' && capCoverage.allRequiredEligible
          ? null
          : 'Clear active quarantine or re-pin healthy certified dependencies.',
    },
    {
      id: `chk-${params.revision.id}-reliability`,
      dimension: 'reliability',
      evidenceSource: 'Evolution Lab Evaluation Receipts',
      exactRevision: evalStatus.latestRun?.id ?? 'none',
      mandatory: reliabilityMandatory,
      outcome: reliabilityMandatory
        ? evalStatus.outcome
        : evalStatus.outcome === 'pass'
          ? 'pass'
          : 'not-applicable',
      evidenceRefs: evalStatus.latestRun ? [evalStatus.latestRun.id] : [],
      reason: evalStatus.reason,
      remediation:
        evalStatus.outcome === 'pass'
          ? null
          : 'Submit revision to Evolution Lab for current mandatory suite evaluation.',
    },
    {
      id: `chk-${params.revision.id}-release`,
      dimension: 'release',
      evidenceSource: 'Evolution Lab Release Governance',
      exactRevision: rc?.id ?? params.revision.version,
      mandatory: releaseMandatory || params.purpose === 'release',
      outcome: releaseOutcome,
      evidenceRefs: rc ? [rc.id] : [params.revision.id],
      reason: releaseReason,
      remediation:
        releaseOutcome === 'pass' || releaseOutcome === 'not-applicable'
          ? null
          : 'Obtain human release authorization in Evolution Lab after all mandatory gates pass.',
    },
  ];

  const mandatoryChecks = checks.filter((c) => c.mandatory);
  const satisfiedMandatoryCount = mandatoryChecks.filter(
    (c) => c.outcome === 'pass' || c.outcome === 'not-applicable',
  ).length;
  const hardBlocked = mandatoryChecks.some(
    (c) =>
      c.outcome === 'fail' ||
      c.outcome === 'stale' ||
      c.outcome === 'unknown' ||
      c.outcome === 'not-evaluated',
  );
  const hasWarn = checks.some((c) => c.outcome === 'warn');

  const decision: AgentReadinessAssessment['decision'] = hardBlocked
    ? 'blocked'
    : hasWarn
      ? 'review-required'
      : 'eligible';

  return {
    id: `rdy-${params.revision.id}-${params.purpose}`,
    agentRevisionRef: { entityId: params.agent.id, revisionId: params.revision.id },
    purpose: params.purpose,
    taskRef: params.taskRef,
    checks,
    satisfiedMandatoryCount,
    totalMandatoryCount: mandatoryChecks.length,
    decision,
    assessedAt: params.assessedAt,
    simulated: true,
  };
}

export function assessConsumerImpact(params: {
  agent: AgentDefinition;
  candidateRevision: AgentRevision;
  candidateBindings: readonly AgentCapabilityBinding[];
  candidateBindingAssessments: readonly CapabilityBindingAssessment[];
  contracts: readonly AgentContractSpecification[];
  consumerBindings: readonly AgentConsumerBinding[];
  quarantines: readonly AgentQuarantineRecord[];
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
}): readonly ConsumerImpactRecord[] {
  const availability = resolveAgentAvailability(
    params.agent,
    params.candidateRevision,
    params.quarantines,
  );
  const candOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.candidateRevision.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.candidateRevision.outputSchemaRef.revisionId,
  );
  const candCapIds = new Set(params.candidateBindings.map((b) => b.capabilityRef.entityId));
  const hasTransitiveDepBlock = params.candidateBindingAssessments.some(
    (a) => a.eligibility === 'dependency-blocked' || a.eligibility === 'quarantined',
  );

  return params.consumerBindings
    .filter((cb) => cb.agentRevisionRef.entityId === params.agent.id)
    .map((cb) => {
      const authorized =
        params.scopeMode !== 'global-configuration' && cb.workspaceId === params.workspaceId;
      const reasons: string[] = [];
      let impact: ConsumerImpactClassification = 'compatible';

      const expectedOut = params.contracts.find(
        (c) =>
          c.direction === 'output' &&
          c.schemaRef.entityId === cb.expectedOutputSchemaRef.entityId &&
          c.schemaRef.revisionId === cb.expectedOutputSchemaRef.revisionId,
      );
      const outCompat = compareContractCompatibility(expectedOut, candOut);

      const missingCaps = cb.requiredCapabilityIds.filter((id) => !candCapIds.has(id));

      if (!outCompat.compatible || missingCaps.length > 0) {
        impact = 'confirmed-compatibility-failure';
        if (!outCompat.compatible) reasons.push(...outCompat.reasons);
        if (missingCaps.length > 0) {
          reasons.push(
            `Candidate removed required consumer capabilities: ${missingCaps.join(', ')}.`,
          );
        }
      } else if (availability === 'quarantined' || hasTransitiveDepBlock) {
        impact = 'transitive-dependency-impact';
        reasons.push('Candidate or a transitive capability dependency is quarantined/blocked.');
      } else if (availability === 'deprecated') {
        impact = 'direct-impact';
        reasons.push('Agent is marked deprecated; consumer migration recommended.');
      } else if (
        cb.expectedInputSchemaRef.revisionId !==
          params.candidateRevision.inputSchemaRef.revisionId ||
        cb.agentRevisionRef.revisionId !== params.candidateRevision.id
      ) {
        impact = 'potential-impact';
        reasons.push(
          `Consumer remains pinned to ${cb.agentRevisionRef.revisionId} until explicit owner-accepted migration to ${params.candidateRevision.id}.`,
        );
      } else {
        reasons.push('Pinned revision matches and satisfies all consumer contract expectations.');
      }

      return {
        consumerBindingId: authorized ? cb.id : `redacted-${cb.consumerModule.toLowerCase()}`,
        consumerModule: cb.consumerModule,
        displayLabel: authorized
          ? `${cb.consumerModule} · ${cb.consumerLabel} (${cb.consumerResourceRef.entityId}@${cb.consumerResourceRef.revisionId})`
          : `${cb.consumerModule} · [Restricted Workspace Consumer — Metadata Redacted]`,
        pinnedRevisionId: cb.agentRevisionRef.revisionId,
        targetRevisionId: params.candidateRevision.id,
        impact,
        scopeRedacted: !authorized,
        reasons,
      };
    });
}

export function validateMigrationProposal(params: {
  proposal: AgentMigrationProposal;
  consumerBinding: AgentConsumerBinding | undefined;
  targetAgent: AgentDefinition | undefined;
  targetRevision: AgentRevision | undefined;
  targetBindings: readonly AgentCapabilityBinding[];
  targetBindingAssessments: readonly CapabilityBindingAssessment[];
  contracts: readonly AgentContractSpecification[];
  evaluationRuns: readonly EvaluationRun[];
  quarantines: readonly AgentQuarantineRecord[];
  activePolicyRevisionId: string;
}): {
  outcome: MigrationOutcomeClassification;
  nextStatus: AgentMigrationProposal['status'];
  canOwnerAccept: boolean;
  reasons: readonly string[];
} {
  if (!params.consumerBinding || !params.targetAgent || !params.targetRevision) {
    return {
      outcome: 'incompatible',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: ['Consumer binding or target agent revision could not be resolved.'],
    };
  }

  // Stale consumer revision check (Fixture T)
  if (params.consumerBinding.bindingRevision !== params.proposal.expectedBindingRevision) {
    return {
      outcome: 'review-required',
      nextStatus: 'stale',
      canOwnerAccept: false,
      reasons: [
        `Migration proposal ${params.proposal.id} is STALE: consumer binding advanced from rev ${params.proposal.expectedBindingRevision} to rev ${params.consumerBinding.bindingRevision}.`,
      ],
    };
  }

  if (resolveAgentRevisionState(params.targetRevision) !== 'released') {
    return {
      outcome: 'evaluation-required',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: [
        `Target revision ${params.targetRevision.version} is "${resolveAgentRevisionState(params.targetRevision)}"; consumers can only migrate to released revisions.`,
      ],
    };
  }

  const availability = resolveAgentAvailability(
    params.targetAgent,
    params.targetRevision,
    params.quarantines,
  );
  if (availability !== 'enabled') {
    return {
      outcome: 'dependency-unavailable',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: [`Target agent availability is "${availability}".`],
    };
  }

  if (!params.targetRevision.allowedWorkspaceIds.includes(params.consumerBinding.workspaceId)) {
    return {
      outcome: 'blocked-by-policy',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: [
        `Target revision is not authorized in consumer workspace "${params.consumerBinding.workspaceId}".`,
      ],
    };
  }

  const expectedOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.consumerBinding!.expectedOutputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.consumerBinding!.expectedOutputSchemaRef.revisionId,
  );
  const candOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.targetRevision!.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.targetRevision!.outputSchemaRef.revisionId,
  );
  const outCompat = compareContractCompatibility(expectedOut, candOut);
  if (!outCompat.compatible) {
    return {
      outcome: 'incompatible',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: outCompat.reasons,
    };
  }

  const targetCapIds = new Set(params.targetBindings.map((b) => b.capabilityRef.entityId));
  const missingCaps = params.consumerBinding.requiredCapabilityIds.filter(
    (id) => !targetCapIds.has(id),
  );
  if (missingCaps.length > 0) {
    return {
      outcome: 'incompatible',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: [`Target revision lacks consumer-required capabilities: ${missingCaps.join(', ')}.`],
    };
  }

  const requiredDepBlocked = params.targetBindingAssessments.some(
    (a) => a.requirement === 'required' && a.eligibility !== 'eligible',
  );
  if (requiredDepBlocked) {
    return {
      outcome: 'dependency-unavailable',
      nextStatus: 'blocked',
      canOwnerAccept: false,
      reasons: ['Target revision has blocked or unresolved required capability dependencies.'],
    };
  }

  const evalCheck = resolveEvaluationReceipts(
    params.targetRevision,
    params.evaluationRuns,
    params.activePolicyRevisionId,
  );
  if (evalCheck.outcome !== 'pass') {
    return {
      outcome: 'evaluation-required',
      nextStatus: 'review-required',
      canOwnerAccept: false,
      reasons: [evalCheck.reason],
    };
  }

  const nextStatus =
    params.proposal.status === 'accepted-by-owner'
      ? 'accepted-by-owner'
      : params.proposal.status === 'approved'
        ? 'approved'
        : 'review-required';

  return {
    outcome: 'compatible',
    nextStatus,
    canOwnerAccept:
      params.proposal.status === 'approved' || params.proposal.status === 'review-required',
    reasons: [
      `Target ${params.targetAgent.id} (${params.targetRevision.version}) satisfies contracts, capabilities, workspace scope, and Evolution Lab receipts. Consumer owner "${params.consumerBinding.ownerActorId}" may accept binding update.`,
    ],
  };
}

export function assessReplacementEligibility(params: {
  unavailableAgent: AgentDefinition;
  unavailableRevision: AgentRevision;
  unavailableMission: AgentMission | undefined;
  unavailableBindings: readonly AgentCapabilityBinding[];
  workspaceId: string;
  requireIndependentFromAgentId?: string | null;
  maxCostMicrosUsd: number;
  allAgents: readonly AgentDefinition[];
  allRevisions: readonly AgentRevision[];
  allMissions: readonly AgentMission[];
  allBindings: readonly AgentCapabilityBinding[];
  assessmentsByRevisionId: ReadonlyMap<string, readonly CapabilityBindingAssessment[]>;
  contracts: readonly AgentContractSpecification[];
  modelPolicies: readonly ModelPolicy[];
  routes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
  evaluationRuns: readonly EvaluationRun[];
  quarantines: readonly AgentQuarantineRecord[];
  activePolicyRevisionId: string;
}): ReplacementAdvisorAssessment {
  const requiredResps = params.unavailableMission?.responsibilityIds ?? [];
  const requiredCaps = params.unavailableBindings
    .filter((b) => b.requirement === 'required')
    .map((b) => b.capabilityRef.entityId);
  const targetOut = params.contracts.find(
    (c) =>
      c.direction === 'output' &&
      c.schemaRef.entityId === params.unavailableRevision.outputSchemaRef.entityId &&
      c.schemaRef.revisionId === params.unavailableRevision.outputSchemaRef.revisionId,
  );

  const candidates: ReplacementCandidateEvaluation[] = [];

  for (const candAgent of params.allAgents) {
    if (candAgent.id === params.unavailableAgent.id) continue;
    const candRev = params.allRevisions.find(
      (r) => r.id === (candAgent.defaultReleasedRevisionId ?? candAgent.activeRevisionId),
    );
    if (!candRev) continue;

    const passedChecks: string[] = [];
    const blockingReasons: string[] = [];

    const state = resolveAgentRevisionState(candRev);
    const avail = resolveAgentAvailability(candAgent, candRev, params.quarantines);
    if (state !== 'released' || avail !== 'enabled') {
      blockingReasons.push(`Candidate is ${state} / ${avail} (must be released and enabled).`);
    } else {
      passedChecks.push('Released & enabled');
    }

    if (params.requireIndependentFromAgentId === candAgent.id) {
      blockingReasons.push(
        `Violates review-independence constraint against ${params.requireIndependentFromAgentId}.`,
      );
    }

    if (!candRev.allowedWorkspaceIds.includes(params.workspaceId)) {
      blockingReasons.push(`Not authorized in workspace "${params.workspaceId}".`);
    } else {
      passedChecks.push(`Workspace "${params.workspaceId}" authorized`);
    }

    // Never broaden authority to make a substitute eligible!
    if (
      params.unavailableRevision.defaultWriteAuthority === 'none' &&
      candRev.defaultWriteAuthority !== 'none'
    ) {
      blockingReasons.push(
        `Candidate carries broader default write authority ("${candRev.defaultWriteAuthority}") than "${params.unavailableRevision.defaultWriteAuthority}".`,
      );
    } else {
      passedChecks.push('Authority envelope bounded');
    }

    const candMission = params.allMissions.find((m) => m.id === candRev.missionRef?.entityId);
    const missingResps = requiredResps.filter(
      (rId) => !(candMission?.responsibilityIds.includes(rId) ?? false),
    );
    if (missingResps.length > 0) {
      blockingReasons.push(`Missing required responsibilities: ${missingResps.join(', ')}.`);
    } else {
      passedChecks.push('Covers mission responsibilities');
    }

    const candBindings = resolveCapabilityBindings(candRev, params.allBindings);
    const candAssessments = params.assessmentsByRevisionId.get(candRev.id) ?? [];
    const eligibleCapSet = new Set(
      candBindings
        .filter((b) => {
          const a = candAssessments.find((x) => x.bindingId === b.id);
          return !a || a.eligibility === 'eligible';
        })
        .map((b) => b.capabilityRef.entityId),
    );
    const missingCaps = requiredCaps.filter((cId) => !eligibleCapSet.has(cId));
    if (missingCaps.length > 0) {
      blockingReasons.push(`Missing required eligible capabilities: ${missingCaps.join(', ')}.`);
    } else {
      passedChecks.push('Covers required capabilities');
    }

    const candOut = params.contracts.find(
      (c) =>
        c.direction === 'output' &&
        c.schemaRef.entityId === candRev.outputSchemaRef.entityId &&
        c.schemaRef.revisionId === candRev.outputSchemaRef.revisionId,
    );
    const outCompat = compareContractCompatibility(targetOut, candOut);
    if (!outCompat.compatible) {
      blockingReasons.push(`Output contract incompatible: ${outCompat.reasons.join(' ')}`);
    } else {
      passedChecks.push('Output contract compatible');
    }

    const modelCompat = assessModelPolicyCompatibility({
      revision: candRev,
      workspaceId: params.workspaceId,
      modelPolicies: params.modelPolicies,
      routes: params.routes,
      models: params.models,
      providers: params.providers,
      pricingFixtures: params.pricingFixtures,
    });
    if (!modelCompat.eligible) {
      blockingReasons.push(`Model requirements unsatisfied: ${modelCompat.reasons.join(' ')}`);
    } else if (
      modelCompat.routingDecision?.kind === 'selected' &&
      modelCompat.routingDecision.estimatedCostMicrosUsd !== null &&
      modelCompat.routingDecision.estimatedCostMicrosUsd > params.maxCostMicrosUsd
    ) {
      blockingReasons.push('Estimated route cost exceeds replacement budget ceiling.');
    } else {
      passedChecks.push('Model & budget compatible');
    }

    const evalCheck = resolveEvaluationReceipts(
      candRev,
      params.evaluationRuns,
      params.activePolicyRevisionId,
    );
    if (evalCheck.outcome !== 'pass') {
      blockingReasons.push(`Evaluation evidence unavailable or stale: ${evalCheck.reason}`);
    } else {
      passedChecks.push('Current Evolution Lab receipt');
    }

    candidates.push({
      candidateAgentId: candAgent.id,
      candidateRevisionId: candRev.id,
      eligible: blockingReasons.length === 0,
      passedChecks,
      blockingReasons,
    });
  }

  const winner = candidates.find((c) => c.eligible);
  return {
    unavailableAgentRevisionRef: {
      entityId: params.unavailableAgent.id,
      revisionId: params.unavailableRevision.id,
    },
    recommendation: winner ? 'eligible-substitute-found' : 'no-eligible-replacement',
    selectedSubstituteRef: winner
      ? { entityId: winner.candidateAgentId, revisionId: winner.candidateRevisionId }
      : null,
    candidates,
    summary: winner
      ? `Reviewable substitute proposal: ${winner.candidateAgentId} (${winner.candidateRevisionId}) satisfies all mandatory constraints (requires human approval before assignment).`
      : 'No eligible replacement: zero candidates satisfy all mandatory mission, capability, contract, authority, model, and evaluation constraints.',
  };
}

export function planAgentRetirement(params: {
  agent: AgentDefinition;
  targetAvailability: 'deprecated' | 'quarantined' | 'retired';
  reason: string;
  revisions: readonly AgentRevision[];
  consumerBindings: readonly AgentConsumerBinding[];
  councilProfiles: readonly CouncilProfile[];
  runs: readonly AgentRun[];
  replacementAssessment: ReplacementAdvisorAssessment;
}): AgentRetirementPlan {
  const affectedRevisionIds = params.revisions
    .filter((r) => r.agentId === params.agent.id)
    .map((r) => r.id);
  const activeConsumerBindingIds = params.consumerBindings
    .filter((cb) => cb.agentRevisionRef.entityId === params.agent.id)
    .map((cb) => cb.id);
  const affectedCouncilProfileIds = params.councilProfiles
    .filter((cp) =>
      cp.roleRequirements.some((rr) => rr.pinnedAgentRevisionRef?.entityId === params.agent.id),
    )
    .map((cp) => cp.id);
  const historicalRunIdsPreserved = params.runs
    .filter((run) => run.agentRevisionRefs.some((ref) => ref.entityId === params.agent.id))
    .map((run) => run.id);

  const canCompleteWithoutBreakingPins =
    params.targetAvailability !== 'retired' || activeConsumerBindingIds.length === 0;

  return {
    agentId: params.agent.id,
    targetAvailability: params.targetAvailability,
    reason: params.reason,
    affectedRevisionIds,
    activeConsumerBindingIds,
    affectedCouncilProfileIds,
    historicalRunIdsPreserved,
    recommendedSubstituteRef: params.replacementAssessment.selectedSubstituteRef,
    canCompleteWithoutBreakingPins,
    remediationSteps: [
      'Never destructively delete historical AgentRevision snapshots or historical AgentRun records.',
      activeConsumerBindingIds.length > 0
        ? `Migrate or unpin ${activeConsumerBindingIds.length} active consumer binding(s) via owner-accepted migration proposals before full retirement.`
        : 'Zero active consumer pins remain.',
      `Update availability record to "${params.targetAvailability}" through Governance lifecycle review.`,
    ],
  };
}

// ============================================================================
// 8. Declarative Agent Manifest Import / Export & Security Sanitizer (Sections 38, 40)
// ============================================================================

const MAX_MANIFEST_BYTES = 65_536;

export function sanitizeManifestExport(params: {
  agent: AgentDefinition;
  revision: AgentRevision;
  mission: AgentMission;
  bindings: readonly AgentCapabilityBinding[];
  exportedAt: string;
}): AgentManifestPackage {
  return {
    manifestSchemaVersion: 'vas.agent-manifest.v1',
    exportedAt: params.exportedAt,
    sanitized: true,
    agentIdentity: {
      id: params.agent.id,
      name: params.agent.name,
      familyRef: params.agent.familyRef ?? 'critic-assurance',
      ownerRef: params.agent.ownerRef ?? 'AI System',
      kind: params.agent.kind ?? params.agent.executionBacking,
      scope: params.agent.scope ?? { kind: 'shared' },
      primaryDomain: params.agent.primaryDomain ?? 'Creative Production',
      tags: [...(params.agent.tags ?? [])],
    },
    revision: {
      id: params.revision.id,
      version: params.revision.version,
      mission: {
        purpose: params.mission.purpose,
        responsibilityIds: [...params.mission.responsibilityIds],
        responsibilities: [...params.mission.responsibilities],
        nonGoals: [...params.mission.nonGoals],
        qualityRequirements: [...params.mission.qualityRequirements],
        escalationConditions: [...params.mission.escalationConditions],
        failureBehavior: [...params.mission.failureBehavior],
        applicableDomains: [...params.mission.applicableDomains],
      },
      instructionRevisionRef: params.revision.instructionRevisionRef,
      capabilityBindings: params.bindings.map((b) => ({
        capabilityRef: b.capabilityRef,
        capabilityKind: b.capabilityKind,
        requirement: b.requirement,
        responsibilityIds: [...b.responsibilityIds],
        activationRuleRef: b.activationRuleRef,
        inputMappings: b.inputMappings,
        outputMappings: b.outputMappings,
        requiredOperationIds: [...b.requiredOperationIds],
        fallbackCapabilityRef: b.fallbackCapabilityRef,
        matrixDimension: b.matrixDimension,
        assignmentRole: b.assignmentRole,
      })),
      inputSchemaRef: params.revision.inputSchemaRef,
      outputSchemaRef: params.revision.outputSchemaRef,
      modelPolicyRef: params.revision.modelPolicyRef,
      contextPolicyRef: params.revision.contextPolicyRef,
      memoryPolicyRef: params.revision.memoryPolicyRef,
      permissionPolicyRef: params.revision.permissionPolicyRef,
      budgetPolicyRef: params.revision.budgetPolicyRef,
      delegationPolicyRef: params.revision.delegationPolicyRef ?? {
        entityId: 'delpol-standard',
        revisionId: 'v1.0',
      },
      evaluationSuiteRefs: [...params.revision.evaluationSuiteRefs],
      changeSummary: params.revision.changeSummary,
    },
  };
}

export function resolveManifestReferences(params: {
  manifest: AgentManifestPackage;
  capabilityRevisions: readonly CapabilityRevision[];
  instructions: readonly InstructionRevision[];
  contracts: readonly AgentContractSpecification[];
  modelPolicies: readonly ModelPolicy[];
  contextPolicies: readonly ContextPolicy[];
  memoryPolicies: readonly MemoryPolicy[];
  permissionPolicies: readonly PermissionPolicy[];
}): readonly string[] {
  const missing: string[] = [];
  const { revision } = params.manifest;

  if (
    !params.instructions.some(
      (i) =>
        i.id === revision.instructionRevisionRef.entityId &&
        i.version === revision.instructionRevisionRef.revisionId,
    )
  ) {
    missing.push(
      `InstructionRevision ${revision.instructionRevisionRef.entityId}@${revision.instructionRevisionRef.revisionId}`,
    );
  }

  for (const b of revision.capabilityBindings) {
    if (
      !params.capabilityRevisions.some(
        (c) => c.capabilityId === b.capabilityRef.entityId && c.id === b.capabilityRef.revisionId,
      )
    ) {
      missing.push(`CapabilityRevision ${b.capabilityRef.entityId}@${b.capabilityRef.revisionId}`);
    }
  }

  if (
    !params.contracts.some(
      (c) =>
        c.schemaRef.entityId === revision.inputSchemaRef.entityId &&
        c.schemaRef.revisionId === revision.inputSchemaRef.revisionId,
    )
  ) {
    missing.push(
      `InputContract ${revision.inputSchemaRef.entityId}@${revision.inputSchemaRef.revisionId}`,
    );
  }

  if (
    !params.contracts.some(
      (c) =>
        c.schemaRef.entityId === revision.outputSchemaRef.entityId &&
        c.schemaRef.revisionId === revision.outputSchemaRef.revisionId,
    )
  ) {
    missing.push(
      `OutputContract ${revision.outputSchemaRef.entityId}@${revision.outputSchemaRef.revisionId}`,
    );
  }

  if (
    !params.modelPolicies.some(
      (p) =>
        p.id === revision.modelPolicyRef.entityId &&
        p.revisionId === revision.modelPolicyRef.revisionId,
    )
  ) {
    missing.push(
      `ModelPolicy ${revision.modelPolicyRef.entityId}@${revision.modelPolicyRef.revisionId}`,
    );
  }

  if (
    !params.contextPolicies.some(
      (p) =>
        p.id === revision.contextPolicyRef.entityId &&
        p.revisionId === revision.contextPolicyRef.revisionId,
    )
  ) {
    missing.push(
      `ContextPolicy ${revision.contextPolicyRef.entityId}@${revision.contextPolicyRef.revisionId}`,
    );
  }

  if (
    !params.memoryPolicies.some(
      (p) =>
        p.id === revision.memoryPolicyRef.entityId &&
        p.revisionId === revision.memoryPolicyRef.revisionId,
    )
  ) {
    missing.push(
      `MemoryPolicy ${revision.memoryPolicyRef.entityId}@${revision.memoryPolicyRef.revisionId}`,
    );
  }

  if (
    !params.permissionPolicies.some(
      (p) =>
        p.id === revision.permissionPolicyRef.entityId &&
        p.revisionId === revision.permissionPolicyRef.revisionId,
    )
  ) {
    missing.push(
      `PermissionPolicy ${revision.permissionPolicyRef.entityId}@${revision.permissionPolicyRef.revisionId}`,
    );
  }

  return missing;
}

export function validateAgentManifest(params: {
  rawJson: string;
  conflictMode: ManifestConflictMode;
  authorizedWorkspaceIds: readonly string[];
  existingAgents: readonly AgentDefinition[];
  existingRevisions: readonly AgentRevision[];
  capabilityRevisions: readonly CapabilityRevision[];
  instructions: readonly InstructionRevision[];
  contracts: readonly AgentContractSpecification[];
  modelPolicies: readonly ModelPolicy[];
  contextPolicies: readonly ContextPolicy[];
  memoryPolicies: readonly MemoryPolicy[];
  permissionPolicies: readonly PermissionPolicy[];
}): ManifestImportValidationResult {
  const issues: ManifestValidationIssue[] = [];
  const strippedPrivilegeClaims: string[] = [];

  if (params.rawJson.length > MAX_MANIFEST_BYTES) {
    return {
      acceptedAsDraft: false,
      parsedManifest: null,
      issues: [
        {
          code: 'oversized-payload',
          severity: 'blocking',
          field: 'rawJson',
          message: `Manifest exceeds ${MAX_MANIFEST_BYTES} byte limit.`,
        },
      ],
      unresolvedRefs: [],
      strippedPrivilegeClaims: [],
    };
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(params.rawJson);
  } catch {
    return {
      acceptedAsDraft: false,
      parsedManifest: null,
      issues: [
        {
          code: 'invalid-json',
          severity: 'blocking',
          field: 'rawJson',
          message: 'Manifest is not valid JSON.',
        },
      ],
      unresolvedRefs: [],
      strippedPrivilegeClaims: [],
    };
  }

  if (!parsedUnknown || typeof parsedUnknown !== 'object' || Array.isArray(parsedUnknown)) {
    return {
      acceptedAsDraft: false,
      parsedManifest: null,
      issues: [
        {
          code: 'missing-required-field',
          severity: 'blocking',
          field: 'root',
          message: 'Manifest root must be a JSON object.',
        },
      ],
      unresolvedRefs: [],
      strippedPrivilegeClaims: [],
    };
  }

  const record = parsedUnknown as Record<string, unknown>;

  if (record.manifestSchemaVersion !== 'vas.agent-manifest.v1') {
    issues.push({
      code: 'unsupported-schema-version',
      severity: 'blocking',
      field: 'manifestSchemaVersion',
      message: `Unsupported manifestSchemaVersion "${String(record.manifestSchemaVersion ?? 'missing')}"; expected "vas.agent-manifest.v1".`,
    });
  }

  // Reject secrets, credentials, API keys, scripts, shell commands (Section 38.3)
  const rawLower = params.rawJson.toLowerCase();
  if (
    'apiKey' in record ||
    'credentials' in record ||
    'secretToken' in record ||
    rawLower.includes('sk-live-') ||
    rawLower.includes('bearer ')
  ) {
    issues.push({
      code: 'prohibited-secret-or-credential',
      severity: 'blocking',
      field: 'credentials',
      message: 'Manifest contains prohibited credential, secret, or API key fields.',
    });
  }

  if (
    'executableScript' in record ||
    'shellCommand' in record ||
    rawLower.includes('#!/bin/') ||
    rawLower.includes('child_process') ||
    rawLower.includes('eval(')
  ) {
    issues.push({
      code: 'prohibited-executable-content',
      severity: 'blocking',
      field: 'executableScript',
      message: 'Manifest contains prohibited executable code or shell commands.',
    });
  }

  // Strip/flag attempted permission grants, execution grants, or auto-release claims (Fixture I)
  if (
    'grantedPermissions' in record ||
    'executionGrants' in record ||
    'forceReleaseStatus' in record ||
    'overrideGovernance' in record
  ) {
    strippedPrivilegeClaims.push(
      'Stripped untrusted imported privilege claims (grantedPermissions / executionGrants / forceReleaseStatus); imported manifests never grant authority and always enter as unverified drafts.',
    );
    issues.push({
      code: 'prohibited-permission-grant',
      severity: 'downgraded-to-draft-warning',
      field: 'grantedPermissions',
      message:
        'Imported manifest attempted to grant permissions or release status; privilege claims were stripped and configuration forced to unverified draft.',
    });
  }

  if ('certificationReceipts' in record || 'verifiedReleaseReceipt' in record) {
    strippedPrivilegeClaims.push(
      'Marked imported certification/release claims unverified against local Governance ledger.',
    );
    issues.push({
      code: 'unverified-certification-claim',
      severity: 'downgraded-to-draft-warning',
      field: 'certificationReceipts',
      message:
        'Imported certification or release receipts remain unverified unless backed by canonical Governance records.',
    });
  }

  const identityObj = record.agentIdentity as Record<string, unknown> | undefined;
  const revisionObj = record.revision as Record<string, unknown> | undefined;
  if (
    !identityObj ||
    typeof identityObj.id !== 'string' ||
    typeof identityObj.name !== 'string' ||
    !revisionObj ||
    typeof revisionObj.id !== 'string' ||
    typeof revisionObj.version !== 'string' ||
    !revisionObj.mission ||
    typeof revisionObj.mission !== 'object'
  ) {
    issues.push({
      code: 'missing-required-field',
      severity: 'blocking',
      field: 'agentIdentity/revision',
      message:
        'Manifest requires structured agentIdentity (id, name) and revision (id, version, mission).',
    });
    return {
      acceptedAsDraft: false,
      parsedManifest: null,
      issues,
      unresolvedRefs: [],
      strippedPrivilegeClaims,
    };
  }

  const scope = (identityObj.scope as AgentConfigurationScope | undefined) ?? { kind: 'shared' };
  if (scope.kind === 'workspace' && !params.authorizedWorkspaceIds.includes(scope.workspaceId)) {
    issues.push({
      code: 'unauthorized-workspace',
      severity: 'blocking',
      field: 'agentIdentity.scope',
      message: `Manifest references unauthorized workspace "${scope.workspaceId}".`,
    });
  }

  const identityConflict = params.existingAgents.some((a) => a.id === identityObj.id);
  if (identityConflict && params.conflictMode === 'reject-on-conflict') {
    issues.push({
      code: 'duplicate-identity',
      severity: 'blocking',
      field: 'agentIdentity.id',
      message: `Agent identity "${identityObj.id}" already exists and conflictMode is "reject-on-conflict" (released definitions are never overwritten).`,
    });
  }

  const revisionConflict = params.existingRevisions.some((r) => r.id === revisionObj.id);
  if (revisionConflict && params.conflictMode === 'reject-on-conflict') {
    issues.push({
      code: 'duplicate-revision',
      severity: 'blocking',
      field: 'revision.id',
      message: `Revision ID "${revisionObj.id}" already exists in registry.`,
    });
  }

  const candidateManifest = record as unknown as AgentManifestPackage;
  const unresolvedRefs = Array.isArray(revisionObj.capabilityBindings)
    ? resolveManifestReferences({
        manifest: candidateManifest,
        capabilityRevisions: params.capabilityRevisions,
        instructions: params.instructions,
        contracts: params.contracts,
        modelPolicies: params.modelPolicies,
        contextPolicies: params.contextPolicies,
        memoryPolicies: params.memoryPolicies,
        permissionPolicies: params.permissionPolicies,
      })
    : ['revision.capabilityBindings'];

  for (const missingRef of unresolvedRefs) {
    issues.push({
      code: 'missing-reference',
      severity: 'downgraded-to-draft-warning',
      field: 'references',
      message: `Unresolved canonical reference: ${missingRef} (draft will remain blocked until resolved).`,
    });
  }

  const hasBlocking = issues.some((i) => i.severity === 'blocking');
  return {
    acceptedAsDraft: !hasBlocking,
    parsedManifest: hasBlocking ? null : candidateManifest,
    issues,
    unresolvedRefs,
    strippedPrivilegeClaims,
  };
}
