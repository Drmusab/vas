// Comprehensive Domain, Contract, Certification, Dependency, Overlap, Genome Diff & Resolver Tests
// for VAS AI System — Skills & Tools V22 (Sections 4–31 & Edge Cases SKT-01..SKT-24).

import assert from 'node:assert/strict';
import test from 'node:test';

import { registrySnapshot } from '../src/lib/ai-system/registry.generated.ts';
import {
  assessRetrySafety,
  assessSchemaCompatibility,
  buildProgressiveLoadingPreview,
  buildReferenceOnlyPackProposal,
  calculateReferenceSetOverlap,
  compareCapabilityRevisions,
  deriveCapabilityOrthogonalPosture,
  deriveDependencyImpact,
  detectCanonicalNameCollision,
  detectMandatoryDependencyCycles,
  detectSchemaDrift,
  evaluateApplicableEvidenceChecks,
  evaluateFindingApplicability,
  inspectCapabilityConsumerImpact,
  inspectProvenance,
  lintSkillInstructions,
  matchCertificationScope,
  normalizeSkillsMapSnapshot,
  projectCapabilityRows,
  resolveCapabilityAlias,
  resolveCapabilityAvailability,
  resolveCapabilityForTask,
  resolveCapabilityRevisionState,
  resolveCertificationStatus,
  resolvePinnedDependencies,
  validateCapabilityMigrationProposal,
  validateDeclaredEffects,
  validateEntryPointRegistration,
  validateFailureContract,
  validateImportedManifest,
  validateInputFixture,
  validateOutputFixture,
  validateRequiredResources,
  validateResourcePaths,
} from '../src/lib/ai-system/engines.ts';
import {
  createAiSystemFixtureDataset,
  SKILLS_TOOLS_V22_SCENARIOS,
} from '../src/lib/ai-system/fixtures.ts';

test('V22.1 Skills Map Snapshot Normalization & Orthogonal Maturity Axes (Sections 4.3, 7, 20)', () => {
  const ds = createAiSystemFixtureDataset();
  const atlas = normalizeSkillsMapSnapshot(registrySnapshot);

  assert.equal(atlas.summary.snapshotDate, '2026-09-07');
  assert.equal(atlas.summary.totalMappedSkills, 306);
  assert.equal(atlas.summary.lifecycleStagesCount, 12);
  assert.equal(atlas.summary.totalScriptFiles, 1932);
  assert.equal(atlas.summary.totalSupportingFiles, 6368);
  assert.equal(atlas.summary.meanAuditQuality, 95.5);
  assert.equal(atlas.summary.totalAuditFindings, 274);

  // All 7 Component Coverage rows (300/298/296/259/228/196/9)
  assert.deepEqual(
    atlas.summary.componentCoverage.map((c) => [c.component, c.skillsContainingCount]),
    [
      ['References', 300],
      ['Scripts', 298],
      ['Tests', 296],
      ['Agent metadata', 259],
      ['Schemas', 228],
      ['Examples', 196],
      ['Assets', 9],
    ],
  );

  // 274 Findings accounted honestly: 264 across 6 reported categories + 10 unclassified in snapshot
  assert.equal(atlas.totalAccountedFindings, 274);
  const otherRow = atlas.auditCategoryAccounting.find(
    (c) => c.rule === 'other_unclassified_in_snapshot',
  );
  assert.equal(otherRow?.count, 10);

  // 1,932 script files and 298 script folders NEVER become 298 or 1,932 callable tools
  const snapshotStats = new Map(
    registrySnapshot.skills.map((s) => [
      s.id,
      { quality: s.quality, findingCount: s.findingCount, scriptCount: s.scriptCount },
    ]),
  );
  const rows = projectCapabilityRows(
    ds.capabilityIdentities,
    ds.capabilityRevisions,
    ds.certificationReceipts,
    snapshotStats,
  );
  assert.equal(rows.filter((r) => r.kind === 'tool').length, 8);
  assert.equal(SKILLS_TOOLS_V22_SCENARIOS.length, 24);

  // Orthogonal posture keeps taskAuthorized strictly false (Governance owns ExecutionGrants)
  const gmrDef = ds.capabilityIdentities.find((d) => d.id === 'generated-media-review-skill')!;
  const gmrRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-generated-media-review-v13')!;
  const posture = deriveCapabilityOrthogonalPosture({
    definition: gmrDef,
    revision: gmrRev,
    structuralValidOutcome: 'pass',
    runtimeTestedOutcome: 'pass',
    certificationStatus: 'certified',
    quarantines: ds.quarantines,
  });
  assert.equal(posture.taskAuthorized, false);
  assert.equal(posture.revisionState, 'released');
  assert.equal(posture.availability, 'enabled');
});

