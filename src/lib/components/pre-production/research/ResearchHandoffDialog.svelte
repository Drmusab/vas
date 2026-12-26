<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { handoffApprovalIssues } from '$lib/research/domain';
  import type { ProductionHandoff } from '$lib/research/models';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  let {
    store,
    handoff,
    onclose,
  }: { store: ResearchStore; handoff: ProductionHandoff; onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  let issues = $derived(handoffApprovalIssues(store.data, handoff));
  onMount(() => dialog.showModal());
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(handoff, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `vas-${store.projectId}-${handoff.destination.toLowerCase().replaceAll(' ', '-')}-preview.json`;
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<dialog
  bind:this={dialog}
  class="research-handoff-dialog"
  {onclose}
  aria-labelledby="research-handoff-title"
>
  <header>
    <span class="eyebrow">PRODUCTION HANDOFF · LOCAL PREVIEW</span><button
      class="icon-button"
      aria-label="Close research handoff"
      onclick={onclose}><Icon name="x" size={18} /></button
    >
  </header>
  <h2 id="research-handoff-title">Research → {handoff.destination}</h2>
  <p>{handoff.proposedOperation}</p>
  <span class="research-status {handoff.approvalState}">{handoff.approvalState}</span>
  <p class="research-flag">Approval is simulated locally. Applied to downstream production: no.</p>
  <h3>Findings and validation</h3>
  {#each handoff.findingIds as id (id)}{@const finding = store.data.findings.find(
      (item) => item.id === id,
    )}
    <p>
      <strong>{finding?.title ?? id}</strong><br />{finding?.summary}
    </p>{/each}{#each handoff.validation as item (item.claimId)}<p>
      <span class="research-status {item.status}">{item.status}</span>
      {store.data.claims.find((claim) => claim.id === item.claimId)?.text}
      <small>· revision {item.revision}</small>
    </p>{/each}
  <h3>Source basis</h3>
  {#each handoff.snapshotIds as id (id)}{@const snapshot = store.data.snapshots.find(
      (item) => item.id === id,
    )}{@const source = store.data.sources.find((item) => item.id === snapshot?.sourceId)}
    <p>
      {source?.title ?? id} · snapshot {snapshot?.version ?? '?'}<br /><small>{id}</small>
    </p>{/each}
  <h3>Limitations retained</h3>
  <ul>
    {#each handoff.limitations as limitation, index (index)}<li>{limitation}</li>{/each}
  </ul>
  {#if issues.length}<div class="research-flag">
      <div>
        <strong>Approval needs attention</strong>
        <ul>
          {#each issues as issue, index (index)}<li>{issue}</li>{/each}
        </ul>
      </div>
    </div>{/if}
  <details>
    <summary>Inspect normalized payload</summary>
    <pre class="research-json">{JSON.stringify(handoff, null, 2)}</pre>
  </details>
  <footer>
    <button class="button" onclick={download}
      ><Icon name="download" size={14} />Download JSON preview</button
    ><button
      class="button"
      disabled={handoff.approvalState !== 'pending'}
      onclick={() => store.reviewHandoff(handoff.id, 'rejected')}>Reject</button
    ><button
      class="button primary"
      disabled={Boolean(issues.length) || handoff.approvalState !== 'pending'}
      onclick={() => store.reviewHandoff(handoff.id, 'approved')}>Approve local preview</button
    >
  </footer>
</dialog>

<style>
  .research-handoff-dialog {
    width: min(760px, calc(100vw - 32px));
    max-height: 88dvh;
    overflow: auto;
    padding: 23px;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .research-handoff-dialog::backdrop {
    background: #030c12b3;
  }
  .research-handoff-dialog header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  .research-handoff-dialog h2 {
    font-size: 22px;
    margin: 13px 0;
  }
  .research-handoff-dialog h3 {
    font-size: 13px;
    margin: 20px 0 8px;
  }
  .research-handoff-dialog p,
  .research-handoff-dialog li {
    font-size: 12px;
    line-height: 1.8;
    margin: 9px 0;
  }
  .research-handoff-dialog small {
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .research-handoff-dialog ul {
    padding-inline-start: 20px;
  }
  .research-handoff-dialog summary {
    font-size: 12px;
    color: var(--teal);
    cursor: pointer;
    margin: 16px 0;
  }
  .research-handoff-dialog footer {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    border-top: 1px solid var(--border);
    padding-top: 16px;
    margin-top: 18px;
  }
  .research-handoff-dialog .research-flag {
    margin: 14px 0;
  }
</style>
