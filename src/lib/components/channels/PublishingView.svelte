<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Layers,
    Plus,
    Search,
    FlaskConical,
    ArrowLeft,
    PanelTop,
    Filter,
    History,
    X,
  } from 'lucide-svelte';
  import { calendarRepository } from '$lib/calendar/repository.svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { productionSession } from '$lib/integration/session';
  import { modal } from '$lib/components/shared/modal';
  import { ensurePublishingDemo } from '$lib/channels/publishing/fixtures';
  import { intentIssue, revision } from '$lib/channels/publishing/contract';
  import {
    inspect,
    stages,
    insert,
    intake,
    createRelease,
    type Row,
  } from '$lib/channels/publishing/repository';
  import Board from './publishing/Board.svelte';
  import Details from './publishing/Details.svelte';
  import './publishing/workbench.css';
  let { legacy }: { legacy: () => void } = $props();
  const session = productionSession(),
    calendarRepo = calendarRepository(session),
    s = channelsWorkspace(session),
    d = s.dataset,
    ws = s.activeWorkspaceId;
  let selected = $state(''),
    batch = $state(''),
    query = $state(''),
    filter = $state('All'),
    destination = $state('All'),
    mode = $state('Release Board');
  let dialog = $state(false),
    busy = $state(false),
    notice = $state(''),
    ready = $state(false);
  let alive = true;
  const modes = [
    'Release Board',
    'Release Assembly',
    'Publication Preview',
    'Preflight',
    'Approval Review',
    'Delivery',
    'Verification',
    'Correction',
  ];
  let items = $derived(s.publishingItems.filter((x) => x.head.payload.workspace === ws));
  let batches = $derived([...new Set(items.map((x) => x.batch))]);
  let rows = $derived(
    items
      .filter((x) => x.batch === (batch || batches[0]))
      .map((x) => inspect(d, x, ws, { canonicalWindows: calendarRepo.windows })),
  );
  let visible = $derived(
    rows.filter(
      (x) =>
        (filter === 'All' || x.stage === filter) &&
        (destination === 'All' || x.p.intent.destinationChannelRef === destination) &&
        [
          x.item.id,
          x.item.label,
          x.p.metadata.title,
          x.p.intent.destinationChannelRef,
          x.p.intent.id,
          x.p.metadata.caption,
          x.flow.state,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    ),
  );
  let active = $derived(visible.find((x) => x.item.id === selected) ?? visible[0]);
  let intents = $derived(s.v29WorkspaceIntents.filter((x) => x.payload.workspaceId === ws));
  let repeatable = $derived(
    items.filter(
      (x) =>
        x.simulation &&
        x.attempts.at(-1)?.revision.id === x.head.id &&
        inspect(d, x, ws, { canonicalWindows: calendarRepo.windows }).hasProof &&
        x.head.payload.format.kind === 'video',
    ),
  );
  function clear() {
    filter = 'All';
    destination = 'All';
    query = '';
  }
  function choose(x: Row) {
    selected = x.item.id;
    notice = '';
  }
  function open(name: string) {
    mode = name;
  }
  function flash(message: string) {
    notice = message;
  }
  function current() {
    return alive && s.activeWorkspaceId === ws && d === s.dataset;
  }
  onMount(() => {
    async function load() {
      try {
        await ensurePublishingDemo(d, s.publishingItems, ws, current);
      } catch (e) {
        flash(String(e));
      } finally {
        ready = true;
      }
    }
    void load();
    return () => {
      alive = false;
    };
  });
  async function add(intentId: string, redistribution = false) {
    if (busy) return;
    if (s.readOnly) {
      flash('Project is read-only. Resume it before creating release packages.');
      return;
    }
    busy = true;
    try {
      const id = 'RP-' + String(s.publishingItems.length + 1).padStart(3, '0');
      const prior = repeatable.find((x) => x.id === intentId);
      const incoming = intents.find((x) => x.payload.id === intentId)?.payload;
      if ((redistribution && !prior) || (!redistribution && !incoming))
        throw Error('Select a reviewed intent or a verified release');
      const item =
        redistribution && prior
          ? createRelease(
              id,
              prior.batch,
              prior.label,
              await revision(
                id,
                { ...prior.head.payload, occurrence: 'DEMO/redistribution/' + id },
                null,
                d.evaluationClockIso,
              ),
              true,
            )
          : await intake(d, incoming!, ws, id, calendarRepo.windows);
      if (!current()) return;
      if (incoming && intentIssue(d, incoming, ws))
        throw Error('Intent changed during compilation');
      if (
        redistribution &&
        (!prior || !inspect(d, prior, ws, { canonicalWindows: calendarRepo.windows }).hasProof)
      )
        throw Error('Previous publication requires review');
      item.note = prior ? 'Reviewed redistribution of ' + prior.head.id : '';
      insert(s.publishingItems, item, ws);
      selected = item.id;
      batch = item.batch;
      clear();
      dialog = false;
      mode = 'Release Assembly';
      flash('Draft created · review the exact revision before locking.');
    } catch (e) {
      flash(String(e));
    } finally {
      busy = false;
    }
  }
</script>

<div class="pub30" data-ready={ready}>
  <header class="pub-toolbar">
    <div class="pub-title">
      <h1><Layers />Channels / Publishing</h1>
      <span class="pub-demo"><FlaskConical /> V30 · Frontend simulation only</span>
      <span class="pub-muted">{d.evaluationClockIso.slice(0, 16).replace('T', ' ')} UTC</span>
      <div class="pub-actions">
        {#if !s.scopedSession}
          <select
            aria-label="Channels workspace"
            value={ws}
            onchange={(e) => s.setWorkspace(e.currentTarget.value)}
            >{#each d.workspaces as w}<option value={w.id}>{w.label}</option>{/each}</select
          >
          <button onclick={legacy}><History />V27 fixtures</button>
        {/if}
        <button onclick={() => (s.focusMode = !s.focusMode)}
          >{s.focusMode ? 'Exit focus' : 'Focus'}</button
        >
      </div>
    </div>
    {#if !s.focusMode}
      <div class="pub-filters">
        <label class="pub-search"
          ><Search /><input
            type="search"
            aria-label="Search publishing"
            placeholder="Search releases, IDs, captions…"
            bind:value={query}
          /></label
        >
        {#if batches.length}
          <label
            ><Layers />
            <select
              aria-label="Release batch"
              value={batch || batches[0]}
              onchange={(e) => {
                batch = e.currentTarget.value;
                selected = '';
                clear();
                mode = 'Release Board';
              }}
              >{#each batches as b}<option value={b}
                  >{b === 'REL-024' ? 'REL-024 · AI Memory Explained' : b}</option
                >{/each}</select
            ></label
          >
          <select aria-label="Filter destinations" bind:value={destination}
            ><option value="All">All destinations</option
            >{#each [...new Set(rows.map((x) => x.p.intent.destinationChannelRef))] as c}<option
                value={c}>{c}</option
              >{/each}</select
          >
          <label
            ><Filter /><select aria-label="Filter stage" bind:value={filter}
              ><option value="All">All stages</option>{#each stages as stage}<option>{stage}</option
                >{/each}</select
            ></label
          >
        {/if}
        <button
          class="primary"
          disabled={!ready}
          onclick={() => {
            notice = '';
            dialog = true;
          }}><Plus /> New Release Package</button
        >
      </div>
    {/if}
  </header>
  {#if notice && !dialog}<div class="pub-notice" role="status">
      {notice}<button aria-label="Dismiss feedback" onclick={() => (notice = '')}><X /></button>
    </div>{/if}
  {#if !ready}<p>Checking local release fingerprints…</p>
  {:else if !items.length}<section class="pub-box pub-empty">
      <h2>No release packages in this workspace</h2>
      <p>
        Approve a reviewed intent in Distribution and open New Release Package to inspect its
        handoff.
      </p>
      <a href="/channels/distribution">Open Distribution</a>
    </section>
  {:else}
    <nav class="pub-modes" aria-label="Publishing modes">
      {#each modes as m}<button
          aria-pressed={mode === m}
          onclick={() => {
            mode = m;
            notice = '';
          }}
          >{#if m === 'Release Board'}<PanelTop />{/if}{m}</button
        >{/each}
    </nav>
    {#if mode === 'Release Board'}
      <Board {rows} {visible} {active} {choose} {open} {clear} />
    {:else}
      <div class="pub-title">
        <button onclick={() => open('Release Board')}><ArrowLeft /> Board</button>
        <select
          aria-label="Active release"
          value={active?.item.id}
          onchange={(e) => {
            selected = e.currentTarget.value;
            notice = '';
          }}
          >{#each visible as x}<option value={x.item.id}>{x.r.id} · {x.item.label}</option
            >{/each}</select
        >
        {#if active}<span class="pub-badge">{active.stage} · {active.next}</span>{/if}
      </div>
    {/if}
    {#if active}
      {#key active.item.id}
        <Details row={active} {rows} {mode} {open} {flash} {current} {clear} {choose} />
      {/key}
    {:else if mode !== 'Release Board'}<button onclick={clear}>Clear filters</button>{/if}
  {/if}
  {#if dialog}
    <dialog
      use:modal
      class="pub-box"
      aria-label="New release package"
      onclose={() => (dialog = false)}
    >
      <div class="pub-title">
        <h2><Plus /> New Release Package</h2>
        <button aria-label="Close dialog" onclick={() => (dialog = false)}><X /></button>
      </div>
      <p>
        Choose a pinned Distribution handoff. Each destination is bound to its approved account and
        format.
      </p>
      {#each intents as incoming}
        {@const issue = intentIssue(d, incoming.payload, ws)}
        <div class="pub-pair">
          <div>
            {incoming.payload.id} · {incoming.payload.destinationChannelRef}<small
              >{issue || 'Reviewed handoff'}</small
            >
          </div>
          <button disabled={busy || !!issue} onclick={() => add(incoming.payload.id)}
            >Compile draft</button
          >
        </div>
      {:else}<p>No handoffs yet. <a href="/channels/distribution">Open Distribution</a></p>{/each}
      {#each repeatable as prior}
        <h3>Intentional redistribution · Rehearsal</h3>
        <p>
          Reuse {prior.head.id} on {prior.head.payload.intent.destinationChannelRef} as a separate synthetic
          occurrence. Requires new review and authorization. Historical fixture prerequisites apply only
          in this rehearsal.
        </p>
        <button class="primary" disabled={busy} onclick={() => add(prior.id, true)}
          >Confirm new occurrence</button
        >
      {/each}
      {#if notice}<p role="status">{notice}</p>{/if}
    </dialog>
  {/if}
</div>
