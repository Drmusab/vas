<script lang="ts">
  import { onMount } from 'svelte';
  import {
    UsersRound,
    RefreshCw,
    Search,
    MessagesSquare,
    Mail,
    AtSign,
    Star,
    Layers,
    Clock,
    Database,
    FlaskConical,
    Radio,
    MessageSquare,
    Reply,
    ShieldCheck,
    Link2,
    ClipboardCheck,
    PanelsTopLeft,
    GitFork,
    HeartPulse,
  } from 'lucide-svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { ensurePublishingDemo } from '$lib/channels/publishing/fixtures';
  import { utc, demoWorkspace } from '$lib/channels/publishing/contract';
  import { createCommunity, nativeEvent } from '$lib/channels/audience/fixtures';
  import { hour, type Community, type Interaction } from '$lib/channels/audience/domain';
  import { advance, attention, available, purge } from '$lib/channels/audience/registry';
  import { modes, platforms, clock, age, type Mode } from '$lib/channels/audience/view';
  import Signals from './audience/Signals.svelte';
  import Conversation from './audience/Conversation.svelte';
  import Lens from './audience/Lens.svelte';
  import Safety from './audience/Safety.svelte';
  import Bridge from './audience/Bridge.svelte';
  import '$lib/channels/audience/workspace.css';
  const s = channelsWorkspace(),
    ws = s.activeWorkspaceId,
    d = s.dataset,
    scope = {
      d,
      ws,
      items: s.publishingItems,
      dropLegacyHistory: (id: string) => s.dropLegacyInteractionHistory(ws, id),
    };
  let c = $state<Community | null>(null),
    ready = $state(false),
    notice = $state(''),
    mode = $state<Mode>('Community Focus');
  let selected = $state('INT-041'),
    query = $state(''),
    platform = $state(''),
    pub = $state(''),
    period = $state(24),
    filter = $state('All'),
    sort = $state('Priority'),
    kind = $state('');
  const icons = [
    PanelsTopLeft,
    Radio,
    MessagesSquare,
    Link2,
    ClipboardCheck,
    ShieldCheck,
    GitFork,
    Database,
  ];
  const stats = [
    ['Comment', 'Comments', MessageSquare],
    ['Reply', 'Replies', Reply],
    ['DM', 'DMs', Mail],
    ['Mention', 'Mentions', AtSign],
    ['Review', 'Reviews', Star],
    ['Chat', 'Other', Layers],
  ] as const;
  const filters = ['All', 'Needs Reply', 'Review', 'Route', 'Watch'];
  function flash(msg: string) {
    notice = msg;
  }
  function go(m: Mode) {
    mode = m;
    notice = '';
  }
  onMount(() => {
    let alive = true;
    const current = () => alive && s.activeWorkspaceId === ws && d === s.dataset;
    async function load() {
      try {
        await ensurePublishingDemo(d, s.publishingItems, ws, current);
      } catch {
        flash('Publication history unavailable. Response review is limited.');
      }
      if (!current()) return;
      if (ws === demoWorkspace) {
        s.community ??= createCommunity(scope);
        c = s.community;
      } else c = createCommunity(scope);
      ready = true;
    }
    void load();
    return () => {
      alive = false;
    };
  });
  let records = $derived(c?.records.filter((x) => x.workspaceId === ws && !x.outgoing) ?? []);
  let scoped = $derived(
    records.filter(
      (x) =>
        (!platform || x.platformId === platform) &&
        (!pub || (x.publicationRef ?? 'Unlinked') === pub) &&
        (!period || utc(c!.now) - utc(x.observed) <= period * hour),
    ),
  );
  let queue = $derived(
    scoped
      .filter(
        (i) =>
          (!kind || i.kind === kind) &&
          [
            i.id,
            i.visibility === 'Public' ? i.actor : '',
            i.visibility === 'Public' ? i.body : '',
            i.category,
            i.publicationRef,
            i.platformId,
          ]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
      )
      .map((i) => ({ i, a: attention(c!, i) }))
      .sort((x, y) =>
        sort === 'Newest' ? utc(y.i.observed) - utc(x.i.observed) : x.a.rank - y.a.rank,
      ),
  );
  function matches(a: ReturnType<typeof attention>, f: string) {
    return (
      f === 'All' ||
      (f === 'Needs Reply'
        ? a.needs
        : f === 'Review'
          ? a.review
          : f === 'Route'
            ? a.route
            : a.watch)
    );
  }
  let visible = $derived(queue.filter((x) => matches(x.a, filter)));
  let i = $derived(visible.find((x) => x.i.id === selected)?.i ?? visible[0]?.i);
  let compact = $derived(mode === 'Community Focus');
  function reset() {
    query = '';
    kind = '';
    platform = '';
    filter = 'All';
    pub = '';
    period = 0;
  }
  const events = [
    'Duplicate',
    'Edit',
    'Reply',
    'Outgoing',
    'Remove',
    'Expire retention',
    'Toggle permission',
    'Advance 1h',
    'Advance 25h',
    'Fail refresh',
  ] as const;
  function simulate(c: Community, i: Interaction | undefined, value: string) {
    if (value === 'Fail refresh') {
      c.refresh = 'Failed';
      flash('Import failed · last good sample preserved. Refresh before review.');
      return;
    }
    if (value === 'Toggle permission') {
      c.permissionEpoch++;
      flash(
        c.permissionEpoch % 2
          ? 'Simulated permission suspended'
          : 'Simulated permission restored · review again',
      );
      return;
    }
    if (value === 'Advance 1h' || value === 'Advance 25h') {
      advance(scope, c, value === 'Advance 1h' ? 1 : 25);
      query = '';
      flash('Clock advanced · ' + c.now);
      return;
    }
    if (!i) return;
    if (value === 'Remove' || value === 'Expire retention') {
      purge(scope, c, i, value === 'Remove' ? 'Removed' : 'Expired');
      query = '';
      flash('Thread cleared · draft history and affected projections withdrawn.');
      return;
    }
    if (value === 'Duplicate' || value === 'Edit' || value === 'Reply' || value === 'Outgoing')
      flash(value + ' · ' + nativeEvent(scope, c, i, value));
  }
