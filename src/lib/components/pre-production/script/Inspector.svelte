<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { ChevronLeft, ChevronRight } from 'lucide-svelte';
  import { seconds, time, wordCount } from '$lib/script/integrity';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  let index = $derived(w.visible.findIndex((row) => row.b.id === w.block?.id));
  function move(delta: number) {
    const row = w.visible[index + delta];
    if (row) w.select(row.s.id, row.b.id);
  }
</script>

<Panel prefix="sc" title="Context Inspector" icon="layers">
  {#snippet actions()}<button
      aria-label="Previous visible block"
      disabled={index < 1}
      onclick={() => move(-1)}><ChevronLeft /></button
    ><small>{index + 1} / {w.visible.length}</small><button
      aria-label="Next visible block"
      disabled={index < 0 || index >= w.visible.length - 1}
      onclick={() => move(1)}><ChevronRight /></button
    >{/snippet}
  {#if w.block}{@const b = w.block}
    <dl>
      <div>
        <dt>Block ID</dt>
        <dd>{b.id}</dd>
      </div>
      <div>
        <dt>Type</dt>
        <dd>{b.type}</dd>
      </div>
      {#if w.lenses.sources}{#each b.links.filter((l) => l.target.startsWith('CL-') || l.target.startsWith('B-') || l.target.startsWith('Scene')) as l}<div
          >
            <dt>
              {l.relation === 'supports'
                ? 'Linked claim'
                : l.relation === 'narrative-link'
                  ? 'Linked beat'
                  : 'Linked scene'}
            </dt>
            <dd>
              <button class="sc-chip" onclick={() => w.open('Source record', l.target)}
                >{l.target}</button
              >
            </dd>
          </div>{/each}{/if}
      {#if w.lenses.reviews}<div>
          <dt>Editorial review</dt>
          <dd class="sc-status">{b.status}</dd>
        </div>{/if}{#if w.lenses.timing}<div>
          <dt>Delivery estimate</dt>
          <dd>{time(seconds(b, w.d))} · {wordCount(b.text)} words</dd>
        </div>{/if}
    </dl>
    {#if w.range}<small>Selected text · {b.text.slice(...w.range)}</small>{/if}
    <div class="sc-meaning">
      <strong>Evidence &amp; meaning</strong>{#if w.blockWarnings.length}<ul>
          {#each w.blockWarnings as msg}<li>{msg}</li>{/each}
        </ul>{:else}<p>
          {b.links.some((l) => l.relation === 'supports')
            ? 'Read the linked claim before changing its qualification.'
            : 'No local wording warning in this block.'}
        </p>{/if}{#each b.anchors as a}<button
          class="sc-chip"
          onclick={() => w.open('Review anchor', a.id)}>{a.kind} · {a.state}</button
        >{/each}
    </div>
    <div class="sc-two">
      <button onclick={() => w.open('Evidence links')}>Inspect source</button><button
        disabled={w.readOnly}
        onclick={() => w.open('Rewrite proposal')}>Propose rewrite</button
      ><button disabled={w.readOnly} onclick={() => w.open('Editorial review', b.id)}
        >Review block</button
      ><button disabled={w.readOnly} onclick={() => w.open('Handoff preview')}
        >Preview handoff</button
      ><button onclick={() => w.open('Comments', b.id)}>Comments</button><button
        disabled={w.readOnly}
        onclick={() => w.open('Link evidence')}>Link evidence</button
      >
    </div>
  {:else}<p>{w.section?.title ?? w.d.title}</p>
    <small>{w.section ? 'This section is empty.' : 'Add a section to start writing.'}</small><button
      disabled={w.readOnly}
      onclick={() => w.open(w.section ? 'Section actions' : 'Document context')}
      >{w.section ? 'Section actions' : 'Document context'}</button
    >{/if}
</Panel>
