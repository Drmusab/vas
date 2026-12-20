<script lang="ts">
  import {
    Columns3,
    List,
    CalendarDays,
    Columns2,
    CircleCheck,
    CircleAlert,
    Mail,
    Video,
    Clapperboard,
    FileText,
    Send,
    Layers,
    Sparkles,
    ChevronRight,
    PanelLeft,
    PanelRight,
  } from 'lucide-svelte';
  import { portfolio, stages, type Row } from '$lib/channels/publishing/repository';
  import Artwork from './Artwork.svelte';
  let {
    rows,
    visible,
    active,
    choose,
    open,
    clear,
  }: {
    rows: Row[];
    visible: Row[];
    active: Row | undefined;
    choose: (r: Row) => void;
    open: (name: string) => void;
    clear: () => void;
  } = $props();
  let summary = $derived(portfolio(rows));
  let presentation = $state('Board'),
    sort = $state('ID'),
    left = $state(true),
    right = $state(true);
  let alerts = $derived(
    rows.filter(
      (x) =>
        x.stage === 'Reconcile' ||
        x.stage === 'Manual' ||
        x.stage === 'Approval' ||
        x.item.held ||
        x.checks.blockers.some((c) => c.gate !== 'Authorization'),
    ),
  );
  let sorted = $derived(
    [...visible].sort((a, b) =>
      presentation === 'Timeline'
        ? a.p.window.open.localeCompare(b.p.window.open)
        : sort === 'Stage'
          ? stages.indexOf(a.stage) - stages.indexOf(b.stage)
          : sort === 'Destination'
            ? a.item.label.localeCompare(b.item.label)
            : a.item.id.localeCompare(b.item.id),
    ),
  );
  const views = [
    { name: 'Board', icon: Columns3 },
    { name: 'List', icon: List },
    { name: 'Timeline', icon: CalendarDays },
  ];
  const colors = [
    '#88abc8',
    '#4ab3f3',
    '#eeba4e',
    '#5ce0d2',
    '#58c0ff',
    '#bf9cfc',
    '#4de6ac',
    '#f68f9e',
  ];
  function reason(x: Row) {
    if (x.flow.conflict) return 'Conflicting observations';
    if (x.report?.outcome === 'Mismatch') return 'Publication mismatch';
    if (x.flow.state === 'unknown') return 'Outcome unknown';
    if (x.flow.state === 'partial') return 'Partial thread';
    if (x.stage === 'Manual') return 'Confirmation pending';
    if (x.item.held) return 'Local hold';
    if (x.stage === 'Approval' && x.checks.blockers.some((c) => c.gate === 'Platform'))
      return 'Refresh capability before approval';
    if (x.stage === 'Approval')
      return x.authority === 'Not requested' ? 'Approval required' : x.authority;
    return (
      x.checks.blockers.find((c) => c.gate === 'Rights')?.reason ??
      x.checks.blockers[0]?.reason ??
      x.report?.outcome ??
      x.flow.state
    );
  }
</script>

