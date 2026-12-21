<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { productionSession } from '$lib/integration/session';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { scopedModuleHref } from '$lib/integration/project-scope';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import type { Project, Workspace } from '$lib/workspaces/catalog';

  export type ScopedStoryKind =
    | 'key-moments'
    | 'scenes-topics'
    | 'teaching-flow'
    | 'story-diagnostics'
    | 'compare-versions';

  let {
    kind,
    workspace,
    project,
    editable,
    hydrated,
  }: {
    kind: ScopedStoryKind;
    workspace: Workspace;
    project: Project;
    editable: boolean;
    hydrated: boolean;
  } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const research = researchSpaces(session);

  let artifacts = $derived(stories.artifactsFor(workspace, project));
  let narrative = $derived(stories.peekNarrative(workspace.workspaceId, project.projectId));
  let transcript = $derived(stories.peekTranscript(workspace.workspaceId, project.projectId));
  let script = $derived(registry.scriptFor(session, project));
  let diagnostics = $derived(stories.diagnosticsFor(workspace, project));

  let projectResearchCounts = $derived.by(() => {
    try {
      const store = research.find(workspace.workspaceId);
      const sources = store.data.sources.filter((s) => s.projectId === project.projectId).length;
      const claims = store.data.claims.filter((c) => c.projectId === project.projectId);
      return {
        sources,
        claims: claims.length,
        supportedClaims: claims.filter((c) => c.status === 'supported').length,
      };
    } catch {
      return { sources: 0, claims: 0, supportedClaims: 0 };
    }
  });

  // Form inputs per scoped story view
  let momentTitle = $state('');
  let momentRole = $state<'Reveal' | 'Turning Point' | 'Evidence' | 'Conflict'>('Evidence');
  let momentNote = $state('');
  let momentBeatId = $state('');

  let sceneTitle = $state('');
  let sceneTopic = $state('');
  let sceneSummary = $state('');
  let sceneBeatId = $state('');

  let unitObjective = $state('');
  let unitConcept = $state('');
  let unitCheck = $state('');
  let unitBeatId = $state('');

  let compareLeftId = $state('');
  let compareRightId = $state('');

  const meta: Record<
    ScopedStoryKind,
    {
      title: string;
      eyebrow: string;
      summary: string;
      emptyHeading: string;
      emptyBody: string;
      rootClass: string;
    }
  > = {
    'key-moments': {
      title: 'Key Moments',
      eyebrow: 'STORY INTELLIGENCE · SCOPED PROJECT',
      summary: 'Record and review pivotal project moments without importing foreign demo clips.',
      emptyHeading: 'No key moments recorded for this project yet.',
      emptyBody:
        'No source media clips or demo moments are attached. Mark a key moment tied to a project narrative beat or transcript excerpt when ready.',
      rootClass: 'km-workspace',
    },
    'scenes-topics': {
      title: 'Scenes & Topics',
      eyebrow: 'STORY INTELLIGENCE · SCOPED PROJECT',
      summary: 'Map project scenes and topics directly from your narrative structure and research.',
      emptyHeading: 'No scene or topic markers recorded yet.',
      emptyBody:
        'No source media timeline is attached to this project. Add project-scoped scene/topic entries or build beats in Narrative Structure first.',
      rootClass: 'scenes-workspace',
    },
    'teaching-flow': {
      title: 'Teaching Flow',
      eyebrow: 'STORY INTELLIGENCE · SCOPED PROJECT',
      summary:
        'Sequence learning objectives, concepts, and comprehension checks grounded in this project.',
      emptyHeading: 'No teaching units configured for this project yet.',
      emptyBody:
        'Starts empty with zero foreign curriculum templates. Add a learning objective linked to your project narrative beats.',
      rootClass: 'tf-scoped-workspace',
    },
    'story-diagnostics': {
      title: 'Story Diagnostics',
      eyebrow: 'STORY INTELLIGENCE · LIVE PROJECT QA',
      summary:
        'Deterministic narrative and evidence QA computed strictly over this project’s canonical Research, Narrative, and Script records.',
      emptyHeading: 'No diagnostic findings for this project yet.',
      emptyBody:
        'Add Research sources/claims, Narrative beats, or pinned Script references to inspect evidence gaps and stale-revision drift here.',
      rootClass: 'sd-workspace',
    },
    'compare-versions': {
      title: 'Compare Versions',
      eyebrow: 'STORY INTELLIGENCE · PROJECT REVISIONS',
      summary:
        'Inspect and compare real Script snapshots and Narrative revisions authored inside this project.',
      emptyHeading: 'Not enough project revisions to compare yet.',
      emptyBody:
        'Edit this project’s Script (or capture a snapshot) or create Narrative revisions to compare before/after versions here.',
      rootClass: 'cv-workspace',
    },
  };

  let info = $derived(meta[kind]);
  let beats = $derived(narrative?.beats ?? []);
  let segments = $derived(transcript?.segments ?? []);

  let scriptSnapshots = $derived.by(() => {
    const items = [
      ...script.history.map((snap) => ({
        id: snap.id,
        label: `${snap.draft.label || snap.note} (r${snap.draft.revision})`,
        revision: snap.draft.revision,
        text: snap.draft.sections
          .map((sec) => `${sec.title}: ${sec.blocks.map((b) => b.text).join(' ')}`)
          .join('\n'),
      })),
      {
        id: 'current-draft',
        label: `Current working draft (r${script.d.revision})`,
        revision: script.d.revision,
        text: script.d.sections
          .map((sec) => `${sec.title}: ${sec.blocks.map((b) => b.text).join(' ')}`)
          .join('\n'),
      },
    ];
    return items;
  });

  let leftSnap = $derived(
    scriptSnapshots.find((s) => s.id === compareLeftId) ?? scriptSnapshots[0],
  );
  let rightSnap = $derived(
    scriptSnapshots.find((s) => s.id === compareRightId) ?? scriptSnapshots.at(-1),
  );

  function addMoment(e: SubmitEvent) {
    e.preventDefault();
    if (!editable) return;
    if (
      artifacts.addMoment({
        title: momentTitle,
        role: momentRole,
        note: momentNote,
        linkedBeatId: momentBeatId || null,
      })
    ) {
      registry.markChanged();
      momentTitle = '';
      momentNote = '';
      momentBeatId = '';
    }
  }

  function addScene(e: SubmitEvent) {
    e.preventDefault();
    if (!editable) return;
    if (
      artifacts.addSceneTopic({
        sceneTitle,
        topic: sceneTopic,
        summary: sceneSummary,
        linkedBeatId: sceneBeatId || null,
      })
    ) {
      registry.markChanged();
      sceneTitle = '';
      sceneTopic = '';
      sceneSummary = '';
      sceneBeatId = '';
    }
  }

  function addUnit(e: SubmitEvent) {
    e.preventDefault();
    if (!editable) return;
    if (
      artifacts.addTeachingUnit({
        objective: unitObjective,
        concept: unitConcept,
        checkQuestion: unitCheck,
        linkedBeatId: unitBeatId || null,
      })
    ) {
      registry.markChanged();
      unitObjective = '';
      unitConcept = '';
      unitCheck = '';
      unitBeatId = '';
    }
  }
