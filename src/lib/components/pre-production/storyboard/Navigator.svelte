<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { Plus, MoreHorizontal, ChevronDown } from 'lucide-svelte';
  import { clock } from '$lib/storyboard/models';
  import { status } from '$lib/storyboard/planning';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import Frame from './Frame.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  let expanded = $state<string[]>([]);
</script>

<Panel prefix="sb" title="Scene Navigator" icon="list"
  >{#snippet actions()}<button aria-label="Add sequence" onclick={() => w.open('Add sequence')}
      ><Plus /></button
    >{/snippet}
  <div class="sb-scenes">
    {#each w.b.sequences as s, i (s.id)}{@const p = s.panels[0]}{@const flags =
        w.openWarnings.filter((x) => s.panels.some((p) => p.id === x.panel)).length}
      <div class="sb-seq" class:chosen={w.seqId === s.id}>
        <button
          class="sb-seq-pick"
          aria-label={'Select sequence ' + s.title}
          onclick={() => {
            w.resetFilters();
            w.selectSeq(s.id);
          }}
          ><Frame
            reference={w.b.refs.find((r) => r.id === p?.asset)}
            label={s.title}
            url={w.urls[p?.asset ?? '']}
          /><span
            ><b><i>S{String(i + 1).padStart(2, '0')}</i> {s.title}</b><small
              >{s.panels.length} frames · {clock(
                s.panels.reduce((n, p) => n + p.duration, 0),
              )}</small
            ></span
          ></button
        >
        <div class="sb-seq-meta">
          <small
            >{!p
              ? 'Empty'
              : s.panels.every((p) => status(p, w.sources) === 'Approved')
                ? 'Approved'
                : 'In progress'}{flags ? ' · ' + flags + ' flags' : ''}</small
          ><button
            aria-label={'Expand ' + s.title}
            aria-expanded={expanded.includes(s.id)}
            onclick={() =>
              (expanded = expanded.includes(s.id)
                ? expanded.filter((x) => x !== s.id)
                : [...expanded, s.id])}><ChevronDown /></button
          ><button
            aria-label={'Sequence actions for ' + s.title}
            onclick={() => {
              w.selectSeq(s.id);
              w.open('Sequence settings');
            }}><MoreHorizontal /></button
          >
        </div>
      </div>
      {#if expanded.includes(s.id)}{#each s.panels as item}<button
            class="sb-subrow"
            onclick={() => {
              w.resetFilters();
              w.select(item.id);
            }}>{item.id} · {item.title}</button
          >{/each}{/if}
    {:else}<p>Add a planning sequence to start the board.</p>{/each}
  </div></Panel
>
<Panel prefix="sb" title="Storyboard overview" icon="layers" collapsible
  ><dl>
    <div>
      <dt>Planned runtime</dt>
      <dd>{clock(w.total)}</dd>
    </div>
    <div>
      <dt>Shot groups</dt>
      <dd>{new Set(w.panels.map((p) => p.shot)).size}</dd>
    </div>
    <div>
      <dt>Moment links</dt>
      <dd>{new Set(w.panels.flatMap((p) => p.moments)).size}</dd>
    </div>
    <div>
      <dt>Open warnings</dt>
      <dd>{w.openWarnings.length}</dd>
    </div>
  </dl>
  <button onclick={() => w.open('Visual coverage')}>Inspect coverage</button></Panel
>
