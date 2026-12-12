import type {
  ID,
  InputMigrationMapping,
  MigrationReceipt,
  MigrationStatus,
  PreflightFinding,
  SchemaChangeItem,
  TemplateInstance,
  TemplateMigrationPlan,
  TemplateOverride,
  TemplateVersion,
  TemplateWorkspaceDataset,
} from './models.ts';
import { evaluateCompatibility } from './compatibility.ts';

export function classifySchemaChanges(
  source: TemplateVersion,
  target: TemplateVersion,
  dataset: TemplateWorkspaceDataset,
): SchemaChangeItem[] {
  const changes: SchemaChangeItem[] = [];
  const srcByKey = new Map(source.inputSchema.map((f) => [f.key, f]));
  const tgtByKey = new Map(target.inputSchema.map((f) => [f.key, f]));

  for (const [key, srcField] of srcByKey.entries()) {
    const tgtField = tgtByKey.get(key);
    if (!tgtField) {
      changes.push({
        key,
        classification: 'input-removed',
        breaking: true,
        summary: `Input "${srcField.label}" (${key}) was removed in ${target.versionLabel}; explicit mapping or approved discard required.`,
      });
      continue;
    }
    if (srcField.type !== tgtField.type) {
      changes.push({
        key,
        classification: 'type-changed',
        breaking: true,
        summary: `Input "${key}" changed type from "${srcField.type}" to "${tgtField.type}".`,
      });
    }
    if (!srcField.required && tgtField.required) {
      changes.push({
        key,
        classification: 'became-required',
        breaking: true,
        summary: `Input "${tgtField.label}" (${key}) became required in ${target.versionLabel}.`,
      });
    }
    if (
      (srcField.editable && !tgtField.editable) ||
      (!srcField.lockedByBrand && tgtField.lockedByBrand)
    ) {
      changes.push({
        key,
        classification: 'became-locked',
        breaking: true,
        summary: `Input "${tgtField.label}" (${key}) became brand-locked / non-editable.`,
      });
    }
    if (
      srcField.type === 'text' &&
      tgtField.type === 'text' &&
      tgtField.maxLength !== undefined &&
      (srcField.maxLength === undefined || tgtField.maxLength < srcField.maxLength)
    ) {
      changes.push({
        key,
        classification: 'constraint-tightened',
        breaking: true,
        summary: `Max length on "${key}" tightened to ${tgtField.maxLength} characters.`,
      });
    }
    if (JSON.stringify(srcField.defaultValue) !== JSON.stringify(tgtField.defaultValue)) {
      changes.push({
        key,
        classification: 'default-changed',
        breaking: false,
        summary: `Default value for "${key}" changed in ${target.versionLabel}.`,
      });
    }
  }

  for (const [key, tgtField] of tgtByKey.entries()) {
    if (!srcByKey.has(key)) {
      changes.push({
        key,
        classification: 'input-added',
        breaking: tgtField.required && tgtField.defaultValue === undefined,
        summary: `New ${tgtField.required ? 'required' : 'optional'} input "${tgtField.label}" (${key}) added in ${target.versionLabel}.`,
      });
    }
  }

  // Variant removals
  const srcRatios = new Set(
    dataset.variants.filter((v) => source.variantIds.includes(v.id)).map((v) => v.aspectRatio),
  );
  const tgtRatios = new Set(
    dataset.variants.filter((v) => target.variantIds.includes(v.id)).map((v) => v.aspectRatio),
  );
  for (const ratio of srcRatios) {
    if (!tgtRatios.has(ratio)) {
      changes.push({
        key: `variant:${ratio}`,
        classification: 'variant-removed',
        breaking: true,
        summary: `Aspect ratio variant ${ratio} is no longer supported in ${target.versionLabel}.`,
      });
    }
  }

  // Added dependencies
  const srcDepIds = new Set(source.dependencyIds);
  for (const depId of target.dependencyIds) {
    if (!srcDepIds.has(depId)) {
      const dep = dataset.dependencies.find((d) => d.id === depId);
      changes.push({
        key: `dep:${depId}`,
        classification: 'dependency-added',
        breaking: Boolean(dep?.required),
        summary: `Added dependency "${dep?.requirement.displayName ?? depId}" in ${target.versionLabel}.`,
      });
    }
  }

  if (
    source.brandPolicyRef?.entityId !== target.brandPolicyRef?.entityId ||
    source.brandPolicyRef?.revisionId !== target.brandPolicyRef?.revisionId
  ) {
    changes.push({
      key: 'brand-policy',
      classification: 'brand-changed',
      breaking: false,
      summary: `Brand Policy reference changed (${source.brandPolicyRef?.revisionId ?? 'none'} → ${target.brandPolicyRef?.revisionId ?? 'none'}).`,
    });
  }

  if (
    source.licenseRef?.entityId !== target.licenseRef?.entityId ||
    source.licenseRef?.revisionId !== target.licenseRef?.revisionId
  ) {
    changes.push({
      key: 'license',
      classification: 'license-changed',
      breaking: false,
      summary: `License reference changed (${source.licenseRef?.revisionId ?? 'none'} → ${target.licenseRef?.revisionId ?? 'none'}).`,
    });
  }

  return changes;
}

