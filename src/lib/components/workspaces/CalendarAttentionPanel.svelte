<script lang="ts">
  import {
    AlertTriangle,
    ArrowUpRight,
    ChevronDown,
    ChevronUp,
    Clock3,
    ShieldAlert,
  } from 'lucide-svelte';
  import type {
    CalendarAlternativeSlot,
    CalendarConflictFinding,
    CalendarEventProjection,
    CalendarWindowProjection,
    DistributionRequestProjection,
  } from '$lib/calendar/model';
  import type { OperationalAwarenessSummary } from '$lib/calendar/timeline';

  let {
    workspaceMode,
    unresolvedRequests,
    proposedWindows,
    conflicts,
    issueEvents,
    awareness = null,
    formatTimeLabel,
    onproposerequest,
    onconfirmproposal,
    oninspectevent,
    onapplyalternative,
  }: {
    workspaceMode: boolean;
    unresolvedRequests: readonly DistributionRequestProjection[];
    proposedWindows: readonly CalendarWindowProjection[];
    conflicts: readonly CalendarConflictFinding[];
    issueEvents: readonly CalendarEventProjection[];
    awareness?: OperationalAwarenessSummary | null;
    formatTimeLabel: (event: CalendarEventProjection) => string;
    onproposerequest: (req: DistributionRequestProjection) => void;
    onconfirmproposal: (win: CalendarWindowProjection) => void;
    oninspectevent: (event: CalendarEventProjection) => void;
    onapplyalternative: (conflict: CalendarConflictFinding, alt: CalendarAlternativeSlot) => void;
  } = $props();

  let expanded = $state(true);

  let hardConflicts = $derived(conflicts.filter((c) => c.severity === 'hard-block'));
  let advisoryConflicts = $derived(conflicts.filter((c) => c.severity !== 'hard-block'));
  let proposalCount = $derived(unresolvedRequests.length + proposedWindows.length);
  let upcomingCount = $derived(awareness?.upcomingWindows.length ?? 0);
  let pendingAuthCount = $derived(awareness?.pendingAuthorizations.length ?? 0);
  let missingPrereqCount = $derived(awareness?.missingPrerequisites.length ?? 0);
  let staleCount = $derived(awareness?.staleRevisions.length ?? 0);
  let passportCount = $derived(awareness?.passportLinkedEvents.length ?? 0);
  let totalAttention = $derived(
    (workspaceMode ? proposalCount : 0) +
      conflicts.length +
      issueEvents.length +
      pendingAuthCount +
      missingPrereqCount +
      staleCount,
  );
</script>

