<script lang="ts">
  import { ArrowRight, X } from 'lucide-svelte';
  import type { HomeSystemHealthSummary } from '$lib/workspaces/home-command-center';

  let {
    health,
    acknowledgedKeys,
    compact = false,
    onacknowledge,
  }: {
    health: HomeSystemHealthSummary;
    acknowledgedKeys: readonly string[];
    compact?: boolean;
    onacknowledge: (key: string) => void;
  } = $props();

  let ackSet = $derived(new Set(acknowledgedKeys));
  let visibleFindings = $derived(health.doctorFindings.filter((f) => !ackSet.has(f.id)));
  let acknowledgedCount = $derived(health.doctorFindings.length - visibleFindings.length);
  let showAcknowledged = $state(false);
</script>

<section class="vp-panel vp-panel-body" aria-label="System health overview">
  <div class="vp-head">
    <h2>System health &amp; diagnostics</h2>
    <span class="vp-chip health-chip" data-health={health.overall}>
      {health.overall}
    </span>
  </div>

  <dl class="health-overview-grid">
    <div class="health-overview-tile">
      <dt>Workspaces ({health.evaluatedWorkspaces}/{health.totalActiveWorkspaces} evaluated)</dt>
      <dd>
        {health.workspaces.healthy} healthy · {health.workspaces.warning} warning ·
        {health.workspaces.critical} critical
      </dd>
      <small>{health.workspaces.unknown} unknown — insufficient evidence is never healthy</small>
    </div>

    <div class="health-overview-tile">
      <dt>Scoped connections</dt>
      <dd>{health.scopedConnections.connected}/{health.scopedConnections.total} connected</dd>
      <small>
        {#if health.scopedConnections.unknown}
          {health.scopedConnections.unknown} unknown ·
        {/if}
        local simulation
        {#if health.scopedConnections.outOfScopeCount > 0}
          · {health.scopedConnections.outOfScopeCount} demo/other excluded
        {/if}
      </small>
    </div>

    <div class="health-overview-tile">
      <dt>Approvals &amp; runs</dt>
      <dd>{health.scopedApprovals.pending} pending approvals</dd>
      <small>
        {health.scopedFailedRuns} failed run(s) · {health.scopedIncidents} simulated incident(s)
        {#if health.scopedApprovals.outOfScopeCount > 0}
          · {health.scopedApprovals.outOfScopeCount} out-of-scope excluded
        {/if}
      </small>
    </div>

    <div class="health-overview-tile">
      <dt>Storage &amp; contracts</dt>
      <dd>
        {#if health.storageState === 'saved'}
          Browser catalog saved
        {:else if health.storageState === 'unsaved'}
          Unsaved changes
        {:else}
          Storage issue
        {/if}
      </dd>
      <small>
        {health.suspendedContracts} suspended · {health.unsignedContracts} unsigned ·
        {health.expiringSoonCount} expiring ≤3d
      </small>
    </div>
  </dl>

  {#if !compact}
    <div class="doctor-subhead">
      <div class="vp-head">
        <h3>Health Doctor ({visibleFindings.length} active)</h3>
        {#if acknowledgedCount > 0}
          <button
            type="button"
            class="vp-secondary compact-btn"
            aria-expanded={showAcknowledged}
            onclick={() => (showAcknowledged = !showAcknowledged)}
          >
            {showAcknowledged ? 'Hide' : 'Show'} acknowledged ({acknowledgedCount})
          </button>
        {/if}
      </div>

      {#if visibleFindings.length}
        <ul class="health-overview-alerts" aria-label="Workspace health doctor findings">
          {#each visibleFindings as finding (finding.id)}
            <li>
              <span class="vp-chip health-chip" data-health={finding.state}>{finding.state}</span>
              <span class="vp-grow">
                <strong dir="auto">{finding.workspaceName} · {finding.dimensionLabel}</strong>
                <small dir="auto" class="finding-detail">
                  {finding.evidence}
                  {finding.recommendation}
                </small>
              </span>
              <a class="vp-secondary" href={finding.href}>
                <span>Inspect</span>
                <ArrowRight size={14} />
              </a>
              <button
                type="button"
                class="vp-icon-btn"
                aria-label={`Acknowledge ${finding.workspaceName} ${finding.dimensionLabel}`}
                onclick={() => onacknowledge(finding.id)}
              >
                <X size={14} />
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="vp-empty">
          No active diagnostic findings across evaluated workspaces. Unknown dimensions remain
          explicitly unverified.
        </p>
      {/if}

      {#if showAcknowledged && acknowledgedCount > 0}
        <ul class="health-overview-alerts muted-list" aria-label="Acknowledged health findings">
          {#each health.doctorFindings.filter((f) => ackSet.has(f.id)) as finding (finding.id)}
            <li>
              <span class="vp-chip">Acknowledged</span>
              <span class="vp-grow">
                <strong dir="auto">{finding.workspaceName} · {finding.dimensionLabel}</strong>
                <small dir="auto" class="finding-detail">{finding.evidence}</small>
              </span>
              <a class="vp-secondary" href={finding.href}>
                <span>Inspect</span>
                <ArrowRight size={14} />
              </a>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}

  <p class="vp-note">
    {health.storageLabel}. Acknowledge hides a card locally without resolving the source condition
    or bypassing owner validation gates.
  </p>
</section>

<style>
  .health-overview-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin: 4px 0 12px;
  }
  .health-overview-tile {
    display: grid;
    gap: 4px;
    padding: 12px 14px;
    border: 1px solid var(--vp-hair);
    border-radius: 10px;
  }
  .health-overview-tile dt {
    color: var(--vp-sub);
    font-size: 12px;
  }
  .health-overview-tile dd {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
  }
  .health-overview-tile small {
    color: var(--vp-sub);
    font-size: 11.5px;
  }
  .doctor-subhead {
    border-top: 1px solid var(--vp-hair);
    margin-top: 12px;
    padding-top: 12px;
  }
  .doctor-subhead h3 {
    font-size: 14px;
    margin: 0;
  }
  .health-overview-alerts {
    list-style: none;
    margin: 8px 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .health-overview-alerts li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 9px 11px;
    border: 1px solid var(--vp-hair);
    border-radius: 8px;
  }
  .muted-list {
    opacity: 0.78;
  }
  .finding-detail {
    display: block;
    color: var(--vp-sub);
    font-size: 12px;
    margin-top: 2px;
  }
  .compact-btn {
    padding: 4px 9px;
    font-size: 12px;
  }
  @media (max-width: 960px) {
    .health-overview-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 540px) {
    .health-overview-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
