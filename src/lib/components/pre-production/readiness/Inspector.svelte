<script lang="ts">
  import {
    ListChecks,
    ShieldCheck,
    ShieldAlert,
    CalendarClock,
    CheckCircle2,
    AlertTriangle,
  } from 'lucide-svelte';
  import { time, type Workspace } from '$lib/readiness/workspace.svelte';
  let { w }: { w: Workspace } = $props();
  let v = $derived(w.snapshot);
</script>

<section class="rd-panel rd-inspector">
  <header><h2><ListChecks />Decision Inspector</h2></header>
  <div class="rd-panel-body">
    <div class="rd-decision" class:hold={v.live.outcome === 'Blocked' || v.status === 'STALE'}>
      {#if v.current}<ShieldCheck />{:else}<ShieldAlert />{/if}
      <div>
        <strong>{v.status}</strong><small
          >{v.current ? 'Local sign-off recorded' : v.live.outcome}</small
        >
      </div>
    </div>
    <dl class="rd-dl">
      <dt>Target</dt>
      <dd>{v.t.title}</dd>
      <dt>Policy</dt>
      <dd>{v.p.name} v{v.p.version}</dd>
      <dt>Evaluation</dt>
      <dd>{v.saved?.id ?? 'Pending'}</dd>
      <dt>Approval</dt>
      <dd>
        {v.current
          ? v.a?.approvals.map((a) => a.role).join(', ')
          : v.session.request
            ? v.session.request.approvals.length + ' / ' + v.p.roles.length + ' roles signed'
            : 'Local sign-off required'}
      </dd>
      <dt>Valid until</dt>
      <dd>{v.current ? time(v.a?.expires ?? '') + ' UTC' : '—'}</dd>
    </dl>
    <h3>Decision reasons</h3>
    {#each v.live.rows.filter((r) => r.blocks || r.status === 'Waived').slice(0, 3) as row}<button
        class="rd-reason"
        onclick={() => w.inspect(row.rule.id)}
        ><AlertTriangle />{row.rule.title} · {row.status}</button
      >{/each}
    {#if v.live.rows.some((r) => r.status === 'Passed')}<p class="rd-success">
        <CheckCircle2 />{v.live.rows.filter((r) => r.status === 'Passed').length} evidence checks passed
      </p>{/if}
    {#if v.changes.length}<p class="rd-alert"><CalendarClock />{v.changes[0].reason}</p>{/if}
    {#if v.live.reasons.length && !v.live.rows.length}<p>{v.live.reasons[0]}</p>{/if}
    <button class="rd-wide" onclick={() => w.open('Authorization review')}
      >Review decision <span>→</span></button
    >
  </div>
</section>
<section class="rd-panel rd-scope">
  <header><h2><ShieldCheck />{v.current ? 'Authorization scope' : 'Proposed scope'}</h2></header>
  <div class="rd-panel-body">
    <div class="rd-permit">
      <h3>{v.current ? 'Permitted actions' : 'Eligible for approval'}</h3>
      {#each (v.current ? v.a!.scope : v.live.scope).allowed as id}<div>
          ✓ {w.label(id)}
        </div>{:else}<div>None</div>{/each}
    </div>
    <div class="rd-prohibit">
      <h3>Prohibited actions</h3>
      {#each (v.current ? v.a!.scope : v.live.scope).prohibited as id}<div>
          ⊘ {w.label(id)}
        </div>{/each}
    </div>
  </div>
</section>
