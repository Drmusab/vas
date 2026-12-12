import type {
  AspectRatio,
  BrandPolicyRecord,
  CapabilityResult,
  CompatibilityStatus,
  ID,
  PreflightFinding,
  PreflightResult,
  TemplateCapability,
  TemplateDefinition,
  TemplateOverride,
  TemplateRightsEvaluation,
  TemplateRightsOperation,
  TemplateVariant,
  TemplateVersion,
  TemplateWorkspaceDataset,
} from './models.ts';
import { resolveEffectiveInputs, validateInputSchema } from './inputs.ts';
import { resolveDependencyGraph } from './dependencies.ts';

function aspectRatioExpected(ratio: AspectRatio): number {
  if (ratio === '16:9') return 16 / 9;
  if (ratio === '9:16') return 9 / 16;
  return 1;
}

export function validateTemplateDefinition(
  def: TemplateDefinition,
  dataset: TemplateWorkspaceDataset,
): PreflightFinding[] {
  const findings: PreflightFinding[] = [];
  if (!def.id.trim() || !def.name.trim()) {
    findings.push({
      id: `DEF-META-${def.id}`,
      category: 'reference',
      severity: 'blocking',
      code: 'DEFINITION_INVALID',
      message: `Template definition "${def.id}" requires non-empty id and name.`,
      relatedEntityIds: [def.id],
    });
  }
  const versions = dataset.versions.filter((v) => v.templateId === def.id);
  if (versions.length === 0) {
    findings.push({
      id: `DEF-NOVER-${def.id}`,
      category: 'reference',
      severity: 'blocking',
      code: 'NO_VERSIONS',
      message: `Template "${def.name}" has zero registered TemplateVersion contracts.`,
      relatedEntityIds: [def.id],
    });
  }
  if (
    def.currentPublishedVersionId &&
    !versions.some((v) => v.id === def.currentPublishedVersionId)
  ) {
    findings.push({
      id: `DEF-BADPUB-${def.id}`,
      category: 'reference',
      severity: 'blocking',
      code: 'INVALID_CURRENT_VERSION',
      message: `currentPublishedVersionId "${def.currentPublishedVersionId}" does not exist on "${def.id}".`,
      relatedEntityIds: [def.id, def.currentPublishedVersionId],
    });
  }
  return findings;
}

export function validateTemplateVersion(
  version: TemplateVersion,
  dataset: TemplateWorkspaceDataset,
): PreflightFinding[] {
  const findings: PreflightFinding[] = [...validateInputSchema(version.inputSchema)];
  const siblingVersions = dataset.versions.filter((v) => v.templateId === version.templateId);
  const byId = new Map(siblingVersions.map((v) => [v.id, v]));

  if (version.parentVersionId) {
    if (!byId.has(version.parentVersionId)) {
      findings.push({
        id: `VER-BADPAR-${version.id}`,
        category: 'reference',
        severity: 'blocking',
        code: 'INVALID_PARENT_VERSION',
        message: `Version "${version.id}" references missing parentVersionId "${version.parentVersionId}".`,
        relatedEntityIds: [version.id, version.parentVersionId],
      });
    } else {
      const seen = new Set<ID>([version.id]);
      let cur: ID | undefined = version.parentVersionId;
      while (cur) {
        if (seen.has(cur)) {
          findings.push({
            id: `VER-CYC-${version.id}`,
            category: 'reference',
            severity: 'blocking',
            code: 'VERSION_CYCLE',
            message: `Cyclic version lineage detected involving "${version.id}".`,
            relatedEntityIds: [version.id],
          });
          break;
        }
        seen.add(cur);
        cur = byId.get(cur)?.parentVersionId;
      }
    }
  }

  for (const vid of version.variantIds) {
    const variant = dataset.variants.find(
      (x) => x.id === vid && x.templateVersionId === version.id,
    );
    if (!variant) {
      findings.push({
        id: `VER-MISS-VAR-${vid}`,
        category: 'variant',
        severity: 'blocking',
        code: 'VARIANT_UNRESOLVED',
        message: `Declared variant "${vid}" on "${version.id}" could not be resolved.`,
        relatedEntityIds: [version.id, vid],
      });
    } else {
      if (variant.width <= 0 || variant.height <= 0) {
        findings.push({
          id: `VAR-DIM-${variant.id}`,
          category: 'variant',
          severity: 'blocking',
          code: 'VARIANT_INVALID_DIMENSIONS',
          message: `Variant "${variant.id}" has invalid non-positive dimensions (${variant.width}×${variant.height}).`,
          relatedEntityIds: [variant.id],
        });
      } else {
        const actual = variant.width / variant.height;
        const expected = aspectRatioExpected(variant.aspectRatio);
        if (Math.abs(actual - expected) > 0.05) {
          findings.push({
            id: `VAR-RATIO-${variant.id}`,
            category: 'variant',
            severity: 'blocking',
            code: 'VARIANT_RATIO_MISMATCH',
            message: `Variant "${variant.id}" dimensions (${variant.width}×${variant.height}) disagree with declared aspect ratio ${variant.aspectRatio}.`,
            relatedEntityIds: [variant.id],
          });
        }
      }
    }
  }

  return findings;
}

