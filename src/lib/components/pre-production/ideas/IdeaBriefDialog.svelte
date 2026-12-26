<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { sources as demoSources } from '$lib/data/ideas.mock';
  import type { Idea, Source } from '$lib/types/ideas';
  import { prepareResearchBrief, prepareSeriesProposal } from '$lib/data/ideas.handoff';
  import { productionSession } from '$lib/integration/session';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { ref, type HandoffManifest } from '$lib/types/production';
  import { canEdit, findProject } from '$lib/workspaces/catalog';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { goto } from '$app/navigation';
  let {
    idea,
    sources = demoSources,
    scoped = false,
    workspaceName = '',
    onpromote,
    onclose,
    kind = 'research',
    ideas = [],
  }: {
    idea: Idea;
    sources?: Source[];
    scoped?: boolean;
    workspaceName?: string;
    onpromote?: (idea: Idea) => void;
    onclose: () => void;
    kind?: 'research' | 'series';
    ideas?: Idea[];
  } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => dialog.showModal());
  let linkedSources = $derived(sources.filter((source) => idea.sourceRefs.includes(source.id)));
  let hasProjectScope = $derived(Boolean(idea.workspaceId.trim() && idea.projectId.trim()));
  let research = $derived(hasProjectScope ? prepareResearchBrief(idea) : null);
  let series = $derived(hasProjectScope ? prepareSeriesProposal(idea, ideas) : null);
  let payload = $derived(kind === 'research' ? research : series);
  const session = productionSession(),
    spaces = researchSpaces(session),
    registry = workspaceRegistry(session);
  let receipt = $state.raw<HandoffManifest | null>(null),
    reviewer = $state(''),
    intakeError = $state('');
  function reviewBrief(decision?: 'Approve' | 'Reject' | 'Cancel') {
    if (!research) {
      intakeError =
        'Promote this idea into a Draft project in its workspace before sending questions to Research Lab.';
      return;
    }
    try {
      const portalProject = findProject(registry.data, {
        workspaceId: idea.workspaceId,
        projectId: idea.projectId,
      });
      if (portalProject) {
        if (portalProject.archived) {
          throw Error(
            'This project is archived. Restore it from Archive before sending questions to Research Lab.',
          );
        }
        if (!canEdit(registry.data, portalProject)) {
          throw Error(
            `Project "${portalProject.title}" is ${portalProject.status}. Resume or reopen it before sending new questions to Research Lab.`,
          );
        }
        spaces.ensureProject(idea.workspaceId, {
          projectId: portalProject.projectId,
          workspaceId: portalProject.workspaceId,
          title: portalProject.title,
          brief: portalProject.brief,
        });
      }
      const target = spaces.find(idea.workspaceId);
      target.hydrate();
      const project = target.data.projects.find((p) => p.id === idea.projectId);
      if (!project)
        throw Error('This research project is unavailable in the originating workspace.');
      const destination = ref(idea, 'researchProject', project.id, String(project.revision));
      const rows = [
        {
          ref: research.source,
          label: idea.title,
          eligible: research.reviewStatus === 'approved',
          inputs: [],
        },
        { ref: destination, label: project.title, eligible: true, inputs: [] },
      ];
      if (!decision)
        receipt = session.reviews.prepare(
          rows,
          research.source,
          destination,
          'Add ' +
            research.researchQuestions.length +
            ' open questions to ' +
            target.data.workspace.name +
            ' / ' +
            project.title +
            '.',
          research.evidenceGaps,
        );
      else if (receipt)
        receipt = session.reviews.decide(receipt.id, decision, reviewer, rows, () => {
          target.receiveBrief(research, reviewer);
          if (portalProject) registry.markChanged();
          return String(target.data.projects.find((p) => p.id === project.id)!.revision);
        });
      intakeError = '';
    } catch (e) {
      intakeError = (e as Error).message;
    }
  }
  function download() {
    if (!payload) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `vas-${kind === 'research' ? 'research-brief' : 'series-proposal'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<dialog
  bind:this={dialog}
  class="idea-dialog brief-dialog handoff-dialog"
  {onclose}
  aria-labelledby="brief-title"
>
  <header class="flex items-center justify-between">
    <span class="modal-icon"
      ><Icon name={kind === 'research' ? 'flask' : 'layers'} size={22} /></span
    ><button
      class="icon-button"
      aria-label={`Close ${kind === 'research' ? 'research brief' : 'series proposal'}`}
      onclick={onclose}><Icon name="x" size={18} /></button
    >
  </header>
  <span class="eyebrow"
    >{kind === 'research' ? 'RESEARCH BRIEF' : 'SERIES PROPOSAL'} · LOCAL PREVIEW</span
  >
  <h2 id="brief-title" dir="auto"><bdi>{idea.title}</bdi></h2>
  <p class="handoff-disclosure">
    {kind === 'research'
      ? 'Review the premise and open questions before sending this brief to the matching local Research workspace.'
      : 'Download the proposed episode structure for editorial review in Series Studio.'} References and
    examples are illustrative.
  </p>
  {#if !hasProjectScope}
    <div class="handoff-status">
      <Icon name="warning" size={15} />
      <span>
        This idea is still a workspace-level concept in <bdi
          >{workspaceName || idea.workspaceId}</bdi
        >
        with no project ID yet. Promote it into a Draft project first so Research Lab receives an exact
        <code>(workspaceId, projectId)</code> reference.
      </span>
    </div>
    {#if onpromote}
      <div style="margin: 12px 0;">
        <button class="button primary" onclick={() => onpromote?.(idea)}>
          <Icon name="plus" size={14} />Promote to Draft project
        </button>
      </div>
    {/if}
  {:else if kind === 'research' && research}
    <div class="handoff-status">
      <Icon name={idea.editorialApproval === 'approved' ? 'checks' : 'warning'} size={15} /><span
        >{idea.editorialApproval === 'approved'
          ? 'Premise approved locally for Research; evidence remains unverified.'
          : 'Editorial approval pending. The approved-premise field stays empty.'}</span
      >
    </div>
    <div class="inspector-section">
      <h4>{idea.editorialApproval === 'approved' ? 'Approved premise' : 'Draft premise'}</h4>
      <p>{idea.description}</p>
    </div>
    <div class="inspector-section">
      <h4>Target audience</h4>
      <p>{research.targetAudience}</p>
    </div>
    <div class="inspector-section">
      <h4>Editorial angle</h4>
      <p>{research.editorialAngle}</p>
    </div>
    <div class="inspector-section">
      <h4>Research questions</h4>
      <ol>
        {#each research.researchQuestions as question}<li>{question}</li>{/each}
      </ol>
    </div>
    <div class="inspector-section">
      <h4>Evidence gaps</h4>
      <ul>
        {#each research.evidenceGaps as gap}<li>{gap}</li>{/each}
      </ul>
    </div>
    <div class="inspector-section">
      <h4>Existing references</h4>
      {#each linkedSources as source}<p dir="auto">
          <bdi>{source.title}</bdi> · <bdi>{source.publisher}</bdi>
          <span class="tag">Unverified</span>
        </p>{:else}<p>No existing references.</p>{/each}
    </div>
    <div class="inspector-section">
      <h4>Constraints</h4>
      {#each research.constraints as constraint}<p>{constraint}</p>{:else}<p>
          No additional constraints recorded.
        </p>{/each}
    </div>
  {:else if series}
    <span class="tag">Pending editorial review</span>
    <div class="inspector-section">
      <h4>Series premise</h4>
      <p>{series.seriesPremise}</p>
    </div>
    <div class="inspector-section">
      <h4>Audience</h4>
      <p>{series.audience}</p>
    </div>
    <div class="inspector-section">
      <h4>Candidate episodes from shared ideas</h4>
      <ol>
        {#each series.candidateEpisodes as episode}<li>{episode.title}</li>{/each}
      </ol>
      {#if series.candidateEpisodes.length < 2}<p>
          Add related ideas or saved variations to develop this proposal.
        </p>{/if}
    </div>
    <div class="inspector-section">
      <h4>Suggested relationships</h4>
      {#each series.episodeRelationships as relationship}<p>{relationship}</p>{:else}<p>
          Episode relationships need editorial development.
        </p>{/each}
    </div>
    <div class="inspector-section">
      <h4>Continuity requirements</h4>
      <ul>
        {#each series.continuityRequirements as requirement}<li>{requirement}</li>{/each}
      </ul>
    </div>
  {/if}
  {#if payload}
    <details class="payload-preview">
      <summary>Inspect structured payload</summary>
      <pre>{JSON.stringify(payload, null, 2)}</pre>
    </details>
  {/if}
  {#if kind === 'research' && research}
    {#if receipt?.status === 'Preview'}
      <p>{receipt.preview}</p>
      <label>Reviewer <input aria-label="Idea brief reviewer" bind:value={reviewer} /></label>
      <button class="button" disabled={!reviewer.trim()} onclick={() => reviewBrief('Approve')}
        >Approve research intake</button
      >
      <button class="button" disabled={!reviewer.trim()} onclick={() => reviewBrief('Reject')}
        >Reject intake</button
      >
      <button class="button" onclick={() => reviewBrief('Cancel')}>Cancel intake</button>
    {:else if receipt?.status === 'Applied locally'}
      <p role="status">{receipt.id} · {receipt.status} · {receipt.reviewer}</p>
      <button
        class="button"
        onclick={() => {
          spaces.open(research.source.workspaceId, research.source.projectId);
          if (scoped) {
            void goto(
              `/pre-production/research?workspace=${encodeURIComponent(research.source.workspaceId)}&project=${encodeURIComponent(research.source.projectId)}`,
            );
          } else {
            void goto('/pre-production/research');
          }
        }}>Open received questions</button
      >
    {:else}
      <button
        class="button"
        disabled={research.reviewStatus !== 'approved'}
        onclick={() => reviewBrief()}>Preview research intake</button
      >
      {#if receipt}<p role="status">{receipt.status}</p>{/if}
    {/if}
    {#if intakeError}<p role="alert">{intakeError}</p>{/if}
  {/if}
  <footer>
    <span class="tiny muted">Idea {idea.id} · revision {idea.revision}</span><button
      class="button primary"
      disabled={!payload}
      onclick={download}><Icon name="download" size={14} />Download JSON draft</button
    >
  </footer>
</dialog>

<style>
  .handoff-dialog {
    width: min(700px, calc(100% - 30px));
    overflow-y: auto;
  }
  .handoff-dialog h2 {
    font-size: 22px;
    line-height: 1.5;
  }
  .handoff-disclosure {
    font-size: 12px;
    line-height: 1.7;
    color: var(--muted);
    margin: 14px 0;
  }
  .handoff-status {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 12px;
    border: 1px solid light-dark(var(--border), #455c52);
    border-radius: 7px;
    background: light-dark(var(--bg-overlay), #20312d);
    font-size: 11px;
    line-height: 1.7;
    margin: 16px 0;
  }
  .handoff-dialog .inspector-section {
    margin: 19px 0;
  }
  .handoff-dialog .inspector-section h4 {
    font-size: 10px;
  }
  .handoff-dialog .inspector-section p,
  .handoff-dialog li {
    font-size: 12px;
    line-height: 1.8;
    margin: 5px 0;
    overflow-wrap: anywhere;
  }
  .handoff-dialog ol,
  .handoff-dialog ul {
    padding-inline-start: 20px;
    margin: 8px 0;
  }
  .payload-preview {
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 12px;
    margin: 17px 0;
  }
  .payload-preview summary {
    font-size: 11px;
    color: var(--teal);
    cursor: pointer;
  }
  .payload-preview pre {
    font-size: 10px;
    line-height: 1.7;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--muted);
    max-height: 230px;
    overflow: auto;
  }
  .handoff-dialog footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-top: 1px solid var(--border);
    padding-top: 17px;
  }
  .handoff-dialog footer .tiny {
    overflow-wrap: anywhere;
    max-width: 300px;
  }
  .handoff-dialog footer .button {
    flex-shrink: 0;
    font-size: 11px;
  }
  @media (max-width: 600px) {
    .handoff-dialog footer {
      flex-wrap: wrap;
    }
    .handoff-dialog footer .tiny {
      max-width: none;
    }
  }
</style>
