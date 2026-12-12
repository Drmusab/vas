<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { freshness } from '$lib/story-diagnostics/rules';
  import { display } from '$lib/story-diagnostics/models';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w, closeInspector }: { w: DiagnosticsWorkspace; closeInspector: () => void } = $props();
</script>

<Panel title="Diagnostic Inspector" icon="file" detail={w.f.id}>
  {#snippet actions()}<button
      class="sd-mobile-close"
      aria-label="Close diagnostic inspector"
      onclick={closeInspector}>Close</button
    >{/snippet}
  <dl class="sd-properties">
    <div>
      <dt>Finding</dt>
      <dd>{w.f.title}</dd>
    </div>
    <div>
      <dt>Severity</dt>
      <dd><span class="sd-badge" data-tone={w.f.severity}>{w.f.severity}</span></dd>
    </div>
    <div>
      <dt>Disposition</dt>
      <dd>{display(w.f.status)}</dd>
    </div>
    <div>
      <dt>Freshness</dt>
      <dd>
        <span class="sd-badge" data-tone={freshness(w.data, w.f) === 'current' ? 'good' : 'medium'}
          >{freshness(w.data, w.f)}</span
        >
      </dd>
    </div>
    <div>
      <dt>Detection basis</dt>
      <dd>{display(w.f.detectionBasis)}</dd>
    </div>
    <div>
      <dt>Evidence support</dt>
      <dd>{w.f.evidenceStrength} · {w.f.classification}</dd>
    </div>
    <div>
      <dt>Review owner</dt>
      <dd>
        {w.f.ownerModule}
        <button aria-label="Edit review owner" onclick={() => w.open('owner')}>Edit</button>
      </dd>
    </div>
    <div>
      <dt>Repair scope</dt>
      <dd>{w.f.complexity}</dd>
    </div>
  </dl>
  <p class="sd-note">{w.f.explanation}</p>
  <details>
    <summary>Uncertainty & provenance</summary>
    <ul>
      {#each w.f.uncertainties as text}<li>{text}</li>{/each}
    </ul>
    <p>{w.f.origins.join(' · ')}<br />Correlated basis: {w.f.basisGroup}</p>
  </details>
  <div class="sd-actions">
    <button
      class="sd-primary"
      disabled={!['suspected', 'reopened', 'repair-proposed', 'pending-verification'].includes(
        w.f.status,
      )}
      onclick={() => w.open('confirmed')}>Confirm</button
    ><button
      disabled={['dismissed', 'intentional-exception', 'resolved'].includes(w.f.status)}
      onclick={() => w.open('dismissed')}>Dismiss</button
    ><button
      disabled={['dismissed', 'intentional-exception', 'resolved'].includes(w.f.status)}
      onclick={() => w.open('intent')}>Mark intentional</button
    ><button onclick={() => w.open('defer')}>Defer</button><button
      disabled={!['confirmed', 'reopened'].includes(w.f.status)}
      onclick={() => w.open('repair-proposed')}>Send to Repair</button
    ><button
      disabled={['suspected', 'reopened'].includes(w.f.status)}
      onclick={() => w.open('reopened')}>Reopen</button
    ><button disabled={freshness(w.data, w.f) === 'current'} onclick={() => w.open('reassess')}
      >Reassess source</button
    ><button onclick={() => w.open('history')}>Review history</button>
  </div>
  <small>Human review is required. A local sandbox check cannot resolve this finding.</small>
</Panel>