export function resolveTemplateVersion(
  templateId: ID,
  versionId: ID | undefined,
  dataset: TemplateWorkspaceDataset,
  workspaceId?: ID,
): { valid: boolean; def?: TemplateDefinition; version?: TemplateVersion; error?: string } {
  const def = dataset.definitions.find((d) => d.id === templateId);
  if (!def) return { valid: false, error: `Template "${templateId}" not found.` };
  if (workspaceId && def.workspaceId !== workspaceId) {
    return {
      valid: false,
      error: `Cross-workspace access rejected: "${templateId}" belongs to "${def.workspaceId}", not "${workspaceId}".`,
    };
  }
  const targetVerId = versionId ?? def.currentPublishedVersionId;
  const version = targetVerId
    ? dataset.versions.find((v) => v.id === targetVerId && v.templateId === def.id)
    : dataset.versions.find((v) => v.templateId === def.id);
  if (!version) {
    return {
      valid: false,
      def,
      error: `Version "${targetVerId ?? 'default'}" was not found on template "${def.id}".`,
    };
  }
  return { valid: true, def, version };
}

export function resolveTemplateVariant(
  version: TemplateVersion,
  desiredRatio: AspectRatio | undefined,
  variantId: ID | undefined,
  dataset: TemplateWorkspaceDataset,
): { variant?: TemplateVariant; findings: PreflightFinding[] } {
  const variants = dataset.variants.filter(
    (v) => v.templateVersionId === version.id && version.variantIds.includes(v.id),
  );
  if (variantId) {
    const exact = variants.find((v) => v.id === variantId);
    if (exact) return { variant: exact, findings: [] };
    return {
      findings: [
        {
          id: `VAR-NOTFOUND-${variantId}`,
          category: 'variant',
          severity: 'blocking',
          code: 'VARIANT_UNSUPPORTED',
          message: `Requested variant "${variantId}" is not supported on ${version.versionLabel}.`,
          relatedEntityIds: [version.id, variantId],
        },
      ],
    };
  }

  if (desiredRatio) {
    const matched = variants.find((v) => v.aspectRatio === desiredRatio);
    if (matched) return { variant: matched, findings: [] };
    return {
      variant: variants[0],
      findings: [
        {
          id: `VAR-RATIO-UNSUP-${version.id}-${desiredRatio}`,
          category: 'variant',
          severity: 'blocking',
          code: 'ASPECT_RATIO_UNSUPPORTED',
          message: `Template ${version.versionLabel} does not declare a ${desiredRatio} adaptive variant (supported: ${variants.map((v) => v.aspectRatio).join(', ') || 'none'}). Auto-cropping is prohibited.`,
          relatedEntityIds: [version.id],
          suggestedResolution: `Prepare a Studio adaptation proposal for ${desiredRatio} or select a supported variant.`,
        },
      ],
    };
  }

  return { variant: variants[0], findings: [] };
}

