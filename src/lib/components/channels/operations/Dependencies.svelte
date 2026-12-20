<script lang="ts">
  import { Network, PanelsTopLeft, Route, ChevronRight } from 'lucide-svelte';
  import {
    sev,
    columns,
    caps,
    open,
    message,
    stamp,
    type ProposalTarget,
  } from '$lib/channels/operations/domain';
  import { edit } from '$lib/channels/operations/actions';
  import { stage } from '$lib/channels/operations/review';
  import { channelName } from '$lib/channels/operations/impact';
  import type { Props } from '$lib/channels/operations/selectors';
  let { q, x, m, a, s, small }: Props = $props();
  let receiver = $state<ProposalTarget>('Channels → Distribution');
  let nodes = $derived(
    [
      ...a.impact.filter((z) => z.level !== 'Unaffected').slice(0, 5),
      ...a.impact.filter((z) => z.level === 'Unaffected'),
    ].slice(0, 6),
  );
</script>

{#if small || s.mode === 'Blast Radius'}
  <section class="op-card blast">
    <div class="op-row">
      <h2><Network />Operational Blast Radius</h2>
      <button
        class="right"
        aria-label="Open blast radius"
        onclick={() => open(s, small ? 'Blast Radius' : 'Creative Continuity')}
        ><ChevronRight /></button
      >
    </div>
    <div class="op-graph">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
        >{#each nodes as z, i}
          <path
            d={'M50 50 C' +
              (i % 2 ? 68 : 32) +
              ' 50 ' +
              (i % 2 ? 58 : 42) +
              ' ' +
              (16 + Math.floor(i / 2) * 34) +
              ' ' +
              (i % 2 ? 80 : 20) +
              ' ' +
              (16 + Math.floor(i / 2) * 34)}
            fill="none"
            stroke={z.level === 'Confirmed' ? '#e78687' : '#38bdb7'}
            stroke-dasharray={z.level === 'Confirmed' ? undefined : '4 3'}
            stroke-width="1.4"
            vector-effect="non-scaling-stroke"
          />{/each}</svg
      >
      <b class="hub" data-state={x.severity}
        >{x.id}<small>{sev(x.severity)} · {columns[x.cap]}</small></b
      >
      {#each nodes as z, i}<button
          style:grid-row={1 + Math.floor(i / 2)}
          style:grid-column={i % 2 ? 3 : 1}
          aria-pressed={a.node?.ref === z.ref}
          onclick={() => {
            s.node = z.ref;
            open(s, 'Blast Radius');
          }}>{z.ref}<small data-state={z.level}>{z.level}</small></button
        >{/each}
    </div>
    {#if !small && a.node}
      <div class="op-row">
        {#each a.impact as z}<button
            aria-pressed={a.node.ref === z.ref}
            onclick={() => (s.node = z.ref)}>{z.ref} · {z.level}</button
          >{/each}
      </div>
      <div class="op-box">
        <h3>{a.node.owner} · {a.node.level}</h3>
        <p>{a.node.path.join(' → ')}</p>
        <p>
          {a.node.why}. {a.node.level === 'Unaffected'
            ? 'Independent work can continue.'
            : 'Check dependent releases and hold uncertain operations for owner review.'}
        </p>
        <small>{a.node.refs.join(', ')} · {stamp(a.node.at)} · projected dependencies only</small>
      </div>
      <button onclick={() => open(s, 'Creative Continuity')}>Review release consequences</button
      >{/if}
  </section>{/if}
{#if small || s.mode === 'Capability Health'}
  <section class="op-card health">
    <h2><PanelsTopLeft />Capability Health Matrix</h2>
    <div class="op-scroll">
      <table>
        <thead
          ><tr
            ><th>Channel</th>{#each caps as k}<th>{columns[k]}</th>{/each}</tr
          ></thead
        ><tbody>
          {#each m.destinations as ch}<tr
              ><td>{channelName(q, ch.id)}</td>{#each m.matrix.filter((h) => h.id === ch.id) as h}
                <td
                  >{#if m.metric?.[1] === 'Capability Health' && !m.metric[2].includes(h.id + ' · ' + h.cap)}—{:else}<button
                      class="op-chip"
                      data-state={h.state}
                      aria-label={ch.id + ' ' + h.cap + ' ' + h.state}
                      title={h.limit}
                      onclick={() => {
                        s.cell = { channel: ch.id, cap: h.cap };
                        open(s, 'Capability Health');
                      }}>{h.state}</button
                    >{/if}</td
                >{/each}</tr
            >{/each}
        </tbody>
      </table>
    </div>
    {#if !small && !m.cell}No degraded capabilities in scope.{/if}
    {#if !small && m.cell}
      {@const h = m.cell}
      <div class="op-box">
        <h3>{h.id} · {columns[h.cap]} · {h.state}</h3>
        <p>
          Connected Channels · {h.op} · {h.status ?? 'Unknown route'} · {h.scope.join(', ') ||
            'Unknown scope'}
        </p>
        <p>{h.limit}</p>
        <p>
          Observed {stamp(h.at)} · {h.permission?.evidenceFreshness ?? 'Unknown'} · {h.refs.join(
            ' · ',
          ) || 'No supporting snapshot'}
        </p>
        <p>
          Action authorization · {h.permission?.actionAuthorization ?? 'Unknown'}. Verify the
          current capability and effective scope before any action.
        </p>
        <div class="op-row">
          {#each h.affected as y}<button
              onclick={() => {
                s.filters.metric = '';
                s.filters.phase = '';
                s.filters.severity = '';
                s.filters.search = '';
                s.filters.category = '';
                s.filters.days = 90;
                open(s, 'Incident Focus', y);
              }}>{y.id} · {y.operationRefs.join(', ') || 'Inspect'}</button
            >{:else}No active incident for this capability.{/each}
        </div>
        <details>
          <summary>Permission layers</summary>{#each h.permission?.layerResults ?? [] as row}<p>
              {row.label} · {row.outcome}
            </p>{/each}
        </details>
      </div>{/if}
  </section>{/if}
{#if small || s.mode === 'Creative Continuity'}
  <section class="op-card continuity">
    <h2><Route />Creative Continuity Planner</h2>
    <div class="op-scroll">
      <table>
        <thead
          ><tr
            ><th>Release</th><th>Channel</th><th>Disposition</th>{#if !small}<th>Slack</th><th
                >Reason</th
              >{/if}</tr
          ></thead
        ><tbody>
          {#each m.works as w}<tr class:chosen={w.ref === m.selected?.ref}
              ><td
                ><button
                  class="op-link"
                  onclick={() => {
                    s.work = w.ref;
                    open(s, 'Creative Continuity');
                  }}>{w.ref.replace('REL-', '')}</button
                ></td
              ><td>{channelName(q, w.channel)}</td><td data-state={w.disposition}
                >{w.disposition}</td
              >{#if !small}<td>{w.slack === null ? 'Unknown' : w.slack + ' min'}</td><td
                  >{w.reason}</td
                >{/if}</tr
            >{:else}<tr><td colspan="3">No matching releases</td></tr>{/each}
        </tbody>
      </table>
    </div>
    {#if !small && m.selected}
      {@const w = m.selected}
      <div class="op-box">
        <h3>{w.ref} · {w.plan} · {w.deadline}</h3>
        <p>
          {w.reason} Required route · {w.channel} / publish. Optional analytics and community reads remain
          separate.
        </p>
        <p>
          {w.impact.join(' · ') || 'No direct incident'} · {w.constraints.join(', ') ||
            'No declared dependencies'}
        </p>
        <p>
          Remaining work · {w.estimate === null ? 'Unknown' : w.estimate + ' min'}. Slack equals the
          confirmed deadline less current time and prep estimate. A direct incident adds a simulated
          60-minute recovery allowance. This estimate can change.
        </p>
      </div>
      <label
        >Continuity proposal for {x.id}<textarea
          aria-label="Continuity proposal"
          value={x.draft.continuity}
          oninput={(e) => edit(q, x, { continuity: e.currentTarget.value })}></textarea></label
      >
      <div class="op-row">
        <button disabled={!x.undo.length} onclick={() => edit(q, x, 'Undo')}>Undo</button><button
          disabled={!x.redo.length}
          onclick={() => edit(q, x, 'Redo')}>Redo</button
        >
        <select aria-label="Continuity owner" bind:value={receiver}
          ><option>Channels → Distribution</option><option>Channels → Publishing</option><option
            >Calendar</option
          ></select
        >
        <button onclick={() => message(s, stage(q, x, receiver, w.ref))}
          >Stage for human review</button
        >
      </div>
      <p>
        Offline editing and independent production work can continue. The proposal cannot lift holds
        or change a schedule.
      </p>
    {/if}
  </section>{/if}