</script>

<div
  class={`${info.rootClass} scoped-story-shell`}
  data-hydrated={hydrated}
  data-scoped-story={kind}
  data-workspace-id={workspace.workspaceId}
  data-project-id={project.projectId}
>
  <header class="ss-scoped-head">
    <div>
      <span class="ss-scoped-eyebrow">{info.eyebrow}</span>
      <h1>{info.title}</h1>
      <p>{info.summary}</p>
    </div>
    <div class="ss-scoped-pills">
      <span class="ss-pill" dir="auto">{workspace.name}</span>
      <span class="ss-pill accent" dir="auto">{project.title}</span>
      <span class="ss-pill">{project.status} · r{project.revision}</span>
    </div>
  </header>

  <div class="ss-scoped-banner" role="status">
    <span class="ss-pill accent">SESSION PROJECT</span>
    <span>
      Scoped strictly to <strong dir="auto">{project.title}</strong> inside
      <strong dir="auto">{workspace.name}</strong>. Zero foreign demo fixtures attached.
    </span>
    <nav class="ss-scoped-nav" aria-label="Evidence to Script navigation">
      <a class="button" href={portalHref(project)}>Project Overview</a>
      <a class="button" href={scopedModuleHref('/pre-production/research/sources-evidence', project)}
        >Research Lab ({projectResearchCounts.sources})</a
      >
      <a class="button" href={scopedModuleHref('/pre-production/transcript', project)}
        >Transcript ({segments.length})</a
      >
      <a class="button" href={scopedModuleHref('/pre-production/story/narrative-structure', project)}
        >Narrative ({beats.length})</a
      >
      <a class="button primary" href={portalHref(project, 'script')}>
        {editable ? 'Open Script' : 'Inspect Script (read-only)'}
      </a>
    </nav>
  </div>

  {#if !editable}
    <div class="ss-scoped-banner warn" role="status">
      <strong>Read-only ({project.status}):</strong> Editing is disabled while this project is
      {project.status}. Existing records remain inspectable.
    </div>
  {/if}

  <div class="ss-scoped-stats">
    <div class="panel">
      <strong>{projectResearchCounts.sources}</strong>
      <span>Research sources</span>
    </div>
    <div class="panel">
      <strong>{projectResearchCounts.supportedClaims}/{projectResearchCounts.claims}</strong>
      <span>Supported claims</span>
    </div>
    <div class="panel">
      <strong>{segments.length}</strong>
      <span>Transcript segments</span>
    </div>
    <div class="panel">
      <strong>{beats.length}</strong>
      <span>Narrative beats</span>
    </div>
    <div class="panel">
      <strong>{diagnostics.length}</strong>
      <span>Open diagnostics</span>
    </div>
  </div>

  {#if kind === 'key-moments'}
    <section class="panel ss-scoped-body" aria-label="Scoped Key Moments">
      {#if artifacts.keyMoments.length === 0}
        <div class="ss-empty-box">
          <h2>{info.emptyHeading}</h2>
          <p>{info.emptyBody}</p>
        </div>
      {:else}
        <ul class="ss-item-list">
          {#each artifacts.keyMoments as item (item.id)}
            <li>
              <div>
                <span class="ss-pill">{item.id} · {item.role}</span>
                <span class="ss-pill" class:accent={item.status === 'approved'}>{item.status}</span>
                <strong dir="auto">{item.title}</strong>
                {#if item.note}<p dir="auto">{item.note}</p>{/if}
                {#if item.linkedBeatId}<small>Linked beat: <code>{item.linkedBeatId}</code></small
                  >{/if}
              </div>
              <button
                type="button"
                class="button"
                disabled={!editable}
                onclick={() => {
                  artifacts.approveMoment(item.id);
                  registry.markChanged();
                }}
              >
                {item.status === 'approved' ? 'Return to draft' : 'Approve moment'}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if editable}
        <form class="ss-scoped-form" onsubmit={addMoment}>
          <h3>Record project key moment</h3>
          <div class="ss-form-row">
            <label>
              Moment title
              <input
                aria-label="Key moment title"
                dir="auto"
                required
                placeholder="e.g. Tigris canal shift map reveal"
                bind:value={momentTitle}
              />
            </label>
            <label>
              Role
              <select aria-label="Key moment role" bind:value={momentRole}>
                <option value="Evidence">Evidence</option>
                <option value="Reveal">Reveal</option>
                <option value="Turning Point">Turning Point</option>
                <option value="Conflict">Conflict</option>
              </select>
            </label>
            <label>
              Optional Narrative beat
              <select aria-label="Key moment linked beat" bind:value={momentBeatId}>
                <option value="">None</option>
                {#each beats as beat (beat.id)}
                  <option value={beat.id}>{beat.id} · {beat.title}</option>
                {/each}
              </select>
            </label>
          </div>
          <label>
            Editorial note
            <input
              aria-label="Key moment note"
              dir="auto"
              placeholder="Why this moment matters for this project"
              bind:value={momentNote}
            />
          </label>
          <button type="submit" class="button primary"
            ><Icon name="plus" size={14} />Add key moment</button
          >
        </form>
      {/if}
    </section>
  {:else if kind === 'scenes-topics'}
    <section class="panel ss-scoped-body" aria-label="Scoped Scenes and Topics">
      {#if artifacts.scenes.length === 0}
        <div class="ss-empty-box">
          <h2>{info.emptyHeading}</h2>
          <p>{info.emptyBody}</p>
        </div>
      {:else}
        <ul class="ss-item-list">
          {#each artifacts.scenes as item (item.id)}
            <li>
              <div>
                <span class="ss-pill">{item.id}</span>
                <span class="ss-pill accent" dir="auto">{item.topic}</span>
                <strong dir="auto">{item.sceneTitle}</strong>
                {#if item.summary}<p dir="auto">{item.summary}</p>{/if}
                {#if item.linkedBeatId}<small>Linked beat: <code>{item.linkedBeatId}</code></small
                  >{/if}
              </div>
            </li>
          {/each}
        </ul>
      {/if}
      {#if editable}
        <form class="ss-scoped-form" onsubmit={addScene}>
          <h3>Add project scene &amp; topic</h3>
          <div class="ss-form-row">
            <label>
              Scene title
              <input
                aria-label="Scene title"
                dir="auto"
                required
                placeholder="e.g. Round City aerial map comparison"
                bind:value={sceneTitle}
              />
            </label>
            <label>
              Topic
              <input
                aria-label="Scene topic"
                dir="auto"
                required
                placeholder="e.g. Urban cartography"
                bind:value={sceneTopic}
              />
            </label>
            <label>
              Optional Narrative beat
              <select aria-label="Scene linked beat" bind:value={sceneBeatId}>
                <option value="">None</option>
                {#each beats as beat (beat.id)}
                  <option value={beat.id}>{beat.id} · {beat.title}</option>
                {/each}
              </select>
            </label>
          </div>
          <label>
            Summary
            <input
              aria-label="Scene summary"
              dir="auto"
              placeholder="What visual and conceptual ground this scene covers"
              bind:value={sceneSummary}
            />
          </label>
          <button type="submit" class="button primary"
            ><Icon name="plus" size={14} />Add scene &amp; topic</button
          >
        </form>
      {/if}
    </section>
  {:else if kind === 'teaching-flow'}
    <section class="panel ss-scoped-body" aria-label="Scoped Teaching Flow">
      {#if artifacts.teachingUnits.length === 0}
        <div class="ss-empty-box">
          <h2>{info.emptyHeading}</h2>
          <p>{info.emptyBody}</p>
        </div>
      {:else}
        <ul class="ss-item-list">
          {#each artifacts.teachingUnits as item (item.id)}
            <li>
              <div>
                <span class="ss-pill">{item.id}</span>
                <span class="ss-pill accent" dir="auto">{item.concept}</span>
                <strong dir="auto">{item.objective}</strong>
                {#if item.checkQuestion}<p dir="auto">Check: {item.checkQuestion}</p>{/if}
                {#if item.linkedBeatId}<small>Linked beat: <code>{item.linkedBeatId}</code></small
                  >{/if}
              </div>
            </li>
          {/each}
        </ul>
      {/if}
      {#if editable}
        <form class="ss-scoped-form" onsubmit={addUnit}>
          <h3>Add project teaching unit</h3>
          <div class="ss-form-row">
            <label>
              Learning objective
              <input
                aria-label="Teaching objective"
                dir="auto"
                required
                placeholder="e.g. Explain how river shifts shaped neighborhood layout"
                bind:value={unitObjective}
              />
            </label>
            <label>
              Core concept
              <input
                aria-label="Teaching concept"
                dir="auto"
                required
                placeholder="e.g. Floodplain canal geometry"
                bind:value={unitConcept}
              />
            </label>
            <label>
              Optional Narrative beat
              <select aria-label="Teaching linked beat" bind:value={unitBeatId}>
                <option value="">None</option>
                {#each beats as beat (beat.id)}
                  <option value={beat.id}>{beat.id} · {beat.title}</option>
                {/each}
              </select>
            </label>
          </div>
          <label>
            Viewer check question
            <input
              aria-label="Viewer check question"
              dir="auto"
              placeholder="Question confirming viewer understanding"
              bind:value={unitCheck}
            />
          </label>
          <button type="submit" class="button primary"
            ><Icon name="plus" size={14} />Add teaching unit</button
          >
        </form>
      {/if}
    </section>
  {:else if kind === 'story-diagnostics'}
    <section class="panel ss-scoped-body" aria-label="Scoped Story Diagnostics">
      {#if diagnostics.length === 0}
        <div class="ss-empty-box">
          <h2>{info.emptyHeading}</h2>
          <p>{info.emptyBody}</p>
        </div>
      {:else}
        <ul class="ss-item-list">
          {#each diagnostics as finding (finding.id)}
            <li data-severity={finding.severity}>
              <div>
                <span class="ss-pill" class:warn={finding.severity === 'High'}
                  >{finding.severity} · {finding.category}</span
                >
                <span class="ss-pill">{finding.sourceModule}</span>
                <strong dir="auto">{finding.title}</strong>
                <p dir="auto">{finding.detail}</p>
                <small>Target: <code>{finding.targetId}</code></small>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {:else if kind === 'compare-versions'}
    <section class="panel ss-scoped-body" aria-label="Scoped Compare Versions">
      {#if scriptSnapshots.length < 2 && (narrative?.revisions.length ?? 0) < 2}
        <div class="ss-empty-box">
          <h2>{info.emptyHeading}</h2>
          <p>{info.emptyBody}</p>
          {#if editable}
            <button
              type="button"
              class="button"
              onclick={() => {
                script.saveRevision(
                  'snapshot',
                  `Baseline r${script.d.revision}`,
                  'Captured from Compare Versions',
                );
                registry.markChanged();
              }}
            >
              Capture current Script snapshot (r{script.d.revision})
            </button>
          {/if}
        </div>
      {:else}
        <div class="ss-compare-controls">
          <label>
            Baseline
            <select aria-label="Compare baseline version" bind:value={compareLeftId}>
              {#each scriptSnapshots as snap (snap.id)}
                <option value={snap.id}>{snap.label}</option>
              {/each}
            </select>
          </label>
          <label>
            Candidate
            <select aria-label="Compare candidate version" bind:value={compareRightId}>
              {#each scriptSnapshots as snap (snap.id)}
                <option value={snap.id}>{snap.label}</option>
              {/each}
            </select>
          </label>
          {#if editable}
            <button
              type="button"
              class="button"
              onclick={() => {
                script.saveRevision(
                  'snapshot',
                  `Snapshot r${script.d.revision}`,
                  'Captured from Compare Versions',
                );
                registry.markChanged();
              }}
            >
              Capture new Script snapshot
            </button>
          {/if}
        </div>
        <div class="ss-compare-grid">
          <article class="panel">
            <h3>{leftSnap?.label ?? 'Baseline'}</h3>
            <pre dir="auto">{leftSnap?.text || '(Empty draft)'}</pre>
          </article>
          <article class="panel">
            <h3>{rightSnap?.label ?? 'Candidate'}</h3>
            <pre dir="auto">{rightSnap?.text || '(Empty draft)'}</pre>
          </article>
        </div>
      {/if}

      {#if narrative && narrative.revisions.length > 0}
        <div class="ss-rev-log">
          <h3>Narrative revision log ({narrative.revisions.length})</h3>
          <ul>
            {#each narrative.revisions as rev (rev.id)}
              <li>
                <code>r{rev.number}</code> · <span dir="auto">{rev.action}</span>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .scoped-story-shell {
    display: grid;
    gap: 16px;
    padding: 20px 24px 32px;
    max-width: 1320px;
    margin: 0 auto;
    color: var(--text);
  }
  .ss-scoped-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    flex-wrap: wrap;
  }
  .ss-scoped-eyebrow {
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--accent, #44e1d5);
    text-transform: uppercase;
    font-weight: 600;
  }
  .ss-scoped-head h1 {
    margin: 4px 0;
    font-size: 24px;
  }
  .ss-scoped-head p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }
  .ss-scoped-pills {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .ss-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11px;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.04);
    color: var(--text);
  }
  .ss-pill.accent {
    border-color: rgba(68, 225, 213, 0.45);
    color: #7eece4;
    background: rgba(68, 225, 213, 0.1);
  }
  .ss-pill.warn {
    border-color: rgba(245, 180, 97, 0.55);
    color: #ffd399;
    background: rgba(245, 180, 97, 0.14);
  }
  .ss-scoped-banner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--panel, #101e28);
    font-size: 12px;
  }
  .ss-scoped-banner.warn {
    border-color: rgba(245, 180, 97, 0.5);
    background: rgba(245, 180, 97, 0.08);
  }
  .ss-scoped-nav {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-left: auto;
  }
  .ss-scoped-stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
  }
  .ss-scoped-stats > div {
    padding: 12px 14px;
    display: grid;
    gap: 2px;
  }
  .ss-scoped-stats strong {
    font-size: 20px;
  }
  .ss-scoped-stats span {
    font-size: 11px;
    color: var(--muted);
  }
  .ss-scoped-body {
    padding: 20px;
    display: grid;
    gap: 18px;
  }
  .ss-empty-box {
    display: grid;
    gap: 8px;
    max-width: 720px;
  }
  .ss-empty-box h2 {
    margin: 0;
    font-size: 17px;
  }
  .ss-empty-box p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }
  .ss-item-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 10px;
  }
  .ss-item-list li {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 14px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.02);
  }
  .ss-item-list li > div {
    display: grid;
    gap: 6px;
  }
  .ss-item-list p {
    margin: 0;
    color: var(--muted);
    font-size: 12.5px;
  }
  .ss-scoped-form {
    display: grid;
    gap: 12px;
    border-top: 1px solid var(--border);
    padding-top: 16px;
  }
  .ss-scoped-form h3 {
    margin: 0;
    font-size: 14px;
  }
  .ss-form-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
  }
  .ss-scoped-form label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--muted);
  }
  .ss-scoped-form input,
  .ss-scoped-form select,
  .ss-compare-controls select {
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #11252f;
    color: var(--text);
    font-size: 13px;
  }
  .ss-compare-controls {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: flex-end;
  }
  .ss-compare-controls label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--muted);
  }
  .ss-compare-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 14px;
  }
  .ss-compare-grid article {
    padding: 14px;
  }
  .ss-compare-grid h3 {
    margin: 0 0 8px;
    font-size: 13px;
  }
  .ss-compare-grid pre {
    margin: 0;
    white-space: pre-wrap;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.5;
  }
  .ss-rev-log {
    border-top: 1px solid var(--border);
    padding-top: 14px;
  }
  .ss-rev-log h3 {
    margin: 0 0 8px;
    font-size: 13px;
  }
  .ss-rev-log ul {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 4px;
    font-size: 12.5px;
    color: var(--muted);
  }
</style>
