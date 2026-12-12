<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/runway/workspace.svelte';
  import {
    lanes,
    dependencyTypes,
    clone,
    uid,
    instant,
    iso,
    hours,
    stamp,
    type Edge,
    type Milestone,
  } from '$lib/runway/models';
  let { w }: { w: Workspace } = $props();
  const init = untrack(() => ({ kind: w.dialog, id: w.id, p: w.p, task: w.task }));
  let task = $state(init.task ? clone(init.task) : null);
  let edge = $state<Edge>(
    clone(
      init.p.edges.find((e) => e.id === init.id) ?? {
        id: uid('EDGE'),
        from: init.p.tasks[0]?.id ?? '',
        to: init.p.tasks[1]?.id ?? '',
        type: 'FS',
        lag: 0,
        allowLead: false,
        calendar: init.p.calendar,
      },
    ),
  );
  let gate = $state<Milestone>(
    clone(
      init.p.milestones.find((m) => m.id === init.id) ?? {
        id: uid('GATE'),
        title: '',
        target: init.p.start,
        items: init.task ? [init.task.id] : [],
        protected: true,
      },
    ),
  );
  let after = $state(init.task?.startAfter?.slice(0, 16) ?? ''),
    fixed = $state(init.task?.fixedStart?.slice(0, 16) ?? ''),
    by = $state(init.task?.finishBy?.slice(0, 16) ?? ''),
    target = $state(untrack(() => gate.target.slice(0, 16)));
  let confirm = $state(false);
</script>

