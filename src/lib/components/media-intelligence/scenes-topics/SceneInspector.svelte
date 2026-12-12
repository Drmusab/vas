<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import { coverage, overlapMs } from '$lib/scenes-topics/domain';
  import type { SceneView } from '$lib/scenes-topics/models';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  import ReferenceList from './ReferenceList.svelte';
  import OpportunityPanel from './OpportunityPanel.svelte';
  let { store }: { store: ScenesStore } = $props();
  const views: [SceneView, string][] = [
    ['overview', 'Overview'],
    ['topics', 'Topics & Occurrences'],
    ['concepts', 'Concepts'],
    ['source', 'Source Context'],
    ['related', 'Related Scenes'],
    ['opportunities', 'Editorial Opportunities'],
    ['history', 'Review History'],
    ['relationship', 'Relationship'],
  ];
  let related = $derived(
    store.data.scenes.filter(
      (s) =>
        s.id !== store.selection.sceneId &&
        store.cells.some(
          (c) =>
            c.sceneId === s.id &&
            c.overlapMs > 0 &&
            store.sceneTopics.some((t) => t.id === c.topicId),
        ),
    ),
  );
  let concepts = $derived(
    store.data.concepts.filter((c) => c.sceneIds.includes(store.selection.sceneId)),
  );
</script>