test('V22.2 Package Engineering, Conditional Required Resources & Instruction Linter (SKT-01, SKT-02, SKT-03, Binary Anomaly)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  // SKT-01: Instruction-only skill (viral-hooks) with 0 scripts passes required-resource & entry-point validation
  const viralHooksRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-viral-hooks-snap')!;
  const hooksRes = validateRequiredResources({
    revision: viralHooksRev,
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
  });
  const hooksEp = validateEntryPointRegistration({
    revision: viralHooksRev,
    entryPoints: v22.entryPoints,
    resources: v22.packageResources,
  });
  assert.equal(hooksRes.outcome, 'pass');
  assert.equal(hooksEp.valid, true);
  assert.equal(hooksEp.outcome, 'not-applicable');

  // SKT-02: Deterministic skill missing mandatory registered entry point fails
  const timecodeRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-timecode-norm-v02')!;
  const tcRes = validateRequiredResources({
    revision: timecodeRev,
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
  });
  assert.equal(tcRes.outcome, 'fail');

  // SKT-03: Hybrid skill missing mandatory modelRequirementRef fails
  const hybridRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-hybrid-continuity-v03')!;
  const hybRes = validateRequiredResources({
    revision: hybridRev,
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
  });
  assert.equal(hybRes.outcome, 'fail');

  // Real repository binary anomaly (audience-avatar/scripts/ZCode-3.3.6-win-x64.exe) is flagged as unsupported binary
  const avatarRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-audience-avatar-snap')!;
  const avatarRes = validateRequiredResources({
    revision: avatarRev,
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
  });
  assert.equal(avatarRes.outcome, 'warn');
  assert.ok(
    avatarRes.unsupportedBinaries.includes('audience-avatar/scripts/ZCode-3.3.6-win-x64.exe'),
  );

  // Reference capability generated-media-review-skill exposes all 48 actual script paths from registry.generated.ts
  const gmrScripts = v22.packageResources.filter(
    (r) =>
      r.capabilityRevisionRef.revisionId === 'caprev-generated-media-review-v13' &&
      r.category === 'script',
  );
  assert.equal(gmrScripts.length, 48);

  // Instruction Linter distinguishes confirmed-structural from suspected-semantic tension
  const gmrExtDraft = ds.capabilityRevisions.find(
    (r) => r.id === 'caprev-generated-media-review-v14-extnet',
  )!;
  const lintFindings = lintSkillInstructions({
    revision: gmrExtDraft,
    instructionDoc: v22.instructionDocs.find((i) => i.id === 'cinst-gmr-v14-extnet'),
    mission: v22.missions.find((m) => m.id === 'cmis-gmr-v13'),
    resources: v22.packageResources,
    schemas: v22.contractSchemas,
    entryPoints: v22.entryPoints,
    failureContract: v22.failureContracts.find((fc) => fc.id === 'fc-media-review-v13'),
  });
  assert.ok(lintFindings.some((f) => f.kind === 'suspected-semantic'));
});

