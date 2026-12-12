<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Still from '../key-moments/Still.svelte';
  import { clock, span } from '$lib/story-diagnostics/models';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w }: { w: DiagnosticsWorkspace } = $props();
  let anchor = $derived(w.r.catalog[w.f.context[w.contextSlot]]);
</script>

<Panel title="Evidence Theater" icon="film" detail={w.f.id}>
  <div class="sd-theater">
    <div>
      <div class="sd-frame">
        <Still index={w.data.id === 'vsa' ? -1 : 1} /><span
          >Representative still · fictional fixture</span
        >
      </div>
      <div class="sd-seek">
        <button
          aria-label="Seek back five seconds"
          onclick={() => (w.time = Math.max(0, w.time - 5000))}>−5s</button
        ><input
          aria-label="Mock source seek"
          type="range"
          min="0"
          max={w.r.asset.durationMs}
          step="1000"
          bind:value={w.time}
        /><button
          aria-label="Seek forward five seconds"
          onclick={() => (w.time = Math.min(w.r.asset.durationMs, w.time + 5000))}>+5s</button
        >
      </div>
      <small>{clock(w.time)} / {clock(w.r.asset.durationMs)} · mock seek · no source video</small>
    </div>
    <div class="sd-hypothesis">
      <h3>Diagnostic hypothesis</h3>
      <p>{w.f.explanation}</p>
      <span class="sd-badge">{w.f.classification}</span><small>{w.f.detectionBasis}</small>
      <h3>Source anchors</h3>
      <div class="sd-tags">
        {#each w.f.sourceAnchorIds.slice(0, 5) as id}<button onclick={() => w.open('anchor', id)}
            >{id}</button
          >{/each}
      </div>
    </div>
  </div>
  <div class="sd-context">
    {#each w.f.context as id, i}{@const s = w.r.catalog[id]}<button
        disabled={!s?.available}
        class:sd-active={w.contextSlot === i}
        class:sd-flagged={i === 1}
        onclick={() => {
          w.contextSlot = i;
          w.time = s?.range?.startMs ?? 0;
        }}
        ><b>{['Before', 'Flagged', 'After'][i]}</b><small
          >{s?.range ? span(s.range) : 'No interval'}</small
        ><span dir="auto"
          >{s?.available
            ? s.summary
            : id
              ? 'Source unavailable — inspect the missing anchor.'
              : 'No adjacent passage supplied.'}</span
        ></button
      >{/each}
  </div>
  <div class="sd-row">
    <button onclick={() => w.open('anchor', anchor?.id ?? '')}>Expand selected quote</button><button
      onclick={() => w.open('anchors')}>Inspect anchors</button
    ><button disabled={!w.p} onclick={() => w.open('diff')}>Preview repair diff</button>
  </div>
  <small>Source: {w.r.label}. Read-only source wording; local proposals appear separately.</small>
</Panel>
