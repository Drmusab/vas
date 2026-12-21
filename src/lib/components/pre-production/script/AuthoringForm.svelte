<script lang="ts">
  import { untrack } from 'svelte';
  import { types, clone, findBlock, blocks, type BlockType } from '$lib/script/models';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  const initial = untrack(() => ({
    block: w.block,
    section: w.section,
    context: clone(w.d.context),
    title: w.d.title,
    number: w.d.number,
    detail: w.detail,
    mode: w.dialog,
  }));
  let type = $state<BlockType>(initial.block?.type ?? 'Narration'),
    name = $state(
      initial.mode === 'Section actions'
        ? (initial.section?.title ?? '')
        : initial.mode === 'Rename draft'
          ? untrack(() => w.d.label)
          : ['New draft', 'Restore revision'].includes(initial.mode)
            ? 'Draft v' + (initial.number + 1)
            : initial.mode === 'Snapshot'
              ? 'Draft v' + initial.number + ' checkpoint'
              : '',
    ),
    note = $state(''),
    speaker = $state(initial.block?.speaker ?? ''),
    spoken = $state(initial.block?.speakNote ?? false),
    ctx = $state(initial.context),
    title = $state(initial.title),
    offset = $state(untrack(() => (w.cursor.id === w.block?.id ? w.cursor.start : 0)));
  function block(action: string) {
    if (action === 'Split' && w.block) {
      w.cursor = { id: w.block.id, start: offset, end: offset, revision: w.block.textRevision };
    }
    if (w.blockAction(action)) w.close();
  }
  function section(action: string) {
    if (w.sectionAction(action, name)) w.close();
  }
  function done(ok: boolean) {
    if (ok) w.close();
  }
  const contextFields = [
    'format',
    'genre',
    'audience',
    'language',
    'style',
    'voice',
    'objective',
    'promise',
    'series',
    'structure',
  ] as const;
</script>