test('V22.3 Contracts, Domain-Scoped Failure Codes & Contract Sandbox (Sections 11, 12 & Section 28 Steps 5–7)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  const gmrIn = v22.contractSchemas.find((s) => s.id === 'csch-gmr-input-v13')!;
  const gmrOut = v22.contractSchemas.find((s) => s.id === 'csch-gmr-output-v13')!;
  const gmrFc = v22.failureContracts.find((fc) => fc.id === 'fc-media-review-v13')!;
  assert.equal(validateFailureContract(gmrFc).valid, true);

  // Media-specific failure code blocked_by_missing_ingest rejected on general-capability scope
  const badFc = validateFailureContract({
    id: 'fc-bad-scope',
    version: 'v0.1',
    domainScope: 'general-capability',
    rules: gmrFc.rules,
  });
  assert.equal(badFc.valid, false);

  // Valid SC-03 image review input & output fixtures pass local validation
  const validFx = v22.sandboxFixtures.find((f) => f.id === 'sbx-gmr-valid-sc03')!;
  const inOk = validateInputFixture(validFx.inputJson, gmrIn, gmrFc);
  const outOk = validateOutputFixture(validFx.expectedOutputJson, gmrOut, gmrFc);
  assert.equal(inOk.status, 'valid');
  assert.equal(inOk.simulatedValidationOnly, true);
  assert.equal(outOk.status, 'valid');

  // Missing normalizedMediaResultRef triggers blocked_by_missing_ingest escalating to external-media-result-ingest-skill
  const missingIngestFx = v22.sandboxFixtures.find((f) => f.id === 'sbx-gmr-missing-ingest')!;
  const inBlocked = validateInputFixture(missingIngestFx.inputJson, gmrIn, gmrFc);
  assert.equal(inBlocked.status, 'invalid');
  assert.equal(inBlocked.matchedFailureRule?.code, 'blocked_by_missing_ingest');
  assert.equal(
    inBlocked.matchedFailureRule?.escalationDestination,
    'external-media-result-ingest-skill',
  );

  // Unsupported JSON Schema constructs ($ref remote URL) return 'unsupported', never false 'valid'
  const unsupportedSchema = v22.contractSchemas.find(
    (s) => s.id === 'csch-unsupported-jsonschema',
  )!;
  const unsupRes = validateInputFixture(
    '{"remoteUri":"https://example.org/a.png"}',
    unsupportedSchema,
    gmrFc,
  );
  assert.equal(unsupRes.status, 'unsupported');
});

test('V22.4 Multi-Dimensional Effect Profiles, Provenance Trust & Retry Safety (SKT-04, SKT-18)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  // SKT-04: MCP-imported tool with unknown networkAccess & dataTransfer blocks effect validation & provenance
  const mcpEff = v22.effectProfiles.find((e) => e.id === 'eff-tool-mcpfetch-unknown')!;
  const mcpEffCheck = validateDeclaredEffects(mcpEff);
  assert.equal(mcpEffCheck.validForQualification, false);
  assert.equal(mcpEffCheck.outcome, 'unknown');
  assert.ok(mcpEffCheck.unknownDimensions.includes('networkAccess'));

  const mcpProv = v22.provenanceRecords.find((p) => p.id === 'prov-mcp-fetch')!;
  assert.equal(mcpProv.recordedIntegrityDigest, null); // Never fabricated!
  const mcpProvCheck = inspectProvenance(mcpProv);
  assert.equal(mcpProvCheck.trustOutcome, 'fail');

  // SKT-18: Non-idempotent external render dispatch strictly prohibits automatic retry after unknown_outcome
  const renderOp = v22.toolOperations.find((op) => op.id === 'top-external-render-dispatch')!;
  const renderEff = v22.effectProfiles.find((e) => e.id === renderOp.effectProfileRef)!;
  const renderRetryPol = v22.retryPolicies.find((p) => p.id === renderOp.retryPolicyRef)!;
  const retryUnknown = assessRetrySafety({
    operation: renderOp,
    effectProfile: renderEff,
    retryPolicy: renderRetryPol,
    lastFailureCode: 'unknown_outcome',
  });
  assert.equal(retryUnknown.autoRetryPermitted, false);
  assert.match(retryUnknown.cancellationTruth, /Best-effort cancellation only/);

  // Idempotent pure schema validator allows bounded retry on timeout, but NEVER on unknown_outcome
  const schemaOp = v22.toolOperations.find((op) => op.id === 'top-schema-validate')!;
  const schemaEff = v22.effectProfiles.find((e) => e.id === schemaOp.effectProfileRef)!;
  const schemaPol = v22.retryPolicies.find((p) => p.id === schemaOp.retryPolicyRef)!;
  assert.equal(
    assessRetrySafety({
      operation: schemaOp,
      effectProfile: schemaEff,
      retryPolicy: schemaPol,
      lastFailureCode: 'timeout',
    }).autoRetryPermitted,
    true,
  );
  assert.equal(
    assessRetrySafety({
      operation: schemaOp,
      effectProfile: schemaEff,
      retryPolicy: schemaPol,
      lastFailureCode: 'unknown_outcome',
    }).autoRetryPermitted,
    false,
  );
});

