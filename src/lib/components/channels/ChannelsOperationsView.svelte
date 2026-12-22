<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Layers,
    Search,
    Activity,
    TriangleAlert,
    Layers3,
    RadioTower,
    HelpCircle,
    ShieldCheck,
    CalendarClock,
    RotateCcw,
    Clock3,
    ChevronRight,
    FlaskConical,
  } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { createChannelsFixtureDataset } from '$lib/channels/fixtures';
  import { initialize, importEscalations } from '$lib/channels/operations/fixtures';
  import {
    cases,
    categories,
    modes,
    phases,
    open,
    filters,
    severities,
    sev,
    stamp,
    message,
    type Mode,
  } from '$lib/channels/operations/domain';
  import { model, focus } from '$lib/channels/operations/selectors';
  import { channels, channelName } from '$lib/channels/operations/impact';
  import { advance } from '$lib/channels/operations/actions';
  import Incidents from './operations/Incidents.svelte';
  import Dependencies from './operations/Dependencies.svelte';
  import Recovery from './operations/Recovery.svelte';
  import Evidence from './operations/Evidence.svelte';
  import Reliability from './operations/Reliability.svelte';
  import Postmortem from './operations/Postmortem.svelte';
  import '$lib/channels/operations/workspace.css';
  const store = channelsWorkspace(),
    ws = store.activeWorkspaceId,
    d = store.dataset;
  let s = $derived(store.operations[ws]),
    q = $derived({ s, d }),
    m = $derived(s ? model(q) : null),
    x = $derived(m?.x),
    a = $derived(x ? focus(q, x) : null);
  let width = $state(0),
    drawer = $state(false);
  let compact = $derived(width > 0 && width < 1000);
  let reset = $state(false),
    error = $state(false);
  const icons = [TriangleAlert, Layers3, RadioTower, HelpCircle, ShieldCheck, CalendarClock];
  function load(clear = false) {
    try {
      error = false;
      if (clear) {
        const base = createChannelsFixtureDataset();
        d.incidents = [
          ...d.incidents.filter((i) => i.workspaceId !== ws || i.id.startsWith('INC-PUB-')),
          ...base.incidents.filter((i) => i.workspaceId === ws),
        ];
        d.handoffPreviews = d.handoffPreviews.filter(
          (h) => h.workspaceId !== ws || !h.id.startsWith('HND-OPS-'),
        );
      }
      if (!s || clear) store.operations[ws] = initialize(d, ws);
      else importEscalations(q);
    } catch {
      error = true;
    }
  }
  onMount(() => load());
  $effect(() => {
    if (!compact || s?.mode !== 'Command Center') drawer = false;
  });
  function jump(mode: Mode) {
    s.filters.metric = '';
    open(s, mode, x);
  }
</script>