export function evaluateBrandConstraints(
  version: TemplateVersion,
  variant: TemplateVariant | undefined,
  dataset: TemplateWorkspaceDataset,
): { policy?: BrandPolicyRecord; findings: PreflightFinding[] } {
  if (!version.brandPolicyRef) return { findings: [] };
  const ref = version.brandPolicyRef;
  const policy = dataset.brandPolicies.find(
    (p) => p.id === ref.entityId && p.revisionId === ref.revisionId,
  );
  const findings: PreflightFinding[] = [];

  if (!policy || policy.status === 'missing') {
    findings.push({
      id: `BRD-MISS-${ref.entityId}`,
      category: 'brand',
      severity: 'blocking',
      code: 'BRAND_POLICY_MISSING',
      message: `Referenced Brand Policy "${ref.entityId}@${ref.revisionId}" is missing; brand restrictions remain active and cannot be silently disabled.`,
      relatedEntityIds: [version.id, ref.entityId],
      suggestedResolution: 'Restore or re-bind an active canonical Brand Policy reference.',
    });
    return { policy, findings };
  }

  if (policy.status === 'stale') {
    findings.push({
      id: `BRD-STALE-${policy.id}`,
      category: 'brand',
      severity: 'warning',
      code: 'BRAND_POLICY_STALE',
      message: `Brand Policy "${policy.name}" (${policy.revisionId}) is stale relative to newer workspace brand guidelines.`,
      relatedEntityIds: [version.id, policy.id],
    });
  }

  if (
    variant &&
    policy.approvedAspectRatios.length > 0 &&
    !policy.approvedAspectRatios.includes(variant.aspectRatio)
  ) {
    findings.push({
      id: `BRD-VAR-${variant.id}`,
      category: 'brand',
      severity: 'blocking',
      code: 'BRAND_VARIANT_DISALLOWED',
      message: `Aspect ratio ${variant.aspectRatio} is not approved under Brand Policy "${policy.name}".`,
      relatedEntityIds: [variant.id, policy.id],
    });
  }

  return { policy, findings };
}

