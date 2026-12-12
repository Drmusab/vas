import { researchSkills, registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  ID,
  ImportValidationResult,
  PortableDependencyEntry,
  PortableTemplateManifest,
  TemplateAdvisorRecommendation,
  TemplateArtifactKind,
  TemplateEngine,
  TemplateHandoffPreview,
  TemplateInput,
  TemplateOverride,
  TemplateSkillAdapter,
  TemplateVersion,
  TemplateWorkspaceDataset,
} from './models.ts';
import {
  evaluateCompatibility,
  evaluateRightsContext,
  resolveTemplateVersion,
} from './compatibility.ts';
import { resolveDependencyGraph } from './dependencies.ts';
import { validateInputSchema } from './inputs.ts';
import { calculateInstanceImpact } from './migration.ts';

export const TEMPLATES_REGISTRY_STATS = {
  totalSkills: registrySnapshot.totalSkills,
  stageCount: registrySnapshot.stages.length,
  totalScripts: registrySnapshot.totalScripts,
  totalFindings: registrySnapshot.totalFindings,
  generated: registrySnapshot.generated,
} as const;

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_NESTING_DEPTH = 6;
const EXECUTABLE_PATTERN = /<script|javascript:|eval\s*\(|new\s+Function|\bon\w+\s*=|import\s*\(/i;
const VALID_ENGINES: readonly TemplateEngine[] = [
  'vas-native',
  'adobe-mogrt',
  'fusion-macro',
  'external',
];
const VALID_KINDS: readonly TemplateArtifactKind[] = [
  'composition',
  'motion-graphics',
  'scene-composition',
  'preset-reference',
  'caption-template',
  'brand-package',
  'project-template-reference',
  'external-package',
];

function checkDepth(value: unknown, depth = 0): boolean {
  if (depth > MAX_NESTING_DEPTH) return false;
  if (Array.isArray(value)) return value.every((v) => checkDepth(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.values(value).every((v) => checkDepth(v, depth + 1));
  }
  return true;
}

/**
 * Strictly data-only package manifest validator (no eval, no new Function, no remote fetches).
 */
export function validateImportManifest(
  rawJson: string,
  packageFilename: string,
  workspaceId: ID,
  dataset: TemplateWorkspaceDataset,
): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rawJson.trim()) {
    return { valid: false, errors: ['Manifest payload is empty.'], warnings };
  }
  if (rawJson.length > MAX_MANIFEST_BYTES) {
    return {
      valid: false,
      errors: [`Manifest exceeds maximum safe size (${MAX_MANIFEST_BYTES} bytes).`],
      warnings,
    };
  }
  if (EXECUTABLE_PATTERN.test(rawJson)) {
    return {
      valid: false,
      errors: ['Executable code, script tags, or expression payloads are strictly rejected.'],
      warnings,
    };
  }
  if (packageFilename.includes('..') || /^[a-zA-Z]:\\/.test(packageFilename)) {
    return {
      valid: false,
      errors: [`Unsafe OS-specific or traversal path rejected ("${packageFilename}").`],
      warnings,
    };
  }

  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, errors: ['Manifest root must be a JSON object.'], warnings };
    }
    if (!checkDepth(parsed)) {
      return {
        valid: false,
        errors: [`Manifest exceeds maximum nesting depth (${MAX_NESTING_DEPTH}).`],
        warnings,
      };
    }
    data = parsed as Record<string, unknown>;
  } catch {
    return { valid: false, errors: ['Invalid JSON syntax in template manifest.'], warnings };
  }

  const id = typeof data.id === 'string' ? data.id.trim() : '';
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  const engine = typeof data.engine === 'string' ? (data.engine as TemplateEngine) : undefined;
  const artifactKind =
    typeof data.artifactKind === 'string' ? (data.artifactKind as TemplateArtifactKind) : undefined;
  const versionLabel = typeof data.versionLabel === 'string' ? data.versionLabel.trim() : 'v1.0';
  const schemaVersion = typeof data.schemaVersion === 'string' ? data.schemaVersion.trim() : '1.0';
  const categoryIds = Array.isArray(data.categoryIds)
    ? data.categoryIds.filter((x): x is string => typeof x === 'string')
    : ['cat-motion'];
  const tags = Array.isArray(data.tags)
    ? data.tags.filter((x): x is string => typeof x === 'string')
    : [];

  if (!id || !/^[A-Za-z0-9_-]{3,48}$/.test(id)) {
    errors.push('Manifest "id" must be 3–48 alphanumeric/dash/underscore characters.');
  }
  if (!name) errors.push('Manifest "name" is required.');
  if (!engine || !VALID_ENGINES.includes(engine)) {
    errors.push(`Unsupported engine "${String(data.engine)}".`);
  }
  if (!artifactKind || !VALID_KINDS.includes(artifactKind)) {
    errors.push(`Unsupported artifactKind "${String(data.artifactKind)}".`);
  }

  if (
    typeof data.packagePath === 'string' &&
    (data.packagePath.includes('..') || /^[a-zA-Z]:\\/.test(data.packagePath))
  ) {
    errors.push(`Unsafe packagePath rejected ("${data.packagePath}").`);
  }
  if (typeof data.remoteUrl === 'string' && data.remoteUrl.trim()) {
    warnings.push(
      `Remote URL "${data.remoteUrl}" treated strictly as untrusted metadata; no remote fetch occurs.`,
    );
  }

  const inputSchema: TemplateInput[] = Array.isArray(data.inputSchema)
    ? (data.inputSchema as TemplateInput[])
    : [];
  const schemaFindings = validateInputSchema(inputSchema);
  for (const f of schemaFindings) {
    if (f.severity === 'blocking') errors.push(f.message);
  }

  if (engine && engine !== 'vas-native') {
    warnings.push(
      `External engine (${engine}): catalog registration allowed, but native configuration/instantiation/rendering remain unsupported in VAS frontend.`,
    );
  }
  warnings.push(
    'Local catalog registration only — package is NOT physically installed, verified for legal rights, or executed.',
  );

  // Duplicate classification (never auto-merge!)
  const existingById = dataset.definitions.find(
    (d) => d.workspaceId === workspaceId && d.id === id,
  );
  const existingByName = dataset.definitions.find(
    (d) => d.workspaceId === workspaceId && d.name.toLowerCase() === name.toLowerCase(),
  );
  let duplicateKind: ImportValidationResult['duplicateKind'] = 'none';
  let duplicateTargetId: ID | undefined;
  if (existingById) {
    duplicateKind = 'new-version-candidate';
    duplicateTargetId = existingById.id;
    warnings.push(
      `Template ID "${id}" already exists in this workspace (new-version-candidate). Will NOT auto-merge.`,
    );
  } else if (existingByName) {
    duplicateKind = 'independent-imported-template';
    duplicateTargetId = existingByName.id;
    warnings.push(
      `Similar template name "${name}" matches "${existingByName.id}". Registering preserves separate identity.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    duplicateKind,
    duplicateTargetId,
    parsed:
      errors.length === 0 && engine && artifactKind
        ? {
            id,
            name,
            description: description || 'Imported local template fixture metadata.',
            artifactKind,
            engine,
            versionLabel,
            schemaVersion,
            categoryIds,
            inputSchema,
            tags,
          }
        : undefined,
  };
}

export function buildPortableManifest(params: {
  templateId: ID;
  versionId: ID;
  workspaceId: ID;
  dataset: TemplateWorkspaceDataset;
}): PortableTemplateManifest | null {
  const { templateId, versionId, workspaceId, dataset } = params;
  const resolved = resolveTemplateVersion(templateId, versionId, dataset, workspaceId);
  if (!resolved.valid || !resolved.def || !resolved.version) return null;
  const { def, version } = resolved;

  const variants = dataset.variants.filter((v) => version.variantIds.includes(v.id));
  const depGraph = resolveDependencyGraph(version.id, dataset);
  const rightsForExport = evaluateRightsContext({
    version,
    operation: 'source-package-export',
    dataset,
  });

  const dependencies: PortableDependencyEntry[] = depGraph.items.map((item) => {
    const dep = item.dependency;
    let inclusionPolicy: PortableDependencyEntry['inclusionPolicy'];
    let rationale: string;

    if (item.status === 'missing' || item.status === 'offline') {
      inclusionPolicy = 'unavailable';
      rationale = item.reason;
    } else if (dep.redistributionRights === 'restricted' || item.status === 'restricted') {
      inclusionPolicy = 'prohibited-from-redistribution';
      rationale = 'Redistribution prohibited by dependency license; reference ID retained only.';
    } else if (dep.redistributionRights === 'unknown') {
      inclusionPolicy = 'requires-review';
      rationale = 'Unknown redistribution rights — never assumed eligible for bundling.';
    } else if (
      dep.redistributionRights === 'reference-only' ||
      dep.requirement.kind === 'runtime'
    ) {
      inclusionPolicy = 'reference-only';
      rationale =
        'External/Library dependency referenced by canonical ID without bundling source bytes.';
    } else {
      inclusionPolicy = 'eligible-for-inclusion';
      rationale = 'Eligible metadata reference (no physical files bundled in frontend export).';
    }

    return {
      dependencyId: dep.id,
      kind: dep.requirement.kind,
      label: dep.requirement.displayName,
      required: dep.required,
      status: item.status,
      inclusionPolicy,
      rationale,
    };
  });

  const missingDependencies = dependencies
    .filter((d) => d.inclusionPolicy === 'unavailable')
    .map((d) => d.label);
  const nonRedistributableDependencies = dependencies
    .filter(
      (d) =>
        d.inclusionPolicy === 'prohibited-from-redistribution' ||
        d.inclusionPolicy === 'requires-review' ||
        d.inclusionPolicy === 'reference-only',
    )
    .map((d) => `${d.label} (${d.inclusionPolicy})`);
  const compatibilityLimitations: string[] = [];
  if (version.engine !== 'vas-native') {
    compatibilityLimitations.push(
      `Requires external runtime (${version.engine}); not natively executable in VAS frontend.`,
    );
  }
  if (rightsForExport.status !== 'allowed') {
    compatibilityLimitations.push(
      `Source package export rights: ${rightsForExport.status} — ${rightsForExport.reasons[0] ?? 'review required'}.`,
    );
  }

  return {
    schemaVersion: '1.0',
    manifestOnlyNotice:
      'Portable Template Manifest Only — No external fonts, stock assets, plugins, or third-party template source files were physically bundled.',
    templateId: def.id,
    versionId: version.id,
    releaseLabel: version.versionLabel,
    inputSchemaVersion: version.schemaVersion,
    artifactKind: def.artifactKind,
    engine: version.engine,
    compositionRef: version.compositionRef,
    packageAssetRef: version.packageAssetRef,
    brandPolicyRef: version.brandPolicyRef,
    licenseRef: version.licenseRef,
    inputSchema: version.inputSchema,
    variants,
    dependencies,
    missingDependencies,
    nonRedistributableDependencies,
    compatibilityLimitations,
    rightsForExport,
    generatedAt: dataset.clockIso,
  };
}

export function buildStudioHandoffPreview(params: {
  id: ID;
  templateId: ID;
  versionId: ID;
  variantId?: ID;
  projectId: ID;
  workspaceId: ID;
  overrides: readonly TemplateOverride[];
  intendedOperation: TemplateHandoffPreview['intendedOperation'];
  dataset: TemplateWorkspaceDataset;
}): TemplateHandoffPreview | null {
  const {
    id,
    templateId,
    versionId,
    variantId,
    projectId,
    workspaceId,
    overrides,
    intendedOperation,
    dataset,
  } = params;
  const resolved = resolveTemplateVersion(templateId, versionId, dataset, workspaceId);
  if (!resolved.valid || !resolved.def || !resolved.version) return null;
  const { def, version } = resolved;

  const preflight = evaluateCompatibility({
    templateId,
    versionId,
    variantId,
    projectId,
    overrides,
    intendedOperation: intendedOperation === 'open-authoring' ? 'edit' : 'instantiate',
    dataset,
    workspaceId,
  });

  const project = dataset.projects.find((p) => p.id === projectId);
  const rights = evaluateRightsContext({
    version,
    operation: project?.commercialUse ? 'commercial-production' : 'project-use',
    dataset,
  });

  const blockingFindings = preflight.findings
    .filter((f) => f.severity === 'blocking')
    .map((f) => `${f.code}: ${f.message}`);
  const warnings = preflight.findings
    .filter((f) => f.severity === 'warning')
    .map((f) => `${f.code}: ${f.message}`);
  warnings.push(
    'UI-Only Studio Handoff Preview — No real Studio timeline clip or composition was created or overwritten.',
  );

  const isBlocked = intendedOperation !== 'open-authoring' && blockingFindings.length > 0;

  return {
    id,
    workspaceId,
    projectId,
    templateId: def.id,
    templateName: def.name,
    versionId: version.id,
    versionLabel: version.versionLabel,
    artifactKind: def.artifactKind,
    variantId: preflight.variantId ?? variantId,
    overrides: overrides.map((o) => ({ ...o })),
    compositionRef: version.compositionRef,
    packageAssetRef: version.packageAssetRef,
    dependencyIds: [...version.dependencyIds],
    brandPolicyRef: version.brandPolicyRef,
    rightsStatus: rights.status,
    preflightReceiptId: preflight.receiptId,
    blockingFindings,
    warnings,
    targetModule: 'studio-03l',
    intendedOperation,
    status: isBlocked ? 'blocked' : 'draft',
    simulation: true,
    generatedAt: dataset.clockIso,
  };
}

const PRIMARY_SCRIPT_MAP: readonly { capability: string; script: string }[] = [
  { capability: 'Catalog registration', script: 'catalog_scan.py' },
  { capability: 'Catalog contract inspection', script: 'catalog_store.py' },
  { capability: 'Runtime capability inspection', script: 'capability_probe.py' },
  { capability: 'Compatibility preflight', script: 'compatibility_checker.py' },
  { capability: 'Dependency inspection', script: 'dependency_resolver.py' },
  { capability: 'Font inventory', script: 'font_inventory.py' },
  { capability: 'Plugin requirements', script: 'plugin_dependency_parser.py' },
  { capability: 'Input validation', script: 'parameter_validator.py' },
  { capability: 'Template classification', script: 'template_classifier.py' },
  { capability: 'Metadata normalization', script: 'metadata_normalizer.py' },
  { capability: 'Duplicate review', script: 'duplicate_detector.py' },
  { capability: 'Preview metadata', script: 'preview_indexer.py' },
  { capability: 'Catalog relevance', script: 'search_ranker.py' },
  { capability: 'Version resolution', script: 'version_resolver.py' },
  { capability: 'Instance proposal', script: 'usage_instance_builder.py' },
  { capability: 'Handoff manifest', script: 'handoff_builder.py' },
  { capability: 'Catalog validation', script: 'library_lint.py' },
];

const REQUESTED_TEMPLATE_SKILLS = [
  {
    requestedId: 'motion-graphics-template-library-skill',
    role: 'Primary template catalog, preflight, dependency & handoff descriptor (17 mapped scripts)',
    limitations:
      'Prototype Python scripts are NOT executed in frontend-only mode; pure TS handles deterministic validation.',
  },
  {
    requestedId: 'video-editor-handoff-skill',
    role: 'Structured Studio editing handoff preparation',
    limitations: 'Preview only; never creates real Studio clips.',
  },
  {
    requestedId: 'nle-project-setup-skill',
    role: 'Target NLE project configuration references',
    limitations: 'Does not generate external NLE project files.',
  },
  {
    requestedId: 'generated-media-review-skill',
    role: 'Supplied generated-output review references',
    limitations: 'Does not certify commercial rights or run AI models.',
  },
  {
    requestedId: 'visual-style-bible-skill',
    role: 'Versioned visual identity and style constraints',
    limitations: 'Read-only reference; never alters canonical Brand Policies.',
  },
  {
    requestedId: 'image-generation-production-brief-skill',
    role: 'Proposed visual-asset replacement requirements',
    limitations: 'Brief reference only; no image generation executed.',
  },
] as const;

export function resolveTemplateSkillAdapters(): TemplateSkillAdapter[] {
  return REQUESTED_TEMPLATE_SKILLS.map((spec) => {
    const match = researchSkills.find(
      (item) => item.id === spec.requestedId || item.name === spec.requestedId,
    );
    return {
      requestedId: spec.requestedId,
      skillId: match?.id ?? spec.requestedId,
      name: match?.name ?? spec.requestedId,
      role: spec.role,
      lifecycleStage: match?.lifecycleStage ?? 'Unmapped',
      registryStatus: match?.registryStatus ?? 'unavailable',
      quality: match?.quality ?? 0,
      scriptCount: match?.scriptCount ?? 0,
      findingCount: match?.findingCount ?? 0,
      auditStatus: match?.manifest.auditStatus ?? 'Historical metadata unavailable',
      mappedScripts:
        spec.requestedId === 'motion-graphics-template-library-skill' ? PRIMARY_SCRIPT_MAP : [],
      connectionStatus: 'Skill Adapter — Not Connected',
      executable: false,
      limitations: spec.limitations,
    };
  });
}

export function buildAdvisorRecommendations(
  version: TemplateVersion | undefined,
  projectId: ID,
  workspaceId: ID,
  dataset: TemplateWorkspaceDataset,
): TemplateAdvisorRecommendation[] {
  if (!version) return [];
  const preflight = evaluateCompatibility({
    templateId: version.templateId,
    versionId: version.id,
    projectId,
    dataset,
    workspaceId,
  });
  const depGraph = resolveDependencyGraph(version.id, dataset);
  const impact = calculateInstanceImpact(version.templateId, dataset, workspaceId);

  return [
    {
      id: `ADV-CAT-${version.id}`,
      role: 'Template Catalog Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding: `${version.lifecycle} (${version.versionLabel})`,
      proposedAction:
        'Verify template classification and owner boundary before reusing across projects.',
      rationale:
        'Catalog metadata remains read-only relative to Studio 03L Master authoring definitions.',
      requiredDependencies: [],
      potentialImpact:
        'Prevents misclassifying presets or brand packages as standalone compositions.',
      reviewStatus: 'pending',
      simulated: true,
    },
    {
      id: `ADV-CMP-${version.id}`,
      role: 'Compatibility Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding:
        preflight.blockingCount > 0
          ? `${preflight.blockingCount} blocking preflight finding(s)`
          : 'All local deterministic compatibility checks passed',
      proposedAction:
        version.engine !== 'vas-native'
          ? `Keep ${version.engine} package as catalog reference only or author a VAS Native equivalent in Studio.`
          : 'Review capability matrix across Preview, Configure, Instantiate, and Export.',
      rationale: 'Poster availability never proves native runtime compatibility.',
      requiredDependencies: depGraph.items
        .filter((i) => i.status !== 'available')
        .map((i) => i.dependency.requirement.displayName),
      potentialImpact: 'Prevents blocked or unsupported handoffs from reaching Studio.',
      reviewStatus: 'pending',
      simulated: true,
    },
    {
      id: `ADV-DEP-${version.id}`,
      role: 'Dependency Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding:
        depGraph.missingRequiredCount > 0
          ? `${depGraph.missingRequiredCount} missing/unavailable required dependency(ies)`
          : 'Required dependencies resolved in fixture inventory',
      proposedAction:
        'Review approved alternatives or offline Library assets before instantiation.',
      rationale: 'Templates never auto-install fonts or plugins onto the operating system.',
      requiredDependencies: depGraph.items.map((i) => i.dependency.requirement.displayName),
      potentialImpact: 'Avoids missing glyph fallbacks or broken asset links.',
      reviewStatus: 'pending',
      simulated: true,
    },
    {
      id: `ADV-MIG-${version.id}`,
      role: 'Version Migration Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding: `${impact.upgradeCandidateCount} pinned instance(s) behind latest published version`,
      proposedAction:
        'Open Migration Lab to inspect schema diffs and explicitly map removed fields.',
      rationale: 'Pinned instances never auto-upgrade when new Master versions are published.',
      requiredDependencies: [],
      potentialImpact: 'Protects existing project customizations during explicit upgrades.',
      reviewStatus: 'pending',
      simulated: true,
    },
    {
      id: `ADV-BRD-${version.id}`,
      role: 'Brand Safety Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding: version.brandPolicyRef
        ? `Governed by ${version.brandPolicyRef.entityId}@${version.brandPolicyRef.revisionId}`
        : 'No Brand Policy reference attached',
      proposedAction:
        'Use approved brand color tokens and respect locked logo/typography properties.',
      rationale:
        'Local UI validation enforces Brand Policy tokens without duplicating Brand Kit ownership.',
      requiredDependencies: version.brandPolicyRef ? [version.brandPolicyRef.entityId] : [],
      potentialImpact: 'Maintains series and channel visual consistency.',
      reviewStatus: 'pending',
      simulated: true,
    },
    {
      id: `ADV-HND-${version.id}`,
      role: 'Studio Handoff Advisor',
      templateId: version.templateId,
      versionId: version.id,
      triggerFinding: preflight.canHandoff
        ? 'Eligible for version-pinned Studio handoff preview'
        : 'Handoff blocked until blocking findings are resolved',
      proposedAction:
        'Generate a version-pinned Studio Handoff Preview without mutating live timelines.',
      rationale:
        'Preserves Studio 03L authority over timeline insertion and composition rendering.',
      requiredDependencies: [],
      potentialImpact: 'Ensures traceable Master–Instance lineage.',
      reviewStatus: 'pending',
      simulated: true,
    },
  ];
}
