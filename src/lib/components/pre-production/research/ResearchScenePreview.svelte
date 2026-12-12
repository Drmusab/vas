<script lang="ts">
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  let { store }: { store: ResearchStore } = $props();
  const elements = [
    'Documentary scene',
    'Graphic',
    'Chart',
    'Source document',
    'Interview excerpt',
    'Video clip',
    'Screen recording',
    'Narration block',
  ];
  let findingId = $state('');
  let element = $state('Graphic');
  let preview = $state<{
    projectId: string;
    findingId: string;
    revision: number;
    element: string;
  } | null>(null);
  let finding = $derived(
    store.findings.find((item) => item.id === (findingId || store.findings[0]?.id)),
  );
  let proposedFinding = $derived(store.findings.find((item) => item.id === preview?.findingId));
  let traces = $derived(
    proposedFinding ? proposedFinding.claimIds.flatMap((id) => store.lineage(id)) : [],
  );
  let sourceIds = $derived([
    ...new Set(traces.flatMap((trace) => (trace.source ? [trace.source.id] : []))),
  ]);
  $effect(() => {
    if (preview && preview.projectId !== store.projectId) {
      preview = null;
      findingId = '';
    }
  });
  function save() {
    if (!preview || !proposedFinding) return;
    const text = `${preview.element}: ${proposedFinding.summary}\nFinding: ${proposedFinding.id} revision ${preview.revision}; review: ${proposedFinding.reviewStatus}.\n${traces.map((trace) => `${trace.source?.title} / snapshot ${trace.snapshot?.version} / ${trace.span?.locator} / ${trace.link.relation}: ${trace.span?.text}`).join('\n')}\nRights and asset availability: unverified. Local concept only; no production content was changed.`;
    store.addNote(`Scene concept — ${preview.element}`, text, sourceIds);
  }
</script>

<div class="scene-preview">
  <h3>Evidence-to-Scene planner</h3>
  <p class="research-muted">
    Map a finding to a local production concept with its review status and source basis.
  </p>
  <div class="research-form">
    <label
      >Finding<select
        aria-label="Scene concept finding"
        value={finding?.id ?? ''}
        onchange={(event) => (findingId = event.currentTarget.value)}
        >{#each store.findings as item (item.id)}<option value={item.id}
            >{item.title} · {item.reviewStatus}</option
          >{/each}</select
      ></label
    >
    <label
      >Production element<select aria-label="Scene production element" bind:value={element}
        >{#each elements as item (item)}<option>{item}</option>{/each}</select
      ></label
    >
    <button
      class="button"
      disabled={!finding}
      onclick={() => {
        if (finding)
          preview = {
            projectId: store.projectId,
            findingId: finding.id,
            revision: finding.revision,
            element,
          };
      }}>Preview scene concept</button
    >
  </div>
  {#if preview && proposedFinding}
    <article class="research-record concept">
      <span class="tag">LOCAL TEMPLATE · {preview.element}</span>
      <h4>{proposedFinding.title}</h4>
      <p>{proposedFinding.summary}</p>
      <span class="research-status {proposedFinding.reviewStatus}"
        >{proposedFinding.reviewStatus} · finding revision {preview.revision}</span
      >
      {#each traces as trace (trace.link.id)}
        <p class="research-provenance">
          {trace.source?.title} · snapshot {trace.snapshot?.version} · {trace.span?.locator}<br
          />{trace.link.relation} · {trace.link.reviewStatus}<br />“{trace.span?.text}”
        </p>
      {/each}
      <p class="research-muted">
        Rights and asset availability: unverified. Quotations are illustrative fixture text.
      </p>
      <button class="button" onclick={save}>Save concept as research note</button>
    </article>
  {/if}
</div>

<style>
  .scene-preview {
    margin-top: 18px;
    border-top: 1px solid var(--border);
    padding-top: 15px;
  }
  .scene-preview h3 {
    margin-bottom: 7px;
  }
  .scene-preview > p {
    font-size: 11px;
    line-height: 1.7;
    margin-bottom: 12px;
  }
  .concept {
    margin-top: 12px;
  }
  .concept h4 {
    margin-top: 10px;
    font-size: 12px;
  }
</style>
