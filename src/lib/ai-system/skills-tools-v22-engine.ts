// Pure TypeScript Validators, Scoped Certification, Dependency Intelligence & Intelligent Capability Resolver
// for VAS AI System — Skills & Tools V22 (Section 26).
// Strictly stateless, deterministic, and independent of Svelte UI components.
// Delegates shared Governance, Model Routing, and Budget checks to canonical V20 engines without duplicating them.

import type { RegistrySnapshot } from '../research/models.ts';
import { summarizeSkillsMapCatalog, routeModelRequest } from './capabilities-routing-engine.ts';
import { evaluatePermissionPolicy } from './context-governance-budget-engine.ts';
import type {
  AgentQuarantineRecord,
  CandidateAssessment,
  CapabilityAliasRecord,
  CapabilityAuditFinding,
  CapabilityAvailability,
  CapabilityCertification,
  CapabilityConsumerBinding,
  CapabilityContractSchema,
  CapabilityDefinition,
  CapabilityDependency,
  CapabilityEffectProfile,
  CapabilityFailureContract,
  CapabilityResolutionGapReport,
  CapabilityGenomeDiffDimension,
  CapabilityGenomeDiffReport,
  CapabilityInstructionDoc,
  CapabilityMigrationProposal,
  CapabilityMissionSpec,
  CapabilityModelRequirement,
  CapabilityOrthogonalPosture,
  CapabilityOverlapAssessment,
  CapabilityPack,
  CapabilityProvenanceRecord,
  CapabilityReadinessAssessment,
  CapabilityReadinessCheck,
  CapabilityReadinessPurpose,
  CapabilityResolutionResult,
  CapabilityResolutionTaskRequest,
  CapabilityRevision,
  CapabilityRevisionState,
  CertificationScope,
  CertificationStatus,
  ContractFieldError,
  ContractValidationOutcome,
  ControlPlaneScopeMode,
  DataEffect,
  EvidenceCheckOutcome,
  FailureCode,
  GenomeChangeClassification,
  HistoricalAuditRuleId,
  ImportedCapabilityManifestValidation,
  InstructionLintFinding,
  JaccardMetricResult,
  ModelPricingFixture,
  ModelProfile,
  ModelRoute,
  OwnershipResolutionAction,
  PackageResourceNode,
  PermissionPolicy,
  ProgressiveLoadingLayerPreview,
  ProviderDescriptor,
  RegisteredEntryPoint,
  RevisionRef,
  RuntimeRequirementSpec,
  SkillsMapSnapshotSummary,
  ToolOperation,
  ToolRetryPolicy,
  V22ExecutionKind,
} from './domain.ts';

// ============================================================================
// 0. Orthogonal Lifecycle & State Projection Helpers (Sections 4.3, 25.1)
// ============================================================================

export function resolveV22ExecutionKind(rev: CapabilityRevision): V22ExecutionKind {
  if (rev.v22ExecutionKind) return rev.v22ExecutionKind;
  switch (rev.executionKind) {
    case 'declarative':
      return 'instruction-only';
    case 'deterministic-function':
    case 'typescript-worker':
      return 'deterministic';
    case 'llm-assisted':
      return 'llm-assisted';
    case 'python-worker':
    case 'native-subgraph':
      return 'hybrid';
    case 'external-tool':
    case 'external-engine':
      return 'external-adapter';
  }
}

export function resolveCapabilityRevisionState(rev: CapabilityRevision): CapabilityRevisionState {
  if (rev.revisionState) return rev.revisionState;
  if (rev.lifecycle === 'released' || rev.lifecycle === 'certified') return 'released';
  if (rev.lifecycle === 'under-review') return 'under-review';
  if (rev.lifecycle === 'deprecated') return 'superseded';
  return 'draft';
}

export function resolveCapabilityAvailability(
  def: CapabilityDefinition,
  rev: CapabilityRevision | undefined,
  quarantines: readonly AgentQuarantineRecord[],
): CapabilityAvailability {
  const isQuarantined =
    def.availability === 'quarantined' ||
    rev?.lifecycle === 'quarantined' ||
    quarantines.some(
      (q) =>
        q.active &&
        q.targetKind === 'capability-revision' &&
        q.affectedRef.entityId === def.id &&
        (!rev || q.affectedRef.revisionId === rev.id),
    );
  if (isQuarantined) return 'quarantined';
  if (def.availability) return def.availability;
  if (rev?.lifecycle === 'disabled') return 'disabled';
  if (rev?.lifecycle === 'deprecated') return 'deprecated';
  return 'enabled';
}

export function deriveCapabilityOrthogonalPosture(params: {
  definition: CapabilityDefinition;
  revision: CapabilityRevision;
  structuralValidOutcome: EvidenceCheckOutcome;
  runtimeTestedOutcome: EvidenceCheckOutcome;
  certificationStatus: CertificationStatus;
  quarantines: readonly AgentQuarantineRecord[];
}): CapabilityOrthogonalPosture {
  return {
    discovered: true,
    structurallyValid: params.structuralValidOutcome,
    runtimeTested: params.runtimeTestedOutcome,
    certificationStatus: params.certificationStatus,
    revisionState: resolveCapabilityRevisionState(params.revision),
    availability: resolveCapabilityAvailability(
      params.definition,
      params.revision,
      params.quarantines,
    ),
    taskAuthorized: false,
  };
}

// ============================================================================
// 1. Discovery, Skills Map Normalization & Safe Manifest Import (Sections 7, 8, 16)
// ============================================================================

export interface NormalizedSkillsMapAtlas {
  readonly summary: SkillsMapSnapshotSummary;
  readonly stageBreakdown: readonly {
    readonly name: string;
    readonly skills: number;
    readonly scripts: number;
    readonly findings: number;
  }[];
  readonly auditCategoryAccounting: readonly {
    readonly rule: HistoricalAuditRuleId;
    readonly count: number;
    readonly sharePct: number;
    readonly provenanceNote: string;
  }[];
  readonly totalAccountedFindings: number;
}

export function normalizeSkillsMapSnapshot(snapshot: RegistrySnapshot): NormalizedSkillsMapAtlas {
  const summary = summarizeSkillsMapCatalog(snapshot);
  // Section 20: 6 explicitly reported categories (264) + 10 remaining unclassified in snapshot = 274 total.
  const rawCategories: ReadonlyArray<{
    rule: HistoricalAuditRuleId;
    count: number;
    provenanceNote: string;
  }> = [
    {
      rule: 'name_folder_mismatch',
      count: 101,
      provenanceNote: 'Reported in 2026-09-07 Skills Map structural audit.',
    },
    {
      rule: 'extra_frontmatter',
      count: 53,
      provenanceNote: 'Reported in 2026-09-07 Skills Map structural audit.',
    },
    {
      rule: 'no_agent_metadata',
      count: 47,
      provenanceNote:
        'Reported in 2026-09-07 Skills Map structural audit (not an error unless contract requires agent metadata).',
    },
    {
      rule: 'nested_skill',
      count: 38,
      provenanceNote: 'Reported in 2026-09-07 Skills Map structural audit.',
    },
    {
      rule: 'oversized_skill',
      count: 15,
      provenanceNote: 'Reported in 2026-09-07 Skills Map structural audit.',
    },
    {
      rule: 'no_tests',
      count: 10,
      provenanceNote: 'Reported in 2026-09-07 Skills Map structural audit.',
    },
    {
      rule: 'other_unclassified_in_snapshot',
      count: Math.max(0, snapshot.totalFindings - 264),
      provenanceNote:
        'Remaining findings recorded in per-skill findingCount totals without rule classification in registry.generated.ts (never invented).',
    },
  ];

  const totalAccountedFindings = rawCategories.reduce((acc, item) => acc + item.count, 0);

  return {
    summary,
    stageBreakdown: snapshot.stages,
    auditCategoryAccounting: rawCategories.map((item) => ({
      ...item,
      sharePct:
        snapshot.totalFindings > 0
          ? Math.round((item.count / snapshot.totalFindings) * 1000) / 10
          : 0,
    })),
    totalAccountedFindings,
  };
}

const MAX_IMPORTED_MANIFEST_BYTES = 131_072;
const MAX_IMPORTED_RESOURCE_COUNT = 250;
const SECRET_PATTERN = /(sk-[a-zA-Z0-9]{12,}|Bearer\s+[A-Za-z0-9\-._~+/]+=*|AKIA[0-9A-Z]{16})/;

export function validateResourcePaths(paths: readonly string[]): {
  readonly valid: boolean;
  readonly validPaths: readonly string[];
  readonly rejectedPaths: readonly { readonly path: string; readonly reason: string }[];
} {
  const validPaths: string[] = [];
  const rejectedPaths: Array<{ path: string; reason: string }> = [];

  if (paths.length > MAX_IMPORTED_RESOURCE_COUNT) {
    return {
      valid: false,
      validPaths: [],
      rejectedPaths: [
        {
          path: `<batch:${paths.length}>`,
          reason: `Package exceeds maximum allowed resource count (${paths.length} > ${MAX_IMPORTED_RESOURCE_COUNT}).`,
        },
      ],
    };
  }

  for (const rawPath of paths) {
    const trimmed = rawPath.trim();
    if (!trimmed) {
      rejectedPaths.push({ path: rawPath, reason: 'Empty resource path is invalid.' });
      continue;
    }
    if (trimmed.includes('\0')) {
      rejectedPaths.push({
        path: rawPath,
        reason: 'Null-byte injection detected in resource path.',
      });
      continue;
    }
    if (/^[a-zA-Z]:[\\/]/.test(trimmed) || trimmed.startsWith('/') || trimmed.startsWith('\\')) {
      rejectedPaths.push({
        path: rawPath,
        reason: 'Absolute or host-drive path is prohibited inside a portable capability package.',
      });
      continue;
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
      rejectedPaths.push({
        path: rawPath,
        reason: 'Remote URL resource path is prohibited (no automatic remote fetching).',
      });
      continue;
    }
    const normalized = trimmed.replace(/\\/g, '/');
    const segments = normalized.split('/');
    if (segments.some((seg) => seg === '..' || seg === '.' || seg.length === 0)) {
      rejectedPaths.push({
        path: rawPath,
        reason: 'Directory traversal or malformed relative segment (".." or ".") is prohibited.',
      });
      continue;
    }
    validPaths.push(normalized);
  }

  return {
    valid: rejectedPaths.length === 0,
    validPaths,
    rejectedPaths,
  };
}

export function validateImportedManifest(rawJson: string): ImportedCapabilityManifestValidation {
  if (rawJson.length > MAX_IMPORTED_MANIFEST_BYTES) {
    return {
      valid: false,
      status: 'rejected-security-or-schema',
      sanitizedCapabilityName: null,
      strippedUnauthorizedFields: [],
      rejectedResourcePaths: [],
      errors: [`Imported manifest size (${rawJson.length} bytes) exceeds 128 KB safety boundary.`],
      warnings: [],
    };
  }

  if (SECRET_PATTERN.test(rawJson)) {
    return {
      valid: false,
      status: 'rejected-security-or-schema',
      sanitizedCapabilityName: null,
      strippedUnauthorizedFields: [],
      rejectedResourcePaths: [],
      errors: [
        'Embedded secret, bearer token, or API credential detected. Capabilities must reference Provider connections only — never embed credentials.',
      ],
      warnings: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      status: 'rejected-security-or-schema',
      sanitizedCapabilityName: null,
      strippedUnauthorizedFields: [],
      rejectedResourcePaths: [],
      errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse failure'}.`],
      warnings: [],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      status: 'rejected-security-or-schema',
      sanitizedCapabilityName: null,
      strippedUnauthorizedFields: [],
      rejectedResourcePaths: [],
      errors: ['Capability manifest root must be a JSON object.'],
      warnings: [],
    };
  }

  const record = parsed as Record<string, unknown>;
  const errors: string[] = [];
  const warnings: string[] = [];
  const strippedUnauthorizedFields: string[] = [];

  const canonicalName = typeof record.canonicalName === 'string' ? record.canonicalName.trim() : '';
  const kind = record.kind;

  if (!canonicalName || !/^[a-z0-9][a-z0-9._-]{2,79}$/.test(canonicalName)) {
    errors.push(
      'canonicalName must be a lowercase kebab/dot identifier between 3 and 80 characters.',
    );
  }
  if (kind !== 'skill' && kind !== 'tool') {
    errors.push('kind must be explicitly "skill" or "tool".');
  }

  const forbiddenPrivilegeKeys = [
    'certified',
    'certificationStatus',
    'released',
    'revisionState',
    'executionGrants',
    'grantedPermissions',
    'approvedBy',
    'bypassGovernance',
    'autoExecuteScripts',
  ];
  for (const key of forbiddenPrivilegeKeys) {
    if (
      key in record &&
      record[key] !== undefined &&
      record[key] !== false &&
      record[key] !== null
    ) {
      strippedUnauthorizedFields.push(key);
      warnings.push(
        `Stripped untrusted privilege/lifecycle field "${key}": imported packages enter review strictly as unverified drafts.`,
      );
    }
  }

  const resourcePaths = Array.isArray(record.resources)
    ? record.resources.filter((item): item is string => typeof item === 'string')
    : [];
  const pathCheck = validateResourcePaths(resourcePaths);
  if (!pathCheck.valid) {
    for (const bad of pathCheck.rejectedPaths) {
      errors.push(`Rejected resource path "${bad.path}": ${bad.reason}`);
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      status: 'rejected-security-or-schema',
      sanitizedCapabilityName: null,
      strippedUnauthorizedFields,
      rejectedResourcePaths: pathCheck.rejectedPaths.map((p) => p.path),
      errors,
      warnings,
    };
  }

  return {
    valid: true,
    status: 'accepted-as-unverified-draft',
    sanitizedCapabilityName: canonicalName,
    strippedUnauthorizedFields,
    rejectedResourcePaths: [],
    errors: [],
    warnings: [
      ...warnings,
      'No scripts executed and no dependencies installed. Revision state forced to "draft" and certification to "unverified".',
    ],
  };
}

export interface IdentityCollisionFinding {
  readonly kind:
    | 'duplicate-canonical-name'
    | 'conflicting-source-identity'
    | 'missing-owner'
    | 'duplicate-tool-operation'
    | 'ambiguous-alias';
  readonly entityIds: readonly string[];
  readonly identifier: string;
  readonly explanation: string;
  readonly requiresHumanReview: true;
}

export function detectCanonicalNameCollision(params: {
  definitions: readonly CapabilityDefinition[];
  toolOperations: readonly ToolOperation[];
  aliases: readonly CapabilityAliasRecord[];
}): readonly IdentityCollisionFinding[] {
  const findings: IdentityCollisionFinding[] = [];
  const byCanonicalName = new Map<string, string[]>();
  const bySourceRef = new Map<string, string[]>();

  for (const def of params.definitions) {
    const cname = (def.canonicalName ?? def.name).trim().toLowerCase();
    byCanonicalName.set(cname, [...(byCanonicalName.get(cname) ?? []), def.id]);

    if (def.sourceRef) {
      const sref = def.sourceRef.trim().toLowerCase();
      bySourceRef.set(sref, [...(bySourceRef.get(sref) ?? []), def.id]);
    }

    if (def.origin !== 'skills-map-snapshot' && (!def.ownerRef || !def.ownerRef.trim())) {
      findings.push({
        kind: 'missing-owner',
        entityIds: [def.id],
        identifier: def.id,
        explanation: `Curated capability "${def.id}" has no canonical ownerRef assigned.`,
        requiresHumanReview: true,
      });
    }
  }

  for (const [cname, ids] of byCanonicalName) {
    if (ids.length > 1) {
      findings.push({
        kind: 'duplicate-canonical-name',
        entityIds: ids,
        identifier: cname,
        explanation: `Canonical name "${cname}" is claimed by multiple definitions (${ids.join(', ')}). Human ownership resolution required.`,
        requiresHumanReview: true,
      });
    }
  }

  for (const [sref, ids] of bySourceRef) {
    if (ids.length > 1) {
      findings.push({
        kind: 'conflicting-source-identity',
        entityIds: ids,
        identifier: sref,
        explanation: `Source package "${sref}" is bound to conflicting capability IDs (${ids.join(', ')}).`,
        requiresHumanReview: true,
      });
    }
  }

  const byOpName = new Map<string, string[]>();
  for (const op of params.toolOperations) {
    const key = op.operationName.trim().toLowerCase();
    byOpName.set(key, [...(byOpName.get(key) ?? []), op.id]);
  }
  for (const [opName, ids] of byOpName) {
    if (ids.length > 1) {
      findings.push({
        kind: 'duplicate-tool-operation',
        entityIds: ids,
        identifier: opName,
        explanation: `Executable tool operation "${opName}" is registered multiple times (${ids.join(', ')}).`,
        requiresHumanReview: true,
      });
    }
  }

  for (const alias of params.aliases) {
    if (alias.targetCapabilityIds.length > 1 || alias.status === 'ambiguous-blocked') {
      findings.push({
        kind: 'ambiguous-alias',
        entityIds: alias.targetCapabilityIds,
        identifier: alias.aliasName,
        explanation: `Alias "${alias.aliasName}" maps ambiguously to [${alias.targetCapabilityIds.join(', ')}] and is blocked until resolved.`,
        requiresHumanReview: true,
      });
    }
  }

  return findings;
}

