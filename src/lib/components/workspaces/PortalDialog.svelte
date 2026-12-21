<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { X } from 'lucide-svelte';
  import type { ResearchBrief } from '$lib/types/ideas';
  import {
    episodeProject,
    milestoneKinds,
    workspaceTones,
    type CatalogState,
    type EpisodeOption,
    type MilestoneKind,
    type NewsStory,
    type Project,
    type Workspace,
    type WorkspaceTone,
  } from '$lib/workspaces/catalog';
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
  }: {
    dialog: DialogState;
    catalog: CatalogState;
    inbox?: readonly WorkspaceInboxItem[];
    episodes: EpisodeOption[] | null;
    onclose: () => void;
    oncreateworkspace: (name: string, niche: string, tone: WorkspaceTone) => void;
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
  } = $props();

  const initial = untrack(() => dialog);

  let el: HTMLDialogElement;
  let error = $state('');

  let wsName = $state('');
  let wsNiche = $state('');
  let wsTone = $state<WorkspaceTone>('teal');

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

  function submit(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
      if (dialog.kind === 'new-workspace') {
        oncreateworkspace(wsName, wsNiche, wsTone);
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
      if (dialog.kind === 'confirm') {
        dialog.onconfirm();
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to complete the requested action.';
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
        {#if reservedEpisodeCount > 0}
          <small class="vp-dialog-hint">
            {reservedEpisodeCount} episode{reservedEpisodeCount === 1 ? '' : 's'} already linked to a
            project (including archived or cancelled) and hidden to prevent duplicates.
          </small>
        {/if}
      {:else}
        <small class="vp-dialog-hint">
          Standalone projects are supported here. Series Studio currently connects to VAS Creative
          Workspace and Medical Media only.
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
        {#if reservedEpisodeCount > 0}
          <small class="vp-dialog-hint">
            {reservedEpisodeCount} episode{reservedEpisodeCount === 1 ? '' : 's'} already linked to a
            project (including archived or cancelled) and hidden to prevent duplicates.
          </small>
        {/if}
      {:else}
        <small class="vp-dialog-hint">
          Standalone projects are supported here. Series Studio currently connects to VAS Creative
          Workspace and Medical Media only.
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
    {:else if dialog.kind === 'confirm'}
      <p>{dialog.body}</p>
    {/if}

    {#if error}
      <p class="vp-dialog-alert" role="alert">{error}</p>
    {/if}

    <footer>
      <button type="button" class="vp-dialog-cancel" onclick={onclose}>Cancel</button>
      <button type="submit" class="vp-dialog-commit">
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
        {:else}
          {dialog.cta}
        {/if}
      </button>
    </footer>
  </form>
</dialog>

<style>
  .vp-dialog {
    margin: auto;
    max-width: min(490px, 94vw);
    width: 100%;
    background: #11232d;
    color: #ebf7f9;
    border: 1px solid #354e5b;
    border-radius: 16px;
    box-shadow: 0 24px 70px #0008;
    padding: 24px;
    color-scheme: dark;
  }
  .vp-dialog::backdrop {
    background: #020b12b8;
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
    color: #b2c6d0;
    font-size: 13.5px;
    overflow-wrap: anywhere;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    color: #bdced6;
  }
  input,
  textarea,
  select {
    width: 100%;
    background: #0a1922;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #314956;
    color: #eef8fe;
    font-size: 14px;
  }
  textarea {
    resize: vertical;
  }
  .vp-dialog-hint {
    font-size: 12px;
    color: #93acb8;
    line-height: 1.5;
  }
  .vp-dialog-close {
    padding: 5px;
    border-radius: 6px;
    color: #a9c0cc;
    background: transparent;
  }
  .vp-dialog-close:hover {
    background: #1b3441;
    color: #ffffff;
  }
  .vp-dialog-cancel {
    padding: 9px 14px;
    border-radius: 8px;
    background: #243946;
    color: #d2e1e7;
    font-weight: 560;
  }
  .vp-dialog-commit {
    padding: 9px 15px;
    border-radius: 8px;
    background: #68d6c3;
    color: #082120;
    font-weight: 640;
  }
  .vp-dialog-cancel:hover,
  .vp-dialog-commit:hover {
    filter: brightness(1.08);
  }
  .vp-dialog-alert {
    color: #ffb7a7;
    font-size: 13px;
    padding: 9px 11px;
    border-radius: 8px;
    border: 1px solid #75423d;
    background: #301c1c;
  }
  .vp-dialog-check {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #2b4452;
    background: #0c1d27;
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
    border: 1px solid #27404d;
    background: #0b1b24;
    font-size: 12px;
    color: #a9c1cd;
  }
  .vp-dialog-preview-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    color: #d7ebf0;
  }
  .vp-dialog-preview ul {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 5px;
    line-height: 1.5;
  }
</style>
