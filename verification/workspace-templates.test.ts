import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TEMPLATE_PARTS,
  MAX_CUSTOM_TEMPLATE_BYTES,
  TEMPLATE_DECAY_POLICY,
  TEMPLATE_SLA_DEFAULTS,
  addDays,
  buildContractDraftFromTemplate,
  buildTemplateCardModel,
  buildTemplateRequestArtifact,
  clockDemoDurationMs,
  detectNameDomain,
  draftWorkspaceNiche,
  evaluateAgentFamilyAvailability,
  findTemplate,
  formatSuccessPercent,
  normalizeAgentFamilyInput,
  normalizeTemplateSearch,
  orderTemplatesForGallery,
  parseCustomTemplate,
  parseCustomTemplateJson,
  resolveEffectiveCreationPlan,
  resolveTemplateSeedPlan,
  resolveTemplateTemporalReading,
  searchTemplates,
  suggestWorkspaceNames,
  suggestedToneForTemplate,
  templateAgeDays,
  templateCategories,
  templateDecayState,
  templateFieldAccent,
  templateMediaKinds,
  templatePreviewStats,
  workspaceNameFingerprint,
  workspaceNameFingerprintHue,
  workspaceTemplates,
  type WorkspaceTemplate,
} from '../src/lib/workspaces/templates.ts';
import {
  MAX_WORKSPACE_NAME,
  MAX_WORKSPACE_TAGS,
  MAX_WORKSPACE_TAG_LEN,
  activeContract,
  applyCommand,
  buildCloneDnaProjection,
  deriveUniqueCloneName,
  exportWorkspaceDna,
  normalizeWorkspaceTags,
  parseWorkspaceDna,
  runCreationDryRun,
  secondaryThemeForWorkspace,
  seedCatalog,
  themeForWorkspace,
  validateWorkspaceName,
  visibleCharCount,
  workspacePaletteStyle,
} from '../src/lib/workspaces/catalog.ts';

test('WSC-01 S1: built-in templates cover all 5 categories with latest tone recommendations and EN/AR metadata', () => {
  assert.equal(workspaceTemplates.length, 5);
  assert.deepEqual(
    templateCategories.map((c) => c.id),
    ['all', 'educational', 'medical', 'tech', 'history', 'general'],
  );
  assert.equal(suggestedToneForTemplate('medical-campaign'), 'blue');
  assert.equal(suggestedToneForTemplate('documentary-history'), 'amber');
  assert.equal(suggestedToneForTemplate('tech-podcast'), 'violet');
  assert.equal(suggestedToneForTemplate('edu-youtube'), 'teal');
  assert.equal(suggestedToneForTemplate('smart-empty'), 'teal');

  for (const tpl of workspaceTemplates) {
    assert.ok(tpl.nameAr.trim().length > 0);
    assert.ok(tpl.nameEn.trim().length > 0);
    assert.ok(tpl.descriptionAr.trim().length > 0);
    assert.ok(tpl.descriptionEn.trim().length > 0);
    assert.ok(tpl.version === '1.0.0');
  }
});

test('WSC-01 S1: canonical resolveTemplateSeedPlan matches createWorkspace 1:1 (including specialtyTasks, dedup, and offsets)', () => {
  const base = seedCatalog();
  const today = '2026-05-10';
  const edu = findTemplate('edu-youtube')!;
  const plan = resolveTemplateSeedPlan(edu, today);
  const stats = templatePreviewStats(edu, today);

  assert.equal(plan.projectCount, stats.projects);
  assert.equal(plan.totalMilestoneCount, stats.totalMilestones);
  assert.equal(plan.specialtyTaskCount, edu.specialtyTasks!.length);

  const res = applyCommand(base, {
    type: 'createWorkspace',
    name: 'أكاديمية الدروس',
    niche: '',
    templateId: 'edu-youtube',
    today,
    now: '2026-05-10T09:00:00.000Z',
  });
  const wsId = res.createdWorkspace!.workspaceId;
  const ws = res.state.workspaces.find((w) => w.workspaceId === wsId)!;
  const createdProjects = res.state.projects.filter((p) => p.workspaceId === wsId);

  assert.equal(ws.templateId, 'edu-youtube');
  assert.equal(ws.templateProvenance?.templateId, 'edu-youtube');
  assert.equal(ws.templateProvenance?.version, '1.0.0');
  assert.equal(ws.templateProvenance?.isCustom, false);
  assert.equal(ws.niche, edu.defaultNiche);
  assert.equal(ws.tone, 'teal');
  assert.equal(createdProjects.length, plan.projectCount);

  const createdMilestoneCount = createdProjects.reduce((sum, p) => sum + p.milestones.length, 0);
  assert.equal(createdMilestoneCount, plan.totalMilestoneCount);

  // First starter project receives deduplicated sorted project milestones + specialtyTasks
  const firstCreated = createdProjects.find((p) => p.title === plan.projects[0].title)!;
  assert.deepEqual(
    firstCreated.milestones.map((m) => ({ kind: m.kind, date: m.date, note: m.note })),
    plan.projects[0].milestones.map((m) => ({ kind: m.kind, date: m.date, note: m.note })),
  );
  assert.equal(firstCreated.milestones[0].date, addDays(today, 2));
  // Without explicit opt-in, NO governance contract is created
  assert.equal(activeContract(res.state, wsId), undefined);
});