export function resolveCapabilityAlias(
  queryOrAlias: string,
  definitions: readonly CapabilityDefinition[],
  aliases: readonly CapabilityAliasRecord[],
):
  | { readonly status: 'resolved'; readonly capabilityId: string; readonly viaAlias: boolean }
  | {
      readonly status: 'ambiguous';
      readonly candidateIds: readonly string[];
      readonly reason: string;
    }
  | { readonly status: 'not-found'; readonly reason: string } {
  const normalized = queryOrAlias.trim().toLowerCase();
  const direct = definitions.find(
    (d) =>
      d.id.toLowerCase() === normalized || (d.canonicalName ?? d.name).toLowerCase() === normalized,
  );
  if (direct) {
    return { status: 'resolved', capabilityId: direct.id, viaAlias: false };
  }

  const aliasMatch = aliases.find((a) => a.aliasName.toLowerCase() === normalized);
  if (!aliasMatch) {
    return {
      status: 'not-found',
      reason: `No canonical capability or registered alias matches "${queryOrAlias}".`,
    };
  }

  if (aliasMatch.status === 'ambiguous-blocked' || aliasMatch.targetCapabilityIds.length !== 1) {
    return {
      status: 'ambiguous',
      candidateIds: aliasMatch.targetCapabilityIds,
      reason: `Compatibility alias "${aliasMatch.aliasName}" is ambiguous across [${aliasMatch.targetCapabilityIds.join(', ')}] and cannot auto-resolve.`,
    };
  }

  return {
    status: 'resolved',
    capabilityId: aliasMatch.targetCapabilityIds[0],
    viaAlias: true,
  };
}

// ============================================================================
// 2. Package Engineering, Conditional Required Resources & Linter (Sections 10, 20)
// ============================================================================

export function validateRequiredResources(params: {
  revision: CapabilityRevision;
  resources: readonly PackageResourceNode[];
  entryPoints: readonly RegisteredEntryPoint[];
}): {
  readonly outcome: EvidenceCheckOutcome;
  readonly missingRequiredPaths: readonly string[];
  readonly unsupportedBinaries: readonly string[];
  readonly reasons: readonly string[];
} {
  const execKind = resolveV22ExecutionKind(params.revision);
  const revResources = params.resources.filter(
    (r) =>
      r.capabilityRevisionRef.entityId === params.revision.capabilityId &&
      r.capabilityRevisionRef.revisionId === params.revision.id,
  );
  const missingRequiredPaths: string[] = [];
  const unsupportedBinaries: string[] = [];
  const reasons: string[] = [];

  for (const res of revResources) {
    if (res.requiredByContract && !res.present) {
      missingRequiredPaths.push(res.path);
    }
    if (res.category === 'unsupported-binary') {
      unsupportedBinaries.push(res.path);
    }
  }

  // Conditional contract rule (Section 10): Instruction-only skills legitimately need 0 scripts!
  if (execKind === 'instruction-only') {
    const hasSkillMd =
      revResources.some((r) => r.category === 'skill-md' && r.present) ||
      Boolean(params.revision.instructionRef);
    if (!hasSkillMd) {
      missingRequiredPaths.push('SKILL.md');
      reasons.push('Instruction-only skill requires SKILL.md or a bound instruction revision.');
    } else {
      reasons.push(
        'Instruction-only capability: SKILL.md present; executable scripts, schemas, and assets are optional.',
      );
    }
  } else if (execKind === 'deterministic' || execKind === 'external-adapter') {
    const revEntryPoints = params.entryPoints.filter(
      (ep) =>
        ep.capabilityRevisionRef.entityId === params.revision.capabilityId &&
        ep.capabilityRevisionRef.revisionId === params.revision.id &&
        ep.registered,
    );
    if (revEntryPoints.length === 0 && !params.revision.entryPointRef) {
      reasons.push(
        `${execKind} capability "${params.revision.capabilityId}" is missing a mandatory registered entry point.`,
      );
      return {
        outcome: 'fail',
        missingRequiredPaths,
        unsupportedBinaries,
        reasons,
      };
    }
  } else if (execKind === 'hybrid' || execKind === 'llm-assisted') {
    if (execKind === 'hybrid' && !params.revision.modelRequirementRef) {
      reasons.push(
        `Hybrid capability "${params.revision.capabilityId}" is missing mandatory modelRequirementRef configuration.`,
      );
      return {
        outcome: 'fail',
        missingRequiredPaths,
        unsupportedBinaries,
        reasons,
      };
    }
  }

  if (missingRequiredPaths.length > 0) {
    reasons.push(`Missing contract-required resources: ${missingRequiredPaths.join(', ')}.`);
    return {
      outcome: 'fail',
      missingRequiredPaths,
      unsupportedBinaries,
      reasons,
    };
  }

  if (unsupportedBinaries.length > 0) {
    reasons.push(
      `Package contains unverified binary artifact(s) (${unsupportedBinaries.join(', ')}); execution blocked and supply-chain warning raised.`,
    );
    return {
      outcome: 'warn',
      missingRequiredPaths,
      unsupportedBinaries,
      reasons,
    };
  }

  return {
    outcome: 'pass',
    missingRequiredPaths: [],
    unsupportedBinaries: [],
    reasons:
      reasons.length > 0
        ? reasons
        : [
            'All contract-applicable package resources and entry points are structurally satisfied.',
          ],
  };
}

export function validateEntryPointRegistration(params: {
  revision: CapabilityRevision;
  entryPoints: readonly RegisteredEntryPoint[];
  resources: readonly PackageResourceNode[];
}): {
  readonly valid: boolean;
  readonly outcome: EvidenceCheckOutcome;
  readonly reasons: readonly string[];
} {
  const execKind = resolveV22ExecutionKind(params.revision);
  const revEntryPoints = params.entryPoints.filter(
    (ep) =>
      ep.capabilityRevisionRef.entityId === params.revision.capabilityId &&
      ep.capabilityRevisionRef.revisionId === params.revision.id,
  );

  if (execKind === 'instruction-only' || execKind === 'llm-assisted') {
    if (revEntryPoints.length === 0 && !params.revision.entryPointRef) {
      return {
        valid: true,
        outcome: 'not-applicable',
        reasons: [
          `Registered executable entry point is not applicable for ${execKind} capability "${params.revision.capabilityId}" (operates via governed instruction & schema contract).`,
        ],
      };
    }
  }

  if (revEntryPoints.length === 0 && !params.revision.entryPointRef) {
    return {
      valid: false,
      outcome: 'fail',
      reasons: [
        `Capability "${params.revision.capabilityId}" (${execKind}) declares zero registered entry points. Presence of script files never auto-registers an executable operation.`,
      ],
    };
  }

  const reasons: string[] = [];
  for (const ep of revEntryPoints) {
    if (!ep.registered) {
      reasons.push(`Entry point "${ep.operationKey}" (${ep.entryPointUri}) is not registered.`);
    }
    if (ep.backingResourcePath) {
      const found = params.resources.find(
        (r) =>
          r.capabilityRevisionRef.revisionId === params.revision.id &&
          r.path === ep.backingResourcePath &&
          r.present,
      );
      if (!found) {
        reasons.push(
          `Entry point "${ep.operationKey}" references missing package resource "${ep.backingResourcePath}".`,
        );
      }
    }
  }

  if (reasons.length > 0) {
    return { valid: false, outcome: 'fail', reasons };
  }

  return {
    valid: true,
    outcome: 'pass',
    reasons: [
      'Entry point registration structurally verified (runtime execution remains simulated in frontend).',
    ],
  };
}

const VALID_FAILURE_CODES = new Set<FailureCode>([
  'blocked_by_missing_ingest',
  'insufficient_source_context',
  'human_review',
  'insufficient_evidence',
  'reject',
  'dependency_unavailable',
  'invalid_input',
  'runtime_incompatible',
  'permission_denied',
  'timeout',
  'unknown_outcome',
  'partial_result',
]);

export function lintSkillInstructions(params: {
  revision: CapabilityRevision;
  instructionDoc: CapabilityInstructionDoc | undefined;
  mission: CapabilityMissionSpec | undefined;
  resources: readonly PackageResourceNode[];
  schemas: readonly CapabilityContractSchema[];
  entryPoints: readonly RegisteredEntryPoint[];
  failureContract: CapabilityFailureContract | undefined;
}): readonly InstructionLintFinding[] {
  const findings: InstructionLintFinding[] = [];
  const execKind = resolveV22ExecutionKind(params.revision);

  if (!params.instructionDoc || !params.instructionDoc.markdownBody.trim()) {
    if (params.revision.kind === 'skill') {
      findings.push({
        code: 'LINT-INST-EMPTY',
        kind: 'confirmed-structural',
        severity: 'blocking',
        message: 'Required SKILL.md instruction body is missing or empty.',
        remediation: 'Provide governed operational instructions in SKILL.md.',
      });
    }
    return findings;
  }

  const revResources = params.resources.filter(
    (r) => r.capabilityRevisionRef.revisionId === params.revision.id && r.present,
  );
  for (const refPath of params.instructionDoc.referencedResourcePaths) {
    if (!revResources.some((r) => r.path === refPath)) {
      findings.push({
        code: 'LINT-UNRESOLVED-RESOURCE',
        kind: 'confirmed-structural',
        severity: 'blocking',
        message: `Instruction references missing package resource "${refPath}".`,
        remediation: 'Add the missing resource to the package or remove the dead reference.',
      });
    }
  }

  for (const schemaId of params.instructionDoc.referencedSchemaIds) {
    if (!params.schemas.some((s) => s.id === schemaId)) {
      findings.push({
        code: 'LINT-UNRESOLVED-SCHEMA',
        kind: 'confirmed-structural',
        severity: 'blocking',
        message: `Instruction references unknown contract schema "${schemaId}".`,
        remediation: 'Bind a canonical input/output CapabilityContractSchema.',
      });
    }
  }

  const registeredEpIds = new Set(
    params.entryPoints
      .filter((ep) => ep.capabilityRevisionRef.revisionId === params.revision.id && ep.registered)
      .map((ep) => ep.id),
  );
  for (const epId of params.instructionDoc.referencedEntryPointIds) {
    if (!registeredEpIds.has(epId)) {
      findings.push({
        code: 'LINT-UNREGISTERED-ENTRYPOINT',
        kind: 'confirmed-structural',
        severity: 'blocking',
        message: `Instruction invokes unregistered entry point "${epId}".`,
        remediation: 'Register the entry point explicitly or keep the skill instruction-only.',
      });
    }
  }

  const declaredCodes = new Set(params.failureContract?.rules.map((r) => r.code) ?? []);
  for (const code of params.instructionDoc.referencedFailureCodes) {
    if (!VALID_FAILURE_CODES.has(code) || (declaredCodes.size > 0 && !declaredCodes.has(code))) {
      findings.push({
        code: 'LINT-INVALID-FAILURE-CODE',
        kind: 'confirmed-structural',
        severity: 'blocking',
        message: `Instruction references undeclared failure code "${code}".`,
        remediation: 'Align instruction failure outcomes with the bound FailureContract.',
      });
    }
  }

  if (execKind === 'hybrid' && !params.revision.modelRequirementRef) {
    findings.push({
      code: 'LINT-INCOMPATIBLE-REQUIREMENT',
      kind: 'confirmed-structural',
      severity: 'blocking',
      message: 'Hybrid executionKind declared without a required modelRequirementRef.',
      remediation: 'Bind a compatible CapabilityModelRequirement or switch to deterministic.',
    });
  }

  // Suspected semantic heuristic (explicitly labeled suspected-semantic per Section 20)
  const lowerBody = params.instructionDoc.markdownBody.toLowerCase();
  if (
    (lowerBody.includes('publish directly') ||
      lowerBody.includes('register canonical asset directly')) &&
    params.mission?.nonGoals.some(
      (ng) => ng.toLowerCase().includes('publish') || ng.toLowerCase().includes('register'),
    )
  ) {
    findings.push({
      code: 'LINT-SUSPECTED-SEMANTIC-SCOPE',
      kind: 'suspected-semantic',
      severity: 'warning',
      message:
        'Suspected semantic tension: instruction text mentions direct publishing or canonical asset registration, which conflicts with declared non-goals (heuristic check only — not proof of prompt safety).',
      remediation: 'Review instruction phrasing manually against Governance policy and non-goals.',
    });
  }

  return findings;
}

// ============================================================================
// 3. Contracts, Failure Contract Validation & Sandbox (Sections 11, 12)
// ============================================================================

const MEDIA_SPECIFIC_CODES = new Set<FailureCode>(['blocked_by_missing_ingest']);

export function validateFailureContract(failureContract: CapabilityFailureContract): {
  readonly valid: boolean;
  readonly reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (failureContract.rules.length === 0) {
    reasons.push(
      `Failure contract "${failureContract.id}" must declare at least one failure rule.`,
    );
  }

  for (const rule of failureContract.rules) {
    if (!VALID_FAILURE_CODES.has(rule.code)) {
      reasons.push(`Unknown machine-readable failure code "${rule.code}".`);
    }
    if (
      MEDIA_SPECIFIC_CODES.has(rule.code) &&
      failureContract.domainScope !== 'media-review' &&
      failureContract.domainScope !== 'handoff-routing'
    ) {
      reasons.push(
        `Media-specific failure code "${rule.code}" cannot be imposed on non-media domainScope "${failureContract.domainScope}".`,
      );
    }
    if (rule.code === 'unknown_outcome' && rule.retryEligibility === 'idempotent-only') {
      reasons.push(
        'Failure code "unknown_outcome" must require reconciliation before retry rather than blind retry.',
      );
    }
  }

  return {
    valid: reasons.length === 0,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `Failure contract "${failureContract.id}@${failureContract.version}" is valid for scope "${failureContract.domainScope}".`,
          ],
  };
}

