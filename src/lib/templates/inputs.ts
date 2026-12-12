import type {
  BrandPolicyRecord,
  DependencyInventory,
  ID,
  PreflightFinding,
  TemplateInput,
  TemplateOverride,
  TemplateVariant,
  TemplateVersion,
} from './models.ts';

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function validateInputSchema(schema: readonly TemplateInput[]): PreflightFinding[] {
  const findings: PreflightFinding[] = [];
  const seenKeys = new Set<string>();

  for (const field of schema) {
    if (!field.key.trim()) {
      findings.push({
        id: `INP-EMPTY-KEY-${findings.length}`,
        category: 'input',
        severity: 'blocking',
        code: 'SCHEMA_EMPTY_KEY',
        message: `Input "${field.label}" has an empty key.`,
        relatedEntityIds: [],
      });
      continue;
    }

    if (seenKeys.has(field.key)) {
      findings.push({
        id: `INP-DUP-KEY-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'SCHEMA_DUPLICATE_KEY',
        message: `Duplicate input key "${field.key}" in template input schema.`,
        relatedEntityIds: [field.key],
      });
    }
    seenKeys.add(field.key);

    if (field.type === 'text' && field.defaultValue !== undefined) {
      if (field.minLength !== undefined && field.defaultValue.length < field.minLength) {
        findings.push({
          id: `INP-DEF-MIN-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_INVALID_DEFAULT',
          message: `Default value for "${field.key}" is shorter than minLength (${field.minLength}).`,
          relatedEntityIds: [field.key],
        });
      }
      if (field.maxLength !== undefined && field.defaultValue.length > field.maxLength) {
        findings.push({
          id: `INP-DEF-MAX-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_INVALID_DEFAULT',
          message: `Default value for "${field.key}" exceeds maxLength (${field.maxLength}).`,
          relatedEntityIds: [field.key],
        });
      }
    } else if (field.type === 'number' && field.defaultValue !== undefined) {
      if (
        !Number.isFinite(field.defaultValue) ||
        (field.min !== undefined && field.defaultValue < field.min) ||
        (field.max !== undefined && field.defaultValue > field.max)
      ) {
        findings.push({
          id: `INP-DEF-NUM-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_INVALID_DEFAULT',
          message: `Default numeric value for "${field.key}" is out of range or non-finite.`,
          relatedEntityIds: [field.key],
        });
      }
    } else if (field.type === 'color' && field.defaultValue !== undefined) {
      if (!HEX_COLOR_RE.test(field.defaultValue)) {
        findings.push({
          id: `INP-DEF-CLR-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_INVALID_DEFAULT',
          message: `Default color "${field.defaultValue}" on "${field.key}" is not a valid hex color.`,
          relatedEntityIds: [field.key],
        });
      }
    } else if (field.type === 'enum') {
      if (field.options.length === 0) {
        findings.push({
          id: `INP-ENUM-EMPTY-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_EMPTY_ENUM',
          message: `Enum input "${field.key}" has no valid options.`,
          relatedEntityIds: [field.key],
        });
      } else if (
        field.defaultValue !== undefined &&
        !field.options.some((o) => o.value === field.defaultValue)
      ) {
        findings.push({
          id: `INP-ENUM-DEF-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'SCHEMA_INVALID_DEFAULT',
          message: `Default option "${field.defaultValue}" on "${field.key}" is not in allowed enum options.`,
          relatedEntityIds: [field.key],
        });
      }
    }
  }

  return findings;
}

export function validateInputOverride(params: {
  override: TemplateOverride;
  schema: readonly TemplateInput[];
  workspaceId: ID;
  brandPolicy?: BrandPolicyRecord;
  inventory?: DependencyInventory;
}): PreflightFinding[] {
  const { override, schema, workspaceId, brandPolicy, inventory } = params;
  const field = schema.find((f) => f.key === override.key);
  if (!field) {
    return [
      {
        id: `OVR-UNK-${override.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'OVERRIDE_UNKNOWN_KEY',
        message: `Unsupported override key "${override.key}" is not declared in this version's input schema.`,
        relatedEntityIds: [override.key],
      },
    ];
  }

  const findings: PreflightFinding[] = [];

  const isBrandLocked =
    field.lockedByBrand || Boolean(brandPolicy?.lockedPropertyKeys.includes(field.key));
  if (!field.editable || isBrandLocked) {
    findings.push({
      id: `OVR-LOCK-${field.key}`,
      category: 'brand',
      severity: 'blocking',
      code: 'PROPERTY_LOCKED',
      message: `Property "${field.label}" (${field.key}) is protected and cannot be overridden.`,
      relatedEntityIds: [field.key, ...(brandPolicy ? [brandPolicy.id] : [])],
      suggestedResolution: 'Remove the override or choose an editable property.',
    });
    return findings;
  }

  if (override.type !== field.type) {
    findings.push({
      id: `OVR-TYPE-${field.key}`,
      category: 'input',
      severity: 'blocking',
      code: 'OVERRIDE_TYPE_MISMATCH',
      message: `Input "${field.key}" expects type "${field.type}", received "${override.type}".`,
      relatedEntityIds: [field.key],
    });
    return findings;
  }

  if (field.type === 'text' && override.type === 'text') {
    if (field.required && !override.value.trim()) {
      findings.push({
        id: `OVR-REQ-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'INPUT_REQUIRED',
        message: `Required text input "${field.label}" cannot be empty.`,
        relatedEntityIds: [field.key],
      });
    }
    if (field.minLength !== undefined && override.value.length < field.minLength) {
      findings.push({
        id: `OVR-MINLEN-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'TEXT_TOO_SHORT',
        message: `"${field.label}" must be at least ${field.minLength} characters.`,
        relatedEntityIds: [field.key],
      });
    }
    if (field.maxLength !== undefined && override.value.length > field.maxLength) {
      findings.push({
        id: `OVR-MAXLEN-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'TEXT_TOO_LONG',
        message: `"${field.label}" exceeds max length of ${field.maxLength} characters (got ${override.value.length}).`,
        relatedEntityIds: [field.key],
        suggestedResolution: `Shorten "${field.label}" to ${field.maxLength} characters or fewer.`,
      });
    }
  } else if (field.type === 'number' && override.type === 'number') {
    if (!Number.isFinite(override.value)) {
      findings.push({
        id: `OVR-NAN-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'NUMBER_NON_FINITE',
        message: `"${field.label}" must be a finite number.`,
        relatedEntityIds: [field.key],
      });
    } else {
      if (field.min !== undefined && override.value < field.min) {
        findings.push({
          id: `OVR-MIN-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'NUMBER_BELOW_MIN',
          message: `"${field.label}" (${override.value}) is below minimum ${field.min}.`,
          relatedEntityIds: [field.key],
        });
      }
      if (field.max !== undefined && override.value > field.max) {
        findings.push({
          id: `OVR-MAX-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'NUMBER_ABOVE_MAX',
          message: `"${field.label}" (${override.value}) exceeds maximum ${field.max}.`,
          relatedEntityIds: [field.key],
        });
      }
      if (field.step !== undefined && field.step > 0) {
        const base = field.min ?? 0;
        const remainder = Math.abs(
          (override.value - base) / field.step - Math.round((override.value - base) / field.step),
        );
        if (remainder > 1e-6) {
          findings.push({
            id: `OVR-STEP-${field.key}`,
            category: 'input',
            severity: 'warning',
            code: 'NUMBER_STEP_MISMATCH',
            message: `"${field.label}" (${override.value}) does not align with step ${field.step}.`,
            relatedEntityIds: [field.key],
          });
        }
      }
    }
  } else if (field.type === 'color' && override.type === 'color') {
    if (!HEX_COLOR_RE.test(override.value)) {
      findings.push({
        id: `OVR-HEX-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'COLOR_INVALID_HEX',
        message: `"${override.value}" on "${field.label}" is not a valid hex color.`,
        relatedEntityIds: [field.key],
      });
    } else if (
      brandPolicy &&
      brandPolicy.status === 'active' &&
      brandPolicy.approvedColors.length > 0
    ) {
      const allowedTokens = field.allowedTokenIds?.length
        ? brandPolicy.approvedColors.filter((t) => field.allowedTokenIds!.includes(t.id))
        : brandPolicy.approvedColors;
      if (
        allowedTokens.length > 0 &&
        !allowedTokens.some((t) => t.hex.toLowerCase() === override.value.toLowerCase())
      ) {
        findings.push({
          id: `OVR-BRAND-CLR-${field.key}`,
          category: 'brand',
          severity: 'blocking',
          code: 'BRAND_COLOR_DISALLOWED',
          message: `Color ${override.value} on "${field.label}" violates Brand Policy "${brandPolicy.name}" (${brandPolicy.revisionId}).`,
          relatedEntityIds: [field.key, brandPolicy.id],
          suggestedResolution: `Select an approved brand token: ${allowedTokens.map((t) => `${t.label} (${t.hex})`).join(', ')}.`,
        });
      }
    }
  } else if (field.type === 'enum' && override.type === 'enum') {
    if (!field.options.some((o) => o.value === override.value)) {
      findings.push({
        id: `OVR-ENUM-${field.key}`,
        category: 'input',
        severity: 'blocking',
        code: 'ENUM_UNSUPPORTED',
        message: `Value "${override.value}" is not an approved option for "${field.label}".`,
        relatedEntityIds: [field.key],
      });
    }
  } else if (field.type === 'asset-ref' && override.type === 'asset-ref') {
    if (!override.value.assetId.trim() || !override.value.assetVersionId.trim()) {
      findings.push({
        id: `OVR-AST-EMPTY-${field.key}`,
        category: 'asset',
        severity: 'blocking',
        code: 'ASSET_REF_INVALID',
        message: `Asset reference for "${field.label}" must specify canonical assetId and assetVersionId.`,
        relatedEntityIds: [field.key],
      });
    } else if (inventory) {
      const found = inventory.libraryAssets.find(
        (a) =>
          a.assetId === override.value.assetId &&
          a.assetVersionId === override.value.assetVersionId,
      );
      if (!found) {
        findings.push({
          id: `OVR-AST-MISS-${field.key}`,
          category: 'asset',
          severity: 'blocking',
          code: 'ASSET_REF_UNRESOLVED',
          message: `Referenced Library asset "${override.value.assetId}@${override.value.assetVersionId}" was not found.`,
          relatedEntityIds: [field.key, override.value.assetId],
        });
      } else {
        if (found.workspaceId !== workspaceId) {
          findings.push({
            id: `OVR-AST-WS-${field.key}`,
            category: 'asset',
            severity: 'blocking',
            code: 'ASSET_CROSS_WORKSPACE',
            message: `Cross-workspace asset "${found.assetId}" belongs to "${found.workspaceId}", not "${workspaceId}".`,
            relatedEntityIds: [field.key, found.assetId],
          });
        }
        if (
          field.allowedMediaTypes.length > 0 &&
          !field.allowedMediaTypes.includes(found.mediaType)
        ) {
          findings.push({
            id: `OVR-AST-TYPE-${field.key}`,
            category: 'asset',
            severity: 'blocking',
            code: 'ASSET_MEDIA_TYPE_DISALLOWED',
            message: `Asset "${found.displayName}" (${found.mediaType}) is not allowed for "${field.label}" (expects ${field.allowedMediaTypes.join(', ')}).`,
            relatedEntityIds: [field.key, found.assetId],
          });
        }
        if (found.availability !== 'online') {
          findings.push({
            id: `OVR-AST-OFF-${field.key}`,
            category: 'asset',
            severity: 'blocking',
            code: 'ASSET_UNAVAILABLE',
            message: `Library asset "${found.displayName}" is currently ${found.availability}.`,
            relatedEntityIds: [field.key, found.assetId],
          });
        }
        if (found.rightsStatus === 'restricted' || found.rightsStatus === 'expired') {
          findings.push({
            id: `OVR-AST-RGT-${field.key}`,
            category: 'license',
            severity: 'blocking',
            code: 'ASSET_RIGHTS_BLOCKED',
            message: `Library asset "${found.displayName}" rights state is "${found.rightsStatus}".`,
            relatedEntityIds: [field.key, found.assetId],
          });
        }
      }
    }
  }

  return findings;
}

export interface EffectiveInputEntry {
  field: TemplateInput;
  value: TemplateOverride['value'] | undefined;
  source: 'default' | 'override' | 'locked-default' | 'missing-required';
  locked: boolean;
}

export interface EffectiveInputsResolution {
  entries: EffectiveInputEntry[];
  valuesByKey: Record<string, TemplateOverride['value'] | undefined>;
  findings: PreflightFinding[];
  valid: boolean;
}

/**
 * 7-step deterministic effective value resolution:
 * 1. Pinned Template Version -> 2. Variant -> 3. Brand Policy -> 4. Defaults ->
 * 5. Permitted Overrides -> 6. Protected Lock Enforcement -> 7. Effective Values + Findings.
 */
export function resolveEffectiveInputs(params: {
  version: TemplateVersion;
  variant?: TemplateVariant;
  brandPolicy?: BrandPolicyRecord;
  overrides: readonly TemplateOverride[];
  workspaceId: ID;
  inventory?: DependencyInventory;
}): EffectiveInputsResolution {
  const { version, brandPolicy, overrides, workspaceId, inventory } = params;
  const findings: PreflightFinding[] = [...validateInputSchema(version.inputSchema)];
  const overrideByKey = new Map<string, TemplateOverride>();

  for (const ovr of overrides) {
    overrideByKey.set(ovr.key, ovr);
    findings.push(
      ...validateInputOverride({
        override: ovr,
        schema: version.inputSchema,
        workspaceId,
        brandPolicy,
        inventory,
      }),
    );
  }

  const entries: EffectiveInputEntry[] = [];
  const valuesByKey: Record<string, TemplateOverride['value'] | undefined> = {};

  for (const field of version.inputSchema) {
    const locked =
      !field.editable ||
      Boolean(field.lockedByBrand) ||
      Boolean(brandPolicy?.lockedPropertyKeys.includes(field.key));
    const ovr = overrideByKey.get(field.key);
    const hasBlockingOverrideIssue = findings.some(
      (f) => f.severity === 'blocking' && f.relatedEntityIds.includes(field.key),
    );

    let value: TemplateOverride['value'] | undefined;
    let source: EffectiveInputEntry['source'];

    if (locked) {
      value = field.defaultValue;
      source = 'locked-default';
    } else if (ovr && !hasBlockingOverrideIssue) {
      value = ovr.value;
      source = 'override';
    } else if (field.defaultValue !== undefined) {
      value = field.defaultValue;
      source = 'default';
    } else {
      value = undefined;
      source = field.required ? 'missing-required' : 'default';
      if (field.required) {
        findings.push({
          id: `INP-MISS-REQ-${field.key}`,
          category: 'input',
          severity: 'blocking',
          code: 'REQUIRED_INPUT_MISSING',
          message: `Required input "${field.label}" (${field.key}) has no value.`,
          relatedEntityIds: [field.key],
          suggestedResolution: `Provide a valid ${field.type} value for "${field.label}".`,
        });
      }
    }

    entries.push({ field, value, source, locked });
    valuesByKey[field.key] = value;
  }

  return {
    entries,
    valuesByKey,
    findings,
    valid: !findings.some((f) => f.severity === 'blocking'),
  };
}