test('WSC-01 S1: empty workspace (no template) vs Smart Empty preserves strict empty boundary', () => {
  const base = seedCatalog();
  const emptyRes = applyCommand(base, {
    type: 'createWorkspace',
    name: 'Blank Editorial Scope',
    niche: 'Clean slate workspace',
    now: '2026-05-10T09:00:00.000Z',
  });
  const emptyId = emptyRes.createdWorkspace!.workspaceId;
  assert.equal(emptyRes.state.projects.filter((p) => p.workspaceId === emptyId).length, 0);
  assert.equal(activeContract(emptyRes.state, emptyId), undefined);
  assert.equal(
    emptyRes.state.workspaces.find((w) => w.workspaceId === emptyId)?.templateId,
    undefined,
  );

  const smartRes = applyCommand(base, {
    type: 'createWorkspace',
    name: 'Smart Starter Scope',
    niche: '',
    templateId: 'smart-empty',
    today: '2026-05-10',
    now: '2026-05-10T09:00:00.000Z',
  });
  const smartId = smartRes.createdWorkspace!.workspaceId;
  const smartProjects = smartRes.state.projects.filter((p) => p.workspaceId === smartId);
  assert.equal(smartProjects.length, 1);
  assert.equal(smartProjects[0].status, 'Draft');
  assert.equal(smartProjects[0].milestones.length, 1);
  assert.equal(activeContract(smartRes.state, smartId), undefined);
});

test('WSC-01 S1: optional template governance attaches ONLY as unsigned draft on explicit opt-in and enforces atomic rollback', () => {
  const base = seedCatalog();
  const res = applyCommand(base, {
    type: 'createWorkspace',
    name: 'عيادة التوعية الطبية',
    niche: '',
    templateId: 'medical-campaign',
    attachTemplateContract: true,
    today: '2026-05-10',
    now: '2026-05-10T09:00:00.000Z',
  });
  const wsId = res.createdWorkspace!.workspaceId;
  const ws = res.state.workspaces.find((w) => w.workspaceId === wsId)!;
  const contract = activeContract(res.state, wsId);

  assert.equal(ws.tone, 'blue');
  assert.ok(contract);
  assert.equal(contract.status, 'active');
  assert.equal(contract.signature, null);
  assert.equal(contract.isolation, 'dedicated');
  assert.ok(contract.owner.name.includes('Unassigned'));
  assert.equal(contract.resources.maxProjects, 12);
  assert.equal(contract.resources.maxActiveProjects, 3);

  // Attempting to opt-in on a template without governancePreset throws atomically
  assert.throws(
    () =>
      applyCommand(base, {
        type: 'createWorkspace',
        name: 'No Gov Opt In',
        niche: 'Test',
        templateId: 'smart-empty',
        attachTemplateContract: true,
        today: '2026-05-10',
        now: '2026-05-10T09:00:00.000Z',
      }),
    /governance preset/i,
  );

  // Invalid contract draft (maxActiveProjects > maxProjects) rolls back completely
  assert.throws(() =>
    applyCommand(base, {
      type: 'createWorkspace',
      name: 'Atomic Failure Scope',
      niche: 'Test',
      now: '2026-05-10T09:00:00.000Z',
      contract: {
        ...buildContractDraftFromTemplate(findTemplate('medical-campaign')!, '2026-05-10')!,
        resources: { maxProjects: 2, maxActiveProjects: 5 },
      },
    }),
  );
  assert.ok(!base.workspaces.some((w) => w.name === 'Atomic Failure Scope'));

  // Missing valid start date rejects atomically
  assert.throws(
    () =>
      applyCommand(base, {
        type: 'createWorkspace',
        name: 'Missing Date Scope',
        niche: 'Test',
        templateId: 'edu-youtube',
      }),
    /start date/i,
  );
});