export function evaluateRightsContext(params: {
  version: TemplateVersion;
  operation: TemplateRightsOperation;
  dataset: TemplateWorkspaceDataset;
}): TemplateRightsEvaluation {
  const { version, operation, dataset } = params;
  const notice =
    'Frontend fixture rights evaluation only — not independent legal verification or final Readiness authorization.';
  const depGraph = resolveDependencyGraph(version.id, dataset);
  const dependencyBlockers: string[] = [];

  for (const item of depGraph.items) {
    if (item.status === 'restricted') {
      dependencyBlockers.push(item.reason);
    }
    if (
      (operation === 'source-package-export' ||
        operation === 'third-party-redistribution' ||
        operation === 'product-bundling') &&
      (item.dependency.redistributionRights === 'restricted' ||
        item.dependency.redistributionRights === 'unknown')
    ) {
      dependencyBlockers.push(
        `Dependency "${item.dependency.requirement.displayName}" has "${item.dependency.redistributionRights}" redistribution rights (never assume redistribution eligibility).`,
      );
    }
  }

  if (!version.licenseRef) {
    return {
      operation,
      status: operation === 'preview' ? 'documented' : 'unknown',
      reasons: ['No license record attached to this template version.'],
      dependencyBlockers,
      notice,
    };
  }

  const lic = dataset.licenses.find(
    (l) => l.id === version.licenseRef!.entityId && l.revisionId === version.licenseRef!.revisionId,
  );
  if (!lic) {
    return {
      operation,
      status: 'unknown',
      reasons: [`Referenced license "${version.licenseRef.entityId}" could not be resolved.`],
      dependencyBlockers,
      notice,
    };
  }

  const today = dataset.clockIso.slice(0, 10);
  if (lic.expiresAt && lic.expiresAt.slice(0, 10) < today) {
    return {
      operation,
      status: 'expired',
      reasons: [`Template license "${lic.licenseType}" expired on ${lic.expiresAt}.`],
      dependencyBlockers,
      licenseId: lic.id,
      proofRef: lic.proofRef,
      notice,
    };
  }

  if (lic.restrictedOperations.includes(operation)) {
    return {
      operation,
      status: 'restricted',
      reasons: [
        `Operation "${operation}" is explicitly restricted under "${lic.licenseType}" (${lic.notes}).`,
      ],
      dependencyBlockers,
      licenseId: lic.id,
      proofRef: lic.proofRef,
      notice,
    };
  }

  if (dependencyBlockers.length > 0 && operation !== 'preview') {
    return {
      operation,
      status: 'restricted',
      reasons: [
        `Template license "${lic.licenseType}" does not override dependency rights restrictions.`,
      ],
      dependencyBlockers,
      licenseId: lic.id,
      proofRef: lic.proofRef,
      notice,
    };
  }

  if (lic.documentationOnly) {
    return {
      operation,
      status: 'documented',
      reasons: [
        `License "${lic.licenseType}" is documented on file, but "${operation}" still requires human review.`,
      ],
      dependencyBlockers,
      licenseId: lic.id,
      proofRef: lic.proofRef,
      notice,
    };
  }

  if (lic.allowedOperations.includes(operation)) {
    return {
      operation,
      status: 'allowed',
      reasons: [`"${operation}" is covered by fixture license "${lic.licenseType}".`],
      dependencyBlockers,
      licenseId: lic.id,
      proofRef: lic.proofRef,
      notice,
    };
  }

  return {
    operation,
    status: 'requires-review',
    reasons: [
      `Operation "${operation}" is not explicitly granted by "${lic.licenseType}" — treat as requiring review.`,
    ],
    dependencyBlockers,
    licenseId: lic.id,
    proofRef: lic.proofRef,
    notice,
  };
}

