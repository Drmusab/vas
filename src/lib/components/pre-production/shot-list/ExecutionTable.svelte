<script lang="ts">
  import { tick } from 'svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Lens from './Lens.svelte';
  import {
    ListChecks,
    Layers,
    ScanLine,
    Activity,
    SlidersHorizontal,
    Plus,
    ArrowUp,
    ArrowDown,
    Copy,
    Trash2,
    ArrowUpRight,
    Pencil,
  } from 'lucide-svelte';
  import { columns, type Workspace, type Column } from '$lib/shot-list/workspace.svelte';
  import { clock, priority, type Shot } from '$lib/shot-list/models';
  import { touch, validateShot } from '$lib/shot-list/commands';
  let { w, rows, states }: { w: Workspace; rows: Shot[]; states: Map<string, string> } = $props();
  let inline = $state(''),
    value = $state('');
  let editor = $state<HTMLInputElement>();
  let editingCell: HTMLElement | null;
  async function finishInline() {
    inline = '';
    await tick();
    editingCell?.querySelector('button')?.focus();
  }
  function commit(s: Shot, key: Column) {
    if (
      w.change((p) => {
        const item = p.shots.find((x) => x.id === s.id)!;
        if (key === 'Description') item.description = value.trim();
        if (key === 'Duration') item.ms = Number(value) * 1000;
        validateShot(p, item);
        touch(p, item);
      })
    ) {
      void finishInline();
    }
  }
  function sort(c: string) {
    if (w.sort === c) w.desc = !w.desc;
    else {
      w.sort = c;
      w.desc = false;
    }
  }
  async function edit(s: Shot, c: Column, trigger: HTMLButtonElement) {
    editingCell = trigger.parentElement;
    w.select(s.id);
    inline = s.id + c;
    value = c === 'Duration' ? String(s.ms / 1000) : s.description;
    await tick();
    editor?.focus();
    editor?.select();
  }
</script>