{#if w.dialog === 'Add section'}<label
    >Section title<input aria-label="Section title" bind:value={name} /></label
  ><button class="sc-primary" onclick={() => done(w.addSection(name))}>Create section</button>
{:else if w.dialog === 'Sections'}{#each w.d.sections as s}<button
      onclick={() => {
        w.resetFilters();
        w.select(s.id);
        w.close();
        requestAnimationFrame(() =>
          document.getElementById('script-row-' + w.blockId)?.scrollIntoView({ block: 'nearest' }),
        );
      }}>{s.title}</button
    >{/each}
{:else if w.dialog === 'Add block'}<label
    >Block type<select aria-label="New block type" bind:value={type}
      >{#each types as t}<option>{t}</option>{/each}</select
    ></label
  ><button class="sc-primary" onclick={() => done(w.addBlock(type))}>Insert block</button>
{:else if w.dialog === 'Section actions' && w.section}<label
    >Section title<input aria-label="Section title" bind:value={name} /></label
  >
  <div class="sc-actions">
    <button onclick={() => section('Rename')}>Save title</button><button
      onclick={() => section('Duplicate')}>Duplicate section</button
    ><button disabled={w.d.sections.indexOf(w.section) === 0} onclick={() => section('Earlier')}
      >Move earlier</button
    ><button disabled={w.d.sections.at(-1) === w.section} onclick={() => section('Later')}
      >Move later</button
    ><button onclick={() => w.open('Editorial review', w.section!.id)}>Review section</button
    ><button onclick={() => w.open('Comments', w.section!.id)}>Section comments</button><button
      onclick={() => w.open('Remove section')}>Remove section…</button
    >
  </div>
{:else if w.dialog === 'Block actions' && w.block}{@const b = w.block}<strong
    >{b.id} · {w.section?.title}</strong
  >
  <div class="sc-two">
    <label
      >Block type<select aria-label="Block type" bind:value={type}
        >{#each types as t}<option>{t}</option>{/each}</select
      ></label
    ><label>Speaker<input aria-label="Speaker" bind:value={speaker} /></label>
  </div>
  <label class="sc-inline"
    ><input type="checkbox" bind:checked={spoken} />Include this block in spoken delivery</label
  >
  <button
    onclick={() =>
      done(
        w.change((d) => {
          const v = findBlock(d, b.id);
          v.type = type;
          v.speaker = speaker;
          v.speakNote = spoken;
          v.status = 'Needs Review';
        }),
      )}>Save block settings</button
  >
  <div class="sc-actions">
    <button onclick={() => block('Duplicate')}>Duplicate block</button><button
      disabled={w.section?.blocks[0] === b}
      onclick={() => block('Earlier')}>Move earlier</button
    ><button disabled={w.section?.blocks.at(-1) === b} onclick={() => block('Later')}
      >Move later</button
    ><button onclick={() => block('Merge next')}>Merge next block</button><button
      onclick={() => w.open('Remove block')}>Remove block…</button
    >
  </div>
  <label
    >Split position · character offset<input
      aria-label="Split offset"
      type="number"
      min="1"
      max={b.text.length - 1}
      bind:value={offset}
    /></label
  >
  <p dir="auto" class="sc-excerpt">
    {b.text.slice(0, offset)}<mark> │ </mark>{b.text.slice(offset)}
  </p>
  <button onclick={() => block('Split')}>Split here</button>
{:else if w.dialog === 'Remove block' || w.dialog === 'Remove section'}<p>
    Remove {w.dialog === 'Remove section' ? w.section?.title : w.block?.id} and its attached cues from
    this working draft? Undo can restore the edit.
  </p>
  <button onclick={() => (w.dialog === 'Remove section' ? section('Remove') : block('Remove'))}
    >Confirm removal</button
  >
{:else if w.dialog === 'Document context'}<label>Document title<input bind:value={title} /></label>
  <div class="sc-two">
    {#each contextFields as k}<label class="sc-cap"
        >{k}<input aria-label={'Context ' + k} bind:value={ctx[k]} /></label
      >{/each}
  </div>
  <button
    class="sc-primary"
    onclick={() =>
      done(
        w.change((d) => {
          if (!title.trim() || !ctx.language.trim()) throw Error('Enter a title and language.');
          d.title = title.trim();
          d.context = clone($state.snapshot(ctx));
        }),
      )}>Save context</button
  >
{:else if ['New draft', 'Snapshot', 'Restore revision', 'Rename draft'].includes(w.dialog)}
  {#if w.dialog === 'Restore revision'}<p>
      Start a new draft from this snapshot. Your outgoing working draft will also receive a
      checkpoint.
    </p>{:else if w.dialog === 'New draft'}<p>
      Capture {w.d.label} as an immutable checkpoint and continue editing in a new draft.
    </p>
    <button onclick={() => w.open('Rename draft')}>Rename current draft</button>{/if}
  <label>Revision name<input aria-label="Revision name" bind:value={name} /></label
  >{#if w.dialog !== 'Rename draft'}<label
      >Change notes<textarea aria-label="Revision notes" bind:value={note}></textarea></label
    >{/if}
  <button
    class="sc-primary"
    onclick={() => {
      if (w.dialog === 'Rename draft')
        done(
          w.change((d) => {
            if (!name.trim()) throw Error('Enter a draft name.');
            d.label = name.trim();
          }),
        );
      else
        done(
          w.saveRevision(
            w.dialog === 'New draft' ? 'new' : w.dialog === 'Snapshot' ? 'snapshot' : 'restore',
            name,
            note,
            w.detail,
          ),
        );
    }}
    >{w.dialog === 'Snapshot'
      ? 'Capture snapshot'
      : w.dialog === 'Rename draft'
        ? 'Save name'
        : 'Create working draft'}</button
  >
{:else if w.dialog === 'Revision details'}{@const r = w.history.find(
    (s) => s.id === w.detail,
  )}{#if r}<h3>{r.draft.label}</h3>
    <small>{r.id} · {r.created} · parent {r.parent ?? 'Original'}</small>
    <p>{r.note}</p>
    {@const old = blocks(r.draft)}{@const now = w.all}
    <div class="sc-meaning">
      <strong>Compared with current draft</strong>
      <p>
        {now.filter((b) => !old.some((o) => o.id === b.id)).length} added · {old.filter(
          (b) => !now.some((o) => o.id === b.id),
        ).length} removed · {now.filter((b) => old.some((o) => o.id === b.id && o.text !== b.text))
          .length} rewritten
      </p>
    </div>
    <details>
      <summary>Read snapshot</summary>{#each r.draft.sections as s}<h4>{s.title}</h4>
        {#each s.blocks as b}<p dir="auto">{b.text}</p>{/each}{/each}
    </details>
    <button disabled={w.readOnly} onclick={() => w.open('Restore revision', r.id)}
      >Restore as new draft</button
    >{#if !w.scoped}<a href="/pre-production/story/compare-versions"
        >Open Compare Versions workspace ↗</a
      >{/if}{/if}
{/if}
