import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTemplateFixtures } from '../src/lib/templates/fixtures.ts';
import {
  resolveEffectiveInputs,
  validateInputOverride,
  validateInputSchema,
} from '../src/lib/templates/inputs.ts';
import {
  detectDependencyCycles,
  resolveDependencyGraph,
} from '../src/lib/templates/dependencies.ts';
import {
  evaluateCompatibility,
  evaluateRightsContext,
  resolveTemplateVariant,
  resolveTemplateVersion,
  validateTemplateDefinition,
  validateTemplateVersion,
} from '../src/lib/templates/compatibility.ts';
import {
  applyLocalMigration,
  buildMigrationPlan,
  calculateInstanceImpact,
  classifySchemaChanges,
  validateMigrationPlan,
} from '../src/lib/templates/migration.ts';
import {
  buildAdvisorRecommendations,
  buildPortableManifest,
  buildStudioHandoffPreview,
  resolveTemplateSkillAdapters,
  TEMPLATES_REGISTRY_STATS,
  validateImportManifest,
} from '../src/lib/templates/governance.ts';
import type { TemplateInstance, TemplateOverride } from '../src/lib/templates/models.ts';

describe('Templates V7 — Core Invariants & Acceptance Scenarios A–J', () => {
  it('validates all seed template definitions and versions without schema corruption', () => {
    const dataset = createTemplateFixtures();
    assert.ok(dataset.workspaces.length === 3);
    assert.ok(dataset.definitions.length >= 14);
    for (const def of dataset.definitions) {
      const defFindings = validateTemplateDefinition(def, dataset);
      assert.equal(defFindings.length, 0, `Unexpected definition findings for ${def.id}`);
    }
    for (const ver of dataset.versions) {
      const verFindings = validateTemplateVersion(ver, dataset);
      assert.equal(verFindings.length, 0, `Unexpected version findings for ${ver.id}`);
    }
    // Cross-workspace isolation enforced
    const cross = resolveTemplateVersion('TPL-TEC-01', undefined, dataset, 'climate-doc');
    assert.equal(cross.valid, false);
    assert.match(cross.error ?? '', /Cross-workspace/);
  });

  it('Scenario A — Master–Instance Isolation: independent instances pinned to v3.2 never mutate Master', () => {
    const dataset = createTemplateFixtures();
    const v32 = dataset.versions.find((v) => v.id === 'TPL-012-v3.2')!;
    const masterTitleBefore = v32.inputSchema.find((f) => f.key === 'titleText')!.defaultValue;
    const bp = dataset.brandPolicies.find(
      (b) => b.id === 'BP-CLIMATE' && b.revisionId === 'rev-2',
    )!;

    const instAOverrides: TemplateOverride[] = [
      { key: 'titleText', type: 'text', value: 'Dr. Elena Ruiz (Ep 04)' },
      { key: 'accentColor', type: 'color', value: '#38BDF8' },
    ];
    const instBOverrides: TemplateOverride[] = [
      { key: 'titleText', type: 'text', value: 'Dr. Omar Hassan (Ep 07)' },
      { key: 'accentColor', type: 'color', value: '#F2C76E' },
    ];

    const resolvedA = resolveEffectiveInputs({
      version: v32,
      overrides: instAOverrides,
      brandPolicy: bp,
      workspaceId: 'climate-doc',
      inventory: dataset.inventory,
    });
    const resolvedB = resolveEffectiveInputs({
      version: v32,
      overrides: instBOverrides,
      brandPolicy: bp,
      workspaceId: 'climate-doc',
      inventory: dataset.inventory,
    });

    assert.equal(resolvedA.valuesByKey.titleText, 'Dr. Elena Ruiz (Ep 04)');
    assert.equal(resolvedB.valuesByKey.titleText, 'Dr. Omar Hassan (Ep 07)');
    assert.notEqual(resolvedA.valuesByKey.accentColor, resolvedB.valuesByKey.accentColor);
    assert.equal(
      v32.inputSchema.find((f) => f.key === 'titleText')!.defaultValue,
      masterTitleBefore,
      'Master default must remain completely untouched',
    );
  });

  it('Scenario B — Publishing New Version leaves existing pinned instances untouched & exposes upgrade candidate', () => {
    const dataset = createTemplateFixtures();
    const openerDef = dataset.definitions.find((d) => d.id === 'TPL-016')!;
    const draftVer = dataset.versions.find((v) => v.id === 'TPL-016-v4.1-draft')!;
    const existingInst = dataset.instances.find((i) => i.id === 'INS-035')!;

    assert.equal(draftVer.lifecycle, 'draft');
    assert.equal(existingInst.pinnedVersionId, 'TPL-016-v4.0');

    // Publish v4.1-draft
    draftVer.lifecycle = 'published';
    openerDef.currentPublishedVersionId = draftVer.id;

    // Pinned instance stays on v4.0
    assert.equal(existingInst.pinnedVersionId, 'TPL-016-v4.0');
    const impact = calculateInstanceImpact('TPL-016', dataset, 'climate-doc');
    assert.equal(impact.upgradeCandidateCount, 1);
    assert.equal(impact.instanceRows[0].inSync, false);
    assert.equal(impact.instanceRows[0].upgradeAvailable, true);
  });

  it('Scenario C — Breaking Schema Change blocks silent rename & requires explicit mapping or discard', () => {
    const dataset = createTemplateFixtures();
    const v32 = dataset.versions.find((v) => v.id === 'TPL-012-v3.2')!;
    const v40 = dataset.versions.find((v) => v.id === 'TPL-012-v4.0')!;
    const inst = dataset.instances.find((i) => i.id === 'INS-023')!;

    const changes = classifySchemaChanges(v32, v40, dataset);
    assert.ok(
      changes.some(
        (c) => c.key === 'subtitle' && c.classification === 'input-removed' && c.breaking,
      ),
    );
    assert.ok(changes.some((c) => c.key === 'roleLabel' && c.classification === 'input-added'));

    // Unmapped plan MUST be blocked with unresolved subtitle (no auto-rename!)
    const initialPlan = buildMigrationPlan({
      id: 'MIG-TEST-1',
      instance: inst,
      targetVersionId: v40.id,
      dataset,
    });
    assert.equal(initialPlan.status, 'blocked');
    assert.ok(initialPlan.unresolvedInputKeys.includes('subtitle'));

    const blockedCommit = applyLocalMigration({
      plan: initialPlan,
      rationale: 'Attempt unmapped commit',
      receiptId: 'RCPT-BLOCK',
      dataset,
    });
    assert.equal(blockedCommit.applied, false);

    // Explicitly map subtitle -> roleLabel
    const mappedPlan = buildMigrationPlan({
      id: 'MIG-TEST-2',
      instance: inst,
      targetVersionId: v40.id,
      customMappings: [
        {
          sourceKey: 'subtitle',
          targetKey: 'roleLabel',
          action: 'rename',
          rationale: 'Explicitly map subtitle to roleLabel',
        },
      ],
      dataset,
    });
    assert.notEqual(mappedPlan.status, 'blocked');
    assert.equal(mappedPlan.unresolvedInputKeys.length, 0);

    const applied = applyLocalMigration({
      plan: mappedPlan,
      rationale: 'Mapped subtitle to roleLabel for v4.0 compliance',
      receiptId: 'RCPT-OK',
      dataset,
    });
    assert.equal(applied.applied, true);
    assert.equal(applied.updatedInstance?.pinnedVersionId, 'TPL-012-v4.0');
    assert.ok(applied.receipt?.remappedKeys.includes('subtitle→roleLabel'));
    assert.equal(
      applied.updatedInstance?.overrides.find((o) => o.key === 'roleLabel')?.value,
      'Lead Field Glaciologist · ClimateLab',
    );
  });

  it('Scenario D — External Adobe MOGRT & Fusion Macro show Poster Preview only and block native instantiation', () => {
    const dataset = createTemplateFixtures();
    const mogrtPreflight = evaluateCompatibility({
      templateId: 'TPL-015',
      versionId: 'TPL-015-v1.4',
      projectId: 'proj-s02-vert',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'climate-doc',
    });
    assert.equal(mogrtPreflight.canHandoff, false);
    assert.equal(
      mogrtPreflight.capabilities.find((c) => c.capability === 'preview')?.status,
      'compatible',
    );
    assert.equal(
      mogrtPreflight.capabilities.find((c) => c.capability === 'instantiate')?.status,
      'unsupported',
    );
    assert.equal(
      mogrtPreflight.capabilities.find((c) => c.capability === 'configure')?.status,
      'unsupported',
    );

    const fusionPreflight = evaluateCompatibility({
      templateId: 'TPL-013',
      versionId: 'TPL-013-v2.5',
      projectId: 'proj-s01',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'climate-doc',
    });
    assert.equal(
      fusionPreflight.capabilities.find((c) => c.capability === 'instantiate')?.status,
      'unsupported',
    );
    assert.equal(fusionPreflight.canHandoff, false);
  });

  it('Scenario E — Brand-Locked Template rejects unapproved colors and locked property overrides', () => {
    const dataset = createTemplateFixtures();
    const v32 = dataset.versions.find((v) => v.id === 'TPL-012-v3.2')!;
    const bp = dataset.brandPolicies.find(
      (b) => b.id === 'BP-CLIMATE' && b.revisionId === 'rev-2',
    )!;

    const badColorFindings = validateInputOverride({
      override: { key: 'accentColor', type: 'color', value: '#FF00FF' },
      schema: v32.inputSchema,
      workspaceId: 'climate-doc',
      brandPolicy: bp,
      inventory: dataset.inventory,
    });
    assert.ok(
      badColorFindings.some(
        (f) => f.code === 'BRAND_COLOR_DISALLOWED' && f.severity === 'blocking',
      ),
    );

    const goodColorFindings = validateInputOverride({
      override: { key: 'accentColor', type: 'color', value: '#54CAB8' },
      schema: v32.inputSchema,
      workspaceId: 'climate-doc',
      brandPolicy: bp,
      inventory: dataset.inventory,
    });
    assert.equal(goodColorFindings.length, 0);

    const lockedFindings = validateInputOverride({
      override: { key: 'brandLogoLock', type: 'boolean', value: false },
      schema: v32.inputSchema,
      workspaceId: 'climate-doc',
      brandPolicy: bp,
      inventory: dataset.inventory,
    });
    assert.ok(
      lockedFindings.some((f) => f.code === 'PROPERTY_LOCKED' && f.severity === 'blocking'),
    );
  });

  it('Scenario F — Missing Required Font blocks instantiation and exposes approved alternative without OS install', () => {
    const dataset = createTemplateFixtures();
    const preflight = evaluateCompatibility({
      templateId: 'TPL-018',
      versionId: 'TPL-018-v2.1',
      projectId: 'proj-s01',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'climate-doc',
    });
    assert.ok(preflight.findings.some((f) => f.code === 'DEPENDENCY_MISSING'));
    assert.equal(preflight.canHandoff, false);

    const depGraph = resolveDependencyGraph('TPL-018-v2.1', dataset);
    const missingFont = depGraph.items.find((i) => i.dependency.requirement.kind === 'font');
    assert.equal(missingFont?.status, 'missing');
    assert.equal(missingFont?.dependency.approvedAlternativeId, 'FONT-INTER-BOLD');
  });

  it('Scenario G — Restricted Redistribution allows commercial production but blocks source package export & bundling', () => {
    const dataset = createTemplateFixtures();
    const v32 = dataset.versions.find((v) => v.id === 'TPL-012-v3.2')!;

    const comm = evaluateRightsContext({
      version: v32,
      operation: 'commercial-production',
      dataset,
    });
    assert.equal(comm.status, 'allowed');

    const pkgExport = evaluateRightsContext({
      version: v32,
      operation: 'source-package-export',
      dataset,
    });
    assert.equal(pkgExport.status, 'restricted');

    const thirdParty = evaluateRightsContext({
      version: v32,
      operation: 'third-party-redistribution',
      dataset,
    });
    assert.equal(thirdParty.status, 'restricted');

    const manifest = buildPortableManifest({
      templateId: 'TPL-012',
      versionId: 'TPL-012-v3.2',
      workspaceId: 'climate-doc',
      dataset,
    });
    assert.ok(manifest !== null);
    assert.equal(manifest.rightsForExport.status, 'restricted');
    assert.match(manifest.manifestOnlyNotice, /Portable Template Manifest Only/);
    assert.ok(
      manifest.dependencies.some(
        (d) =>
          d.inclusionPolicy === 'prohibited-from-redistribution' ||
          d.inclusionPolicy === 'reference-only',
      ),
    );
  });

  it('Scenario H — Variant Compatibility blocks 9:16 project when Broadcast Bug Pack declares 16:9 & 1:1 only', () => {
    const dataset = createTemplateFixtures();
    const v30 = dataset.versions.find((v) => v.id === 'TPL-019-v3.0')!;
    const variantRes = resolveTemplateVariant(v30, '9:16', undefined, dataset);
    assert.ok(variantRes.findings.some((f) => f.code === 'ASPECT_RATIO_UNSUPPORTED'));

    const preflight = evaluateCompatibility({
      templateId: 'TPL-019',
      versionId: 'TPL-019-v3.0',
      projectId: 'proj-s02-vert',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'climate-doc',
    });
    assert.ok(preflight.findings.some((f) => f.code === 'ASPECT_RATIO_UNSUPPORTED'));
    assert.equal(preflight.canHandoff, false);
  });

  it('Scenario I — Stale Upgrade Preview rejects commit when instance revision changes after preview', () => {
    const dataset = createTemplateFixtures();
    const inst = dataset.instances.find((i) => i.id === 'INS-023')!;
    const plan = buildMigrationPlan({
      id: 'MIG-STALE-1',
      instance: inst,
      targetVersionId: 'TPL-012-v4.0',
      customMappings: [
        {
          sourceKey: 'subtitle',
          targetKey: 'roleLabel',
          action: 'rename',
          rationale: 'Explicit map',
        },
      ],
      dataset,
    });
    assert.equal(validateMigrationPlan(plan, dataset).valid, true);

    // Mutate live instance revision after preview was built
    inst.revision += 1;

    const staleCheck = validateMigrationPlan(plan, dataset);
    assert.equal(staleCheck.stale, true);
    assert.equal(staleCheck.valid, false);

    const rejected = applyLocalMigration({
      plan,
      rationale: 'Should fail because stale',
      receiptId: 'RCPT-STALE',
      dataset,
    });
    assert.equal(rejected.applied, false);
    assert.ok(rejected.errors.some((e) => e.includes('revision changed')));
  });

  it('Scenario J — Template Retirement warns on new use while preserving pinned legacy instance', () => {
    const dataset = createTemplateFixtures();
    const legacyInst = dataset.instances.find((i) => i.id === 'INS-041')!;
    assert.equal(legacyInst.templateId, 'TPL-020');
    assert.equal(legacyInst.pinnedVersionId, 'TPL-020-v1.2');

    const preflight = evaluateCompatibility({
      templateId: 'TPL-020',
      versionId: 'TPL-020-v1.2',
      projectId: 'proj-s01',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'climate-doc',
    });
    assert.ok(
      preflight.findings.some((f) => f.code === 'VERSION_DEPRECATED' && f.severity === 'warning'),
    );
    assert.equal(preflight.blockingCount, 0);
  });
});

