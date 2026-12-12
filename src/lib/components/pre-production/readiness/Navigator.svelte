<script lang="ts">
  import {
    Clapperboard,
    Mic,
    MonitorPlay,
    Send,
    Video,
    Film,
    ListTree,
    ShieldCheck,
  } from 'lucide-svelte';
  import type { Workspace } from '$lib/readiness/workspace.svelte';
  import Badge from './Badge.svelte';
  let { w }: { w: Workspace } = $props();
  const icons: Record<string, typeof Film> = {
    MG: Clapperboard,
    VO: Mic,
    EDIT: MonitorPlay,
    REVIEW: Send,
    SHOOT: Video,
    FINAL: Film,
  };
  let v = $derived(w.snapshot);
  let visible = $derived(
    w.gates.filter((g) =>
      [
        g.t.title,
        g.t.stage,
        g.status,
        ...g.live.rows.flatMap((r) => [r.rule.title, r.rule.entity, ...r.receiptIds]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(w.search.toLowerCase()),
    ),
  );
</script>

<section class="rd-panel">
  <header><h2><ListTree />Gate Navigator</h2></header>
  <div class="rd-gates">
    {#each visible as g (g.t.id)}{@const Icon = icons[g.t.id] ?? Film}<button
        class:active={w.gate === g.t.id}
        aria-pressed={w.gate === g.t.id}
        title={g.t.stage + ' · ' + g.status}
        onclick={() => w.go(g.t.id)}
        ><Icon /><span
          ><strong>{g.t.title}</strong><small
            >{g.live.rows.filter((r) => r.blocks).length
              ? g.live.rows.filter((r) => r.blocks).length + ' unresolved · '
              : ''}{g.t.stage}</small
          ><Badge value={g.status === 'Awaiting authorization' ? 'Unsigned' : g.status} /></span
        ></button
      >{:else}<p class="rd-empty">No matching gates.</p>{/each}
  </div>
</section>
<section class="rd-panel">
  <header><h2><ShieldCheck />Gate Passport</h2></header>
  <div class="rd-panel-body">
    <strong>{v.a?.id ?? v.saved?.id ?? 'Pending evaluation'}</strong>
    <dl class="rd-dl">
      <dt>Policy revision</dt>
      <dd>{v.p.version}</dd>
      <dt>Deliverable</dt>
      <dd>{v.t.deliverables.join(', ')}</dd>
      <dt>Decision</dt>
      <dd>{v.current ? v.a?.decision : 'Unsigned or inactive'}</dd>
    </dl>
    <button class="rd-wide" onclick={() => w.passport()}>Inspect passport <span>→</span></button>
  </div>
</section>