<div class="pub-over" class:no-left={!left} class:no-right={!right}>
  {#if left}
    <section class="pub-box pub-portfolio">
      <h2><Layers /> Release Portfolio</h2>
      <div class="pub-campaign">
        <Artwork />
        <div>
          <strong dir="auto"
            >{rows[0]?.item.simulation
              ? 'AI Memory Explained'
              : rows[0]?.p.intent.distributionPlanRevisionRef}</strong
          ><small>{summary.state}</small>
        </div>
      </div>
      {#each [['Release packages', summary.packages], ['Verified in scope', summary.verified], ['Blocked now', summary.blocked], ['Manual handoffs', summary.manual], ['Awaiting approval', summary.pending]] as stat, j}
        <div class="pub-pair">
          <span><i style:background={colors[[1, 6, 7, 5, 2][j]]}></i>{stat[0]}</span><b>{stat[1]}</b
          >
        </div>
      {/each}
      <details>
        <summary>Batch totals</summary>{#each Object.entries(summary) as [k, v]}<div
            class="pub-pair"
          >
            <span>{k}</span><b>{v}</b>
          </div>{/each}
      </details>
    </section>
  {/if}
  <section class="pub-box pub-control">
    <div class="pub-title">
      <h2><Columns2 /> Release Control Board</h2>
      <div class="pub-actions">
        <button
          aria-label="Toggle release portfolio"
          aria-pressed={left}
          onclick={() => (left = !left)}><PanelLeft /></button
        >
        {#each views as view}<button
            aria-pressed={presentation === view.name}
            onclick={() => (presentation = view.name)}><view.icon />{view.name}</button
          >{/each}
        <button
          aria-label="Toggle publishing advisor"
          aria-pressed={right}
          onclick={() => (right = !right)}><PanelRight /></button
        >
      </div>
    </div>
    {#if !visible.length}<div class="pub-empty">
        No matching releases. <button onclick={clear}>Clear filters</button>
      </div>
    {:else if presentation === 'Board'}
      <div class="pub-track" role="region" aria-label="Release stages">
        {#each stages as stage, j}
          {@const members = visible.filter((x) => x.stage === stage)}
          <div class="pub-lane" style:--tone={colors[j]} class:is-empty={!members.length}>
            <h3>{stage}<b>{members.length}</b></h3>
            {#each members as row (row.r.id)}
              {@const Icon =
                row.p.format.kind === 'video'
                  ? row.item.id === 'RP-002'
                    ? Clapperboard
                    : Video
                  : row.p.format.kind === 'newsletter'
                    ? Mail
                    : FileText}
              <button
                title={[
                  row.p.metadata.title,
                  row.p.route,
                  row.p.window.ref ?? 'Local window',
                  row.authority,
                  row.report?.outcome ?? 'No proof yet',
                  row.next,
                ].join(' · ')}
                class="pub-release"
                aria-label={'Inspect ' + row.item.id}
                aria-pressed={row.item.id === active?.item.id}
                onclick={() => choose(row)}
              >
                <strong><Icon />{row.item.label}</strong>
                <small>{row.item.id} · r{row.r.number}</small>
                {#if !row.hasProof}<span dir="auto"
                    >{row.p.format.kind === 'thread' && row.item.simulation
                      ? 'Five-post rehearsal'
                      : row.p.metadata.title}</span
                  >{/if}
                <b
                  >{row.hasProof
                    ? 'Verified in scope'
                    : row.stage === 'Processing'
                      ? row.flow.state
                      : reason(row)}</b
                >
                {#if !row.hasProof}<small>{row.p.route} · {row.locked ? 'Locked' : 'Draft'}</small>
                  <em>{row.next}</em>{/if}
              </button>
            {:else}<small>—</small>{/each}
          </div>
        {/each}
      </div>
    {:else}
      {#if presentation === 'List'}<label
          >Sort by <select aria-label="Sort release list" bind:value={sort}
            ><option>ID</option><option>Destination</option><option>Stage</option></select
          ></label
        >
      {:else}<small>Read-only Calendar references · window start and latest activity in UTC</small
        >{/if}
      <div class="pub-scroll">
        <table>
          <thead
            ><tr
              ><th>Revision</th><th>Destination</th><th>Stage</th><th
                >{presentation === 'List' ? 'Authority' : 'Window'}</th
              ><th>{presentation === 'List' ? 'Next action' : 'Last event'}</th></tr
            ></thead
          ><tbody>
            {#each sorted as row}<tr
                ><td
                  ><button aria-pressed={active === row} onclick={() => choose(row)}
                    >{row.r.id}</button
                  ></td
                ><td>{row.item.label}</td><td>{row.stage}</td><td
                  >{presentation === 'List' ? row.authority : row.p.window.open}</td
                ><td
                  >{presentation === 'List'
                    ? row.next
                    : (row.flow.last?.observed ?? row.r.created)}</td
                ></tr
              >{/each}
          </tbody>
        </table>
      </div>
    {/if}
    <div class="pub-tail">
      {#if active}<span
          >{active.r.id} · {active.p.intent.destinationChannelRef} · {active.p.intent
            .platformFormatRef} · {active.p.window.ref ?? 'Local window'} · {active.authority}</span
        >{/if}<span><CircleCheck /> {summary.locked} locked</span><span
        ><Send /> {summary.ready} eligible</span
      ><span>{summary.active} active</span><span>{summary.unknown} unknown</span><span
        >{summary.partial} partial</span
      ><span>{summary.held} held</span>
    </div>
  </section>
  {#if right}
    <section class="pub-box pub-advisor">
      <h2><Sparkles /> Publishing Advisor</h2>
      {#each alerts as row}
        <button
          class="pub-alert"
          onclick={() => {
            clear();
            choose(row);
            open(
              row.stage === 'Reconcile'
                ? 'Verification'
                : row.stage === 'Manual'
                  ? 'Delivery'
                  : row.stage === 'Approval'
                    ? 'Approval Review'
                    : 'Preflight',
            );
          }}
        >
          <CircleAlert /><span><strong>{row.item.label}</strong><small>{reason(row)}</small></span
          ><ChevronRight /></button
        >
      {:else}<p>Nothing awaiting review.</p>{/each}
      <small>Local rules · Human review required</small>
    </section>
  {/if}
</div>