<Panel prefix="sl" title="Execution Shot Table" icon="list">
  {#snippet actions()}<div class="sl-views">
      {#each [['Table', ListChecks], ['Setup groups', Layers], ['Coverage', ScanLine], ['Readiness', Activity]] as entry}{@const I =
          entry[1] as typeof Layers}<button
          class:active={w.view === entry[0]}
          onclick={() => (w.view = String(entry[0]))}><I />{entry[0]}</button
        >{/each}
    </div>{/snippet}
  {#if w.view === 'Table'}
    <div class="sl-table-scroll">
      <table class="sl-table">
        <caption class="sr-only"
          >Shot specifications in {w.scene || 'all scenes'}. Select a shot to inspect it. Alt and
          arrow keys move it in story order.</caption
        >
        <thead
          ><tr
            ><th
              ><input
                aria-label="Mark visible shots"
                type="checkbox"
                checked={rows.length > 0 && rows.every((s) => w.marked.includes(s.id))}
                onchange={(e) => {
                  const ids = rows.map((s) => s.id);
                  w.marked = e.currentTarget.checked
                    ? [...new Set([...w.marked, ...ids])]
                    : w.marked.filter((id) => !ids.includes(id));
                }}
              /></th
            >
            {#each columns.filter((c) => w.visibleCols.includes(c)) as c}<th
                class:description={c === 'Description'}
                >{#if ['Shot ID', 'Order', 'Priority', 'Method', 'Setup', 'Duration', 'Status'].includes(c)}<button
                    title={'Sort by ' + c}
                    onclick={() => sort(c === 'Order' ? 'Story order' : c)}
                    >{c === 'Status' ? 'Readiness' : c}{w.sort ===
                    (c === 'Order' ? 'Story order' : c)
                      ? w.desc
                        ? ' ↓'
                        : ' ↑'
                      : ''}</button
                  >{:else}{c}{/if}</th
              >{/each}</tr
          ></thead
        >
        <tbody
          >{#each rows as s (s.id)}<tr
              class:selected={w.id === s.id}
              data-shot={s.id}
              ondragover={(e) => e.preventDefault()}
              ondrop={(e) => {
                e.preventDefault();
                w.drop(s.id);
              }}
            >
              <td
                ><input
                  type="checkbox"
                  aria-label={'Mark ' + s.id}
                  checked={w.marked.includes(s.id)}
                  onchange={() => w.mark(s.id)}
                /></td
              >
              {#each columns.filter((c) => w.visibleCols.includes(c)) as c}<td
                  class:description={c === 'Description'}
                >
                  {#if c === 'Shot ID'}<button
                      class="sl-id"
                      aria-label={'Select ' + s.id}
                      draggable="true"
                      ondragstart={(e) => {
                        w.drag = s.id;
                        e.dataTransfer?.setData('text/plain', s.id);
                      }}
                      ondragend={() => (w.drag = '')}
                      onclick={() => w.select(s.id)}
                      onkeydown={(e) => {
                        if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                          e.preventDefault();
                          w.shift(s.id, e.key === 'ArrowUp' ? -1 : 1);
                        }
                      }}>{s.id}</button
                    >
                  {:else if c === 'Scene'}{s.scene}
                  {:else if c === 'Order'}{String(w.positions.get(s.id)).padStart(2, '0')}
                  {:else if c === 'Description' || c === 'Duration'}{#if inline === s.id + c}<form
                        onsubmit={(e) => {
                          e.preventDefault();
                          commit(s, c);
                        }}
                      >
                        <input
                          aria-label={'Inline ' + c}
                          bind:this={editor}
                          bind:value
                          onkeydown={(e) => {
                            if (e.key === 'Escape') void finishInline();
                          }}
                        /><button aria-label={'Save ' + c}>✓</button>
                      </form>{:else}<button
                        class="sl-cell"
                        title={'Double-click to edit ' + c.toLowerCase()}
                        onclick={() => w.select(s.id)}
                        ondblclick={(e) => edit(s, c, e.currentTarget)}
                        onkeydown={(e) => {
                          if (e.key === 'F2') void edit(s, c, e.currentTarget);
                        }}>{c === 'Duration' ? clock(s.ms) : s.description}</button
                      >{/if}
                  {:else if c === 'Priority'}<button
                      class="sl-chip"
                      class:gold={s.priority === priority[0]}
                      onclick={() => {
                        w.select(s.id);
                        w.open('Priority');
                      }}>{s.priority}</button
                    >
                  {:else if c === 'Method'}<button
                      class="sl-cell"
                      onclick={() => {
                        w.select(s.id);
                        w.open('Execution routes');
                      }}>{s.spec.kind}</button
                    >
                  {:else if c === 'Type'}{s.type}
                  {:else if c === 'Setup'}<span title={s.setup}>{s.setup || 'Unassigned'}</span>
                  {:else if c === 'Assets'}<span
                      class:good={s.requirements.find((r) => r.kind === 'Asset')?.state ===
                        'Available'}
                      >{s.requirements.find((r) => r.kind === 'Asset')?.state ?? 'Unknown'}</span
                    >
                  {:else if c === 'Status'}<button
                      class="sl-chip"
                      class:good={states.get(s.id) === 'Ready'}
                      class:danger={states.get(s.id) === 'Blocked'}
                      onclick={() => {
                        w.select(s.id);
                        w.open('Shot review');
                      }}>{states.get(s.id)}</button
                    >
                  {:else}<button
                      aria-label={'Preview handoff for ' + s.id}
                      onclick={() => {
                        w.select(s.id);
                        w.marked = [s.id];
                        w.open('Handoff preview');
                      }}><ArrowUpRight /></button
                    >{/if}</td
                >{/each}</tr
            >{:else}<tr
              ><td colspan={columns.length + 1}
                ><div class="sl-empty">
                  {w.plan.shots.length ? 'No matching shots' : 'This shot plan is empty.'}<button
                    onclick={() => {
                      if (rows.length === 0 && w.plan.shots.length) {
                        w.reset();
                        w.chooseScene('');
                      } else w.open('Add shot');
                    }}>{w.plan.shots.length ? 'Show all shots' : 'Create first shot'}</button
                  >
                </div></td
              ></tr
            >{/each}</tbody
        >
      </table>
    </div>
    <div class="sl-table-foot">
      <span>{rows.length} shots · {clock(rows.reduce((n, s) => n + s.ms, 0))} screen</span><span
        class="grow"
      ></span><button onclick={() => w.open('Columns')} aria-label="Visible columns"
        ><SlidersHorizontal /></button
      ><button disabled={!w.marked.length} onclick={() => w.open('Bulk edit')}
        >Bulk edit {w.marked.length || ''}</button
      ><button aria-label="Move earlier" disabled={!w.selected} onclick={() => w.shift(w.id, -1)}
        ><ArrowUp /></button
      ><button aria-label="Move later" disabled={!w.selected} onclick={() => w.shift(w.id, 1)}
        ><ArrowDown /></button
      ><button
        aria-label="Edit selected shot"
        disabled={!w.selected}
        onclick={() => w.open('Shot specification')}><Pencil /></button
      ><button aria-label="Duplicate selected shot" disabled={!w.selected} onclick={() => w.copy()}
        ><Copy /></button
      ><button
        aria-label="Remove selected shot"
        disabled={!w.selected}
        onclick={() => w.open('Removal impact')}><Trash2 /></button
      ><button onclick={() => w.open('Add shot')}><Plus />Shot</button>
    </div>
  {:else}{@render alternate()}{/if}</Panel
>
{#snippet alternate()}<Lens {w} lens={w.view} />{/snippet}