export function compareTemplateVersions(
  sourceVersionId: ID,
  targetVersionId: ID,
  dataset: TemplateWorkspaceDataset,
) {
  const source = dataset.versions.find((v) => v.id === sourceVersionId);
  const target = dataset.versions.find((v) => v.id === targetVersionId);
  if (!source || !target) {
    return { valid: false, changes: [] as SchemaChangeItem[], breakingCount: 0 };
  }
  const changes = classifySchemaChanges(source, target, dataset);
  return {
    valid: true,
    source,
    target,
    changes,
    breakingCount: changes.filter((c) => c.breaking).length,
  };
}

export function buildMigrationPlan(params: {
  id: ID;
  instance: TemplateInstance;
  targetVersionId: ID;
  customMappings?: readonly InputMigrationMapping[];
  dataset: TemplateWorkspaceDataset;
}): TemplateMigrationPlan {
  const { id, instance, targetVersionId, customMappings = [], dataset } = params;
  const source = dataset.versions.find((v) => v.id === instance.pinnedVersionId);
  const target = dataset.versions.find(
    (v) => v.id === targetVersionId && v.templateId === instance.templateId,
  );

  if (!source || !target) {
    return {
      id,
      instanceId: instance.id,
      sourceInstanceRevision: instance.revision,
      sourceVersionId: instance.pinnedVersionId,
      targetVersionId,
      projectId: instance.projectId,
      dependencyInventoryRevision: dataset.inventory.revision,
      schemaChanges: [],
      mappings: [],
      proposedOverrides: [],
      unresolvedInputKeys: [],
      findings: [
        {
          id: `MIG-MISS-${targetVersionId}`,
          category: 'reference',
          severity: 'blocking',
          code: 'MIGRATION_VERSION_MISSING',
          message: 'Source or target TemplateVersion could not be resolved.',
          relatedEntityIds: [instance.id, targetVersionId],
        },
      ],
      status: 'blocked',
      stale: false,
      staleReasons: [],
    };
  }

  const schemaChanges = classifySchemaChanges(source, target, dataset);
  const tgtByKey = new Map(target.inputSchema.map((f) => [f.key, f]));
  const customBySource = new Map(
    customMappings.filter((m) => m.sourceKey).map((m) => [m.sourceKey!, m]),
  );
  const customByTarget = new Map(
    customMappings.filter((m) => m.targetKey).map((m) => [m.targetKey!, m]),
  );

  const mappings: InputMigrationMapping[] = [];
  const proposedOverrides: TemplateOverride[] = [];
  const unresolvedInputKeys: string[] = [];
  const findings: PreflightFinding[] = [];

  // Map existing instance overrides without silently dropping or inferring renames!
  for (const ovr of instance.overrides) {
    const explicit = customBySource.get(ovr.key);
    const sameTarget = tgtByKey.get(ovr.key);

    if (explicit) {
      mappings.push(explicit);
      if (explicit.action === 'rename' && explicit.targetKey) {
        const destField = tgtByKey.get(explicit.targetKey);
        if (destField && destField.type === ovr.type) {
          proposedOverrides.push({ ...ovr, key: explicit.targetKey } as TemplateOverride);
        } else {
          unresolvedInputKeys.push(ovr.key);
          findings.push({
            id: `MIG-REN-BAD-${ovr.key}`,
            category: 'input',
            severity: 'blocking',
            code: 'MIGRATION_RENAME_INCOMPATIBLE',
            message: `Mapped target "${explicit.targetKey}" is missing or type-incompatible with "${ovr.key}".`,
            relatedEntityIds: [ovr.key, explicit.targetKey],
          });
        }
      } else if (explicit.action === 'discard-with-approval') {
        findings.push({
          id: `MIG-DISC-${ovr.key}`,
          category: 'input',
          severity: 'warning',
          code: 'CUSTOMIZATION_DISCARD_APPROVED',
          message: `User approved discarding customized value for removed/locked input "${ovr.key}".`,
          relatedEntityIds: [ovr.key],
        });
      } else if (explicit.action === 'preserve' && sameTarget && sameTarget.type === ovr.type) {
        proposedOverrides.push(ovr);
      }
      continue;
    }

    if (!sameTarget) {
      // Removed customized input -> NEVER drop silently or auto-infer rename!
      unresolvedInputKeys.push(ovr.key);
      mappings.push({
        sourceKey: ovr.key,
        action: 'request-value',
        rationale: `Customized input "${ovr.key}" was removed in ${target.versionLabel}. Explicitly map to a new key or approve discard.`,
      });
      findings.push({
        id: `MIG-REM-${ovr.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'REMOVED_CUSTOMIZED_INPUT',
        message: `Customized input "${ovr.key}" does not exist in ${target.versionLabel}. No automatic rename equivalence is inferred.`,
        relatedEntityIds: [instance.id, ovr.key],
        suggestedResolution:
          'Map explicitly to a compatible new key or approve discarding the value.',
      });
    } else if (sameTarget.type !== ovr.type) {
      unresolvedInputKeys.push(ovr.key);
      mappings.push({
        sourceKey: ovr.key,
        targetKey: ovr.key,
        action: 'request-value',
        rationale: `Type changed (${ovr.type} → ${sameTarget.type}); automatic coercion is prohibited.`,
      });
      findings.push({
        id: `MIG-TYPE-${ovr.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'INCOMPATIBLE_TYPE_CHANGE',
        message: `Input "${ovr.key}" changed type from "${ovr.type}" to "${sameTarget.type}" and cannot be converted automatically.`,
        relatedEntityIds: [ovr.key],
      });
    } else if (!sameTarget.editable || sameTarget.lockedByBrand) {
      unresolvedInputKeys.push(ovr.key);
      mappings.push({
        sourceKey: ovr.key,
        targetKey: ovr.key,
        action: 'request-value',
        rationale: `Property "${ovr.key}" is newly locked in ${target.versionLabel}; explicit discard approval required.`,
      });
      findings.push({
        id: `MIG-LOCK-${ovr.key}`,
        category: 'brand',
        severity: 'blocking',
        code: 'NEWLY_LOCKED_PROPERTY',
        message: `Customized input "${ovr.key}" is now locked in ${target.versionLabel}; migration cannot bypass brand lock.`,
        relatedEntityIds: [ovr.key],
      });
    } else {
      mappings.push({
        sourceKey: ovr.key,
        targetKey: ovr.key,
        action: 'preserve',
        rationale: `Compatible input "${ovr.key}" preserved cleanly.`,
      });
      proposedOverrides.push(ovr);
    }
  }

  // Check newly added required inputs without defaults
  for (const field of target.inputSchema) {
    const alreadyMapped = proposedOverrides.some((o) => o.key === field.key);
    if (!alreadyMapped && field.required && field.defaultValue === undefined) {
      const explicitTarget = customByTarget.get(field.key);
      if (
        explicitTarget &&
        explicitTarget.providedValue !== undefined &&
        (field.type === 'text' ||
          field.type === 'number' ||
          field.type === 'boolean' ||
          field.type === 'color' ||
          field.type === 'enum')
      ) {
        mappings.push(explicitTarget);
        proposedOverrides.push({
          key: field.key,
          type: field.type,
          value: explicitTarget.providedValue,
        } as TemplateOverride);
      } else {
        unresolvedInputKeys.push(field.key);
        mappings.push({
          targetKey: field.key,
          action: 'request-value',
          rationale: `New required input "${field.label}" (${field.key}) needs an explicit value.`,
        });
        findings.push({
          id: `MIG-NEWREQ-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'NEW_REQUIRED_INPUT_UNRESOLVED',
          message: `New required input "${field.label}" (${field.key}) has no default and must be supplied before migration.`,
          relatedEntityIds: [field.key],
        });
      }
    }
  }

  // Match variant by aspect ratio
  const sourceVariant = dataset.variants.find((v) => v.id === instance.variantId);
  const targetVariants = dataset.variants.filter((v) => target.variantIds.includes(v.id));
  const matchedTargetVariant = sourceVariant
    ? targetVariants.find((v) => v.aspectRatio === sourceVariant.aspectRatio)
    : targetVariants[0];

  if (sourceVariant && !matchedTargetVariant) {
    findings.push({
      id: `MIG-VAR-LOST-${sourceVariant.aspectRatio}`,
      category: 'variant',
      severity: 'blocking',
      code: 'TARGET_VARIANT_REMOVED',
      message: `Instance uses ${sourceVariant.aspectRatio}, which is removed in ${target.versionLabel}.`,
      relatedEntityIds: [instance.id, sourceVariant.id],
    });
  }

  // Run full target preflight with proposed overrides
  const preflight = evaluateCompatibility({
    templateId: instance.templateId,
    versionId: target.id,
    variantId: matchedTargetVariant?.id,
    projectId: instance.projectId,
    overrides: proposedOverrides,
    intendedOperation: 'instantiate',
    dataset,
    workspaceId: instance.workspaceId,
  });
  findings.push(...preflight.findings);

  const hasBlocking =
    findings.some((f) => f.severity === 'blocking') || unresolvedInputKeys.length > 0;
  const hasReviewNeeded =
    !hasBlocking &&
    (findings.some((f) => f.severity === 'warning') ||
      schemaChanges.some((c) => c.breaking) ||
      mappings.some((m) => m.action === 'rename' || m.action === 'discard-with-approval'));

  const status: MigrationStatus = hasBlocking
    ? 'blocked'
    : hasReviewNeeded
      ? 'requires-review'
      : 'ready';

  return {
    id,
    instanceId: instance.id,
    sourceInstanceRevision: instance.revision,
    sourceVersionId: instance.pinnedVersionId,
    targetVersionId: target.id,
    targetVariantId: matchedTargetVariant?.id,
    projectId: instance.projectId,
    dependencyInventoryRevision: dataset.inventory.revision,
    brandPolicyRevision: target.brandPolicyRef?.revisionId,
    licenseRevision: target.licenseRef?.revisionId,
    schemaChanges,
    mappings,
    proposedOverrides,
    unresolvedInputKeys,
    findings,
    status,
    stale: false,
    staleReasons: [],
  };
}

/**
 * Re-checks material state before applying a migration plan (Scenario I — Stale Upgrade Preview).
 */
export function validateMigrationPlan(
  plan: TemplateMigrationPlan,
  dataset: TemplateWorkspaceDataset,
): { valid: boolean; stale: boolean; staleReasons: string[]; blockingErrors: string[] } {
  const staleReasons: string[] = [];
  const blockingErrors: string[] = [];

  const liveInstance = dataset.instances.find((i) => i.id === plan.instanceId);
  if (!liveInstance) {
    blockingErrors.push(`Instance "${plan.instanceId}" no longer exists.`);
    return { valid: false, stale: true, staleReasons: ['Instance removed.'], blockingErrors };
  }

  if (liveInstance.revision !== plan.sourceInstanceRevision) {
    staleReasons.push(
      `Instance revision changed (${plan.sourceInstanceRevision} → ${liveInstance.revision}) after migration preview was generated.`,
    );
  }
  if (liveInstance.pinnedVersionId !== plan.sourceVersionId) {
    staleReasons.push(
      `Instance pinned version changed (${plan.sourceVersionId} → ${liveInstance.pinnedVersionId}).`,
    );
  }
  if (dataset.inventory.revision !== plan.dependencyInventoryRevision) {
    staleReasons.push(
      `Dependency inventory revision changed (${plan.dependencyInventoryRevision} → ${dataset.inventory.revision}).`,
    );
  }

  const targetVer = dataset.versions.find((v) => v.id === plan.targetVersionId);
  if (!targetVer) {
    blockingErrors.push(`Target version "${plan.targetVersionId}" is unavailable.`);
  } else {
    if (targetVer.brandPolicyRef?.revisionId !== plan.brandPolicyRevision) {
      staleReasons.push('Target Brand Policy revision changed since preview.');
    }
    if (targetVer.licenseRef?.revisionId !== plan.licenseRevision) {
      staleReasons.push('Target License revision changed since preview.');
    }
  }

  if (plan.status === 'blocked' || plan.unresolvedInputKeys.length > 0) {
    blockingErrors.push(
      `Migration plan has unresolved inputs (${plan.unresolvedInputKeys.join(', ') || 'see blocking findings'}).`,
    );
  }

  const stale = staleReasons.length > 0;
  return {
    valid: !stale && blockingErrors.length === 0,
    stale,
    staleReasons,
    blockingErrors,
  };
}

export function applyLocalMigration(params: {
  plan: TemplateMigrationPlan;
  rationale: string;
  receiptId: ID;
  dataset: TemplateWorkspaceDataset;
}): {
  applied: boolean;
  updatedInstance?: TemplateInstance;
  receipt?: MigrationReceipt;
  errors: string[];
} {
  const { plan, rationale, receiptId, dataset } = params;
  const check = validateMigrationPlan(plan, dataset);
  if (!check.valid) {
    return {
      applied: false,
      errors: [...check.staleReasons, ...check.blockingErrors],
    };
  }

  const liveInstance = dataset.instances.find((i) => i.id === plan.instanceId)!;
  const updatedInstance: TemplateInstance = {
    ...liveInstance,
    pinnedVersionId: plan.targetVersionId,
    variantId: plan.targetVariantId ?? liveInstance.variantId,
    overrides: plan.proposedOverrides.map((o) => ({ ...o })),
    revision: liveInstance.revision + 1,
    updatedAt: dataset.clockIso,
  };

  const receipt: MigrationReceipt = {
    id: receiptId,
    planId: plan.id,
    instanceId: liveInstance.id,
    previousVersionId: plan.sourceVersionId,
    targetVersionId: plan.targetVersionId,
    preservedKeys: plan.mappings
      .filter((m) => m.action === 'preserve' && m.targetKey)
      .map((m) => m.targetKey!),
    remappedKeys: plan.mappings
      .filter((m) => m.action === 'rename' && m.sourceKey && m.targetKey)
      .map((m) => `${m.sourceKey}→${m.targetKey}`),
    approvedDiscardedKeys: plan.mappings
      .filter((m) => m.action === 'discard-with-approval' && m.sourceKey)
      .map((m) => m.sourceKey!),
    findingCodes: plan.findings.map((f) => f.code),
    rationale: rationale.trim() || 'User-confirmed local migration preview.',
    timestamp: dataset.clockIso,
    simulated: true,
  };

  return { applied: true, updatedInstance, receipt, errors: [] };
}

export function resolveInstanceUsage(
  templateId: ID,
  dataset: TemplateWorkspaceDataset,
  workspaceId?: ID,
) {
  const instances = dataset.instances.filter(
    (i) => i.templateId === templateId && (!workspaceId || i.workspaceId === workspaceId),
  );
  const planned = dataset.plannedUsages.filter(
    (p) => p.templateId === templateId && (!workspaceId || p.workspaceId === workspaceId),
  );
  const detached = dataset.detachedCompositions.filter(
    (d) => d.originTemplateId === templateId && (!workspaceId || d.workspaceId === workspaceId),
  );
  return { instances, planned, detached };
}

export function calculateInstanceImpact(
  templateId: ID,
  dataset: TemplateWorkspaceDataset,
  workspaceId?: ID,
) {
  const def = dataset.definitions.find((d) => d.id === templateId);
  const usage = resolveInstanceUsage(templateId, dataset, workspaceId);
  const latestPublishedId = def?.currentPublishedVersionId;

  const instanceRows = usage.instances.map((inst) => {
    const ver = dataset.versions.find((v) => v.id === inst.pinnedVersionId);
    const inSync = Boolean(latestPublishedId && inst.pinnedVersionId === latestPublishedId);
    const upgradeAvailable = Boolean(
      latestPublishedId && inst.pinnedVersionId !== latestPublishedId,
    );
    let breakingUpgrade = false;
    if (upgradeAvailable && latestPublishedId) {
      const diff = compareTemplateVersions(inst.pinnedVersionId, latestPublishedId, dataset);
      breakingUpgrade = diff.breakingCount > 0;
    }
    return {
      instance: inst,
      versionLabel: ver?.versionLabel ?? inst.pinnedVersionId,
      lifecycle: ver?.lifecycle ?? 'published',
      inSync,
      upgradeAvailable,
      breakingUpgrade,
      driftLabel: inSync
        ? 'In Sync'
        : breakingUpgrade
          ? `Pinned (${ver?.versionLabel}) · Breaking Update Available`
          : `Pinned (${ver?.versionLabel}) · Update Available`,
    };
  });

  return {
    instanceRows,
    plannedUsages: usage.planned,
    detachedCompositions: usage.detached,
    totalInstances: usage.instances.length,
    totalPlanned: usage.planned.length,
    upgradeCandidateCount: instanceRows.filter((r) => r.upgradeAvailable).length,
    projectCount: new Set([
      ...usage.instances.map((i) => i.projectId),
      ...usage.planned.map((p) => p.projectId),
    ]).size,
  };
}
