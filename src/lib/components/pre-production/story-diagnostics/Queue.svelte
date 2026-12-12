<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Still from '../key-moments/Still.svelte';
  import { freshness } from '$lib/story-diagnostics/rules';
  import { display } from '$lib/story-diagnostics/models';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w }: { w: DiagnosticsWorkspace } = $props();
  function move(e: KeyboardEvent, index: number) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? w.rows.length - 1
          : Math.min(w.rows.length - 1, Math.max(0, index + (e.key === 'ArrowDown' ? 1 : -1)));
    w.choose(w.rows[next].id);
    (e.currentTarget as HTMLElement)
      .closest('ol')
      ?.querySelectorAll<HTMLButtonElement>('.sd-finding')
      .item(next)
      ?.focus();
  }
</script>

<Panel
  title="Diagnosis Queue"
  icon="clipboard"
  detail={w.rows.length + ' of ' + w.data.findings.length + ' findings'}
>
  <div class="sd-sort">
    <select aria-label="Sort findings" bind:value={w.filters.sort}
      >{#each ['Priority', 'Evidence strength', 'Dependency impact', 'Last review'] as s}<option
          >{s}</option
        >{/each}</select
    ><button onclick={() => w.open('policy')}>Ranking policy</button>
  </div>
  <ol class="sd-queue">
    {#each w.rows as f, i}<li>
        <button
          class="sd-finding"
          class:sd-selected={w.selected === f.id}
          aria-pressed={w.selected === f.id}
          onclick={() => w.choose(f.id)}
          onkeydown={(e) => move(e, i)}
        >
          <span class="sd-number">{String(i + 1).padStart(2, '0')}</span><span class="sd-thumb"
            ><Still index={f.still} /></span
          ><span class="sd-finding-copy"
            ><strong>{f.title}</strong><small
              >{f.id} · {f.affectedBeatIds[0]} · {f.affectedSceneIds[0]}</small
            ><span class="sd-tags"
              ><span class="sd-badge" data-tone={f.severity}>{f.severity}</span><span
                class="sd-badge">{display(f.status)}</span
              >{#if freshness(w.data, f) !== 'current'}<span class="sd-badge" data-tone="medium"
                  >{freshness(w.data, f)}</span
                >{/if}</span
            ></span
          ></button
        >
      </li>{/each}
  </ol>
  {#if !w.rows.length}<div class="sd-empty">
      No findings match these filters. <button
        onclick={() => {
          w.filters.query = '';
          w.filters.category = 'All';
          w.filters.status = 'All';
          w.filters.severity = 'All';
          w.filters.basis = 'All';
          w.filters.freshness = 'All';
        }}>Reset filters</button
      >
    </div>{/if}
  <small
    >Arrow keys move selection. Evidence strength describes support for a diagnosis, not narrative
    quality.</small
  >
</Panel>
