<script lang="ts">
  import { tick } from 'svelte';
  import {
    Mic,
    Type,
    MessageSquare,
    NotebookPen,
    GripVertical,
    MoreHorizontal,
    Link2,
    Clock3,
    Undo2,
    Redo2,
    Plus,
    PenLine,
  } from 'lucide-svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { seconds, time, wordCount } from '$lib/script/integrity';
  import type { Block } from '$lib/script/models';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  let pages = $state<HTMLDivElement>();
  let project = $derived(w.d.project);
  $effect(() => {
    const selected = w.blockId;
    if (!selected || !project || !pages) return;
    // Scroll only the block list so switching documents keeps the shell in place.
    const row = document.getElementById('script-row-' + selected);
    if (!row || !pages.contains(row)) return;
    const bounds = pages.getBoundingClientRect();
    const target = row.getBoundingClientRect();
    if (target.top < bounds.top || target.height > bounds.height)
      pages.scrollTop += target.top - bounds.top;
    else if (target.bottom > bounds.bottom) pages.scrollTop += target.bottom - bounds.bottom;
  });
  function begin(sid: string, b: Block) {
    w.select(sid, b.id);
    if (!w.readOnly) {
      w.editing = b.id;
    }
  }
  function focusEditor(el: HTMLTextAreaElement) {
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
    point(el);
  }
  function point(el: HTMLTextAreaElement) {
    const b = w.block;
    if (b)
      w.cursor = {
        id: b.id,
        revision: b.textRevision,
        start: el.selectionStart,
        end: el.selectionEnd,
      };
  }
  function spans(b: Block) {
    const parts: { text: string; id: string }[] = [];
    let i = 0;
    for (const a of [...b.anchors].sort((x, y) => x.start - y.start)) {
      if (
        a.state !== 'valid' ||
        a.textRevision !== b.textRevision ||
        a.start < i ||
        b.text.slice(a.start, a.end) !== a.expected
      )
        continue;
      parts.push({ text: b.text.slice(i, a.start), id: '' }, { text: a.expected, id: a.id });
      i = a.end;
    }
    parts.push({ text: b.text.slice(i), id: '' });
    return parts;
  }
  function navigate(e: KeyboardEvent, id: string) {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const i = w.visible.findIndex((r) => r.b.id === id),
      r = w.visible[i + (e.key === 'ArrowUp' ? -1 : 1)];
    if (r) {
      e.preventDefault();
      w.select(r.s.id, r.b.id);
      document.getElementById('script-text-' + r.b.id)?.focus();
    }
  }
</script>