test('WSC-01 S1: strict custom JSON template import validates bytes, prototype safety, enums, collisions, quotas, and safe provenance', () => {
  // Reject oversized JSON before parse
  const giant =
    '{"templateId":"big","padding":"' + 'a'.repeat(MAX_CUSTOM_TEMPLATE_BYTES + 10) + '"}';
  assert.equal(parseCustomTemplateJson(giant).ok, false);

  // Reject malformed JSON
  assert.equal(parseCustomTemplateJson('{bad json').ok, false);

  // Reject prototype pollution
  assert.equal(
    parseCustomTemplateJson(
      '{"templateId":"safe","nameAr":"أ","descriptionAr":"ب","defaultNiche":"ج","projects":[],"__proto__":{"polluted":true}}',
    ).ok,
    false,
  );

  // Reject unknown tone / category instead of silent downgrade
  assert.equal(
    parseCustomTemplate({
      templateId: 'bad-tone',
      nameAr: 'اختبار',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      defaultTone: 'neon-pink',
      projects: [],
    }).ok,
    false,
  );
  assert.equal(
    parseCustomTemplate({
      templateId: 'bad-cat',
      nameAr: 'اختبار',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      category: 'illegal-cat',
      projects: [],
    }).ok,
    false,
  );

  // Reject built-in and existing custom ID collisions
  assert.equal(
    parseCustomTemplate({
      templateId: 'edu-youtube',
      nameAr: 'مكرر',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      projects: [],
    }).ok,
    false,
  );
  assert.equal(
    parseCustomTemplate(
      {
        templateId: 'my-studio',
        nameAr: 'مكرر',
        descriptionAr: 'وصف',
        defaultNiche: 'مجال',
        projects: [],
      },
      ['custom-my-studio'],
    ).ok,
    false,
  );

  // Reject smuggled signed contract fields and invalid project capacity in governancePreset
  assert.equal(
    parseCustomTemplate({
      templateId: 'smuggled-gov',
      nameAr: 'اختبار',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      projects: [
        { title: 'P1', brief: 'B1' },
        { title: 'P2', brief: 'B2' },
      ],
      governancePreset: {
        ownerRole: 'Lead',
        isolation: 'isolated',
        maxProjects: 1,
        maxActiveProjects: 1,
        allowedChannels: ['youtube'],
        allowedAgentFamilies: ['script'],
      },
    }).ok,
    false,
  );
  assert.equal(
    parseCustomTemplate({
      templateId: 'smuggled-sig',
      nameAr: 'اختبار',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      projects: [],
      governancePreset: {
        ownerRole: 'Lead',
        isolation: 'isolated',
        maxProjects: 5,
        maxActiveProjects: 2,
        allowedChannels: ['youtube'],
        allowedAgentFamilies: ['script'],
        signature: { fake: true },
      },
    }).ok,
    false,
  );

  // Valid custom JSON imports cleanly, deduplicates milestones, and persists safe templateProvenance
  const valid = parseCustomTemplateJson(
    JSON.stringify({
      templateId: 'science-series',
      version: '1.2.0',
      category: 'educational',
      nameAr: 'سلسلة العلوم البصرية',
      nameEn: 'Visual Science Series',
      descriptionAr: 'قالب مخصص للعلوم والتجارب البصرية',
      defaultNiche: 'علوم وتجارب بصرية مبسطة',
      defaultTone: 'blue',
      tags: ['علوم', 'تجارب'],
      outputKinds: ['Explainer Video'],
      recommendedChannels: ['youtube'],
      recommendedAgentFamilies: ['research', 'script'],
      projects: [
        {
          title: 'تجربة الضوء الأولى',
          brief: 'شرح الانكسار البصري بأمثلة عملية.',
          milestones: [
            { kind: 'Review', offsetDays: 2, note: 'مراجعة علمية' },
            { kind: 'Recording', offsetDays: 5, note: 'تصوير التجربة' },
          ],
        },
      ],
      specialtyTasks: [
        // Exact duplicate of project milestone should be deduplicated deterministically
        { kind: 'Review', offsetDays: 2, note: 'مراجعة علمية' },
        { kind: 'Deadline', offsetDays: 7, note: 'اعتماد الرسوم البيانية' },
      ],
    }),
  );
  assert.equal(valid.ok, true);
  if (!valid.ok) return;
  assert.equal(valid.template.templateId, 'custom-science-series');
  assert.equal(valid.template.isCustom, true);

  const plan = resolveTemplateSeedPlan(valid.template, '2026-06-01');
  assert.equal(plan.deduplicatedCount, 1);
  assert.equal(plan.totalMilestoneCount, 3);

  const created = applyCommand(seedCatalog(), {
    type: 'createWorkspace',
    name: 'مختبر الفيزياء',
    niche: '',
    customTemplate: valid.template,
    today: '2026-06-01',
    now: '2026-06-01T10:00:00.000Z',
  });
  const ws = created.state.workspaces.find(
    (w) => w.workspaceId === created.createdWorkspace!.workspaceId,
  )!;
  assert.equal(ws.templateId, 'custom-science-series');
  assert.deepEqual(ws.templateProvenance, {
    templateId: 'custom-science-series',
    version: '1.2.0',
    nameAr: 'سلسلة العلوم البصرية',
    nameEn: 'Visual Science Series',
    isCustom: true,
  });
});

test('WSC-01 S1: canonical name validation, strict tags, custom accents, and full DNA/fork/identity round-trip', () => {
  let state = seedCatalog();

  // Short name (< 3 chars) is non-blocking advisory warning (valid: true)
  const shortCheck = validateWorkspaceName(state, 'AI');
  assert.equal(shortCheck.valid, true);
  assert.equal(shortCheck.status, 'warning');
  assert.equal(shortCheck.code, 'short-advisory');

  // Empty and > 80 chars are blocking errors
  assert.equal(validateWorkspaceName(state, '   ').valid, false);
  assert.equal(validateWorkspaceName(state, 'x'.repeat(MAX_WORKSPACE_NAME + 1)).valid, false);

  // Duplicate check includes archived workspaces case-insensitively
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: 'history-atlas',
    expected: 1,
    now: '2026-05-10T09:00:00.000Z',
  }).state;
  const archivedDup = validateWorkspaceName(state, '  history  ');
  assert.equal(archivedDup.valid, false);
  assert.equal(archivedDup.status, 'duplicate');
  assert.equal(archivedDup.conflictWorkspace?.archived, true);

  // Tags: preserves Arabic diacritics, rejects overflow (> 8) or > 24 visible chars strictly
  assert.deepEqual(normalizeWorkspaceTags([' تَعْلِيمِيّ ', 'تَعْلِيمِيّ', 'YouTube']), [
    'تَعْلِيمِيّ',
    'YouTube',
  ]);
  assert.throws(
    () => normalizeWorkspaceTags(Array.from({ length: MAX_WORKSPACE_TAGS + 1 }, (_, i) => `t${i}`)),
    /at most/i,
  );
  assert.throws(() => normalizeWorkspaceTags(['a'.repeat(MAX_WORKSPACE_TAG_LEN + 1)]), /at most/i);

  // Create with tags + primary & secondary custom accents
  const created = applyCommand(state, {
    type: 'createWorkspace',
    name: 'AI',
    niche: 'Short-named valid workspace with tags and custom palette',
    tone: 'violet',
    tags: ['تَقْنِيّ', 'AI'],
    accent: { hue: 285, chroma: 0.14 },
    secondaryAccent: { hue: 190, chroma: 0.11 },
    now: '2026-05-10T09:00:00.000Z',
  });
  const wsId = created.createdWorkspace!.workspaceId;
  const ws = created.state.workspaces.find((w) => w.workspaceId === wsId)!;
  assert.deepEqual(ws.tags, ['تَقْنِيّ', 'AI']);
  assert.deepEqual(ws.accent, { hue: 285, chroma: 0.14 });
  assert.deepEqual(ws.secondaryAccent, { hue: 190, chroma: 0.11 });
  assert.equal(themeForWorkspace(ws).hue, 285);
  assert.equal(secondaryThemeForWorkspace(ws)?.hue, 190);
  assert.ok(workspacePaletteStyle(ws).includes('--accent-2-h:190'));

  // DNA export -> parse -> import preserves tags, accents & provenance cleanly
  const dna = exportWorkspaceDna(created.state, wsId);
  const parsedDna = parseWorkspaceDna(JSON.stringify(dna));
  assert.equal(parsedDna.ok, true);
  if (!parsedDna.ok) return;
  const imported = applyCommand(created.state, {
    type: 'importWorkspaceDna',
    dna: parsedDna.dna,
    name: 'AI Imported',
    status: 'active',
    now: '2026-05-10T10:00:00.000Z',
  });
  const importedWs = imported.state.workspaces.find(
    (w) => w.workspaceId === imported.createdWorkspace!.workspaceId,
  )!;
  assert.deepEqual(importedWs.tags, ['تَقْنِيّ', 'AI']);
  assert.deepEqual(importedWs.accent, { hue: 285, chroma: 0.14 });
  assert.deepEqual(importedWs.secondaryAccent, { hue: 190, chroma: 0.11 });

  // Fork preserves tags & custom accents while stripping contracts
  const forked = applyCommand(created.state, {
    type: 'forkWorkspace',
    workspaceId: wsId,
    expected: 1,
    name: 'AI Fork',
    now: '2026-05-10T10:05:00.000Z',
  });
  const forkedWs = forked.state.workspaces.find(
    (w) => w.workspaceId === forked.createdWorkspace!.workspaceId,
  )!;
  assert.deepEqual(forkedWs.tags, ['تَقْنِيّ', 'AI']);
  assert.deepEqual(forkedWs.accent, { hue: 285, chroma: 0.14 });
  assert.deepEqual(forkedWs.secondaryAccent, { hue: 190, chroma: 0.11 });

  // setWorkspaceIdentity distinguishes omitted (preserve) vs explicit null (clear)
  const kept = applyCommand(created.state, {
    type: 'setWorkspaceIdentity',
    workspaceId: wsId,
    expected: 1,
    persona: {
      goal: 'Ship clear demos',
      audience: 'Engineers',
      voiceTone: 'technical',
      constraints: [],
    },
    goals: [],
  });
  const keptWs = kept.state.workspaces.find((w) => w.workspaceId === wsId)!;
  assert.deepEqual(keptWs.tags, ['تَقْنِيّ', 'AI']);
  assert.deepEqual(keptWs.accent, { hue: 285, chroma: 0.14 });

  const cleared = applyCommand(kept.state, {
    type: 'setWorkspaceIdentity',
    workspaceId: wsId,
    expected: 2,
    persona: {
      goal: 'Ship clear demos',
      audience: 'Engineers',
      voiceTone: 'technical',
      constraints: [],
    },
    goals: [],
    tags: null,
    accent: null,
    secondaryAccent: null,
  });
  const clearedWs = cleared.state.workspaces.find((w) => w.workspaceId === wsId)!;
  assert.equal(clearedWs.tags, undefined);
  assert.equal(clearedWs.accent, undefined);
  assert.equal(clearedWs.secondaryAccent, undefined);
});

