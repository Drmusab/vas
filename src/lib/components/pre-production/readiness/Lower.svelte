<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { time, type Workspace } from '$lib/readiness/workspace.svelte';
  import { FileCheck2, ShieldCheck, Clock3 } from 'lucide-svelte';
  let { w }: { w: Workspace } = $props();
  let v = $derived(w.snapshot);
</script>

<div class="rd-bottom">
  <Panel title="Evidence & Approval Receipts" icon="file" prefix="rd" collapsible>
    <div class="rd-tabs">
      {#each ['All', 'Approvals', 'Validations', 'Clearance'] as c}<button
          class:active={w.category === c}
          onclick={() => (w.category = c)}>{c}</button
        >{/each}
    </div>
    <div class="rd-wallet">
      {#each w.wallet as r}<button onclick={() => w.inspectReceipt(r.id)}
          ><FileCheck2 /><strong>{r.module} · {r.category}</strong><span>{r.id}</span><small
            >{r.revision} · {r.result}</small
          ></button
        >{:else}<p>No matching evidence receipts.</p>{/each}
      {#if w.category === 'All' || w.category === 'Approvals'}{#each v.session.decisions as a}<button
            onclick={() => w.passport(a.id)}
            ><ShieldCheck /><strong>Local authorization</strong><span>{a.id}</span><small
              >{a.decision}</small
            ></button
          >{/each}{/if}
    </div>
  </Panel>
  <Panel title="Evidence Drift Sentinel" icon="scan" prefix="rd" collapsible
    ><div class="rd-drift">
      <ShieldCheck />
      <div>
        <strong
          >{v.changes.length
            ? v.changes.length + ' material changes'
            : v.status === 'Expired'
              ? 'Authorization expired'
              : 'No new blocking drift'}</strong
        ><small
          >{v.changes[0]?.reason ??
            v.live.rows.filter((r) => r.blocks).length + ' existing requirement findings'}</small
        >
      </div>
    </div>
    <button class="rd-wide" onclick={() => w.open('Change monitor')}
      >Inspect changes <span>→</span></button
    ></Panel
  >
  <Panel title="Decision Audit Trail" icon="timeline" prefix="rd" collapsible
    ><div class="rd-events">
      {#each w.events.slice(0, 3) as e}<div>
          <Clock3 /><span><strong>{e.event}</strong><small>{time(e.at)} · {e.actor}</small></span>
        </div>{/each}
    </div>
    <button class="rd-wide" onclick={() => w.open('Decision audit')}
      >View history <span>→</span></button
    ></Panel
  >
</div>
<footer class="rd-foot">
  <button onclick={() => w.open('Planning assistance')}>Planning assistance</button><button
    onclick={() => w.open('Handoff preview')}>Inspect handoff preview</button
  ><span class="rd-spacer"></span><span>Session-local · simulated reviewer identities</span>
</footer>