export function evaluateRuntimeCapabilities(
  def: TemplateDefinition,
  version: TemplateVersion,
  dataset: TemplateWorkspaceDataset,
  findings: PreflightFinding[],
): CapabilityResult[] {
  const rt = dataset.inventory.supportedRuntimes[version.engine];
  const depGraph = resolveDependencyGraph(version.id, dataset);
  const hasBlockingDep = depGraph.missingRequiredCount > 0 || depGraph.cycle.hasCycle;
  const hasBlockingInput = findings.some(
    (f) => f.category === 'input' && f.severity === 'blocking',
  );
  const hasBlockingBrand = findings.some(
    (f) => f.category === 'brand' && f.severity === 'blocking',
  );
  const hasBlockingVariant = findings.some(
    (f) => f.category === 'variant' && f.severity === 'blocking',
  );
  const hasBlockingLicense = findings.some(
    (f) => f.category === 'license' && f.severity === 'blocking',
  );

  const isExternalEngine = version.engine !== 'vas-native';
  const isPresetOrProject =
    def.artifactKind === 'preset-reference' ||
    def.artifactKind === 'project-template-reference' ||
    def.artifactKind === 'brand-package';

  const idsFor = (cats: PreflightFinding['category'][]) =>
    findings.filter((f) => cats.includes(f.category)).map((f) => f.id);

  // 1. Catalog
  const catalog: CapabilityResult = {
    capability: 'catalog',
    status: 'compatible',
    basis: 'local-validation',
    findingIds: [],
  };

  // 2. Preview (Poster availability != runtime execution!)
  const preview: CapabilityResult = {
    capability: 'preview',
    status: version.previewPresentation === 'unavailable' ? 'unsupported' : 'compatible',
    basis: 'fixture',
    findingIds: [],
  };

  // 3. Configure
  let configureStatus: CompatibilityStatus;
  if (isExternalEngine) {
    configureStatus = rt?.available ? 'not-verified' : 'unsupported';
  } else if (hasBlockingInput || hasBlockingBrand) {
    configureStatus = 'requires-dependencies';
  } else {
    configureStatus = 'compatible';
  }
  const configure: CapabilityResult = {
    capability: 'configure',
    status: configureStatus,
    basis: isExternalEngine ? 'unavailable' : 'local-validation',
    findingIds: idsFor(['input', 'brand', 'runtime']),
  };

  // 4. Edit (Always Studio 03L / owner authoring — unavailable for external packages!)
  const edit: CapabilityResult = {
    capability: 'edit',
    status: isExternalEngine ? 'unsupported' : rt?.verified ? 'compatible' : 'not-verified',
    basis: isExternalEngine ? 'unavailable' : 'fixture',
    findingIds: idsFor(['runtime']),
  };

  // 5. Instantiate
  let instantiateStatus: CompatibilityStatus;
  if (isExternalEngine || !rt?.available) {
    instantiateStatus = 'unsupported';
  } else if (isPresetOrProject) {
    instantiateStatus = 'unsupported';
  } else if (
    hasBlockingDep ||
    hasBlockingInput ||
    hasBlockingBrand ||
    hasBlockingVariant ||
    hasBlockingLicense
  ) {
    instantiateStatus = 'requires-dependencies';
  } else if (!rt.verified) {
    instantiateStatus = 'not-verified';
  } else {
    instantiateStatus = 'compatible';
  }
  const instantiate: CapabilityResult = {
    capability: 'instantiate',
    status: instantiateStatus,
    basis: isExternalEngine ? 'unavailable' : 'local-validation',
    findingIds: findings.filter((f) => f.severity === 'blocking').map((f) => f.id),
  };

  // 6. Render (Real rendering is unavailable in frontend-only checkout; external always unsupported)
  const render: CapabilityResult = {
    capability: 'render',
    status: isExternalEngine ? 'unsupported' : 'not-verified',
    basis: 'unavailable',
    findingIds: idsFor(['runtime', 'dependency']),
  };

  // 7. Export (Manifest export vs source package export)
  const exportEval = evaluateRightsContext({
    version,
    operation: 'source-package-export',
    dataset,
  });
  const exportCap: CapabilityResult = {
    capability: 'export',
    status:
      exportEval.status === 'allowed'
        ? 'compatible'
        : exportEval.status === 'restricted' || exportEval.status === 'expired'
          ? 'unsupported'
          : 'not-verified',
    basis: 'local-validation',
    findingIds: idsFor(['license', 'dependency']),
  };

  return [catalog, preview, configure, edit, instantiate, render, exportCap];
}