test('WSC-01 S1/S2: search normalization, domain hints, collision-filtered suggestions, and local drafting', () => {
  // Arabic diacritics & alef normalization match without mutating template titles
  assert.equal(normalizeTemplateSearch('تَعْلِيمِيّ / يُوتْيُوب'), 'تعليمي / يوتيوب');
  const found = searchTemplates(workspaceTemplates, 'تعليمي', 'all');
  assert.ok(found.some((t) => t.templateId === 'edu-youtube'));
  assert.equal(found.find((t) => t.templateId === 'edu-youtube')?.nameAr, 'تعليمي / يوتيوب');

  // Pinned selected template remains visible even when category filter excludes it
  const pinned = searchTemplates(workspaceTemplates, '', 'tech', 'medical-campaign');
  assert.equal(pinned[0].templateId, 'medical-campaign');

  // Domain detection & collision-filtered suggestions
  assert.equal(detectNameDomain('عيادة القلب')?.domain, 'health');
  assert.equal(detectNameDomain('Historical Maps')?.domain, 'history');
  const existing = ['عيادة التوعية الطبية', 'Clinical Briefing Lab'];
  const suggestions = suggestWorkspaceNames('طبي', existing, 'medical-campaign');
  assert.ok(suggestions.length > 0 && suggestions.length <= 6);
  assert.ok(
    !suggestions.some((s) => existing.map((e) => e.toLowerCase()).includes(s.name.toLowerCase())),
  );

  // Valid imported custom template works inside suggestWorkspaceNames
  const customTpl: WorkspaceTemplate = {
    templateId: 'custom-space',
    version: '1.0.0',
    category: 'general',
    nameAr: 'استوديو الفلك',
    nameEn: 'Astronomy Studio',
    descriptionAr: 'وصف',
    descriptionEn: 'Desc',
    defaultNiche: 'علم الفلك المرئي',
    defaultNicheEn: 'Visual astronomy',
    defaultTone: 'blue',
    tags: [],
    outputKinds: [],
    recommendedChannels: [],
    recommendedAgentFamilies: [],
    projects: [],
    isCustom: true,
  };
  const customSuggestions = suggestWorkspaceNames('', [], 'custom-space', [customTpl]);
  assert.ok(customSuggestions.some((s) => s.templateId === 'custom-space'));

  // Local description draft is bounded <= 160 and deterministic
  const drafted = draftWorkspaceNiche({
    name: 'أطلس بغداد',
    template: findTemplate('documentary-history'),
    tags: ['وثائقي', 'خرائط'],
    locale: 'ar',
  });
  assert.ok(drafted.length > 0 && drafted.length <= 160);
  assert.ok(drafted.includes('أطلس بغداد'));

  // Preview-only name fingerprint is deterministic
  assert.equal(workspaceNameFingerprint('VAS Studio'), workspaceNameFingerprint('  vas studio '));
  assert.match(workspaceNameFingerprint('VAS Studio'), /^WS-[0-9A-F]{6}$/);
  assert.equal(
    workspaceNameFingerprintHue('VAS Studio'),
    workspaceNameFingerprintHue('  vas studio '),
  );
});