{#if init.kind === 'Edit task' && task}
  <h3>{w.item?.title}</h3>
  <div class="rw-fields">
    <label
      >Duration (working minutes)<input
        aria-label="Task duration"
        type="number"
        min="1"
        bind:value={task.minutes}
      /></label
    ><label>Effort (person-minutes)<input type="number" min="0" bind:value={task.effort} /></label
    ><label
      >Execution lane<select bind:value={task.lane}
        >{#each lanes as l}<option>{l}</option>{/each}</select
      ></label
    ><label
      >Working calendar<select aria-label="Task calendar" bind:value={task.calendar}
        >{#each w.ctx.calendars as c}<option>{c.id}</option>{/each}</select
      ></label
    ><label>Earliest start (UTC)<input type="datetime-local" bind:value={after} /></label><label
      >Fixed start (UTC)<input type="datetime-local" bind:value={fixed} /></label
    ><label>Finish by (UTC)<input type="datetime-local" bind:value={by} /></label><label
      >Estimate provenance<select bind:value={task.provenance}
        >{#each ['Expert estimate', 'Initial assumption', 'Verified historical', 'Simulated AI estimate'] as v}<option
            >{v}</option
          >{/each}</select
      ></label
    >
  </div>
  <label>Estimate basis<input aria-label="Estimate basis" bind:value={task.estimateNote} /></label>
  {#each task.demand as d}<div class="rw-fields">
      <label>Resource ID<input bind:value={d.resource} /></label><label
        >Capability<input bind:value={d.capability} /></label
      ><label>Demand (units)<input type="number" min=".01" step=".25" bind:value={d.units} /></label
      >
    </div>{/each}
  <button
    onclick={() => {
      if (!task) return;
      const copy = clone($state.snapshot(task));
      w.edit('Edit ' + copy.id, (p) => {
        if (
          !copy.estimateNote.trim() ||
          copy.demand.some((d) => !d.resource.trim() || !d.capability.trim())
        )
          throw Error('Supply an estimate basis and identified resource demand.');
        Object.assign(
          p.tasks.find((t) => t.id === copy.id)!,
          copy,
          {
            startAfter: after ? after + 'Z' : undefined,
            fixedStart: fixed ? fixed + 'Z' : undefined,
            finishBy: by ? by + 'Z' : undefined,
          },
        );
      });
    }}>Preview task edit</button
  >
{:else if init.kind === 'Dependencies'}<div class="rw-list">
    {#each w.p.edges as e}<button class:active={edge.id === e.id} onclick={() => (edge = clone(e))}
        >{e.from} → {e.to} · {e.type} · {hours(e.lag)}</button
      >{/each}
  </div>
  <button onclick={() => (edge = { ...clone($state.snapshot(edge)), id: uid('EDGE') })}
    >New dependency</button
  >
  <div class="rw-fields">
    {#each ['from', 'to'] as k}{@const key = k as 'from' | 'to'}<label
        >{k === 'from' ? 'Predecessor' : 'Successor'}<select
          aria-label={k === 'from' ? 'Predecessor' : 'Successor'}
          bind:value={edge[key]}
          >{#each w.p.tasks as t}<option value={t.id}
              >{t.id} · {w.ctx.items.find((i) => i.id === t.id)?.title}</option
            >{/each}</select
        ></label
      >{/each}<label
      >Relationship<select aria-label="Dependency type" bind:value={edge.type}
        >{#each dependencyTypes as v}<option>{v}</option>{/each}</select
      ></label
    ><label>Lag (working minutes)<input type="number" bind:value={edge.lag} /></label><label
      >Lag calendar<select bind:value={edge.calendar}
        >{#each w.ctx.calendars as c}<option>{c.id}</option>{/each}</select
      ></label
    ><label class="check"
      ><input type="checkbox" bind:checked={edge.allowLead} />Permit negative lead</label
    >
  </div>
  <div class="rw-inline">
    <button
      onclick={() =>
        w.edit('Change dependency ' + edge.id, (p) => {
          p.edges = [...p.edges.filter((e) => e.id !== edge.id), clone($state.snapshot(edge))];
        })}>Preview dependency</button
    ><button
      disabled={!w.p.edges.some((e) => e.id === edge.id)}
      onclick={() =>
        w.edit(
          'Remove dependency ' + edge.id,
          (p) => (p.edges = p.edges.filter((e) => e.id !== edge.id)),
        )}>Remove dependency</button
    >
  </div>
{:else if init.kind === 'Edit milestone'}<label
    >Select milestone<select
      aria-label="Select milestone"
      value={gate.id}
      onchange={(e) => {
        gate = clone(
          w.p.milestones.find((m) => m.id === e.currentTarget.value) ?? {
            id: uid('GATE'),
            title: '',
            target: w.p.start,
            protected: true,
            items: [],
          },
        );
        target = gate.target.slice(0, 16);
      }}
      ><option value="">New milestone</option>{#each w.p.milestones as m}<option value={m.id}
          >{m.title}</option
        >{/each}</select
    ></label
  >
  <label>Milestone title<input bind:value={gate.title} /></label><label
    >Target (UTC)<input type="datetime-local" bind:value={target} /></label
  ><label
    >Linked work<select multiple bind:value={gate.items}
      >{#each w.p.tasks as t}<option value={t.id}>{t.id}</option>{/each}</select
    ></label
  ><label class="check"
    ><input type="checkbox" bind:checked={gate.protected} />Protected milestone</label
  ><button
    onclick={() =>
      w.edit('Revise milestone ' + gate.title, (p) => {
        if (!gate.title.trim() || !gate.items.length)
          throw Error('Name the milestone and link at least one task.');
        p.milestones = [
          ...p.milestones.filter((m) => m.id !== gate.id),
          { ...clone($state.snapshot(gate)), target: iso(instant(target + 'Z')) },
        ];
      })}>Preview milestone</button
  >
{:else if w.preview && w.changes}<h3>{w.reason}</h3>
  <p>
    {stamp(w.audit.result.finish)} → {stamp(w.preview.result.finish)} UTC · {hours(w.changes.delta)} schedule
    change
  </p>
  <h4>Affected placements</h4>
  {#each w.changes.rows as d}<p>{d.id} · {stamp(d.oldFinish)} → {stamp(d.finish)}</p>{:else}<p>
      No task finish changes.
    </p>{/each}{#each w.changes.gates as g}<article>
      <b>{g.id} · {g.late ? 'Target exceeded' : 'Within target'}</b>
      <p>{stamp(g.old)} → {stamp(g.at)} · driven by {g.drivers.join(', ')}</p>
      <small>Target {stamp(g.oldTarget)} → {stamp(g.target)} UTC</small>
    </article>{/each}<small>Newly critical · {w.changes.newCritical.join(', ') || 'None'}</small>
  {#each w.preview.problems as msg}<p class="warn">{msg}</p>{/each}<label class="check"
    ><input type="checkbox" aria-label="Confirm schedule impact" bind:checked={confirm} />I reviewed
    the changed dates, assumptions and milestone impact.</label
  ><button
    class="rw-primary"
    disabled={!confirm || !w.preview.result.rows.length}
    onclick={() => w.apply()}>Apply to draft</button
  >{/if}
