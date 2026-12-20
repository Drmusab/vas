<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { Users, BookOpen, Search, Package, ShieldCheck, ClipboardCheck } from 'lucide-svelte';
  import type { RevenueModel } from '$lib/strategy/commercial';
  import { ref, type Desk } from '$lib/strategy/domain';
  import { evidenceFor } from '$lib/strategy/commercial-evidence';
  let { s, m, edit, prepare }: { s: Desk; m: RevenueModel; edit: () => void; prepare: () => void } =
    $props();
  let open = $state(false);
  const icons = [Users, BookOpen, Search, Package, ClipboardCheck, ShieldCheck];
  let stages = $derived([
    ['Need', m.need],
    ['Free', m.free],
    ['Gap', m.gap],
    ['Offer', m.value],
    ['Fulfill', m.fulfillment],
    ['Trust', m.constraint],
  ]);
</script>

<Panel title="Audience-to-Revenue Canvas" prefix="st" icon="users">
  {#snippet actions()}<button onclick={() => (open = true)}>Product bridge</button>{/snippet}
  <div class="me-path">
    {#each stages as row, i}
      {@const Glyph = icons[i]}
      <button title={row[1]} onclick={() => (open = true)}
        ><Glyph size={18} /><b>{row[0]}</b><small>{row[1]}</small></button
      >
    {/each}
  </div>
  <small>{ref(m)} · {m.title} · Free alternative · {m.alternative}</small>
</Panel>
{#if open}
  <dialog use:modal onclose={() => (open = false)} aria-label="Product bridge">
    <header>
      <h2>Content-to-product bridge</h2>
      <button onclick={() => (open = false)}>Close</button>
    </header>
    <h3>{m.title} · {ref(m)}</h3>
    <p>{m.audience} · {m.objective} · {m.evidence}</p>
    {#each stages as row}<div class="me-line"><b>{row[0]}</b><span>{row[1]}</span></div>{/each}
    <p>Reuse route · {m.free} → {m.gap} → {m.value}</p>
    <p>
      {m.id === 'RM-04'
        ? 'Check the rights to the workbook examples and reserve support time.'
        : 'Check reuse rights and ongoing delivery effort.'} Avoid moving essential teaching behind a
      paywall. Alternative · {m.alternative}
    </p>
    <p>{evidenceFor(s).model === ref(m) ? evidenceFor(s).source : 'No matching demand review.'}</p>
    <div class="st-row">
      <button
        onclick={() => {
          open = false;
          edit();
        }}>Edit value and scope</button
      ><button
        onclick={() => {
          open = false;
          prepare();
        }}>Draft from model</button
      >
    </div>
  </dialog>
{/if}
