<script lang="ts">
  import { tick } from 'svelte';
  import { Table2, MoreHorizontal, Columns3, Plus, Pencil, ArrowUpRight } from 'lucide-svelte';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  import { node, connected, type Node } from '$lib/blueprint/models';
  let { w }: { w: Workspace } = $props();
  let editId = $state(''),
    value = $state(''),
    editor = $state<HTMLInputElement>(),
    cols = $state(['Origin', 'Package', 'Deliverable', 'Review']);
  const colOptions = ['Origin', 'Package', 'Deliverable', 'Review'];
  const name = (s: string) =>
    s === 'Work packages' ? 'Work Package' : s === 'Deliverables' ? 'Deliverable' : 'Requirement';
  async function inline(n: Node) {
    w.select(n.id);
    editId = n.id;
    value = n.title;
    await tick();
    editor?.select();
  }
  function save() {
    if (
      w.change('Renamed ' + editId, (p) => {
        if (!value.trim()) throw Error('Enter a requirement title.');
        node(p, editId).title = value.trim();
      })
    ) {
      editId = '';
    }
  }
  function sort(key: string) {
    if (w.sort === key) w.desc = !w.desc;
    else {
      w.sort = key;
      w.desc = false;
    }
  }
</script>

<section class="bp-panel bp-matrix">
  <header>
    <h2><Table2 />{name(w.view)} Matrix</h2>
    <div class="bp-controls">
      <label class="bp-inline"
        >Sort<select aria-label="Matrix sort" bind:value={w.sort} onchange={() => (w.desc = false)}
          >{#each ['Record order', 'ID', 'Title', 'Review', 'Specification'] as s}<option
              >{s}</option
            >{/each}</select
        ></label
      >
      <details class="bp-pop">
        <summary aria-label="Visible columns"><Columns3 /></summary>
        <div>
          {#each colOptions as c}<label class="check"
              ><input type="checkbox" bind:group={cols} value={c} />{c}</label
            >{/each}
        </div>
      </details>
      <button
        aria-label="Add matrix record"
        onclick={() =>
          w.open(
            w.view === 'Deliverables'
              ? 'Add deliverable'
              : w.view === 'Work packages'
                ? 'Add work package'
                : 'Add requirement',
            '',
          )}><Plus /></button
      >
    </div>
  </header>
  <div class="bp-table-wrap">
    <table>
      <caption class="sr-only"
        >Production requirements, specifications and relationships. Select an ID to inspect. Double
        click a title or press F2 to rename.</caption
      ><thead
        ><tr
          >{#if w.view === 'Requirements'}<th
              ><input
                aria-label="Mark visible requirements"
                type="checkbox"
                checked={!!w.rows.length && w.rows.every((n) => w.marks.includes(n.id))}
                onchange={(e) => {
                  const ids = w.rows.map((n) => n.id);
                  w.marks = e.currentTarget.checked
                    ? [...new Set([...w.marks, ...ids])]
                    : w.marks.filter((id) => !ids.includes(id));
                }}
              /></th
            >{/if}<th><button onclick={() => sort('ID')}>ID</button></th><th
            ><button onclick={() => sort('Title')}>{name(w.view)}</button></th
          >{#each colOptions.filter((c) => cols.includes(c)) as c}<th>{c}</th>{/each}<th
            ><button onclick={() => sort('Specification')}>Specification</button></th
          ><th><span class="sr-only">Actions</span></th></tr
        ></thead
      ><tbody>
        {#each w.rows as n (n.id)}<tr data-record={n.id} class:selected={n.id === w.id}
            >{#if w.view === 'Requirements'}<td
                ><input
                  type="checkbox"
                  aria-label={'Mark ' + n.id}
                  value={n.id}
                  bind:group={w.marks}
                /></td
              >{/if}
            <td
              ><button class="id" aria-label={'Select ' + n.id} onclick={() => w.select(n.id)}
                >{n.id}</button
              ></td
            ><td class="bp-title-cell"
              >{#if editId === n.id}<form
                  onsubmit={(e) => {
                    e.preventDefault();
                    save();
                  }}
                >
                  <input
                    aria-label="Inline title"
                    bind:this={editor}
                    bind:value
                    onkeydown={(e) => {
                      if (e.key === 'Escape') editId = '';
                    }}
                  /><button aria-label="Save title">✓</button>
                </form>{:else}<button
                  class="bp-text"
                  title={n.title}
                  onclick={() => w.select(n.id)}
                  ondblclick={() => inline(n)}
                  onkeydown={(e) => {
                    if (e.key === 'F2') void inline(n);
                  }}>{n.title}</button
                >{/if}</td
            >
            {#each colOptions.filter((c) => cols.includes(c)) as c}<td
                >{#if c === 'Origin'}{n.kind === 'Requirement'
                    ? n.origins
                        .map((o) => (o.kind === 'manual' ? 'Manual' : o.source.split('|')[1]))
                        .join(' / ') || 'Missing'
                    : n.kind === 'Deliverable'
                      ? n.output
                      : 'Package scope'}
                {:else if c === 'Package'}{(n.kind === 'Requirement'
                    ? connected(w.plan, n.id, 'Assignment')
                    : n.kind === 'Deliverable'
                      ? connected(w.plan, n.id, 'Ownership', true)
                      : [n.id]
                  ).join(' · ') || 'Unassigned'}
                {:else if c === 'Deliverable'}{(n.kind === 'Deliverable'
                    ? [n.id]
                    : connected(
                        w.plan,
                        n.id,
                        n.kind === 'Requirement' ? 'Satisfaction' : 'Ownership',
                      )
                  ).join(' · ') || 'Unlinked'}
                {:else}<small>{n.review}</small
                  >{#if n.kind === 'Requirement' && n.life !== 'Active'}<small>{n.life}</small
                    >{/if}{/if}</td
              >{/each}
            <td
              ><span
                class="bp-chip"
                class:good={w.report.specification(n) === 'Complete'}
                class:warn={w.report.specification(n) !== 'Complete'}
                >{w.report.specification(n)}</span
              ></td
            ><td
              ><button
                aria-label={'Actions for ' + n.id}
                onclick={() => {
                  w.select(n.id);
                  w.open('Record actions', n.id);
                }}><MoreHorizontal /></button
              ></td
            ></tr
          >
        {:else}<tr
            ><td colspan="9" class="bp-empty"
              >{w.scoped.length
                ? 'No records match this filter.'
                : 'No records in this collection.'}<button
                onclick={() => {
                  if (w.scoped.length) {
                    w.search = '';
                    w.filter = 'All requirements';
                  } else
                    w.open(
                      w.view === 'Deliverables'
                        ? 'Add deliverable'
                        : w.view === 'Work packages'
                          ? 'Add work package'
                          : 'Add requirement',
                      '',
                    );
                }}>{w.scoped.length ? 'Clear filters' : 'Create first record'}</button
              ></td
            ></tr
          >{/each}
      </tbody>
    </table>
  </div>
  <footer>
    <small>{w.rows.length} of {w.scoped.length} records</small><span class="grow"
    ></span>{#if w.marks.length}<button onclick={() => w.open('Bulk actions')}
        >Bulk actions ({w.marks.length})</button
      >{/if}<button disabled={!w.selected} onclick={() => w.open('Edit record')}
      ><Pencil />Edit</button
    ><button disabled={!w.selected} onclick={() => w.open('Inspector')}
      ><ArrowUpRight />Inspect</button
    >
  </footer>
</section>
