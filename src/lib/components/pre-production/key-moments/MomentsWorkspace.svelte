<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount, tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Still from './Still.svelte';
  import Atlas from './Atlas.svelte';
  import Passport from './Passport.svelte';
  import Overview from './Overview.svelte';
  import Inspector from './Inspector.svelte';
  import { Workspace } from '$lib/key-moments/workspace.svelte';
  import { scenarios } from '$lib/key-moments/fixtures';
  import { inspect } from '$lib/key-moments/domain';
  import {
    roles,
    statuses,
    roleColors,
    clock,
    span,
    seconds,
    display,
  } from '$lib/key-moments/models';
  import '$lib/key-moments/workspace.css';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneW = session.owner(Workspace);
  let hydrated = $state(false),
    filtersOpen = $state(false),
    limit = $state(40),
    newMomentTitle = $state(''),
    newMomentMeaning = $state('');
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? stories.keyMomentsFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) w.setReadOnly(!scopeCtx.editable);
  });
  onMount(() => {
    hydrated = true;
  });
  let m = $derived(w.moment),
    p = $derived(w.project);
  let excerpt = $derived(
    m
      ? m.segments
          .map((id) => p.records[id])
          .find(
            (r) => r?.available && r.range && r.range.startMs <= w.time && w.time < r.range.endMs,
          )
      : undefined,
  );
  function addFirstMoment(event: SubmitEvent) {
    event.preventDefault();
    if (scopeCtx.scoped && !scopeCtx.editable) return;
    if (
      w.createManualMoment({
        title: newMomentTitle,
        role: 'Evidence',
        startSec: 0,
        endSec: 25,
        meaning: newMomentMeaning,
      })
    ) {
      if (scopeCtx.scoped) registry.markChanged();
      newMomentTitle = '';
      newMomentMeaning = '';
    }
  }
  async function arrow(e: KeyboardEvent, index: number) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const next = Math.max(
      0,
      Math.min(w.results.length - 1, index + (e.key === 'ArrowUp' ? -1 : 1)),
    );
    limit = Math.max(limit, next + 1);
    w.select(w.results[next].id);
    await tick();
    document.getElementById('km-row-' + w.selected)?.focus();
  }
</script>

<div
  class="km-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
  data-selected={w.selected}
