<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import type { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  let { w }: { w: CompareWorkspace } = $props();
</script>

<Panel prefix="cv" title="Change Inspector" icon="clipboard" detail={w.change?.layer ?? ''}>
  {#if w.change}{@const c = w.change}
    <h3>{c.summary}</h3>
    <dl class="cv-props">
      <div>
        <dt>Entity</dt>
        <dd>{[...new Set([...c.left, ...c.right])].join(' · ')}</dd>
      </div>
      <div>
        <dt>Change</dt>
        <dd>{c.layer} · {c.kind}</dd>
      </div>
      <div>
        <dt>Decision</dt>
        <dd><span class="cv-chip">{w.verdict(c)}</span></dd>
      </div>
      <div>
        <dt>Risk</dt>
        <dd data-risk={c.risk}>{c.risk}</dd>
      </div>
      <div>
        <dt>Alignment</dt>
        <dd><button onclick={() => w.open('Entity alignment')}>{w.group?.method}</button></dd>
      </div>
    </dl>
    <div class="cv-note">
      <strong>{c.layer === 'Semantic' ? 'Potential meaning shift' : 'Observed difference'}</strong>
      <p>
        {c.warning?.explanation ??
          (c.field === 'order' ? 'Narrative position ' + c.before + ' → ' + c.after : c.summary)}
      </p>
      {#if c.warning}<small>{c.warning.basis} · {c.warning.uncertainty}</small>{/if}
    </div>
    <div class="cv-ref-list">
      {#each [...new Set([...w.left, ...w.right].flatMap( (u) => u.refs.map((r) => r.target) ))].slice(0, 6) as ref}<button
          onclick={() => w.open('Reference details', ref)}>{ref}</button
        >{/each}
    </div>
    <div class="cv-inspect-actions">
      <button
        class="cv-accent"
        disabled={c.kind === 'Unresolved'}
        onclick={() => w.open('Review change', 'Accepted')}>✓ Accept change</button
      ><button onclick={() => w.open('Review change', 'Rejected')}>Reject change</button><button
        onclick={() => w.open('Review change', 'Request verification')}>Request verification</button
      ><button onclick={() => w.open('Review change', 'Needs review')}>Review options</button>
    </div>
    {#if c.kind === 'Unresolved'}<button onclick={() => w.open('Entity alignment')}
        >Resolve alignment</button
      >{/if}
    <details>
      <summary>Related changes and provenance</summary>
      <div class="cv-ref-list">
        {#each w.all.filter((row) => row.group === c.group && row.id !== c.id) as row}<button
            onclick={() => w.jump(row)}>{row.layer} · {row.summary}</button
          >{/each}
      </div>
      {#if !w.blind}<small>Source revisions · {w.a.revision} → {w.b.revision}</small>{/if}<button
        onclick={() => w.open('Adoption plan')}>Preview handoff</button
      >
    </details>
    <small class="cv-id">Change ID · {c.id}</small>
  {:else}<p>Select a change to inspect it.</p>{/if}
</Panel>
