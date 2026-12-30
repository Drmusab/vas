<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    AlertCircle,
    AlertTriangle,
    Archive,
    BookOpen,
    Check,
    CheckCircle2,
    Clock,
    Compass,
    Copy,
    Cpu,
    Download,
    FileUp,
    HeartPulse,
    Info,
    Newspaper,
    Palette,
    Pin,
    Play,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Square,
    Tag,
    Trash2,
    Undo2,
    X,
  } from 'lucide-svelte';
  import { locale, tKey } from '$lib/data/navigation';
  import {
    WSC_DIALOG_MOTION,
    ensureContrastLightness,
    hexToOklch,
    isRtlDocument,
    oklchToHex,
    resolveWscMotionTiming,
    resolveWscSurfaceEffect,
    sampleSpringDecay,
    watchMotionPreference,
    wcagAccentReport,
    wscLogicalWipeFrames,
    type WscSurfaceTheme,
  } from '$lib/shared/motion';
  import WorkspaceBadge from './WorkspaceBadge.svelte';
  import {
    TEMPLATE_SLA_DEFAULTS,
    buildTemplateCardModel,
    buildTemplateRequestArtifact,
    clockDemoDurationMs,
    detectNameDomain,
    draftWorkspaceNiche,
    findTemplate,
    formatSuccessPercent,
    normalizeAgentFamilyInput,
    orderTemplatesForGallery,
    parseCustomTemplateJson,
    resolveEffectiveCreationPlan,
    searchTemplates,
    suggestWorkspaceNames,
    suggestedToneForTemplate,
    templateCategories,
    templateDecayState,
    templateFieldAccent,
    workspaceNameFingerprint,
    workspaceNameFingerprintHue,
    workspaceTemplates,
    type GovernanceFieldOverrides,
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
    buildCloneDnaProjection,
    deriveUniqueCloneName,
    episodeProject,
    milestoneKinds,
    parseWorkspaceDna,
    previewWorkspaceDnaImport,
    runCreationDryRun,
    themeSwatch,
    toneThemes,
    validateSingleWorkspaceTag,
    validateWorkspaceName,
    visibleCharCount,
    workspaceGoalMetrics,
    workspaceTones,
    workspaceVoiceTones,
    type CatalogState,
    type ContractDraft,
    type CreationDryRunReceipt,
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
    type WorkspaceTemplateProvenance,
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
    templateProvenance?: WorkspaceTemplateProvenance;
    attachTemplateContract?: boolean;
    contract?: ContractDraft;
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
    oncreateworkspace: (
      payload: CreateWorkspaceDraftPayload,
    ) => boolean | void | Promise<boolean | void>;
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
    }) => boolean | void | Promise<boolean | void>;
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
  let nameStateIconEl: HTMLSpanElement | undefined = $state();
  let domainMarkEl: HTMLSpanElement | undefined = $state();
  let previewCardEl: HTMLDivElement | undefined = $state();
  let seedPreviewEl: HTMLElement | undefined = $state();
  let tplGridEl: HTMLDivElement | undefined = $state();
  let tplSearchEl: HTMLInputElement | undefined = $state();
  let wscDurMs = $state<number>(WSC_DIALOG_MOTION.baseDurationMs);
  let wscStepMs = $state<number>(WSC_DIALOG_MOTION.groupStepMs);
  let wscMotionReduced = $state(false);
  let wsNameTyping = $state(false);
  let wsTypingTimer: ReturnType<typeof setTimeout> | undefined;
  const activeCueAnims = new Map<string, Animation>();
  let activeShakeAnim: Animation | null = null;
  let shakeGen = 0;
  let prevDuplicateConflict = false;
  let prevValidState = false;
  let prevDomainKey: string | null = null;
  let prevPreviewContext: 'card' | 'sidebar' | 'notification' = 'card';
  let error = $state('');

  // WSC-02 Slice 2: Creation mode ('template' vs 'clone'), gallery prefs, details, clock, composition, dry-run & local export
  const WSC_PIN_KEY = 'vas.wsc.pinnedTemplates';
  const WSC_LAST_KEY = 'vas.wsc.lastTemplate';
  const WSC_REVIVED_KEY = 'vas.wsc.revivedTemplates';
  const WSC_MAX_PINS = 6;
  const canonicalTemplateIds = new Set(workspaceTemplates.map((t) => t.templateId));

  let wsCreateMode = $state<'template' | 'clone'>('template');
  let wsPinnedIds = $state<string[]>([]);
  let wsLastUsedId = $state<string>('');
  let wsRevivedIds = $state<string[]>([]);
  let wsShowArchivedTemplates = $state(false);
  let wsDetailsTemplateId = $state<string | null>(null);
  let wsClockDemoId = $state<string | null>(null);
  let wsClockDemoTimer: ReturnType<typeof setTimeout> | undefined;

  // Partial apply + Contract Mixer + editable unsigned governance fields (per-field provenance)
  let wsApplyProjects = $state(true);
  let wsApplyChannels = $state(true);
  let wsApplyAgents = $state(true);
  let wsMixerSourceId = $state<string>(''); // '' = same as selected template
  let wsGovApprovalHours = $state<number>(TEMPLATE_SLA_DEFAULTS.approvalMaxHours);
  let wsGovSuccessPct = $state<number>(formatSuccessPercent(TEMPLATE_SLA_DEFAULTS.taskSuccessMin));
  let wsGovCadenceDays = $state<number>(TEMPLATE_SLA_DEFAULTS.reviewCadenceDays);
  let wsGovFamiliesText = $state<string>(TEMPLATE_SLA_DEFAULTS.defaultAgentFamilies.join(', '));
  let wsGovApprovalDirty = $state(false);
  let wsGovSuccessDirty = $state(false);
  let wsGovCadenceDirty = $state(false);
  let wsGovFamiliesDirty = $state(false);

  // Real local non-mutating Dry-run receipt (invalidates automatically when live fingerprint changes)
  let wsDryRunReceipt = $state.raw<CreationDryRunReceipt | null>(null);

  // Copy existing workspace (Clone mode) state
  let cloneSourceId = $state('');
  let cloneName = $state('');
  let cloneIncludeProjects = $state(false);
  let cloneKind = $state<WorkspaceStatus>('active');
  let cloneTtl = $state<number | undefined>(DEFAULT_DISPOSABLE_TTL_DAYS);

  // Local template suggestion / refresh request export drawer
  let wsRequestOpen = $state(false);
  let wsRequestType = $state<'suggest-template' | 'request-refresh'>('suggest-template');
  let wsRequestSourceId = $state<string | null>(null);
  let wsRequestTitle = $state('');
  let wsRequestNotes = $state('');
  let wsRequestStatus = $state('');
  let wsRequestError = $state('');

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

  // Slice 3: Custom primary & secondary OKLCH palette + 3-context stress preview + bounded idle escalation
  let wsUseCustomAccent = $state(false);
  let wsCustomHue = $state<number>(toneThemes.teal.hue);
  let wsCustomChroma = $state<number>(toneThemes.teal.chroma);
  let wsUseSecondaryAccent = $state(false);
  let wsSecondaryHue = $state<number>(210);
  let wsSecondaryChroma = $state<number>(0.11);
  let wsPreviewTheme = $state<WscSurfaceTheme>('dark');
  let wsPreviewContext = $state<'card' | 'sidebar' | 'notification'>('card');
  let wsPreviewCycling = $state(false);
  let wsPreviewCycleTimer: ReturnType<typeof setTimeout> | undefined;
  let wsPreviewCycleSteps = 0;

  let wsNameFocused = $state(false);
  let wsNameComposing = $state(false);
  let wsIdleLevel = $state(0); // 0..4, active ONLY when focused + empty + non-reduced + no IME
  let wsIdleTimer: ReturnType<typeof setTimeout> | undefined;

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
  let todayIsoDay = $derived(new Date().toISOString().slice(0, 10));

  function isTemplateArchivedInGallery(t: WorkspaceTemplate): boolean {
    return templateDecayState(t, todayIsoDay) === 'sunset' && !wsRevivedIds.includes(t.templateId);
  }

  let archivedTemplates = $derived(allTemplates.filter((t) => isTemplateArchivedInGallery(t)));
  let galleryPool = $derived(
    wsShowArchivedTemplates
      ? archivedTemplates
      : allTemplates.filter((t) => !isTemplateArchivedInGallery(t) || t.templateId === wsTemplate),
  );
  let visibleTemplates = $derived(
    orderTemplatesForGallery(
      searchTemplates(
        galleryPool,
        wsTemplateQuery,
        wsTemplateCategory,
        wsShowArchivedTemplates ? null : wsTemplate,
      ),
      wsPinnedIds,
      wsLastUsedId,
    ),
  );
  let governanceEligibleTemplates = $derived(
    allTemplates.filter((t) => Boolean(t.governancePreset)),
  );
  let activeGovernanceSource = $derived.by(() => {
    if (!selectedTemplate) return null;
    if (wsMixerSourceId && wsMixerSourceId !== selectedTemplate.templateId) {
      return allTemplates.find((t) => t.templateId === wsMixerSourceId) ?? null;
    }
    return selectedTemplate.governancePreset ? selectedTemplate : null;
  });

  let parsedGovOverrides = $derived.by<GovernanceFieldOverrides>(() => {
    const out: {
      approvalMaxHours?: number;
      taskSuccessPercent?: number;
      reviewCadenceDays?: number;
      allowedAgentFamilies?: readonly string[];
    } = {};
    if (wsGovApprovalDirty) out.approvalMaxHours = Number(wsGovApprovalHours);
    if (wsGovSuccessDirty) out.taskSuccessPercent = Number(wsGovSuccessPct);
    if (wsGovCadenceDirty) out.reviewCadenceDays = Number(wsGovCadenceDays);
    if (wsGovFamiliesDirty) {
      const parsed = normalizeAgentFamilyInput(wsGovFamiliesText);
      out.allowedAgentFamilies = parsed.ok
        ? parsed.families
        : wsGovFamiliesText
            .split(/[,،]/)
            .map((s) => s.trim())
            .filter(Boolean);
    }
    return out;
  });

  let catalogRevSig = $derived(
    `${catalog.nextId}:${catalog.workspaces.length}:${catalog.workspaces.map((w) => w.revision).join(',')}`,
  );
  let effectivePlan = $derived(
    resolveEffectiveCreationPlan({
      baseTemplate: selectedTemplate,
      parts: {
        projects: wsApplyProjects,
        channels: wsApplyChannels,
        agents: wsApplyAgents,
        attachGovernance: wsAttachContract,
      },
      governanceSource: activeGovernanceSource,
      governanceSourceId: wsMixerSourceId || null,
      governanceOverrides: parsedGovOverrides,
      workspaceKind: wsKind,
      ttlDays: wsKind === 'disposable' ? wsTtl : undefined,
      referenceDay: todayIsoDay,
      catalogRevision: catalogRevSig,
    }),
  );
  let resolvedSeedPlan = $derived(effectivePlan.seedPlan);
  let detailsCardModel = $derived(
    wsDetailsTemplateId
      ? (() => {
          const tpl = allTemplates.find((t) => t.templateId === wsDetailsTemplateId);
          return tpl ? buildTemplateCardModel(tpl, todayIsoDay) : null;
        })()
      : null,
  );
  let nameValidation = $derived(validateWorkspaceName(catalog, wsName));
  let nameTouched = $state(false);
  let nameVisibleLen = $derived(visibleCharCount(wsName.trim()));
  let nicheVisibleLen = $derived(visibleCharCount(wsNiche.trim()));
  let nameFingerprint = $derived(workspaceNameFingerprint(wsName));
  let nameFingerprintHue = $derived(workspaceNameFingerprintHue(wsName));
  let nameFingerprintSwatch = $derived(
    nameFingerprintHue !== null
      ? ensureContrastLightness(
          0.12,
          nameFingerprintHue,
          wsPreviewTheme === 'dark' ? '#10212b' : '#f5f7f9',
          4.5,
        ).hex
      : null,
  );
  let domainHint = $derived(detectNameDomain(wsName));
  let existingWorkspaceNames = $derived(catalog.workspaces.map((ws) => ws.name));
  let nameSuggestions = $derived(
    wsShowSuggestions
      ? suggestWorkspaceNames(wsName, existingWorkspaceNames, wsTemplate, wsCustomTemplates, 6)
      : [],
  );
  let liveDryRunFingerprint = $derived(
    `${effectivePlan.fingerprintKey}:${nameValidation.trimmed.toLowerCase()}:${wsNiche.trim() || effectivePlan.effectiveTemplate?.defaultNiche || ''}:${wsTags.join('|')}`,
  );
  let dryRunIsStale = $derived(
    Boolean(wsDryRunReceipt && wsDryRunReceipt.fingerprintKey !== liveDryRunFingerprint),
  );
  let cloneProjection = $derived.by(() => {
    if (wsCreateMode !== 'clone' || !cloneSourceId) return null;
    try {
      const dna = buildCloneDnaProjection(catalog, cloneSourceId, cloneIncludeProjects);
      const preview = previewWorkspaceDnaImport(catalog, dna, {
        name: cloneName,
        status: cloneKind,
        ttlDays: cloneKind === 'disposable' ? cloneTtl : undefined,
      });
      return { ok: true as const, dna, preview };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to prepare clone preview.',
      };
    }
  });
  let canSubmitNewWorkspace = $derived(
    wsCreateMode === 'clone'
      ? !submitting && Boolean(cloneProjection?.ok && cloneProjection.preview.valid)
      : !submitting &&
          nameValidation.valid &&
          effectivePlan.valid &&
          (wsNiche.trim().length > 0 || Boolean(selectedTemplate?.defaultNiche)) &&
          nicheVisibleLen <= MAX_WORKSPACE_NICHE &&
          (wsKind !== 'disposable' ||
            (typeof wsTtl === 'number' &&
              Number.isInteger(wsTtl) &&
              wsTtl >= 1 &&
              wsTtl <= WORKSPACE_TTL_MAX_DAYS)),
  );

  // Identity priority: explicit custom accent > explicit tone > template field accent > general default
  let resolvedPrimaryAccent = $derived.by<WorkspaceAccent>(() => {
    if (wsUseCustomAccent) return { hue: wsCustomHue, chroma: wsCustomChroma };
    if (wsToneDirty) return { hue: toneThemes[wsTone].hue, chroma: toneThemes[wsTone].chroma };
    const tplAccent = templateFieldAccent(selectedTemplate);
    if (tplAccent) return { hue: tplAccent.hue, chroma: tplAccent.chroma };
    return { hue: toneThemes[wsTone].hue, chroma: toneThemes[wsTone].chroma };
  });
  let nameFieldFocusChroma = $derived(
    Math.min(
      0.2,
      resolvedPrimaryAccent.chroma * (wsIdleLevel >= 2 ? 1.5 : wsIdleLevel === 1 ? 1.25 : 1),
    ),
  );
  let nameFieldOutlinePx = $derived(wsIdleLevel >= 4 ? 4 : wsIdleLevel === 3 ? 3 : 2);
  let nameFieldAccentStyle = $derived(
    `--wsc-field-h:${resolvedPrimaryAccent.hue};--wsc-field-c:${nameFieldFocusChroma.toFixed(3)};--wsc-idle-outline:${nameFieldOutlinePx}px;`,
  );

  function stopIdleEscalation() {
    clearTimeout(wsIdleTimer);
    wsIdleTimer = undefined;
    wsIdleLevel = 0;
  }

  function scheduleNextIdleStep() {
    clearTimeout(wsIdleTimer);
    wsIdleTimer = undefined;
    if (
      dialog.kind !== 'new-workspace' ||
      wsCreateMode !== 'template' ||
      !wsNameFocused ||
      wsNameComposing ||
      wsName.trim().length > 0 ||
      wscMotionReduced ||
      wsIdleLevel >= WSC_DIALOG_MOTION.idleEscalationMaxLevel
    ) {
      return;
    }
    const timing = resolveWscMotionTiming(el);
    if (!timing.allowErrorCue) return;
    wsIdleTimer = setTimeout(() => {
      if (!wsNameFocused || wsNameComposing || wsName.trim().length > 0 || wscMotionReduced) {
        stopIdleEscalation();
        return;
      }
      wsIdleLevel = Math.min(WSC_DIALOG_MOTION.idleEscalationMaxLevel, wsIdleLevel + 1);
      if (wsIdleLevel < WSC_DIALOG_MOTION.idleEscalationMaxLevel) scheduleNextIdleStep();
    }, WSC_DIALOG_MOTION.idleEscalationStepMs);
  }

  function stopPreviewCycle() {
    clearTimeout(wsPreviewCycleTimer);
    wsPreviewCycleTimer = undefined;
    wsPreviewCycling = false;
    wsPreviewCycleSteps = 0;
  }

  function togglePreviewCycle() {
    if (wsPreviewCycling) {
      stopPreviewCycle();
      return;
    }
    const order: readonly ('card' | 'sidebar' | 'notification')[] = [
      'card',
      'sidebar',
      'notification',
    ];
    wsPreviewCycling = true;
    wsPreviewCycleSteps = 0;
    const step = () => {
      if (!wsPreviewCycling || wsPreviewCycleSteps >= WSC_DIALOG_MOTION.stressCycleMaxSteps) {
        stopPreviewCycle();
        return;
      }
      wsPreviewCycleSteps += 1;
      const idx = order.indexOf(wsPreviewContext);
      wsPreviewContext = order[(idx + 1) % order.length];
      wsPreviewCycleTimer = setTimeout(step, WSC_DIALOG_MOTION.stressCycleStepMs);
    };
    wsPreviewCycleTimer = setTimeout(step, WSC_DIALOG_MOTION.stressCycleStepMs);
  }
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

  function syncGovFieldsFromSource(source: WorkspaceTemplate | null, forceReset = false) {
    const gov = source?.governancePreset;
    const defApproval = gov?.approvalMaxHours ?? TEMPLATE_SLA_DEFAULTS.approvalMaxHours;
    const defSuccess = formatSuccessPercent(
      gov?.taskSuccessMin ?? TEMPLATE_SLA_DEFAULTS.taskSuccessMin,
    );
    const defCadence = gov?.reviewCadenceDays ?? TEMPLATE_SLA_DEFAULTS.reviewCadenceDays;
    const defFamilies = (
      gov?.allowedAgentFamilies ?? TEMPLATE_SLA_DEFAULTS.defaultAgentFamilies
    ).join(', ');
    if (forceReset || !wsGovApprovalDirty) {
      wsGovApprovalHours = defApproval;
      if (forceReset) wsGovApprovalDirty = false;
    }
    if (forceReset || !wsGovSuccessDirty) {
      wsGovSuccessPct = defSuccess;
      if (forceReset) wsGovSuccessDirty = false;
    }
    if (forceReset || !wsGovCadenceDirty) {
      wsGovCadenceDays = defCadence;
      if (forceReset) wsGovCadenceDirty = false;
    }
    if (forceReset || !wsGovFamiliesDirty) {
      wsGovFamiliesText = defFamilies;
      if (forceReset) wsGovFamiliesDirty = false;
    }
  }

  function loadTemplateGalleryPrefs() {
    if (typeof window === 'undefined') return;
    try {
      const rawPins: unknown = JSON.parse(window.localStorage.getItem(WSC_PIN_KEY) ?? '[]');
      if (Array.isArray(rawPins)) {
        const clean: string[] = [];
        for (const id of rawPins) {
          if (
            typeof id === 'string' &&
            canonicalTemplateIds.has(id) &&
            !clean.includes(id) &&
            clean.length < WSC_MAX_PINS
          ) {
            clean.push(id);
          }
        }
        wsPinnedIds = clean;
      }
      const rawLast = window.localStorage.getItem(WSC_LAST_KEY) ?? '';
      wsLastUsedId = canonicalTemplateIds.has(rawLast) ? rawLast : '';
      const rawRevived: unknown = JSON.parse(window.localStorage.getItem(WSC_REVIVED_KEY) ?? '[]');
      if (Array.isArray(rawRevived)) {
        wsRevivedIds = rawRevived.filter(
          (id): id is string => typeof id === 'string' && canonicalTemplateIds.has(id),
        );
      }
    } catch {
      /* Storage unavailable or malformed; fall back cleanly to defaults. */
    }
  }

  function saveGalleryPrefs() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(WSC_PIN_KEY, JSON.stringify(wsPinnedIds.slice(0, WSC_MAX_PINS)));
      window.localStorage.setItem(WSC_REVIVED_KEY, JSON.stringify(wsRevivedIds));
    } catch {
      /* Storage optional. */
    }
  }

  function togglePinTemplate(templateId: string) {
    if (!canonicalTemplateIds.has(templateId)) return;
    if (wsPinnedIds.includes(templateId)) {
      wsPinnedIds = wsPinnedIds.filter((id) => id !== templateId);
    } else if (wsPinnedIds.length < WSC_MAX_PINS) {
      wsPinnedIds = [...wsPinnedIds, templateId];
    }
    saveGalleryPrefs();
  }

  function toggleReviveTemplate(templateId: string) {
    if (wsRevivedIds.includes(templateId)) {
      wsRevivedIds = wsRevivedIds.filter((id) => id !== templateId);
    } else {
      wsRevivedIds = [...wsRevivedIds, templateId];
    }
    saveGalleryPrefs();
  }

  function recordConfirmedLastTemplate(baseId: string | null) {
    if (typeof window === 'undefined') return;
    if (!baseId || !canonicalTemplateIds.has(baseId)) return;
    wsLastUsedId = baseId;
    try {
      window.localStorage.setItem(WSC_LAST_KEY, baseId);
    } catch {
      /* Storage optional. */
    }
  }

  function stopClockDemo() {
    clearTimeout(wsClockDemoTimer);
    wsClockDemoTimer = undefined;
    wsClockDemoId = null;
  }

  function toggleClockDemo(templateId: string, cadenceDays: number | null) {
    if (wsClockDemoId === templateId) {
      stopClockDemo();
      return;
    }
    stopClockDemo();
    const { ms } = clockDemoDurationMs(cadenceDays);
    wsClockDemoId = templateId;
    wsClockDemoTimer = setTimeout(() => {
      wsClockDemoId = null;
      wsClockDemoTimer = undefined;
    }, ms);
  }

  function runLocalDryRunCheck() {
    const receipt = runCreationDryRun(catalog, {
      name: wsName,
      niche: wsNiche,
      tone: wsTone,
      tags: wsTags,
      accent: wsUseCustomAccent ? { hue: wsCustomHue, chroma: wsCustomChroma } : undefined,
      secondaryAccent: wsUseSecondaryAccent
        ? { hue: wsSecondaryHue, chroma: wsSecondaryChroma }
        : undefined,
      baseTemplate: selectedTemplate,
      parts: {
        projects: wsApplyProjects,
        channels: wsApplyChannels,
        agents: wsApplyAgents,
        attachGovernance: wsAttachContract,
      },
      governanceSource: activeGovernanceSource,
      governanceSourceId: wsMixerSourceId || null,
      governanceOverrides: parsedGovOverrides,
      workspaceKind: wsKind,
      ttlDays: wsKind === 'disposable' ? wsTtl : undefined,
      referenceDay: todayIsoDay,
      nowIso: new Date().toISOString(),
    });
    wsDryRunReceipt = receipt;
    if (!receipt.valid) {
      triggerRejectCue(seedPreviewEl);
    }
  }

  function switchCreateMode(nextMode: 'template' | 'clone') {
    wsCreateMode = nextMode;
    error = '';
    if (nextMode === 'clone' && !cloneSourceId) {
      const first = activeWorkspaces[0];
      if (first) {
        cloneSourceId = first.workspaceId;
        if (!cloneName.trim()) {
          cloneName = deriveUniqueCloneName(catalog, first.name);
        }
      }
    }
  }

  function selectCloneSource(workspaceId: string) {
    cloneSourceId = workspaceId;
    const src = activeWorkspaces.find((w) => w.workspaceId === workspaceId);
    if (src) {
      cloneName = deriveUniqueCloneName(catalog, src.name);
    }
    error = '';
  }

  function openLocalRequestDrawer(
    type: 'suggest-template' | 'request-refresh',
    sourceTemplate?: WorkspaceTemplate | null,
  ) {
    wsRequestOpen = true;
    wsRequestType = type;
    wsRequestSourceId = sourceTemplate?.templateId ?? null;
    wsRequestTitle =
      type === 'request-refresh' && sourceTemplate
        ? $locale === 'ar'
          ? `تحديث قالب: ${sourceTemplate.nameAr}`
          : `Refresh template: ${sourceTemplate.nameEn}`
        : '';
    wsRequestNotes = '';
    wsRequestStatus = '';
    wsRequestError = '';
  }

  function buildLocalRequestJson(): string | null {
    wsRequestError = '';
    wsRequestStatus = '';
    const src = wsRequestSourceId
      ? (allTemplates.find((t) => t.templateId === wsRequestSourceId) ?? null)
      : null;
    const card = src ? buildTemplateCardModel(src, todayIsoDay) : null;
    const built = buildTemplateRequestArtifact({
      requestType: wsRequestType,
      title: wsRequestTitle,
      notes: wsRequestNotes,
      locale: $locale,
      exportedAt: new Date().toISOString(),
      sourceTemplate: src,
      temporal: card?.temporal ?? null,
    });
    if (!built.ok) {
      wsRequestError = $locale === 'ar' ? built.errorAr : built.errorEn;
      return null;
    }
    return JSON.stringify(built.artifact, null, 2);
  }

  function downloadLocalRequest() {
    const json = buildLocalRequestJson();
    if (!json) return;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${wsRequestType}-${todayIsoDay}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    wsRequestStatus =
      $locale === 'ar'
        ? 'تم تنزيل ملف الطلب محليًا (للمشاركة اليدوية فقط — لا يوجد إرسال تلقائي).'
        : 'Downloaded request JSON locally (share manually — no network request sent).';
  }

  async function copyLocalRequest() {
    const json = buildLocalRequestJson();
    if (!json) return;
    try {
      await navigator.clipboard.writeText(json);
      wsRequestStatus =
        $locale === 'ar' ? 'تم نسخ JSON الطلب محليًا.' : 'Copied request JSON locally.';
    } catch {
      wsRequestError =
        $locale === 'ar'
          ? 'تعذّر الوصول إلى الحافظة — استخدم زر تنزيل JSON بدلاً من ذلك.'
          : 'Clipboard unavailable — use Download JSON instead.';
    }
  }

  function pickTemplate(id: string | null) {
    const next = id ? findTemplate(id, wsCustomTemplates) : undefined;
    const materiallyChanged = id !== wsTemplate;
    wsTemplate = id;
    if (materiallyChanged) {
      // Governance opt-in MUST reset whenever switching to a materially different preset
      wsAttachContract = false;
      wsMixerSourceId = '';
      syncGovFieldsFromSource(next ?? null, false);
      if (id && tplGridEl) {
        const cardBtn = tplGridEl.querySelector<HTMLElement>(
          `[data-tpl-id="${CSS?.escape ? CSS.escape(id) : id}"] .vp-wsc-tpl-card`,
        );
        triggerCardSelectCue(cardBtn);
      }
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

  function selectGovernanceMixerSource(sourceId: string) {
    wsMixerSourceId = sourceId;
    // Switching governance source invalidates prior consent
    wsAttachContract = false;
    const src = sourceId
      ? (allTemplates.find((t) => t.templateId === sourceId) ?? null)
      : selectedTemplate;
    syncGovFieldsFromSource(src, false);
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

  function cancelCueSlot(slot: string) {
    const prev = activeCueAnims.get(slot);
    if (prev) {
      try {
        prev.cancel();
      } catch {
        /* settled */
      }
      activeCueAnims.delete(slot);
    }
  }

  function playOneShotCue(
    slot: string,
    target: Element | null | undefined,
    frames: Record<string, string | number>[],
    durationMs: number,
    easing: string,
  ) {
    if (!target || typeof target.animate !== 'function' || durationMs <= 0) return;
    cancelCueSlot(slot);
    const anim = target.animate(frames, { duration: durationMs, easing });
    activeCueAnims.set(slot, anim);
    void anim.finished
      .catch(() => {})
      .finally(() => {
        if (activeCueAnims.get(slot) === anim) {
          activeCueAnims.delete(slot);
        }
      });
  }

  function wscPolicyBase() {
    const timing = resolveWscMotionTiming(el);
    return {
      reducedMotion: timing.reduced || !timing.allowErrorCue,
      hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
      processing: submitting,
    };
  }

  function stopTypingCue() {
    clearTimeout(wsTypingTimer);
    wsTypingTimer = undefined;
    wsNameTyping = false;
  }

  function pulseTypingCue() {
    const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), typing: true });
    if (decided.effect !== 'typing') {
      stopTypingCue();
      return;
    }
    wsNameTyping = true;
    clearTimeout(wsTypingTimer);
    wsTypingTimer = setTimeout(() => {
      wsNameTyping = false;
      wsTypingTimer = undefined;
    }, decided.durationMs);
  }

  function triggerCardSelectCue(target: Element | null | undefined) {
    const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), selecting: true });
    if (decided.effect !== 'selecting') return;
    playOneShotCue(
      'card-select',
      target,
      [
        { transform: 'scale(0.985)' },
        { transform: 'scale(1.015)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      decided.durationMs,
      WSC_DIALOG_MOTION.winIn,
    );
  }

  function triggerRejectCue(target: Element | null | undefined) {
    const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), rejected: true });
    if (decided.effect !== 'reject') return;
    const offsets = sampleSpringDecay(
      { mass: 1, stiffness: 80, damping: 11, amplitude: 4 },
      decided.durationMs,
      16,
    );
    playOneShotCue(
      'reject',
      target,
      offsets.map((x) => ({ transform: `translateX(${x}px)` })),
      decided.durationMs,
      'linear',
    );
  }

  function cancelAllWscCues() {
    cancelErrorCue();
    stopTypingCue();
    stopClockDemo();
    stopIdleEscalation();
    stopPreviewCycle();
    for (const slot of [...activeCueAnims.keys()]) {
      cancelCueSlot(slot);
    }
  }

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

    // One-shot check bounce strictly on FIRST transition to valid (never replays on valid -> valid)
    const isValid = nameValidation.status === 'valid';
    if (isValid && !prevValidState) {
      const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), validFirstTransition: true });
      if (decided.effect === 'valid-bounce') {
        playOneShotCue(
          'valid-bounce',
          nameStateIconEl,
          [
            { transform: 'scale(0.76)', opacity: 0.7 },
            { transform: 'scale(1.14)', opacity: 1, offset: 0.55 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          decided.durationMs,
          WSC_DIALOG_MOTION.wind,
        );
      }
    } else if (!isValid && prevValidState) {
      cancelCueSlot('valid-bounce');
    }
    prevValidState = isValid;
  });

  $effect(() => {
    if (dialog.kind !== 'new-workspace') return;
    const nextDomain = domainHint?.domain ?? null;
    if (nextDomain && nextDomain !== prevDomainKey) {
      const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), domainChanged: true });
      if (decided.effect === 'domain-pop') {
        playOneShotCue(
          'domain-pop',
          domainMarkEl,
          [
            { transform: 'scale(0.75)', opacity: 0.7 },
            { transform: 'scale(1.14)', opacity: 1, offset: 0.55 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          decided.durationMs,
          WSC_DIALOG_MOTION.winIn,
        );
      }
    }
    prevDomainKey = nextDomain;
  });

  $effect(() => {
    if (dialog.kind !== 'new-workspace') return;
    const nextCtx = wsPreviewContext;
    if (nextCtx !== prevPreviewContext) {
      const decided = resolveWscSurfaceEffect({ ...wscPolicyBase(), previewWipe: true });
      if (decided.effect === 'preview-wipe') {
        playOneShotCue(
          'preview-wipe',
          previewCardEl,
          wscLogicalWipeFrames(isRtlDocument(el), 12),
          decided.durationMs,
          WSC_DIALOG_MOTION.winIn,
        );
      }
      prevPreviewContext = nextCtx;
    }
  });

  onMount(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let stopMotionWatch = () => {};
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        cancelAllWscCues();
      }
    };
    const onDialogKeydown = (event: KeyboardEvent) => {
      if (
        dialog.kind !== 'new-workspace' ||
        wsCreateMode !== 'template' ||
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      ) {
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      tplSearchEl?.focus();
    };
    if (dialog.kind === 'new-workspace' && typeof document !== 'undefined') {
      loadTemplateGalleryPrefs();
      const t = document.documentElement.dataset.theme;
      wsPreviewTheme = t === 'light' || t === 'warm' ? t : 'dark';
      const syncMotion = () => {
        const resolved = resolveWscMotionTiming(el);
        wscMotionReduced = resolved.reduced;
        wscDurMs = resolved.durationMs;
        wscStepMs = resolved.groupStepMs;
        if (!resolved.allowErrorCue || resolved.reduced) {
          cancelAllWscCues();
        }
      };
      syncMotion();
      stopMotionWatch = watchMotionPreference(syncMotion, el);
      document.addEventListener('visibilitychange', onVisibility);
      el.addEventListener('keydown', onDialogKeydown);
    }
    el.showModal();
    if (dialog.kind === 'new-workspace') {
      nameInputEl?.focus({ preventScroll: true });
    }
    return () => {
      cancelAllWscCues();
      stopMotionWatch();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
        el?.removeEventListener('keydown', onDialogKeydown);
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
        if (wsCreateMode === 'clone') {
          if (!cloneSourceId) {
            throw new Error(
              $locale === 'ar'
                ? 'اختر مساحة عمل مصدر للنسخ أولاً.'
                : 'Select a source workspace to copy first.',
            );
          }
          const dna = buildCloneDnaProjection(catalog, cloneSourceId, cloneIncludeProjects);
          const check = previewWorkspaceDnaImport(catalog, dna, {
            name: cloneName,
            status: cloneKind,
            ttlDays: cloneKind === 'disposable' ? cloneTtl : undefined,
          });
          if (!check.valid) {
            throw new Error(check.errors[0] ?? 'Clone validation failed.');
          }
          submitting = true;
          await onimportdna?.({
            dna,
            name: cloneName,
            kind: cloneKind,
            ttlDays: cloneKind === 'disposable' ? cloneTtl : undefined,
          });
          return;
        }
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
        // Re-validate effective plan against latest catalog immediately before commit
        const commitPlan = resolveEffectiveCreationPlan({
          baseTemplate: selectedTemplate,
          parts: {
            projects: wsApplyProjects,
            channels: wsApplyChannels,
            agents: wsApplyAgents,
            attachGovernance: wsAttachContract,
          },
          governanceSource: activeGovernanceSource,
          governanceSourceId: wsMixerSourceId || null,
          governanceOverrides: parsedGovOverrides,
          workspaceKind: wsKind,
          ttlDays: wsKind === 'disposable' ? wsTtl : undefined,
          referenceDay: todayIsoDay,
          catalogRevision: catalogRevSig,
        });
        if (!commitPlan.valid) {
          triggerRejectCue(seedPreviewEl);
          const firstErr = commitPlan.issues.find((i) => i.severity === 'error');
          throw new Error(
            firstErr
              ? $locale === 'ar'
                ? firstErr.messageAr
                : firstErr.messageEn
              : 'Selected template configuration is incompatible.',
          );
        }
        const effTpl = commitPlan.effectiveTemplate;
        const useCustomTpl = Boolean(effTpl && (effTpl.isCustom || commitPlan.isDerived));
        submitting = true;
        const createdOk = await oncreateworkspace({
          name: wsName,
          niche: wsNiche,
          tone: wsTone,
          templateId: effTpl ? effTpl.templateId : null,
          ...(useCustomTpl && effTpl ? { customTemplate: effTpl } : {}),
          ...(commitPlan.provenance ? { templateProvenance: commitPlan.provenance } : {}),
          ...(commitPlan.contractDraft
            ? { contract: commitPlan.contractDraft, attachTemplateContract: true }
            : {}),
          ...(wsTags.length ? { tags: [...wsTags] } : {}),
          ...(wsUseCustomAccent ? { accent: { hue: wsCustomHue, chroma: wsCustomChroma } } : {}),
          ...(wsUseSecondaryAccent
            ? { secondaryAccent: { hue: wsSecondaryHue, chroma: wsSecondaryChroma } }
            : {}),
          status: wsKind,
          ttlDays: wsKind === 'disposable' ? wsTtl : undefined,
        });
        if (createdOk === true && selectedTemplate && !selectedTemplate.isCustom) {
          recordConfirmedLastTemplate(selectedTemplate.templateId);
        }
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

      <!-- Creation Mode Switch: Blank/Template vs Copy Existing Workspace -->
      {#if activeWorkspaces.length > 0 && onimportdna}
        <div class="vp-wsc-mode-bar" role="group" aria-label="Workspace creation mode">
          <button
            type="button"
            class="vp-wsc-cat-pill"
            aria-pressed={wsCreateMode === 'template'}
            onclick={() => switchCreateMode('template')}
          >
            {tKey('wsc.mode.template', $locale)}
          </button>
          <button
            type="button"
            class="vp-wsc-cat-pill"
            aria-pressed={wsCreateMode === 'clone'}
            onclick={() => switchCreateMode('clone')}
          >
            <Copy size={12} aria-hidden="true" />
            <span>{tKey('wsc.mode.clone', $locale)}</span>
          </button>
        </div>
      {/if}

      {#if wsCreateMode === 'clone'}
        <section class="vp-wsc-section" data-wsc-clone-mode="ready">
          <label>
            {tKey('wsc.clone.source', $locale)}
            <select
              aria-label="Source workspace to copy"
              value={cloneSourceId}
              onchange={(e) => selectCloneSource((e.currentTarget as HTMLSelectElement).value)}
            >
              {#each activeWorkspaces as ws (ws.workspaceId)}
                <option value={ws.workspaceId}>{ws.name} ({ws.niche})</option>
              {/each}
            </select>
          </label>
          <label>
            {tKey('wsc.name.label', $locale)}
            <input
              aria-label="Copied workspace name"
              dir="auto"
              maxlength={MAX_WORKSPACE_NAME * 2}
              bind:value={cloneName}
            />
          </label>
          <label class="vp-dialog-check">
            <input type="checkbox" bind:checked={cloneIncludeProjects} />
            <span>{tKey('wsc.clone.includeProjects', $locale)}</span>
          </label>
          <div class="vp-wsc-two-col">
            <label>
              {tKey('wsc.kind.label', $locale)}
              <select aria-label="Copied workspace lifecycle" bind:value={cloneKind}>
                <option value="active">{tKey('wsc.kind.active', $locale)}</option>
                <option value="draft">{tKey('wsc.kind.draft', $locale)}</option>
                <option value="paused">{tKey('wsc.kind.paused', $locale)}</option>
                <option value="disposable">{tKey('wsc.kind.disposable', $locale)}</option>
              </select>
            </label>
            {#if cloneKind === 'disposable'}
              <label>
                {tKey('wsc.ttl.label', $locale)}
                <input
                  type="number"
                  min="1"
                  max={WORKSPACE_TTL_MAX_DAYS}
                  required
                  bind:value={cloneTtl}
                />
              </label>
            {/if}
          </div>
          {#if cloneProjection}
            {#if cloneProjection.ok}
              <div class="vp-dialog-preview" data-clone-preview="ready">
                <div class="vp-dialog-preview-head">
                  <strong dir="auto">{cloneProjection.preview.destinationName}</strong>
                  <span class="tabular">
                    {cloneProjection.preview.projectCount}
                    {$locale === 'ar' ? 'مشاريع (مسودة)' : 'Draft project(s)'} ·
                    {cloneProjection.preview.milestoneCount}
                    {$locale === 'ar' ? 'مواعيد' : 'milestone(s)'}
                  </span>
                </div>
                {#if !cloneProjection.preview.valid}
                  <p class="vp-wsc-inline-err" role="alert">
                    {cloneProjection.preview.errors.join(' ')}
                  </p>
                {/if}
                <small class="vp-dialog-hint">{tKey('wsc.clone.omitNote', $locale)}</small>
              </div>
            {:else}
              <p class="vp-dialog-alert" role="alert">{cloneProjection.error}</p>
            {/if}
          {/if}
        </section>
      {:else}
        <!-- 1. Name-first primary identity branch -->
        <section class="vp-wsc-section vp-wsc-name-branch" data-name-state={nameStateAttr}>
          <div class="vp-wsc-label-row">
            <label for="wsc-ws-name" class="vp-wsc-label-inline">
              {tKey('wsc.name.label', $locale)}
            </label>
            <span class="vp-wsc-counter tabular">
              {nameVisibleLen}/{MAX_WORKSPACE_NAME}
              {#if nameFingerprint}
                <span
                  class="vp-wsc-fp"
                  title={`${tKey('wsc.name.fingerprint', $locale)} — visual preview label only (not canonical workspace ID)`}
                >
                  {#if nameFingerprintSwatch}
                    <i
                      class="vp-wsc-fp-dot"
                      style:background={nameFingerprintSwatch}
                      aria-hidden="true"
                    ></i>
                  {/if}
                  <span>{nameFingerprint}</span>
                </span>
              {/if}
            </span>
          </div>

          <div
            class="vp-wsc-input-wrap"
            bind:this={nameWrapEl}
            data-state={nameStateAttr}
            data-idle-level={wsIdleLevel}
            data-typing={wsNameTyping ? 'true' : 'false'}
            style={nameFieldAccentStyle}
          >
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
              onfocus={() => {
                wsNameFocused = true;
                scheduleNextIdleStep();
              }}
              oncompositionstart={() => {
                wsNameComposing = true;
                stopIdleEscalation();
              }}
              oncompositionend={() => {
                wsNameComposing = false;
              }}
              oninput={() => {
                nameTouched = true;
                stopIdleEscalation();
                pulseTypingCue();
                if (error) error = '';
              }}
              onblur={() => {
                wsNameFocused = false;
                nameTouched = true;
                stopIdleEscalation();
                stopTypingCue();
              }}
            />
            <span class="vp-wsc-state-icon" bind:this={nameStateIconEl} aria-hidden="true">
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
                <span class="vp-wsc-domain-mark" bind:this={domainMarkEl} aria-hidden="true">
                  {#if domainHint.domain === 'health'}
                    <HeartPulse size={13} />
                  {:else if domainHint.domain === 'tech'}
                    <Cpu size={13} />
                  {:else if domainHint.domain === 'education'}
                    <BookOpen size={13} />
                  {:else if domainHint.domain === 'history'}
                    <Compass size={13} />
                  {:else if domainHint.domain === 'news'}
                    <Newspaper size={13} />
                  {:else}
                    <Sparkles size={13} />
                  {/if}
                </span>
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

        <!-- 2. Template discovery, categories, search, pins, archive & strict custom JSON import -->
        <fieldset class="vp-template-picker vp-wsc-group" data-wsc-group="1">
          <div class="vp-wsc-label-row">
            <legend>{tKey('wsc.template.legend', $locale)}</legend>
            <div class="vp-dialog-inline">
              <button
                type="button"
                class="vp-wsc-mini-btn"
                onclick={() => openLocalRequestDrawer('suggest-template', null)}
              >
                <span>{tKey('wsc.gallery.suggest', $locale)}</span>
              </button>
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
          </div>

          <div class="vp-wsc-template-controls">
            <div class="vp-wsc-search-row">
              <input
                bind:this={tplSearchEl}
                type="search"
                class="vp-wsc-search"
                aria-label={tKey('wsc.template.searchAria', $locale)}
                placeholder={tKey('wsc.template.searchPlaceholder', $locale)}
                dir="auto"
                bind:value={wsTemplateQuery}
              />
              <span class="vp-wsc-counter tabular" role="status" aria-live="polite">
                {tKey('wsc.gallery.results', $locale, { count: visibleTemplates.length })}
              </span>
            </div>
            <div class="vp-wsc-cat-row" role="group" aria-label="Template categories">
              {#each templateCategories as cat (cat.id)}
                <button
                  type="button"
                  class="vp-wsc-cat-pill"
                  aria-pressed={!wsShowArchivedTemplates && wsTemplateCategory === cat.id}
                  onclick={() => {
                    wsShowArchivedTemplates = false;
                    wsTemplateCategory = cat.id;
                  }}
                >
                  {$locale === 'ar' ? cat.labelAr : cat.labelEn}
                </button>
              {/each}
              {#if archivedTemplates.length > 0}
                <button
                  type="button"
                  class="vp-wsc-cat-pill"
                  aria-pressed={wsShowArchivedTemplates}
                  onclick={() => (wsShowArchivedTemplates = !wsShowArchivedTemplates)}
                >
                  <Archive size={12} aria-hidden="true" />
                  <span>
                    {tKey('wsc.gallery.archiveToggle', $locale, {
                      count: archivedTemplates.length,
                    })}
                  </span>
                </button>
              {/if}
              <small class="vp-dialog-hint" style="margin-inline-start: auto;">
                {tKey('wsc.gallery.shortcutHint', $locale)}
              </small>
            </div>
          </div>

          {#if wsCustomImportError}
            <p class="vp-dialog-alert" role="alert">{wsCustomImportError}</p>
          {/if}
          {#if wsCustomImportNotice}
            <small class="vp-dialog-hint" role="status">{wsCustomImportNotice}</small>
          {/if}

          <div class="vp-wsc-tpl-grid" bind:this={tplGridEl}>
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
              {@const card = buildTemplateCardModel(t, todayIsoDay)}
              {@const isPinned = wsPinnedIds.includes(t.templateId)}
              {@const isRecent = !isPinned && wsLastUsedId === t.templateId}
              {@const isSunset = card.temporal.freshness === 'sunset'}
              {@const isRevived = isSunset && wsRevivedIds.includes(t.templateId)}
              {@const detailsOpen = wsDetailsTemplateId === t.templateId}
              <div
                class="vp-wsc-tpl-item"
                data-tpl-id={t.templateId}
                data-freshness={card.temporal.freshness}
              >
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
                      <span class="vp-wsc-ver tabular">v{t.version}</span>
                    </span>
                    {#if wsTemplate === t.templateId}
                      <Check size={14} aria-hidden="true" />
                    {/if}
                  </div>
                  <small dir="auto">{$locale === 'ar' ? t.descriptionAr : t.descriptionEn}</small>
                  <div class="vp-wsc-tpl-chips">
                    {#each card.mediaKinds as mk (mk)}
                      <span class="vp-wsc-mini-chip">{mk}</span>
                    {/each}
                    {#if isPinned}
                      <span class="vp-wsc-mini-chip accent"
                        >{tKey('wsc.gallery.pinned', $locale)}</span
                      >
                    {:else if isRecent}
                      <span class="vp-wsc-mini-chip">{tKey('wsc.gallery.recent', $locale)}</span>
                    {/if}
                    {#if card.temporal.freshness !== 'unknown'}
                      <span class="vp-wsc-mini-chip" data-freshness={card.temporal.freshness}>
                        {card.temporal.freshness}
                      </span>
                    {/if}
                    {#if t.isCustom}
                      <span class="vp-wsc-mini-chip"
                        >{tKey('wsc.template.customBadge', $locale)}</span
                      >
                    {/if}
                  </div>
                  <span class="vp-wsc-tpl-meta tabular">
                    {card.seedPlan.projectCount}
                    {$locale === 'ar'
                      ? 'مشاريع'
                      : card.seedPlan.projectCount === 1
                        ? 'project'
                        : 'projects'}
                    · {card.seedPlan.totalMilestoneCount}
                    {$locale === 'ar'
                      ? 'مواعيد'
                      : card.seedPlan.totalMilestoneCount === 1
                        ? 'milestone'
                        : 'milestones'}
                    {#if card.seedPlan.governanceSummary}
                      · SLA {card.seedPlan.governanceSummary.approvalMaxHours}h / {formatSuccessPercent(
                        card.seedPlan.governanceSummary.taskSuccessMin,
                      )}%
                    {/if}
                  </span>
                </button>

                <!-- Sibling action buttons (strictly outside card button: zero nested interactive HTML) -->
                <div class="vp-wsc-tpl-actions">
                  {#if !t.isCustom && !isTemplateArchivedInGallery(t)}
                    <button
                      type="button"
                      class="vp-wsc-tpl-act"
                      aria-pressed={isPinned}
                      aria-label={isPinned
                        ? tKey('wsc.gallery.unpin', $locale)
                        : tKey('wsc.gallery.pin', $locale)}
                      disabled={!isPinned && wsPinnedIds.length >= WSC_MAX_PINS}
                      onclick={() => togglePinTemplate(t.templateId)}
                    >
                      <Pin size={12} aria-hidden="true" />
                    </button>
                  {/if}
                  <button
                    type="button"
                    class="vp-wsc-tpl-act"
                    aria-expanded={detailsOpen}
                    onclick={() => (wsDetailsTemplateId = detailsOpen ? null : t.templateId)}
                  >
                    <Info size={12} aria-hidden="true" />
                    <span>
                      {detailsOpen
                        ? tKey('wsc.gallery.hideDetails', $locale)
                        : tKey('wsc.gallery.details', $locale)}
                    </span>
                  </button>
                  {#if isSunset}
                    <button
                      type="button"
                      class="vp-wsc-tpl-act"
                      onclick={() => toggleReviveTemplate(t.templateId)}
                    >
                      {isRevived
                        ? tKey('wsc.gallery.archiveBack', $locale)
                        : tKey('wsc.gallery.revive', $locale)}
                    </button>
                  {/if}
                  {#if t.isCustom}
                    <button
                      type="button"
                      class="vp-wsc-tpl-act danger"
                      aria-label={tKey('wsc.template.removeCustom', $locale)}
                      onclick={() => removeCustomTemplate(t.templateId)}
                    >
                      <Trash2 size={12} />
                    </button>
                  {/if}
                </div>
              </div>
            {/each}
          </div>

          {#if detailsCardModel}
            {@const det = detailsCardModel}
            {@const demoRunning = wsClockDemoId === det.template.templateId}
            {@const demoTiming = clockDemoDurationMs(det.temporal.review.cadenceDays)}
            <div class="vp-wsc-details-panel" data-tpl-details={det.template.templateId}>
              <div class="vp-dialog-preview-head">
                <strong dir="auto">
                  {$locale === 'ar' ? det.template.nameAr : det.template.nameEn}
                  <span class="vp-wsc-ver tabular">v{det.template.version}</span>
                </strong>
                <div class="vp-dialog-inline">
                  <button
                    type="button"
                    class="vp-wsc-mini-btn"
                    onclick={() => openLocalRequestDrawer('request-refresh', det.template)}
                  >
                    {tKey('wsc.gallery.requestRefresh', $locale)}
                  </button>
                  <button
                    type="button"
                    class="vp-wsc-mini-btn"
                    onclick={() => {
                      stopClockDemo();
                      wsDetailsTemplateId = null;
                    }}
                  >
                    {tKey('wsc.gallery.hideDetails', $locale)}
                  </button>
                </div>
              </div>

              <div class="vp-wsc-details-grid">
                <div>
                  <strong
                    >{$locale === 'ar'
                      ? 'التوصيات مقابل النطاق المسموح'
                      : 'Recommendations vs Allowed Scope'}</strong
                  >
                  <small class="vp-dialog-hint" style="display: block;">
                    Channels (rec): {det.template.recommendedChannels.join(', ') || 'Unspecified'}
                    {#if det.seedPlan.governanceSummary}
                      · Allowed in draft: {det.seedPlan.governanceSummary.allowedChannels.join(
                        ', ',
                      ) || 'None'}
                    {/if}
                  </small>
                  <small class="vp-dialog-hint" style="display: block;">
                    Agents (rec): {det.template.recommendedAgentFamilies.join(', ') ||
                      'Unspecified'}
                    {#if det.seedPlan.governanceSummary}
                      · Allowed in draft: {det.seedPlan.governanceSummary.allowedAgentFamilies.join(
                        ', ',
                      ) || 'None'}
                    {/if}
                  </small>
                  {#if det.agentAvailability.unavailable.length > 0}
                    {#each det.agentAvailability.unavailable as u (u.id)}
                      <small class="vp-wsc-inline-warn" style="display: block;">
                        {$locale === 'ar' ? u.reasonAr : u.reasonEn}
                      </small>
                    {/each}
                  {/if}
                </div>

                <div>
                  <strong>{tKey('wsc.clock.title', $locale)}</strong>
                  <div class="vp-wsc-clock-row">
                    <svg
                      class="vp-wsc-dial"
                      viewBox="0 0 36 36"
                      width="32"
                      height="32"
                      aria-hidden="true"
                    >
                      <circle
                        cx="18"
                        cy="18"
                        r="15"
                        fill="none"
                        stroke="currentColor"
                        stroke-opacity="0.24"
                        stroke-width="2.5"
                      />
                      {#if det.temporal.review.handAngle !== null}
                        <line
                          x1="18"
                          y1="18"
                          x2="18"
                          y2="6"
                          stroke="var(--ws-accent, var(--accent))"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          class:vp-wsc-dial-demo={demoRunning}
                          style:transform={`rotate(${det.temporal.review.handAngle}deg)`}
                          style:transform-origin="18px 18px"
                          style:--clock-demo-dur={`${demoTiming.ms}ms`}
                        />
                      {/if}
                    </svg>
                    <div class="vp-wsc-clock-meta">
                      <small class="vp-dialog-hint">
                        {#if det.temporal.review.basis === 'recorded'}
                          Recorded review · cadence {det.temporal.review.cadenceDays}d ·
                          {#if det.temporal.review.state === 'overdue'}
                            Overdue by {Math.abs(det.temporal.review.daysRemaining ?? 0)}d (due {det
                              .temporal.review.dueDay})
                          {:else if det.temporal.review.state === 'due'}
                            Due today ({det.temporal.review.dueDay})
                          {:else}
                            {det.temporal.review.daysRemaining}d remaining (due {det.temporal.review
                              .dueDay})
                          {/if}
                        {:else if det.temporal.review.basis === 'estimated-from-update'}
                          Estimated from update (review status unknown) · cadence {det.temporal
                            .review.cadenceDays}d · {det.temporal.review.daysRemaining}d
                        {:else if det.temporal.review.basis === 'unknown'}
                          Cadence target {det.temporal.review.cadenceDays}d · update/review date
                          unknown
                        {:else}
                          No governance review cadence
                        {/if}
                      </small>
                      {#if det.proposedLaunch}
                        <small class="vp-dialog-hint">
                          {det.proposedLaunch.isPublicationTarget
                            ? 'Proposed publication target'
                            : `Earliest planned milestone (${det.proposedLaunch.kind})`}:
                          {det.proposedLaunch.date ?? `+${det.proposedLaunch.offsetDays}d`} (CAL-01 reference
                          only — not booked)
                        </small>
                      {/if}
                      {#if det.temporal.review.cadenceDays}
                        <button
                          type="button"
                          class="vp-wsc-link-btn"
                          onclick={() =>
                            toggleClockDemo(
                              det.template.templateId,
                              det.temporal.review.cadenceDays,
                            )}
                        >
                          <Clock size={11} aria-hidden="true" />
                          {#if demoRunning}
                            <Square size={10} aria-hidden="true" />
                            {tKey('wsc.clock.stopDemo', $locale)}
                          {:else}
                            <Play size={10} aria-hidden="true" />
                            {tKey('wsc.clock.startDemo', $locale)}
                          {/if}
                        </button>
                      {/if}
                    </div>
                  </div>
                  {#if demoRunning}
                    <small class="vp-dialog-hint">{tKey('wsc.clock.demoCaption', $locale)}</small>
                  {/if}
                </div>
              </div>

              {#if det.hasChangelog && det.template.changelog}
                <div class="vp-wsc-changelog">
                  <strong>{$locale === 'ar' ? 'سجل الإصدارات' : 'Version history'}</strong>
                  <ul>
                    {#each det.template.changelog as entry (entry.version + (entry.date ?? ''))}
                      <li dir="auto">
                        <code>v{entry.version}</code>
                        {#if entry.date}
                          ({entry.date}){/if} — {$locale === 'ar' ? entry.noteAr : entry.noteEn}
                      </li>
                    {/each}
                  </ul>
                </div>
              {/if}
            </div>
          {/if}

          {#if visibleTemplates.length === 0}
            <div class="vp-wsc-empty-gallery">
              <small class="vp-dialog-hint">{tKey('wsc.template.noResults', $locale)}</small>
              <div class="vp-dialog-inline">
                <button
                  type="button"
                  class="vp-wsc-mini-btn"
                  onclick={() => {
                    wsTemplateQuery = '';
                    wsTemplateCategory = 'all';
                    wsShowArchivedTemplates = false;
                  }}
                >
                  {tKey('wsc.gallery.clearFilters', $locale)}
                </button>
                {#if activeWorkspaces.length > 0 && onimportdna}
                  <button
                    type="button"
                    class="vp-wsc-mini-btn"
                    onclick={() => switchCreateMode('clone')}
                  >
                    {tKey('wsc.mode.clone', $locale)}
                  </button>
                {/if}
                <button
                  type="button"
                  class="vp-wsc-mini-btn"
                  onclick={() => openLocalRequestDrawer('suggest-template', null)}
                >
                  {tKey('wsc.gallery.suggest', $locale)}
                </button>
              </div>
            </div>
          {/if}

          {#if wsRequestOpen}
            <div class="vp-wsc-request-box" data-wsc-local-request="open">
              <div class="vp-dialog-preview-head">
                <strong>{tKey('wsc.request.title', $locale)}</strong>
                <button
                  type="button"
                  class="vp-wsc-link-btn"
                  onclick={() => (wsRequestOpen = false)}
                >
                  {tKey('common.close', $locale)}
                </button>
              </div>
              <label>
                {tKey('wsc.request.nameLabel', $locale)}
                <input dir="auto" maxlength="120" bind:value={wsRequestTitle} />
              </label>
              <label>
                {tKey('wsc.request.notesLabel', $locale)}
                <textarea dir="auto" rows="2" maxlength="800" bind:value={wsRequestNotes}
                ></textarea>
              </label>
              <div class="vp-dialog-inline">
                <button
                  type="button"
                  class="vp-wsc-mini-btn primary"
                  onclick={downloadLocalRequest}
                >
                  <Download size={12} aria-hidden="true" />
                  <span>{tKey('wsc.request.download', $locale)}</span>
                </button>
                <button type="button" class="vp-wsc-mini-btn" onclick={copyLocalRequest}>
                  <Copy size={12} aria-hidden="true" />
                  <span>{tKey('wsc.request.copy', $locale)}</span>
                </button>
              </div>
              {#if wsRequestError}
                <small class="vp-wsc-inline-err" role="alert">{wsRequestError}</small>
              {/if}
              {#if wsRequestStatus}
                <small class="vp-dialog-hint" role="status">{wsRequestStatus}</small>
              {/if}
            </div>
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
                <button
                  type="button"
                  class="vp-wsc-mini-btn primary"
                  onclick={applyLocalNicheDraft}
                >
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
                  <small class="vp-wsc-suggested">{tKey('wsc.appearance.suggested', $locale)}</small
                  >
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
                        <span>H <output class="tabular">{Math.round(wsSecondaryHue)}°</output></span
                        >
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
                        <span
                          >C <output class="tabular">{wsSecondaryChroma.toFixed(2)}</output></span
                        >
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

          <!-- Scoped non-interactive 3-Context Live Workspace Identity Preview (zero global bleed) -->
          <div class="vp-wsc-preview-wrap">
            <div class="vp-wsc-label-row">
              <span class="vp-wsc-label-inline">{tKey('wsc.appearance.preview', $locale)}</span>
              <div class="vp-dialog-inline">
                <div class="vp-dialog-inline" role="group" aria-label="Preview context">
                  <button
                    type="button"
                    class="vp-wsc-cat-pill"
                    aria-pressed={wsPreviewContext === 'card'}
                    onclick={() => {
                      stopPreviewCycle();
                      wsPreviewContext = 'card';
                    }}
                  >
                    {tKey('wsc.preview.card', $locale)}
                  </button>
                  <button
                    type="button"
                    class="vp-wsc-cat-pill"
                    aria-pressed={wsPreviewContext === 'sidebar'}
                    onclick={() => {
                      stopPreviewCycle();
                      wsPreviewContext = 'sidebar';
                    }}
                  >
                    {tKey('wsc.preview.sidebar', $locale)}
                  </button>
                  <button
                    type="button"
                    class="vp-wsc-cat-pill"
                    aria-pressed={wsPreviewContext === 'notification'}
                    onclick={() => {
                      stopPreviewCycle();
                      wsPreviewContext = 'notification';
                    }}
                  >
                    {tKey('wsc.preview.notification', $locale)}
                  </button>
                </div>
                <button type="button" class="vp-wsc-link-btn" onclick={togglePreviewCycle}>
                  {wsPreviewCycling
                    ? tKey('wsc.preview.demoStop', $locale)
                    : tKey('wsc.preview.demoStart', $locale)}
                </button>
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
            </div>

            <div
              class="vp-wsc-preview-card"
              bind:this={previewCardEl}
              data-wsc-identity-preview="ready"
              data-preview-theme={wsPreviewTheme}
              data-preview-ctx={wsPreviewContext}
              style={previewCardStyle}
            >
              {#if wsPreviewContext === 'sidebar'}
                <div class="vp-wsc-preview-sidebar">
                  <WorkspaceBadge tone={wsTone} />
                  <div class="vp-wsc-preview-titles">
                    <strong dir="auto">
                      <bdi
                        >{wsName.trim() ||
                          ($locale === 'ar' ? 'اسم مساحة العمل' : 'Workspace name')}</bdi
                      >
                    </strong>
                    <small class="tabular">{nameFingerprint || 'WS-000000'} · {wsKind}</small>
                  </div>
                </div>
              {:else if wsPreviewContext === 'notification'}
                <div class="vp-wsc-preview-notif">
                  <WorkspaceBadge tone={wsTone} />
                  <div class="vp-wsc-preview-titles">
                    <strong dir="auto">
                      <bdi
                        >{wsName.trim() ||
                          ($locale === 'ar' ? 'اسم مساحة العمل' : 'Workspace name')}</bdi
                      >
                    </strong>
                    <small dir="auto">
                      {$locale === 'ar'
                        ? 'معاينة شكل الإشعار فقط — لا يُرسل أي إشعار فعلي.'
                        : 'Visual notification mock only — no real notification is emitted.'}
                    </small>
                  </div>
                </div>
              {:else}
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
                  {#if nameFingerprint}
                    <span class="vp-wsc-preview-pill tabular">{nameFingerprint}</span>
                  {/if}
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
              {/if}
            </div>
            <small class="vp-dialog-hint">{tKey('wsc.appearance.previewNote', $locale)}</small>
          </div>
        </fieldset>

        <!-- 6. Creation summary, partial apply, contract mixer, editable unsigned governance & real dry-run -->
        {#if selectedTemplate && resolvedSeedPlan}
          <section class="vp-dialog-preview" bind:this={seedPreviewEl} data-seed-preview="ready">
            <div class="vp-dialog-preview-head">
              <strong dir="auto">
                {tKey('wsc.summary.title', $locale)} ·
                {$locale === 'ar' ? selectedTemplate.nameAr : selectedTemplate.nameEn}
                (v{selectedTemplate.version})
                {#if effectivePlan.isDerived}
                  · <span class="vp-wsc-mini-chip">Customized</span>
                {/if}
              </strong>
              <span class="tabular">
                {resolvedSeedPlan.projectCount}
                {$locale === 'ar' ? 'مشاريع' : 'projects'} · {resolvedSeedPlan.totalMilestoneCount}
                {$locale === 'ar' ? 'مواعيد' : 'milestones'}
              </span>
            </div>

            <!-- Four explicit partial-apply part toggles -->
            <div class="vp-wsc-parts-box">
              <strong style="font-size: 12px;">{tKey('wsc.parts.title', $locale)}</strong>
              <div class="vp-wsc-parts-grid">
                <label class="vp-wsc-check-inline">
                  <input type="checkbox" bind:checked={wsApplyProjects} />
                  <span>{tKey('wsc.parts.projects', $locale)}</span>
                </label>
                <label class="vp-wsc-check-inline">
                  <input type="checkbox" bind:checked={wsApplyChannels} />
                  <span>{tKey('wsc.parts.channels', $locale)}</span>
                </label>
                <label class="vp-wsc-check-inline">
                  <input type="checkbox" bind:checked={wsApplyAgents} />
                  <span>{tKey('wsc.parts.agents', $locale)}</span>
                </label>
              </div>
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

            <!-- Contract Mixer + Optional Unsigned Governance Draft + Editable SLA Fields -->
            {#if governanceEligibleTemplates.length > 0}
              {@const govSrc = activeGovernanceSource}
              {@const govPreset = govSrc?.governancePreset ?? null}
              <div class="vp-wsc-gov-box">
                <div class="vp-wsc-label-row">
                  <strong>{tKey('wsc.gov.title', $locale)}</strong>
                  <label class="vp-wsc-mixer-select">
                    <span>{tKey('wsc.mixer.label', $locale)}</span>
                    <select
                      aria-label="Governance preset source"
                      value={wsMixerSourceId}
                      onchange={(e) =>
                        selectGovernanceMixerSource((e.currentTarget as HTMLSelectElement).value)}
                    >
                      <option value="">{tKey('wsc.mixer.sameAsBase', $locale)}</option>
                      {#each governanceEligibleTemplates as gTpl (gTpl.templateId)}
                        {#if gTpl.templateId !== selectedTemplate.templateId}
                          <option value={gTpl.templateId}>
                            {$locale === 'ar' ? gTpl.nameAr : gTpl.nameEn} ({gTpl.governancePreset
                              ?.isolation})
                          </option>
                        {/if}
                      {/each}
                    </select>
                  </label>
                </div>
                {#if govPreset}
                  <small class="vp-dialog-hint" dir="auto">
                    Role: {govPreset.ownerRole} · Isolation: {govPreset.isolation} · Caps: {govPreset.maxActiveProjects}/{govPreset.maxProjects}
                    projects · {govPreset.storageQuotaMb} MB · SLA targets: {wsGovApprovalHours}h /
                    {wsGovSuccessPct}% / {wsGovCadenceDays}d
                  </small>
                  <small class="vp-dialog-hint" dir="auto">
                    {tKey('wsc.gov.targetDisclaimer', $locale)}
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

                  <details class="vp-wsc-custom-colors">
                    <summary>{tKey('wsc.gov.advanced', $locale)}</summary>
                    <div class="vp-wsc-gov-fields">
                      <label>
                        {tKey('wsc.gov.approvalHours', $locale)}
                        <input
                          type="number"
                          min="1"
                          max="720"
                          step="1"
                          aria-label="Approval max hours"
                          bind:value={wsGovApprovalHours}
                          oninput={() => (wsGovApprovalDirty = true)}
                        />
                      </label>
                      <label>
                        {tKey('wsc.gov.successPct', $locale)}
                        <input
                          type="number"
                          min="1"
                          max="100"
                          step="0.5"
                          aria-label="Task success target percent"
                          bind:value={wsGovSuccessPct}
                          oninput={() => (wsGovSuccessDirty = true)}
                        />
                      </label>
                      <label>
                        {tKey('wsc.gov.reviewCadence', $locale)}
                        <input
                          type="number"
                          min="1"
                          max="365"
                          step="1"
                          aria-label="Review cadence days"
                          bind:value={wsGovCadenceDays}
                          oninput={() => (wsGovCadenceDirty = true)}
                        />
                      </label>
                      <label style="grid-column: 1 / -1;">
                        {tKey('wsc.gov.agentFamilies', $locale)}
                        {#if !wsApplyAgents}
                          <small class="vp-dialog-hint"
                            >(inactive while Agent recommendations are off)</small
                          >
                        {/if}
                        <input
                          dir="ltr"
                          aria-label="Allowed agent families"
                          disabled={!wsApplyAgents}
                          bind:value={wsGovFamiliesText}
                          oninput={() => (wsGovFamiliesDirty = true)}
                        />
                      </label>
                      <div class="vp-dialog-inline" style="grid-column: 1 / -1;">
                        <button
                          type="button"
                          class="vp-wsc-mini-btn"
                          onclick={() => syncGovFieldsFromSource(govSrc, true)}
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                          <span>{tKey('wsc.gov.resetDefaults', $locale)}</span>
                        </button>
                      </div>
                    </div>
                  </details>
                {/if}
              </div>
            {/if}

            <!-- Structured Effective Plan Issues & Remediations -->
            {#if effectivePlan.issues.length > 0}
              <div class="vp-wsc-issues" role="status">
                {#each effectivePlan.issues as issue (issue.code)}
                  <div class="vp-wsc-issue" data-severity={issue.severity}>
                    <span>{$locale === 'ar' ? issue.messageAr : issue.messageEn}</span>
                    {#if issue.remediationEn}
                      <small class="vp-dialog-hint">
                        {$locale === 'ar' ? issue.remediationAr : issue.remediationEn}
                      </small>
                    {/if}
                  </div>
                {/each}
              </div>
            {/if}

            <!-- Real Non-Mutating Local Dry-Run Trigger & Receipt -->
            <div class="vp-wsc-dryrun-bar">
              <button type="button" class="vp-wsc-mini-btn" onclick={runLocalDryRunCheck}>
                <ShieldCheck size={13} aria-hidden="true" />
                <span>{tKey('wsc.dryRun.button', $locale)}</span>
              </button>
              {#if wsDryRunReceipt}
                <span
                  class="vp-wsc-contrast-pill tabular"
                  class:ok={wsDryRunReceipt.valid && !dryRunIsStale}
                >
                  {dryRunIsStale
                    ? tKey('wsc.dryRun.stale', $locale)
                    : wsDryRunReceipt.valid
                      ? `Dry-run PASS · ${wsDryRunReceipt.appliedCounts.projects} proj · ${wsDryRunReceipt.appliedCounts.milestones} ms`
                      : 'Dry-run BLOCKED'}
                </span>
              {/if}
            </div>
            {#if wsDryRunReceipt && !dryRunIsStale}
              <div
                class="vp-wsc-dryrun-receipt"
                data-wsc-dryrun-receipt={wsDryRunReceipt.valid ? 'valid' : 'invalid'}
              >
                <small class="vp-dialog-hint">
                  {$locale === 'ar' ? wsDryRunReceipt.noticeAr : wsDryRunReceipt.noticeEn}
                </small>
                <small class="vp-dialog-hint">
                  Applied: {wsDryRunReceipt.appliedCounts.projects} project(s),
                  {wsDryRunReceipt.appliedCounts.milestones} milestone(s),
                  {wsDryRunReceipt.appliedCounts.tags} tag(s),
                  {wsDryRunReceipt.appliedCounts.hasUnsignedContract
                    ? '1 unsigned draft contract'
                    : '0 contracts'}
                  {#if wsDryRunReceipt.skippedParts.length}
                    · Skipped: {wsDryRunReceipt.skippedParts.join(', ')}
                  {/if}
                </small>
              </div>
            {/if}
          </section>
        {:else}
          <small class="vp-dialog-hint">{tKey('wsc.summary.emptyNote', $locale)}</small>
        {/if}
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
          {wsCreateMode === 'clone'
            ? tKey('wsc.clone.submit', $locale)
            : tKey('wsc.submit', $locale)}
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
    gap: 8px;
    min-width: 0;
    border: 0;
    padding: 0;
    margin: 0;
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
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 5px;
    border: 1px solid light-dark(var(--border), #2d4755);
    background: light-dark(var(--bg-overlay), #0d1e28);
    color: var(--text-muted);
  }
  .vp-wsc-fp-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: none;
  }
  .vp-wsc-domain-mark {
    display: inline-flex;
    align-items: center;
    color: var(--ws-accent, var(--accent));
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
    outline: var(--wsc-idle-outline, 2px) solid
      oklch(
        var(--accent-l, 0.78) var(--wsc-field-c, var(--accent-c, 0.12))
          var(--wsc-field-h, var(--accent-h, 175))
      );
    outline-offset: 2px;
  }
  .vp-wsc-input-wrap[data-state='error']:focus-within {
    outline-color: light-dark(#c6362b, #f07b72);
  }
  .vp-wsc-input-wrap[data-state='warning']:focus-within {
    outline-color: light-dark(#a96a00, #e8b75a);
  }
  .vp-wsc-input-wrap[data-state='valid']:focus-within {
    outline-color: light-dark(#147a55, #5ad6a8);
  }
  .vp-wsc-input-wrap input {
    flex: 1 1 auto;
    min-width: 0;
    padding: 10px 0;
    border: 0;
    background: transparent;
    outline: none;
  }
  .vp-wsc-input-wrap[data-typing='true']:not([data-state='error']):not([data-state='warning']) {
    border-color: oklch(
      var(--accent-l, 0.78) var(--wsc-field-c, var(--accent-c, 0.12))
        var(--wsc-field-h, var(--accent-h, 175))
    );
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
    display: inline-flex;
    align-items: center;
    gap: 5px;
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
  .vp-wsc-preview-sidebar {
    max-width: 168px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px solid color-mix(in oklch, var(--ws-accent) 32%, currentColor 18%);
    background: color-mix(in oklch, var(--ws-accent) 8%, transparent);
  }
  .vp-wsc-preview-notif {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 9px;
    border-inline-start: 3px solid var(--ws-accent);
    background: color-mix(in oklch, var(--ws-accent) 10%, transparent);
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
  /* WSC-02 Slice 2: Gallery actions, details panel, clock dial, composition, dry-run & clone */
  .vp-wsc-mode-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .vp-wsc-search-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .vp-wsc-search-row .vp-wsc-search {
    flex: 1 1 auto;
  }
  .vp-wsc-ver {
    font-size: 10.5px;
    color: var(--text-muted);
    font-weight: 500;
  }
  .vp-wsc-tpl-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 2px;
  }
  .vp-wsc-mini-chip {
    font-size: 10.5px;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid light-dark(var(--border), #314b59);
    background: light-dark(var(--bg-overlay), #112430);
    color: var(--text-muted);
  }
  .vp-wsc-mini-chip.accent {
    border-color: var(--ws-accent, var(--accent));
    color: var(--text-primary);
  }
  .vp-wsc-mini-chip[data-freshness='aging'] {
    border-color: light-dark(#b07310, #7c5c22);
    color: light-dark(#8a5500, #f0cb7f);
  }
  .vp-wsc-mini-chip[data-freshness='stale'],
  .vp-wsc-mini-chip[data-freshness='sunset'] {
    border-color: light-dark(#b02c22, #7a3b38);
    color: light-dark(#a12c22, #f5a69f);
  }
  .vp-wsc-tpl-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    padding-top: 4px;
  }
  .vp-wsc-tpl-act {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    font-size: 11px;
    border-radius: 5px;
    border: 1px solid light-dark(var(--border), #2d4755);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
  }
  .vp-wsc-tpl-act:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--ws-accent, var(--accent));
  }
  .vp-wsc-tpl-act[aria-pressed='true'],
  .vp-wsc-tpl-act[aria-expanded='true'] {
    color: var(--text-primary);
    border-color: var(--ws-accent, var(--accent));
    background: color-mix(in oklch, var(--ws-accent, var(--accent)) 14%, transparent);
  }
  .vp-wsc-tpl-act.danger {
    color: light-dark(#a12c22, #f09f97);
  }
  .vp-wsc-details-panel,
  .vp-wsc-request-box {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 9px;
    border: 1px solid light-dark(var(--border), #2d4a58);
    background: light-dark(var(--bg-overlay), #0b1c26);
    font-size: 12px;
  }
  .vp-wsc-details-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 10px;
  }
  .vp-wsc-clock-row {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-top: 4px;
  }
  .vp-wsc-dial {
    flex: none;
    color: var(--text-primary);
  }
  @keyframes wsc-clock-sweep {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
  .vp-wsc-dial-demo {
    animation: wsc-clock-sweep var(--clock-demo-dur, 4000ms) linear 1;
  }
  .vp-wsc-clock-meta {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .vp-wsc-changelog ul {
    margin: 4px 0 0;
    padding-inline-start: 18px;
    display: grid;
    gap: 3px;
  }
  .vp-wsc-empty-gallery {
    display: grid;
    gap: 8px;
    padding: 8px 0;
  }
  .vp-wsc-parts-box {
    display: grid;
    gap: 6px;
    padding-bottom: 6px;
    border-bottom: 1px solid light-dark(var(--border), #243c49);
  }
  .vp-wsc-parts-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
  }
  .vp-wsc-mixer-select {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
  }
  .vp-wsc-mixer-select select {
    width: auto;
    padding: 4px 8px;
    font-size: 11.5px;
  }
  .vp-wsc-gov-fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
    margin-top: 8px;
  }
  .vp-wsc-gov-fields input {
    padding: 6px 8px;
    font-size: 12.5px;
  }
  .vp-wsc-issues {
    display: grid;
    gap: 5px;
  }
  .vp-wsc-issue {
    display: grid;
    gap: 2px;
    padding: 6px 9px;
    border-radius: 6px;
    font-size: 11.5px;
    border: 1px solid light-dark(var(--border), #2d4755);
  }
  .vp-wsc-issue[data-severity='error'] {
    border-color: light-dark(#c6362b, #7a3b38);
    color: light-dark(#a12c22, #ffb4ac);
  }
  .vp-wsc-issue[data-severity='warning'] {
    border-color: light-dark(#b07310, #7c5c22);
    color: light-dark(#7d4e00, #f0cb7f);
  }
  .vp-wsc-inline-warn {
    font-size: 11.5px;
    color: light-dark(#7d4e00, #f0cb7f);
  }
  .vp-wsc-dryrun-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid light-dark(var(--border), #243c49);
  }
  .vp-wsc-dryrun-receipt {
    display: grid;
    gap: 3px;
    padding: 7px 9px;
    border-radius: 6px;
    background: light-dark(var(--bg-overlay), #08151d);
  }
  @media (prefers-reduced-motion: reduce) {
    .vp-wsc-dial-demo {
      animation: none;
    }
  }
</style>