test('WSC-02A: template card view model, revised SLA defaults, lossless units, and truthful agent family availability', () => {
  const edu = findTemplate('edu-youtube')!;
  const tech = findTemplate('tech-podcast')!;
  const med = findTemplate('medical-campaign')!;
  const hist = findTemplate('documentary-history')!;
  const smart = findTemplate('smart-empty')!;

  // Revised Section 1.2 SLA targets (never measured performance)
  assert.equal(edu.governancePreset?.approvalMaxHours, 48);
  assert.equal(edu.governancePreset?.taskSuccessMin, 0.9);
  assert.equal(edu.governancePreset?.reviewCadenceDays, 30);

  assert.equal(tech.governancePreset?.approvalMaxHours, 72);
  assert.equal(tech.governancePreset?.taskSuccessMin, 0.85);
  assert.equal(tech.governancePreset?.reviewCadenceDays, 14);
  assert.equal(tech.governancePreset?.storageQuotaMb, 2048);

  assert.equal(med.governancePreset?.approvalMaxHours, 24);
  assert.equal(med.governancePreset?.taskSuccessMin, 0.98);
  assert.equal(med.governancePreset?.reviewCadenceDays, 7);
  assert.equal(med.governancePreset?.storageQuotaMb, 1024);

  assert.equal(hist.governancePreset?.approvalMaxHours, 48);
  assert.equal(smart.governancePreset, undefined);
  assert.equal(TEMPLATE_SLA_DEFAULTS.taskSuccessMin, 0.9);
  assert.equal(formatSuccessPercent(0.985), 98.5);

  // Unregistered requested families ('audio', 'medical-review') are NOT auto-granted in contract allowlists
  assert.ok(!tech.governancePreset!.allowedAgentFamilies.includes('audio'));
  assert.ok(!med.governancePreset!.allowedAgentFamilies.includes('medical-review'));

  const techCard = buildTemplateCardModel(tech, '2026-12-30');
  assert.ok(techCard.mediaKinds.includes('audio'));
  assert.ok(techCard.mediaKinds.includes('video'));
  assert.equal(techCard.proposedLaunch?.isPublicationTarget, true);
  assert.equal(
    techCard.agentAvailability.unavailable.some((u) => u.id === 'audio'),
    true,
  );

  const medCard = buildTemplateCardModel(med, '2026-12-30');
  assert.ok(medCard.mediaKinds.includes('campaign'));
  assert.equal(medCard.proposedLaunch?.isPublicationTarget, false);
  assert.equal(
    medCard.agentAvailability.unavailable.some((u) => u.id === 'medical-review'),
    true,
  );

  // Unknown media fallback when outputKinds has no verified format keyword
  const unknownMediaTpl: WorkspaceTemplate = { ...smart, outputKinds: ['Custom Artifact'] };
  assert.deepEqual(templateMediaKinds(unknownMediaTpl), ['unknown']);

  // Custom template parser validates taskSuccessMin within (0, 1] and rejects invalid bounds
  assert.equal(
    parseCustomTemplate({
      templateId: 'bad-sla',
      nameAr: 'اختبار',
      descriptionAr: 'وصف',
      defaultNiche: 'مجال',
      projects: [],
      governancePreset: {
        ownerRole: 'Lead',
        isolation: 'isolated',
        maxProjects: 5,
        maxActiveProjects: 2,
        allowedChannels: ['youtube'],
        allowedAgentFamilies: ['research'],
        taskSuccessMin: 0,
      },
    }).ok,
    false,
  );
  const parsedSla = parseCustomTemplate({
    templateId: 'good-sla',
    nameAr: 'اختبار',
    descriptionAr: 'وصف',
    defaultNiche: 'مجال',
    projects: [],
    updatedAt: '2026-12-01',
    lastReviewedAt: '2026-12-15',
    changelog: [{ version: '1.0.0', date: '2026-12-01', noteAr: 'إصدار أول', noteEn: 'Initial' }],
    governancePreset: {
      ownerRole: 'Lead',
      isolation: 'isolated',
      maxProjects: 5,
      maxActiveProjects: 2,
      allowedChannels: ['youtube'],
      allowedAgentFamilies: ['research'],
      taskSuccessMin: 0.925,
    },
  });
  assert.equal(parsedSla.ok, true);
  if (parsedSla.ok) {
    assert.equal(parsedSla.template.governancePreset?.taskSuccessMin, 0.925);
    assert.equal(parsedSla.template.updatedAt, '2026-12-01');
    assert.equal(parsedSla.template.lastReviewedAt, '2026-12-15');
    assert.equal(parsedSla.template.changelog?.length, 1);
    const draft = buildContractDraftFromTemplate(parsedSla.template, '2026-12-30')!;
    assert.equal(draft.sla?.taskSuccessMin, 0.925);
  }

  // Arabic & Latin comma normalization for agent families
  const normFam = normalizeAgentFamilyInput('Research، script, REVIEW, script');
  assert.equal(normFam.ok, true);
  if (normFam.ok) assert.deepEqual(normFam.families, ['research', 'script', 'review']);
  assert.equal(evaluateAgentFamilyAvailability(['research', 'audio']).available.length, 1);
});