test('V22.5 Scoped Certification, Non-Inheritance, Expiration & 10-Checkpoint Readiness (SKT-05, SKT-06, SKT-16, SKT-17)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  // Image-scoped certification passes image/png and rejects video/mp4 (SKT-06)
  const gmrRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-generated-media-review-v13')!;
  const gmrCert = resolveCertificationStatus({
    revision: gmrRev,
    certifications: v22.certifications,
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(gmrCert.status, 'certified');
  assert.equal(
    matchCertificationScope({
      scope: gmrCert.activeCertification!.scope,
      requestedModality: 'image/png',
      requestedRuntimeEnvironments: ['demo-frontend-sandbox'],
      consumerId: 'AGT-014',
    }).matches,
    true,
  );
  assert.equal(
    matchCertificationScope({
      scope: gmrCert.activeCertification!.scope,
      requestedModality: 'video/mp4',
      requestedRuntimeEnvironments: ['demo-frontend-sandbox'],
      consumerId: 'AGT-014',
    }).matches,
    false,
  );

  // Child draft revision NEVER inherits parent v1.3 certification
  const gmrDraft = ds.capabilityRevisions.find(
    (r) => r.id === 'caprev-generated-media-review-v14-extnet',
  )!;
  const draftCert = resolveCertificationStatus({
    revision: gmrDraft,
    certifications: v22.certifications,
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(draftCert.status, 'unverified');

  // Empty allowedConsumerRefs / runtimeScopeRefs NEVER grant wildcard access
  const emptyScopeCert = resolveCertificationStatus({
    revision: gmrDraft,
    certifications: [
      {
        ...gmrCert.activeCertification!,
        id: 'cert-empty-wildcard-attempt',
        capabilityRevisionRef: gmrDraft.id,
        scope: {
          ...gmrCert.activeCertification!.scope,
          allowedConsumerRefs: [],
        },
      },
    ],
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(emptyScopeCert.status, 'blocked');

  // SKT-16: Expired certification (validUntil 2026-11-01 < 2026-12-12) returns 'expired'
  const commentRev = ds.capabilityRevisions.find(
    (r) => r.id === 'caprev-story-comment-mining-skill-snap',
  )!;
  const expiredCert = resolveCertificationStatus({
    revision: commentRev,
    certifications: v22.certifications,
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(expiredCert.status, 'expired');

  // SKT-05: Prototype skill with 100 audit quality & 0 findings is blocked for release readiness
  const protoDef = ds.capabilityIdentities.find((d) => d.id === 'scene-prompt-packager-skill')!;
  const protoRev = ds.capabilityRevisions.find(
    (r) => r.capabilityId === 'scene-prompt-packager-skill',
  )!;
  const protoReadiness = evaluateApplicableEvidenceChecks({
    definition: protoDef,
    revision: protoRev,
    purpose: 'release',
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
    inputSchema: v22.contractSchemas.find((s) => s.id === 'sch-scene-brief-in'),
    outputSchema: v22.contractSchemas.find((s) => s.id === 'sch-media-review-out'),
    failureContract: v22.failureContracts[3],
    dependencies: v22.dependencies,
    allDefinitions: ds.capabilityIdentities,
    allRevisions: ds.capabilityRevisions,
    runtimes: v22.runtimeRequirements,
    allSchemas: v22.contractSchemas,
    effectProfile: v22.effectProfiles.find((e) => e.id === 'eff-instruction-pure'),
    provenance: undefined,
    certifications: v22.certifications,
    quarantines: ds.quarantines,
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(protoReadiness.decision, 'blocked');
  assert.equal(protoReadiness.checks.length, 10);

  // SKT-17: Quarantined capability resolves availability to 'quarantined'
  const autoClipDef = ds.capabilityIdentities.find((d) => d.id === 'short-form-auto-clip-skill')!;
  const autoClipRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-autoclip-v08')!;
  assert.equal(
    resolveCapabilityAvailability(autoClipDef, autoClipRev, ds.quarantines),
    'quarantined',
  );
});

test('V22.6 Dependency Intelligence, Mandatory Cycles vs Harmless Peers & Redacted Blast Radius (SKT-07, SKT-08, SKT-09, SKT-10, SKT-21)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  // SKT-07: Missing/disabled required dependency blocks video-editor-handoff-skill
  const vehRev = ds.capabilityRevisions.find(
    (r) => r.capabilityId === 'video-editor-handoff-skill',
  )!;
  const vehDeps = resolvePinnedDependencies({
    revision: vehRev,
    dependencies: v22.dependencies,
    allDefinitions: ds.capabilityIdentities,
    allRevisions: ds.capabilityRevisions,
    runtimes: v22.runtimeRequirements,
    schemas: v22.contractSchemas,
    quarantines: ds.quarantines,
  });
  assert.equal(vehDeps.allMandatorySatisfied, false);

  // SKT-08: Disabled optional OCR tool on generated-media-review-skill degrades gracefully without blocking
  const gmrRev = ds.capabilityRevisions.find((r) => r.id === 'caprev-generated-media-review-v13')!;
  const gmrDeps = resolvePinnedDependencies({
    revision: gmrRev,
    dependencies: v22.dependencies,
    allDefinitions: ds.capabilityIdentities,
    allRevisions: ds.capabilityRevisions,
    runtimes: v22.runtimeRequirements,
    schemas: v22.contractSchemas,
    quarantines: ds.quarantines,
  });
  assert.equal(gmrDeps.allMandatorySatisfied, true);
  assert.equal(gmrDeps.degradedOptionalCount, 1);

  // SKT-09 vs SKT-10: Mandatory cycle (cycle-alpha <-> cycle-beta) caught; reciprocal peer (GMR <-> story-asset-manifest) NOT misclassified as cycle!
  const cycleReport = detectMandatoryDependencyCycles(v22.dependencies, ds.capabilityRevisions);
  assert.equal(cycleReport.hasMandatoryCycle, true);
  assert.equal(cycleReport.cycles.length, 1);
  assert.ok(cycleReport.cycles[0].includes('cycle-alpha-packager-skill'));
  assert.ok(!cycleReport.cycles[0].includes('generated-media-review-skill'));

  // SKT-21 & Foreign Workspace Redaction: Blast radius preserves pinned consumers and redacts vas-workspace binding in VAS
  const impact = deriveDependencyImpact({
    capabilityId: 'generated-media-review-skill',
    revisionId: 'caprev-generated-media-review-v13',
    consumerBindings: v22.capabilityConsumerBindings,
    dependencies: v22.dependencies,
    revisions: ds.capabilityRevisions,
    packs: v22.capabilityPacks,
    certifications: v22.certifications,
    workspaceId: 'VAS',
    scopeMode: 'workspace-operational',
  });
  assert.equal(impact.preservesPinnedConsumers, true);
  assert.equal(impact.authorizedConsumers.length, 4);
  assert.equal(impact.redactedForeignWorkspaceConsumerCount, 1);
  assert.ok(
    !impact.authorizedConsumers.some((c) => c.consumerId === 'wf-vsa-confidential-clinical-09'),
  );
});

test('V22.7 Overlap Jaccard, Identity/Alias Collisions, Genome Diff, Schema Drift & Migration Staleness (SKT-11..15, Section 23–24)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  // SKT-11 & SKT-12: Duplicate canonical identity & ambiguous compatibility alias caught
  const collisions = detectCanonicalNameCollision({
    definitions: ds.capabilityIdentities,
    toolOperations: v22.toolOperations,
    aliases: v22.aliases,
  });
  assert.ok(
    collisions.some(
      (c) => c.kind === 'duplicate-canonical-name' && c.identifier === 'story-asset-manifest-skill',
    ),
  );
  assert.ok(
    collisions.some((c) => c.kind === 'ambiguous-alias' && c.identifier === 'media-handoff-router'),
  );
  assert.equal(
    resolveCapabilityAlias('generated-media-review', ds.capabilityIdentities, v22.aliases).status,
    'resolved',
  );
  assert.equal(
    resolveCapabilityAlias('media-handoff-router', ds.capabilityIdentities, v22.aliases).status,
    'ambiguous',
  );

  // SKT-13: Explainable Jaccard overlap returns 'not-comparable' on empty script fingerprints (never 0)
  const emptyJaccard = calculateReferenceSetOverlap([], ['a'], 'Script Fingerprints');
  assert.equal(emptyJaccard.comparable, false);
  assert.equal(emptyJaccard.ratio, null);

  // SKT-14: Directional schema compatibility flags removed required output defectManifest as BREAKING
  const outV13 = v22.contractSchemas.find((s) => s.id === 'csch-gmr-output-v13')!;
  const outV20Break = v22.contractSchemas.find((s) => s.id === 'csch-gmr-output-v20-breaking')!;
  const schemaCompat = assessSchemaCompatibility(outV13, outV20Break);
  assert.equal(schemaCompat.compatibility, 'breaking');

  // SKT-15: New external network requirement with identical I/O schemas flags SECURITY-SENSITIVE & invalidates certification
  const gmrV13 = ds.capabilityRevisions.find((r) => r.id === 'caprev-generated-media-review-v13')!;
  const gmrV14Ext = ds.capabilityRevisions.find(
    (r) => r.id === 'caprev-generated-media-review-v14-extnet',
  )!;
  const gmrIn = v22.contractSchemas.find((s) => s.id === 'csch-gmr-input-v13')!;
  const diffExt = compareCapabilityRevisions({
    baseline: gmrV13,
    candidate: gmrV14Ext,
    baselineMission: v22.missions[0],
    candidateMission: v22.missions[0],
    baselineInputSchema: gmrIn,
    candidateInputSchema: gmrIn,
    baselineOutputSchema: outV13,
    candidateOutputSchema: outV13,
    baselineEffect: v22.effectProfiles.find((e) => e.id === 'eff-gmr-v13'),
    candidateEffect: v22.effectProfiles.find((e) => e.id === 'eff-gmr-v14-extnet'),
  });
  assert.equal(diffExt.inputCompatibility, 'compatible');
  assert.equal(diffExt.outputCompatibility, 'compatible');
  assert.equal(diffExt.overallClassification, 'security-sensitive');
  assert.equal(diffExt.invalidatesSecurityReview, true);
  assert.equal(diffExt.invalidatesCertification, true);
  assert.equal(detectSchemaDrift(diffExt).severity, 'breaking-or-security');

  const consumerImp = inspectCapabilityConsumerImpact({
    candidateRevision: gmrV14Ext,
    diffReport: diffExt,
    consumerBindings: v22.capabilityConsumerBindings,
    workspaceId: 'VAS',
    scopeMode: 'workspace-operational',
  });
  assert.equal(consumerImp.redactedForeignCount, 1);

  // Stale consumer migration proposal CMIG-502-STALE is invalidated when consumer revision changes
  const staleProp = v22.capabilityMigrationProposals.find((p) => p.id === 'CMIG-502-STALE')!;
  const staleCb = v22.capabilityConsumerBindings.find((b) => b.id === staleProp.consumerBindingId);
  const migVal = validateCapabilityMigrationProposal({
    proposal: staleProp,
    consumerBinding: staleCb,
    targetDefinition: ds.capabilityIdentities.find((d) => d.id === 'generated-media-review-skill'),
    targetRevision: gmrV13,
    certifications: v22.certifications,
    quarantines: ds.quarantines,
    diffReport: diffExt,
    activePolicyRevisionId: 'v2.0',
    nowIso: '2026-12-12T12:00:00Z',
  });
  assert.equal(migVal.isStale, true);
  assert.equal(migVal.eligibleForOwnerApproval, false);

  // Audit finding applicability waives no_agent_metadata for VAS skills
  const noAgentFinding = v22.auditFindings.find((f) => f.auditRule === 'no_agent_metadata')!;
  const appRes = evaluateFindingApplicability({
    finding: noAgentFinding,
    revision: gmrV13,
  });
  assert.equal(appRes.effectiveApplicability, 'not-applicable-for-contract');

  // Progressive loading & Reference-only Capability Packs (Sections 22 & 23)
  const prog = buildProgressiveLoadingPreview({
    revision: gmrV13,
    resources: v22.packageResources,
    entryPoints: v22.entryPoints,
  });
  assert.equal(prog.layers.length, 4);
  assert.equal(prog.layers[3].status, 'inert-preview-only');

  const packHandoff = buildReferenceOnlyPackProposal({
    pack: v22.capabilityPacks[0],
    targetConsumerKind: 'Creative Workflows V12',
    targetConsumerId: 'wf-sc03-visual-pack',
  });
  assert.equal(packHandoff.assignsExecutionOrder, false);
  assert.equal(packHandoff.createsExecutableGraphEdges, false);
});

test('V22.8 Intelligent Capability Resolver Hard Gates & Untrusted Import Security (Section 21, Section 28 Steps 13–16, SKT-06, SKT-19, SKT-20, SKT-22, SKT-23)', () => {
  const ds = createAiSystemFixtureDataset();
  const v22 = ds.v22Capabilities;

  const runResolver = (presetId: string) =>
    resolveCapabilityForTask({
      request: v22.resolutionPresets.find((p) => p.id === presetId)!,
      definitions: ds.capabilityIdentities,
      revisions: ds.capabilityRevisions,
      schemas: v22.contractSchemas,
      effectProfiles: v22.effectProfiles,
      provenanceRecords: v22.provenanceRecords,
      modelRequirements: v22.modelRequirements,
      dependencies: v22.dependencies,
      runtimes: v22.runtimeRequirements,
      certifications: v22.certifications,
      quarantines: ds.quarantines,
      permissionPolicies: ds.permissionPolicies,
      modelRoutes: ds.modelRoutes,
      models: ds.models,
      providers: ds.providers,
      pricingFixtures: ds.pricingFixtures,
      nowIso: '2026-12-12T12:00:00Z',
    });

  // Step 13: SC-03 still-image review resolves eligible generated-media-review-skill@v1.3-demo with authorizationRequired=true
  const imgRes = runResolver('task-req-sc03-image-review');
  assert.equal(imgRes.kind, 'eligible-candidates');
  if (imgRes.kind === 'eligible-candidates') {
    assert.equal(imgRes.proposedSelectionRef, 'caprev-generated-media-review-v13');
    assert.equal(imgRes.authorizationRequired, true);
    // Blocked candidates NEVER receive a preferenceScore!
    for (const c of imgRes.candidates.filter((x) => x.eligibility !== 'eligible')) {
      assert.equal(c.preferenceScore, null);
    }
  }

  // Steps 14–15 (SKT-06): Video review pinned to still-image GMR is rejected by certification scope -> Gap Report + Video Alternative
  const vidPinnedRes = runResolver('task-req-sc03-video-pinned-gmr');
  assert.equal(vidPinnedRes.kind, 'capability-gap');
  if (vidPinnedRes.kind === 'capability-gap') {
    assert.ok(
      vidPinnedRes.gapReport.qualifiedAlternatives.some((a) =>
        a.capabilityRevisionRef.includes('generated-video-temporal-review-skill'),
      ),
    );
  }

  // Step 16: Unpinned video/mp4 review selects qualified video-certified alternative generated-video-temporal-review-skill
  const vidUnpinnedRes = runResolver('task-req-sc04-video-unpinned');
  assert.equal(vidUnpinnedRes.kind, 'eligible-candidates');
  if (vidUnpinnedRes.kind === 'eligible-candidates') {
    assert.equal(vidUnpinnedRes.proposedSelectionRef, 'caprev-video-temporal-review-v10');
  }

  // SKT-20: 3D Volumetric NeRF Relighting returns explicit CapabilityGapReport with zero fallback
  const nerfRes = runResolver('task-req-volumetric-nerf');
  assert.equal(nerfRes.kind, 'capability-gap');

  // SKT-19: Foreign vas-workspace capability requested inside VAS workspace is blocked by workspace isolation
  const crossWsRes = runResolver('task-req-cross-workspace-vsa');
  assert.equal(crossWsRes.kind, 'capability-gap');
  assert.ok(crossWsRes.candidates[0].hardGateFailures.includes('cross-workspace-restricted'));

  // SKT-22: Untrusted manifest privilege claims (certified, released, executionGrants) are stripped; revision forced to draft
  const grantClaimVal = validateImportedManifest(v22.sampleUntrustedGrantManifestJson);
  assert.equal(grantClaimVal.valid, true);
  assert.equal(grantClaimVal.status, 'accepted-as-unverified-draft');
  assert.ok(grantClaimVal.strippedUnauthorizedFields.includes('certified'));
  assert.ok(grantClaimVal.strippedUnauthorizedFields.includes('executionGrants'));
  assert.equal(
    resolveCapabilityRevisionState(
      ds.capabilityRevisions.find((r) => r.id === 'caprev-viral-hooks-snap')!,
    ),
    'draft',
  );

  // SKT-23: Traversal & host-drive resource paths deterministically rejected
  const pathVal = validateResourcePaths([
    'valid-skill/SKILL.md',
    '../secrets/host-env.json',
    'C:\\Windows\\System32\\cmd.exe',
    'https://remote.example/payload.py',
  ]);
  assert.equal(pathVal.valid, false);
  assert.equal(pathVal.rejectedPaths.length, 3);

  const traversalVal = validateImportedManifest(v22.sampleTraversalManifestJson);
  assert.equal(traversalVal.valid, false);

  // Embedded API secret rejected
  const secretVal = validateImportedManifest(v22.sampleSecretManifestJson);
  assert.equal(secretVal.valid, false);
});