>
  {#if scopeCtx.scoped}
    <div class="panel km-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Key Moments engine with
        zero foreign documentary or VSA fixtures.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a
        class="button"
        href={scopedModuleHref('/pre-production/story/narrative-structure', scopeCtx.project)}
        >Narrative Structure</a
      >
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Open Script</a>
    </div>
  {/if}
  <header class="km-title">
    <div class="km-title-icon"><Icon name="clapperboard" size={28} /></div>
    <div>
      <h1>Key Moments</h1>
      <p>Select source moments, inspect their context, and record editorial decisions.</p>
    </div>
    {#if !scopeCtx.scoped}
      <div class="km-project">
        <label for="km-project">Illustrative project</label><select
          id="km-project"
          aria-label="Moment project"
          value={p.id}
          onchange={(e) => {
            w.switchProject(e.currentTarget.value);
            limit = 40;
          }}
          >{#each scenarios as s}<option value={s[0]}>{s[1]}</option>{/each}</select
        >
      </div>
    {/if}
  </header>
  <div class="km-toolbar panel">
    <label class="search-field"
      ><Icon name="search" /><input
        aria-label="Search moments"
        placeholder="Search moments, roles, transcript…"
        bind:value={w.filters.q}
      /></label
    >
    <div class="km-role-filters">
      {#each ['All', 'Reveal', 'Turning Point', 'Evidence', 'Conflict'] as const as r}<button
          class="km-chip"
          aria-pressed={w.filters.role === r}
          onclick={() => (w.filters.role = r)}>{r}</button
        >{/each}
    </div>
    <button class="button" aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}
      ><Icon name="filter" size={13} />Filters</button
    >
    <div class="km-actions km-toolbar-end">
      <button class="button" onclick={() => w.open('import')}
        ><Icon name="plus" size={14} />Import candidates</button
      ><button class="button" onclick={() => w.open('compare')}
        ><Icon name="layers" size={14} />Compare</button
      ><button class="button" onclick={() => w.open('queue')}
        ><Icon name="clipboard" size={14} />Review queue</button
      >
    </div>
  </div>
  {#if filtersOpen}<div class="km-controls">
      <label
        >Role <select bind:value={w.filters.role}
          ><option>All</option>{#each roles as r}<option>{r}</option>{/each}</select
        ></label
      ><label
        >Status <select bind:value={w.filters.status}
          ><option>All</option>{#each statuses as s}<option value={s}>{display(s)}</option
            >{/each}</select
        ></label
      ><label
        ><input type="checkbox" bind:checked={w.filters.warnings} /> With review findings</label
      ><button class="km-link" onclick={() => w.reset()}>Clear filters</button>
    </div>{/if}
  {#if !m}
    <section class="panel km-empty-project" aria-label="Empty project Key Moments">
      <h2>No key moments marked in this project yet</h2>
      <p>
        Mark your first highlight inside the canonical Key Moments engine to unlock Moment Passport,
        Cut Sandbox, Comparator, Trust Delta, and Undo/Redo for {p.title}.
      </p>
      {#if !w.readOnly}
        <form class="km-empty-form" onsubmit={addFirstMoment}>
          <input
            aria-label="First key moment title"
            dir="auto"
            required
            placeholder="Moment title (e.g. Canal realignment reveal)"
            bind:value={newMomentTitle}
          />
          <input
            aria-label="First key moment meaning"
            dir="auto"
            placeholder="Why this moment matters"
            bind:value={newMomentMeaning}
          />
          <button type="submit" class="button primary">Add first key moment</button>
        </form>
      {/if}
    </section>
  {:else}
    <div class="km-main">
      <section class="panel km-library">
        <div class="km-heading">
          <h2><Icon name="folder" />Moment Library</h2>
          <small>{w.results.length} / {p.moments.length}</small>
        </div>
        <div class="km-library-tools">
          <div class="km-tabs">
            {#each ['List', 'Gallery', 'Atlas'] as const as v}<button
                aria-pressed={w.view === v}
                onclick={() => (w.view = v)}
                ><Icon
                  name={v === 'Gallery' ? 'grid' : v === 'List' ? 'list' : 'timeline'}
                  size={12}
                />{v}</button
              >{/each}
          </div>
          <select
            aria-label="Sort moments"
            value={w.filters.priority ? 'priority' : 'time'}
            onchange={(e) => (w.filters.priority = e.currentTarget.value === 'priority')}
            ><option value="time">Source time</option><option value="priority"
              >Review priority</option
            ></select
          >
        </div>
        {#if w.results.length === 0}<div class="km-empty">
            No matching moments. <button class="km-link" onclick={() => w.reset()}
              >Clear filters</button
            >
          </div>
        {:else if w.view === 'Atlas'}<Atlas {w} expanded />
        {:else}<div class="km-rows" class:gallery={w.view === 'Gallery'}>
            {#each w.results.slice(0, limit) as row, i (row.id)}
              <div class="km-row" class:active={w.selected === row.id}>
                <button
                  class="km-select"
                  id={'km-row-' + row.id}
                  aria-label={'Select ' + row.id}
                  aria-pressed={w.selected === row.id}
                  onclick={() => w.select(row.id)}
                  onkeydown={(e) => arrow(e, i)}
                >
                  <span class="km-thumb"><Still index={row.still} /></span><span class="km-row-copy"
                    ><small>{span(row.range)} · {seconds(row.range)}s</small><strong dir="auto"
                      >{row.title}</strong
                    ><span class="km-row-tags"
                      ><i style:background={roleColors[row.role]}></i>{row.role}
                      <span class={'km-status ' + row.status}>{display(row.status)}</span
                      >{#if inspect(p, row).length}<span
                          title="Review findings"
                          class="km-warn"
                          aria-label="Review findings">⚑</span
                        >{/if}</span
                    ></span
                  ></button
                ><input
                  type="checkbox"
                  aria-label={'Include ' + row.id + ' in portfolio'}
                  checked={w.checked.includes(row.id)}
                  onchange={() => w.toggle(row.id)}
                />
              </div>
            {/each}{#if w.results.length > limit}<button
                class="button"
                onclick={() => (limit += 40)}>Show more moments</button
              >{/if}
          </div>{/if}
        <div class="km-library-foot">
          <span>{w.checked.length} checked</span><button
            class="km-link"
            onclick={() => w.open('import')}>+ Manual mark</button
          >
        </div>
        {#if !w.results.some((row) => row.id === w.selected)}<small
            >The inspected moment is outside these filters.</small
          >{/if}
      </section>
      <div class="km-mid">
        <section class="panel km-preview" data-preview={m.id}>
          <div class="km-heading">
            <h2><Icon name="film" />Moment Preview</h2>
            <small>{span(m.range)} · {seconds(m.range)}s</small>
          </div>
          <div class="km-viewer">
            <Still index={p.records[m.assetId]?.available ? m.still : -1} /><span
              class="km-frame-label"
              >{!p.records[m.assetId]?.available
                ? 'Source unavailable'
                : m.still >= 0
                  ? 'Reference still'
                  : 'Transcript only'}</span
            >
            <div class="km-film-caption">
              <small>{m.id} · {m.role}</small><strong>{m.title}</strong>
            </div>
          </div>
          <div class="km-scrub">
            <Icon name="clock" size={14} /><b>{clock(w.time)}</b><input
              type="range"
              aria-label="Source playhead"
              min="0"
              max={p.asset.durationMs}
              step="1"
              value={w.time}
              oninput={(e) => w.seek(Number(e.currentTarget.value))}
            /><small>{clock(p.asset.durationMs)}</small>
          </div>
          <div class="km-transcript">
            <p dir="auto">
              {excerpt
                ? '“' + excerpt.summary + '”'
                : 'No selected transcript passage at this source time.'}
            </p>
            <div class="km-actions">
              {#each m.segments as id, i}<button
                  class="km-link"
                  disabled={!p.records[id]?.available || !p.records[id]?.range}
                  onclick={() => w.seek(p.records[id].range!.startMs)}
                  >{['Before', 'Moment', 'After'][i]}</button
                >{/each}<small>Playback unavailable</small>
            </div>
          </div>
        </section>
        {#if w.view !== 'Atlas'}<section class="panel"><Atlas {w} /></section>{/if}
        <button class="button km-drawer-toggle" onclick={() => w.open('passport')}
          >Open Moment Passport ↗</button
        >
      </div>
      <section class="panel km-desktop-passport"><Passport {w} /></section>
    </div>
    <Overview {w} />
    <div class="km-bottom">
      <button class="panel" onclick={() => w.open('cuts')}
        ><Icon name="film" /><span>Cut Sandbox<small>Compare three source trims</small></span
        >↗</button
      ><button class="panel" onclick={() => w.open('graph')}
        ><Icon name="network" /><span
          >Moment Constellations<small>Inspect linked passages</small></span
        >↗</button
      ><button class="panel" onclick={() => w.open('council')}
        ><Icon name="bot" /><span
          >Editorial AI Council<small
            >{p.recommendations.filter((r) => r.momentId === m.id && r.status === 'pending').length} pending
            · simulated</small
          ></span
        >↗</button
      ><button class="panel" onclick={() => w.open('skills')}
        ><Icon name="layers" /><span>Skill descriptors<small>10 mapped · demo only</small></span
        >↗</button
      >
    </div>
    <footer class="km-footer">
      <span>Local session · {p.genre}</span>
      <div class="km-actions">
        <button
          class="km-link"
          disabled={w.readOnly || !w.past.length}
          onclick={() => w.history('undo')}>Undo</button
        ><button
          class="km-link"
          disabled={w.readOnly || !w.future.length}
          onclick={() => w.history('redo')}>Redo</button
        >
      </div>
    </footer>
  {/if}
  {#if w.error && !w.panel}<p class="km-notice" role="alert">{w.error}</p>{/if}
  {#if !w.panel}<p class="km-notice" role="status">{w.notice}</p>{/if}
  {#if w.panel && m}{#key w.panel + ':' + w.selected}<Inspector {w} panel={w.panel} />{/key}{/if}
</div>

<style>
  .km-scoped-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
    font-size: 0.85rem;
  }
  .km-empty-project {
    padding: 20px;
    margin: 12px 0;
  }
  .km-empty-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .km-empty-form input {
    flex: 1 1 220px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.35);
    background: rgba(15, 23, 42, 0.7);
    color: inherit;
  }
</style>
