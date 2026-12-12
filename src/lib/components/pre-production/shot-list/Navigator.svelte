<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Frame from '../storyboard/Frame.svelte';
  import { clock } from '$lib/shot-list/models';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  let { w }: { w: Workspace } = $props();
  let scSearch = $state(''),
    expand = $state('');
</script>

<Panel prefix="sl" title="Scene / Sequence Navigator" icon="layers"
  ><input
    class="sl-sc-search"
    placeholder="Find a scene…"
    aria-label="Search scenes"
    bind:value={scSearch}
  /><button class="sl-all" class:active={!w.scene} onclick={() => w.chooseScene('')}
    >All scenes <small>{w.plan.shots.length} shots</small></button
  >{#each w.plan.scenes.filter((s) => (s.id + s.title)
      .toLowerCase()
      .includes(scSearch.toLowerCase())) as sc}{@const group = w.plan.shots.filter(
      (s) => s.scene === sc.id,
    )}
    <div class="sl-scene" class:chosen={w.scene === sc.id}>
      <button aria-label={'Select scene ' + sc.id} onclick={() => w.chooseScene(sc.id)}
        ><Frame reference={sc.image} label={sc.title} /><span
          ><b>{sc.id} · {sc.title}</b><small
            >{group.length} shots · {clock(group.reduce((n, s) => n + s.ms, 0))}</small
          ></span
        ></button
      ><button
        class="sl-expand"
        aria-label={'Expand scene ' + sc.id}
        aria-expanded={expand === sc.id}
        onclick={() => (expand = expand === sc.id ? '' : sc.id)}><ChevronRight /></button
      >
    </div>
    {#if expand === sc.id}<div class="sl-inset">
        <p>{group.filter((s) => s.review === 'Approved').length} approved · {sc.upstream}</p>
        <small
          >{group.filter((s) => w.checks.get(s.id)?.state === 'Blocked').length} blocked · {w.required.filter(
            (c) => c.record.scene === sc.id && c.state === 'Covered',
          ).length}/{w.required.filter((c) => c.record.scene === sc.id).length} required items covered</small
        >
        <button
          onclick={() => {
            w.chooseScene(sc.id);
            w.open('Coverage contract');
          }}>Inspect coverage</button
        >
      </div>{/if}{/each}</Panel
>