{#if totalAttention > 0}
  <section class="attention-surface" aria-label="Scheduling attention surface">
    <div class="attention-bar">
      <div class="attention-pills">
        <strong class="attention-title">Scheduling attention</strong>
        {#if workspaceMode && proposalCount > 0}
          <span class="att-pill proposal tabular">
            <Clock3 size={12} />
            {proposalCount} unresolved proposal{proposalCount === 1 ? '' : 's'}
          </span>
        {/if}
        {#if hardConflicts.length > 0}
          <span class="att-pill blocker tabular">
            <ShieldAlert size={12} />
            {hardConflicts.length} hard blocker{hardConflicts.length === 1 ? '' : 's'}
          </span>
        {/if}
        {#if advisoryConflicts.length > 0}
          <span class="att-pill warning tabular">
            <AlertTriangle size={12} />
            {advisoryConflicts.length} advisory
          </span>
        {/if}
        {#if issueEvents.length > 0}
          <span class="att-pill issue tabular">
            {issueEvents.length} DST / source notice{issueEvents.length === 1 ? '' : 's'}
          </span>
        {/if}
        {#if pendingAuthCount > 0}
          <span class="att-pill warning tabular">{pendingAuthCount} pending auth</span>
        {/if}
        {#if missingPrereqCount > 0}
          <span class="att-pill blocker tabular">
            {missingPrereqCount} missing prereq{missingPrereqCount === 1 ? '' : 's'}
          </span>
        {/if}
        {#if staleCount > 0}
          <span class="att-pill warning tabular">
            {staleCount} stale revision{staleCount === 1 ? '' : 's'}
          </span>
        {/if}
        {#if upcomingCount > 0}
          <span class="att-pill proposal tabular">
            {upcomingCount} upcoming window{upcomingCount === 1 ? '' : 's'}
          </span>
        {/if}
        {#if passportCount > 0}
          <span class="att-pill proposal tabular">
            {passportCount} passport{passportCount === 1 ? '' : 's'}
          </span>
        {/if}
      </div>
      <button
        type="button"
        class="vp-secondary att-toggle"
        aria-expanded={expanded}
        onclick={() => (expanded = !expanded)}
      >
        {expanded ? 'Hide details' : 'Show details'}
        {#if expanded}<ChevronUp size={14} />{:else}<ChevronDown size={14} />{/if}
      </button>
    </div>

    {#if expanded}
      <div class="attention-groups">
        {#if conflicts.length > 0}
          <div class="calendar-conflicts" aria-label="Scheduling conflicts">
            <strong>Scheduling conflicts ({conflicts.length})</strong>
            {#each conflicts as item (item.id)}
              <div class="conflict-card" class:hard={item.severity === 'hard-block'}>
                <div class="conflict-head">
                  <span class="conflict-sev">
                    {item.severity === 'hard-block'
                      ? 'Hard block'
                      : item.severity === 'soft-warning'
                        ? 'Advisory'
                        : 'Unknown'}
                  </span>
                  <span class="conflict-summary">{item.summary}</span>
                </div>
                <small class="conflict-meta">{item.policyReason} · {item.remediation}</small>
                {#if item.suggestedAlternatives.length > 0 && workspaceMode}
                  <div class="conflict-alts">
                    {#each item.suggestedAlternatives.slice(0, 2) as alt (alt.startUtcIso)}
                      <button
                        type="button"
                        class="vp-secondary alt-pill"
                        onclick={() => onapplyalternative(item, alt)}
                      >
                        Preview {alt.label}
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}

        {#if workspaceMode && proposalCount > 0}
          <div class="calendar-requests" aria-label="Distribution scheduling requests">
            <strong>Distribution requests &amp; proposals ({proposalCount})</strong>
            {#each unresolvedRequests as req (req.id)}
              <div class="request-row" data-request-ref={req.calendarRequestRef ?? req.id}>
                <span class="vp-grow">
                  <strong dir="auto">{req.title}</strong>
                  <small>{req.subtitle} · Unresolved proposal (awaiting Calendar window)</small>
                </span>
                <div class="row-actions">
                  <button type="button" class="vp-secondary" onclick={() => oninspectevent(req)}>
                    Inspect
                  </button>
                  <button type="button" class="vp-secondary" onclick={() => onproposerequest(req)}>
                    Propose window
                  </button>
                </div>
              </div>
            {/each}
            {#each proposedWindows as prop (prop.id)}
              <div class="request-row" data-proposed-window={prop.windowId}>
                <span class="vp-grow">
                  <strong dir="auto">{prop.title}</strong>
                  <small class="tabular"
                    >{prop.displayDay} · {formatTimeLabel(prop)} · Proposed (unconfirmed)</small
                  >
                </span>
                <div class="row-actions">
                  <button type="button" class="vp-secondary" onclick={() => oninspectevent(prop)}>
                    Inspect
                  </button>
                  <button type="button" class="vp-primary" onclick={() => onconfirmproposal(prop)}>
                    Confirm window
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {/if}

        {#if issueEvents.length > 0}
          <div class="calendar-issues" aria-label="Temporal and source notices">
            <strong>Temporal &amp; source notices ({issueEvents.length})</strong>
            {#each issueEvents.slice(0, 4) as ev (ev.id)}
              <div class="request-row">
                <span class="vp-grow">
                  <strong dir="auto">{ev.title}</strong>
                  <small>{ev.issues[0]?.summary ?? 'Source reference requires review.'}</small>
                </span>
                <button type="button" class="vp-secondary" onclick={() => oninspectevent(ev)}>
                  Inspect
                </button>
              </div>
            {/each}
          </div>
        {/if}

        {#if awareness && (awareness.pendingAuthorizations.length > 0 || awareness.passportLinkedEvents.length > 0)}
          <div class="calendar-issues" aria-label="Publishing authorization and passport links">
            <strong>
              Publishing readiness, authorizations &amp; passports ({awareness.pendingAuthorizations
                .length + awareness.passportLinkedEvents.length})
            </strong>
            {#each awareness.pendingAuthorizations.slice(0, 3) as rel (rel.id + ':auth')}
              <div class="request-row">
                <span class="vp-grow">
                  <strong dir="auto">{rel.title}</strong>
                  <small
                    >{rel.releaseRevisionId} · Auth: {rel.authorizationState} · Stage: {rel.lifecycleStage}</small
                  >
                </span>
                <div class="row-actions">
                  <button type="button" class="vp-secondary" onclick={() => oninspectevent(rel)}>
                    Inspect
                  </button>
                  <a class="vp-secondary" href={rel.source.deepLink}>
                    Publishing <ArrowUpRight size={12} />
                  </a>
                </div>
              </div>
            {/each}
            {#each awareness.passportLinkedEvents.slice(0, 3) as rel (rel.id + ':passport')}
              <div class="request-row">
                <span class="vp-grow">
                  <strong dir="auto">{rel.title}</strong>
                  <small
                    >Manual Publishing Passport: {rel.passportRef} · Evidence: {rel.actualEvidence
                      .state}</small
                  >
                </span>
                <a class="vp-secondary" href={rel.source.deepLink}>
                  Open Passport <ArrowUpRight size={12} />
                </a>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </section>
{/if}

<style>
  .attention-surface {
    margin-bottom: 14px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid light-dark(var(--border), #2a4350);
    background: light-dark(var(--bg-elevated), #0f202a);
    display: grid;
    gap: 10px;
  }
  .attention-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .attention-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 7px;
  }
  .attention-title {
    font-size: 12.5px;
    font-weight: 620;
    color: var(--text-primary);
  }
  .att-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 580;
    border: 1px solid transparent;
  }
  .att-pill.proposal {
    color: light-dark(oklch(0.42 0.09 210), #96e4f2);
    background: light-dark(oklch(0.95 0.02 210), #122d37);
    border-color: light-dark(oklch(0.75 0.07 210), #2b6070);
  }
  .att-pill.blocker {
    color: light-dark(oklch(0.44 0.14 20), #ffb3bc);
    background: light-dark(oklch(0.96 0.02 20), #351920);
    border-color: light-dark(oklch(0.72 0.11 20), #7d3e4a);
  }
  .att-pill.warning,
  .att-pill.issue {
    color: light-dark(oklch(0.45 0.08 82), #f2d29b);
    background: light-dark(oklch(0.96 0.02 82), #2d2415);
    border-color: light-dark(oklch(0.72 0.07 82), #6e5932);
  }
  .att-toggle {
    padding: 5px 10px;
    font-size: 11.5px;
  }
  .attention-groups {
    display: grid;
    gap: 10px;
  }
  .calendar-conflicts,
  .calendar-requests,
  .calendar-issues {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #27404d);
    background: light-dark(var(--bg-overlay), #11242f);
    font-size: 12px;
  }
  .conflict-card {
    display: grid;
    gap: 4px;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #384f5c);
    background: light-dark(var(--bg-elevated), #0e1d26);
  }
  .conflict-card.hard {
    border-color: light-dark(oklch(0.7 0.11 22), #7a3c48);
  }
  .conflict-head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
  }
  .conflict-sev {
    font-size: 10.5px;
    font-weight: 650;
    text-transform: uppercase;
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .conflict-card.hard .conflict-sev {
    color: light-dark(oklch(0.45 0.14 22), #ffb3bc);
  }
  .conflict-meta {
    color: var(--text-muted);
    font-size: 11.5px;
  }
  .conflict-alts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }
  .alt-pill {
    padding: 4px 8px;
    font-size: 11.5px;
  }
  .request-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 6px;
    border-top: 1px solid light-dark(var(--border), #223844);
  }
  .row-actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .row-actions button {
    padding: 5px 10px;
    font-size: 11.5px;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