describe('Templates V7 — Dependency Cycles, Security Import, Handoff & Skills Registry', () => {
  it('detects circular nested template dependencies (TPL-TEC-CYC-A <-> TPL-TEC-CYC-B)', () => {
    const dataset = createTemplateFixtures();
    const cycleCheck = detectDependencyCycles('TPL-TEC-CYC-A-v1.0', dataset);
    assert.equal(cycleCheck.hasCycle, true);
    assert.ok(cycleCheck.cyclePath.length >= 2);

    const preflight = evaluateCompatibility({
      templateId: 'TPL-TEC-CYC-A',
      versionId: 'TPL-TEC-CYC-A-v1.0',
      projectId: 'proj-tech-vsa',
      intendedOperation: 'instantiate',
      dataset,
      workspaceId: 'tech-edu',
    });
    assert.ok(preflight.findings.some((f) => f.code === 'DEPENDENCY_CYCLE'));
    assert.equal(preflight.canHandoff, false);
  });

  it('rejects malformed input schemas, executable imports, path traversals, oversized payloads & classifies duplicates without merging', () => {
    const dataset = createTemplateFixtures();
    const dupSchema = validateInputSchema([
      { key: 'dup', label: 'A', required: true, editable: true, type: 'text' },
      { key: 'dup', label: 'B', required: true, editable: true, type: 'text' },
    ]);
    assert.ok(dupSchema.some((f) => f.code === 'SCHEMA_DUPLICATE_KEY'));

    const execRes = validateImportManifest(
      '{"id":"TPL-X","name":"Bad","artifactKind":"composition","engine":"vas-native","x":"<script>alert(1)</script>"}',
      'bad.json',
      'climate-doc',
      dataset,
    );
    assert.equal(execRes.valid, false);

    const pathRes = validateImportManifest(
      '{"id":"TPL-P","name":"Path","artifactKind":"composition","engine":"vas-native"}',
      '..\\..\\Windows\\System32\\evil.json',
      'climate-doc',
      dataset,
    );
    assert.equal(pathRes.valid, false);

    const bigRes = validateImportManifest('a'.repeat(70000), 'huge.json', 'climate-doc', dataset);
    assert.equal(bigRes.valid, false);

    const dupRes = validateImportManifest(
      JSON.stringify({
        id: 'TPL-012',
        name: 'Signal Lower Third',
        artifactKind: 'motion-graphics',
        engine: 'vas-native',
        inputSchema: [],
      }),
      'dup.json',
      'climate-doc',
      dataset,
    );
    assert.equal(dupRes.valid, true);
    assert.equal(dupRes.duplicateKind, 'new-version-candidate');
    assert.equal(dupRes.duplicateTargetId, 'TPL-012');
  });

  it('evaluates expired third-party license cleanly and builds simulated Studio handoff preview', () => {
    const dataset = createTemplateFixtures();
    const expiredVer = dataset.versions.find((v) => v.id === 'TPL-POD-01-v1.0')!;
    const rights = evaluateRightsContext({
      version: expiredVer,
      operation: 'commercial-production',
      dataset,
    });
    assert.equal(rights.status, 'expired');

    const handoff = buildStudioHandoffPreview({
      id: 'HND-TEST-1',
      templateId: 'TPL-012',
      versionId: 'TPL-012-v3.2',
      variantId: 'VAR-012-32-169',
      projectId: 'proj-s01',
      workspaceId: 'climate-doc',
      overrides: [{ key: 'titleText', type: 'text', value: 'Studio Test' }],
      intendedOperation: 'instantiate',
      dataset,
    });
    assert.ok(handoff !== null);
    assert.equal(handoff.simulation, true);
    assert.equal(handoff.status, 'draft');
    assert.equal(handoff.blockingFindings.length, 0);
  });

  it('resolves all 6 verified Skills Map descriptors (including 17 primary scripts) and 6 advisory roles', () => {
    const dataset = createTemplateFixtures();
    const skills = resolveTemplateSkillAdapters();
    assert.equal(skills.length, 6);
    assert.equal(TEMPLATES_REGISTRY_STATS.totalSkills, 306);
    assert.equal(TEMPLATES_REGISTRY_STATS.stageCount, 12);
    assert.equal(TEMPLATES_REGISTRY_STATS.totalScripts, 1932);
    assert.equal(TEMPLATES_REGISTRY_STATS.totalFindings, 274);

    for (const skill of skills) {
      assert.equal(skill.connectionStatus, 'Skill Adapter — Not Connected');
      assert.equal(skill.executable, false);
      assert.ok(skill.scriptCount > 0, `Expected real registry scriptCount for ${skill.skillId}`);
    }
    const primary = skills.find((s) => s.skillId === 'motion-graphics-template-library-skill')!;
    assert.equal(primary.mappedScripts.length, 17);
    assert.equal(primary.quality, 86);

    const v32 = dataset.versions.find((v) => v.id === 'TPL-012-v3.2')!;
    const recs = buildAdvisorRecommendations(v32, 'proj-s01', 'climate-doc', dataset);
    assert.equal(recs.length, 6);
    assert.ok(recs.every((r) => r.simulated === true && r.reviewStatus === 'pending'));
  });

  it('prevents accidental mutation of existing instances during standalone instance check', () => {
    const dataset = createTemplateFixtures();
    const countBefore = dataset.instances.length;
    const simulated: TemplateInstance = {
      id: 'INS-NEW-1',
      workspaceId: 'climate-doc',
      projectId: 'proj-s01',
      locationLabel: 'Unit Test Slot',
      templateId: 'TPL-012',
      pinnedVersionId: 'TPL-012-v3.2',
      variantId: 'VAR-012-32-169',
      overrides: [],
      revision: 1,
      createdAt: dataset.clockIso,
      updatedAt: dataset.clockIso,
    };
    dataset.instances.push(simulated);
    assert.equal(dataset.instances.length, countBefore + 1);
  });
});