<section id="scene-inspector" class="panel st-inspector" aria-label="Selected Scene Intelligence">
  <div class="st-panel-heading">
    <h2><Icon name="scan" size={17} />Selected Scene Intelligence</h2>
    {#if store.scene}<span class="st-badge"
        >Scene {String(store.scene.number).padStart(2, '0')} · r{store.scene.revision}</span
      >{/if}
  </div>
  <select class="st-view-select" aria-label="Scene inspector view" bind:value={store.view}
    >{#each views as [value, label]}<option {value}>{label}</option>{/each}</select
  >
  <div class="st-inspector-body">
    {#if store.scene}
      {#if store.view === 'overview'}<div class="st-scene-preview">
          {#if store.scene.thumbnail}<img
              src={store.scene.thumbnail}
              alt="Illustrative reference frame"
            />{:else}<div class="st-preview-placeholder">
              <Icon name="workflow" size={38} /><span>No thumbnail</span>
            </div>{/if}
          <div>
            <h3 dir="auto">{store.scene.title}</h3>
            <p>
              {timecode(store.scene.startMs)}–{timecode(store.scene.endMs)} · {Math.round(
                (store.scene.endMs - store.scene.startMs) / 1000,
              )} sec
            </p>
            <span class="st-badge">Read-only source · r{store.data.asset.sourceRevision}</span>
            <p class="st-muted">
              {store.data.shots.filter((s) => overlapMs(s, store.scene!) > 0).length} intersecting shots
              · {coverage([store.scene], store.source.segments).toFixed(1)}% transcript coverage
            </p>
          </div>
        </div>
        <p>{store.scene.summary}</p>
        <div class="st-tags">
          {#each store.sceneTopics as topic}<button
              class="st-chip"
              onclick={() => store.selectTopic(topic.id)}>{topic.canonicalName}</button
            >{:else}<span class="st-muted">No active topic links.</span>{/each}
        </div>
        <p class="st-footnote">
          Representative thumbnail only. No playable recording is attached; source media is never
          edited here.
        </p>
        <div class="st-controls">
          <button class="button" onclick={() => store.openBoundary()}
            >Edit boundaries / notes</button
          ><button class="button" onclick={() => (store.view = 'source')}>Inspect sources</button
          ><button class="button" onclick={() => (store.view = 'opportunities')}
            >View opportunities</button
          >
        </div>
        {#if store.scene.notes}<div class="st-record">
            <h4>Editorial note</h4>
            <p dir="auto">{store.scene.notes}</p>
          </div>{/if}
      {:else if store.view === 'topics'}<h3>
          {store.topic?.canonicalName ?? 'Topics in this scene'}
        </h3>
        <div class="st-tags">
          {#each store.sceneTopics as t}<button
              class="st-chip"
              class:active={store.selection.topicId === t.id}
              onclick={() => store.selectTopic(t.id)}>{t.canonicalName}</button
            >{/each}
        </div>
        {#if store.topic}{@const stats = store.topicMetrics.get(store.topic.id)!}
          <p class="st-muted">
            Aliases: {store.topic.aliases.join(', ') || 'None'} · {stats.occurrences} occurrences across
            {stats.sceneCount} scenes · {timecode(stats.coverageMs).slice(3)} unique source coverage.
          </p>
          {#if store.topic.parentTopicId}<p>
              Parent topic: {store.data.topics.find((t) => t.id === store.topic?.parentTopicId)
                ?.canonicalName}
            </p>{/if}{#each store.data.occurrences.filter((o) => o.topicId === store.selection.topicId) as o}<article
              class="st-record"
              class:active={store.selection.occurrenceId === o.id}
            >
              <button class="st-link" onclick={() => store.selectOccurrence(o.id)}
                >{timecode(o.startMs)}–{timecode(o.endMs)} · {o.modality}</button
              >
              <p>{o.context}</p>
              <small
                >{store.data.scenes
                  .filter((s) => overlapMs(s, o) > 0)
                  .map((s) => `Scene ${s.number}`)
                  .join(' + ')}</small
              ><ReferenceList {store} ids={o.referenceIds} />
            </article>{/each}{:else}<p class="st-empty">
            Choose a topic to inspect its recurrence and source mentions.
          </p>{/if}
      {:else if store.view === 'relationship'}{#if store.topic && store.cell}<h3>
            {store.topic.canonicalName} ↔ Scene {store.scene.number}
          </h3>
          <div class="st-record">
            <dl>
              <dt>Temporal overlap</dt>
              <dd>{(store.cell.overlapMs / 1000).toFixed(1)} seconds (union of overlaps)</dd>
              <dt>Semantic strength</dt>
              <dd>{store.cell.strength} · simulated fixture</dd>
              <dt>Editorial review</dt>
              <dd>{store.cell.reviewStatus}{store.cell.needsReview ? ' · needs review' : ''}</dd>
              <dt>Evidence</dt>
              <dd>Inspect source references; no verification runs here.</dd>
            </dl>
            <p>
              {store.link?.explanation ??
                'No stored semantic relationship. Overlap alone does not establish support.'}
            </p>
          </div>
          {#if store.link?.needsReview}<p class="st-warning">
              The scene boundary changed. Previous supporting occurrences are retained for review.
            </p>{/if}
          <h4>Current overlapping occurrences ({store.cell.occurrenceIds.length})</h4>
          {#each store.cell.occurrenceIds as oid}{@const o = store.data.occurrences.find(
              (o) => o.id === oid,
            )!}<button class="st-occurrence-link" onclick={() => store.selectOccurrence(oid)}
              >{timecode(o.startMs)}–{timecode(o.endMs)} · {o.modality}<span>{o.context}</span
              ></button
            >{:else}<p class="st-muted">No occurrence overlaps this scene now.</p>{/each}
          {#if store.link}<h4>Retained source references</h4>
            <ReferenceList {store} ids={store.link.evidenceReferenceIds} />
            <form
              onsubmit={(e) => {
                e.preventDefault();
                store.decideLink('approved');
              }}
            >
              <label class="st-field"
                >Review rationale<textarea
                  aria-label="Relationship review rationale"
                  bind:value={store.reviewReason}
                  required
                  minlength="5"
                  rows="2"
                  placeholder="Explain the relationship using source context"></textarea></label
              >
              <div class="st-controls">
                <button
                  type="submit"
                  class="button primary"
                  disabled={!store.cell.occurrenceIds.length}>Approve relationship</button
                ><button type="button" class="button" onclick={() => store.decideLink('rejected')}
                  >Reject relationship</button
                >
              </div>
            </form>{:else}<p class="st-empty">No scene-topic link to review.</p>{/if}{:else}<p
            class="st-empty"
          >
            Choose a matrix cell to inspect an association.
          </p>{/if}
      {:else if store.view === 'concepts'}<h3>Contextual concept relationships</h3>
        <p class="st-muted">
          Scene → Topic → Concept → Source reference. Concepts are distinct from topic categories.
        </p>
        <div class="st-tags">
          {#each concepts as c}<button
              class="st-chip"
              class:active={store.selection.conceptId === c.id}
              onclick={() => store.selectConcept(c.id)}>{c.name}</button
            >{:else}<p>No concepts linked.</p>{/each}
        </div>
        {#if store.concept}<div class="st-concept-chain">
            <span>Scene {store.scene.number}</span><Icon name="arrow" size={13} /><button
              onclick={() => store.selectTopic(store.concept!.topicIds[0])}
              >{store.topic?.canonicalName}</button
            ><Icon name="arrow" size={13} /><strong>{store.concept.name}</strong>
          </div>
          <dl>
            <dt>Type</dt>
            <dd>{store.concept.type}</dd>
            <dt>Aliases</dt>
            <dd>{store.concept.aliases.join(', ') || 'None'}</dd>
            <dt>Review</dt>
            <dd>{store.concept.reviewStatus}</dd>
            <dt>Ontology</dt>
            <dd>{store.concept.ontologyReference ?? 'No ontology mapping supplied'}</dd>
          </dl>
          <p>{store.concept.description}</p>
          <ReferenceList {store} ids={store.concept.referenceIds} /><button
            class="button"
            onclick={() => store.flagConcept()}>Flag ambiguity</button
          >{/if}
      {:else if store.view === 'source'}<h3>Read-only source context</h3>
        <p class="st-muted">
          Source edition {store.source.document.id} · media {store.data.asset.id}. Transcript and
          Research retain ownership of their records.
        </p>
        <ReferenceList {store} ids={store.scene.referenceIds} />
        <details class="st-details">
          <summary>Shots intersecting this editorial scene</summary
          >{#each store.data.shots.filter((s) => overlapMs(s, store.scene!) > 0) as shot}<p>
              {shot.id} · {timecode(shot.startMs)}–{timecode(shot.endMs)}
            </p>{/each}
        </details>
      {:else if store.view === 'related'}<h3>Scenes sharing topics</h3>
        {#each related as scene}<button
            class="st-related-scene"
            onclick={() => store.selectScene(scene.id)}
            ><strong>{String(scene.number).padStart(2, '0')} · {scene.title}</strong><span
              >{timecode(scene.startMs)}–{timecode(scene.endMs)}</span
            ></button
          >{:else}<p class="st-empty">
            No other scene shares the active topic associations.
          </p>{/each}
      {:else if store.view === 'opportunities'}<OpportunityPanel {store} />
      {:else if store.view === 'history'}<h3>Local scene revisions</h3>
        {#each store.data.revisions
          .filter((r) => r.sceneId === store.selection.sceneId)
          .toReversed() as r}<article class="st-record">
            <h4>Scene revision {r.revision}</h4>
            <p>{r.reason}</p>
            <dl>
              <dt>Before</dt>
              <dd>{timecode(r.before.startMs)}–{timecode(r.before.endMs)}</dd>
              <dt>After</dt>
              <dd>{timecode(r.after.startMs)}–{timecode(r.after.endMs)}</dd>
            </dl>
            <p>
              {r.affectedLinkIds.length} links flagged · {r.affectedOpportunityIds.length} potentially
              stale opportunities
            </p>
            <details class="st-details">
              <summary>Affected canonical IDs</summary
              >{#each [...r.affectedLinkIds, ...r.affectedOpportunityIds] as id}<code>{id}</code
                >{/each}
            </details>
            <p dir="auto">{r.notes}</p>
          </article>{:else}<p class="st-empty">
            No local boundary revisions for this scene.
          </p>{/each}<button
          class="button"
          disabled={!store.history.length}
          onclick={() => store.undo()}>Undo last local change</button
        >{/if}
    {:else}<div class="st-empty">
        <Icon name="scan" size={25} />
        <h3>No scene selected</h3>
        <p>Select a scene or use another fixture to explore its context.</p>
      </div>{/if}
  </div>
</section>
