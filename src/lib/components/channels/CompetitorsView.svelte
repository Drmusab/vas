<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Search,
    Layers,
    UsersRound,
    Target,
    Network,
    Zap,
    ClipboardList,
    Shapes,
    Focus,
    FlaskConical,
    RotateCcw,
    Plus,
    Activity,
  } from 'lucide-svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { modal } from '$lib/components/shared/modal';
  import {
    modes,
    date,
    defaultFilters,
    profiles,
    type Mode,
    type Desk,
  } from '$lib/channels/competitors/domain';
  import { summary, go } from '$lib/channels/competitors/selectors';
  import { createDesk } from '$lib/channels/competitors/fixtures';
  import { createChannelsFixtureDataset } from '$lib/channels/fixtures';
  import { resetRun } from '$lib/channels/competitors/benchmark';
  import Registry from './competitors/Registry.svelte';
  import Landscape from './competitors/Landscape.svelte';
  import Benchmarks from './competitors/Benchmarks.svelte';
  import Gallery from './competitors/Gallery.svelte';
  import Intelligence from './competitors/Intelligence.svelte';
  import Transfer from './competitors/Transfer.svelte';
  import Evidence from './competitors/Evidence.svelte';
  import '$lib/channels/competitors/workspace.css';
  const s = channelsWorkspace(),
    ws = s.activeWorkspaceId,
    d = s.dataset;
  let c = $derived(s.competition[ws]),
    m = $derived(c ? summary(d, c) : null),
    all = $derived(profiles(d, ws));
  let error = $state(false),
    confirmReset = $state(false),
    newProfile = $state(false),
    metric = $state('');
  const icons = [UsersRound, Target, Network, Zap, ClipboardList, Shapes, Focus];
  function load(reset = false) {
    try {
      error = false;
      if (reset) {
        const seed = createChannelsFixtureDataset();
        d.competitors = [
          ...d.competitors.filter((x) => x.workspaceId !== ws),
          ...seed.competitors.filter((x) => x.workspaceId === ws),
        ];
        d.competitorObservations = [
          ...d.competitorObservations.filter((x) => x.workspaceId !== ws),
          ...seed.competitorObservations.filter((x) => x.workspaceId === ws),
        ];
        d.handoffPreviews = d.handoffPreviews.filter(
          (x) => x.workspaceId !== ws || !x.id.startsWith('HND-CIP-'),
        );
        metric = '';
        newProfile = false;
      }
      if (!s.competition[ws] || reset) s.competition[ws] = createDesk(d, ws);
    } catch {
      error = true;
    }
  }
  onMount(() => load());
  function jump(c: Desk, name: string, mode: Mode) {
    metric = name;
    if (mode === 'Registry') {
      c.filters.role = name === 'Direct' || name === 'Adjacent' ? name : '';
      c.filters.status = 'Tracked';
    }
    if (mode === 'Patterns' && m?.emerging[0]) c.pattern = m.emerging[0].p.id;
    if (mode === 'Whitespace' && m?.gaps[0]) c.cell = m.gaps[0].key;
    go(c, mode);
  }
</script>