function validatePayloadAgainstSchema(
  rawJson: string,
  schema: CapabilityContractSchema | undefined,
  failureContract: CapabilityFailureContract | undefined,
): ContractValidationOutcome {
  if (!schema) {
    return {
      status: 'not-evaluated',
      fieldErrors: [],
      matchedFailureRule: null,
      unsupportedConstructs: [],
      summary:
        'No formal CapabilityContractSchema bound to this revision (78 Skills Map records lack schemas).',
      simulatedValidationOnly: true,
    };
  }

  if (schema.unsupportedConstructs.length > 0) {
    return {
      status: 'unsupported',
      fieldErrors: schema.unsupportedConstructs.map((construct) => ({
        field: '$schema',
        code: 'unsupported-construct',
        message: `Schema construct "${construct}" is not supported by the local browser validator (never treated as a false pass).`,
      })),
      matchedFailureRule: null,
      unsupportedConstructs: schema.unsupportedConstructs,
      summary: `Validation returned "unsupported": construct(s) [${schema.unsupportedConstructs.join(', ')}] require full JSON Schema / runtime evaluation.`,
      simulatedValidationOnly: true,
    };
  }

  const byteLen = new TextEncoder().encode(rawJson).length;
  if (byteLen > schema.maxPayloadBytes) {
    return {
      status: 'invalid',
      fieldErrors: [
        {
          field: '$root',
          code: 'payload-too-large',
          message: `Fixture size (${byteLen} bytes) exceeds contract maxPayloadBytes (${schema.maxPayloadBytes}).`,
        },
      ],
      matchedFailureRule: failureContract?.rules.find((r) => r.code === 'invalid_input') ?? null,
      unsupportedConstructs: [],
      summary: 'Payload exceeds contract size constraint.',
      simulatedValidationOnly: true,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      status: 'invalid',
      fieldErrors: [
        {
          field: '$root',
          code: 'syntax-error',
          message: `JSON syntax error: ${err instanceof Error ? err.message : 'invalid JSON'}.`,
        },
      ],
      matchedFailureRule: failureContract?.rules.find((r) => r.code === 'invalid_input') ?? null,
      unsupportedConstructs: [],
      summary: 'Fixture contains invalid JSON syntax.',
      simulatedValidationOnly: true,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      status: 'invalid',
      fieldErrors: [
        {
          field: '$root',
          code: 'type-mismatch',
          message: 'Contract root payload must be a JSON object.',
        },
      ],
      matchedFailureRule: failureContract?.rules.find((r) => r.code === 'invalid_input') ?? null,
      unsupportedConstructs: [],
      summary: 'Root payload must be a JSON object.',
      simulatedValidationOnly: true,
    };
  }

  const obj = parsed as Record<string, unknown>;
  const fieldErrors: ContractFieldError[] = [];
  let triggeredFailureCode: FailureCode | null = null;

  for (const field of schema.fields) {
    const val = obj[field.name];
    if (val === undefined || val === null || val === '') {
      if (field.required) {
        fieldErrors.push({
          field: field.name,
          code: 'missing-required',
          message: `Required ${field.dataType} field "${field.name}" is missing.`,
        });
        if (field.name === 'normalizedMediaResultRef') {
          triggeredFailureCode = 'blocked_by_missing_ingest';
        } else if (
          field.name === 'approvedProductionBriefRef' ||
          field.name === 'sourcePackageRevisionRef'
        ) {
          triggeredFailureCode = triggeredFailureCode ?? 'insufficient_source_context';
        } else if (field.name === 'evidenceRefs') {
          triggeredFailureCode = triggeredFailureCode ?? 'insufficient_evidence';
        } else {
          triggeredFailureCode = triggeredFailureCode ?? 'invalid_input';
        }
      }
      continue;
    }

    if (field.dataType === 'string' || field.dataType === 'enum') {
      if (typeof val !== 'string') {
        fieldErrors.push({
          field: field.name,
          code: 'type-mismatch',
          message: `Field "${field.name}" expected string, received ${typeof val}.`,
        });
      } else {
        if (field.minLength && val.trim().length < field.minLength) {
          fieldErrors.push({
            field: field.name,
            code: 'type-mismatch',
            message: `Field "${field.name}" must be at least ${field.minLength} characters.`,
          });
        }
        if (field.dataType === 'enum' && field.enumValues && !field.enumValues.includes(val)) {
          fieldErrors.push({
            field: field.name,
            code: 'enum-mismatch',
            message: `Field "${field.name}" value "${val}" is not in [${field.enumValues.join(', ')}].`,
          });
        }
      }
    } else if (field.dataType === 'number' && typeof val !== 'number') {
      fieldErrors.push({
        field: field.name,
        code: 'type-mismatch',
        message: `Field "${field.name}" expected number, received ${typeof val}.`,
      });
    } else if (field.dataType === 'boolean' && typeof val !== 'boolean') {
      fieldErrors.push({
        field: field.name,
        code: 'type-mismatch',
        message: `Field "${field.name}" expected boolean, received ${typeof val}.`,
      });
    } else if (field.dataType === 'array' && !Array.isArray(val)) {
      fieldErrors.push({
        field: field.name,
        code: 'type-mismatch',
        message: `Field "${field.name}" expected array.`,
      });
    } else if (field.dataType === 'object' && (typeof val !== 'object' || Array.isArray(val))) {
      fieldErrors.push({
        field: field.name,
        code: 'type-mismatch',
        message: `Field "${field.name}" expected object.`,
      });
    } else if (field.dataType === 'revision-ref' || field.dataType === 'artifact-ref') {
      const refObj = val as Record<string, unknown>;
      if (
        typeof val !== 'object' ||
        Array.isArray(val) ||
        typeof refObj.entityId !== 'string' ||
        !refObj.entityId.trim() ||
        typeof refObj.revisionId !== 'string' ||
        !refObj.revisionId.trim()
      ) {
        fieldErrors.push({
          field: field.name,
          code: 'invalid-ref',
          message: `Field "${field.name}" must be a revision-pinned reference { entityId, revisionId }.`,
        });
        triggeredFailureCode =
          field.name === 'normalizedMediaResultRef' ? 'blocked_by_missing_ingest' : 'human_review';
      }
    }
  }

  if (fieldErrors.length > 0) {
    const codeToFind = triggeredFailureCode ?? 'invalid_input';
    const matchedFailureRule =
      failureContract?.rules.find((r) => r.code === codeToFind) ??
      failureContract?.rules[0] ??
      null;
    return {
      status: 'invalid',
      fieldErrors,
      matchedFailureRule,
      unsupportedConstructs: [],
      summary: `Contract validation failed (${fieldErrors.length} field error(s))${matchedFailureRule ? ` -> failure code "${matchedFailureRule.code}"` : ''}.`,
      simulatedValidationOnly: true,
    };
  }

  return {
    status: 'valid',
    fieldErrors: [],
    matchedFailureRule: null,
    unsupportedConstructs: [],
    summary: `Local schema & reference validation passed against ${schema.id}@${schema.version} (structural contract check only — not skill execution or factual proof).`,
    simulatedValidationOnly: true,
  };
}

export function validateInputFixture(
  rawJson: string,
  inputSchema: CapabilityContractSchema | undefined,
  failureContract: CapabilityFailureContract | undefined,
): ContractValidationOutcome {
  return validatePayloadAgainstSchema(rawJson, inputSchema, failureContract);
}

export function validateOutputFixture(
  rawJson: string,
  outputSchema: CapabilityContractSchema | undefined,
  failureContract: CapabilityFailureContract | undefined,
): ContractValidationOutcome {
  return validatePayloadAgainstSchema(rawJson, outputSchema, failureContract);
}

export function assessSchemaCompatibility(
  baselineSchema: CapabilityContractSchema | undefined,
  candidateSchema: CapabilityContractSchema | undefined,
): {
  readonly direction: 'input' | 'output' | 'unknown';
  readonly compatibility: 'compatible' | 'potentially-breaking' | 'breaking' | 'unknown';
  readonly reasons: readonly string[];
} {
  if (!baselineSchema || !candidateSchema) {
    return {
      direction: baselineSchema?.direction ?? candidateSchema?.direction ?? 'unknown',
      compatibility: 'unknown',
      reasons: [
        'Complete schema compatibility cannot be established because one or both revisions lack formal CapabilityContractSchema definitions.',
      ],
    };
  }

  if (
    baselineSchema.unsupportedConstructs.length > 0 ||
    candidateSchema.unsupportedConstructs.length > 0
  ) {
    return {
      direction: baselineSchema.direction,
      compatibility: 'unknown',
      reasons: ['Unsupported schema constructs prevent deterministic compatibility proof.'],
    };
  }

  const direction = baselineSchema.direction;
  const baseByName = new Map(baselineSchema.fields.map((f) => [f.name, f]));
  const candByName = new Map(candidateSchema.fields.map((f) => [f.name, f]));
  const reasons: string[] = [];
  let status: 'compatible' | 'potentially-breaking' | 'breaking' = 'compatible';

  if (direction === 'input') {
    // Contravariant inputs: adding a NEW required input or tightening type breaks existing callers!
    for (const [name, candField] of candByName) {
      const baseField = baseByName.get(name);
      if (!baseField && candField.required) {
        status = 'breaking';
        reasons.push(`Added new required input field "${name}" breaks existing pinned callers.`);
      } else if (baseField) {
        if (!baseField.required && candField.required) {
          status = 'breaking';
          reasons.push(
            `Optional input field "${name}" became required (breaking for existing callers).`,
          );
        }
        if (baseField.dataType !== candField.dataType) {
          status = 'breaking';
          reasons.push(
            `Input field "${name}" changed type (${baseField.dataType} -> ${candField.dataType}).`,
          );
        }
      }
    }
    for (const [name] of baseByName) {
      if (!candByName.has(name) && status === 'compatible') {
        status = 'potentially-breaking';
        reasons.push(
          `Removed accepted input field "${name}" (callers passing it may experience ignored parameters).`,
        );
      }
    }
  } else {
    // Covariant outputs: removing a required output or changing its type breaks downstream consumers!
    for (const [name, baseField] of baseByName) {
      const candField = candByName.get(name);
      if (!candField) {
        if (baseField.required) {
          status = 'breaking';
          reasons.push(`Removed required output field "${name}" breaks downstream consumers.`);
        } else if (status === 'compatible') {
          status = 'potentially-breaking';
          reasons.push(`Removed optional output field "${name}".`);
        }
      } else {
        if (baseField.required && !candField.required) {
          status = 'breaking';
          reasons.push(`Required output field "${name}" downgraded to optional.`);
        }
        if (baseField.dataType !== candField.dataType) {
          status = 'breaking';
          reasons.push(
            `Output field "${name}" changed type (${baseField.dataType} -> ${candField.dataType}).`,
          );
        }
      }
    }
  }

  if (reasons.length === 0) {
    reasons.push(
      `No breaking ${direction} field regressions detected between ${baselineSchema.id}@${baselineSchema.version} and ${candidateSchema.id}@${candidateSchema.version}.`,
    );
  }

  return { direction, compatibility: status, reasons };
}

// ============================================================================
// 4. Dependencies, Mandatory Cycle Detection & Blast Radius (Section 17)
// ============================================================================

export interface ResolvedDependencyItem {
  readonly dependency: CapabilityDependency;
  readonly status:
    | 'resolved'
    | 'missing-target'
    | 'disabled-or-quarantined'
    | 'optional-degraded'
    | 'unpinned-revision'
    | 'conflict-detected';
  readonly blocking: boolean;
  readonly explanation: string;
}

export function resolvePinnedDependencies(params: {
  revision: CapabilityRevision;
  dependencies: readonly CapabilityDependency[];
  allDefinitions: readonly CapabilityDefinition[];
  allRevisions: readonly CapabilityRevision[];
  runtimes: readonly RuntimeRequirementSpec[];
  schemas: readonly CapabilityContractSchema[];
  quarantines: readonly AgentQuarantineRecord[];
}): {
  readonly items: readonly ResolvedDependencyItem[];
  readonly allMandatorySatisfied: boolean;
  readonly degradedOptionalCount: number;
  readonly blockingReasons: readonly string[];
} {
  const revDeps = params.dependencies.filter((d) => d.sourceRevisionRef === params.revision.id);
  const items: ResolvedDependencyItem[] = [];
  const blockingReasons: string[] = [];
  let degradedOptionalCount = 0;

  for (const dep of revDeps) {
    if (dep.relationship === 'conflicts-with') {
      items.push({
        dependency: dep,
        status: 'conflict-detected',
        blocking: false,
        explanation: `Declared conflict boundary against ${dep.targetKind} "${dep.targetRef}".`,
      });
      continue;
    }

    if (dep.targetKind === 'skill' || dep.targetKind === 'tool') {
      if (!dep.targetRevisionRef && dep.mandatory) {
        const msg = `Mandatory dependency on ${dep.targetKind} "${dep.targetRef}" is missing an exact pinned targetRevisionRef.`;
        blockingReasons.push(msg);
        items.push({
          dependency: dep,
          status: 'unpinned-revision',
          blocking: true,
          explanation: msg,
        });
        continue;
      }

      const targetDef = params.allDefinitions.find((d) => d.id === dep.targetRef);
      const targetRev = params.allRevisions.find(
        (r) =>
          r.capabilityId === dep.targetRef &&
          (!dep.targetRevisionRef || r.id === dep.targetRevisionRef),
      );

      if (!targetDef || !targetRev) {
        if (dep.mandatory) {
          const msg = `Missing required ${dep.targetKind} dependency "${dep.targetRef}@${dep.targetRevisionRef ?? 'unpinned'}".`;
          blockingReasons.push(msg);
          items.push({
            dependency: dep,
            status: 'missing-target',
            blocking: true,
            explanation: msg,
          });
        } else {
          degradedOptionalCount += 1;
          items.push({
            dependency: dep,
            status: 'optional-degraded',
            blocking: false,
            explanation: `Optional ${dep.targetKind} "${dep.targetRef}" is absent; capability degrades gracefully without blocking.`,
          });
        }
        continue;
      }

      const avail = resolveCapabilityAvailability(targetDef, targetRev, params.quarantines);
      if (avail === 'disabled' || avail === 'quarantined' || avail === 'retired') {
        if (dep.mandatory) {
          const msg = `Required ${dep.targetKind} "${dep.targetRef}@${targetRev.version}" is ${avail}.`;
          blockingReasons.push(msg);
          items.push({
            dependency: dep,
            status: 'disabled-or-quarantined',
            blocking: true,
            explanation: msg,
          });
        } else {
          degradedOptionalCount += 1;
          items.push({
            dependency: dep,
            status: 'optional-degraded',
            blocking: false,
            explanation: `Optional ${dep.targetKind} "${dep.targetRef}@${targetRev.version}" is ${avail}; optional enhancement skipped.`,
          });
        }
        continue;
      }

      items.push({
        dependency: dep,
        status: 'resolved',
        blocking: false,
        explanation: `Resolved pinned ${dep.targetKind} ${dep.targetRef}@${targetRev.version} (${avail}).`,
      });
    } else if (dep.targetKind === 'runtime') {
      const rt = params.runtimes.find((r) => r.id === dep.targetRef);
      if (!rt || !rt.availableInFrontend) {
        if (dep.mandatory) {
          const msg = `Required runtime "${dep.targetRef}" is unavailable in frontend-only mode (${rt?.notes ?? 'unregistered'}).`;
          blockingReasons.push(msg);
          items.push({
            dependency: dep,
            status: 'disabled-or-quarantined',
            blocking: true,
            explanation: msg,
          });
        } else {
          degradedOptionalCount += 1;
          items.push({
            dependency: dep,
            status: 'optional-degraded',
            blocking: false,
            explanation: `Optional runtime "${dep.targetRef}" unavailable; fallback local inspection remains available.`,
          });
        }
      } else {
        items.push({
          dependency: dep,
          status: 'resolved',
          blocking: false,
          explanation: `Runtime "${rt.label}" is fixture-compatible.`,
        });
      }
    } else if (dep.targetKind === 'schema') {
      const sch = params.schemas.find((s) => s.id === dep.targetRef);
      if (!sch && dep.mandatory) {
        const msg = `Required schema contract "${dep.targetRef}" is missing.`;
        blockingReasons.push(msg);
        items.push({
          dependency: dep,
          status: 'missing-target',
          blocking: true,
          explanation: msg,
        });
      } else {
        items.push({
          dependency: dep,
          status: sch ? 'resolved' : 'optional-degraded',
          blocking: false,
          explanation: sch
            ? `Resolved schema ${sch.id}@${sch.version}.`
            : `Optional schema "${dep.targetRef}" not registered.`,
        });
      }
    } else {
      items.push({
        dependency: dep,
        status: 'resolved',
        blocking: false,
        explanation: `Artifact/resource contract reference "${dep.targetRef}" recorded.`,
      });
    }
  }

  return {
    items,
    allMandatorySatisfied: blockingReasons.length === 0,
    degradedOptionalCount,
    blockingReasons,
  };
}

/**
 * Detects cycles ONLY across mandatory `requires` capability edges (Section 17).
 * Harmless reciprocal peer relationships (`consumes`, `produces`, `optional`, `supersedes`) are never misclassified as cycles!
 */
