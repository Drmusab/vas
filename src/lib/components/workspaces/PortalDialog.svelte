<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { X } from 'lucide-svelte';
  import { findTemplate, workspaceTemplates } from '$lib/workspaces/templates';
  import type { ResearchBrief } from '$lib/types/ideas';
  import {
    DEFAULT_DISPOSABLE_TTL_DAYS,
    WORKSPACE_TTL_MAX_DAYS,
    episodeProject,
    milestoneKinds,
    parseWorkspaceDna,
    previewWorkspaceDnaImport,
    workspaceTones,
    workspaceVoiceTones,
    workspaceGoalMetrics,
    type CatalogState,
    type ContractDraft,
    type ContractIsolation,
    type EpisodeOption,
    type ForkWorkspacePreview,
    type MilestoneKind,
    type NewsStory,
    type Project,
    type Workspace,
    type WorkspaceDnaV1,
    type WorkspaceTone,
    type WorkspaceStatus,
    type WorkspacePersona,
    type WorkspaceGoal,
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
        action: 'start-project' | 'import-assets';
        workspaces: readonly Workspace[];
      }
    | {
        kind: 'quick-idea-capture';
        workspaces: readonly Workspace[];
        initialWorkspaceId?: string;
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
    onquickcaptureidea,
    onforkworkspace,
  }: {
    dialog: DialogState;
    catalog: CatalogState;
    inbox?: readonly WorkspaceInboxItem[];
    episodes: EpisodeOption[] | null;
    onclose: () => void;
    oncreateworkspace: (
      name: string,
      niche: string,
      tone: WorkspaceTone,
      templateId: string | null,
      status: WorkspaceStatus,
      ttlDays?: number,
      contract?: ContractDraft,
      sign?: boolean,
    ) => void | Promise<void>;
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
    }) => void;
    onimportbundle?: (payload: {
      workspaceId: string;
      bundle: ProjectBundleV1;
      resolution: BundleConflictResolution;
      newTitle?: string;
    }) => void;
    onchooseworkspace?: (action: 'start-project' | 'import-assets', workspaceId: string) => void;
    onquickcaptureidea?: (payload: {
      workspaceId: string;
      title: string;
      hook: string;
      summary: string;
    }) => void;
    onforkworkspace?: (payload: { workspace: Workspace; name: string }) => void;
  } = $props();

  const initial = untrack(() => dialog);

  let el: HTMLDialogElement;
  let error = $state('');

  let wsName = $state('');
  let wsNiche = $state('');
  let wsTone = $state<WorkspaceTone>('teal');
  let wsTemplate = $state<string | null>(null);
  let wsKind = $state<WorkspaceStatus>('active');
  let wsTtl = $state<number | undefined>(DEFAULT_DISPOSABLE_TTL_DAYS);
  let contractEnabled = $state(false);
  let signContract = $state(true);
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
    initial.kind === 'choose-workspace-action'
      ? (initial.workspaces[0]?.workspaceId ?? '')
      : initial.kind === 'quick-idea-capture'
        ? (initial.initialWorkspaceId ?? initial.workspaces[0]?.workspaceId ?? '')
        : '',
  );
  let quickIdeaTitle = $state('');
  let quickIdeaHook = $state('');
  let quickIdeaSummary = $state('');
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

  function pickTemplate(id: string | null) {
    const previous = wsTemplate ? findTemplate(wsTemplate) : undefined;
    const next = id ? findTemplate(id) : undefined;
    wsTemplate = id;
    if (!wsNiche.trim() || wsNiche === previous?.defaultNiche) {
      wsNiche = next?.defaultNiche ?? '';
    }
    if (wsTone === (previous?.defaultTone ?? 'teal')) {
      wsTone = next?.defaultTone ?? 'teal';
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

  onMount(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.showModal();
    return () => {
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
        if (wsKind === 'disposable' && wsTtl === undefined) {
          throw new Error('Enter the inactivity period in days.');
        }
        const fields = new FormData(event.currentTarget as HTMLFormElement);
        const value = (key: string) => String(fields.get(key) ?? '').trim();
        const number = (key: string) => Number(value(key));
        const days = (key: string) => (value(key) ? number(key) : null);
        const list = (key: string) =>
          value(key)
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
        const draft: ContractDraft | undefined = contractEnabled
          ? {
              owner: { name: value('owner'), role: value('role'), contact: value('contact') },
              isolation: value('isolation') as ContractIsolation,
              effectiveFrom: value('effective') || new Date().toISOString().slice(0, 10),
              resources: {
                maxProjects: number('maxProjects'),
                maxActiveProjects: number('maxActive'),
                storageQuotaMb: number('quota'),
                allowedChannels: list('channels'),
                allowedAgentFamilies: list('agents'),
              },
              retention: {
                archiveAfterDays: days('archive'),
                purgeArchivedAfterDays: days('purge'),
                keepAuditLog: true,
              },
              sla: {
                approvalMaxHours: number('approval'),
                taskSuccessMin: number('success') / 100,
                agentResponseP95Ms: number('p95'),
                reviewCadenceDays: number('cadence'),
              },
            }
          : undefined;
        submitting = true;
        await oncreateworkspace(
          wsName,
          wsNiche,
          wsTone,
          wsTemplate,
          wsKind,
          wsKind === 'disposable' ? wsTtl : undefined,
          draft,
          signContract,
        );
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
        });
        return;
      }
      if (dialog.kind === 'choose-workspace-action') {
        if (!chosenWorkspaceId) throw new Error('Select a target workspace first.');
        onchooseworkspace?.(dialog.action, chosenWorkspaceId);
        return;
      }
      if (dialog.kind === 'quick-idea-capture') {
        if (!chosenWorkspaceId) throw new Error('Select a target workspace for this idea.');
        if (!quickIdeaTitle.trim()) throw new Error('Enter a title for the raw idea.');
        onquickcaptureidea?.({
          workspaceId: chosenWorkspaceId,
          title: quickIdeaTitle.trim(),
          hook: quickIdeaHook.trim(),
          summary: quickIdeaSummary.trim(),
        });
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
  bind:this={el}
  aria-labelledby="vp-dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
>
  <form onsubmit={submit} novalidate>
    <header>
      <h2 id="vp-dialog-title">
        {#if dialog.kind === 'new-workspace'}
          New workspace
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
          {dialog.action === 'start-project'
            ? 'Choose workspace for new project'
            : 'Choose workspace for Media Library import'}
        {:else if dialog.kind === 'quick-idea-capture'}
          Capture raw idea into Ideas Lab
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
      <p>
        Create a long-lived editorial workspace for an ongoing subject or channel. Saved for this
        session only.
      </p>
      <label>
        Workspace name
        <input
          aria-label="Workspace name"
          dir="auto"
          placeholder="e.g. تاريخ المدن or Astronomy Lab"
          bind:value={wsName}
        />
      </label>
      <fieldset class="vp-template-picker">
        <legend>ابدأ من قالب (Template)</legend>
        <button type="button" aria-pressed={wsTemplate === null} onclick={() => pickTemplate(null)}>
          مساحة فارغة
        </button>
        {#each workspaceTemplates as t (t.templateId)}
          <button
            type="button"
            aria-pressed={wsTemplate === t.templateId}
            onclick={() => pickTemplate(t.templateId)}
          >
            <strong>{t.nameAr}</strong>
            <small>{t.descriptionAr}</small>
          </button>
        {/each}
      </fieldset>

      <!-- 5) معاينة شفافة لما سيُنشأ -->
      {#if wsTemplate}
        {@const t = workspaceTemplates.find((x) => x.templateId === wsTemplate)}
        {#if t}
          <p class="vp-template-preview" dir="rtl">
            سيُنشأ تلقائيًا: {t.projects.length} مشروع/مشاريع بداية، ومواعيد محسوبة من تاريخ اليوم. القنوات
            والوكلاء توصيات للمراجعة لاحقًا.
          </p>
        {/if}
      {/if}
      <label>
        Niche description
        <input
          aria-label="Niche description"
          dir="auto"
          placeholder="e.g. Urban history, documentary essays"
          bind:value={wsNiche}
        />
      </label>
      <label>
        Accent color
        <select aria-label="Workspace accent" bind:value={wsTone}>
          {#each workspaceTones as tone (tone)}
            <option value={tone}>{tone}</option>
          {/each}
        </select>
      </label>
      <label>
        Workspace kind
        <select bind:value={wsKind}>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="disposable">Disposable</option>
        </select>
      </label>
      {#if wsKind === 'disposable'}
        <label>
          Archive after days of inactivity
          <input type="number" min="1" max={WORKSPACE_TTL_MAX_DAYS} required bind:value={wsTtl} />
        </label>
      {/if}
      <label
        ><input type="checkbox" bind:checked={contractEnabled} /> Create workspace contract</label
      >
      {#if contractEnabled}
        <fieldset>
          <legend>Contract terms</legend>
          <label>Declared owner <input name="owner" required /></label>
          <label>Owner role <input name="role" value="Owner" required /></label>
          <label>Contact <input name="contact" required /></label>
          <label
            >Isolation <select name="isolation"
              ><option>isolated</option><option>shared</option><option>dedicated</option></select
            ></label
          >
          <label>Effective date <input name="effective" type="date" /></label>
          <label
            >Maximum projects <input name="maxProjects" type="number" min="1" value="20" /></label
          >
          <label
            >Maximum active projects <input
              name="maxActive"
              type="number"
              min="1"
              value="5"
            /></label
          >
          <label>Storage quota (MB) <input name="quota" type="number" min="1" value="512" /></label>
          <label>Allowed channels (comma-separated) <input name="channels" value="youtube" /></label
          >
          <label
            >Allowed agent families (comma-separated) <input
              name="agents"
              value="research, script, review"
            /></label
          >
          <label>Archive after days (optional) <input name="archive" type="number" min="1" /></label
          >
          <label
            >Purge archived after days (optional) <input
              name="purge"
              type="number"
              min="1"
            /></label
          >
          <label
            >Maximum approval hours <input
              name="approval"
              type="number"
              min="1"
              value="48"
            /></label
          >
          <label
            >Minimum task success (%) <input
              name="success"
              type="number"
              min="1"
              max="100"
              value="90"
            /></label
          >
          <label
            >Agent response P95 (ms) <input name="p95" type="number" min="1" value="8000" /></label
          >
          <label
            >Review cadence (days) <input name="cadence" type="number" min="1" value="30" /></label
          >
          <p>Retention, quota and SLA are declared terms. Audit retention is required.</p>
          <label
            ><input type="checkbox" bind:checked={signContract} /> Self-sign integrity with ECDSA P-256</label
          >
          <p>Local tamper evidence only. The declared owner is not authenticated.</p>
        </fieldset>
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
      <p>
        {dialog.action === 'start-project'
          ? 'Confirm the destination workspace before creating a new Draft project.'
          : 'Confirm the destination workspace before opening its scoped Media Library.'}
      </p>
      <label>
        Target workspace
        <select aria-label="Target workspace" bind:value={chosenWorkspaceId}>
          {#each dialog.workspaces as ws (ws.workspaceId)}
            <option value={ws.workspaceId}>{ws.name} ({ws.workspaceId})</option>
          {/each}
        </select>
      </label>
    {:else if dialog.kind === 'quick-idea-capture'}
      <p>
        Capture a raw idea directly into the chosen workspace’s canonical Ideas Lab (session-scoped
        owner — no duplicate Idea store in Home).
      </p>
      <label>
        Target workspace
        <select aria-label="Idea target workspace" bind:value={chosenWorkspaceId}>
          {#each dialog.workspaces as ws (ws.workspaceId)}
            <option value={ws.workspaceId}>{ws.name} ({ws.workspaceId})</option>
          {/each}
        </select>
      </label>
      <label>
        Idea title
        <input
          aria-label="Idea title"
          dir="auto"
          placeholder="e.g. Why ancient canals shaped Baghdad neighborhoods"
          bind:value={quickIdeaTitle}
        />
      </label>
      <label>
        Opening hook (optional)
        <input
          aria-label="Idea hook"
          dir="auto"
          placeholder="First 10-second premise…"
          bind:value={quickIdeaHook}
        />
      </label>
      <label>
        Notes / summary (optional)
        <textarea aria-label="Idea summary" dir="auto" rows="2" bind:value={quickIdeaSummary}
        ></textarea>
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
      <button type="submit" class="vp-dialog-commit" disabled={submitting}>
        {#if dialog.kind === 'new-workspace'}
          Create workspace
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
          {dialog.action === 'start-project' ? 'Continue to New Project' : 'Open Media Library'}
        {:else if dialog.kind === 'quick-idea-capture'}
          Capture idea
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
    background: light-dark(var(--bg-elevated), #11232d);
    color: var(--text-primary);
    border: 1px solid light-dark(var(--border), #354e5b);
    border-radius: 16px;
    box-shadow: 0 24px 70px #0008;
    padding: 24px;
    color-scheme: dark;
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
