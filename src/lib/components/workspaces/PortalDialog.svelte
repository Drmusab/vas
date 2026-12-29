<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    AlertCircle,
    AlertTriangle,
    Check,
    CheckCircle2,
    FileUp,
    Palette,
    Sparkles,
    Tag,
    Trash2,
    Undo2,
    X,
  } from 'lucide-svelte';
  import { locale, tKey } from '$lib/data/navigation';
  import {
    WSC_DIALOG_MOTION,
    hexToOklch,
    oklchToHex,
    resolveWscMotionTiming,
    sampleSpringDecay,
    watchMotionPreference,
    wcagAccentReport,
    type WscSurfaceTheme,
  } from '$lib/shared/motion';
  import WorkspaceBadge from './WorkspaceBadge.svelte';
  import {
    detectNameDomain,
    draftWorkspaceNiche,
    findTemplate,
    parseCustomTemplateJson,
    resolveTemplateSeedPlan,
    searchTemplates,
    suggestWorkspaceNames,
    suggestedToneForTemplate,
    templateCategories,
    workspaceNameFingerprint,
    workspaceTemplates,
    type TemplateCategory,
    type WorkspaceTemplate,
  } from '$lib/workspaces/templates';
  import type { ResearchBrief } from '$lib/types/ideas';
  import {
    DEFAULT_DISPOSABLE_TTL_DAYS,
    MAX_WORKSPACE_NAME,
    MAX_WORKSPACE_NICHE,
    MAX_WORKSPACE_TAGS,
    WORKSPACE_TTL_MAX_DAYS,
    episodeProject,
    milestoneKinds,
    parseWorkspaceDna,
    previewWorkspaceDnaImport,
    themeSwatch,
    toneThemes,
    validateSingleWorkspaceTag,
    validateWorkspaceName,
    visibleCharCount,
    workspaceGoalMetrics,
    workspaceTones,
    workspaceVoiceTones,
    type CatalogState,
    type EpisodeOption,
    type ForkWorkspacePreview,
    type MilestoneKind,
    type NewsStory,
    type Project,
    type Workspace,
    type WorkspaceAccent,
    type WorkspaceDnaV1,
    type WorkspaceGoal,
    type WorkspacePersona,
    type WorkspaceStatus,
    type WorkspaceTone,
    type WorkspaceVoiceTone,
  } from '$lib/workspaces/catalog';
  import {
    inspectBundleImport,
    parseProjectBundle,
    type BundleConflictResolution,
    type BundleImportPreview,
    type ProjectBundleV1,
  } from '$lib/workspaces/bundle';
  import {
    findInboxItem,
    prepareProjectResearchBrief,
    type WorkspaceInboxItem,
  } from '$lib/workspaces/inbox';

  export interface CreateWorkspaceDraftPayload {
    name: string;
    niche: string;
    tone: WorkspaceTone;
    templateId: string | null;
    customTemplate?: WorkspaceTemplate;
    attachTemplateContract?: boolean;
    tags?: string[];
    accent?: WorkspaceAccent;
    secondaryAccent?: WorkspaceAccent;
    status: WorkspaceStatus;
    ttlDays?: number;
  }

  export type DialogState =
    | { kind: 'new-workspace' }
    | { kind: 'new-project'; workspace: Workspace }
    | { kind: 'edit-project'; project: Project }
    | { kind: 'add-milestone'; project: Project }
    | { kind: 'news-draft'; story: NewsStory }
    | { kind: 'save-inbox'; story: NewsStory }
    | { kind: 'promote-inbox'; workspace: Workspace; item: WorkspaceInboxItem }
    | { kind: 'research-handoff'; workspace: Workspace; project: Project }
    | { kind: 'export-bundle'; workspace: Workspace; project: Project; bundle: ProjectBundleV1 }
    | { kind: 'import-bundle'; workspace: Workspace }
    | { kind: 'workspace-identity'; workspace: Workspace }
    | { kind: 'import-dna' }
    | {
        kind: 'choose-workspace-action';
        workspaces: readonly Workspace[];
      }
    | {
        kind: 'fork-workspace';
        workspace: Workspace;
        preview: ForkWorkspacePreview;
      }
    | {
        kind: 'confirm';
        title: string;
        body: string;
        cta: string;
        onconfirm: () => void;
      };

  let {
    dialog,
    catalog,
    inbox = [],
    episodes,
    onclose,
    oncreateworkspace,
    oncreateproject,
    onupdateproject,
    onaddmilestone,
    onsaveinbox,
    onpromoteinbox,
    onresearchhandoff,
    onimportdna,
    onsaveidentity,
    onimportbundle,
    onchooseworkspace,
    onforkworkspace,
  }: {
    dialog: DialogState;
    catalog: CatalogState;
    inbox?: readonly WorkspaceInboxItem[];
    episodes: EpisodeOption[] | null;
    onclose: () => void;
    oncreateworkspace: (payload: CreateWorkspaceDraftPayload) => void | Promise<void>;
    oncreateproject: (payload: {
      workspaceId: string;
      title: string;
      brief: string;
      episode?: EpisodeOption | null;
      sourceNewsId?: string;
    }) => void;
    onupdateproject: (payload: {
      project: Project;
      expected: number;
      title: string;
      brief: string;
    }) => void;
    onaddmilestone: (payload: {
      project: Project;
      expected: number;
      kind: MilestoneKind;
      date: string;
      note: string;
    }) => void;
    onsaveinbox?: (workspaceId: string, story: NewsStory) => void;
    onpromoteinbox?: (payload: {
      workspaceId: string;
      signalId: string;
      expectedRevision: number;
      title: string;
      brief: string;
      episode?: EpisodeOption | null;
    }) => void;
    onresearchhandoff?: (payload: {
      workspace: Workspace;
      project: Project;
      brief: ResearchBrief;
      reviewer: string;
    }) => void;
    onimportdna?: (payload: {
      dna: WorkspaceDnaV1;
      name: string;
      kind: WorkspaceStatus;
      ttlDays?: number;
    }) => void;
    onsaveidentity?: (payload: {
      workspace: Workspace;
      persona: WorkspacePersona;
      goals: WorkspaceGoal[];
      tags?: string[] | null;
      tone?: WorkspaceTone;
      accent?: WorkspaceAccent | null;
      secondaryAccent?: WorkspaceAccent | null;
    }) => void;
    onimportbundle?: (payload: {
      workspaceId: string;
      bundle: ProjectBundleV1;
      resolution: BundleConflictResolution;
      newTitle?: string;
    }) => void;
    onchooseworkspace?: (workspaceId: string) => void;
    onforkworkspace?: (payload: { workspace: Workspace; name: string }) => void;
  } = $props();

  const initial = untrack(() => dialog);

  let el: HTMLDialogElement;
  let nameInputEl: HTMLInputElement | undefined = $state();
  let nameWrapEl: HTMLDivElement | undefined = $state();
  let wscDurMs = $state<number>(WSC_DIALOG_MOTION.baseDurationMs);
  let wscStepMs = $state<number>(WSC_DIALOG_MOTION.groupStepMs);
  let wscMotionReduced = $state(false);
  let activeShakeAnim: Animation | null = null;
  let shakeGen = 0;
  let prevDuplicateConflict = false;
  let error = $state('');

  let wsName = $state('');
  let wsNiche = $state('');
  let wsTone = $state<WorkspaceTone>('teal');
  let wsTemplate = $state<string | null>(null);
  let wsKind = $state<WorkspaceStatus>('active');
  let wsTtl = $state<number | undefined>(DEFAULT_DISPOSABLE_TTL_DAYS);
  let wsTags = $state<string[]>([]);
  let wsTagInput = $state('');
  let wsTagError = $state('');
  let wsAttachContract = $state(false);
  let wsCustomTemplates = $state<WorkspaceTemplate[]>([]);
  let wsTemplateQuery = $state('');
  let wsTemplateCategory = $state<TemplateCategory | 'all'>('all');
  let wsCustomImportError = $state('');
  let wsCustomImportNotice = $state('');
  let wsImportSeq = 0;

  // Explicit provenance/dirty flags so template changes ONLY update unedited defaults
  let wsNicheDirty = $state(false);
  let wsToneDirty = $state(false);
  let wsTagsDirty = $state(false);

  // Slice 3: Custom primary & secondary OKLCH palette + scoped preview state (never bleeds globally)
  let wsUseCustomAccent = $state(false);
  let wsCustomHue = $state<number>(toneThemes.teal.hue);
  let wsCustomChroma = $state<number>(toneThemes.teal.chroma);
  let wsUseSecondaryAccent = $state(false);
  let wsSecondaryHue = $state<number>(210);
  let wsSecondaryChroma = $state<number>(0.11);
  let wsPreviewTheme = $state<WscSurfaceTheme>('dark');

  // Ephemeral UI draft helpers (never persisted)
  let wsShowSuggestions = $state(true);
  let wsDraftPreview = $state('');
  let wsAppliedDomainUndo = $state<{
    prevTemplate: string | null;
    prevTone: WorkspaceTone;
    prevNiche: string;
    prevTags: string[];
    prevNicheDirty: boolean;
    prevToneDirty: boolean;
    prevTagsDirty: boolean;
  } | null>(null);

  // Live workspace-identity tags/tone edit state
  let identityTags = $state<string[]>(
    initial.kind === 'workspace-identity' ? [...(initial.workspace.tags ?? [])] : [],
  );
  let identityTagInput = $state('');
  let identityTagError = $state('');
  let identityTone = $state<WorkspaceTone>(
    initial.kind === 'workspace-identity' ? initial.workspace.tone : 'teal',
  );
  let identityResetCustomAccent = $state(false);

  let submitting = $state(false);
  let title = $state(
    initial.kind === 'edit-project'
      ? initial.project.title
      : initial.kind === 'news-draft'
        ? initial.story.suggestedTitle
        : initial.kind === 'promote-inbox'
          ? initial.item.suggestedTitle
          : '',
  );
  let brief = $state(
    initial.kind === 'edit-project'
      ? initial.project.brief
      : initial.kind === 'news-draft'
        ? initial.story.suggestedBrief
        : initial.kind === 'promote-inbox'
          ? initial.item.suggestedBrief
          : '',
  );
  let targetWorkspaceId = $state('');
  let selectedEpisodeKey = $state('');

  let milestoneKind = $state<MilestoneKind>('Review');
  let milestoneDate = $state('2026-05-20');
  let milestoneNote = $state('');

  let researchPremise = $state(
    initial.kind === 'research-handoff' ? initial.project.brief || initial.project.title : '',
  );
  let researchAudience = $state(
    initial.kind === 'research-handoff' ? `${initial.workspace.name} viewers` : '',
  );
  let researchAngle = $state(initial.kind === 'research-handoff' ? initial.project.title : '');
  let approvePremise = $state(false);
  let researchReviewer = $state('');
  let dnaText = $state('');
  let parsedDna = $state.raw<WorkspaceDnaV1 | null>(null);
  let dnaName = $state('');
  let dnaKind = $state<WorkspaceStatus>('active');
  let dnaTtl = $state<number | undefined>(DEFAULT_DISPOSABLE_TTL_DAYS);

  function clearDnaPreview() {
    parsedDna = null;
    error = '';
  }

  function validateDnaInput(): boolean {
    if (dialog.kind !== 'import-dna') return false;
    error = '';
    const parsed = parseWorkspaceDna(dnaText);
    if (!parsed.ok) {
      parsedDna = null;
      error = parsed.errors.join(' ');
      return false;
    }
    const maxProjects = parsed.dna.contract?.resources?.maxProjects;
    if (maxProjects !== undefined && parsed.dna.projects.length > maxProjects) {
      parsedDna = null;
      error = `DNA has ${parsed.dna.projects.length} projects but the contract allows only ${maxProjects}.`;
      return false;
    }
    parsedDna = parsed.dna;
    if (!dnaName.trim()) dnaName = `${parsed.dna.workspace.name} (DNA)`;
    return true;
  }

  async function handleDnaFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    dnaText = await file.text();
    validateDnaInput();
  }
  let personaGoal = $state(
    initial.kind === 'workspace-identity' ? (initial.workspace.persona?.goal ?? '') : '',
  );
  let personaAudience = $state(
    initial.kind === 'workspace-identity' ? (initial.workspace.persona?.audience ?? '') : '',
  );
  let personaVoice = $state<WorkspaceVoiceTone>(
    initial.kind === 'workspace-identity'
      ? (initial.workspace.persona?.voiceTone ?? 'neutral')
      : 'neutral',
  );
  let personaConstraints = $state(
    initial.kind === 'workspace-identity'
      ? (initial.workspace.persona?.constraints ?? []).join('\n')
      : '',
  );
  let identityGoals = $state<WorkspaceGoal[]>(
    initial.kind === 'workspace-identity'
      ? (initial.workspace.goals ?? []).map((g) => ({ ...g }))
      : [],
  );

  function addIdentityGoal() {
    identityGoals = [
      ...identityGoals,
      {
        id: `goal-${identityGoals.length + 1}-${Date.now()}`,
        title: '',
        metric: 'completedProjects',
        target: 1,
      },
    ];
  }
  function removeIdentityGoal(id: string) {
    identityGoals = identityGoals.filter((g) => g.id !== id);
  }

  let chosenWorkspaceId = $state(
    initial.kind === 'choose-workspace-action' ? (initial.workspaces[0]?.workspaceId ?? '') : '',
  );
  let forkName = $state(initial.kind === 'fork-workspace' ? initial.preview.suggestedName : '');

  let dnaImportPreview = $derived(
    parsedDna
      ? previewWorkspaceDnaImport(catalog, parsedDna, {
          name: dnaName,
          status: dnaKind,
          ttlDays: dnaKind === 'disposable' ? dnaTtl : undefined,
        })
      : null,
  );

  let bundleCopyNote = $state('');
  let bundleText = $state('');
  let parsedBundle = $state.raw<ProjectBundleV1 | null>(null);
  let importPreview = $state.raw<BundleImportPreview | null>(null);
  let importResolution = $state<BundleConflictResolution>('skip');
  let importNewTitle = $state('');

  let exportedBundleJson = $derived(
    dialog.kind === 'export-bundle' ? JSON.stringify(dialog.bundle, null, 2) : '',
  );

  function clearBundlePreview() {
    parsedBundle = null;
    importPreview = null;
    error = '';
  }

  let allTemplates = $derived<WorkspaceTemplate[]>([...workspaceTemplates, ...wsCustomTemplates]);
  let selectedTemplate = $derived(
    wsTemplate ? (findTemplate(wsTemplate, wsCustomTemplates) ?? null) : null,
  );
  let visibleTemplates = $derived(
    searchTemplates(allTemplates, wsTemplateQuery, wsTemplateCategory, wsTemplate),
  );
  let todayIsoDay = $derived(new Date().toISOString().slice(0, 10));
  let resolvedSeedPlan = $derived(
    selectedTemplate ? resolveTemplateSeedPlan(selectedTemplate, todayIsoDay) : null,
  );
  let nameValidation = $derived(validateWorkspaceName(catalog, wsName));
  let nameTouched = $state(false);
  let nameVisibleLen = $derived(visibleCharCount(wsName.trim()));
  let nicheVisibleLen = $derived(visibleCharCount(wsNiche.trim()));
  let nameFingerprint = $derived(workspaceNameFingerprint(wsName));
  let domainHint = $derived(detectNameDomain(wsName));
  let existingWorkspaceNames = $derived(catalog.workspaces.map((ws) => ws.name));
  let nameSuggestions = $derived(
    wsShowSuggestions
      ? suggestWorkspaceNames(wsName, existingWorkspaceNames, wsTemplate, wsCustomTemplates, 6)
      : [],
  );
  let canSubmitNewWorkspace = $derived(
    !submitting &&
      nameValidation.valid &&
      (wsNiche.trim().length > 0 || Boolean(selectedTemplate?.defaultNiche)) &&
      nicheVisibleLen <= MAX_WORKSPACE_NICHE &&
      (wsKind !== 'disposable' ||
        (typeof wsTtl === 'number' &&
          Number.isInteger(wsTtl) &&
          wsTtl >= 1 &&
          wsTtl <= WORKSPACE_TTL_MAX_DAYS)),
  );

  let resolvedPrimaryAccent = $derived<WorkspaceAccent>(
    wsUseCustomAccent
      ? { hue: wsCustomHue, chroma: wsCustomChroma }
      : { hue: toneThemes[wsTone].hue, chroma: toneThemes[wsTone].chroma },
  );
  let resolvedSecondaryAccent = $derived<WorkspaceAccent | null>(
    wsUseSecondaryAccent ? { hue: wsSecondaryHue, chroma: wsSecondaryChroma } : null,
  );
  let primaryHexForPicker = $derived(
    oklchToHex(
      wsPreviewTheme === 'dark' ? 0.78 : 0.48,
      resolvedPrimaryAccent.chroma,
      resolvedPrimaryAccent.hue,
    ),
  );
  let secondaryHexForPicker = $derived(
    oklchToHex(wsPreviewTheme === 'dark' ? 0.78 : 0.48, wsSecondaryChroma, wsSecondaryHue),
  );
  let contrastReport = $derived(wcagAccentReport(resolvedPrimaryAccent, wsPreviewTheme));
  let previewCardStyle = $derived(
    `--accent-h:${resolvedPrimaryAccent.hue};--accent-c:${resolvedPrimaryAccent.chroma};` +
      (resolvedSecondaryAccent
        ? `--accent-2-h:${resolvedSecondaryAccent.hue};--accent-2-c:${resolvedSecondaryAccent.chroma};`
        : `--accent-2-h:${resolvedPrimaryAccent.hue};--accent-2-c:${resolvedPrimaryAccent.chroma};`),
  );

  function selectTonePreset(tone: WorkspaceTone) {
    wsTone = tone;
    wsToneDirty = true;
    wsUseCustomAccent = false;
    wsCustomHue = toneThemes[tone].hue;
    wsCustomChroma = toneThemes[tone].chroma;
  }

  function applyPrimaryHex(hex: string) {
    const parsed = hexToOklch(hex);
    if (!parsed) return;
    wsUseCustomAccent = true;
    wsToneDirty = true;
    wsCustomHue = parsed.hue;
    wsCustomChroma = Math.min(0.2, parsed.chroma);
  }

  function applySecondaryHex(hex: string) {
    const parsed = hexToOklch(hex);
    if (!parsed) return;
    wsUseSecondaryAccent = true;
    wsSecondaryHue = parsed.hue;
    wsSecondaryChroma = Math.min(0.2, parsed.chroma);
  }

  function pickTemplate(id: string | null) {
    const next = id ? findTemplate(id, wsCustomTemplates) : undefined;
    const materiallyChanged = id !== wsTemplate;
    wsTemplate = id;
    if (materiallyChanged) {
      // Governance opt-in MUST reset whenever switching to a materially different preset
      wsAttachContract = false;
    }
    if (!wsNicheDirty) {
      wsNiche = next ? ($locale === 'ar' ? next.defaultNiche : next.defaultNicheEn) : '';
    }
    if (!wsToneDirty) {
      wsTone = next ? next.defaultTone : 'teal';
      wsUseCustomAccent = false;
      wsCustomHue = toneThemes[wsTone].hue;
      wsCustomChroma = toneThemes[wsTone].chroma;
    }
    if (!wsTagsDirty) {
      wsTags = next ? [...next.tags] : [];
      wsTagError = '';
    }
  }

  function applyDomainHint() {
    if (!domainHint) return;
    wsAppliedDomainUndo = {
      prevTemplate: wsTemplate,
      prevTone: wsTone,
      prevNiche: wsNiche,
      prevTags: [...wsTags],
      prevNicheDirty: wsNicheDirty,
      prevToneDirty: wsToneDirty,
      prevTagsDirty: wsTagsDirty,
    };
    if (domainHint.templateId) {
      pickTemplate(domainHint.templateId);
    } else if (!wsToneDirty) {
      wsTone = domainHint.suggestedTone;
    }
  }

  function undoDomainHint() {
    if (!wsAppliedDomainUndo) return;
    const prev = wsAppliedDomainUndo;
    wsTemplate = prev.prevTemplate;
    wsTone = prev.prevTone;
    wsNiche = prev.prevNiche;
    wsTags = [...prev.prevTags];
    wsNicheDirty = prev.prevNicheDirty;
    wsToneDirty = prev.prevToneDirty;
    wsTagsDirty = prev.prevTagsDirty;
    wsAttachContract = false;
    wsAppliedDomainUndo = null;
  }

  function generateLocalNicheDraft() {
    wsDraftPreview = draftWorkspaceNiche({
      name: wsName,
      template: selectedTemplate,
      tags: wsTags,
      locale: $locale,
    });
  }

  function applyLocalNicheDraft() {
    if (!wsDraftPreview) return;
    wsNiche = wsDraftPreview;
    wsNicheDirty = true;
    wsDraftPreview = '';
  }

  function commitTag(raw: string, target: 'new' | 'identity') {
    const parts = raw
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    let current = target === 'new' ? [...wsTags] : [...identityTags];
    let firstErr = '';
    for (const part of parts) {
      const res = validateSingleWorkspaceTag(part);
      if (!res.ok) {
        firstErr ||= $locale === 'ar' ? res.errorAr : res.errorEn;
        continue;
      }
      if (current.some((t) => t.toLowerCase() === res.tag.toLowerCase())) continue;
      if (current.length >= MAX_WORKSPACE_TAGS) {
        firstErr ||=
          $locale === 'ar'
            ? `الحد الأقصى هو ${MAX_WORKSPACE_TAGS} وسوم.`
            : `Maximum ${MAX_WORKSPACE_TAGS} tags allowed.`;
        break;
      }
      current = [...current, res.tag];
    }
    if (target === 'new') {
      wsTags = current;
      wsTagsDirty = true;
      wsTagInput = '';
      wsTagError = firstErr;
    } else {
      identityTags = current;
      identityTagInput = '';
      identityTagError = firstErr;
    }
  }

  function handleTagKeydown(event: KeyboardEvent, target: 'new' | 'identity') {
    const inputVal = target === 'new' ? wsTagInput : identityTagInput;
    if (event.key === 'Enter' || event.key === ',' || event.key === '،') {
      if (inputVal.trim()) {
        event.preventDefault();
        commitTag(inputVal, target);
      }
    } else if (event.key === 'Backspace' && !inputVal) {
      if (target === 'new' && wsTags.length > 0) {
        wsTags = wsTags.slice(0, -1);
        wsTagsDirty = true;
        wsTagError = '';
      } else if (target === 'identity' && identityTags.length > 0) {
        identityTags = identityTags.slice(0, -1);
        identityTagError = '';
      }
    }
  }

  function removeTag(tag: string, target: 'new' | 'identity') {
    if (target === 'new') {
      wsTags = wsTags.filter((t) => t !== tag);
      wsTagsDirty = true;
      wsTagError = '';
    } else {
      identityTags = identityTags.filter((t) => t !== tag);
      identityTagError = '';
    }
  }

  async function handleCustomTemplateFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const seq = ++wsImportSeq;
    wsCustomImportError = '';
    wsCustomImportNotice = '';
    if (file.size > 65_536) {
      wsCustomImportError =
        $locale === 'ar'
          ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (64 كيلوبايت).'
          : 'File exceeds maximum custom template size (64 KB).';
      return;
    }
    try {
      const text = await file.text();
      if (seq !== wsImportSeq) return; // Stale async file-read guard
      const result = parseCustomTemplateJson(
        text,
        wsCustomTemplates.map((t) => t.templateId),
      );
      if (!result.ok) {
        wsCustomImportError = result.errors.join(' ');
        return;
      }
      wsCustomTemplates = [...wsCustomTemplates, result.template];
      wsCustomImportNotice =
        $locale === 'ar'
          ? `تم استيراد القالب "${result.template.nameAr}" للجلسة الحالية فقط.`
          : `Imported "${result.template.nameEn}" for this session only.`;
      pickTemplate(result.template.templateId);
    } catch {
      if (seq === wsImportSeq) {
        wsCustomImportError =
          $locale === 'ar'
            ? 'تعذّرت قراءة ملف القالب.'
            : 'Unable to read the selected template file.';
      }
    }
  }

  function removeCustomTemplate(templateId: string) {
    wsCustomTemplates = wsCustomTemplates.filter((t) => t.templateId !== templateId);
    if (wsTemplate === templateId) {
      pickTemplate(null);
    }
  }

  function validateBundleInput(): boolean {
    if (dialog.kind !== 'import-bundle') return false;
    error = '';
    const parsed = parseProjectBundle(bundleText);
    if (!parsed.ok) {
      parsedBundle = null;
      importPreview = null;
      error = parsed.errors.join(' ');
      return false;
    }
    const preview = inspectBundleImport(
      catalog,
      parsed.bundle,
      dialog.workspace.workspaceId,
      episodes,
    );
    parsedBundle = parsed.bundle;
    importPreview = preview;
    importResolution = preview.hasBlockingConflict ? 'skip' : 'import';
    importNewTitle = preview.suggestedTitle;
    return true;
  }

  async function handleBundleFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    bundleText = await file.text();
    validateBundleInput();
  }

  function downloadExportedBundle() {
    if (dialog.kind !== 'export-bundle') return;
    const url = URL.createObjectURL(
      new Blob([exportedBundleJson], { type: 'application/json;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${dialog.project.projectId}-bundle-v1.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    bundleCopyNote = `Downloaded ${dialog.project.projectId}-bundle-v1.json (schemaVersion: 1).`;
  }

  async function copyExportedBundle() {
    if (!exportedBundleJson) return;
    try {
      await navigator.clipboard.writeText(exportedBundleJson);
      bundleCopyNote = 'Copied schemaVersion 1 bundle JSON to clipboard.';
    } catch {
      bundleCopyNote = 'Select the JSON block above to copy manually.';
    }
  }

  const capturedRevision =
    initial.kind === 'edit-project' || initial.kind === 'add-milestone'
      ? initial.project.revision
      : initial.kind === 'promote-inbox'
        ? initial.item.revision
        : 0;

  let activeWorkspaces = $derived(catalog.workspaces.filter((ws) => !ws.archived));

  let availableEpisodes = $derived.by(() => {
    if ((dialog.kind !== 'new-project' && dialog.kind !== 'promote-inbox') || !episodes) return [];
    return episodes.filter(
      (ep) =>
        ep.workspaceId === dialog.workspace.workspaceId &&
        !episodeProject(catalog, dialog.workspace.workspaceId, {
          seriesId: ep.seriesId,
          episodeId: ep.episodeId,
        }),
    );
  });

  let reservedEpisodeCount = $derived.by(() => {
    if ((dialog.kind !== 'new-project' && dialog.kind !== 'promote-inbox') || !episodes) return 0;
    return episodes.filter(
      (ep) =>
        ep.workspaceId === dialog.workspace.workspaceId &&
        Boolean(
          episodeProject(catalog, dialog.workspace.workspaceId, {
            seriesId: ep.seriesId,
            episodeId: ep.episodeId,
          }),
        ),
    ).length;
  });

  let researchBriefPreview = $derived.by(() => {
    if (dialog.kind !== 'research-handoff') return null;
    return prepareProjectResearchBrief({
      project: dialog.project,
      workspaceName: dialog.workspace.name,
      premise: researchPremise,
      audience: researchAudience,
      angle: researchAngle,
      editorialApproval: approvePremise ? 'approved' : 'pending',
    });
  });

  function cancelErrorCue() {
    shakeGen += 1;
    if (activeShakeAnim) {
      try {
        activeShakeAnim.cancel();
      } catch {
        /* already settled */
      }
      activeShakeAnim = null;
    }
  }

  function triggerDuplicateErrorCue() {
    if (!nameWrapEl || typeof nameWrapEl.animate !== 'function') return;
    const timing = resolveWscMotionTiming(el);
    if (!timing.allowErrorCue) return;
    cancelErrorCue();
    const myGen = ++shakeGen;
    const offsets = sampleSpringDecay(
      { mass: 1, stiffness: 70, damping: 10, amplitude: 5 },
      WSC_DIALOG_MOTION.errorShakeMs,
      20,
    );
    const keyframes = offsets.map((x) => ({ transform: `translateX(${x}px)` }));
    const anim = nameWrapEl.animate(keyframes, {
      duration: WSC_DIALOG_MOTION.errorShakeMs,
      easing: 'linear',
    });
    activeShakeAnim = anim;
    void anim.finished
      .catch(() => {})
      .finally(() => {
        if (shakeGen === myGen && activeShakeAnim === anim) {
          activeShakeAnim = null;
        }
      });
  }

  $effect(() => {
    if (dialog.kind !== 'new-workspace') return;
    const isDup = nameValidation.status === 'duplicate';
    if (isDup && !prevDuplicateConflict) {
      triggerDuplicateErrorCue();
    } else if (!isDup && prevDuplicateConflict) {
      cancelErrorCue();
    }
    prevDuplicateConflict = isDup;
  });

  onMount(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let stopMotionWatch = () => {};
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') cancelErrorCue();
    };
    if (dialog.kind === 'new-workspace' && typeof document !== 'undefined') {
      const t = document.documentElement.dataset.theme;
      wsPreviewTheme = t === 'light' || t === 'warm' ? t : 'dark';
      const syncMotion = () => {
        const resolved = resolveWscMotionTiming(el);
        wscMotionReduced = resolved.reduced;
        wscDurMs = resolved.durationMs;
        wscStepMs = resolved.groupStepMs;
        if (!resolved.allowErrorCue) cancelErrorCue();
      };
      syncMotion();
      stopMotionWatch = watchMotionPreference(syncMotion, el);
      document.addEventListener('visibilitychange', onVisibility);
    }
    el.showModal();
    if (dialog.kind === 'new-workspace') {
      nameInputEl?.focus({ preventScroll: true });
    }
    return () => {
      cancelErrorCue();
      stopMotionWatch();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (el?.open) {
        el.close();
      }
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;
    error = '';
    try {
      if (dialog.kind === 'new-workspace') {
        nameTouched = true;
        if (wsTagInput.trim()) {
          commitTag(wsTagInput, 'new');
          if (wsTagError) throw new Error(wsTagError);
        }
        const liveCheck = validateWorkspaceName(catalog, wsName);
        if (!liveCheck.valid) {
          throw new Error($locale === 'ar' ? liveCheck.messageAr : liveCheck.messageEn);
        }
        if (wsKind === 'disposable' && wsTtl === undefined) {
          throw new Error('Enter the inactivity period in days.');
        }
        const customTpl = selectedTemplate?.isCustom ? selectedTemplate : undefined;
        submitting = true;
        await oncreateworkspace({
          name: wsName,
          niche: wsNiche,
          tone: wsTone,
          templateId: wsTemplate,
          ...(customTpl ? { customTemplate: customTpl } : {}),
          ...(wsAttachContract && selectedTemplate?.governancePreset
            ? { attachTemplateContract: true }
            : {}),
          ...(wsTags.length ? { tags: [...wsTags] } : {}),
          ...(wsUseCustomAccent ? { accent: { hue: wsCustomHue, chroma: wsCustomChroma } } : {}),
          ...(wsUseSecondaryAccent
            ? { secondaryAccent: { hue: wsSecondaryHue, chroma: wsSecondaryChroma } }
            : {}),
          status: wsKind,
          ttlDays: wsKind === 'disposable' ? wsTtl : undefined,
        });
        return;
      }
      if (dialog.kind === 'new-project') {
        const chosen = selectedEpisodeKey
          ? (availableEpisodes.find(
              (ep) => `${ep.seriesId}|${ep.seasonId}|${ep.episodeId}` === selectedEpisodeKey,
            ) ?? null)
          : null;
        oncreateproject({
          workspaceId: dialog.workspace.workspaceId,
          title,
          brief,
          episode: chosen,
        });
        return;
      }
      if (dialog.kind === 'edit-project') {
        onupdateproject({
          project: dialog.project,
          expected: capturedRevision,
          title,
          brief,
        });
        return;
      }
      if (dialog.kind === 'add-milestone') {
        onaddmilestone({
          project: dialog.project,
          expected: capturedRevision,
          kind: milestoneKind,
          date: milestoneDate,
          note: milestoneNote,
        });
        return;
      }
      if (dialog.kind === 'news-draft') {
        if (!targetWorkspaceId) {
          throw new Error('Choose a destination workspace before creating a draft.');
        }
        oncreateproject({
          workspaceId: targetWorkspaceId,
          title,
          brief,
          sourceNewsId: dialog.story.id,
        });
        return;
      }
      if (dialog.kind === 'save-inbox') {
        if (!targetWorkspaceId) {
          throw new Error('Choose a destination workspace before saving to its inbox.');
        }
        onsaveinbox?.(targetWorkspaceId, dialog.story);
        return;
      }
      if (dialog.kind === 'promote-inbox') {
        const chosen = selectedEpisodeKey
          ? (availableEpisodes.find(
              (ep) => `${ep.seriesId}|${ep.seasonId}|${ep.episodeId}` === selectedEpisodeKey,
            ) ?? null)
          : null;
        onpromoteinbox?.({
          workspaceId: dialog.workspace.workspaceId,
          signalId: dialog.item.signalId,
          expectedRevision: capturedRevision,
          title,
          brief,
          episode: chosen,
        });
        return;
      }
      if (dialog.kind === 'research-handoff') {
        const prepared = prepareProjectResearchBrief({
          project: dialog.project,
          workspaceName: dialog.workspace.name,
          premise: researchPremise,
          audience: researchAudience,
          angle: researchAngle,
          editorialApproval: approvePremise ? 'approved' : 'pending',
        });
        onresearchhandoff?.({
          workspace: dialog.workspace,
          project: dialog.project,
          brief: prepared,
          reviewer: researchReviewer,
        });
        return;
      }
      if (dialog.kind === 'export-bundle') {
        downloadExportedBundle();
        return;
      }
      if (dialog.kind === 'import-dna') {
        if (!parsedDna) {
          validateDnaInput();
          return;
        }
        if (dnaImportPreview && !dnaImportPreview.valid) {
          throw new Error(dnaImportPreview.errors[0] ?? 'Workspace DNA import plan is invalid.');
        }
        onimportdna?.({
          dna: parsedDna,
          name: dnaName,
          kind: dnaKind,
          ttlDays: dnaKind === 'disposable' ? dnaTtl : undefined,
        });
        return;
      }
      if (dialog.kind === 'workspace-identity') {
        if (identityTagInput.trim()) {
          commitTag(identityTagInput, 'identity');
          if (identityTagError) throw new Error(identityTagError);
        }
        onsaveidentity?.({
          workspace: dialog.workspace,
          persona: {
            goal: personaGoal,
            audience: personaAudience,
            voiceTone: personaVoice,
            constraints: personaConstraints
              .split('\n')
              .map((c) => c.trim())
              .filter(Boolean),
          },
          goals: identityGoals,
          tags: identityTags.length ? [...identityTags] : null,
          tone: identityTone,
          ...(identityResetCustomAccent ? { accent: null, secondaryAccent: null } : {}),
        });
        return;
      }
      if (dialog.kind === 'choose-workspace-action') {
        if (!chosenWorkspaceId) throw new Error('Select a target workspace first.');
        onchooseworkspace?.(chosenWorkspaceId);
        return;
      }
      if (dialog.kind === 'fork-workspace') {
        if (!forkName.trim()) throw new Error('Enter a name for the sandbox fork.');
        onforkworkspace?.({ workspace: dialog.workspace, name: forkName.trim() });
        return;
      }
      if (dialog.kind === 'import-bundle') {
        if (!parsedBundle || !importPreview) {
          validateBundleInput();
          return;
        }
        onimportbundle?.({
          workspaceId: dialog.workspace.workspaceId,
          bundle: parsedBundle,
          resolution: importResolution,
          newTitle: importResolution === 'rename-as-new' ? importNewTitle : undefined,
        });
        return;
      }
      if (dialog.kind === 'confirm') {
        dialog.onconfirm();
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to complete the requested action.';
    } finally {
      submitting = false;
    }
  }
</script>

<dialog
  class="vp-dialog"
  class:vp-dialog-wide={dialog.kind === 'new-workspace'}
  data-dialog-kind={dialog.kind}
  bind:this={el}
  aria-labelledby="vp-dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
>
  <form
    onsubmit={submit}
    novalidate
    class:vp-wsc-surface={dialog.kind === 'new-workspace'}
    data-wsc-motion={dialog.kind === 'new-workspace'
      ? wscMotionReduced
        ? 'reduced'
        : 'active'
      : undefined}
    style={dialog.kind === 'new-workspace'
      ? `--wsc-dur:${wscDurMs}ms;--wsc-step:${wscStepMs}ms;--wsc-parent-scale:${WSC_DIALOG_MOTION.parentScale};--wsc-child-share:${WSC_DIALOG_MOTION.childShare};`
      : undefined}
  >
    <header>
      <h2 id="vp-dialog-title">
        {#if dialog.kind === 'new-workspace'}
          {tKey('wsc.title', $locale)}
        {:else if dialog.kind === 'new-project'}
          New project in {dialog.workspace.name}
        {:else if dialog.kind === 'edit-project'}
          Edit project details
        {:else if dialog.kind === 'add-milestone'}
          Add project date
        {:else if dialog.kind === 'news-draft'}
          Create draft from sample story
        {:else if dialog.kind === 'save-inbox'}
          Save story to workspace inbox
        {:else if dialog.kind === 'promote-inbox'}
          Promote signal to project
        {:else if dialog.kind === 'research-handoff'}
          Review Research Lab intake
        {:else if dialog.kind === 'export-bundle'}
          Export project bundle (v1)
        {:else if dialog.kind === 'import-dna'}
          Import Workspace DNA as a new workspace
        {:else if dialog.kind === 'workspace-identity'}
          Workspace identity · {dialog.workspace.name}
        {:else if dialog.kind === 'choose-workspace-action'}
          Choose workspace for Media Library import
        {:else if dialog.kind === 'fork-workspace'}
          Fork "{dialog.workspace.name}" into Sandbox
        {:else if dialog.kind === 'import-bundle'}
          Import project bundle into {dialog.workspace.name}
        {:else}
          {dialog.title}
        {/if}
      </h2>
      <button type="button" class="vp-dialog-close" aria-label="Close dialog" onclick={onclose}>
        <X size={18} />
      </button>
    </header>

    {#if dialog.kind === 'new-workspace'}
      {@const showNameError =
        nameValidation.status === 'duplicate' ||
        nameValidation.status === 'invalid' ||
        (nameTouched && nameValidation.status === 'empty')}
      {@const nameStateAttr = showNameError
        ? 'error'
        : nameValidation.status === 'warning'
          ? 'warning'
          : nameValidation.status === 'valid'
            ? 'valid'
            : 'idle'}
      {@const suggestedTone = suggestedToneForTemplate(wsTemplate, wsCustomTemplates)}
      <p class="vp-wsc-subtitle">{tKey('wsc.subtitle', $locale)}</p>

      <!-- 1. Name-first primary identity branch -->
      <section class="vp-wsc-section vp-wsc-name-branch" data-name-state={nameStateAttr}>
        <div class="vp-wsc-label-row">
          <label for="wsc-ws-name" class="vp-wsc-label-inline">
            {tKey('wsc.name.label', $locale)}
          </label>
          <span class="vp-wsc-counter tabular">
            {nameVisibleLen}/{MAX_WORKSPACE_NAME}
            {#if nameFingerprint}
              <span class="vp-wsc-fp" title={tKey('wsc.name.fingerprint', $locale)}>
                {nameFingerprint}
              </span>
            {/if}
          </span>
        </div>

        <div class="vp-wsc-input-wrap" bind:this={nameWrapEl} data-state={nameStateAttr}>
          <input
            bind:this={nameInputEl}
            id="wsc-ws-name"
            aria-label="Workspace name"
            aria-invalid={showNameError}
            aria-describedby="wsc-name-feedback wsc-name-hint"
            dir="auto"
            maxlength={MAX_WORKSPACE_NAME * 2}
            placeholder={tKey('wsc.name.placeholder', $locale)}
            bind:value={wsName}
            oninput={() => {
              nameTouched = true;
              if (error) error = '';
            }}
            onblur={() => (nameTouched = true)}
          />
          <span class="vp-wsc-state-icon" aria-hidden="true">
            {#if nameStateAttr === 'error'}
              <AlertCircle size={16} />
            {:else if nameStateAttr === 'warning'}
              <AlertTriangle size={16} />
            {:else if nameStateAttr === 'valid'}
              <CheckCircle2 size={16} />
            {/if}
          </span>
        </div>

        <div
          id="wsc-name-feedback"
          class="vp-wsc-feedback"
          data-state={nameStateAttr}
          role={showNameError ? 'alert' : 'status'}
          aria-live={showNameError ? 'assertive' : 'polite'}
        >
          {#if showNameError}
            <AlertCircle size={14} aria-hidden="true" />
            <span>{$locale === 'ar' ? nameValidation.messageAr : nameValidation.messageEn}</span>
          {:else if nameValidation.status === 'warning'}
            <AlertTriangle size={14} aria-hidden="true" />
            <span>{$locale === 'ar' ? nameValidation.messageAr : nameValidation.messageEn}</span>
          {:else if nameValidation.status === 'valid'}
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{$locale === 'ar' ? nameValidation.messageAr : nameValidation.messageEn}</span>
          {/if}
        </div>
        <small id="wsc-name-hint" class="vp-dialog-hint">{tKey('wsc.name.hint', $locale)}</small>

        {#if domainHint && (domainHint.templateId !== wsTemplate || wsAppliedDomainUndo)}
          <div class="vp-wsc-domain-bar" role="status">
            <span class="vp-wsc-domain-text">
              <Sparkles size={13} aria-hidden="true" />
              <strong>{tKey('wsc.domain.detected', $locale)}:</strong>
              <span dir="auto">{$locale === 'ar' ? domainHint.labelAr : domainHint.labelEn}</span>
            </span>
            <div class="vp-dialog-inline">
              {#if domainHint.templateId && domainHint.templateId !== wsTemplate}
                <button type="button" class="vp-wsc-mini-btn" onclick={applyDomainHint}>
                  {tKey('wsc.domain.apply', $locale)}
                </button>
              {/if}
              {#if wsAppliedDomainUndo}
                <button type="button" class="vp-wsc-mini-btn" onclick={undoDomainHint}>
                  <Undo2 size={12} aria-hidden="true" />
                  <span>{tKey('wsc.domain.undo', $locale)}</span>
                </button>
              {/if}
            </div>
          </div>
        {/if}

        <div class="vp-wsc-suggestions-head">
          <span class="vp-dialog-hint">{tKey('wsc.name.suggestions', $locale)}</span>
          <button
            type="button"
            class="vp-wsc-link-btn"
            onclick={() => (wsShowSuggestions = !wsShowSuggestions)}
          >
            {wsShowSuggestions
              ? tKey('wsc.name.dismissSuggestions', $locale)
              : tKey('wsc.name.showSuggestions', $locale)}
          </button>
        </div>
        {#if wsShowSuggestions && nameSuggestions.length > 0}
          <div
            class="vp-wsc-suggestions"
            role="group"
            aria-label={tKey('wsc.name.suggestions', $locale)}
          >
            {#each nameSuggestions as suggestion (suggestion.name)}
              <button
                type="button"
                class="vp-wsc-chip-btn"
                title={$locale === 'ar' ? suggestion.reasonAr : suggestion.reasonEn}
                onclick={() => {
                  wsName = suggestion.name;
                  nameTouched = true;
                }}
              >
                <bdi dir="auto">{suggestion.name}</bdi>
              </button>
            {/each}
          </div>
        {/if}
      </section>

      <!-- 2. Template discovery, categories, search & strict custom JSON import -->
      <fieldset class="vp-template-picker vp-wsc-group" data-wsc-group="1">
        <div class="vp-wsc-label-row">
          <legend>{tKey('wsc.template.legend', $locale)}</legend>
          <label class="vp-wsc-import-btn">
            <FileUp size={13} aria-hidden="true" />
            <span>{tKey('wsc.template.importJson', $locale)}</span>
            <input
              type="file"
              accept=".json,application/json"
              aria-label={tKey('wsc.template.importJson', $locale)}
              onchange={handleCustomTemplateFile}
            />
          </label>
        </div>

        <div class="vp-wsc-template-controls">
          <input
            type="search"
            class="vp-wsc-search"
            aria-label={tKey('wsc.template.searchAria', $locale)}
            placeholder={tKey('wsc.template.searchPlaceholder', $locale)}
            dir="auto"
            bind:value={wsTemplateQuery}
          />
          <div class="vp-wsc-cat-row" role="group" aria-label="Template categories">
            {#each templateCategories as cat (cat.id)}
              <button
                type="button"
                class="vp-wsc-cat-pill"
                aria-pressed={wsTemplateCategory === cat.id}
                onclick={() => (wsTemplateCategory = cat.id)}
              >
                {$locale === 'ar' ? cat.labelAr : cat.labelEn}
              </button>
            {/each}
          </div>
        </div>

        {#if wsCustomImportError}
          <p class="vp-dialog-alert" role="alert">{wsCustomImportError}</p>
        {/if}
        {#if wsCustomImportNotice}
          <small class="vp-dialog-hint" role="status">{wsCustomImportNotice}</small>
        {/if}

        <div class="vp-wsc-tpl-grid">
          <button
            type="button"
            class="vp-wsc-tpl-card"
            aria-pressed={wsTemplate === null}
            onclick={() => pickTemplate(null)}
          >
            <div class="vp-wsc-tpl-head">
              <strong>{tKey('wsc.template.emptyTitle', $locale)}</strong>
              {#if wsTemplate === null}
                <Check size={14} aria-hidden="true" />
              {/if}
            </div>
            <small>{tKey('wsc.template.emptyDesc', $locale)}</small>
          </button>

          {#each visibleTemplates as t (t.templateId)}
            {@const stats = resolveTemplateSeedPlan(t, todayIsoDay)}
            <div class="vp-wsc-tpl-item">
              <button
                type="button"
                class="vp-wsc-tpl-card"
                aria-pressed={wsTemplate === t.templateId}
                onclick={() => pickTemplate(t.templateId)}
              >
                <div class="vp-wsc-tpl-head">
                  <span class="vp-wsc-tpl-title">
                    <span
                      class="vp-wsc-dot"
                      style:background={themeSwatch(toneThemes[t.defaultTone])}
                      aria-hidden="true"
                    ></span>
                    <strong dir="auto">{$locale === 'ar' ? t.nameAr : t.nameEn}</strong>
                  </span>
                  {#if wsTemplate === t.templateId}
                    <Check size={14} aria-hidden="true" />
                  {/if}
                </div>
                <small dir="auto">{$locale === 'ar' ? t.descriptionAr : t.descriptionEn}</small>
                <span class="vp-wsc-tpl-meta tabular">
                  {stats.projectCount}
                  {$locale === 'ar' ? 'مشاريع' : stats.projectCount === 1 ? 'project' : 'projects'}
                  · {stats.totalMilestoneCount}
                  {$locale === 'ar'
                    ? 'مواعيد'
                    : stats.totalMilestoneCount === 1
                      ? 'milestone'
                      : 'milestones'}
                  {#if t.isCustom}
                    · {tKey('wsc.template.customBadge', $locale)}
                  {/if}
                </span>
              </button>
              {#if t.isCustom}
                <button
                  type="button"
                  class="vp-wsc-tpl-remove"
                  aria-label={tKey('wsc.template.removeCustom', $locale)}
                  onclick={() => removeCustomTemplate(t.templateId)}
                >
                  <Trash2 size={13} />
                </button>
              {/if}
            </div>
          {/each}
        </div>
        {#if visibleTemplates.length === 0}
          <small class="vp-dialog-hint">{tKey('wsc.template.noResults', $locale)}</small>
        {/if}
        <small class="vp-dialog-hint">{tKey('wsc.template.importHint', $locale)}</small>
      </fieldset>

      <!-- 3. Purpose / niche + explicit local suggestion -->
      <section class="vp-wsc-section vp-wsc-group" data-wsc-group="2">
        <div class="vp-wsc-label-row">
          <label for="wsc-ws-niche" class="vp-wsc-label-inline">
            {tKey('wsc.niche.label', $locale)}
          </label>
          <div class="vp-dialog-inline">
            <button type="button" class="vp-wsc-mini-btn" onclick={generateLocalNicheDraft}>
              <Sparkles size={12} aria-hidden="true" />
              <span>{tKey('wsc.niche.localDraftBtn', $locale)}</span>
            </button>
            <span class="vp-wsc-counter tabular">{nicheVisibleLen}/{MAX_WORKSPACE_NICHE}</span>
          </div>
        </div>
        <input
          id="wsc-ws-niche"
          aria-label="Niche description"
          dir="auto"
          maxlength={MAX_WORKSPACE_NICHE * 2}
          placeholder={tKey('wsc.niche.placeholder', $locale)}
          bind:value={wsNiche}
          oninput={() => {
            wsNicheDirty = true;
            if (error) error = '';
          }}
        />
        {#if wsDraftPreview}
          <div class="vp-wsc-draft-box" role="status">
            <small class="vp-dialog-hint">{tKey('wsc.niche.localDraftBadge', $locale)}</small>
            <p dir="auto">{wsDraftPreview}</p>
            <div class="vp-dialog-inline">
              <button type="button" class="vp-wsc-mini-btn primary" onclick={applyLocalNicheDraft}>
                {tKey('wsc.niche.applyDraft', $locale)}
              </button>
              <button type="button" class="vp-wsc-mini-btn" onclick={() => (wsDraftPreview = '')}>
                {tKey('wsc.niche.dismissDraft', $locale)}
              </button>
            </div>
          </div>
        {/if}
      </section>

      <!-- 4. Tags & workspace lifecycle -->
      <section class="vp-wsc-section vp-wsc-group" data-wsc-group="3">
        <div class="vp-wsc-two-col">
          <div class="vp-wsc-field">
            <div class="vp-wsc-label-row">
              <label for="wsc-ws-tags" class="vp-wsc-label-inline">
                <Tag size={13} aria-hidden="true" />
                <span>{tKey('wsc.tags.label', $locale)}</span>
              </label>
              <span class="vp-wsc-counter tabular">{wsTags.length}/{MAX_WORKSPACE_TAGS}</span>
            </div>
            <div class="vp-wsc-tag-row">
              <input
                id="wsc-ws-tags"
                aria-label="Workspace tags"
                dir="auto"
                placeholder={tKey('wsc.tags.placeholder', $locale)}
                bind:value={wsTagInput}
                onkeydown={(e) => handleTagKeydown(e, 'new')}
              />
              <button
                type="button"
                class="vp-wsc-mini-btn"
                disabled={!wsTagInput.trim()}
                onclick={() => commitTag(wsTagInput, 'new')}
              >
                {tKey('wsc.tags.add', $locale)}
              </button>
            </div>
            {#if wsTags.length > 0}
              <div class="vp-wsc-tags-list">
                {#each wsTags as tag (tag)}
                  <span class="vp-wsc-tag-pill">
                    <bdi dir="auto">#{tag}</bdi>
                    <button
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onclick={() => removeTag(tag, 'new')}
                    >
                      <X size={11} />
                    </button>
                  </span>
                {/each}
              </div>
            {/if}
            {#if wsTagError}
              <small class="vp-wsc-inline-err" role="alert">{wsTagError}</small>
            {:else}
              <small class="vp-dialog-hint">{tKey('wsc.tags.hint', $locale)}</small>
            {/if}
          </div>

          <div class="vp-wsc-field">
            <label for="wsc-ws-kind" class="vp-wsc-label-inline">
              {tKey('wsc.kind.label', $locale)}
            </label>
            <select id="wsc-ws-kind" aria-label="Workspace kind" bind:value={wsKind}>
              <option value="active">{tKey('wsc.kind.active', $locale)}</option>
              <option value="draft">{tKey('wsc.kind.draft', $locale)}</option>
              <option value="paused">{tKey('wsc.kind.paused', $locale)}</option>
              <option value="disposable">{tKey('wsc.kind.disposable', $locale)}</option>
            </select>
            {#if wsKind === 'disposable'}
              <label>
                {tKey('wsc.ttl.label', $locale)}
                <input
                  type="number"
                  min="1"
                  max={WORKSPACE_TTL_MAX_DAYS}
                  required
                  bind:value={wsTtl}
                />
              </label>
            {/if}
          </div>
        </div>
      </section>

      <!-- 5. Appearance, WCAG contrast report & scoped non-interactive live identity preview -->
      <fieldset class="vp-wsc-section vp-wsc-group" data-wsc-group="4">
        <legend>{tKey('wsc.appearance.legend', $locale)}</legend>
        <div class="vp-wsc-swatches" role="group" aria-label="Workspace accent">
          {#each workspaceTones as tone (tone)}
            <button
              type="button"
              class="vp-wsc-swatch-btn"
              aria-pressed={!wsUseCustomAccent && wsTone === tone}
              onclick={() => selectTonePreset(tone)}
            >
              <span
                class="vp-wsc-dot"
                style:background={themeSwatch(toneThemes[tone])}
                aria-hidden="true"
              ></span>
              <span>{toneThemes[tone].name}</span>
              {#if tone === suggestedTone && selectedTemplate}
                <small class="vp-wsc-suggested">{tKey('wsc.appearance.suggested', $locale)}</small>
              {/if}
              {#if !wsUseCustomAccent && wsTone === tone}
                <Check size={12} aria-hidden="true" />
              {/if}
            </button>
          {/each}
        </div>

        <details class="vp-wsc-custom-colors">
          <summary>
            <Palette size={13} aria-hidden="true" />
            <span>{tKey('wsc.appearance.customToggle', $locale)}</span>
          </summary>
          <div class="vp-wsc-color-body">
            <div class="vp-wsc-color-grid">
              <div class="vp-wsc-color-col">
                <div class="vp-wsc-label-row">
                  <strong>{tKey('wsc.appearance.primary', $locale)}</strong>
                  {#if wsUseCustomAccent}
                    <button
                      type="button"
                      class="vp-wsc-link-btn"
                      onclick={() => selectTonePreset(wsTone)}
                    >
                      {tKey('wsc.appearance.reset', $locale)}
                    </button>
                  {/if}
                </div>
                <div class="vp-wsc-picker-row">
                  <input
                    type="color"
                    aria-label="Primary accent color picker"
                    value={primaryHexForPicker}
                    oninput={(e) => applyPrimaryHex((e.currentTarget as HTMLInputElement).value)}
                  />
                  <label class="vp-wsc-slider">
                    <span
                      >H <output class="tabular">{Math.round(resolvedPrimaryAccent.hue)}°</output
                      ></span
                    >
                    <input
                      type="range"
                      min="0"
                      max="360"
                      step="1"
                      aria-label="Primary accent hue"
                      value={resolvedPrimaryAccent.hue}
                      oninput={(e) => {
                        wsUseCustomAccent = true;
                        wsToneDirty = true;
                        wsCustomHue = Number((e.currentTarget as HTMLInputElement).value);
                      }}
                    />
                  </label>
                  <label class="vp-wsc-slider">
                    <span
                      >C <output class="tabular">{resolvedPrimaryAccent.chroma.toFixed(2)}</output
                      ></span
                    >
                    <input
                      type="range"
                      min="0"
                      max="0.2"
                      step="0.005"
                      aria-label="Primary accent chroma"
                      value={resolvedPrimaryAccent.chroma}
                      oninput={(e) => {
                        wsUseCustomAccent = true;
                        wsToneDirty = true;
                        wsCustomChroma = Number((e.currentTarget as HTMLInputElement).value);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div class="vp-wsc-color-col">
                <label class="vp-wsc-check-inline">
                  <input type="checkbox" bind:checked={wsUseSecondaryAccent} />
                  <strong>{tKey('wsc.appearance.enableSecondary', $locale)}</strong>
                </label>
                {#if wsUseSecondaryAccent}
                  <div class="vp-wsc-picker-row">
                    <input
                      type="color"
                      aria-label="Secondary accent color picker"
                      value={secondaryHexForPicker}
                      oninput={(e) =>
                        applySecondaryHex((e.currentTarget as HTMLInputElement).value)}
                    />
                    <label class="vp-wsc-slider">
                      <span>H <output class="tabular">{Math.round(wsSecondaryHue)}°</output></span>
                      <input
                        type="range"
                        min="0"
                        max="360"
                        step="1"
                        aria-label="Secondary accent hue"
                        bind:value={wsSecondaryHue}
                      />
                    </label>
                    <label class="vp-wsc-slider">
                      <span>C <output class="tabular">{wsSecondaryChroma.toFixed(2)}</output></span>
                      <input
                        type="range"
                        min="0"
                        max="0.2"
                        step="0.005"
                        aria-label="Secondary accent chroma"
                        bind:value={wsSecondaryChroma}
                      />
                    </label>
                  </div>
                {/if}
              </div>
            </div>
          </div>
        </details>

        <!-- Honest theme-rendered WCAG AA contrast readout -->
        <div
          class="vp-wsc-contrast-bar"
          data-wcag-ui={contrastReport.passesUi}
          data-wcag-text={contrastReport.passesText}
        >
          <span class="vp-wsc-contrast-label">
            <strong>{tKey('wsc.appearance.contrast', $locale)}</strong>
            ({contrastReport.theme}):
          </span>
          <span class="vp-wsc-contrast-pill tabular" class:ok={contrastReport.passesUi}>
            UI {contrastReport.accentOnSurfaceRatio.toFixed(2)}:1 {contrastReport.passesUi
              ? 'AA ✓'
              : '< 3:1'}
          </span>
          <span class="vp-wsc-contrast-pill tabular" class:ok={contrastReport.passesText}>
            Text {contrastReport.accentOnSurfaceRatio.toFixed(2)}:1 {contrastReport.passesText
              ? 'AA ✓'
              : 'auto safe ink'}
          </span>
          {#if !contrastReport.passesText}
            <span
              class="vp-wsc-safe-ink-chip tabular"
              style:color={contrastReport.safeTextHex}
              style:background={contrastReport.surfaceHex}
            >
              Fallback {contrastReport.safeTextRatio.toFixed(1)}:1
            </span>
          {/if}
        </div>

        <!-- Scoped non-interactive Live Workspace Identity Preview (zero global bleed) -->
        <div class="vp-wsc-preview-wrap">
          <div class="vp-wsc-label-row">
            <span class="vp-wsc-label-inline">{tKey('wsc.appearance.preview', $locale)}</span>
            <div
              class="vp-dialog-inline"
              role="group"
              aria-label={tKey('wsc.appearance.previewModeToggle', $locale)}
            >
              <button
                type="button"
                class="vp-wsc-cat-pill"
                aria-pressed={wsPreviewTheme === 'dark'}
                onclick={() => (wsPreviewTheme = 'dark')}
              >
                Dark
              </button>
              <button
                type="button"
                class="vp-wsc-cat-pill"
                aria-pressed={wsPreviewTheme === 'light'}
                onclick={() => (wsPreviewTheme = 'light')}
              >
                Light
              </button>
            </div>
          </div>
          <div
            class="vp-wsc-preview-card"
            data-wsc-identity-preview="ready"
            data-preview-theme={wsPreviewTheme}
            style={previewCardStyle}
          >
            <div class="vp-wsc-preview-head">
              <WorkspaceBadge tone={wsTone} large />
              <div class="vp-wsc-preview-titles">
                <strong dir="auto">
                  <bdi
                    >{wsName.trim() ||
                      ($locale === 'ar' ? 'اسم مساحة العمل' : 'Workspace name')}</bdi
                  >
                </strong>
                <small dir="auto">
                  <bdi>
                    {wsNiche.trim() ||
                      (selectedTemplate
                        ? $locale === 'ar'
                          ? selectedTemplate.defaultNiche
                          : selectedTemplate.defaultNicheEn
                        : $locale === 'ar'
                          ? 'وصف المجال والغرض'
                          : 'Niche & editorial scope')}
                  </bdi>
                </small>
              </div>
            </div>
            <div class="vp-wsc-preview-meta">
              <span class="vp-wsc-preview-pill">{wsKind}</span>
              {#if selectedTemplate}
                <span class="vp-wsc-preview-pill" dir="auto">
                  {$locale === 'ar' ? selectedTemplate.nameAr : selectedTemplate.nameEn}
                </span>
              {/if}
              {#each wsTags.slice(0, 4) as tag (tag)}
                <span class="vp-wsc-preview-pill" dir="auto"><bdi>#{tag}</bdi></span>
              {/each}
              {#if wsTags.length > 4}
                <span class="vp-wsc-preview-pill">+{wsTags.length - 4}</span>
              {/if}
              <span class="vp-wsc-preview-swatches" aria-hidden="true">
                <i style:background={contrastReport.accentHex}></i>
                {#if resolvedSecondaryAccent}
                  <i
                    style:background={oklchToHex(
                      wsPreviewTheme === 'dark' ? 0.78 : 0.48,
                      resolvedSecondaryAccent.chroma,
                      resolvedSecondaryAccent.hue,
                    )}
                  ></i>
                {/if}
              </span>
            </div>
          </div>
          <small class="vp-dialog-hint">{tKey('wsc.appearance.previewNote', $locale)}</small>
        </div>
      </fieldset>

      <!-- 6. Creation summary & optional unsigned governance consent -->
      {#if selectedTemplate && resolvedSeedPlan}
        <section class="vp-dialog-preview" data-seed-preview="ready">
          <div class="vp-dialog-preview-head">
            <strong dir="auto">
              {tKey('wsc.summary.title', $locale)} ·
              {$locale === 'ar' ? selectedTemplate.nameAr : selectedTemplate.nameEn}
              (v{selectedTemplate.version})
            </strong>
            <span class="tabular">
              {resolvedSeedPlan.projectCount}
              {$locale === 'ar' ? 'مشاريع' : 'projects'} · {resolvedSeedPlan.totalMilestoneCount}
              {$locale === 'ar' ? 'مواعيد' : 'milestones'}
            </span>
          </div>
          {#if resolvedSeedPlan.projects.length > 0}
            <ul>
              {#each resolvedSeedPlan.projects as proj (proj.title)}
                <li dir="auto">
                  <strong>{proj.title}</strong>
                  {#if proj.milestones.length > 0}
                    <small class="vp-dialog-hint">
                      — {proj.milestones
                        .map((m) => `${m.kind} (${m.date ?? `+${m.offsetDays}d`})`)
                        .join(' · ')}
                    </small>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
          {#if resolvedSeedPlan.outputKinds.length > 0 || resolvedSeedPlan.recommendedChannels.length > 0 || resolvedSeedPlan.recommendedAgentFamilies.length > 0}
            <small class="vp-dialog-hint">
              {tKey('wsc.summary.recommendations', $locale)}:
              {#if resolvedSeedPlan.outputKinds.length > 0}
                {resolvedSeedPlan.outputKinds.join(', ')}
              {/if}
              {#if resolvedSeedPlan.recommendedChannels.length > 0}
                · Channels: {resolvedSeedPlan.recommendedChannels.join(', ')}
              {/if}
              {#if resolvedSeedPlan.recommendedAgentFamilies.length > 0}
                · Agents: {resolvedSeedPlan.recommendedAgentFamilies.join(', ')}
              {/if}
            </small>
          {/if}
          {#if resolvedSeedPlan.governanceSummary}
            {@const gov = resolvedSeedPlan.governanceSummary}
            <div class="vp-wsc-gov-box">
              <strong>{tKey('wsc.gov.title', $locale)}</strong>
              <small class="vp-dialog-hint" dir="auto">
                Role: {gov.ownerRole} · Isolation: {gov.isolation} · Caps: {gov.maxActiveProjects}/{gov.maxProjects}
                projects · {gov.storageQuotaMb} MB
              </small>
              <small class="vp-dialog-hint" dir="auto">
                {$locale === 'ar' ? gov.noteAr : gov.noteEn}
              </small>
              <label class="vp-dialog-check">
                <input type="checkbox" bind:checked={wsAttachContract} />
                <span>
                  {tKey('wsc.gov.optIn', $locale)}
                  <small class="vp-dialog-hint" style="display: block;">
                    {tKey('wsc.gov.proposalNotice', $locale)}
                  </small>
                </span>
              </label>
            </div>
          {/if}
        </section>
      {:else}
        <small class="vp-dialog-hint">{tKey('wsc.summary.emptyNote', $locale)}</small>
      {/if}
    {:else if dialog.kind === 'new-project'}
      <p>New projects start in Draft. Link a Series episode only if this video produces one.</p>
      <label>
        Project title
        <input
          aria-label="Project title"
          dir="auto"
          placeholder="e.g. بغداد عبر الخرائط"
          bind:value={title}
        />
      </label>
      <label>
        Project brief
        <textarea
          aria-label="Project brief"
          dir="auto"
          rows="3"
          placeholder="Goal, audience promise, or scope for this video"
          bind:value={brief}></textarea>
      </label>
      {#if episodes !== null}
        <label>
          Optional Series Studio episode
          <select aria-label="Link Series episode" bind:value={selectedEpisodeKey}>
            <option value="">Standalone project (no episode)</option>
            {#each availableEpisodes as ep (`${ep.seriesId}|${ep.seasonId}|${ep.episodeId}`)}
              <option value={`${ep.seriesId}|${ep.seasonId}|${ep.episodeId}`}>
                {ep.seriesTitle} · {ep.seasonTitle} · EP{String(ep.order).padStart(2, '0')} — {ep.episodeTitle}
              </option>
            {/each}
          </select>
        </label>
        {#if availableEpisodes.length === 0 && reservedEpisodeCount === 0}
          <small class="vp-dialog-hint">
            No episodes created in this workspace yet. Leave as Standalone or create a series and
            episodes in Series Studio first.
          </small>
        {:else if reservedEpisodeCount > 0}
          <small class="vp-dialog-hint">
            {reservedEpisodeCount} episode{reservedEpisodeCount === 1 ? '' : 's'} already linked to a
            project (including archived or cancelled) and hidden to prevent duplicates.
          </small>
        {/if}
      {:else}
        <small class="vp-dialog-hint">
          Series Studio episodes are unavailable for this workspace state. Leave as Standalone.
        </small>
      {/if}
    {:else if dialog.kind === 'edit-project'}
      <p>
        Editing revision r{capturedRevision}. Updating the brief does not overwrite an existing
        Script draft.
      </p>
      <label>
        Project title
        <input aria-label="Project title" dir="auto" bind:value={title} />
      </label>
      <label>
        Project brief
        <textarea aria-label="Project brief" dir="auto" rows="4" bind:value={brief}></textarea>
      </label>
    {:else if dialog.kind === 'add-milestone'}
      <p>
        Dates are saved as calendar days (YYYY-MM-DD) with no automatic reminders or channel
        publishing.
      </p>
      <label>
        Date type
        <select aria-label="Date type" bind:value={milestoneKind}>
          {#each milestoneKinds as kind (kind)}
            <option value={kind}>{kind}</option>
          {/each}
        </select>
      </label>
      <label>
        Calendar day (YYYY-MM-DD)
        <input aria-label="Calendar day" type="date" bind:value={milestoneDate} />
      </label>
      <label>
        Note
        <input
          aria-label="Date note"
          dir="auto"
          placeholder="e.g. Review opening outline before recording"
          bind:value={milestoneNote}
        />
      </label>
    {:else if dialog.kind === 'news-draft'}
      <p>
        <strong>Sample story:</strong>
        <span dir="auto">{dialog.story.title}</span>
      </p>
      <label>
        Destination workspace
        <select aria-label="Destination workspace" bind:value={targetWorkspaceId}>
          <option value="">Choose a destination workspace…</option>
          {#each activeWorkspaces as ws (ws.workspaceId)}
            <option value={ws.workspaceId}>{ws.name} — {ws.niche}</option>
          {/each}
        </select>
      </label>
      <label>
        Draft title
        <input aria-label="Draft title" dir="auto" bind:value={title} />
      </label>
      <label>
        Draft brief
        <textarea aria-label="Draft brief" dir="auto" rows="3" bind:value={brief}></textarea>
      </label>
    {:else if dialog.kind === 'save-inbox'}
      <p>
        <strong>Sample story:</strong>
        <span dir="auto">{dialog.story.title}</span>
      </p>
      <p class="vp-dialog-hint">
        Saves this signal by <code>(workspaceId, signalId, revision)</code> inside the chosen
        workspace inbox with <strong>no project ID yet</strong>. Promote it later when you are ready
        to open a Draft project.
      </p>
      <label>
        Destination workspace
        <select aria-label="Destination workspace" bind:value={targetWorkspaceId}>
          <option value="">Choose a destination workspace…</option>
          {#each activeWorkspaces as ws (ws.workspaceId)}
            {@const existing = findInboxItem(inbox, ws.workspaceId, dialog.story.id)}
            <option value={ws.workspaceId}>
              {ws.name} — {ws.niche}{existing
                ? existing.status === 'promoted'
                  ? ' (already promoted)'
                  : ' (already saved in inbox)'
                : ''}
            </option>
          {/each}
        </select>
      </label>
    {:else if dialog.kind === 'promote-inbox'}
      <p>
        <strong>Signal:</strong>
        <code>{dialog.item.signalId}</code> · revision r{capturedRevision} ·
        <span dir="auto">{dialog.item.title}</span>
      </p>
      <p class="vp-dialog-hint">
        Confirming promotion creates one Draft project bound to
        <code>{dialog.workspace.workspaceId}</code> and locks this signal against duplicate promotion.
      </p>
      <label>
        Project title
        <input aria-label="Project title" dir="auto" bind:value={title} />
      </label>
      <label>
        Project brief
        <textarea aria-label="Project brief" dir="auto" rows="3" bind:value={brief}></textarea>
      </label>
      {#if episodes !== null}
        <label>
          Optional Series Studio episode
          <select aria-label="Link Series episode" bind:value={selectedEpisodeKey}>
            <option value="">Standalone project (no episode)</option>
            {#each availableEpisodes as ep (`${ep.seriesId}|${ep.seasonId}|${ep.episodeId}`)}
              <option value={`${ep.seriesId}|${ep.seasonId}|${ep.episodeId}`}>
                {ep.seriesTitle} · {ep.seasonTitle} · EP{String(ep.order).padStart(2, '0')} — {ep.episodeTitle}
              </option>
            {/each}
          </select>
        </label>
        {#if availableEpisodes.length === 0 && reservedEpisodeCount === 0}
          <small class="vp-dialog-hint">
            No episodes created in this workspace yet. Leave as Standalone or create a series and
            episodes in Series Studio first.
          </small>
        {:else if reservedEpisodeCount > 0}
          <small class="vp-dialog-hint">
            {reservedEpisodeCount} episode{reservedEpisodeCount === 1 ? '' : 's'} already linked to a
            project (including archived or cancelled) and hidden to prevent duplicates.
          </small>
        {/if}
      {:else}
        <small class="vp-dialog-hint">
          Series Studio episodes are unavailable for this workspace state. Leave as Standalone.
        </small>
      {/if}
    {:else if dialog.kind === 'research-handoff'}
      <p>
        Prepares a versioned <code>ResearchBrief</code> scoped strictly to
        <code>{dialog.workspace.workspaceId}</code> / <code>{dialog.project.projectId}</code>
        (revision r{dialog.project.revision}). Premise approval and a named reviewer are required by
        Research Lab intake guards.
      </p>
      <label>
        Editorial premise
        <textarea aria-label="Editorial premise" dir="auto" rows="3" bind:value={researchPremise}
        ></textarea>
      </label>
      <label>
        Target audience
        <input aria-label="Target audience" dir="auto" bind:value={researchAudience} />
      </label>
      <label>
        Editorial angle
        <input aria-label="Editorial angle" dir="auto" bind:value={researchAngle} />
      </label>
      <label class="vp-dialog-check">
        <input
          type="checkbox"
          aria-label="Approve premise locally for Research Lab"
          bind:checked={approvePremise}
        />
        <span>Approve premise locally for Research Lab (required human gate)</span>
      </label>
      <label>
        Research reviewer
        <input
          aria-label="Research reviewer"
          dir="auto"
          placeholder="e.g. Editorial Reviewer"
          bind:value={researchReviewer}
        />
      </label>
      {#if researchBriefPreview}
        <div class="vp-dialog-preview">
          <div class="vp-dialog-preview-head">
            <strong>Questions to send ({researchBriefPreview.researchQuestions.length})</strong>
            <span>
              Status: <code>{researchBriefPreview.reviewStatus}</code> ·
              <code>{researchBriefPreview.source.entityId}</code> @ r{researchBriefPreview.source
                .revisionId}
            </span>
          </div>
          <ul>
            {#each researchBriefPreview.researchQuestions as question (question)}
              <li dir="auto">{question}</li>
            {/each}
          </ul>
        </div>
      {/if}
    {:else if dialog.kind === 'export-bundle'}
      <p>
        Exports a self-contained local JSON bundle (<code>schemaVersion: 1</code>) for
        <strong dir="auto">{dialog.project.title}</strong> ({dialog.project.status} ·
        {dialog.project.milestones.length}
        {dialog.project.milestones.length === 1 ? 'date' : 'dates'} ·
        {dialog.bundle.script ? 'Script draft included' : 'No Script edits yet'}).
      </p>
      <pre
        class="vp-dialog-json"
        aria-label="Exported project bundle JSON"
        dir="ltr">{exportedBundleJson}</pre>
      <div class="vp-dialog-inline">
        <button type="button" class="vp-dialog-cancel" onclick={copyExportedBundle}>
          Copy JSON
        </button>
        {#if bundleCopyNote}
          <small class="vp-dialog-hint">{bundleCopyNote}</small>
        {/if}
      </div>
    {:else if dialog.kind === 'import-dna'}
      <p>
        Import a validated <code>vas-workspace-dna</code> JSON (schemaVersion 1). A brand-new workspace
        is created — no existing workspace is overwritten. Projects start in Draft.
      </p>
      <label>
        Select local DNA JSON file (optional)
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Upload Workspace DNA JSON"
          onchange={handleDnaFile}
        />
      </label>
      <label>
        Workspace DNA JSON
        <textarea
          aria-label="Workspace DNA JSON"
          dir="ltr"
          rows="5"
          placeholder={'{"schemaVersion": 1, "kind": "vas-workspace-dna", ...}'}
          bind:value={dnaText}
          oninput={clearDnaPreview}></textarea>
      </label>
      <div class="vp-dialog-inline">
        <button type="button" class="vp-dialog-cancel" onclick={validateDnaInput}>
          Validate &amp; preview DNA
        </button>
      </div>
      {#if parsedDna && dnaImportPreview}
        <div class="vp-dialog-preview" data-dna-preview="ready">
          <div class="vp-dialog-preview-head">
            <strong dir="auto">{parsedDna.workspace.name}</strong>
            <span>
              <code>schemaVersion: {parsedDna.schemaVersion}</code> · {dnaImportPreview.projectCount}
              project(s) · {dnaImportPreview.milestoneCount} date(s)
            </span>
          </div>
          <small class="vp-dialog-hint">
            Niche: {parsedDna.workspace.niche} · Contract: {dnaImportPreview.hasContractDraft
              ? 'fresh unsigned draft'
              : 'none'} · Persona: {dnaImportPreview.hasPersona ? 'included' : 'none'} · Goals: {dnaImportPreview.goalCount}
          </small>
          <ul class="vp-dialog-hint" style="margin: 4px 0; padding-inline-start: 18px;">
            {#each dnaImportPreview.omittedNote as note (note)}
              <li>{note}</li>
            {/each}
          </ul>
          {#if !dnaImportPreview.valid}
            <div class="vp-dialog-conflicts" role="alert">
              <strong>Import blocked until resolved:</strong>
              <ul>
                {#each dnaImportPreview.errors as msg (msg)}
                  <li>{msg}</li>
                {/each}
              </ul>
            </div>
          {/if}
          <label>
            New workspace name
            <input aria-label="Imported workspace name" dir="auto" bind:value={dnaName} />
          </label>
          <label>
            Workspace kind
            <select bind:value={dnaKind}>
              <option value="active">Active (Production)</option>
              <option value="draft">Draft</option>
              <option value="disposable">Disposable (Sandbox)</option>
            </select>
          </label>
          {#if dnaKind === 'disposable'}
            <label>
              Archive after days of inactivity
              <input
                type="number"
                min="1"
                max={WORKSPACE_TTL_MAX_DAYS}
                required
                bind:value={dnaTtl}
              />
            </label>
          {/if}
        </div>
      {/if}
    {:else if dialog.kind === 'workspace-identity'}
      <p>
        Define this workspace's persona (goal, audience, voice, constraints) and catalog-backed
        goals. Progress is computed from real catalog activity — no fabricated metrics.
      </p>
      <label>
        Persona goal
        <input
          aria-label="Persona goal"
          dir="auto"
          placeholder="e.g. Teach clinical imaging safely"
          bind:value={personaGoal}
        />
      </label>
      <label>
        Target audience
        <input
          aria-label="Persona audience"
          dir="auto"
          placeholder="e.g. First-year radiology residents"
          bind:value={personaAudience}
        />
      </label>
      <label>
        Voice tone
        <select aria-label="Persona voice tone" bind:value={personaVoice}>
          {#each workspaceVoiceTones as tone (tone)}
            <option value={tone}>{tone}</option>
          {/each}
        </select>
      </label>
      <label>
        Constraints (one per line)
        <textarea
          aria-label="Persona constraints"
          dir="auto"
          rows="3"
          placeholder={'No patient identifiers\nCite peer-reviewed sources\nAvoid speculative claims'}
          bind:value={personaConstraints}></textarea>
      </label>

      <fieldset class="vp-template-picker">
        <legend>Tags &amp; Accent</legend>
        <div class="vp-wsc-tag-row">
          <input
            aria-label="Workspace identity tags"
            dir="auto"
            placeholder="Add tag and press Enter or comma…"
            bind:value={identityTagInput}
            onkeydown={(e) => handleTagKeydown(e, 'identity')}
          />
          <button
            type="button"
            class="vp-wsc-mini-btn"
            disabled={!identityTagInput.trim()}
            onclick={() => commitTag(identityTagInput, 'identity')}
          >
            Add
          </button>
        </div>
        {#if identityTags.length > 0}
          <div class="vp-wsc-tags-list">
            {#each identityTags as tag (tag)}
              <span class="vp-wsc-tag-pill">
                <bdi dir="auto">#{tag}</bdi>
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onclick={() => removeTag(tag, 'identity')}
                >
                  <X size={11} />
                </button>
              </span>
            {/each}
          </div>
        {/if}
        {#if identityTagError}
          <small class="vp-wsc-inline-err" role="alert">{identityTagError}</small>
        {/if}
        <label>
          Preset tone
          <select aria-label="Workspace preset tone" bind:value={identityTone}>
            {#each workspaceTones as tone (tone)}
              <option value={tone}>{toneThemes[tone].name}</option>
            {/each}
          </select>
        </label>
        {#if dialog.workspace.accent || dialog.workspace.secondaryAccent}
          <label class="vp-dialog-check">
            <input type="checkbox" bind:checked={identityResetCustomAccent} />
            <span>Reset custom OKLCH accent colors back to preset tone</span>
          </label>
        {/if}
      </fieldset>

      <fieldset class="vp-template-picker">
        <legend>Goals &amp; OKRs</legend>
        {#each identityGoals as goal (goal.id)}
          <div class="vp-dialog-inline" style="flex-wrap: wrap; gap: 6px;">
            <input
              aria-label="Goal title"
              dir="auto"
              placeholder="Goal title"
              bind:value={goal.title}
            />
            <select aria-label="Goal metric" bind:value={goal.metric}>
              {#each workspaceGoalMetrics as metric (metric)}
                <option value={metric}>{metric}</option>
              {/each}
            </select>
            <input aria-label="Goal target" type="number" min="1" bind:value={goal.target} />
            <button
              type="button"
              class="vp-dialog-cancel"
              onclick={() => removeIdentityGoal(goal.id)}
            >
              Remove
            </button>
          </div>
        {/each}
        <button type="button" class="vp-dialog-cancel" onclick={addIdentityGoal}>Add goal</button>
        <small class="vp-dialog-hint">
          Metrics count real catalog data: completed/active/total projects, or scheduled publication
          targets (never actual publishes).
        </small>
      </fieldset>
    {:else if dialog.kind === 'choose-workspace-action'}
      <p>Confirm the destination workspace before opening its scoped Media Library.</p>
      <label>
        Target workspace
        <select aria-label="Target workspace" bind:value={chosenWorkspaceId}>
          {#each dialog.workspaces as ws (ws.workspaceId)}
            <option value={ws.workspaceId}>{ws.name} ({ws.workspaceId})</option>
          {/each}
        </select>
      </label>
    {:else if dialog.kind === 'fork-workspace'}
      <p>
        Review the exact Sandbox Fork preview before creating a disposable copy of
        <strong dir="auto">{dialog.preview.sourceName}</strong> (r{dialog.preview.sourceRevision}).
        The source workspace remains untouched.
      </p>
      <label>
        Sandbox workspace name
        <input aria-label="Fork workspace name" dir="auto" bind:value={forkName} />
      </label>
      <div class="vp-dialog-preview" data-fork-preview="ready">
        <div class="vp-dialog-preview-head">
          <strong>Will copy ({dialog.preview.projectCount} project plan(s))</strong>
          <span>Disposable · {dialog.preview.defaultTtlDays}d TTL</span>
        </div>
        <ul class="vp-dialog-hint" style="margin: 4px 0; padding-inline-start: 18px;">
          {#each dialog.preview.willCopy as line (line)}
            <li>{line}</li>
          {/each}
        </ul>
        <strong>Explicitly omitted (never cloned):</strong>
        <ul class="vp-dialog-hint" style="margin: 4px 0; padding-inline-start: 18px;">
          {#each dialog.preview.willOmit as line (line)}
            <li>{line}</li>
          {/each}
        </ul>
      </div>
    {:else if dialog.kind === 'import-bundle'}
      <p>
        Import a validated local JSON project bundle (<code>schemaVersion: 1</code>) into
        <strong dir="auto">{dialog.workspace.name}</strong>. Conflicting IDs, reserved episodes, or
        duplicate signals are surfaced below — silent overwrite is disabled.
      </p>
      <label>
        Select local JSON file (optional)
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Upload project bundle JSON"
          onchange={handleBundleFile}
        />
      </label>
      <label>
        Project bundle JSON
        <textarea
          aria-label="Project bundle JSON"
          dir="ltr"
          rows="5"
          placeholder={'{"schemaVersion": 1, "kind": "vas-project-bundle", ...}'}
          bind:value={bundleText}
          oninput={clearBundlePreview}></textarea>
      </label>
      <div class="vp-dialog-inline">
        <button type="button" class="vp-dialog-cancel" onclick={validateBundleInput}>
          Validate &amp; preview import
        </button>
      </div>
      {#if parsedBundle && importPreview}
        <div class="vp-dialog-preview" data-bundle-preview="ready">
          <div class="vp-dialog-preview-head">
            <strong dir="auto">{parsedBundle.project.title}</strong>
            <span>
              <code>schemaVersion: {parsedBundle.schemaVersion}</code> ·
              <code>{parsedBundle.project.projectId}</code> · {parsedBundle.project.status}
            </span>
          </div>
          <small class="vp-dialog-hint">
            Source workspace: {parsedBundle.workspace.name} · {parsedBundle.project.milestones
              .length}
            {parsedBundle.project.milestones.length === 1 ? 'date' : 'dates'} ·
            {parsedBundle.script ? 'Script draft included' : 'No Script snapshot'}
          </small>
          {#if importPreview.conflicts.length}
            <div class="vp-dialog-conflicts" role="status">
              <strong
                >Conflicts detected ({importPreview.conflicts.length}) — no silent overwrite:</strong
              >
              <ul>
                {#each importPreview.conflicts as conflict (conflict.kind + conflict.message)}
                  <li>{conflict.message}</li>
                {/each}
              </ul>
            </div>
          {:else}
            <small class="vp-dialog-hint"
              >No ID, title, episode, or signal conflicts detected.</small
            >
          {/if}
          <label>
            Import resolution
            <select aria-label="Conflict resolution" bind:value={importResolution}>
              {#if !importPreview.hasBlockingConflict}
                <option value="import">Import with original project ID</option>
              {/if}
              <option value="rename-as-new">Rename &amp; import as new project</option>
              <option value="skip">Skip import (keep existing projects untouched)</option>
            </select>
          </label>
          {#if importResolution === 'rename-as-new'}
            <label>
              Imported project title
              <input aria-label="Imported project title" dir="auto" bind:value={importNewTitle} />
            </label>
          {/if}
        </div>
      {/if}
    {:else if dialog.kind === 'confirm'}
      <p>{dialog.body}</p>
    {/if}

    {#if error}
      <p class="vp-dialog-alert" role="alert">{error}</p>
    {/if}

    <footer>
      <button type="button" class="vp-dialog-cancel" onclick={onclose}>Cancel</button>
      <button
        type="submit"
        class="vp-dialog-commit"
        disabled={submitting}
        aria-disabled={dialog.kind === 'new-workspace' ? !canSubmitNewWorkspace : submitting}
      >
        {#if dialog.kind === 'new-workspace'}
          {tKey('wsc.submit', $locale)}
        {:else if dialog.kind === 'new-project'}
          Create draft project
        {:else if dialog.kind === 'edit-project'}
          Save details
        {:else if dialog.kind === 'add-milestone'}
          Add date
        {:else if dialog.kind === 'news-draft'}
          Create draft
        {:else if dialog.kind === 'save-inbox'}
          Save to inbox
        {:else if dialog.kind === 'promote-inbox'}
          Promote to draft project
        {:else if dialog.kind === 'research-handoff'}
          Send to Research Lab
        {:else if dialog.kind === 'export-bundle'}
          Download JSON bundle
        {:else if dialog.kind === 'import-dna'}
          {parsedDna ? 'Create workspace from DNA' : 'Validate & preview'}
        {:else if dialog.kind === 'workspace-identity'}
          Save identity
        {:else if dialog.kind === 'choose-workspace-action'}
          Open Media Library
        {:else if dialog.kind === 'fork-workspace'}
          Create Sandbox Fork
        {:else if dialog.kind === 'import-bundle'}
          {parsedBundle && importPreview ? 'Apply import' : 'Validate & preview'}
        {:else}
          {dialog.cta}
        {/if}
      </button>
    </footer>
  </form>
</dialog>

<style>
  .vp-template-picker {
    display: grid;
    gap: 6px;
    min-width: 0;
  }
  .vp-template-picker button {
    display: grid;
    gap: 2px;
    text-align: start;
    padding: 8px 10px;
    border: 1px solid light-dark(var(--border), #354e5b);
    border-radius: 6px;
  }
  .vp-template-picker button[aria-pressed='true'] {
    border-color: var(--accent, light-dark(oklch(0.62 0.108 175.9), #72dfc5));
    background: light-dark(var(--bg-overlay), #173a3b);
  }
  .vp-dialog {
    margin: auto;
    max-width: min(490px, 94vw);
    width: 100%;
    max-height: min(90dvh, 880px);
    overflow-y: auto;
    background: light-dark(var(--bg-elevated), #11232d);
    color: var(--text-primary);
    border: 1px solid light-dark(var(--border), #354e5b);
    border-radius: 16px;
    box-shadow: 0 24px 70px #0008;
    padding: 24px;
  }
  .vp-dialog.vp-dialog-wide {
    max-width: min(680px, 95vw);
  }
  .vp-wsc-subtitle {
    color: var(--text-muted);
    font-size: 13px;
  }
  .vp-wsc-section {
    display: grid;
    gap: 8px;
    min-width: 0;
    border: 0;
    padding: 0;
    margin: 0;
  }
  .vp-wsc-section legend,
  .vp-template-picker legend {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    padding: 0;
    margin-bottom: 4px;
  }
  .vp-wsc-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .vp-wsc-label-inline {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 580;
    color: var(--text-primary);
  }
  .vp-wsc-counter {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .vp-wsc-fp {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 5px;
    border: 1px solid light-dark(var(--border), #2d4755);
    background: light-dark(var(--bg-overlay), #0d1e28);
    color: var(--text-muted);
  }
  .vp-wsc-input-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-inline: 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #314956);
    background: light-dark(var(--bg-elevated), #0a1922);
    transition: border-color 140ms ease;
  }
  .vp-wsc-input-wrap:focus-within {
    outline: 2px solid var(--ws-accent, var(--accent));
    outline-offset: 2px;
  }
  .vp-wsc-input-wrap input {
    flex: 1 1 auto;
    min-width: 0;
    padding: 10px 0;
    border: 0;
    background: transparent;
    outline: none;
  }
  .vp-wsc-input-wrap[data-state='error'] {
    border-color: light-dark(#c6362b, #f07b72);
  }
  .vp-wsc-input-wrap[data-state='warning'] {
    border-color: light-dark(#a96a00, #e8b75a);
  }
  .vp-wsc-input-wrap[data-state='valid'] {
    border-color: light-dark(#147a55, #5ad6a8);
  }
  .vp-wsc-state-icon {
    flex: none;
    display: inline-flex;
    pointer-events: none;
  }
  .vp-wsc-input-wrap[data-state='error'] .vp-wsc-state-icon {
    color: light-dark(#c6362b, #f07b72);
  }
  .vp-wsc-input-wrap[data-state='warning'] .vp-wsc-state-icon {
    color: light-dark(#a96a00, #e8b75a);
  }
  .vp-wsc-input-wrap[data-state='valid'] .vp-wsc-state-icon {
    color: light-dark(#147a55, #5ad6a8);
  }
  .vp-wsc-feedback {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 18px;
    font-size: 12px;
  }
  .vp-wsc-feedback[data-state='error'] {
    color: light-dark(#b02c22, #ff9d94);
  }
  .vp-wsc-feedback[data-state='warning'] {
    color: light-dark(#8a5500, #f0cb7f);
  }
  .vp-wsc-feedback[data-state='valid'] {
    color: light-dark(#116e4c, #7be5be);
  }
  .vp-wsc-domain-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #2d4a58);
    background: light-dark(var(--bg-overlay), #0e222d);
    font-size: 12px;
  }
  .vp-wsc-domain-text {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .vp-wsc-suggestions-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .vp-wsc-link-btn {
    background: transparent;
    border: 0;
    padding: 2px 4px;
    font-size: 12px;
    color: var(--ws-accent, var(--accent));
    text-decoration: underline;
    cursor: pointer;
  }
  .vp-wsc-suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .vp-wsc-chip-btn {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    border: 1px solid light-dark(var(--border), #2c4654);
    background: light-dark(var(--bg-overlay), #0d1f29);
    color: var(--text-primary);
    cursor: pointer;
  }
  .vp-wsc-chip-btn:hover {
    border-color: var(--ws-accent, var(--accent));
  }
  .vp-wsc-import-btn {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 7px;
    border: 1px solid light-dark(var(--border), #354e5b);
    background: light-dark(var(--bg-overlay), #142a35);
    color: var(--text-primary);
    font-size: 12px;
    cursor: pointer;
  }
  .vp-wsc-import-btn input[type='file'] {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
  .vp-wsc-template-controls {
    display: grid;
    gap: 8px;
  }
  .vp-wsc-search {
    padding: 8px 10px;
    font-size: 13px;
  }
  .vp-wsc-cat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .vp-wsc-cat-pill {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    border: 1px solid light-dark(var(--border), #304956);
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
  }
  .vp-wsc-cat-pill[aria-pressed='true'] {
    border-color: var(--ws-accent, var(--accent));
    background: color-mix(in oklch, var(--ws-accent, var(--accent)) 16%, transparent);
    font-weight: 600;
  }
  .vp-wsc-tpl-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 8px;
  }
  .vp-wsc-tpl-item {
    position: relative;
    display: grid;
  }
  .vp-wsc-tpl-card {
    display: grid;
    gap: 4px;
    align-content: start;
    text-align: start;
    padding: 10px 11px;
    border-radius: 9px;
    border: 1px solid light-dark(var(--border), #314b59);
    background: light-dark(var(--bg-elevated), #0d1f29);
    color: var(--text-primary);
    cursor: pointer;
  }
  .vp-wsc-tpl-card[aria-pressed='true'] {
    border-color: var(--ws-accent, var(--accent));
    background: color-mix(
      in oklch,
      var(--ws-accent, var(--accent)) 13%,
      light-dark(var(--bg-elevated), #0d1f29)
    );
  }
  .vp-wsc-tpl-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .vp-wsc-tpl-title {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .vp-wsc-tpl-card small {
    font-size: 12px;
    color: var(--text-muted);
    line-height: 1.45;
  }
  .vp-wsc-tpl-meta {
    font-size: 11px;
    color: var(--text-muted);
    margin-top: 2px;
  }
  .vp-wsc-tpl-remove {
    position: absolute;
    inset-block-end: 6px;
    inset-inline-end: 6px;
    padding: 4px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #443136);
    background: light-dark(var(--bg-overlay), #261b1f);
    color: light-dark(#a12c22, #f09f97);
    cursor: pointer;
  }
  .vp-wsc-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex: none;
    border: 1px solid #00000033;
  }
  .vp-wsc-mini-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 7px;
    font-size: 12px;
    border: 1px solid light-dark(var(--border), #344f5e);
    background: light-dark(var(--bg-overlay), #152b37);
    color: var(--text-primary);
    cursor: pointer;
  }
  .vp-wsc-mini-btn.primary {
    border-color: var(--ws-accent, var(--accent));
    background: color-mix(in oklch, var(--ws-accent, var(--accent)) 22%, transparent);
    font-weight: 600;
  }
  .vp-wsc-draft-box {
    display: grid;
    gap: 6px;
    padding: 9px 11px;
    border-radius: 8px;
    border: 1px dashed light-dark(var(--border), #3a5c6d);
    background: light-dark(var(--bg-overlay), #0d1f29);
  }
  .vp-wsc-two-col {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 12px;
    align-items: start;
  }
  .vp-wsc-field {
    display: grid;
    gap: 6px;
    min-width: 0;
  }
  .vp-wsc-tag-row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .vp-wsc-tags-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .vp-wsc-tag-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 12px;
    border: 1px solid light-dark(var(--border), #324f5e);
    background: light-dark(var(--bg-overlay), #132833);
  }
  .vp-wsc-tag-pill button {
    display: inline-flex;
    padding: 1px;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
  }
  .vp-wsc-inline-err {
    font-size: 12px;
    color: light-dark(#b02c22, #ff9d94);
  }
  .vp-wsc-swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }
  .vp-wsc-swatch-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 11px;
    border-radius: 8px;
    font-size: 12.5px;
    border: 1px solid light-dark(var(--border), #314b59);
    background: light-dark(var(--bg-elevated), #0d1f29);
    color: var(--text-primary);
    cursor: pointer;
  }
  .vp-wsc-swatch-btn[aria-pressed='true'] {
    border-color: var(--ws-accent, var(--accent));
    background: color-mix(in oklch, var(--ws-accent, var(--accent)) 16%, transparent);
    font-weight: 600;
  }
  .vp-wsc-suggested {
    font-size: 10.5px;
    color: var(--text-muted);
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid light-dark(var(--border), #35505e);
  }
  .vp-wsc-gov-box {
    display: grid;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid light-dark(var(--border), #284250);
  }
  .vp-wsc-custom-colors {
    border: 1px solid light-dark(var(--border), #294250);
    border-radius: 9px;
    padding: 8px 10px;
    background: light-dark(var(--bg-overlay), #0c1d27);
  }
  .vp-wsc-custom-colors summary {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
    font-weight: 560;
    cursor: pointer;
    color: var(--text-primary);
  }
  .vp-wsc-color-body {
    margin-top: 10px;
  }
  .vp-wsc-color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
  }
  .vp-wsc-color-col {
    display: grid;
    gap: 7px;
    font-size: 12px;
  }
  .vp-wsc-picker-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .vp-wsc-picker-row input[type='color'] {
    width: 34px;
    height: 30px;
    padding: 2px;
    border-radius: 6px;
    flex: none;
    cursor: pointer;
  }
  .vp-wsc-slider {
    display: grid;
    gap: 3px;
    flex: 1 1 90px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .vp-wsc-slider input[type='range'] {
    padding: 0;
    border: 0;
    background: transparent;
    accent-color: var(--ws-accent, var(--accent));
  }
  .vp-wsc-check-inline {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    cursor: pointer;
  }
  .vp-wsc-check-inline input[type='checkbox'] {
    width: auto;
    accent-color: var(--ws-accent, var(--accent));
  }
  .vp-wsc-contrast-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .vp-wsc-contrast-pill {
    padding: 2px 7px;
    border-radius: 5px;
    border: 1px solid light-dark(#b07310, #7c5c22);
    background: light-dark(#fff6e5, #2b2214);
    color: light-dark(#7d4e00, #f0cb7f);
  }
  .vp-wsc-contrast-pill.ok {
    border-color: light-dark(#1f7d58, #2a6551);
    background: light-dark(#eaf8f2, #122c26);
    color: light-dark(#105f42, #7be5be);
  }
  .vp-wsc-safe-ink-chip {
    padding: 2px 7px;
    border-radius: 5px;
    border: 1px solid currentColor;
    font-weight: 600;
  }
  .vp-wsc-preview-wrap {
    display: grid;
    gap: 6px;
  }
  .vp-wsc-preview-card {
    --accent-l: 0.78;
    --ws-accent: oklch(var(--accent-l) var(--accent-c) var(--accent-h));
    --ws-accent-2: oklch(
      var(--accent-l) var(--accent-2-c, var(--accent-c)) var(--accent-2-h, var(--accent-h))
    );
    display: grid;
    gap: 10px;
    padding: 13px 14px;
    border-radius: 12px;
    border: 1px solid color-mix(in oklch, var(--ws-accent) 42%, #2b4554);
    background:
      linear-gradient(
        135deg,
        color-mix(in oklch, var(--ws-accent) 14%, transparent),
        color-mix(in oklch, var(--ws-accent-2) 10%, transparent) 65%,
        transparent
      ),
      #10212b;
    color: #e9f2f7;
    pointer-events: none;
    user-select: none;
  }
  .vp-wsc-preview-card[data-preview-theme='light'] {
    --accent-l: 0.48;
    border-color: color-mix(in oklch, var(--ws-accent) 44%, #c6d4dc);
    background:
      linear-gradient(
        135deg,
        color-mix(in oklch, var(--ws-accent) 12%, transparent),
        color-mix(in oklch, var(--ws-accent-2) 9%, transparent) 65%,
        transparent
      ),
      #f5f7f9;
    color: #102430;
  }
  .vp-wsc-preview-head {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
  }
  .vp-wsc-preview-titles {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .vp-wsc-preview-titles strong {
    font-size: 14.5px;
    font-weight: 630;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vp-wsc-preview-titles small {
    font-size: 12px;
    opacity: 0.82;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vp-wsc-preview-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .vp-wsc-preview-pill {
    font-size: 11px;
    padding: 2px 7px;
    border-radius: 5px;
    border: 1px solid color-mix(in oklch, var(--ws-accent) 32%, currentColor 18%);
    background: color-mix(in oklch, var(--ws-accent) 11%, transparent);
  }
  .vp-wsc-preview-swatches {
    margin-inline-start: auto;
    display: inline-flex;
    gap: 4px;
  }
  .vp-wsc-preview-swatches i {
    display: block;
    width: 14px;
    height: 14px;
    border-radius: 999px;
    border: 1px solid currentColor;
  }

  /* ── WSC-01 Slice 4: Single Inherited Animation Tree (transform + opacity only) ──
   * Parent surface: scale(0.85 -> 1), base 200ms, winIn = cubic-bezier(0.16, 1, 0.3, 1).
   * Priority Name branch: local scale = calc(1 - (1 - 0.85) * 0.5) = 0.925 -> 1
   * (composed world scale: 0.85 * 0.925 = 0.78625), wind = cubic-bezier(0.05, 0.9, 0.1, 1.05)
   * strictly on transform (never overshooting opacity).
   * Semantic field groups: data-wsc-group="1..4" bounded stagger <= 220ms; operable from frame 0. */
  @keyframes wsc-parent-in {
    from {
      opacity: 0.92;
      transform: scale(var(--wsc-parent-scale, 0.85));
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  @keyframes wsc-name-branch-in {
    from {
      transform: scale(calc(1 - (1 - var(--wsc-parent-scale, 0.85)) * var(--wsc-child-share, 0.5)));
    }
    to {
      transform: scale(1);
    }
  }
  @keyframes wsc-group-in {
    from {
      opacity: 0.92;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .vp-wsc-surface[data-wsc-motion='active'] {
    transform-origin: center top;
    animation: wsc-parent-in var(--wsc-dur, 200ms) cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .vp-wsc-surface[data-wsc-motion='active'] .vp-wsc-name-branch {
    transform-origin: center top;
    animation: wsc-name-branch-in var(--wsc-dur, 200ms) cubic-bezier(0.05, 0.9, 0.1, 1.05) both;
  }
  .vp-wsc-surface[data-wsc-motion='active'] .vp-wsc-group[data-wsc-group='1'] {
    animation: wsc-group-in var(--wsc-dur, 200ms) cubic-bezier(0.16, 1, 0.3, 1) 0ms both;
  }
  .vp-wsc-surface[data-wsc-motion='active'] .vp-wsc-group[data-wsc-group='2'] {
    animation: wsc-group-in var(--wsc-dur, 200ms) cubic-bezier(0.16, 1, 0.3, 1)
      var(--wsc-step, 55ms) both;
  }
  .vp-wsc-surface[data-wsc-motion='active'] .vp-wsc-group[data-wsc-group='3'] {
    animation: wsc-group-in var(--wsc-dur, 200ms) cubic-bezier(0.16, 1, 0.3, 1)
      calc(var(--wsc-step, 55ms) * 2) both;
  }
  .vp-wsc-surface[data-wsc-motion='active'] .vp-wsc-group[data-wsc-group='4'] {
    animation: wsc-group-in var(--wsc-dur, 200ms) cubic-bezier(0.16, 1, 0.3, 1)
      min(220ms, calc(var(--wsc-step, 55ms) * 3)) both;
  }
  @media (prefers-reduced-motion: reduce) {
    .vp-wsc-surface,
    .vp-wsc-surface .vp-wsc-name-branch,
    .vp-wsc-surface .vp-wsc-group {
      animation: none;
    }
  }
  :global(
      :root:is(
        [data-motion='reduced'],
        [data-motion='calm'],
        [data-perf='budget'],
        [data-motion-profile='silent']
      )
    )
    .vp-wsc-surface,
  :global(
      :root:is(
        [data-motion='reduced'],
        [data-motion='calm'],
        [data-perf='budget'],
        [data-motion-profile='silent']
      )
    )
    .vp-wsc-surface
    .vp-wsc-name-branch,
  :global(
      :root:is(
        [data-motion='reduced'],
        [data-motion='calm'],
        [data-perf='budget'],
        [data-motion-profile='silent']
      )
    )
    .vp-wsc-surface
    .vp-wsc-group {
    animation: none;
  }
  @media (forced-colors: active) {
    .vp-wsc-preview-card,
    .vp-wsc-preview-card[data-preview-theme='light'] {
      background: Canvas;
      color: CanvasText;
      border-color: CanvasText;
    }
    .vp-wsc-surface,
    .vp-wsc-surface .vp-wsc-name-branch,
    .vp-wsc-surface .vp-wsc-group {
      animation: none;
    }
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 600px) {
    .vp-wsc-two-col {
      grid-template-columns: minmax(0, 1fr);
    }
    .vp-wsc-tpl-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .vp-dialog::backdrop {
    background: light-dark(oklch(0.54 0.023 235.9 / 0.722), #020b12b8);
    backdrop-filter: blur(5px);
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  header,
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  footer {
    justify-content: flex-end;
    margin-top: 4px;
  }
  h2 {
    font-size: 18px;
    font-weight: 600;
    margin: 0;
  }
  p {
    margin: 0;
    line-height: 1.6;
    color: var(--text-primary);
    font-size: 13.5px;
    overflow-wrap: anywhere;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    color: var(--text-primary);
  }
  input,
  textarea,
  select {
    width: 100%;
    background: light-dark(var(--bg-elevated), #0a1922);
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #314956);
    color: var(--text-primary);
    font-size: 14px;
  }
  textarea {
    resize: vertical;
  }
  .vp-dialog-hint {
    font-size: 12px;
    color: var(--text-muted);
    line-height: 1.5;
  }
  .vp-dialog-close {
    padding: 5px;
    border-radius: 6px;
    color: var(--text-primary);
    background: transparent;
  }
  .vp-dialog-close:hover {
    background: light-dark(var(--bg-overlay), #1b3441);
    color: var(--text-primary);
  }
  .vp-dialog-cancel {
    padding: 9px 14px;
    border-radius: 8px;
    background: light-dark(var(--bg-overlay), #243946);
    color: var(--text-primary);
    font-weight: 560;
  }
  .vp-dialog-commit {
    padding: 9px 15px;
    border-radius: 8px;
    background: light-dark(oklch(0.46 0.105 180.7), #68d6c3);
    color: light-dark(var(--accent-contrast), #082120);
    font-weight: 640;
  }
  .vp-dialog-cancel:hover,
  .vp-dialog-commit:hover {
    filter: brightness(1.08);
  }
  .vp-dialog-alert {
    color: light-dark(oklch(0.45 0.087 32.9), #ffb7a7);
    font-size: 13px;
    padding: 9px 11px;
    border-radius: 8px;
    border: 1px solid light-dark(oklch(0.62 0.072 26.3), #75423d);
    background: light-dark(var(--bg-overlay), #301c1c);
  }
  .vp-dialog-check {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #2b4452);
    background: light-dark(var(--bg-elevated), #0c1d27);
    cursor: pointer;
  }
  .vp-dialog-check input {
    width: auto;
    margin-top: 2px;
    accent-color: #68d6c3;
  }
  .vp-dialog-preview {
    display: grid;
    gap: 8px;
    padding: 11px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #27404d);
    background: light-dark(var(--bg-elevated), #0b1b24);
    font-size: 12px;
    color: var(--text-primary);
  }
  .vp-dialog-preview-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    color: var(--text-primary);
  }
  .vp-dialog-preview ul {
    margin: 0;
    padding-inline-start: 18px;
    display: grid;
    gap: 5px;
    line-height: 1.5;
  }
  .vp-dialog-json {
    margin: 0;
    max-height: 220px;
    overflow: auto;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #27404d);
    background: light-dark(var(--bg-elevated), #08141c);
    color: var(--text-primary);
    font-size: 11.5px;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .vp-dialog-inline {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .vp-dialog-conflicts {
    padding: 9px 11px;
    border-radius: 7px;
    border: 1px solid light-dark(oklch(0.62 0.059 77), #6b5431);
    background: light-dark(var(--bg-overlay), #282218);
    color: light-dark(oklch(0.45 0.074 82.7), #f3d7a3);
    display: grid;
    gap: 6px;
  }
</style>
