<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Still from '../key-moments/Still.svelte';
  import { textDiff } from '$lib/compare-versions/compare';
  import { textOf, span, clock, type Unit } from '$lib/compare-versions/models';
  import type { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  let { w }: { w: CompareWorkspace } = $props();
  let diff = $derived(textDiff(textOf(w.left), textOf(w.right), w.granularity));
  function pick(u: Unit, side: 'left' | 'right') {
    const c = w.all.find((c) => c[side].includes(u.id));
    if (c) w.jump(c);
    else w.open('Unchanged unit', u.id);
  }
</script>

{#snippet rail()}
  <div class="cv-rail-controls">
    <select aria-label="Rail grouping" bind:value={w.railMode}
      ><option>Beat</option><option>Chapter</option></select
    ><select aria-label="Rail change type" bind:value={w.railFilter}
      >{#each ['All', 'Moved', 'Added', 'Removed', 'Modified', 'Split', 'Merged', 'Unresolved'] as kind}<option
          >{kind}</option
        >{/each}</select
    >
  </div>
  {#each [w.a, w.b] as v, i}{@const side = i === 0 ? 'left' : 'right'}
    <div class="cv-rail-row">
      <b>{i === 0 ? 'A' : 'B'}</b>
      <div class="cv-rail-track">
        {#each v.units as u, index}{@const hits = w.all.filter((c) =>
            c[side].includes(u.id),
          )}{#if w.railFilter === 'All' || hits.some((c) => c.kind === w.railFilter)}{#if w.railMode === 'Chapter' && (index === 0 || v.units[index - 1].chapter !== u.chapter)}<strong
                >{u.chapter}</strong
              >{/if}<button
              class:chosen={w.change?.[side].includes(u.id)}
              data-kind={hits[0]?.kind}
              aria-label={'Select ' + side + ' ' + u.id}
              onclick={() => pick(u, side)}
              ><small>{String(index + 1).padStart(2, '0')}</small>{u.title}</button
            >{/if}{/each}
      </div>
    </div>{/each}
{/snippet}
<div class="cv-center">
  <Panel prefix="cv" title="Version Comparison Canvas" icon="board">
    {#snippet actions()}<button
        aria-label="Previous change"
        disabled={!w.rows.length}
        onclick={() => w.move(-1)}>‹</button
      ><small>{w.change ? w.rows.indexOf(w.change) + 1 : 0} / {w.rows.length}</small><button
        aria-label="Next change"
        disabled={!w.rows.length}
        onclick={() => w.move(1)}>›</button
      >{/snippet}
    {#if w.change}<div class="cv-canvas-meta">
        <strong>{w.left[0]?.title ?? w.right[0]?.title ?? 'Narrative unit'}</strong><span
          >{w.verdict(w.change)} · {w.change.layer}</span
        >
      </div>{/if}
    <div class="cv-modes">
      {#each ['Split view', 'Unified diff', 'Structural', 'Text focus'] as m}<button
          class:active={w.mode === m}
          aria-pressed={w.mode === m}
          onclick={() => (w.mode = m)}>{m}</button
        >{/each}
    </div>
    {#if !w.change}<div class="cv-empty">
        <strong
          >{w.all.length
            ? 'No changes match these filters.'
            : 'These snapshots have identical editorial content.'}</strong
        >{#if w.all.length}<button onclick={() => w.reset()}>Clear filters</button>{/if}
      </div>
    {:else if w.mode === 'Structural'}{@render rail()}
      <p>{w.group?.reason}</p>
    {:else}
      {#if w.mode === 'Unified diff'}<article class="cv-unified">
          <small>Aligned excerpt · {w.change.left.join(', ')} → {w.change.right.join(', ')}</small>
          <p dir="auto">
            {#each diff as f}{#if f.type === 'removed'}<del>{f.text}</del
                >{:else if f.type === 'added'}<ins>{f.text}</ins>{:else}{f.text}{/if}{/each}
          </p>
        </article>
      {:else}<div class="cv-split">
          {#each [w.left, w.right] as units, i}<article class:candidate={i === 1}>
              <header>
                <span
                  >{i === 0 ? w.sideA : w.sideB}{#if !w.blind}
                    · {(i === 0 ? w.a : w.b).label.split(' · ')[0]}{/if}</span
                ><b>{units.map((u) => u.id).join(' + ') || 'Unmatched'}</b>
              </header>
              {#if units.length}<small>{units.map((u) => u.title).join(' + ')}</small>
                {#if w.mode === 'Split view'}<div class="cv-still">
                    <Still index={units[0].still} label="Representative editorial still" /><span
                      >{units[0].still < 0 ? 'Transcript only' : 'Illustrative still'}</span
                    >
                  </div>
                  <small>Source {span(units[0].source)} · Planned {clock(units[0].planned)}</small
                  >{/if}
                {#if units[0].refs.some((r) => r.id === 'claim')}<button
                    class="cv-claim"
                    onclick={() =>
                      w.open(
                        'Reference details',
                        units[0].refs.find((r) => r.id === 'claim')!.target,
                      )}>↗ {units[0].refs.find((r) => r.id === 'claim')!.target}</button
                  >{/if}
                <p dir="auto">
                  {#each diff.filter( (f) => (i === 0 ? f.type !== 'added' : f.type !== 'removed') ) as f}{#if f.type === 'removed'}<del
                        >{f.text}</del
                      >{:else if f.type === 'added'}<ins>{f.text}</ins>{:else}{f.text}{/if}{/each}
                </p>
              {:else}<p>No corresponding unit in this snapshot.</p>{/if}
            </article>{/each}
        </div>{/if}
      <div class="cv-legend">
        <span><ins>+ Added</ins></span><span><del>− Removed</del></span><span>↔ Movement</span
        ><select aria-label="Diff detail" bind:value={w.granularity}
          ><option>Words</option><option>Sentences</option><option>Paragraphs</option></select
        >
      </div>{/if}
  </Panel>
  <Panel
    prefix="cv"
    title="Narrative Change Rail"
    icon="timeline"
    detail="Source order → candidate order"
    >{@render rail()}
    {#if w.change}<div class="cv-caption">
        <span class="cv-chip" data-kind={w.change.kind}>{w.change.kind}</span>{w.change
          .summary}<button onclick={() => w.open('Entity alignment')}>Alignment ↗</button>
      </div>{/if}</Panel
  >
</div>
