<script lang="ts">
  import { PanelsTopLeft, Users, Split, History, Activity, ChevronDown } from 'lucide-svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import type { Workspace } from '$lib/runway/workspace.svelte';
  import { hours, stamp } from '$lib/runway/models';
  import { differences } from '$lib/runway/analysis';
  let { w }: { w: Workspace } = $props();
  const tabs = [
    'Execution overview',
    'Capacity & conflicts',
    'Baseline vs forecast',
    'What-if / scenario',
    'Recovery receipts',
  ];
  let diff = $derived(w.base && w.forecast ? differences(w.base.result, w.forecast.result) : null);
</script>

<section class="rw-panel rw-dock">
  <header>
    <h2><PanelsTopLeft />Runway Control Dock</h2>
    <nav aria-label="Control dock">
      {#each tabs as tab}<button
          class:active={w.tab === tab}
          onclick={() => {
            w.tab = tab;
            w.dock = true;
          }}>{tab}</button
        >{/each}
    </nav>
    <button
      aria-label="Toggle control dock"
      aria-expanded={w.dock}
      onclick={() => (w.dock = !w.dock)}><ChevronDown /></button
    >
  </header>
  {#if w.dock}{#if w.tab === tabs[0]}<div class="rw-cards">
        <Panel title="Critical path" icon="network" prefix="rw"
          ><strong>{w.audit.result.rows.filter((r) => r.critical).length} critical tasks</strong
          >{#each w.audit.result.paths as chain}<p>
              {chain.join(' → ')}
            </p>{/each}{#if w.audit.result.truncated}<small>Showing the first 64 paths.</small
            >{/if}</Panel
        >
        <Panel title="Capacity conflicts" icon="users" prefix="rw"
          ><strong>{w.audit.conflicts.length} intervals</strong>
          <p>
            {w.ctx.resources.rows.length ? w.ctx.resources.revision : 'Missing Resources snapshot'}
          </p>
          <button onclick={() => (w.tab = tabs[1])}>Inspect capacity</button></Panel
        >
        <Panel title="Baseline vs forecast" icon="timeline" prefix="rw"
          ><strong
            >{w.base && w.forecast
              ? hours(w.base.result.minutes) + ' → ' + hours(w.forecast.result.minutes)
              : 'Awaiting approved baseline'}</strong
          >
          <p>{diff?.rows.length ?? 0} changed placements</p>
          <button onclick={() => (w.tab = tabs[2])}>View projection</button></Panel
        >
        <Panel title="What-if" icon="workflow" prefix="rw"
          ><strong>{w.mode}</strong>
          <p>{w.p.assumptions.at(-1) ?? 'Reference duration estimates and sequencing.'}</p>
          <button onclick={() => w.open('Scenario sandbox')}>Compare scenarios</button></Panel
        >
        <Panel title="Recovery decisions" icon="clipboard" prefix="rw"
          ><strong>{w.receipts.length} receipts</strong>
          <p>{w.receipts.at(-1)?.decision ?? 'No decisions recorded.'}</p>
          <button onclick={() => (w.tab = tabs[4])}>View ledger</button></Panel
        >
      </div>
    {:else if w.tab === tabs[1]}<div class="rw-inside">
        <h3><Users />Resource feasibility</h3>
        <small
          >{w.ctx.fixture ? 'Fixture capacity' : 'Supplied capacity'} · {w.ctx.resources
            .revision}</small
        >{#each w.audit.conflicts as c}<article>
            <b>{c.resource} · {c.state}</b>
            <p>
              {stamp(c.from)} → {stamp(c.to)} UTC · demand {c.load} / available {c.available} units ·
              {c.ids.join(', ')}
            </p>
            <button
              onclick={() => {
                w.select(c.ids[0]);
                w.open('Recovery planner');
              }}>Review options</button
            >
          </article>{:else}<p>
            {!w.ctx.resources.rows.length
              ? 'Capacity data is missing.'
              : w.audit.result.rows.length
                ? 'No conflicts detected over scheduled working intervals.'
                : 'Compute a valid schedule to evaluate capacity.'}
          </p>{/each}<button onclick={() => w.open('Capacity snapshot')}
          >Inspect or import snapshot</button
        >
      </div>
    {:else if w.tab === tabs[2]}<div class="rw-inside">
        <h3><Activity />Forecast monitoring</h3>
        {#if w.base && w.forecast && diff}<p>
            {stamp(w.base.result.finish)} → {stamp(w.forecast.result.finish)} UTC · {hours(
              diff.delta,
            )} difference
          </p>
          <small>{w.ctx.actuals.length} supplied progress observations</small
          >{#each diff.rows as d}<p>
              {d.id} · {stamp(d.oldFinish)} → {stamp(d.finish)}
            </p>{/each}{#each diff.gates as g}<p>
              {g.id} · {stamp(g.old)} → {stamp(g.at)} · {g.late ? 'late' : 'within target'}
            </p>{/each}<button onclick={() => w.open('Forecast review')}
            >Inspect forecast assumptions</button
          >{:else}<p>Approve a baseline to establish a forecast.</p>{/if}
      </div>
    {:else if w.tab === tabs[3]}<div class="rw-inside">
        <h3><Split />Scenario comparison</h3>
        <p>
          {w.mode} · {stamp(w.audit.result.finish)} UTC · {w.audit.conflicts.length} capacity findings
        </p>
        {#each w.p.assumptions as note}<p>{note}</p>{/each}<button
          onclick={() => w.open('Scenario sandbox')}>Open scenario sandbox</button
        >
      </div>
    {:else}<div class="rw-inside">
        <h3><History />Recovery decision receipts</h3>
        {#each [...w.receipts].reverse() as r}<details>
            <summary>{r.decision}</summary>
            <p>{r.id} · {r.author} · {r.at}</p>
            <p>{r.trigger} · {r.tradeoff}</p>
            <p>Compared {r.alternatives.join(' · ')}</p>
            <p>{stamp(r.before)} → {stamp(r.after)} · {r.revision}</p>
            <p>{r.assumptions.join(' · ')}</p>
            <small>Baseline {r.baseline || 'unapproved'} · Actual outcome pending</small>
          </details>{:else}<p>No recovery decisions recorded.</p>{/each}
      </div>{/if}{/if}
</section>