export function evaluateCompatibility(params: {
  templateId: ID;
  versionId?: ID;
  variantId?: ID;
  projectId: ID;
  overrides?: readonly TemplateOverride[];
  intendedOperation?: TemplateCapability;
  dataset: TemplateWorkspaceDataset;
  workspaceId: ID;
}): PreflightResult {
  const {
    templateId,
    versionId,
    variantId,
    projectId,
    overrides = [],
    intendedOperation = 'instantiate',
    dataset,
    workspaceId,
  } = params;

  const resolved = resolveTemplateVersion(templateId, versionId, dataset, workspaceId);
  const findings: PreflightFinding[] = [];
  const passedChecks: string[] = [];

  if (!resolved.valid || !resolved.def || !resolved.version) {
    findings.push({
      id: `PRE-RES-${templateId}`,
      category: 'reference',
      severity: 'blocking',
      code: 'TEMPLATE_UNRESOLVED',
      message: resolved.error ?? 'Template or version could not be resolved.',
      relatedEntityIds: [templateId],
    });
    return {
      receiptId: `PF-ERR-${templateId}`,
      templateId,
      versionId: versionId ?? '',
      projectId,
      intendedOperation,
      capabilities: [],
      findings,
      passedChecks,
      blockingCount: 1,
      warningCount: 0,
      canInstantiate: false,
      canHandoff: false,
      evaluatedAt: dataset.clockIso,
    };
  }

  const { def, version } = resolved;
  const project = dataset.projects.find((p) => p.id === projectId && p.workspaceId === workspaceId);

  findings.push(...validateTemplateDefinition(def, dataset));
  findings.push(...validateTemplateVersion(version, dataset));

  if (version.lifecycle === 'deprecated') {
    findings.push({
      id: `LIFE-DEP-${version.id}`,
      category: 'reference',
      severity: 'warning',
      code: 'VERSION_DEPRECATED',
      message: `Template version ${version.versionLabel} is deprecated — existing pinned instances remain intact, but new usage is discouraged.`,
      relatedEntityIds: [version.id],
      suggestedResolution: 'Select the latest published version for new Studio instances.',
    });
  } else if (version.lifecycle === 'archived') {
    findings.push({
      id: `LIFE-ARC-${version.id}`,
      category: 'reference',
      severity: 'blocking',
      code: 'VERSION_ARCHIVED',
      message: `Template version ${version.versionLabel} is archived and cannot create new instances.`,
      relatedEntityIds: [version.id],
    });
  } else if (version.lifecycle === 'draft') {
    findings.push({
      id: `LIFE-DRF-${version.id}`,
      category: 'reference',
      severity: 'warning',
      code: 'VERSION_DRAFT',
      message: `Version ${version.versionLabel} is an unpublished draft; publish before production handoff.`,
      relatedEntityIds: [version.id],
    });
  }

  // Runtime check
  const rt = dataset.inventory.supportedRuntimes[version.engine];
  if (!rt || !rt.available) {
    findings.push({
      id: `RT-UNSUP-${version.id}`,
      category: 'runtime',
      severity: 'blocking',
      code: 'RUNTIME_UNSUPPORTED',
      message: `Engine "${version.engine}" has no verified runtime adapter in VAS frontend (poster/catalog preview only).`,
      relatedEntityIds: [version.id],
      suggestedResolution: 'Keep as reference catalog entry or recreate natively in Studio 03L.',
    });
  } else if (!rt.verified) {
    findings.push({
      id: `RT-UNVER-${version.id}`,
      category: 'runtime',
      severity: 'warning',
      code: 'RUNTIME_NOT_VERIFIED',
      message: `Engine "${version.engine}" support is declared via local fixtures only (not live-verified).`,
      relatedEntityIds: [version.id],
    });
  } else {
    passedChecks.push(`Fixture runtime profile declared for ${version.engine} (${rt.version}).`);
  }

  // Variant check
  const variantRes = resolveTemplateVariant(
    version,
    variantId ? undefined : project?.targetAspectRatio,
    variantId,
    dataset,
  );
  findings.push(...variantRes.findings);
  if (variantRes.variant && variantRes.findings.length === 0) {
    passedChecks.push(
      `Variant ${variantRes.variant.aspectRatio} (${variantRes.variant.width}×${variantRes.variant.height}) supported.`,
    );
  }

  // Brand Policy check
  const brandRes = evaluateBrandConstraints(version, variantRes.variant, dataset);
  findings.push(...brandRes.findings);
  if (brandRes.policy && brandRes.findings.length === 0) {
    passedChecks.push(
      `Brand Policy "${brandRes.policy.name}" (${brandRes.policy.revisionId}) verified.`,
    );
  }

  // Typed inputs + Brand locks check
  const inputsRes = resolveEffectiveInputs({
    version,
    variant: variantRes.variant,
    brandPolicy: brandRes.policy,
    overrides,
    workspaceId,
    inventory: dataset.inventory,
  });
  findings.push(...inputsRes.findings);
  if (inputsRes.valid) {
    passedChecks.push(
      `Typed input schema (${version.inputSchema.length} field(s)) validated cleanly.`,
    );
  }

  // Dependencies + Cycle check
  const depGraph = resolveDependencyGraph(version.id, dataset);
  if (depGraph.cycle.hasCycle) {
    findings.push({
      id: `DEP-CYC-${version.id}`,
      category: 'dependency',
      severity: 'blocking',
      code: 'DEPENDENCY_CYCLE',
      message: `Cyclic nested-template dependency detected: ${depGraph.cycle.cyclePath.join(' → ')}.`,
      relatedEntityIds: depGraph.cycle.cyclePath,
    });
  }
  for (const item of depGraph.items) {
    if (item.status !== 'available') {
      findings.push({
        id: `DEP-${item.dependency.id}`,
        category:
          item.dependency.requirement.kind === 'asset'
            ? 'asset'
            : item.dependency.requirement.kind === 'runtime'
              ? 'runtime'
              : 'dependency',
        severity: item.dependency.required ? 'blocking' : 'warning',
        code: `DEPENDENCY_${item.status.toUpperCase()}`,
        message: item.reason,
        relatedEntityIds: [version.id, item.dependency.id],
        suggestedResolution: item.dependency.approvedAlternativeLabel
          ? `Review approved alternative: ${item.dependency.approvedAlternativeLabel}.`
          : 'Inspect Dependency Inspector to resolve or replace requirement.',
      });
    }
  }
  if (depGraph.missingRequiredCount === 0 && !depGraph.cycle.hasCycle) {
    passedChecks.push(
      `All ${depGraph.items.filter((i) => i.dependency.required).length} required dependencies resolved.`,
    );
  }

  // Rights check for project/commercial use
  const rightsOp: TemplateRightsOperation = project?.commercialUse
    ? 'commercial-production'
    : 'project-use';
  const rightsEval = evaluateRightsContext({ version, operation: rightsOp, dataset });
  if (rightsEval.status === 'restricted' || rightsEval.status === 'expired') {
    findings.push({
      id: `RGT-BLK-${version.id}`,
      category: 'license',
      severity: 'blocking',
      code: `RIGHTS_${rightsEval.status.toUpperCase()}`,
      message: rightsEval.reasons[0] ?? `Rights status is ${rightsEval.status} for ${rightsOp}.`,
      relatedEntityIds: [version.id],
    });
  } else if (rightsEval.status !== 'allowed') {
    findings.push({
      id: `RGT-WARN-${version.id}`,
      category: 'license',
      severity: 'warning',
      code: `RIGHTS_${rightsEval.status.toUpperCase()}`,
      message: rightsEval.reasons[0] ?? `Rights require review (${rightsEval.status}).`,
      relatedEntityIds: [version.id],
    });
  } else {
    passedChecks.push(`Contextual rights allowed for "${rightsOp}" (fixture policy).`);
  }

  const capabilities = evaluateRuntimeCapabilities(def, version, dataset, findings);
  const blockingCount = findings.filter((f) => f.severity === 'blocking').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const instantiateCap = capabilities.find((c) => c.capability === 'instantiate');
  const canInstantiate = blockingCount === 0 && instantiateCap?.status === 'compatible';

  return {
    receiptId: `PF-${version.id}-${projectId}`,
    templateId: def.id,
    versionId: version.id,
    variantId: variantRes.variant?.id,
    projectId,
    intendedOperation,
    capabilities,
    findings,
    passedChecks,
    blockingCount,
    warningCount,
    canInstantiate,
    canHandoff: canInstantiate,
    evaluatedAt: dataset.clockIso,
  };
}

export const buildPreflightResult = evaluateCompatibility;