<div class="cmp32" data-ready={!!m}>
  <header class="cp-row cp-head">
    <div class="cp-row">
      <Layers />
      <div>
        <h1>Channels / Competitors</h1>
        <small>Competitive intelligence and creative adaptation</small>
      </div>
    </div>
    <span class="cp-tag amber"><FlaskConical />V32 · Synthetic</span>
    {#if !s.scopedSession}
      <select
        aria-label="Channels workspace"
        value={ws}
        onchange={(e) => s.setWorkspace(e.currentTarget.value)}
        >{#each d.workspaces as w}<option value={w.id}>{w.label}</option>{/each}</select
      >
    {/if}
    {#if c && m}
      <label class="cp-search"
        ><Search /><input
          type="search"
          aria-label="Search competitors"
          placeholder="Search creators, topics, posts…"
          bind:value={c.filters.query}
        /></label
      >
      <button
        class="primary"
        onclick={() => {
          newProfile = true;
          go(c, 'Registry');
        }}><Plus />Add competitor</button
      >
      <button
        aria-label="Reset competitor demo"
        title="Reset competitor demo"
        onclick={() => (confirmReset = true)}><RotateCcw /></button
      >
    {/if}
  </header>
  {#if error}<section class="cp-card">
      Unable to load fixture data.<button onclick={() => load(true)}>Retry demo</button>
    </section>
  {:else if c && m}
    {@const small = c.mode === 'Observatory'}
    {@const props = { d, c, m, small }}
    <nav class="cp-modes" aria-label="Competitor tools">
      {#each modes as mode}<button
          aria-pressed={mode === c.mode}
          onclick={() => {
            go(c, mode);
            metric = '';
            newProfile = false;
          }}>{mode}</button
        >{/each}
    </nav>
    <section class="cp-card cp-summary">
      <div class="cp-row">
        <h2><Activity />{small ? 'Competitive signals' : c.mode}</h2>
        <small>Fixture · {date(c.now)}</small>
        <div class="cp-row push">
          <select
            aria-label="Frozen cohort"
            value={c.run}
            onchange={(e) => resetRun(d, c, e.currentTarget.value)}
            >{#each c.runs as r}<option value={r.cohort.id}
                >{r.cohort.id} · {r.cohort.owners.length} profiles</option
              >{:else}<option>No cohort</option>{/each}</select
          >
          <select aria-label="Observation window" bind:value={c.filters.days}
            >{#each [1, 7, 14, 30, 90] as n}<option value={n}>Last {n} days</option>{/each}</select
          >
          <select aria-label="Platform" bind:value={c.filters.platform}
            ><option value="">All platforms</option
            >{#each [...new Set(all.flatMap( (x) => x.publicPlatformRefs.map((ch) => ch.split(':')[0]) ))] as p}<option
                >{p}</option
              >{/each}</select
          >
          <select aria-label="Niche" bind:value={c.filters.niche}
            ><option value="">All niches</option
            >{#each [...new Set(all.flatMap((x) => x.relevantDomains))] as n}<option>{n}</option
              >{/each}</select
          >
          <select aria-label="Market" bind:value={c.filters.locale}
            ><option value="">All markets</option
            >{#each [...new Set(all.map((x) => x.tracking.locale))] as l}<option>{l}</option
              >{/each}</select
          >
          <select aria-label="Watchlist" bind:value={c.filters.list}
            ><option value="">All lists</option><option>Core</option><option>Watch</option></select
          >
          <button
            onclick={() => {
              c.filters = defaultFilters();
              c.shareableOnly = false;
              metric = '';
            }}>Clear filters</button
          >
        </div>
      </div>
      {#if small}
        <div class="cp-kpis">
          {#each m.kpis as [name, value, mode, definition], j}
            {@const Icon = icons[j]}<button
              aria-label={'Inspect ' + name}
              title={definition}
              onclick={() => jump(c, name, mode)}
              ><Icon /><span>{name}</span><b>{value ?? '—'}</b><small
                >{value === null
                  ? 'Unknown'
                  : j < 3
                    ? 'Registry'
                    : j === 4
                      ? 'Detected'
                      : j === 6
                        ? 'Sample'
                        : c.run}</small
              ></button
            >
          {/each}
        </div>
      {:else if metric && m.kpis.find((x) => x[0] === metric)?.[2] === c.mode}<div class="cp-row">
          <b>{metric}</b>{m.kpis.find((x) => x[0] === metric)?.[3]} · {c.filters.days} days<button
            onclick={() => (metric = '')}>Hide definition</button
          >
        </div>{/if}
    </section>
    {#if c.notice}<div class="cp-row cp-panel" role="status">
        {c.notice}<button class="push" onclick={() => (c.notice = '')}>Dismiss</button>
      </div>{/if}
    {#if !m.people.length && !newProfile}<section class="cp-card">
        <h2>{all.length ? 'No matching competitors' : 'No competitors in this workspace'}</h2>
        <p>Adjust the filters or add a fictional profile. No performance data is inferred.</p>
      </section>{/if}
    <div class:cp-board={small} class="cp-content">
      {#if small || c.mode === 'Registry'}<Registry {...props} bind:newProfile />{/if}
      {#if small || c.mode === 'Landscape'}<Landscape {...props} />{/if}
      {#if small || c.mode === 'Benchmarks'}{#key c.run}<Benchmarks {...props} />{/key}{/if}
      {#if small || c.mode === 'Outliers' || c.mode === 'Changes'}<Gallery {...props} />{/if}
      {#if small || c.mode === 'Patterns' || c.mode === 'Whitespace'}<Intelligence
          {...props}
        />{/if}
      {#if c.mode === 'Creative Transfer'}<Transfer {...props} />{/if}
      {#if small || c.mode === 'Evidence & Handoffs'}<Evidence {...props} />{/if}
    </div>
    {#if confirmReset}<dialog
        use:modal
        onclose={() => (confirmReset = false)}
        aria-label="Reset competitor data"
      >
        <h2>Reset this workspace’s competitor demo?</h2>
        <p>
          Local profiles, cohorts, adaptations, observations and simulated packet receipts will be
          reset.
        </p>
        <div class="cp-row">
          <button onclick={() => (confirmReset = false)}>Cancel</button><button
            onclick={() => {
              load(true);
              confirmReset = false;
            }}>Reset this demo</button
          >
        </div>
      </dialog>{/if}
  {:else}<p role="status">Loading local observations…</p>{/if}
</div>