test('WSC-02A: partial apply, contract mixer, collision-safe IDs, permission safety, and missing-source rejection', () => {
  const edu = findTemplate('edu-youtube')!;
  const med = findTemplate('medical-campaign')!;
  const today = '2026-12-30';

  // Untouched canonical template with governance unchecked stays canonical (NOT custom/derived)
  const canonicalPlan = resolveEffectiveCreationPlan({
    baseTemplate: edu,
    parts: DEFAULT_TEMPLATE_PARTS,
    referenceDay: today,
  });
  assert.equal(canonicalPlan.valid, true);
  assert.equal(canonicalPlan.isDerived, false);
  assert.equal(canonicalPlan.effectiveTemplate?.templateId, 'edu-youtube');
  assert.equal(canonicalPlan.contractDraft, null);

  // Partial apply: projects OFF + channels OFF + Medical governance mixed ON
  const mixedPlan = resolveEffectiveCreationPlan({
    baseTemplate: edu,
    parts: { projects: false, channels: false, agents: true, attachGovernance: true },
    governanceSource: med,
    governanceSourceId: med.templateId,
    governanceOverrides: { approvalMaxHours: 18, taskSuccessPercent: 95 },
    referenceDay: today,
  });
  assert.equal(mixedPlan.valid, true);
  assert.equal(mixedPlan.isDerived, true);
  assert.equal(mixedPlan.isMixed, true);
  assert.equal(mixedPlan.seedPlan?.projectCount, 0);
  assert.equal(mixedPlan.seedPlan?.totalMilestoneCount, 0);
  assert.equal(mixedPlan.contractDraft?.isolation, 'dedicated');
  assert.equal(mixedPlan.contractDraft?.sla?.approvalMaxHours, 18);
  assert.equal(mixedPlan.contractDraft?.sla?.taskSuccessMin, 0.95);
  assert.deepEqual(mixedPlan.contractDraft?.resources?.allowedChannels, []);
  assert.ok(mixedPlan.issues.some((i) => i.code === 'governance-channels-stripped'));
  assert.equal(mixedPlan.provenance?.derivedFromId, 'edu-youtube');
  assert.equal(mixedPlan.provenance?.governanceSourceId, 'medical-campaign');
  assert.equal(mixedPlan.provenance?.isPartial, true);
  // Original templates were never mutated
  assert.equal(edu.projects.length, 2);
  assert.equal(med.governancePreset?.approvalMaxHours, 24);

  // Stripping agents prevents edited allowedAgentFamilies from silently restoring permissions
  const strippedAgents = resolveEffectiveCreationPlan({
    baseTemplate: edu,
    parts: { projects: true, channels: true, agents: false, attachGovernance: true },
    governanceOverrides: { allowedAgentFamilies: ['research', 'script', 'review'] },
    referenceDay: today,
  });
  assert.equal(strippedAgents.valid, true);
  assert.deepEqual(strippedAgents.contractDraft?.resources?.allowedAgentFamilies, []);

  // Unregistered agent family override blocks governance attachment
  const badFamily = resolveEffectiveCreationPlan({
    baseTemplate: edu,
    parts: { projects: true, channels: true, agents: true, attachGovernance: true },
    governanceOverrides: { allowedAgentFamilies: ['research', 'phantom-bot'] },
    referenceDay: today,
  });
  assert.equal(badFamily.valid, false);
  assert.ok(badFamily.issues.some((i) => i.code === 'unregistered-agent-family:phantom-bot'));

  // Missing/removed mixer source NEVER silently falls back to base governance
  const missingSource = resolveEffectiveCreationPlan({
    baseTemplate: edu,
    parts: { projects: true, channels: true, agents: true, attachGovernance: true },
    governanceSource: null,
    governanceSourceId: 'custom-deleted-template',
    referenceDay: today,
  });
  assert.equal(missingSource.valid, false);
  assert.ok(missingSource.issues.some((i) => i.code === 'missing-governance-source'));

  // Two distinct custom templates with identical 12-char prefix yield distinct collision-safe derived IDs
  const customA: WorkspaceTemplate = {
    ...edu,
    templateId: 'custom-longprefix-alpha',
    isCustom: true,
  };
  const customB: WorkspaceTemplate = {
    ...edu,
    templateId: 'custom-longprefix-beta',
    isCustom: true,
  };
  const pA = resolveEffectiveCreationPlan({
    baseTemplate: customA,
    parts: { projects: false, channels: true, agents: true, attachGovernance: false },
    referenceDay: today,
  });
  const pB = resolveEffectiveCreationPlan({
    baseTemplate: customB,
    parts: { projects: false, channels: true, agents: true, attachGovernance: false },
    referenceDay: today,
  });
  assert.notEqual(pA.effectiveTemplate?.templateId, pB.effectiveTemplate?.templateId);
});