</script>

<div class="aud31" data-ready={ready}>
  <header class="au-row au-top">
    <div class="au-row">
      <UsersRound size={28} />
      <div>
        <h1>Channels / Audience</h1>
        <span>Community intelligence and creative feedback</span>
      </div>
    </div>
    <span class="au-chip amber"><FlaskConical /> V31 · Simulation only</span>
    {#if !s.scopedSession}
      <select
        aria-label="Channels workspace"
        value={ws}
        onchange={(e) => s.setWorkspace(e.currentTarget.value)}
        >{#each d.workspaces as w}<option value={w.id}>{w.label}</option>{/each}</select
      >
    {/if}
    <label class="au-search"
      ><Search /><input
        type="search"
        aria-label="Search conversations"
        placeholder="Search conversations, IDs or feedback…"
        bind:value={query}
      /></label
    >
    <select aria-label="Platform" bind:value={platform}
      ><option value="">All platforms</option
      >{#each [...new Set(records.map((x) => x.platformId))] as p}<option value={p}
          >{platforms[p]}</option
        >{/each}</select
    >
    <select aria-label="Publication" bind:value={pub}
      ><option value="">All publications</option
      >{#each [...new Set(records.map((x) => x.publicationRef ?? 'Unlinked'))] as ref}<option
          >{ref}</option
        >{/each}</select
    >
  </header>
  {#if c}
    <nav aria-label="Audience tools" class="au-tabs">
      {#each modes as m, j}{@const Icon = icons[j]}<button
          aria-pressed={mode === m}
          onclick={() => go(m)}><Icon />{m}</button
        >{/each}
    </nav>
    <section class="au-card au-summary">
      <div class="au-row">
        <h2><Radio />Native Signal Summary</h2>
        <span class="au-muted au-last"
          >Unique imports · {c.refresh === 'Failed' ? 'Refresh failed' : 'Last import'}
          {clock(c.lastImport)}</span
        >
        <select class="au-push" aria-label="Import period" bind:value={period}
          ><option value={24}>Last 24 hours</option><option value={6}>Last 6 hours</option><option
            value={0}>All imports</option
          ></select
        >
        <button
          onclick={() => {
            if (c) {
              c.lastImport = c.now;
              c.refresh = 'Imported';
              flash('Fixture refreshed · native timestamps unchanged.');
            }
          }}><RefreshCw />Refresh demo</button
        >
        <select
          aria-label="Simulate event"
          value=""
          onchange={(e) => {
            if (c) simulate(c, i, e.currentTarget.value);
            e.currentTarget.value = '';
          }}
          ><option value="">Simulate event…</option>{#each events as event, j}<option
              disabled={j < 6 && (!i || !available(c, i))}>{event}</option
            >{/each}</select
        >
      </div>
      {#if compact || mode === 'Coverage & Reliability' || mode === 'Native Signals'}
        <div class="au-stats">
          {#each stats as [type, label, Icon]}
            {@const count = scoped.filter((x) => x.kind === type).length}
            <button
              aria-label={'Filter ' + label}
              aria-pressed={kind === type}
              onclick={() => {
                kind = kind === type ? '' : type;
                filter = 'All';
                go('Community Focus');
              }}
              ><Icon /><span>{label}</span><b>{type === 'Chat' && !count ? '—' : count}</b>
              <span class="au-micro" aria-hidden="true"
                >{#each [5, 4, 3, 2, 1, 0] as h}{@const n = scoped.filter(
                    (x) =>
                      x.kind === type && Math.floor((utc(c!.now) - utc(x.observed)) / hour) === h,
                  ).length}<i style:height={2 + Math.min(20, n * 4) + 'px'}></i>{/each}</span
              ></button
            >
          {/each}
          <button onclick={() => go('Coverage & Reliability')}
            ><Clock /><span>Import age</span><b
              >{records.length ? age(utc(c.now) - utc(c.lastImport)) : '—'}</b
            ></button
          >
          <button onclick={() => go('Coverage & Reliability')}
            ><Database /><span>Coverage</span><b>Unknown</b></button
          >
        </div>
      {/if}
    </section>
    {#if notice}<div class="au-row au-box" role="status">
        {notice}<button class="au-push" onclick={() => flash('')}>Dismiss</button>
      </div>{/if}
    {#if mode === 'Native Signals'}
      <Signals />
    {:else if mode === 'Coverage & Reliability'}
      <div class="au-two">
        <section class="au-card">
          <h2><Database />Coverage Passport</h2>
          <p>
            {scoped.length} unique incoming records in scope · {c.duplicates} duplicates suppressed across
            the workspace. Outgoing messages excluded.
          </p>
          <p>
            Unknown interaction coverage. There is no comparable expected interaction count.
            Platform availability cannot establish completeness.
          </p>
          <p>
            Import window ends {c.now}. Bars show received observations per hour over six hours.
            Review data is partial. Chat is unsupported.
          </p>
          <p>
            {scoped.filter((x) => x.partial).length} partial threads · {scoped.filter(
              (x) => !available(c!, x),
            ).length} unavailable records. Refresh checks fixture availability only.
          </p>
          <button onclick={() => go('Native Signals')}>Inspect native metrics</button>
        </section>
        <section class="au-card">
          <h2><ShieldCheck />Retention & activity</h2>
          <p>
            Local demo retention v1 · private 24h, public 7 days from import. Thread removal clears
            local derivatives. No external deletion.
          </p>
          {#each c.purgeLog as entry}<p>
              {entry.id} · {entry.reason} · {entry.at} · Withdrawn packets {entry.affected.join(
                ', ',
              ) || '—'}
            </p>{/each}
          {#each c.events as entry}<p>{entry.id} · {clock(entry.at)} · {entry.detail}</p>{/each}
        </section>
      </div>
    {:else}
      <div class="au-grid" class:focused={!compact}>
        <section class="au-card au-queue">
          <div class="au-row">
            <h2><UsersRound />Community Attention Queue</h2>
            <select class="au-push" aria-label="Sort queue" bind:value={sort}
              ><option>Priority</option><option>Newest</option></select
            >
          </div>
          <div class="au-row au-filters" aria-label="Overlapping queue filters">
            {#each filters as f}<button aria-pressed={filter === f} onclick={() => (filter = f)}
                >{f} ({queue.filter((x) => matches(x.a, f)).length})</button
              >{/each}
          </div>
          {#if kind || query || platform || pub || filter !== 'All'}<div class="au-row">
              {kind || 'Filtered'} · {visible.length} matches<button onclick={reset}
                >Clear filters</button
              >
            </div>{/if}
          <div class="au-entries">
            <div class="au-item au-header">
              <span>Channel</span><span>Interaction & preview</span><span>Priority</span><span
                >Status</span
              >
            </div>
            {#each visible as row (row.i.id)}
              {@const x = row.i}
              <button
                class="au-item"
                aria-label={x.id + ' ' + platforms[x.platformId] + ' ' + x.kind}
                aria-pressed={x.id === i?.id}
                title={row.a.reason}
                onclick={() => {
                  selected = x.id;
                  flash('');
                }}
              >
                <span class="au-brand" data-platform={x.platformId}>{platforms[x.platformId]}</span>
                <span
                  ><strong>{x.kind}</strong> <small>{x.id}</small><span class="au-clamp" dir="auto"
                    >{x.visibility === 'Private'
                      ? 'Private inquiry · restricted'
                      : x.body || x.availability}</span
                  ></span
                >
                <span
                  class="au-chip"
                  class:red={row.a.priority === 'High'}
                  class:amber={row.a.priority === 'Medium'}>{row.a.priority}</span
                ><span>{row.a.state}</span></button
              >
            {:else}<p>No conversations in this scope.</p>
              <button onclick={reset}>Show all imports</button>{/each}
          </div>
          <small>{visible.length} interactions · filters overlap</small>
        </section>
        {#if i}
          {@const props = { c, i, scope, go, flash }}
          {#key i.id}
            {#if compact || mode === 'Conversation Review' || mode === 'Response Review'}<Conversation
                {...props}
                {mode}
              />{/if}
            {#if compact || mode === 'Content Context'}<Lens {...props} {compact} />{/if}
            {#if compact || mode === 'Feedback Bridge'}<Bridge {...props} {compact} />{/if}
            {#if compact || mode === 'Moderation Review'}<Safety {...props} {compact} />{/if}
            {#if compact}<section class="au-card">
                <h2><HeartPulse />Data Coverage / Reliability</h2>
                <div class="au-line">
                  <span>Coverage Passport</span><b>{scoped.length} imports · unknown</b>
                </div>
                <div class="au-line">
                  <span>Last check</span><span>{c.refresh} · {clock(c.lastImport)}</span>
                </div>
                <div class="au-line">
                  <span>Unavailable</span><span
                    >{scoped.filter((x) => !available(c!, x)).length} in scope</span
                  >
                </div>
                <div class="au-line">
                  <span>Partial threads</span><span
                    >{scoped.filter((x) => x.partial).length} flagged</span
                  >
                </div>
                <button onclick={() => go('Coverage & Reliability')}
                  >Inspect collection limits</button
                >
              </section>{/if}
          {/key}
        {:else}<section class="au-card">
            <h2>No interaction selected</h2>
            <p>Choose a workspace or adjust the queue filters to inspect a conversation.</p>
          </section>{/if}
      </div>
    {/if}
  {:else}<p>Loading local publication references…</p>{/if}
</div>
