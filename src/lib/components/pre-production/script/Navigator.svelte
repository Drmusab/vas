<script lang="ts">
  import { tick } from 'svelte';
  import { Plus, ChevronDown, MoreHorizontal } from 'lucide-svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { seconds, time } from '$lib/script/integrity';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  let expanded = $state<string[]>([]);
  async function jump(s: string, id = '') {
    w.resetFilters();
    w.select(s, id);
    await tick();
    if (w.block)
      document.getElementById('script-row-' + w.block.id)?.scrollIntoView({ block: 'nearest' });
  }
</script>

<aside class="sc-nav">
  <Panel prefix="sc" title="Script Navigator" icon="list">
    {#snippet actions()}<button
        aria-label="Add section"
        disabled={w.readOnly}
        onclick={() => w.open('Add section')}><Plus /></button
      >{/snippet}
    <div class="sc-nav-list">
      {#each w.d.sections as s (s.id)}
        <div class="sc-nav-row" class:chosen={s.id === w.section?.id}>
          <button
            class="sc-quiet"
            aria-expanded={expanded.includes(s.id)}
            aria-label={'Expand ' + s.title}
            onclick={() =>
              (expanded = expanded.includes(s.id)
                ? expanded.filter((i) => i !== s.id)
                : [...expanded, s.id])}><ChevronDown /></button
          ><button class="sc-nav-name" onclick={() => jump(s.id)}>{s.title}</button
          >{#if w.lenses.timing}<small
              >{time(s.blocks.reduce((sum, b) => sum + seconds(b, w.d), 0))}</small
            >{/if}<button
            class="sc-quiet"
            aria-label={'Section actions for ' + s.title}
            disabled={w.readOnly}
            onclick={() => {
              w.select(s.id);
              w.open('Section actions');
            }}><MoreHorizontal /></button
          >
        </div>
        {#if expanded.includes(s.id)}<div class="sc-subnav">
            {#each s.blocks as b}<button onclick={() => jump(s.id, b.id)}>{b.type} · {b.id}</button
              >{:else}<small>Empty section</small>{/each}
          </div>{/if}{/each}
    </div>
  </Panel>
  <Panel prefix="sc" title="Document Context" icon="folder" collapsible
    ><dl>
      {#each [['Format', w.d.context.format], ['Language', w.d.context.language], ['Revision', w.d.label], ['Linked beats', new Set(w.all.flatMap( (b) => b.links
                  .filter((l) => l.target.startsWith('B-'))
                  .map((l) => l.target) )).size]] as row}<div>
          <dt>{row[0]}</dt>
          <dd>{row[1]}</dd>
        </div>{/each}
    </dl>
    <button disabled={w.readOnly} onclick={() => w.open('Document context')}>Edit context</button
    ></Panel
  >
  <Panel prefix="sc" title="Revision History" icon="clock" collapsible
    ><strong class="sc-current">{w.d.label} · {w.readOnly ? 'read-only' : 'working'}</strong
    >{#each [...w.history].reverse() as r}<button
        class="sc-revision"
        onclick={() => w.open('Revision details', r.id)}
        ><b>v{r.draft.number}</b><span>{r.draft.label}</span><small>{r.created.slice(5, 10)}</small
        ></button
      >{/each}<button disabled={w.readOnly} onclick={() => w.open('Snapshot')}
      >Create snapshot</button
    ></Panel
  >
</aside>