test('WSC-02A: real non-mutating dry-run matches transaction 1:1, enforces TTL vs persistent rules, and invalidates on edits', () => {
  const catalog = seedCatalog();
  const snapshotBefore = JSON.stringify(catalog);
  const edu = findTemplate('edu-youtube')!;
  const med = findTemplate('medical-campaign')!;
  const today = '2026-12-30';
  const nowIso = '2026-12-30T10:00:00.000Z';

  // Dry-run matches actual createWorkspace output 1:1 with zero catalog mutation
  const receipt = runCreationDryRun(catalog, {
    name: 'Mixed Studio Scope',
    niche: 'Educational videos with medical governance draft',
    baseTemplate: edu,
    parts: { projects: false, channels: true, agents: true, attachGovernance: true },
    governanceSource: med,
    governanceSourceId: med.templateId,
    workspaceKind: 'active',
    referenceDay: today,
    nowIso,
  });
  assert.equal(receipt.valid, true);
  assert.equal(receipt.appliedCounts.projects, 0);
  assert.equal(receipt.appliedCounts.hasUnsignedContract, true);
  assert.equal(JSON.stringify(catalog), snapshotBefore);

  // Execute actual transaction using the exact derived plan & assert parity
  const actual = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Mixed Studio Scope',
    niche: 'Educational videos with medical governance draft',
    customTemplate: receipt.plan.effectiveTemplate!,
    templateId: receipt.plan.effectiveTemplate!.templateId,
    templateProvenance: receipt.plan.provenance!,
    contract: receipt.plan.contractDraft!,
    attachTemplateContract: true,
    today,
    now: nowIso,
  });
  const wsId = actual.createdWorkspace!.workspaceId;
  assert.equal(
    actual.state.projects.filter((p) => p.workspaceId === wsId).length,
    receipt.appliedCounts.projects,
  );
  const createdContract = activeContract(actual.state, wsId)!;
  assert.equal(createdContract.signature, null);
  assert.equal(createdContract.isolation, 'dedicated');
  assert.equal(createdContract.sla.taskSuccessMin, 0.98);

  // Editing any input changes fingerprintKey (invalidating prior receipt)
  const receiptEdited = runCreationDryRun(catalog, {
    name: 'Mixed Studio Scope 2',
    niche: 'Educational videos with medical governance draft',
    baseTemplate: edu,
    parts: { projects: false, channels: true, agents: true, attachGovernance: true },
    governanceSource: med,
    governanceSourceId: med.templateId,
    workspaceKind: 'active',
    referenceDay: today,
    nowIso,
  });
  assert.notEqual(receiptEdited.fingerprintKey, receipt.fingerprintKey);

  // 400-day milestone: incompatible on 7d disposable, compatible on persistent active, remediated by projects:false
  const longHorizonTpl: WorkspaceTemplate = {
    ...edu,
    templateId: 'custom-long-horizon',
    updatedAt: '2024-01-01', // > 365 days old — freshness alone MUST NOT block compatibility!
    projects: [
      {
        title: 'Multi-year documentary',
        brief: 'Long archive milestone',
        milestones: [{ kind: 'Publication target', offsetDays: 400, note: 'Premiere' }],
      },
    ],
    specialtyTasks: [],
    isCustom: true,
  };
  const dispFail = runCreationDryRun(catalog, {
    name: 'Disposable 400d',
    niche: 'Test',
    baseTemplate: longHorizonTpl,
    workspaceKind: 'disposable',
    ttlDays: 7,
    referenceDay: today,
    nowIso,
  });
  assert.equal(dispFail.valid, false);
  assert.equal(dispFail.compatibility, 'incompatible');
  assert.ok(dispFail.issues.some((i) => i.code === 'milestone-exceeds-disposable-ttl'));

  const persistOk = runCreationDryRun(catalog, {
    name: 'Persistent 400d',
    niche: 'Test',
    baseTemplate: longHorizonTpl,
    workspaceKind: 'active',
    referenceDay: today,
    nowIso,
  });
  assert.equal(persistOk.valid, true);
  assert.equal(persistOk.compatibility, 'compatible');

  const remediatedDisp = runCreationDryRun(catalog, {
    name: 'Disposable Remediated',
    niche: 'Test',
    baseTemplate: longHorizonTpl,
    parts: { projects: false, channels: true, agents: true, attachGovernance: false },
    workspaceKind: 'disposable',
    ttlDays: 7,
    referenceDay: today,
    nowIso,
  });
  assert.equal(remediatedDisp.valid, true);
});