export function detectMandatoryDependencyCycles(
  dependencies: readonly CapabilityDependency[],
  revisions: readonly CapabilityRevision[],
): {
  readonly hasMandatoryCycle: boolean;
  readonly cycles: readonly (readonly string[])[];
  readonly harmlessReciprocalNote: string;
} {
  const revById = new Map(revisions.map((r) => [r.id, r]));
  const adj = new Map<string, string[]>();

  for (const dep of dependencies) {
    if (
      !dep.mandatory ||
      dep.relationship !== 'requires' ||
      (dep.targetKind !== 'skill' && dep.targetKind !== 'tool')
    ) {
      continue;
    }
    const sourceCapId = revById.get(dep.sourceRevisionRef)?.capabilityId ?? dep.sourceRevisionRef;
    const targetCapId = dep.targetRef;
    adj.set(sourceCapId, [...(adj.get(sourceCapId) ?? []), targetCapId]);
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const recordedCycleKeys = new Set<string>();

  function dfs(node: string): void {
    visited.add(node);
    inStack.add(node);
    stack.push(node);

    for (const next of adj.get(node) ?? []) {
      if (!visited.has(next)) {
        dfs(next);
      } else if (inStack.has(next)) {
        const idx = stack.indexOf(next);
        const cyclePath = [...stack.slice(idx), next];
        const key = [...stack.slice(idx)].sort().join('::');
        if (!recordedCycleKeys.has(key)) {
          recordedCycleKeys.add(key);
          cycles.push(cyclePath);
        }
      }
    }

    stack.pop();
    inStack.delete(node);
  }

  for (const node of adj.keys()) {
    if (!visited.has(node)) {
      dfs(node);
    }
  }

  return {
    hasMandatoryCycle: cycles.length > 0,
    cycles,
    harmlessReciprocalNote:
      'Only mandatory "requires" skill/tool edges participate in cycle detection; reciprocal artifact/peer references are excluded.',
  };
}

export interface ExtendedCapabilityBlastRadius {
  readonly capabilityId: string;
  readonly revisionId: string;
  readonly authorizedConsumers: readonly CapabilityConsumerBinding[];
  readonly redactedForeignWorkspaceConsumerCount: number;
  readonly downstreamCapabilityIds: readonly string[];
  readonly affectedPackIds: readonly string[];
  readonly affectedCertificationIds: readonly string[];
  readonly preservesPinnedConsumers: true;
}

export function deriveDependencyImpact(params: {
  capabilityId: string;
  revisionId: string;
  consumerBindings: readonly CapabilityConsumerBinding[];
  dependencies: readonly CapabilityDependency[];
  revisions: readonly CapabilityRevision[];
  packs: readonly CapabilityPack[];
  certifications: readonly CapabilityCertification[];
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
}): ExtendedCapabilityBlastRadius {
  const matchingBindings = params.consumerBindings.filter(
    (cb) =>
      cb.pinnedCapabilityRef.entityId === params.capabilityId &&
      cb.pinnedCapabilityRef.revisionId === params.revisionId,
  );

  const authorizedConsumers: CapabilityConsumerBinding[] = [];
  let redactedForeignWorkspaceConsumerCount = 0;

  for (const cb of matchingBindings) {
    if (params.scopeMode === 'global-configuration' || cb.workspaceId !== params.workspaceId) {
      redactedForeignWorkspaceConsumerCount += 1;
    } else {
      authorizedConsumers.push(cb);
    }
  }

  const revById = new Map(params.revisions.map((r) => [r.id, r]));
  const downstreamCapabilityIds = Array.from(
    new Set(
      params.dependencies
        .filter(
          (d) =>
            d.targetRef === params.capabilityId &&
            (!d.targetRevisionRef || d.targetRevisionRef === params.revisionId),
        )
        .map((d) => revById.get(d.sourceRevisionRef)?.capabilityId ?? d.sourceRevisionRef),
    ),
  );

  const affectedPackIds = params.packs
    .filter((p) =>
      p.members.some(
        (m) =>
          m.capabilityRevisionRef.entityId === params.capabilityId &&
          m.capabilityRevisionRef.revisionId === params.revisionId,
      ),
    )
    .map((p) => p.id);

  const affectedCertificationIds = params.certifications
    .filter(
      (c) =>
        c.capabilityRevisionRef === params.revisionId ||
        c.pinnedDependencyRevisionIds.includes(params.revisionId),
    )
    .map((c) => c.id);

  return {
    capabilityId: params.capabilityId,
    revisionId: params.revisionId,
    authorizedConsumers,
    redactedForeignWorkspaceConsumerCount,
    downstreamCapabilityIds,
    affectedPackIds,
    affectedCertificationIds,
    preservesPinnedConsumers: true,
  };
}

// ============================================================================
// 5. Trust, Provenance, Multi-Dimensional Effect Profile & Retry Safety (Sections 14, 16)
// ============================================================================

export function inspectProvenance(provenance: CapabilityProvenanceRecord | undefined): {
  readonly trustOutcome: EvidenceCheckOutcome;
  readonly integrityDistinctFromAuthenticityNote: string;
  readonly blockers: readonly string[];
  readonly warnings: readonly string[];
} {
  if (!provenance) {
    return {
      trustOutcome: 'unknown',
      integrityDistinctFromAuthenticityNote:
        'No provenance record bound; package integrity and publisher authenticity are both unknown.',
      blockers: ['Missing CapabilityProvenanceRecord.'],
      warnings: [],
    };
  }

  const blockers: string[] = [];
  const warnings: string[] = [];

  if (provenance.packageIntegrity === 'integrity-failed') {
    blockers.push('Package integrity verification failed.');
  }
  if (provenance.mcpDiscoveryOnly) {
    blockers.push(
      'External MCP metadata discovery only: MCP discovery never establishes tool trust, compatibility, certification, or authorization.',
    );
  }
  if (provenance.licenseStatus === 'fail') {
    blockers.push(`License restriction blocks usage: ${provenance.licenseNotes}`);
  } else if (
    provenance.licenseStatus === 'not-evaluated' ||
    provenance.licenseStatus === 'unknown'
  ) {
    warnings.push('License review has not been evaluated beyond historical metadata.');
  }

  if (provenance.publisherAuthenticity !== 'vas-curated-spec') {
    warnings.push(
      `Publisher authenticity is "${provenance.publisherAuthenticity}" (a recorded snapshot SHA-256 proves file integrity at import time, not publisher cryptographic authenticity).`,
    );
  }

  const trustOutcome: EvidenceCheckOutcome =
    blockers.length > 0 ? 'fail' : warnings.length > 0 ? 'warn' : 'pass';

  return {
    trustOutcome,
    integrityDistinctFromAuthenticityNote:
      'Package integrity (recorded content digest) is tracked independently from publisher authenticity (origin verification). Neither is ever fabricated.',
    blockers,
    warnings,
  };
}

const DATA_EFFECT_RANK: Readonly<Record<DataEffect, number>> = {
  pure: 0,
  'read-only': 1,
  'local-staging': 2,
  'domain-proposal': 3,
  'local-mutation': 4,
  'external-mutation': 5,
  destructive: 6,
};

export function validateDeclaredEffects(effectProfile: CapabilityEffectProfile | undefined): {
  readonly validForQualification: boolean;
  readonly outcome: EvidenceCheckOutcome;
  readonly unknownDimensions: readonly string[];
  readonly maxEffectSeverity: DataEffect | 'unknown';
  readonly reasons: readonly string[];
} {
  if (!effectProfile) {
    return {
      validForQualification: false,
      outcome: 'unknown',
      unknownDimensions: ['effectProfile'],
      maxEffectSeverity: 'unknown',
      reasons: ['Missing multi-dimensional CapabilityEffectProfile blocks eligibility.'],
    };
  }

  const unknownDimensions: string[] = [];
  if (effectProfile.dataEffects.length === 0) unknownDimensions.push('dataEffects');
  if (effectProfile.networkAccess === 'unknown') unknownDimensions.push('networkAccess');
  if (effectProfile.dataTransfer === 'unknown') unknownDimensions.push('dataTransfer');
  if (effectProfile.costKind === 'unknown') unknownDimensions.push('costKind');
  if (effectProfile.reversibility === 'unknown') unknownDimensions.push('reversibility');

  let maxEffect: DataEffect = 'pure';
  for (const eff of effectProfile.dataEffects) {
    if (DATA_EFFECT_RANK[eff] > DATA_EFFECT_RANK[maxEffect]) {
      maxEffect = eff;
    }
  }

  const reasons: string[] = [];
  if (unknownDimensions.length > 0) {
    reasons.push(
      `Unknown mandatory effect dimension(s) [${unknownDimensions.join(', ')}] block qualification and resolution.`,
    );
    return {
      validForQualification: false,
      outcome: 'unknown',
      unknownDimensions,
      maxEffectSeverity: maxEffect,
      reasons,
    };
  }

  if (effectProfile.networkAccess === 'external' && effectProfile.destinationRefs.length === 0) {
    reasons.push('External network access declared without explicit authorized destinationRefs.');
    return {
      validForQualification: false,
      outcome: 'fail',
      unknownDimensions: [],
      maxEffectSeverity: maxEffect,
      reasons,
    };
  }

  reasons.push(
    `Declared effects complete: data=[${effectProfile.dataEffects.join(', ')}], network=${effectProfile.networkAccess}, transfer=${effectProfile.dataTransfer}, cost=${effectProfile.costKind}, reversibility=${effectProfile.reversibility}. (Effect declarations inform Governance and never grant permissions.)`,
  );

  return {
    validForQualification: true,
    outcome: 'pass',
    unknownDimensions: [],
    maxEffectSeverity: maxEffect,
    reasons,
  };
}

export function assessRetrySafety(params: {
  operation: ToolOperation;
  effectProfile: CapabilityEffectProfile | undefined;
  retryPolicy: ToolRetryPolicy | undefined;
  lastFailureCode: FailureCode;
}): {
  readonly autoRetryPermitted: boolean;
  readonly cancellationTruth: string;
  readonly reason: string;
} {
  const cancellationTruth =
    params.operation.cancellation === 'best-effort'
      ? 'Best-effort cancellation only — never treated as confirmed external termination until reconciled.'
      : params.operation.cancellation === 'supported'
        ? 'Deterministic cancellation supported in sandbox.'
        : 'Cancellation unsupported or unknown; active reservations must remain held until terminal confirmation.';

  if (params.lastFailureCode === 'unknown_outcome') {
    return {
      autoRetryPermitted: false,
      cancellationTruth,
      reason:
        'Automatic retry is strictly prohibited after "unknown_outcome": external state must be reconciled first to prevent duplicate side effects.',
    };
  }

  const hasConsequentialEffect =
    params.effectProfile?.dataEffects.some(
      (e) =>
        e === 'local-mutation' ||
        e === 'external-mutation' ||
        e === 'destructive' ||
        e === 'domain-proposal',
    ) ?? true;

  if (params.operation.idempotency !== 'idempotent') {
    return {
      autoRetryPermitted: false,
      cancellationTruth,
      reason: `Operation "${params.operation.operationName}" has idempotency="${params.operation.idempotency}"${hasConsequentialEffect ? ' with consequential effects' : ''}; automatic retry is blocked.`,
    };
  }

  const allowedByPolicy = Boolean(
    params.retryPolicy &&
    params.retryPolicy.maxAttempts > 1 &&
    (params.lastFailureCode !== 'timeout' || params.retryPolicy.allowAutoRetryOnTimeout),
  );

  return {
    autoRetryPermitted: allowedByPolicy,
    cancellationTruth,
    reason: allowedByPolicy
      ? `Idempotent operation "${params.operation.operationName}" eligible for bounded retry under ${params.retryPolicy?.id}.`
      : `Retry policy withholds automatic retry for failure code "${params.lastFailureCode}".`,
  };
}

// ============================================================================
// 6. Scoped Certification & 10-Checkpoint Readiness Passport (Section 15)
// ============================================================================

export function assessCertificationFreshness(params: {
  certification: CapabilityCertification;
  currentRevision: CapabilityRevision;
  activePolicyRevisionId: string;
  nowIso: string;
}): {
  readonly isExpired: boolean;
  readonly isStale: boolean;
  readonly reasons: readonly string[];
} {
  const reasons: string[] = [];
  let isExpired = false;
  let isStale = false;

  if (
    params.certification.validUntil &&
    Date.parse(params.certification.validUntil) < Date.parse(params.nowIso)
  ) {
    isExpired = true;
    reasons.push(
      `Certification ${params.certification.id} expired at ${params.certification.validUntil} (evaluated at ${params.nowIso}).`,
    );
  }

  if (params.certification.capabilityRevisionRef !== params.currentRevision.id) {
    isStale = true;
    reasons.push(
      `Certification is bound to revision "${params.certification.capabilityRevisionRef}", not current revision "${params.currentRevision.id}" (certifications are never inherited across revisions).`,
    );
  }

  if (params.certification.policyRevisionId !== params.activePolicyRevisionId) {
    isStale = true;
    reasons.push(
      `Certification policy "${params.certification.policyRevisionId}" differs from active Governance policy "${params.activePolicyRevisionId}".`,
    );
  }

  const currentDepRevIds = params.currentRevision.dependencyRefs.map((d) => d.revisionId);
  for (const depRevId of currentDepRevIds) {
    if (!params.certification.pinnedDependencyRevisionIds.includes(depRevId)) {
      isStale = true;
      reasons.push(
        `Dependency revision "${depRevId}" changed after certification snapshot ${params.certification.scope.dependencySnapshotRef}.`,
      );
    }
  }

  return { isExpired, isStale, reasons };
}

export function resolveCertificationStatus(params: {
  revision: CapabilityRevision;
  certifications: readonly CapabilityCertification[];
  activePolicyRevisionId: string;
  nowIso: string;
}): {
  readonly status: CertificationStatus;
  readonly activeCertification: CapabilityCertification | null;
  readonly reasons: readonly string[];
} {
  const exact = params.certifications.find((c) => c.capabilityRevisionRef === params.revision.id);

  if (!exact) {
    const parentCert = params.revision.parentRevisionRef
      ? params.certifications.find(
          (c) => c.capabilityRevisionRef === params.revision.parentRevisionRef,
        )
      : undefined;
    return {
      status: 'unverified',
      activeCertification: null,
      reasons: [
        parentCert
          ? `No certification bound to ${params.revision.id} (prior certification ${parentCert.id} on parent revision ${params.revision.parentRevisionRef} is never auto-inherited).`
          : `Capability revision ${params.revision.capabilityId}@${params.revision.version} has no scoped certification record.`,
      ],
    };
  }

  if (exact.statusDecision === 'revoked') {
    return {
      status: 'revoked',
      activeCertification: exact,
      reasons: [`Certification ${exact.id} has been explicitly revoked.`],
    };
  }
  if (exact.statusDecision === 'suspended') {
    return {
      status: 'suspended',
      activeCertification: exact,
      reasons: [`Certification ${exact.id} is suspended pending security or regression review.`],
    };
  }
  if (exact.statusDecision === 'blocked') {
    return {
      status: 'blocked',
      activeCertification: exact,
      reasons: [`Certification ${exact.id} is blocked by unresolved mandatory checks.`],
    };
  }
  if (exact.statusDecision === 'under-review') {
    return {
      status: 'under-review',
      activeCertification: exact,
      reasons: [`Certification ${exact.id} is currently under human qualification review.`],
    };
  }

  const freshness = assessCertificationFreshness({
    certification: exact,
    currentRevision: params.revision,
    activePolicyRevisionId: params.activePolicyRevisionId,
    nowIso: params.nowIso,
  });

  if (freshness.isExpired) {
    return {
      status: 'expired',
      activeCertification: exact,
      reasons: freshness.reasons,
    };
  }

  if (freshness.isStale) {
    return {
      status: 'blocked',
      activeCertification: exact,
      reasons: freshness.reasons,
    };
  }

  // Empty allowed-consumer or runtime lists must NEVER silently mean unrestricted access (Section 25.6)
  if (
    exact.scope.runtimeScopeRefs.length === 0 ||
    exact.scope.allowedConsumerRefs.length === 0 ||
    exact.scope.supportedInputTypes.length === 0
  ) {
    return {
      status: 'blocked',
      activeCertification: exact,
      reasons: [
        `Certification ${exact.id} has an empty runtimeScopeRefs, allowedConsumerRefs, or supportedInputTypes list (empty scope lists never grant wildcard access).`,
      ],
    };
  }

  return {
    status: 'certified',
    activeCertification: exact,
    reasons: [
      `Certified within scope: inputs=[${exact.scope.supportedInputTypes.join(', ')}], runtimes=[${exact.scope.runtimeScopeRefs.join(', ')}] (${exact.evidenceOrigin} evidence).`,
    ],
  };
}

export function matchCertificationScope(params: {
  scope: CertificationScope;
  requestedModality: string;
  requestedRuntimeEnvironments: readonly string[];
  consumerId: string;
}): {
  readonly matches: boolean;
  readonly mismatchReasons: readonly string[];
} {
  const mismatchReasons: string[] = [];

  if (params.scope.runtimeScopeRefs.length === 0) {
    mismatchReasons.push('Certification declares zero approved runtime scopes.');
  } else if (
    !params.requestedRuntimeEnvironments.some((env) => params.scope.runtimeScopeRefs.includes(env))
  ) {
    mismatchReasons.push(
      `Requested runtime [${params.requestedRuntimeEnvironments.join(', ')}] is outside certified runtime scope [${params.scope.runtimeScopeRefs.join(', ')}].`,
    );
  }

  if (params.scope.supportedInputTypes.length === 0) {
    mismatchReasons.push('Certification declares zero supported input modalities.');
  } else if (!params.scope.supportedInputTypes.includes(params.requestedModality)) {
    mismatchReasons.push(
      `Requested modality "${params.requestedModality}" is outside certified input scope [${params.scope.supportedInputTypes.join(', ')}] (e.g. image certification never qualifies video/audio review).`,
    );
  }

  if (params.scope.allowedConsumerRefs.length === 0) {
    mismatchReasons.push(
      'Certification declares zero allowed consumers (never treated as unrestricted).',
    );
  } else if (
    !params.scope.allowedConsumerRefs.includes(params.consumerId) &&
    !params.scope.allowedConsumerRefs.includes('workspace-authorized-consumers')
  ) {
    mismatchReasons.push(
      `Consumer "${params.consumerId}" is not in certification allowedConsumerRefs [${params.scope.allowedConsumerRefs.join(', ')}].`,
    );
  }

  return {
    matches: mismatchReasons.length === 0,
    mismatchReasons,
  };
}

export function evaluateApplicableEvidenceChecks(params: {
  definition: CapabilityDefinition;
  revision: CapabilityRevision;
  purpose: CapabilityReadinessPurpose;
  resources: readonly PackageResourceNode[];
  entryPoints: readonly RegisteredEntryPoint[];
  inputSchema: CapabilityContractSchema | undefined;
  outputSchema: CapabilityContractSchema | undefined;
  failureContract: CapabilityFailureContract | undefined;
  dependencies: readonly CapabilityDependency[];
  allDefinitions: readonly CapabilityDefinition[];
  allRevisions: readonly CapabilityRevision[];
  runtimes: readonly RuntimeRequirementSpec[];
  allSchemas: readonly CapabilityContractSchema[];
  effectProfile: CapabilityEffectProfile | undefined;
  provenance: CapabilityProvenanceRecord | undefined;
  certifications: readonly CapabilityCertification[];
  quarantines: readonly AgentQuarantineRecord[];
  activePolicyRevisionId: string;
  nowIso: string;
}): CapabilityReadinessAssessment {
  const revId = params.revision.id;
  const execKind = resolveV22ExecutionKind(params.revision);
  const revState = resolveCapabilityRevisionState(params.revision);
  const avail = resolveCapabilityAvailability(
    params.definition,
    params.revision,
    params.quarantines,
  );

  const resourceCheck = validateRequiredResources({
    revision: params.revision,
    resources: params.resources,
    entryPoints: params.entryPoints,
  });
  const epCheck = validateEntryPointRegistration({
    revision: params.revision,
    entryPoints: params.entryPoints,
    resources: params.resources,
  });
  const depCheck = resolvePinnedDependencies({
    revision: params.revision,
    dependencies: params.dependencies,
    allDefinitions: params.allDefinitions,
    allRevisions: params.allRevisions,
    runtimes: params.runtimes,
    schemas: params.allSchemas,
    quarantines: params.quarantines,
  });
  const cycleCheck = detectMandatoryDependencyCycles(params.dependencies, params.allRevisions);
  const involvedInCycle = cycleCheck.cycles.some((c) => c.includes(params.definition.id));
  const effectCheck = validateDeclaredEffects(params.effectProfile);
  const provCheck = inspectProvenance(params.provenance);
  const certStatus = resolveCertificationStatus({
    revision: params.revision,
    certifications: params.certifications,
    activePolicyRevisionId: params.activePolicyRevisionId,
    nowIso: params.nowIso,
  });

  const hasFormalContracts =
    Boolean(params.inputSchema) && Boolean(params.outputSchema) && Boolean(params.failureContract);
  const failureValid = params.failureContract
    ? validateFailureContract(params.failureContract).valid
    : false;
  const hasUnsupportedSchema =
    (params.inputSchema?.unsupportedConstructs.length ?? 0) > 0 ||
    (params.outputSchema?.unsupportedConstructs.length ?? 0) > 0;

  const contractOutcome: EvidenceCheckOutcome = !hasFormalContracts
    ? 'not-evaluated'
    : !failureValid
      ? 'fail'
      : hasUnsupportedSchema
        ? 'unknown'
        : 'pass';

  // Checkpoint 6: Runtime verification (instruction-only = not-applicable with explicit reason; live workers = not-evaluated in frontend)
  const runtimeOutcome: EvidenceCheckOutcome =
    execKind === 'instruction-only'
      ? 'not-applicable'
      : certStatus.activeCertification &&
          certStatus.activeCertification.validationEvidenceRefs.length > 0
        ? 'pass'
        : 'not-evaluated';
  const runtimeReason =
    execKind === 'instruction-only'
      ? 'Not applicable: instruction-only capability executes no external runtime or worker binary.'
      : runtimeOutcome === 'pass'
        ? 'Synthetic sandbox runtime compatibility receipt bound (live worker execution remains disabled in frontend).'
        : 'No runtime verification receipt recorded (file/script presence never counts as passing runtime test).';

  const evalOutcome: EvidenceCheckOutcome =
    certStatus.activeCertification &&
    certStatus.activeCertification.evaluationEvidenceRefs.length > 0
      ? 'pass'
      : 'not-evaluated';

  const compatOutcome: EvidenceCheckOutcome =
    avail === 'quarantined' || avail === 'disabled' || avail === 'retired'
      ? 'fail'
      : !depCheck.allMandatorySatisfied || involvedInCycle
        ? 'fail'
        : 'pass';

  const certCheckOutcome: EvidenceCheckOutcome =
    certStatus.status === 'certified'
      ? 'pass'
      : certStatus.status === 'expired'
        ? 'stale'
        : certStatus.status === 'unverified'
          ? 'not-evaluated'
          : 'fail';

  const releaseOutcome: EvidenceCheckOutcome =
    avail === 'quarantined'
      ? 'fail'
      : revState === 'released' && certStatus.status === 'certified'
        ? 'pass'
        : revState === 'under-review'
          ? 'warn'
          : 'not-evaluated';

  const requireEvalAndCert =
    params.purpose === 'certification-review' ||
    params.purpose === 'release' ||
    params.purpose === 'task-resolution';
  const requireRelease = params.purpose === 'release' || params.purpose === 'task-resolution';

  const checks: CapabilityReadinessCheck[] = [
    {
      id: `${revId}-chk-1`,
      checkpoint: '1-discovery',
      requirementRef: 'REQ-SKT-DISCOVERY',
      label: '1. Discovery & Canonical Identity',
      mandatory: true,
      outcome:
        params.definition.ownerRef || params.definition.origin === 'skills-map-snapshot'
          ? 'pass'
          : 'fail',
      evidenceRefs: [params.revision.sourceRef],
      assessedRevisionRef: revId,
      reviewOwner: 'Skills & Tools Registry',
      reason: `Registered as ${params.definition.kind} (${params.definition.origin}).`,
      limitations: 'Historical discovery metadata does not imply runtime verification.',
      remediation: params.definition.ownerRef ? null : 'Assign canonical ownerRef.',
    },
    {
      id: `${revId}-chk-2`,
      checkpoint: '2-structural-validation',
      requirementRef: 'REQ-SKT-STRUCTURAL',
      label: '2. Structural & Entry Point Validation',
      mandatory: true,
      outcome:
        resourceCheck.outcome === 'fail' || epCheck.outcome === 'fail'
          ? 'fail'
          : resourceCheck.outcome === 'warn'
            ? 'warn'
            : 'pass',
      evidenceRefs: params.revision.resourceRefs ?? [],
      assessedRevisionRef: revId,
      reviewOwner: 'Package Engineering',
      reason: [...resourceCheck.reasons, ...epCheck.reasons].join(' '),
      limitations: 'Static structural checks do not execute scripts.',
      remediation:
        resourceCheck.outcome === 'fail' || epCheck.outcome === 'fail'
          ? 'Register mandatory entry points and restore required package resources.'
          : null,
    },
    {
      id: `${revId}-chk-3`,
      checkpoint: '3-contract-validation',
      requirementRef: 'REQ-SKT-CONTRACTS',
      label: '3. Input / Output / Failure Contract Validation',
      mandatory: true,
      outcome: contractOutcome,
      evidenceRefs: [
        params.revision.v22InputSchemaId ?? params.revision.inputSchemaRef.entityId,
        params.revision.v22OutputSchemaId ?? params.revision.outputSchemaRef.entityId,
      ],
      assessedRevisionRef: revId,
      reviewOwner: 'Contract Designer',
      reason:
        contractOutcome === 'pass'
          ? 'Input, output, and domain-scoped failure contracts validated.'
          : contractOutcome === 'unknown'
            ? 'Schema uses unsupported constructs in browser sandbox.'
            : 'Missing or invalid formal input/output/failure contract specification.',
      limitations: 'Schema validity does not guarantee factual or creative quality.',
      remediation:
        contractOutcome === 'pass'
          ? null
          : 'Author complete CapabilityContractSchema & FailureContract.',
    },
    {
      id: `${revId}-chk-4`,
      checkpoint: '4-dependency-resolution',
      requirementRef: 'REQ-SKT-DEPENDENCIES',
      label: '4. Pinned Dependency & Cycle Resolution',
      mandatory: true,
      outcome:
        !depCheck.allMandatorySatisfied || involvedInCycle
          ? 'fail'
          : depCheck.degradedOptionalCount > 0
            ? 'warn'
            : 'pass',
      evidenceRefs: params.revision.dependencyRefs.map((d) => `${d.entityId}@${d.revisionId}`),
      assessedRevisionRef: revId,
      reviewOwner: 'Dependency Intelligence',
      reason: involvedInCycle
        ? `Mandatory dependency cycle detected involving "${params.definition.id}".`
        : !depCheck.allMandatorySatisfied
          ? depCheck.blockingReasons.join(' ')
          : depCheck.degradedOptionalCount > 0
            ? `${depCheck.degradedOptionalCount} optional dependency degraded gracefully.`
            : 'All mandatory pinned dependencies resolved with zero cycles.',
      limitations: 'Frontend checks revision pins and mock availability only.',
      remediation:
        !depCheck.allMandatorySatisfied || involvedInCycle
          ? 'Break mandatory dependency cycle or pin enabled dependency revisions.'
          : null,
    },
    {
      id: `${revId}-chk-5`,
      checkpoint: '5-security-review',
      requirementRef: 'REQ-SKT-SECURITY-TRUST',
      label: '5. Security, Provenance & Effect Envelope',
      mandatory: true,
      outcome: !effectCheck.validForQualification
        ? effectCheck.outcome
        : provCheck.trustOutcome === 'fail'
          ? 'fail'
          : params.revision.securityReviewStatus === 'passed'
            ? 'pass'
            : params.revision.securityReviewStatus === 'failed'
              ? 'fail'
              : 'not-evaluated',
      evidenceRefs: params.provenance?.securityReviewRef
        ? [params.provenance.securityReviewRef]
        : [],
      assessedRevisionRef: revId,
      reviewOwner: 'Governance & Supply Chain',
      reason: [...effectCheck.reasons, ...provCheck.blockers, ...provCheck.warnings].join(' '),
      limitations: 'Frontend simulation cannot verify host OS or container sandboxing.',
      remediation:
        !effectCheck.validForQualification || provCheck.trustOutcome === 'fail'
          ? 'Declare all unknown effect dimensions and complete security provenance review.'
          : null,
    },
    {
      id: `${revId}-chk-6`,
      checkpoint: '6-runtime-verification',
      requirementRef: 'REQ-SKT-RUNTIME',
      label: '6. Runtime Verification (Where Applicable)',
      mandatory: execKind !== 'instruction-only' && requireEvalAndCert,
      outcome: runtimeOutcome,
      evidenceRefs: certStatus.activeCertification?.validationEvidenceRefs ?? [],
      assessedRevisionRef: revId,
      reviewOwner: 'Providers & Runtimes',
      reason: runtimeReason,
      limitations: 'AIS-RUNTIME-00 excludes live Python/MCP/worker execution.',
      remediation:
        runtimeOutcome === 'not-evaluated' && execKind !== 'instruction-only'
          ? 'Attach sandbox runtime verification fixture or defer until AIS-RUNTIME-00.'
          : null,
    },
    {
      id: `${revId}-chk-7`,
      checkpoint: '7-functional-quality-eval',
      requirementRef: 'REQ-SKT-EVALUATION',
      label: '7. Functional & Quality Evaluation (Evolution Lab)',
      mandatory: requireEvalAndCert,
      outcome: evalOutcome,
      evidenceRefs: certStatus.activeCertification?.evaluationEvidenceRefs ?? [],
      assessedRevisionRef: revId,
      reviewOwner: 'Evolution Lab',
      reason:
        evalOutcome === 'pass'
          ? 'Evolution Lab fixture evaluation suite references bound.'
          : 'No behavioral evaluation evidence bound from Evolution Lab (static audit score 95.5/100 is not behavioral reliability).',
      limitations: 'Fixture-based evaluation only.',
      remediation:
        evalOutcome === 'pass' ? null : 'Run behavioral evaluation suite in Evolution Lab.',
    },
    {
      id: `${revId}-chk-8`,
      checkpoint: '8-compatibility-assessment',
      requirementRef: 'REQ-SKT-COMPATIBILITY',
      label: '8. Availability & Compatibility Assessment',
      mandatory: true,
      outcome: compatOutcome,
      evidenceRefs: certStatus.activeCertification?.compatibilityEvidenceRefs ?? [],
      assessedRevisionRef: revId,
      reviewOwner: 'Capability Compatibility',
      reason:
        compatOutcome === 'pass'
          ? `Capability availability is "${avail}" across supported environments.`
          : `Capability availability "${avail}" or unresolved dependency blocks compatibility.`,
      limitations: 'Evaluated against active session fixtures.',
      remediation:
        compatOutcome === 'pass'
          ? null
          : 'Lift quarantine/disablement or repair broken dependencies.',
    },
    {
      id: `${revId}-chk-9`,
      checkpoint: '9-certification-decision',
      requirementRef: 'REQ-SKT-CERTIFICATION',
      label: '9. Scoped Certification Decision',
      mandatory: requireEvalAndCert,
      outcome: certCheckOutcome,
      evidenceRefs: certStatus.activeCertification ? [certStatus.activeCertification.id] : [],
      assessedRevisionRef: revId,
      reviewOwner: 'Certification Authority',
      reason: certStatus.reasons.join(' '),
      limitations:
        'Certification is revision- and modality-scoped and never grants task authorization.',
      remediation:
        certCheckOutcome === 'pass'
          ? null
          : 'Complete scoped certification review for this exact revision.',
    },
    {
      id: `${revId}-chk-10`,
      checkpoint: '10-governed-release',
      requirementRef: 'REQ-SKT-RELEASE',
      label: '10. Governed Release Posture',
      mandatory: requireRelease,
      outcome: releaseOutcome,
      evidenceRefs: certStatus.activeCertification?.approvalDecisionRef
        ? [certStatus.activeCertification.approvalDecisionRef]
        : [],
      assessedRevisionRef: revId,
      reviewOwner: 'AI Governance Owner',
      reason: `Revision state is "${revState}" and operational availability is "${avail}".`,
      limitations: 'Released status preserves existing version-pinned consumers untouched.',
      remediation:
        releaseOutcome === 'pass' ? null : 'Approve governed release after certification passes.',
    },
  ];

  const blockingCheckIds = checks
    .filter(
      (c) =>
        c.mandatory &&
        (c.outcome === 'fail' ||
          c.outcome === 'unknown' ||
          c.outcome === 'not-evaluated' ||
          c.outcome === 'stale'),
    )
    .map((c) => c.id);

  const warningCheckIds = checks.filter((c) => c.outcome === 'warn').map((c) => c.id);

  const decision: CapabilityReadinessAssessment['decision'] =
    blockingCheckIds.length > 0
      ? 'blocked'
      : warningCheckIds.length > 0
        ? 'review-required'
        : 'eligible';

  return {
    id: `cap-ready-${revId}-${params.purpose}`,
    capabilityRevisionRef: revId,
    purpose: params.purpose,
    checks,
    decision,
    blockingCheckIds,
    warningCheckIds,
    assessmentContextRef: `ctx-${params.purpose}-${params.activePolicyRevisionId}`,
    simulated: true,
    assessedAt: params.nowIso,
  };
}

// ============================================================================
// 7. Intelligent Capability Resolver (12-Step Pipeline + Hard Gates) (Section 21)
// ============================================================================

export function discoverCapabilityCandidates(params: {
  request: CapabilityResolutionTaskRequest;
  definitions: readonly CapabilityDefinition[];
  revisions: readonly CapabilityRevision[];
}): readonly {
  readonly definition: CapabilityDefinition;
  readonly revision: CapabilityRevision;
}[] {
  const results: Array<{ definition: CapabilityDefinition; revision: CapabilityRevision }> = [];

  for (const def of params.definitions) {
    if (params.request.pinnedCapabilityId && def.id !== params.request.pinnedCapabilityId) {
      continue;
    }

    const rev =
      params.revisions.find(
        (r) => r.id === (def.defaultReleasedRevisionRef ?? def.activeRevisionId),
      ) ?? params.revisions.find((r) => r.capabilityId === def.id);
    if (!rev) continue;

    // Match candidate pool to requested roles/operations or pinned capability
    const text =
      `${def.id} ${def.displayName ?? def.name} ${rev.description} ${(def.categoryRefs ?? []).join(' ')}`.toLowerCase();
    const roleMatch =
      Boolean(params.request.pinnedCapabilityId) ||
      params.request.requiredRoles.some((role) => text.includes(role.toLowerCase())) ||
      params.request.requiredOperations.some((op) => rev.requiredPermissions.includes(op));

    if (roleMatch) {
      results.push({ definition: def, revision: rev });
    }
  }

  return results;
}

export function evaluateCandidateEligibility(params: {
  request: CapabilityResolutionTaskRequest;
  definition: CapabilityDefinition;
  revision: CapabilityRevision;
  inputSchema: CapabilityContractSchema | undefined;
  outputSchema: CapabilityContractSchema | undefined;
  effectProfile: CapabilityEffectProfile | undefined;
  provenance: CapabilityProvenanceRecord | undefined;
  modelRequirement: CapabilityModelRequirement | undefined;
  dependencies: readonly CapabilityDependency[];
  allDefinitions: readonly CapabilityDefinition[];
  allRevisions: readonly CapabilityRevision[];
  runtimes: readonly RuntimeRequirementSpec[];
  allSchemas: readonly CapabilityContractSchema[];
  certifications: readonly CapabilityCertification[];
  quarantines: readonly AgentQuarantineRecord[];
  permissionPolicies: readonly PermissionPolicy[];
  modelRoutes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
  nowIso: string;
}): CandidateAssessment {
  const satisfied: string[] = [];
  const missing: string[] = [];
  const hardGateFailures: string[] = [];
  const findings: string[] = [];

  // Gate 1: Workspace isolation scope
  if (
    params.definition.scope?.kind === 'workspace' &&
    params.definition.scope.workspaceId !== params.request.workspaceId
  ) {
    hardGateFailures.push('cross-workspace-restricted');
    missing.push('workspace-scope');
    findings.push(
      'Blocked by workspace isolation policy: capability belongs to another workspace scope.',
    );
    return {
      capabilityId: params.definition.id,
      capabilityRevisionRef: params.revision.id,
      version: params.revision.version,
      displayName: params.definition.displayName ?? params.definition.name,
      eligibility: 'blocked',
      certificationRef: null,
      satisfiedRequirementIds: [],
      missingRequirementIds: missing,
      hardGateFailures,
      findings,
      preferenceScore: null,
      tieBreakReason: null,
    };
  }
  satisfied.push('workspace-scope');

  // Gate 2: Availability & Quarantine
  const avail = resolveCapabilityAvailability(
    params.definition,
    params.revision,
    params.quarantines,
  );
  if (avail === 'quarantined' || avail === 'disabled' || avail === 'retired') {
    hardGateFailures.push(`availability-${avail}`);
    missing.push('operational-availability');
    findings.push(
      `Capability ${params.definition.id}@${params.revision.version} is ${avail} and excluded from resolution.`,
    );
  } else {
    satisfied.push('operational-availability');
  }

  // Gate 3: Mandatory functional & contract compatibility
  if (!params.inputSchema || !params.outputSchema) {
    hardGateFailures.push('missing-formal-contract');
    missing.push('io-contract');
    findings.push('Missing formal input or output CapabilityContractSchema.');
  } else {
    const inFieldNames = new Set(params.inputSchema.fields.map((f) => f.name));
    const missingInputs = params.request.requiredInputFields.filter((f) => !inFieldNames.has(f));
    const outFieldNames = new Set(params.outputSchema.fields.map((f) => f.name));
    const missingOutputs = params.request.requiredOutputFields.filter((f) => !outFieldNames.has(f));
    const modalityAccepted = params.inputSchema.acceptedModalities.includes(
      params.request.inputModality,
    );
    if (!modalityAccepted) {
      hardGateFailures.push('contract-modality-incompatible');
      missing.push('input-modality');
      findings.push(
        `Input contract accepts [${params.inputSchema.acceptedModalities.join(', ')}], not "${params.request.inputModality}".`,
      );
    } else {
      satisfied.push('input-modality');
    }
    if (missingInputs.length > 0) {
      hardGateFailures.push('input-contract-incompatible');
      missing.push('input-fields');
      findings.push(
        `Input contract is missing required task inputs: [${missingInputs.join(', ')}].`,
      );
    }
    if (missingOutputs.length > 0) {
      hardGateFailures.push('output-contract-incompatible');
      missing.push('output-fields');
      findings.push(`Output contract is missing required fields: [${missingOutputs.join(', ')}].`);
    } else if (missingInputs.length === 0) {
      satisfied.push('io-contract');
    }
  }

  // Gate 4: Required dependencies & cycles
  const depCheck = resolvePinnedDependencies({
    revision: params.revision,
    dependencies: params.dependencies,
    allDefinitions: params.allDefinitions,
    allRevisions: params.allRevisions,
    runtimes: params.runtimes,
    schemas: params.allSchemas,
    quarantines: params.quarantines,
  });
  const cycleCheck = detectMandatoryDependencyCycles(params.dependencies, params.allRevisions);
  if (
    !depCheck.allMandatorySatisfied ||
    cycleCheck.cycles.some((c) => c.includes(params.definition.id))
  ) {
    hardGateFailures.push('unresolved-required-dependencies');
    missing.push('dependencies');
    findings.push(...depCheck.blockingReasons);
  } else {
    satisfied.push('dependencies');
  }

  // Gate 5: Scoped Certification
  const certRes = resolveCertificationStatus({
    revision: params.revision,
    certifications: params.certifications,
    activePolicyRevisionId: params.request.policyRef.revisionId,
    nowIso: params.nowIso,
  });

  if (params.request.requireScopedCertification) {
    if (certRes.status !== 'certified' || !certRes.activeCertification) {
      hardGateFailures.push(`certification-${certRes.status}`);
      missing.push('scoped-certification');
      findings.push(...certRes.reasons);
    } else {
      const scopeMatch = matchCertificationScope({
        scope: certRes.activeCertification.scope,
        requestedModality: params.request.inputModality,
        requestedRuntimeEnvironments: params.request.allowedRuntimeEnvironments,
        consumerId: params.request.consumerRef.entityId,
      });
      if (!scopeMatch.matches) {
        hardGateFailures.push('certification-scope-mismatch');
        missing.push('certification-scope');
        findings.push(...scopeMatch.mismatchReasons);
      } else {
        satisfied.push('scoped-certification');
      }
    }
  }

  // Gate 6: Trust, Multi-Dimensional Effect Envelope & Prohibited Data Transfer
  const effectCheck = validateDeclaredEffects(params.effectProfile);
  const provCheck = inspectProvenance(params.provenance);
  if (!effectCheck.validForQualification || !params.effectProfile) {
    hardGateFailures.push('unknown-or-invalid-effects');
    missing.push('effect-envelope');
    findings.push(...effectCheck.reasons);
  } else {
    if (
      !params.request.allowedNetworkAccess.includes(
        params.effectProfile.networkAccess as 'none' | 'local' | 'external',
      )
    ) {
      hardGateFailures.push('prohibited-network-transfer');
      missing.push('network-policy');
      findings.push(
        `Capability requires networkAccess="${params.effectProfile.networkAccess}", outside allowed [${params.request.allowedNetworkAccess.join(', ')}].`,
      );
    } else if (
      DATA_EFFECT_RANK[effectCheck.maxEffectSeverity as DataEffect] >
      DATA_EFFECT_RANK[params.request.maxDataEffect]
    ) {
      hardGateFailures.push('excessive-side-effect');
      missing.push('effect-envelope');
      findings.push(
        `Capability effect "${effectCheck.maxEffectSeverity}" exceeds request maxDataEffect "${params.request.maxDataEffect}".`,
      );
    } else {
      satisfied.push('effect-envelope');
    }
  }
  if (provCheck.trustOutcome === 'fail') {
    hardGateFailures.push('provenance-trust-blocked');
    missing.push('supply-chain-trust');
    findings.push(...provCheck.blockers);
  }

  // Gate 7: Runtime & Model Routing Compatibility (delegating to canonical V20 routeModelRequest!)
  const envSupported = params.revision.supportedEnvironments.some((env) =>
    params.request.allowedRuntimeEnvironments.includes(env),
  );
  if (!envSupported) {
    hardGateFailures.push('unsupported-runtime');
    missing.push('runtime-compatibility');
    findings.push(
      `Supported environments [${params.revision.supportedEnvironments.join(', ')}] do not intersect requested [${params.request.allowedRuntimeEnvironments.join(', ')}].`,
    );
  } else {
    satisfied.push('runtime-compatibility');
  }

  if (params.modelRequirement) {
    const routing = routeModelRequest(
      {
        workspaceId: params.request.workspaceId,
        taskRef: { entityId: params.request.id, revisionId: 'r1' },
        requiredCapabilities: params.modelRequirement.requiredCapabilities,
        privacy: params.request.privacyRequirement,
        allowedProviderIds: params.providers.map((p) => p.id),
        estimatedInputTokens: params.modelRequirement.minContextTokens,
        reservedOutputTokens: 1024,
        maxCostMicrosUsd: params.request.maxBudgetMicrosUsd,
        maxLatencyMs: 30_000,
        preference: 'balanced',
      },
      params.modelRoutes,
      params.models,
      params.providers,
      params.pricingFixtures,
    );
    if (routing.kind === 'blocked') {
      hardGateFailures.push('no-compatible-model-route');
      missing.push('model-compatibility');
      findings.push(`Shared Model Router blocked candidate: ${routing.reasons.join(' ')}`);
    } else {
      satisfied.push('model-compatibility');
    }
  }

  // Gate 8: Shared Governance Permission & Budget Check (delegating to canonical V20 evaluatePermissionPolicy!)
  const policy = params.permissionPolicies.find(
    (p) =>
      p.id === params.request.policyRef.entityId &&
      p.revisionId === params.request.policyRef.revisionId,
  );
  let requiresHumanReview = false;
  if (policy) {
    for (const opId of params.request.requiredOperations) {
      const matchingShape = policy.rules.find(
        (r) => r.operationContractId === opId && r.effect !== 'deny',
      );
      const perm = evaluatePermissionPolicy(
        {
          actorRef: {
            kind: 'agent',
            id: params.request.consumerRef.entityId,
            revisionRef: params.request.consumerRef,
          },
          agentRevisionRef: params.request.consumerRef,
          workspaceId: params.request.workspaceId,
          targetWorkspaceId: params.request.workspaceId,
          projectId: null,
          operationContractId: opId,
          resourceKind: matchingShape?.resourceKind ?? 'staged-artifact',
          resourceId: matchingShape?.allowedResourceIds[0] ?? 'ART-STG-901',
          expectedResourceRevisionId: 'r1',
          actualResourceRevisionId: 'r1',
          targetOwner: 'AI System Staging',
          providerId: matchingShape?.allowedProviderIds[0] ?? 'prv-cloud-beta-vision',
          dataClassification: 'workspace-internal',
          requestedAuthorityMode: matchingShape?.authorityMode ?? 'stage',
          evaluatedAt: params.nowIso,
        },
        policy,
        [params.request.workspaceId],
      );
      if (perm.effect === 'deny') {
        hardGateFailures.push('explicit-permission-denial');
        missing.push('governance-permission');
        findings.push(`Governance policy denied operation "${opId}": ${perm.reasons.join(' ')}`);
      } else if (perm.effect === 'require-approval') {
        requiresHumanReview = true;
        findings.push(`Operation "${opId}" requires task-scoped human approval in Governance.`);
      }
    }
  }

  const unitCost = params.effectProfile?.estimatedUnitMicrosUsd ?? 0;
  if (unitCost > params.request.maxBudgetMicrosUsd) {
    hardGateFailures.push('budget-hard-stop');
    missing.push('budget-limit');
    findings.push(
      `Estimated capability cost (${unitCost} micro-USD) exceeds task budget ceiling (${params.request.maxBudgetMicrosUsd} micro-USD).`,
    );
  } else {
    satisfied.push('budget-limit');
  }

  if (hardGateFailures.length > 0) {
    return {
      capabilityId: params.definition.id,
      capabilityRevisionRef: params.revision.id,
      version: params.revision.version,
      displayName: params.definition.displayName ?? params.definition.name,
      eligibility: 'blocked',
      certificationRef: certRes.activeCertification?.id ?? null,
      satisfiedRequirementIds: satisfied,
      missingRequirementIds: missing,
      hardGateFailures,
      findings,
      preferenceScore: null, // Hard Gate Invariant (Section 21.3): Blocked candidates NEVER receive a preference score!
      tieBreakReason: null,
    };
  }

  if (requiresHumanReview || avail === 'deprecated') {
    if (avail === 'deprecated') {
      findings.push('Capability is deprecated; human review required before new task selection.');
    }
    return {
      capabilityId: params.definition.id,
      capabilityRevisionRef: params.revision.id,
      version: params.revision.version,
      displayName: params.definition.displayName ?? params.definition.name,
      eligibility: 'review-required',
      certificationRef: certRes.activeCertification?.id ?? null,
      satisfiedRequirementIds: satisfied,
      missingRequirementIds: [],
      hardGateFailures: [],
      findings,
      preferenceScore: null,
      tieBreakReason: null,
    };
  }

  return {
    capabilityId: params.definition.id,
    capabilityRevisionRef: params.revision.id,
    version: params.revision.version,
    displayName: params.definition.displayName ?? params.definition.name,
    eligibility: 'eligible',
    certificationRef: certRes.activeCertification?.id ?? null,
    satisfiedRequirementIds: satisfied,
    missingRequirementIds: [],
    hardGateFailures: [],
    findings:
      findings.length > 0
        ? findings
        : [
            'All mandatory functional, contract, dependency, certification-scope, runtime, and policy gates satisfied.',
          ],
    preferenceScore: null, // Populated deterministically by rankEligibleCandidates()
    tieBreakReason: null,
  };
}

export function rankEligibleCandidates(
  candidates: readonly CandidateAssessment[],
  effectProfilesByRevId: ReadonlyMap<string, CapabilityEffectProfile>,
): readonly CandidateAssessment[] {
  const eligible = candidates
    .filter((c) => c.eligibility === 'eligible')
    .map((c) => {
      const eff = effectProfilesByRevId.get(c.capabilityRevisionRef);
      const leastPrivilegeBonus =
        eff?.networkAccess === 'none' ? 15 : eff?.networkAccess === 'local' ? 8 : 0;
      const costEfficiencyBonus = (eff?.estimatedUnitMicrosUsd ?? 0) === 0 ? 10 : 5;
      const certBonus = c.certificationRef ? 20 : 0;
      const score = 50 + certBonus + leastPrivilegeBonus + costEfficiencyBonus;
      return {
        ...c,
        preferenceScore: score,
        tieBreakReason:
          'Deterministic ordinal preference (scoped certification + least-privilege network + lower cost; tie-broken lexicographically by capabilityId — never a probability of success).',
      };
    })
    .sort((a, b) => {
      const diff = (b.preferenceScore ?? 0) - (a.preferenceScore ?? 0);
      if (diff !== 0) return diff;
      return a.capabilityId.localeCompare(b.capabilityId);
    });

  const nonEligible = candidates.filter((c) => c.eligibility !== 'eligible');
  return [...eligible, ...nonEligible];
}

export function buildCapabilityGapReport(params: {
  request: CapabilityResolutionTaskRequest;
  assessedCandidates: readonly CandidateAssessment[];
  allDefinitions: readonly CapabilityDefinition[];
  allRevisions: readonly CapabilityRevision[];
  certifications: readonly CapabilityCertification[];
}): CapabilityResolutionGapReport {
  const unfulfilledSet = new Set<string>();
  const missingEvidenceSet = new Set<string>();
  const depRuntimeBlockers = new Set<string>();
  const policyRestrictions = new Set<string>();

  if (params.assessedCandidates.length === 0) {
    unfulfilledSet.add(
      `No registered capability matches roles [${params.request.requiredRoles.join(', ')}]${params.request.pinnedCapabilityId ? ` or pinned ID "${params.request.pinnedCapabilityId}"` : ''}.`,
    );
  }

  for (const cand of params.assessedCandidates) {
    for (const m of cand.missingRequirementIds) unfulfilledSet.add(m);
    for (const gate of cand.hardGateFailures) {
      if (gate.startsWith('certification-')) {
        missingEvidenceSet.add(`${cand.capabilityId}: ${cand.findings.join(' ')}`);
      } else if (
        gate.includes('dependencies') ||
        gate.includes('runtime') ||
        gate.includes('model-route')
      ) {
        depRuntimeBlockers.add(`${cand.capabilityId}: ${cand.findings.join(' ')}`);
      } else if (
        gate.includes('permission') ||
        gate.includes('network') ||
        gate.includes('workspace') ||
        gate.includes('budget')
      ) {
        policyRestrictions.add(`${cand.capabilityId}: ${cand.findings.join(' ')}`);
      }
    }
  }

  // Identify qualified alternatives outside a narrow pin or privacy constraint (Section 28 Step 16)
  const qualifiedAlternatives: Array<{ capabilityRevisionRef: string; unlockCondition: string }> =
    [];
  for (const cert of params.certifications) {
    if (
      cert.statusDecision === 'certified' &&
      cert.scope.supportedInputTypes.includes(params.request.inputModality)
    ) {
      const rev = params.allRevisions.find((r) => r.id === cert.capabilityRevisionRef);
      const def = rev ? params.allDefinitions.find((d) => d.id === rev.capabilityId) : undefined;
      if (
        rev &&
        def &&
        def.availability !== 'quarantined' &&
        !params.assessedCandidates.some(
          (c) => c.capabilityRevisionRef === rev.id && c.eligibility === 'eligible',
        )
      ) {
        qualifiedAlternatives.push({
          capabilityRevisionRef: `${def.id}@${rev.version} (${rev.id})`,
          unlockCondition:
            params.request.pinnedCapabilityId && params.request.pinnedCapabilityId !== def.id
              ? `Remove strict pin on "${params.request.pinnedCapabilityId}" to select modality-certified "${def.id}" (${params.request.inputModality}).`
              : `Permit certified runtime scope [${cert.scope.runtimeScopeRefs.join(', ')}] and approved-cloud vision routing.`,
        });
      }
    }
  }

  const escalationDestination: CapabilityResolutionGapReport['escalationDestination'] =
    policyRestrictions.size > 0
      ? 'Governance Gateway'
      : depRuntimeBlockers.size > 0
        ? 'Providers & Runtimes'
        : missingEvidenceSet.size > 0
          ? 'Evolution Lab'
          : 'Skills & Tools Engineering';

  return {
    id: `gap-${params.request.id}`,
    requestId: params.request.id,
    taskTitle: params.request.title,
    unfulfilledRequirements: Array.from(unfulfilledSet),
    candidateRevisionsConsidered: params.assessedCandidates.map((c) => ({
      capabilityRevisionRef: `${c.capabilityId}@${c.version}`,
      exclusionReasons: c.findings,
    })),
    missingEvidence: Array.from(missingEvidenceSet),
    dependencyOrRuntimeBlockers: Array.from(depRuntimeBlockers),
    policyRestrictions: Array.from(policyRestrictions),
    qualifiedAlternatives,
    recommendedRemediation:
      qualifiedAlternatives.length > 0
        ? [
            `Select qualified alternative ${qualifiedAlternatives[0].capabilityRevisionRef}, or expand certification scope of the pinned capability via Evolution Lab.`,
          ]
        : [
            'Author or certify a capability revision covering the required modality, contract fields, and runtime constraints — never select an unqualified fallback.',
          ],
    escalationDestination,
  };
}

export function resolveCapabilityForTask(params: {
  request: CapabilityResolutionTaskRequest;
  definitions: readonly CapabilityDefinition[];
  revisions: readonly CapabilityRevision[];
  schemas: readonly CapabilityContractSchema[];
  effectProfiles: readonly CapabilityEffectProfile[];
  provenanceRecords: readonly CapabilityProvenanceRecord[];
  modelRequirements: readonly CapabilityModelRequirement[];
  dependencies: readonly CapabilityDependency[];
  runtimes: readonly RuntimeRequirementSpec[];
  certifications: readonly CapabilityCertification[];
  quarantines: readonly AgentQuarantineRecord[];
  permissionPolicies: readonly PermissionPolicy[];
  modelRoutes: readonly ModelRoute[];
  models: readonly ModelProfile[];
  providers: readonly ProviderDescriptor[];
  pricingFixtures: readonly ModelPricingFixture[];
  nowIso: string;
}): CapabilityResolutionResult {
  const discovered = discoverCapabilityCandidates({
    request: params.request,
    definitions: params.definitions,
    revisions: params.revisions,
  });

  const schemaMap = new Map(params.schemas.map((s) => [s.id, s]));
  const effectMap = new Map(params.effectProfiles.map((e) => [e.capabilityRevisionRef, e]));
  const provMap = new Map(params.provenanceRecords.map((p) => [p.capabilityRevisionRef, p]));
  const modelReqMap = new Map(params.modelRequirements.map((m) => [m.id, m]));

  const assessed = discovered.map(({ definition, revision }) =>
    evaluateCandidateEligibility({
      request: params.request,
      definition,
      revision,
      inputSchema: schemaMap.get(revision.v22InputSchemaId ?? revision.inputSchemaRef.entityId),
      outputSchema: schemaMap.get(revision.v22OutputSchemaId ?? revision.outputSchemaRef.entityId),
      effectProfile: effectMap.get(revision.id),
      provenance: provMap.get(revision.id),
      modelRequirement: revision.modelRequirementRef
        ? modelReqMap.get(revision.modelRequirementRef)
        : undefined,
      dependencies: params.dependencies,
      allDefinitions: params.definitions,
      allRevisions: params.revisions,
      runtimes: params.runtimes,
      allSchemas: params.schemas,
      certifications: params.certifications,
      quarantines: params.quarantines,
      permissionPolicies: params.permissionPolicies,
      modelRoutes: params.modelRoutes,
      models: params.models,
      providers: params.providers,
      pricingFixtures: params.pricingFixtures,
      nowIso: params.nowIso,
    }),
  );

  const ranked = rankEligibleCandidates(assessed, effectMap);
  const topEligible = ranked.find((c) => c.eligibility === 'eligible');

  if (topEligible) {
    return {
      kind: 'eligible-candidates',
      candidates: ranked,
      proposedSelectionRef: topEligible.capabilityRevisionRef,
      selectionCriteriaSummary: `Selected ${topEligible.capabilityId}@${topEligible.version} after passing all 8 mandatory hard gates (separate Governance authorization grant still required before execution).`,
      authorizationRequired: true,
    };
  }

  const reviewCands = ranked.filter((c) => c.eligibility === 'review-required');
  if (reviewCands.length > 0) {
    return {
      kind: 'review-required',
      candidates: ranked,
      reviewReasons: reviewCands.flatMap((c) => c.findings),
    };
  }

  const gapReport = buildCapabilityGapReport({
    request: params.request,
    assessedCandidates: ranked,
    allDefinitions: params.definitions,
    allRevisions: params.revisions,
    certifications: params.certifications,
  });

  return {
    kind: 'capability-gap',
    candidates: ranked,
    gapReportRef: gapReport.id,
    gapReport,
  };
}

// ============================================================================
// 8. Progressive Skill Loading Preview (Section 22)
// ============================================================================

export function buildProgressiveLoadingPreview(params: {
  revision: CapabilityRevision;
  resources: readonly PackageResourceNode[];
  entryPoints: readonly RegisteredEntryPoint[];
}): {
  readonly layers: readonly ProgressiveLoadingLayerPreview[];
  readonly activeContextTokenTotal: number;
  readonly fullLibraryAvoidedNote: string;
} {
  const revResources = params.resources.filter(
    (r) => r.capabilityRevisionRef.revisionId === params.revision.id,
  );
  const requiredResources = revResources.filter((r) => r.requiredByContract && r.present);
  const excludedResources = revResources.filter(
    (r) => !r.requiredByContract || r.category === 'script' || r.category === 'unsupported-binary',
  );
  const missingResources = revResources.filter((r) => r.requiredByContract && !r.present);
  const revEps = params.entryPoints.filter(
    (ep) => ep.capabilityRevisionRef.revisionId === params.revision.id && ep.registered,
  );

  const l1 = params.revision.progressiveLayers['discovery-metadata'];
  const l2 = params.revision.progressiveLayers['selected-instructions'];
  const l3 = params.revision.progressiveLayers['required-resources'];
  const l4 = params.revision.progressiveLayers['authorized-invocation'];

  const layers: ProgressiveLoadingLayerPreview[] = [
    {
      level: 1,
      key: 'discovery-metadata',
      label: 'Level 1 — Discovery Metadata',
      status: 'loaded-in-preview',
      tokenEstimate: l1.tokenEstimate,
      includedRefs: [`${params.revision.capabilityId}@${params.revision.version}`],
      excludedRefs: ['305 unselected Skills Map entries'],
      missingRefs: [],
      notes: l1.summary,
    },
    {
      level: 2,
      key: 'selected-instructions',
      label: 'Level 2 — Selected Instructions',
      status: 'loaded-in-preview',
      tokenEstimate: l2.tokenEstimate,
      includedRefs: [params.revision.instructionRef ?? `${params.revision.capabilityId}/SKILL.md`],
      excludedRefs: [],
      missingRefs: [],
      notes: l2.summary,
    },
    {
      level: 3,
      key: 'required-resources',
      label: 'Level 3 — Relevant Schemas & References',
      status: missingResources.length > 0 ? 'blocked' : 'loaded-in-preview',
      tokenEstimate: l3.tokenEstimate,
      includedRefs: [
        params.revision.v22InputSchemaId ?? params.revision.inputSchemaRef.entityId,
        params.revision.v22OutputSchemaId ?? params.revision.outputSchemaRef.entityId,
        ...requiredResources.map((r) => r.path),
      ],
      excludedRefs: excludedResources.slice(0, 6).map((r) => r.path),
      missingRefs: missingResources.map((r) => r.path),
      notes: 'Context & Memory owns final packet assembly and Context Firewall filtering.',
    },
    {
      level: 4,
      key: 'authorized-invocation',
      label: 'Level 4 — Authorized Invocation (Inert Preview)',
      status: 'inert-preview-only',
      tokenEstimate: l4.tokenEstimate,
      includedRefs: revEps.map((ep) => ep.entryPointUri),
      excludedRefs: ['Live worker execution (AIS-RUNTIME-00 excluded)'],
      missingRefs: [],
      notes:
        'Inert preview only: requires task-scoped Governance ExecutionGrant in runtime phases.',
    },
  ];

  return {
    layers,
    activeContextTokenTotal: l1.tokenEstimate + l2.tokenEstimate + l3.tokenEstimate,
    fullLibraryAvoidedNote:
      'Loads only the selected capability revision (~600 tokens) instead of dumping all 306 Skills Map records and 1,932 script listings into agent context.',
  };
}

// ============================================================================
// 9. Maintenance, Explainable Jaccard Overlap, Genome Diff & Migration (Sections 18–20, 24)
// ============================================================================

export function evaluateFindingApplicability(params: {
  finding: CapabilityAuditFinding;
  revision: CapabilityRevision;
}): {
  readonly effectiveApplicability:
    'applicable-blocking' | 'applicable-advisory' | 'not-applicable-for-contract';
  readonly computedPriority: number;
  readonly rationale: string;
} {
  const execKind = resolveV22ExecutionKind(params.revision);

  if (params.finding.auditRule === 'no_agent_metadata' && params.revision.kind === 'skill') {
    return {
      effectiveApplicability: 'not-applicable-for-contract',
      computedPriority: 15,
      rationale:
        'agents/ folder metadata is optional in VAS because canonical Agent definitions live in AI System -> Agents V21, not inside skill folders.',
    };
  }

  if (params.finding.auditRule === 'no_tests' && execKind === 'instruction-only') {
    return {
      effectiveApplicability: 'applicable-advisory',
      computedPriority: 30,
      rationale:
        'Instruction-only skill has no executable scripts; contract fixture validation applies instead of Python unit tests.',
    };
  }

  const severityBase =
    params.finding.severity === 'critical'
      ? 80
      : params.finding.severity === 'high'
        ? 60
        : params.finding.severity === 'moderate'
          ? 40
          : 20;
  const consumerWeight = Math.min(20, params.finding.affectedConsumerIds.length * 5);

  return {
    effectiveApplicability: params.finding.applicability,
    computedPriority: severityBase + consumerWeight,
    rationale: `Prioritized by security/contract severity (${params.finding.severity}) and ${params.finding.affectedConsumerIds.length} affected consumer(s) — never by raw rule frequency alone.`,
  };
}

export function calculateReferenceSetOverlap(
  leftItems: readonly string[],
  rightItems: readonly string[],
  dimensionLabel: string,
): JaccardMetricResult {
  const leftSet = new Set(leftItems.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const rightSet = new Set(rightItems.map((s) => s.trim().toLowerCase()).filter(Boolean));

  if (leftSet.size === 0 || rightSet.size === 0) {
    return {
      comparable: false,
      sharedCount: 0,
      unionCount: leftSet.size + rightSet.size,
      ratio: null,
      sharedItems: [],
      explanation: `${dimensionLabel}: not-comparable (insufficient comparison evidence — at least one set is empty; never imputed as 0%).`,
    };
  }

  const sharedItems: string[] = [];
  for (const item of leftSet) {
    if (rightSet.has(item)) sharedItems.push(item);
  }
  const unionSet = new Set([...leftSet, ...rightSet]);
  const ratio = Math.round((sharedItems.length / unionSet.size) * 10000) / 10000;

  return {
    comparable: true,
    sharedCount: sharedItems.length,
    unionCount: unionSet.size,
    ratio,
    sharedItems: sharedItems.sort(),
    explanation: `${dimensionLabel}: J(A,B) = ${sharedItems.length} / ${unionSet.size} (${(ratio * 100).toFixed(2)}%).`,
  };
}

export function compareCapabilityRevisions(params: {
  baseline: CapabilityRevision;
  candidate: CapabilityRevision;
  baselineMission: CapabilityMissionSpec | undefined;
  candidateMission: CapabilityMissionSpec | undefined;
  baselineInputSchema: CapabilityContractSchema | undefined;
  candidateInputSchema: CapabilityContractSchema | undefined;
  baselineOutputSchema: CapabilityContractSchema | undefined;
  candidateOutputSchema: CapabilityContractSchema | undefined;
  baselineEffect: CapabilityEffectProfile | undefined;
  candidateEffect: CapabilityEffectProfile | undefined;
}): CapabilityGenomeDiffReport {
  const inCompat = assessSchemaCompatibility(
    params.baselineInputSchema,
    params.candidateInputSchema,
  );
  const outCompat = assessSchemaCompatibility(
    params.baselineOutputSchema,
    params.candidateOutputSchema,
  );

  const netChanged =
    params.baselineEffect?.networkAccess !== params.candidateEffect?.networkAccess ||
    params.baselineEffect?.dataTransfer !== params.candidateEffect?.dataTransfer;
  const escalatedToExternalNet =
    params.baselineEffect?.networkAccess !== 'external' &&
    params.candidateEffect?.networkAccess === 'external';

  const permChanged =
    params.baseline.requiredPermissions.join(',') !==
    params.candidate.requiredPermissions.join(',');

  const depBase = params.baseline.dependencyRefs
    .map((d) => `${d.entityId}@${d.revisionId}`)
    .join(', ');
  const depCand = params.candidate.dependencyRefs
    .map((d) => `${d.entityId}@${d.revisionId}`)
    .join(', ');
  const depChanged = depBase !== depCand;

  const missionChanged =
    params.baselineMission?.purpose !== params.candidateMission?.purpose ||
    params.baselineMission?.nonGoals.join('|') !== params.candidateMission?.nonGoals.join('|');

  const instChanged = params.baseline.instructionRef !== params.candidate.instructionRef;
  const failChanged = params.baseline.failureContractRef !== params.candidate.failureContractRef;
  const resChanged =
    (params.baseline.resourceRefs ?? []).join(',') !==
    (params.candidate.resourceRefs ?? []).join(',');
  const epChanged =
    params.baseline.entryPointRef !== params.candidate.entryPointRef ||
    (params.baseline.entryPointRefs ?? []).join(',') !==
      (params.candidate.entryPointRefs ?? []).join(',');
  const rtChanged =
    params.baseline.supportedEnvironments.join(',') !==
    params.candidate.supportedEnvironments.join(',');
  const effChanged =
    (params.baselineEffect?.dataEffects ?? []).join(',') !==
    (params.candidateEffect?.dataEffects ?? []).join(',');
  const evalChanged =
    (params.baseline.evaluationSuiteRefs ?? []).join(',') !==
    (params.candidate.evaluationSuiteRefs ?? []).join(',');

  const invalidatesSecurityReview =
    netChanged || escalatedToExternalNet || permChanged || effChanged;
  const invalidatesCertification =
    params.baseline.id !== params.candidate.id ||
    invalidatesSecurityReview ||
    inCompat.compatibility === 'breaking' ||
    outCompat.compatibility === 'breaking' ||
    depChanged;

  const dimensions: CapabilityGenomeDiffDimension[] = [
    {
      dimension: 'mission-nongoals',
      label: '1. Mission & Non-Goals',
      changed: missionChanged,
      classification: missionChanged ? 'evaluation-required' : 'compatible',
      baselineSummary: params.baselineMission?.purpose ?? params.baseline.description,
      candidateSummary: params.candidateMission?.purpose ?? params.candidate.description,
      impactExplanation: missionChanged
        ? 'Mission or non-goal boundary edited; requires behavioral re-evaluation.'
        : 'Mission and explicit non-goals unchanged.',
    },
    {
      dimension: 'instructions',
      label: '2. Operational Instructions (SKILL.md)',
      changed: instChanged,
      classification: instChanged ? 'evaluation-required' : 'compatible',
      baselineSummary: params.baseline.instructionRef ?? 'snapshot-default',
      candidateSummary: params.candidate.instructionRef ?? 'snapshot-default',
      impactExplanation: instChanged
        ? 'Instruction revision modified; behavioral equivalence cannot be assumed without Evolution Lab suite.'
        : 'Instruction reference unchanged.',
    },
    {
      dimension: 'input-schema',
      label: '3. Input Schema Compatibility',
      changed:
        (params.baseline.v22InputSchemaId ?? params.baseline.inputSchemaRef.entityId) !==
          (params.candidate.v22InputSchemaId ?? params.candidate.inputSchemaRef.entityId) ||
        params.baseline.inputSchemaRef.revisionId !== params.candidate.inputSchemaRef.revisionId,
      classification: inCompat.compatibility,
      baselineSummary: `${params.baseline.v22InputSchemaId ?? params.baseline.inputSchemaRef.entityId}@${params.baseline.inputSchemaRef.revisionId}`,
      candidateSummary: `${params.candidate.v22InputSchemaId ?? params.candidate.inputSchemaRef.entityId}@${params.candidate.inputSchemaRef.revisionId}`,
      impactExplanation: inCompat.reasons.join(' '),
    },
    {
      dimension: 'output-schema',
      label: '4. Output Schema Compatibility',
      changed:
        (params.baseline.v22OutputSchemaId ?? params.baseline.outputSchemaRef.entityId) !==
          (params.candidate.v22OutputSchemaId ?? params.candidate.outputSchemaRef.entityId) ||
        params.baseline.outputSchemaRef.revisionId !== params.candidate.outputSchemaRef.revisionId,
      classification: outCompat.compatibility,
      baselineSummary: `${params.baseline.v22OutputSchemaId ?? params.baseline.outputSchemaRef.entityId}@${params.baseline.outputSchemaRef.revisionId}`,
      candidateSummary: `${params.candidate.v22OutputSchemaId ?? params.candidate.outputSchemaRef.entityId}@${params.candidate.outputSchemaRef.revisionId}`,
      impactExplanation: outCompat.reasons.join(' '),
    },
    {
      dimension: 'failure-contract',
      label: '5. Failure Contract',
      changed: failChanged,
      classification: failChanged ? 'potentially-breaking' : 'compatible',
      baselineSummary: params.baseline.failureContractRef ?? 'default-general',
      candidateSummary: params.candidate.failureContractRef ?? 'default-general',
      impactExplanation: failChanged
        ? 'Failure code mapping changed; check caller error handlers.'
        : 'Failure contract unchanged.',
    },
    {
      dimension: 'package-resources',
      label: '6. Package Resources',
      changed: resChanged,
      classification: resChanged ? 'modified' : 'compatible',
      baselineSummary: `${(params.baseline.resourceRefs ?? []).length} tracked resource(s)`,
      candidateSummary: `${(params.candidate.resourceRefs ?? []).length} tracked resource(s)`,
      impactExplanation: resChanged ? 'Package resource manifest updated.' : 'Resources unchanged.',
    },
    {
      dimension: 'entry-points',
      label: '7. Registered Entry Points',
      changed: epChanged,
      classification: epChanged ? 'evaluation-required' : 'compatible',
      baselineSummary: params.baseline.entryPointRef ?? 'instruction-only',
      candidateSummary: params.candidate.entryPointRef ?? 'instruction-only',
      impactExplanation: epChanged
        ? 'Callable entry point binding changed.'
        : 'Entry point unchanged.',
    },
    {
      dimension: 'dependencies',
      label: '8. Pinned Dependencies',
      changed: depChanged,
      classification: depChanged ? 'evaluation-required' : 'compatible',
      baselineSummary: depBase || 'none',
      candidateSummary: depCand || 'none',
      impactExplanation: depChanged
        ? 'Dependency snapshot changed; prior certification snapshot invalidated.'
        : 'Pinned dependencies unchanged.',
    },
    {
      dimension: 'runtime-requirements',
      label: '9. Runtime Requirements',
      changed: rtChanged,
      classification: rtChanged ? 'potentially-breaking' : 'compatible',
      baselineSummary: params.baseline.supportedEnvironments.join(', '),
      candidateSummary: params.candidate.supportedEnvironments.join(', '),
      impactExplanation: rtChanged
        ? 'Supported runtime environments changed.'
        : 'Runtime scope unchanged.',
    },
    {
      dimension: 'network-operations',
      label: '10. Network & Data Transfer Operations',
      changed: netChanged,
      classification: netChanged ? 'security-sensitive' : 'compatible',
      baselineSummary: `${params.baselineEffect?.networkAccess ?? 'unknown'} (${params.baselineEffect?.dataTransfer ?? 'unknown'})`,
      candidateSummary: `${params.candidateEffect?.networkAccess ?? 'unknown'} (${params.candidateEffect?.dataTransfer ?? 'unknown'})`,
      impactExplanation: escalatedToExternalNet
        ? 'SECURITY-SENSITIVE: Added external network access invalidates prior security and certification evidence even when I/O schemas are unchanged.'
        : netChanged
          ? 'Network/transfer posture modified; security review required.'
          : 'Network posture unchanged.',
    },
    {
      dimension: 'side-effects',
      label: '11. Multi-Dimensional Data Effects',
      changed: effChanged,
      classification: effChanged ? 'security-sensitive' : 'compatible',
      baselineSummary: (params.baselineEffect?.dataEffects ?? []).join(', ') || 'none',
      candidateSummary: (params.candidateEffect?.dataEffects ?? []).join(', ') || 'none',
      impactExplanation: effChanged
        ? 'State mutation / staging effect envelope changed.'
        : 'Data effects unchanged.',
    },
    {
      dimension: 'permission-requirements',
      label: '12. Required Permissions',
      changed: permChanged,
      classification: permChanged ? 'security-sensitive' : 'compatible',
      baselineSummary: params.baseline.requiredPermissions.join(', '),
      candidateSummary: params.candidate.requiredPermissions.join(', '),
      impactExplanation: permChanged
        ? 'Governance permission requirements changed.'
        : 'Required permissions unchanged.',
    },
    {
      dimension: 'evaluation-requirements',
      label: '13. Evaluation Suite Requirements',
      changed: evalChanged,
      classification: evalChanged ? 'modified' : 'compatible',
      baselineSummary:
        (params.baseline.evaluationSuiteRefs ?? []).join(', ') || 'suite-media-review-core',
      candidateSummary:
        (params.candidate.evaluationSuiteRefs ?? []).join(', ') || 'suite-media-review-core',
      impactExplanation: evalChanged
        ? 'Required evaluation suite updated.'
        : 'Evaluation suites unchanged.',
    },
    {
      dimension: 'certification-applicability',
      label: '14. Certification Applicability',
      changed: invalidatesCertification,
      classification: invalidatesCertification ? 'evaluation-required' : 'compatible',
      baselineSummary: params.baseline.certificationReceiptRefs.join(', ') || 'unverified',
      candidateSummary:
        params.candidate.certificationReceiptRefs.join(', ') || 'requires-fresh-certification',
      impactExplanation: invalidatesCertification
        ? 'Candidate revision requires fresh scoped certification before replacing released bindings.'
        : 'Same revision certification remains applicable.',
    },
  ];

  const overallClassification: GenomeChangeClassification = dimensions.some(
    (d) => d.classification === 'breaking',
  )
    ? 'breaking'
    : dimensions.some((d) => d.classification === 'security-sensitive')
      ? 'security-sensitive'
      : dimensions.some((d) => d.classification === 'potentially-breaking')
        ? 'potentially-breaking'
        : dimensions.some((d) => d.classification === 'evaluation-required')
          ? 'evaluation-required'
          : dimensions.some((d) => d.changed)
            ? 'modified'
            : 'compatible';

  return {
    baselineRevisionId: params.baseline.id,
    candidateRevisionId: params.candidate.id,
    inputCompatibility: inCompat.compatibility,
    outputCompatibility: outCompat.compatibility,
    invalidatesCertification,
    invalidatesSecurityReview,
    requiresConsumerMigration:
      overallClassification === 'breaking' ||
      overallClassification === 'security-sensitive' ||
      overallClassification === 'potentially-breaking',
    overallClassification,
    dimensions,
  };
}

export function detectSchemaDrift(diffReport: CapabilityGenomeDiffReport): {
  readonly driftDetected: boolean;
  readonly severity: 'none' | 'advisory' | 'breaking-or-security';
  readonly summary: string;
} {
  if (
    diffReport.inputCompatibility === 'breaking' ||
    diffReport.outputCompatibility === 'breaking' ||
    diffReport.invalidatesSecurityReview
  ) {
    return {
      driftDetected: true,
      severity: 'breaking-or-security',
      summary: `Breaking schema or security-sensitive effect drift detected (${diffReport.overallClassification}); pinned consumers must not be auto-upgraded.`,
    };
  }
  if (
    diffReport.inputCompatibility === 'potentially-breaking' ||
    diffReport.outputCompatibility === 'potentially-breaking' ||
    diffReport.inputCompatibility === 'unknown' ||
    diffReport.outputCompatibility === 'unknown'
  ) {
    return {
      driftDetected: true,
      severity: 'advisory',
      summary:
        'Potential or unverified schema drift detected; run consumer compatibility check before migration.',
    };
  }
  return {
    driftDetected: false,
    severity: 'none',
    summary: 'No breaking I/O schema or network-security drift detected across compared revisions.',
  };
}

export function inspectCapabilityConsumerImpact(params: {
  candidateRevision: CapabilityRevision;
  diffReport: CapabilityGenomeDiffReport;
  consumerBindings: readonly CapabilityConsumerBinding[];
  workspaceId: string;
  scopeMode: ControlPlaneScopeMode;
}): {
  readonly visibleImpacts: readonly {
    readonly binding: CapabilityConsumerBinding;
    readonly compatibility:
      'compatible-pin-preserved' | 'migration-review-required' | 'breaking-incompatible';
    readonly reason: string;
  }[];
  readonly redactedForeignCount: number;
} {
  const relevant = params.consumerBindings.filter(
    (cb) => cb.pinnedCapabilityRef.entityId === params.candidateRevision.capabilityId,
  );
  const visibleImpacts: Array<{
    binding: CapabilityConsumerBinding;
    compatibility:
      'compatible-pin-preserved' | 'migration-review-required' | 'breaking-incompatible';
    reason: string;
  }> = [];
  let redactedForeignCount = 0;

  for (const binding of relevant) {
    if (params.scopeMode === 'global-configuration' || binding.workspaceId !== params.workspaceId) {
      redactedForeignCount += 1;
      continue;
    }

    if (
      params.diffReport.inputCompatibility === 'breaking' ||
      params.diffReport.outputCompatibility === 'breaking'
    ) {
      visibleImpacts.push({
        binding,
        compatibility: 'breaking-incompatible',
        reason: `Pinned to ${binding.pinnedCapabilityRef.revisionId} (untouched). Migrating to ${params.candidateRevision.version} would break ${binding.consumerLabel} I/O contract.`,
      });
    } else if (
      params.diffReport.invalidatesSecurityReview ||
      params.diffReport.invalidatesCertification
    ) {
      visibleImpacts.push({
        binding,
        compatibility: 'migration-review-required',
        reason: `Pinned to ${binding.pinnedCapabilityRef.revisionId} (untouched). Candidate ${params.candidateRevision.version} requires fresh certification & owner approval before migration.`,
      });
    } else {
      visibleImpacts.push({
        binding,
        compatibility: 'compatible-pin-preserved',
        reason: `Remains safely pinned to ${binding.pinnedCapabilityRef.revisionId} until explicit owner migration.`,
      });
    }
  }

  return { visibleImpacts, redactedForeignCount };
}

export function detectStaleMigrationReview(
  proposal: CapabilityMigrationProposal,
  currentConsumerBinding: CapabilityConsumerBinding | undefined,
): {
  readonly isStale: boolean;
  readonly reason: string | null;
} {
  if (!currentConsumerBinding) {
    return {
      isStale: true,
      reason: `Consumer binding "${proposal.consumerBindingId}" no longer exists.`,
    };
  }
  if (currentConsumerBinding.consumerRevisionId !== proposal.expectedConsumerRevisionId) {
    return {
      isStale: true,
      reason: `Stale migration proposal: consumer "${currentConsumerBinding.consumerId}" advanced from "${proposal.expectedConsumerRevisionId}" to "${currentConsumerBinding.consumerRevisionId}" after review.`,
    };
  }
  if (
    currentConsumerBinding.pinnedCapabilityRef.revisionId !== proposal.fromCapabilityRef.revisionId
  ) {
    return {
      isStale: true,
      reason: `Stale migration proposal: pinned capability revision changed from "${proposal.fromCapabilityRef.revisionId}" to "${currentConsumerBinding.pinnedCapabilityRef.revisionId}".`,
    };
  }
  return { isStale: false, reason: null };
}

export function validateCapabilityMigrationProposal(params: {
  proposal: CapabilityMigrationProposal;
  consumerBinding: CapabilityConsumerBinding | undefined;
  targetDefinition: CapabilityDefinition | undefined;
  targetRevision: CapabilityRevision | undefined;
  certifications: readonly CapabilityCertification[];
  quarantines: readonly AgentQuarantineRecord[];
  diffReport: CapabilityGenomeDiffReport;
  activePolicyRevisionId: string;
  nowIso: string;
}): {
  readonly eligibleForOwnerApproval: boolean;
  readonly isStale: boolean;
  readonly blockingReasons: readonly string[];
} {
  const blockingReasons: string[] = [];
  const staleCheck = detectStaleMigrationReview(params.proposal, params.consumerBinding);
  if (staleCheck.isStale && staleCheck.reason) {
    blockingReasons.push(staleCheck.reason);
  }

  if (!params.targetDefinition || !params.targetRevision) {
    blockingReasons.push('Target capability revision does not exist.');
    return {
      eligibleForOwnerApproval: false,
      isStale: staleCheck.isStale,
      blockingReasons,
    };
  }

  const avail = resolveCapabilityAvailability(
    params.targetDefinition,
    params.targetRevision,
    params.quarantines,
  );
  if (avail !== 'enabled') {
    blockingReasons.push(`Target capability revision is "${avail}".`);
  }

  if (resolveCapabilityRevisionState(params.targetRevision) !== 'released') {
    blockingReasons.push(
      `Target capability revision state is "${resolveCapabilityRevisionState(params.targetRevision)}" (must be "released").`,
    );
  }

  if (
    params.diffReport.inputCompatibility === 'breaking' ||
    params.diffReport.outputCompatibility === 'breaking'
  ) {
    blockingReasons.push(
      'Breaking input/output schema incompatibility prevents in-place consumer migration without consumer contract update.',
    );
  }

  const certRes = resolveCertificationStatus({
    revision: params.targetRevision,
    certifications: params.certifications,
    activePolicyRevisionId: params.activePolicyRevisionId,
    nowIso: params.nowIso,
  });
  if (certRes.status !== 'certified' || !certRes.activeCertification) {
    blockingReasons.push(`Target revision lacks valid scoped certification (${certRes.status}).`);
  } else if (params.consumerBinding) {
    const scopeMatch = matchCertificationScope({
      scope: certRes.activeCertification.scope,
      requestedModality: params.consumerBinding.requiredModality,
      requestedRuntimeEnvironments: params.targetRevision.supportedEnvironments,
      consumerId: params.consumerBinding.consumerId,
    });
    if (!scopeMatch.matches) {
      blockingReasons.push(...scopeMatch.mismatchReasons);
    }
  }

  return {
    eligibleForOwnerApproval: blockingReasons.length === 0,
    isStale: staleCheck.isStale,
    blockingReasons,
  };
}

export function buildReferenceOnlyPackProposal(params: {
  pack: CapabilityPack;
  targetConsumerKind: 'Agents V21' | 'Creative Workflows V12';
  targetConsumerId: string;
}): {
  readonly proposalId: string;
  readonly packId: string;
  readonly targetDestination: 'Agents V21' | 'Creative Workflows V12';
  readonly targetConsumerId: string;
  readonly pinnedReferences: readonly RevisionRef[];
  readonly assignsExecutionOrder: false;
  readonly createsExecutableGraphEdges: false;
  readonly reviewSummary: string;
} {
  return {
    proposalId: `pack-handoff-${params.pack.id}-${params.targetConsumerId}`,
    packId: params.pack.id,
    targetDestination: params.targetConsumerKind,
    targetConsumerId: params.targetConsumerId,
    pinnedReferences: params.pack.members.map((m) => m.capabilityRevisionRef),
    assignsExecutionOrder: false,
    createsExecutableGraphEdges: false,
    reviewSummary: `Reference-only handoff of ${params.pack.members.length} version-pinned capability references from "${params.pack.name}" to ${params.targetConsumerKind} (${params.targetConsumerId}). Execution graph ordering remains owned by Creative Workflows.`,
  };
}

export type { OwnershipResolutionAction, CapabilityOverlapAssessment };
