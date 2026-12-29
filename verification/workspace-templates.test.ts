import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CUSTOM_TEMPLATE_BYTES,
  addDays,
  buildContractDraftFromTemplate,
  detectNameDomain,
  draftWorkspaceNiche,
  findTemplate,
  normalizeTemplateSearch,
  parseCustomTemplate,
  parseCustomTemplateJson,
  resolveTemplateSeedPlan,
  searchTemplates,
  suggestWorkspaceNames,
  suggestedToneForTemplate,
  templateCategories,
  templatePreviewStats,
  workspaceNameFingerprint,
  workspaceTemplates,
  type WorkspaceTemplate,
} from '../src/lib/workspaces/templates.ts';
import {
  MAX_WORKSPACE_NAME,
  MAX_WORKSPACE_TAGS,
  MAX_WORKSPACE_TAG_LEN,
  activeContract,
  applyCommand,
  exportWorkspaceDna,
  normalizeWorkspaceTags,
  parseWorkspaceDna,
  secondaryThemeForWorkspace,
  seedCatalog,
  themeForWorkspace,
  validateWorkspaceName,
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
});