<section class="sc-canvas">
  <Panel prefix="sc" icon="file" title="Main Writing Canvas">
    {#snippet actions()}<span class="sc-session-tag"
        >{w.readOnly
          ? 'Read-only · locked'
          : w.dirty
            ? 'Edited · session only'
            : 'Session draft'}</span
      >{/snippet}
    <div class="sc-canvas-bar">
      <b>{w.d.label}</b><span>{w.d.sections.length} sections</span>{#if w.lenses.timing}<span
          ><Clock3 />Est. {time(w.total)}</span
        >{/if}
      <div class="sc-grow"></div>
      <button
        aria-label="Undo script edit"
        disabled={w.readOnly || !w.past.length}
        onclick={() => w.undo()}><Undo2 /></button
      ><button
        aria-label="Redo script edit"
        disabled={w.readOnly || !w.future.length}
        onclick={() => w.undo(true)}><Redo2 /></button
      ><button
        class="sc-primary"
        disabled={w.readOnly}
        onclick={() => w.open(w.section ? 'Add block' : 'Add section')}><Plus />Block</button
      >
    </div>
    <div class="sc-pages" aria-label="Script blocks" bind:this={pages}>
      {#each w.visible as row (row.b.id)}{@const b = row.b}{@const s = row.s}{@const isEdit =
          w.editing === b.id}
        <article class:chosen={w.block?.id === b.id} class="sc-page" id={'script-row-' + b.id}>
          <div class="sc-number">
            <GripVertical /><span>{String(w.all.indexOf(b) + 1).padStart(2, '0')}</span>
          </div>
          <div class="sc-paper">
            <header>
              <button
                class="sc-row-title"
                aria-label={'Select ' + b.id}
                onclick={() => w.select(s.id, b.id)}
                >{#if b.type === 'Narration'}<Mic />{:else if b.type === 'Dialogue'}<MessageSquare
                  />{:else if b.type === 'On-screen Text'}<Type />{:else}<NotebookPen
                  />{/if}{b.type}</button
              ><small>{b.speaker || s.title}</small
              >{#if w.lenses.timing && seconds(b, w.d) > 0}<small>≈ {time(seconds(b, w.d))}</small
                >{/if}<span class="sc-grow"></span>{#if w.lenses.sources}{#each b.links
                  .filter((r) => r.target.startsWith('CL-') || r.target.startsWith('B-'))
                  .slice(0, 2) as link}<button
                    class="sc-chip"
                    onclick={() => {
                      w.select(s.id, b.id);
                      w.open('Source record', link.target);
                    }}><Link2 />{link.target}</button
                  >{/each}{/if}<button
                class="sc-quiet"
                aria-label={'Actions for ' + b.id}
                disabled={w.readOnly}
                onclick={() => {
                  w.select(s.id, b.id);
                  w.open('Block actions');
                }}><MoreHorizontal /></button
              >
            </header>
            {#if isEdit && !w.readOnly}<textarea
                aria-label={'Edit ' + b.id}
                dir="auto"
                use:focusEditor
                value={b.text}
                rows={Math.min(10, Math.max(3, Math.ceil(b.text.length / 62)))}
                onselect={(e) => point(e.currentTarget)}
                onclick={(e) => point(e.currentTarget)}
                onkeyup={(e) => point(e.currentTarget)}
                oninput={(e) => {
                  w.type(b.id, e.currentTarget.value);
                  point(e.currentTarget);
                }}
                onkeydown={async (e) => {
                  if (!e.isComposing && e.key === 'Escape') {
                    e.preventDefault();
                    w.stopEdit();
                    await tick();
                    document.getElementById('script-text-' + b.id)?.focus();
                  }
                }}></textarea>
              <div class="sc-edit-foot">
                <span>{wordCount(b.text)} words</span><button
                  onclick={() => w.open('Link evidence')}>Link selection</button
                ><button onclick={() => w.stopEdit()}>Done</button>
              </div>
            {:else}<button
                dir="auto"
                class="sc-text"
                class:production={b.type === 'Production Note'}
                aria-label={(w.readOnly ? 'Inspect text of ' : 'Edit text of ') + b.id}
                id={'script-text-' + b.id}
                onclick={() => begin(s.id, b)}
                onkeydown={(e) => navigate(e, b.id)}
                >{#each spans(b) as part}{#if w.lenses.sources && part.id}<mark>{part.text}</mark
                    >{:else}{part.text}{/if}{/each}{#if !b.text}<span class="sc-dim"
                    >{w.readOnly
                      ? `Empty ${b.type.toLowerCase()} block (read-only).`
                      : `Write this ${b.type.toLowerCase()}…`}</span
                  >{/if}</button
              >{/if}
            {#if w.block?.id === b.id && (w.lenses.reviews || w.lenses.cues)}<div class="sc-foot">
                {#if w.lenses.reviews}<span class="sc-status">{b.status}</span
                  >{/if}{#if w.lenses.cues && b.cues.length}<button
                    class="sc-chip"
                    onclick={() => w.open('Production cues')}
                    >{b.cues.length} production cue{b.cues.length === 1 ? '' : 's'}</button
                  >{/if}
              </div>{/if}
          </div>
        </article>
      {:else}<div class="sc-empty">
          <PenLine /><strong
            >{w.all.length
              ? 'No matching blocks'
              : w.section
                ? 'Write your first block'
                : 'Start a script'}</strong
          ><button
            disabled={!w.all.length && w.readOnly}
            onclick={() => {
              if (w.all.length) w.resetFilters();
              else w.open(w.section ? 'Add block' : 'Add section');
            }}>{w.all.length ? 'Clear filters' : w.section ? 'Add block' : 'Add section'}</button
          >
        </div>{/each}
    </div>
  </Panel>
</section>