<div class="ops33" bind:clientWidth={width} data-ready={!!m}>
  <header class="op-row op-head">
    <Layers />
    <div>
      <h1>Channels / Operations</h1>
      <small>Channel reliability &amp; incident recovery</small>
    </div>
    <span class="op-chip purple"><FlaskConical />V33 · Simulation</span>
    {#if !store.scopedSession}
      <select
        aria-label="Channels workspace"
        value={ws}
        onchange={(e) => store.setWorkspace(e.currentTarget.value)}
        >{#each d.workspaces as item}<option value={item.id}>{item.label}</option>{/each}</select
      >
    {/if}
    {#if s}
      <label class="op-search"
        ><Search /><input
          type="search"
          aria-label="Search incidents"
          placeholder="Search incidents, runbooks, releases, channels…"
          bind:value={s.filters.search}
          oninput={() => (s.filters.metric = '')}
        /></label
      >
      <button title="Advance simulation by 15 minutes" onclick={() => message(s, advance(q, 15))}
        ><Clock3 />{stamp(s.now)} · +15m</button
      >
      <button aria-label="Reset Operations demo" onclick={() => (reset = true)}
        ><RotateCcw /></button
      >
    {/if}
  </header>
  {#if error}<p role="alert">
      Could not load the local fixtures. <button onclick={() => load()}>Retry loading</button>
    </p>
  {:else if s && m}
    {@const small = s.mode === 'Command Center'}
    <nav class="op-tabs" aria-label="Operations modes">
      {#each modes as mode}<button aria-pressed={mode === s.mode} onclick={() => jump(mode)}
          >{mode}</button
        >{/each}
    </nav>
    <div class="op-row op-filters">
      <select aria-label="Channel scope" bind:value={s.filters.channel}
        ><option value="">All channels</option>{#each channels(q) as ch}<option value={ch.id}
            >{channelName(q, ch.id)}</option
          >{/each}</select
      >
      <select aria-label="Observation window" bind:value={s.filters.days}
        >{#each [1, 7, 30, 90] as n}<option value={n}>Last {n} days</option>{/each}</select
      >
      <select aria-label="Category" bind:value={s.filters.category}
        ><option value="">All incident types</option>{#each categories as c}<option>{c}</option
          >{/each}</select
      >
      <select aria-label="Severity" bind:value={s.filters.severity}
        ><option value="">All severities</option>{#each severities as c}<option value={c}
            >{sev(c)}</option
          >{/each}</select
      >
      <select aria-label="Lifecycle" bind:value={s.filters.phase}
        ><option value="">All states</option>{#each phases as c}<option>{c}</option>{/each}</select
      >
      <button onclick={() => (s.filters = filters())}>Clear filters</button>
      {#if !small || compact}<select
          class="right"
          aria-label="Active incident"
          value={x?.id}
          onchange={(e) =>
            open(
              s,
              s.mode,
              m?.list.find((z) => z.id === e.currentTarget.value),
            )}
          >{#each m.list as item}<option value={item.id}>{item.id} · {item.title}</option
            >{/each}</select
        >
        {#if compact && small && x}<button onclick={() => (drawer = true)}
            >Evidence &amp; reliability</button
          >{/if}
      {:else}<span class="right op-chip"
          ><Activity /> {m.stats.active} active · {m.stats.critical} critical</span
        >{/if}
    </div>
    {#if small}<section class="op-summary">
        <div>
          <h2><Activity />Operational Summary</h2>
          <small>{s.filters.days} days · {m.destinations.length} channels</small>
        </div>
        {#each m.kpis as k, i}{@const Icon = icons[i]}
          <button
            aria-label={'Inspect ' + k.name}
            title={k.description}
            onclick={() => {
              open(s, k.mode);
              s.filters.metric = k.name;
              s.work = '';
              s.cell = null;
            }}
            ><Icon /><span>{k.name}</span><b>{k.count ?? '—'}</b><small
              >{k.count === null ? 'Unknown' : i === 5 ? '≤ 8 h' : 'In scope'}
              <ChevronRight /></small
            ></button
          >
        {/each}
      </section>{/if}
    {#if m.metric}<div class="op-row op-box">
        <b>{m.metric[0]}</b>
        {m.metric[3]}
        <details>
          <summary>Underlying references</summary>{m.metric[2].join(' · ') || 'None in scope'}
        </details>
        <button onclick={() => (s.filters.metric = '')}>Remove focus</button>
      </div>{/if}
    {#if s.notice}<div class="op-box op-row" class:warn={s.blocked} role="status">
        {s.notice}<button class="right" onclick={() => (s.notice = '')}>Dismiss</button>
      </div>{/if}
    {#if x && a}
      {@const props = { q, s, m, x, a, small }}
      {#key x.id}<div class="op-grid" class:op-board={small}>
          {#if small || s.mode === 'Incident Focus'}<Incidents {...props} />{/if}
          {#if small || ['Capability Health', 'Blast Radius', 'Creative Continuity'].includes(s.mode)}<Dependencies
              {...props}
            />{/if}
          {#if small || s.mode === 'Recovery' || s.mode === 'Reconciliation'}<Recovery
              {...props}
            />{/if}
          {#if compact && small}
            {#if drawer}<dialog
                class="op-drawer"
                aria-label="Operational evidence"
                use:modal
                onclose={() => (drawer = false)}
              >
                <div class="op-row">
                  <h2>{x.id} · Evidence &amp; reliability</h2>
                  <button class="right" onclick={() => (drawer = false)}>Close drawer</button>
                </div>
                <Evidence {...props} /><Reliability {...props} />
              </dialog>{/if}
          {:else}
            {#if small || s.mode === 'Incident Focus' || s.mode === 'Reconciliation'}<Evidence
                {...props}
              />{/if}
            {#if small || s.mode === 'Reliability'}<Reliability {...props} />{/if}
          {/if}
          {#if s.mode === 'Postmortem'}<Postmortem {...props} />{/if}
        </div>{/key}
    {:else}<section class="op-card">
        <h2>
          {cases(q).length ? 'No incidents match this view' : 'No incidents in this workspace'}
        </h2>
        <p>
          {cases(q).length
            ? 'Clear the filters or choose a wider observation window.'
            : 'No monitored operations are available. Reliability is unknown.'}
        </p>
        <button
          onclick={() => {
            s.filters = filters();
            jump('Command Center');
          }}>Return to Command Center</button
        >
      </section>{/if}
    {#if reset}<dialog use:modal aria-label="Reset Operations" onclose={() => (reset = false)}>
        <h2>Reset this workspace’s simulation?</h2>
        <p>
          Local case reviews, recovery evidence and Operations proposals will be reset. Publishing
          records stay intact.
        </p>
        <div class="op-row">
          <button onclick={() => (reset = false)}>Cancel</button><button
            onclick={() => {
              load(true);
              reset = false;
            }}>Reset simulation</button
          >
        </div>
      </dialog>{/if}
  {:else}<p role="status">Loading incident evidence…</p>{/if}
</div>
