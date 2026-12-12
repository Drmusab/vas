<script lang="ts">
  import {
    ScanLine,
    ChevronRight,
    ChevronLeft,
    GitBranch,
    ShieldCheck,
    CalendarDays,
    Layers,
    Clock3,
  } from 'lucide-svelte';
  import type { Workspace } from '$lib/runway/workspace.svelte';
  import { hours, stamp, instant } from '$lib/runway/models';
  import { relatives } from '$lib/runway/engine';
  let { w }: { w: Workspace } = $props();
  let row = $derived(w.audit.result.rows.find((r) => r.id === w.id)),
    edge = $derived(w.p.edges.find((e) => e.id === w.id)),
    gate = $derived(w.p.milestones.find((g) => g.id === w.id)),
    index = $derived(w.visible.findIndex((i) => i.id === w.id));
</script>

<section class="rw-panel rw-inspector">
  <header>
    <h2><ScanLine />Scheduling Inspector</h2>
    <div class="rw-inline">
      <button
        aria-label="Previous task"
        disabled={index <= 0}
        onclick={() => w.locate(w.visible[index - 1].id)}><ChevronLeft /></button
      ><button
        aria-label="Next task"
        disabled={index >= w.visible.length - 1 || !w.visible.length}
        onclick={() => w.locate(w.visible[index + 1].id)}><ChevronRight /></button
      >
    </div>
  </header>
  <div class="rw-inside">
    {#if w.kind === 'Task' && w.task && w.item}<div class="rw-selected">
        <Layers />
        <div><strong>{w.item.title}</strong><small>{w.item.package} · {w.id}</small></div>
      </div>
      <dl>
        <dt>Earliest start</dt>
        <dd>{stamp(row?.start ?? null)}</dd>
        <dt>Earliest finish</dt>
        <dd>{stamp(row?.finish ?? null)}</dd>
        <dt>Duration / effort</dt>
        <dd>{hours(w.task.minutes)} / {hours(w.task.effort)}</dd>
        <dt>Calendar</dt>
        <dd>{w.task.calendar} · {w.ctx.calendars.find((c) => c.id === w.task?.calendar)?.zone}</dd>
        <dt>Latest start</dt>
        <dd>{stamp(row?.latestStart ?? null)}</dd>
        <dt>Latest finish</dt>
        <dd>{stamp(row?.latestFinish ?? null)}</dd>
        <dt>Total / free float</dt>
        <dd>{row ? hours(row.float) + ' / ' + hours(row.free) : 'Unavailable'}</dd>
      </dl>
      <button class="rw-primary" onclick={() => w.open('Edit task')}
        >Edit schedule assignment</button
      >
      <details open>
        <summary><GitBranch />Critical path</summary>
        <p>
          {row?.critical
            ? 'Drives logical project completion.'
            : row
              ? 'Has scheduling flexibility.'
              : 'No valid placement.'}
        </p>
        <small
          >Start controlled by {row?.blockers.join(', ') ||
            'project start or task constraint'}.</small
        >
      </details>
      <details open>
        <summary><ShieldCheck />Conflict / risk</summary
        >{#each w.audit.conflicts.filter((c) => c.ids.includes(w.id)) as c}<p class="warn">
            {c.state} · {c.resource}
          </p>{:else}<small
            >{row
              ? 'No capacity conflict in the modeled intervals.'
              : 'Capacity requires a valid placement.'}</small
          >{/each}{#each w.audit.result.findings.filter((f) => f.ids.includes(w.id)) as f}<p>
            {f.message}
          </p>{/each}
      </details>
      <details open>
        <summary><Clock3 />Estimate & recovery</summary>
        <p>{w.task.provenance} · {w.task.estimateNote}</p>
        {#if w.task.min || w.task.max}<small
            >Illustrative bounds {hours(w.task.min ?? w.task.minutes)} – {hours(
              w.task.max ?? w.task.minutes,
            )}</small
          >{/if}<button onclick={() => w.open('Recovery planner')}>Compare recovery options</button>
      </details>
      <details open={w.xray}>
        <summary><GitBranch />Dependency X-Ray</summary>
        <p>Upstream · {relatives(w.p.edges, w.id, true).join(', ') || 'None'}</p>
        <p>Downstream · {relatives(w.p.edges, w.id).join(', ') || 'None'}</p>
        {#each w.p.edges.filter((e) => e.from === w.id || e.to === w.id) as e}<button
            onclick={() => w.select(e.id, 'Dependency')}>{e.from} → {e.to} · {e.type}</button
          >{/each}<small
          >Linked gates · {w.p.milestones
            .filter((m) =>
              m.items.some((i) => i === w.id || relatives(w.p.edges, w.id).includes(i)),
            )
            .map((m) => m.title)
            .join(' · ') || 'None'}</small
        >
      </details>
      <button onclick={() => w.open('Contract sources')}>Blueprint · {w.item.refs[0]}</button>
    {:else if edge}<div class="rw-selected">
        <GitBranch /><strong>{edge.from} → {edge.to}</strong>
      </div>
      <dl>
        <dt>Dependency</dt>
        <dd>{edge.type}</dd>
        <dt>Lag / lead</dt>
        <dd>{hours(edge.lag)}</dd>
        <dt>Lag calendar</dt>
        <dd>{edge.calendar}</dd>
      </dl>
      <p>
        {w.audit.result.findings.find((f) => f.code === 'dependency')?.message ??
          'Validated dependency.'}
      </p>
      <button onclick={() => w.open('Dependencies')}>Edit dependency</button>
    {:else if gate}{@const modeled = w.audit.result.gates.find((m) => m.id === gate.id)}
      <div class="rw-selected"><CalendarDays /><strong>{gate.title}</strong></div>
      <dl>
        <dt>Target</dt>
        <dd>{stamp(instant(gate.target))}</dd>
        <dt>Projected</dt>
        <dd>{stamp(modeled?.at ?? null)}</dd>
        <dt>Protection</dt>
        <dd>{gate.protected ? 'Protected' : 'Advisory'}</dd>
        <dt>Driving tasks</dt>
        <dd>{modeled?.drivers.join(', ') ?? 'Unscheduled'}</dd>
      </dl>
      <button onclick={() => w.open('Edit milestone')}>Edit milestone</button>
    {:else}<p>Select a task, dependency or milestone.</p>{/if}
  </div>
</section>