test('WSC-02B: template age/freshness boundaries, clock overdue (no modulo reset), ordering, clone, and local request export', () => {
  const ref = '2026-12-30';
  const base = findTemplate('edu-youtube')!;
  const smart = findTemplate('smart-empty')!;

  // Production built-in templates never fabricate updatedAt
  assert.equal(templateAgeDays(base, ref), null);
  assert.equal(templateDecayState(base, ref), 'unknown');

  // Synthetic test fixture ages at 2026-12-30: 40 / 138 / 25 / 290 / 385
  assert.equal(templateAgeDays({ ...base, updatedAt: '2026-11-20' }, ref), 40);
  assert.equal(templateAgeDays({ ...base, updatedAt: '2026-08-14' }, ref), 138);
  assert.equal(templateAgeDays({ ...base, updatedAt: '2026-12-05' }, ref), 25);
  assert.equal(templateAgeDays({ ...base, updatedAt: '2026-03-15' }, ref), 290);
  assert.equal(templateAgeDays({ ...base, updatedAt: '2025-12-10' }, ref), 385);

  // Exact policy boundaries 0 / 90 / 91 / 180 / 181 / 365 / 366 + future & leap day
  assert.equal(templateDecayState({ ...base, updatedAt: ref }, ref), 'fresh');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -90) }, ref), 'fresh');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -91) }, ref), 'aging');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -180) }, ref), 'aging');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -181) }, ref), 'stale');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -365) }, ref), 'stale');
  assert.equal(templateDecayState({ ...base, updatedAt: addDays(ref, -366) }, ref), 'sunset');
  assert.equal(templateDecayState({ ...base, updatedAt: '2027-01-15' }, ref), 'unknown');
  assert.equal(templateAgeDays({ ...base, updatedAt: '2024-02-29' }, '2024-03-01'), 1);
  assert.equal(TEMPLATE_DECAY_POLICY.sunsetDays, 365);

  // Clock: recorded overdue review returns negative daysRemaining (NEVER modulo-reset!)
  const overdueReading = resolveTemplateTemporalReading(
    { ...base, lastReviewedAt: addDays(ref, -45) }, // cadence 30d => 15 days overdue
    ref,
  );
  assert.equal(overdueReading.review.basis, 'recorded');
  assert.equal(overdueReading.review.state, 'overdue');
  assert.equal(overdueReading.review.daysRemaining, -15);

  // Due today (0) & near (<= 3d)
  const dueReading = resolveTemplateTemporalReading(
    { ...base, lastReviewedAt: addDays(ref, -30) },
    ref,
  );
  assert.equal(dueReading.review.state, 'due');
  assert.equal(dueReading.review.daysRemaining, 0);

  const nearReading = resolveTemplateTemporalReading(
    { ...base, lastReviewedAt: addDays(ref, -28) },
    ref,
  );
  assert.equal(nearReading.review.state, 'near');
  assert.equal(nearReading.review.daysRemaining, 2);

  // Estimated from updatedAt (no lastReviewedAt) clearly labeled
  const estReading = resolveTemplateTemporalReading({ ...base, updatedAt: addDays(ref, -10) }, ref);
  assert.equal(estReading.review.basis, 'estimated-from-update');
  assert.equal(estReading.review.daysRemaining, 20);

  // No governance => review.basis='none', archive threshold starts on day 366 and stops at 0
  const sunsetNoGov = resolveTemplateTemporalReading(
    { ...smart, updatedAt: addDays(ref, -385) },
    ref,
  );
  assert.equal(sunsetNoGov.review.basis, 'none');
  assert.equal(sunsetNoGov.archive.reached, true);
  assert.equal(sunsetNoGov.archive.daysRemaining, 0);

  // Demo sweep duration 400ms/day capped to 2..16s
  assert.deepEqual(clockDemoDurationMs(7), { ms: 2800, capped: false });
  assert.deepEqual(clockDemoDurationMs(1), { ms: 2000, capped: true });
  assert.deepEqual(clockDemoDurationMs(60), { ms: 16000, capped: true });

  // Gallery ordering: pins (max 6) -> eligible recent -> remaining
  const ordered = orderTemplatesForGallery(
    workspaceTemplates,
    ['documentary-history', 'medical-campaign'],
    'tech-podcast',
  );
  assert.deepEqual(
    ordered.slice(0, 3).map((t) => t.templateId),
    ['documentary-history', 'medical-campaign', 'tech-podcast'],
  );

  // Clone name derivation reserves suffix space at 80-char Unicode boundary & guarantees uniqueness
  const catalog = seedCatalog();
  const longName = 'أ'.repeat(80);
  const cloneName = deriveUniqueCloneName(catalog, longName, '(copy)');
  assert.ok(visibleCharCount(cloneName) <= MAX_WORKSPACE_NAME);
  assert.ok(cloneName.endsWith('(copy)'));
  assert.equal(validateWorkspaceName(catalog, cloneName).valid, true);

  // Clone projection: settings-only strips projects & always strips contracts
  const settingsOnlyDna = buildCloneDnaProjection(catalog, 'vas-workspace', false);
  assert.equal(settingsOnlyDna.projects.length, 0);
  assert.equal(settingsOnlyDna.contract, null);
  const withProjectsDna = buildCloneDnaProjection(catalog, 'vas-workspace', true);
  assert.ok(withProjectsDna.projects.length > 0);
  assert.equal(withProjectsDna.contract, null);

  // Local template request export artifact
  const req = buildTemplateRequestArtifact({
    requestType: 'request-refresh',
    title: 'Refresh Medical Campaign disclaimer notes',
    notes: 'Update clinical checklist wording',
    locale: 'en',
    exportedAt: '2026-12-30T10:00:00.000Z',
    sourceTemplate: findTemplate('medical-campaign'),
    temporal: overdueReading,
  });
  assert.equal(req.ok, true);
  if (req.ok) {
    assert.equal(req.artifact.schemaVersion, 1);
    assert.equal(req.artifact.kind, 'vas-template-request');
    assert.equal(req.artifact.sourceTemplate?.templateId, 'medical-campaign');
  }

  // Template field accent honors WSC-01 approved medical blue
  assert.deepEqual(templateFieldAccent(findTemplate('medical-campaign')), {
    hue: 235,
    chroma: 0.13,
  });
});

test('WSC-02C/D: fingerprint hue determinism and 100-template synthetic gallery stress budget', () => {
  // Deterministic name fingerprint hue stays in [0, 359] and returns null for empty input
  assert.equal(workspaceNameFingerprintHue('   '), null);
  const h1 = workspaceNameFingerprintHue('Medical Video Studio');
  const h2 = workspaceNameFingerprintHue('Medical Video Studio');
  assert.ok(h1 !== null && h1 >= 0 && h1 < 360);
  assert.equal(h1, h2);

  // Synthetic 100-template fixture stress test (test-only — never in production catalog)
  const base = findTemplate('edu-youtube')!;
  const refDay = '2026-12-30';
  const synthetic100: WorkspaceTemplate[] = Array.from({ length: 100 }, (_, i) => ({
    ...base,
    templateId: `custom-stress-${String(i).padStart(3, '0')}`,
    nameAr: `قالب تجريبي ${i} — محتوى رقمي`,
    nameEn: `Stress Template ${i} — Digital Studio`,
    descriptionAr: `وصف قالب الإجهاد رقم ${i}`,
    descriptionEn: `Synthetic stress fixture #${i} for search and ordering verification`,
    tags: ['stress', i % 2 === 0 ? 'video' : 'podcast', `batch-${i % 10}`],
    updatedAt: addDays(refDay, -(i * 5)), // covers fresh, aging, stale, sunset evenly
    isCustom: true,
  }));

  const t0 = performance.now();
  const filtered = searchTemplates(synthetic100, 'podcast', 'all');
  const ordered = orderTemplatesForGallery(
    filtered,
    ['custom-stress-011', 'custom-stress-003'],
    'custom-stress-021',
  );
  const models = ordered.map((tpl) => buildTemplateCardModel(tpl, refDay));
  const plan = resolveEffectiveCreationPlan({
    baseTemplate: ordered[0],
    parts: { projects: true, channels: false, agents: true, attachGovernance: true },
    referenceDay: refDay,
  });
  const elapsedMs = performance.now() - t0;

  assert.equal(filtered.length, 50);
  assert.equal(ordered[0].templateId, 'custom-stress-011');
  assert.equal(ordered[1].templateId, 'custom-stress-003');
  assert.equal(ordered[2].templateId, 'custom-stress-021');
  assert.equal(models.length, 50);
  assert.equal(plan.valid, true);
  assert.ok(
    elapsedMs < 250,
    `Expected 100-template filter+order+model+plan < 250ms, got ${elapsedMs.toFixed(1)}ms`,
  );
});
