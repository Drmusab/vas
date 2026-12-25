<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AlertTriangle,
    ArrowUpRight,
    CalendarClock,
    CheckCircle2,
    Clock3,
    Lock,
    Pencil,
    ShieldAlert,
    Trash2,
    X,
  } from 'lucide-svelte';
  import type {
    CalendarAuditEntry,
    CalendarConflictFinding,
    CalendarEventProjection,
    CalendarWindowProjection,
    DistributionRequestProjection,
  } from '$lib/calendar/model';
  import { convertInstantToZones, formatCalendarDay } from '$lib/calendar/time';
  import {
    findConflictsForEvent,
    isRunwayEvent,
    simulateCandidateWallTime,
    type TimeInspectorCandidateAlternative,
  } from '$lib/calendar/view-model';

  let {
    event,
    workspaceMode,
    displayZone,
    localZone,
    conflicts,
    auditLog,
    onclose,
    oneditbooking,
    oncancelbooking,
    onproposerequest,
    onconfirmproposal,
    onquickreschedule,
    onapplysimulatedtime,
  }: {
    event: CalendarEventProjection;
    workspaceMode: boolean;
    displayZone: string;
    localZone: string;
    conflicts: readonly CalendarConflictFinding[];
    auditLog: readonly CalendarAuditEntry[];
    onclose: () => void;
    oneditbooking: (event: CalendarWindowProjection) => void;
    oncancelbooking: (event: CalendarWindowProjection) => void;
    onproposerequest: (req: DistributionRequestProjection) => void;
    onconfirmproposal: (win: CalendarWindowProjection) => void;
    onquickreschedule: (event: CalendarWindowProjection, deltaDays: number) => void;
    onapplysimulatedtime: (
      event: CalendarWindowProjection,
      target: {
        day: string;
        time: string;
        zone: string;
        disambiguation?: 'earlier' | 'later';
      },
    ) => void;
  } = $props();

  let inspectorEl = $state<HTMLElement | null>(null);
  let activeTab = $state<'details' | 'time-inspector'>('details');

  // Non-mutating Time & DST Inspector simulator inputs
  const initialSeed = untrack(() => {
    const sched = event.schedule;
    if (sched.kind === 'fixed-instant') {
      return {
        day: sched.localIso.slice(0, 10),
        time: sched.localIso.slice(11, 16),
        zone: sched.schedulingZone,
        dis: sched.disambiguation === 'unique' ? ('' as const) : sched.disambiguation,
      };
    }
    if (sched.kind === 'wall-clock-intent') {
      return {
        day: sched.wallIso.slice(0, 10),
        time: sched.wallIso.slice(11, 16),
        zone: sched.schedulingZone,
        dis: '' as const,
      };
    }
    return {
      day: event.displayDay ?? '2026-11-01',
      time: '09:00',
      zone: event.channelTimezone ?? displayZone,
      dis: '' as const,
    };
  });

  let simDay = $state(initialSeed.day);
  let simTime = $state(initialSeed.time);
  let simZone = $state(initialSeed.zone);
  let simDisambiguation = $state<'' | 'earlier' | 'later'>(initialSeed.dis);

  // Reset simulator inputs cleanly when selected event changes
  let lastEventId = untrack(() => event.id);
  $effect(() => {
    if (event.id === lastEventId) return;
    lastEventId = event.id;
    const sched = event.schedule;
    if (sched.kind === 'fixed-instant') {
      simDay = sched.localIso.slice(0, 10);
      simTime = sched.localIso.slice(11, 16);
      simZone = sched.schedulingZone;
      simDisambiguation = sched.disambiguation === 'unique' ? '' : sched.disambiguation;
    } else if (sched.kind === 'wall-clock-intent') {
      simDay = sched.wallIso.slice(0, 10);
      simTime = sched.wallIso.slice(11, 16);
      simZone = sched.schedulingZone;
      simDisambiguation = '';
    } else {
      simDay = event.displayDay ?? '2026-11-01';
      simTime = '09:00';
      simZone = event.channelTimezone ?? displayZone;
      simDisambiguation = '';
    }
  });

  let isBooking = $derived(event.kind === 'calendar-window' && Boolean(event.bookingKind));
  let isPublicationWindow = $derived(event.kind === 'calendar-window' && !event.bookingKind);
  let isEditableInCurrentScope = $derived(
    workspaceMode &&
      event.kind === 'calendar-window' &&
      event.editability.editable &&
      !event.editability.locked,
  );
  let eventConflicts = $derived(findConflictsForEvent(event, conflicts));
  let relevantAudit = $derived.by(() => {
    const winId = event.kind === 'calendar-window' ? event.windowId : null;
    return auditLog
      .filter((entry) => {
        if (winId) return entry.windowId === winId;
        return entry.workspaceId === event.scope.workspaceId;
      })
      .slice(-4)
      .reverse();
  });

  let canonicalConversions = $derived.by(() => {
    const utcIso =
      event.schedule.kind === 'fixed-instant'
        ? event.schedule.utcIso
        : event.schedule.kind === 'wall-clock-intent'
          ? event.schedule.selectedUtcIso
          : null;
    if (!utcIso) return [];
    const zones = [
      ...new Set([
        localZone,
        displayZone,
        'UTC',
        ...(event.schedule.kind === 'fixed-instant' || event.schedule.kind === 'wall-clock-intent'
          ? [event.schedule.schedulingZone]
          : []),
        ...(event.channelTimezone ? [event.channelTimezone] : []),
      ]),
    ];
    return convertInstantToZones(utcIso, zones);
  });

  let simulation = $derived(
    simulateCandidateWallTime({
      day: simDay,
      time: simTime,
      zone: simZone,
      disambiguation: simDisambiguation,
      permittedWindow: event.permittedWindow,
      comparisonZones: [
        localZone,
        displayZone,
        'UTC',
        ...(event.channelTimezone ? [event.channelTimezone] : []),
      ],
    }),
  );

  let classificationLabel = $derived(
    isBooking
      ? 'Editable booking'
      : isPublicationWindow
        ? 'Publication scheduling window'
        : isRunwayEvent(event)
          ? 'Read-only Runway projection'
          : event.kind === 'publishing-release'
            ? 'Read-only Publishing release'
            : event.kind === 'distribution-request'
              ? 'Distribution scheduling request'
              : 'Date-only project milestone',
  );

  let dependencies = $derived(
    event.kind === 'runway-task' ||
      event.kind === 'runway-milestone' ||
      event.kind === 'distribution-request'
      ? event.dependencyRefs
      : [],
  );

  let resources = $derived(
    event.kind === 'runway-task' || event.kind === 'runway-milestone'
      ? event.resourceRefs
      : event.kind === 'calendar-window'
        ? (event.resourceRefs ?? [])
        : [],
  );

  function chooseAlternative(alt: TimeInspectorCandidateAlternative) {
    simDay = alt.day;
    simTime = alt.time;
    simZone = alt.zone;
    simDisambiguation = alt.disambiguation === 'unique' ? '' : alt.disambiguation;
  }

  function applySimulated() {
    if (!isEditableInCurrentScope || event.kind !== 'calendar-window') return;
    if (simulation.status !== 'valid') return;
    onapplysimulatedtime(event, {
      day: simDay,
      time: simTime,
      zone: simulation.zone,
      ...(simDisambiguation ? { disambiguation: simDisambiguation } : {}),
    });
  }

  $effect(() => {
    const el = inspectorEl;
    if (!el) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onclose();
      }
    };
    el.addEventListener('keydown', onKeyDown);
    return () => el.removeEventListener('keydown', onKeyDown);
  });

  export function focusHeading() {
    inspectorEl?.querySelector<HTMLElement>('[data-inspector-focus]')?.focus();
  }
</script>

<aside bind:this={inspectorEl} class="cal-inspector" aria-label="Event Inspector">
  <header class="ins-header">
    <div class="ins-head-copy">
      <div class="ins-badges">
        <span
          class="ins-kind-badge"
          class:booking={isBooking}
          class:pub-window={isPublicationWindow}
          class:runway={isRunwayEvent(event)}
        >
          {classificationLabel}
        </span>
        {#if !event.editability.editable || event.editability.locked}
          <span class="ins-lock-badge"><Lock size={11} /> Read-only</span>
        {/if}
      </div>
      <h2 dir="auto" tabindex="-1" data-inspector-focus>{event.title}</h2>
      <p class="ins-subtitle" dir="auto">{event.subtitle}</p>
    </div>
    <button
      type="button"
      class="vp-secondary ins-close"
      aria-label="Close Event Inspector"
      onclick={onclose}
    >
      <X size={16} />
    </button>
  </header>

  <div class="ins-tabs" role="tablist" aria-label="Inspector sections">
    <button
      type="button"
      role="tab"
      aria-selected={activeTab === 'details'}
      class:active={activeTab === 'details'}
      onclick={() => (activeTab = 'details')}
    >
      Details
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={activeTab === 'time-inspector'}
      class:active={activeTab === 'time-inspector'}
      onclick={() => (activeTab = 'time-inspector')}
    >
      <Clock3 size={13} /> Time &amp; DST
    </button>
  </div>

  {#if activeTab === 'details'}
    <div class="ins-body">
      <dl class="ins-grid">
        <div>
          <dt>Event ID</dt>
          <dd class="mono">{event.id}</dd>
        </div>
        <div>
          <dt>Source owner</dt>
          <dd>{event.source.module} · <span class="mono">{event.source.revision}</span></dd>
        </div>
        <div>
          <dt>Workspace</dt>
          <dd dir="auto">{event.scope.workspaceName}</dd>
        </div>
        <div>
          <dt>Project</dt>
          <dd dir="auto">
            {event.scope.projectTitle ?? 'Workspace-level'}
            {#if event.scope.projectStatus}
              <span class="ins-mini-chip">{event.scope.projectStatus}</span>
            {/if}
          </dd>
        </div>
        <div>
          <dt>Status / Lifecycle</dt>
          <dd>{event.statusLabel}</dd>
        </div>
        {#if event.channelLabel || event.channelRef}
          <div>
            <dt>Channel &amp; timezone</dt>
            <dd>
              {event.channelLabel ?? event.channelRef} ·
              <span class="tabular">{event.channelTimezone ?? 'Unknown timezone'}</span>
            </dd>
          </div>
        {/if}
      </dl>

      <section class="ins-section" aria-label="Scheduled time and conversions">
        <h3><CalendarClock size={13} /> Scheduled date &amp; time</h3>
        {#if event.schedule.kind === 'date-only'}
          <p class="tabular">
            {formatCalendarDay(event.schedule.day).full} · Date-only milestone (never shifted by timezone)
          </p>
        {:else if event.schedule.kind === 'unscheduled'}
          <p>Unscheduled — awaiting Calendar window proposal.</p>
        {:else}
          <ul class="ins-conv-list">
            {#each canonicalConversions as conv (conv.zone)}
              <li>
                <span class="conv-zone">{conv.zone}</span>
                <span class="tabular">
                  {conv.localIso
                    ? `${conv.localIso.slice(0, 16).replace('T', ' ')} (UTC${conv.offsetLabel ?? ''})`
                    : conv.displayLabel}
                </span>
              </li>
            {/each}
          </ul>
          {#if event.schedule.kind === 'fixed-instant' && event.schedule.disambiguation !== 'unique'}
            <small class="ins-hint">
              Explicit DST fold selection: {event.schedule.disambiguation} (UTC{event.schedule
                .offsetLabel})
            </small>
          {/if}
        {/if}
      </section>

      {#if event.permittedWindow}
        <section class="ins-section" aria-label="Permitted scheduling window">
          <h3>Permitted scheduling window</h3>
          <p class="tabular">
            {event.permittedWindow.openUtcIso.slice(0, 16).replace('T', ' ')}Z →
            {event.permittedWindow.endUtcIso.slice(0, 16).replace('T', ' ')}Z
          </p>
          <small class="ins-hint">
            Policy: {event.permittedWindow.policy}
            {#if event.permittedWindow.graceSeconds}
              · Grace: {event.permittedWindow.graceSeconds}s
            {/if}
          </small>
        </section>
      {/if}

      {#if event.kind === 'publishing-release'}
        <section class="ins-section" aria-label="Release authorization and readiness">
          <h3>Release lifecycle &amp; authorization</h3>
          <dl class="ins-inline-dl">
            <div>
              <dt>Stage</dt>
              <dd>{event.lifecycleStage}</dd>
            </div>
            <div>
              <dt>Authorization</dt>
              <dd>{event.authorizationState}</dd>
            </div>
            <div>
              <dt>Delivery mode</dt>
              <dd>{event.deliveryMode}</dd>
            </div>
            <div>
              <dt>Revision</dt>
              <dd class="mono">{event.releaseRevisionId}</dd>
            </div>
            {#if event.passportRef}
              <div>
                <dt>Passport</dt>
                <dd class="mono">{event.passportRef}</dd>
              </div>
            {/if}
          </dl>
          <small class="ins-hint">
            Evidence: {event.actualEvidence.state}
            {#if event.actualEvidence.isSimulated}
              (simulated — not real publication){/if}
          </small>
        </section>
      {:else if event.kind === 'distribution-request'}
        <section class="ins-section" aria-label="Distribution readiness and prerequisites">
          <h3>Distribution &amp; readiness state</h3>
          <p>Proposal state: <strong>{event.proposalState}</strong></p>
          {#if event.pendingPrerequisiteRefs.length > 0}
            <p class="ins-warn-text">
              Pending prerequisites: <span class="mono"
                >{event.pendingPrerequisiteRefs.join(', ')}</span
              >
            </p>
          {/if}
        </section>
      {:else if event.kind === 'runway-task' || event.kind === 'runway-milestone'}
        <section class="ins-section" aria-label="Runway projection metadata">
          <h3>Runway projection</h3>
          <p>
            Lane: {event.lane ?? 'Unassigned'} ·
            {event.critical ? 'Critical path' : 'Non-critical'}
            {event.protectedGate ? ' · Protected gate' : ''}
            {event.late ? ' · Behind schedule' : ''}
          </p>
        </section>
      {:else if event.kind === 'calendar-window' && event.linkedReleaseRevisionRefs.length > 0}
        <section class="ins-section" aria-label="Linked release revisions">
          <h3>Linked release revisions</h3>
          <p class="mono">{event.linkedReleaseRevisionRefs.join(', ')}</p>
        </section>
      {/if}

      {#if event.issues.length > 0}
        <section class="ins-section ins-warn-box" role="alert" aria-label="DST and source warnings">
          <h3>
            <AlertTriangle size={13} /> Temporal &amp; source warnings ({event.issues.length})
          </h3>
          <ul>
            {#each event.issues as issue (issue.code + issue.summary)}
              <li><strong>{issue.code}</strong>: {issue.summary}</li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if dependencies.length > 0 || resources.length > 0 || eventConflicts.length > 0}
        <section class="ins-section" aria-label="Dependencies and resource conflicts">
          <h3>Dependencies &amp; resource conflicts</h3>
          {#if dependencies.length > 0}
            <p>Dependencies: <span class="mono">{dependencies.join(', ')}</span></p>
          {/if}
          {#if resources.length > 0}
            <p>Resources: <span class="mono">{resources.join(', ')}</span></p>
          {/if}
          {#if eventConflicts.length > 0}
            <ul class="ins-conflict-list">
              {#each eventConflicts as c (c.id)}
                <li class:hard={c.severity === 'hard-block'}>
                  <strong>{c.severity === 'hard-block' ? 'Hard block' : c.severity}</strong>:
                  {c.summary}
                </li>
              {/each}
            </ul>
          {:else}
            <small class="ins-hint"
              >No active conflicts reported for this item in current scope.</small
            >
          {/if}
        </section>
      {/if}

      {#if relevantAudit.length > 0}
        <section class="ins-section" aria-label="Relevant audit references">
          <h3>Recent Calendar audit trail</h3>
          <ul class="ins-audit-list">
            {#each relevantAudit as entry (entry.id)}
              <li>
                <span class="mono">{entry.operation}</span> ({entry.outcome}) — {entry.summary}
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <section class="ins-actions" aria-label="Event actions">
        {#if isEditableInCurrentScope && event.kind === 'calendar-window'}
          {#if event.bookingKind}
            <button type="button" class="vp-primary" onclick={() => oneditbooking(event)}>
              <Pencil size={14} /> Edit / Reschedule
            </button>
          {/if}
          {#if !event.bookingKind && event.windowStatus === 'proposed'}
            <button type="button" class="vp-primary" onclick={() => onconfirmproposal(event)}>
              <CheckCircle2 size={14} /> Confirm window
            </button>
          {/if}
          <div class="ins-move-row">
            <button
              type="button"
              class="vp-secondary"
              aria-label="Move event earlier by 1 day"
              onclick={() => onquickreschedule(event, -1)}
            >
              Move -1 day
            </button>
            <button
              type="button"
              class="vp-secondary"
              aria-label="Move event later by 1 day"
              onclick={() => onquickreschedule(event, 1)}
            >
              Move +1 day
            </button>
          </div>
          {#if event.bookingKind}
            <button type="button" class="vp-danger-ghost" onclick={() => oncancelbooking(event)}>
              <Trash2 size={14} /> Cancel booking
            </button>
          {/if}
        {:else if workspaceMode && event.kind === 'distribution-request' && event.proposalState === 'unresolved-request'}
          <button type="button" class="vp-primary" onclick={() => onproposerequest(event)}>
            Propose scheduling window
          </button>
        {:else}
          <p class="ins-readonly-note">
            {event.editability.readOnlyReason ??
              (!workspaceMode
                ? 'Open the owning workspace calendar to schedule or edit.'
                : event.editability.ownerActionHint)}
          </p>
        {/if}

        {#if event.source.deepLink}
          <a class="vp-secondary ins-source-link" href={event.source.deepLink}>
            Open in {event.source.module}
            <ArrowUpRight size={14} />
          </a>
        {/if}
      </section>
    </div>
  {:else}
    <div class="ins-body" aria-label="Interactive Time and DST Inspector">
      <p class="ins-hint">
        Non-mutating preview: test any local date, time, and IANA timezone. Changing values here
        never modifies the saved schedule until explicitly confirmed.
      </p>

      <div class="sim-fields">
        <label>
          Candidate date
          <input
            type="date"
            aria-label="Time inspector date"
            bind:value={simDay}
            oninput={() => (simDisambiguation = '')}
          />
        </label>
        <label>
          Candidate local time
          <input
            type="time"
            aria-label="Time inspector local time"
            bind:value={simTime}
            oninput={() => (simDisambiguation = '')}
          />
        </label>
        <label>
          IANA timezone
          <input
            aria-label="Time inspector timezone"
            bind:value={simZone}
            oninput={() => (simDisambiguation = '')}
            placeholder="America/New_York"
          />
        </label>
      </div>

      {#if simulation.status === 'nonexistent-gap'}
        <div class="ins-section ins-block-box" role="alert">
          <h3><ShieldAlert size={13} /> Nonexistent local time (DST gap)</h3>
          <p>{simulation.summary}</p>
          <div class="sim-alt-list">
            {#each simulation.gapAlternatives as alt (alt.utcIso)}
              <button
                type="button"
                class="vp-secondary sim-alt-btn"
                onclick={() => chooseAlternative(alt)}
              >
                <span class="tabular">{alt.label}</span>
                {#if alt.withinWindow !== null}
                  <small
                    >{alt.withinWindow
                      ? 'Inside permitted window'
                      : 'Outside permitted window'}</small
                  >
                {/if}
              </button>
            {/each}
          </div>
        </div>
      {:else if simulation.status === 'ambiguous-fold'}
        <div class="ins-section ins-warn-box" role="alert">
          <h3><AlertTriangle size={13} /> Ambiguous DST fold — selection required</h3>
          <p>{simulation.summary}</p>
          <div class="sim-alt-list">
            {#each simulation.foldCandidates as cand (cand.utcIso)}
              <button
                type="button"
                class="vp-secondary sim-alt-btn"
                onclick={() => chooseAlternative(cand)}
              >
                <span class="tabular">{cand.label}</span>
                {#if cand.withinWindow !== null}
                  <small
                    >{cand.withinWindow
                      ? 'Inside permitted window'
                      : 'Outside permitted window'}</small
                  >
                {/if}
              </button>
            {/each}
          </div>
        </div>
      {:else if simulation.status === 'invalid-zone' || simulation.status === 'invalid-input'}
        <div class="ins-section ins-block-box" role="alert">
          <h3><ShieldAlert size={13} /> Invalid temporal input</h3>
          <p>{simulation.summary}</p>
        </div>
      {:else}
        <div class="ins-section ins-ok-box" role="status">
          <h3><CheckCircle2 size={13} /> Resolved instant</h3>
          <p>{simulation.summary}</p>
          {#if simulation.foldCandidates.length > 0}
            <div class="sim-alt-list">
              {#each simulation.foldCandidates as cand (cand.utcIso)}
                <button
                  type="button"
                  class="vp-secondary sim-alt-btn"
                  class:selected={simDisambiguation === cand.disambiguation}
                  onclick={() => chooseAlternative(cand)}
                >
                  <span class="tabular">{cand.label}</span>
                </button>
              {/each}
            </div>
          {/if}
          <ul class="ins-conv-list">
            {#each simulation.conversions as conv (conv.zone)}
              <li>
                <span class="conv-zone">{conv.zone}</span>
                <span class="tabular">
                  {conv.localIso
                    ? `${conv.localIso.slice(0, 16).replace('T', ' ')} (UTC${conv.offsetLabel ?? ''})`
                    : conv.displayLabel}
                </span>
              </li>
            {/each}
          </ul>
          {#if simulation.windowEvaluation}
            {@const inWindow =
              simulation.windowEvaluation.state === 'open' ||
              simulation.windowEvaluation.state === 'in-grace'}
            <p class:ins-warn-text={!inWindow} class="ins-window-eval">
              Window check: {inWindow ? 'Within permitted window' : 'Outside permitted window'} —
              {simulation.windowEvaluation.reasonCode}
            </p>
          {/if}
        </div>
      {/if}

      {#if isEditableInCurrentScope && event.kind === 'calendar-window'}
        <button
          type="button"
          class="vp-primary"
          disabled={simulation.status !== 'valid'}
          onclick={applySimulated}
        >
          Preview reschedule with this time
        </button>
      {/if}
    </div>
  {/if}
</aside>

<style>
  .cal-inspector {
    border-radius: 12px;
    border: 1px solid light-dark(var(--border), #2b4452);
    background: light-dark(var(--bg-elevated), #0f202a);
    padding: 14px;
    display: grid;
    gap: 12px;
    align-content: start;
    min-width: 0;
  }
  .ins-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }
  .ins-head-copy {
    min-width: 0;
    display: grid;
    gap: 4px;
  }
  .ins-head-copy h2 {
    margin: 0;
    font-size: 15.5px;
    overflow-wrap: anywhere;
  }
  .ins-subtitle {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .ins-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .ins-kind-badge,
  .ins-lock-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 600;
    border: 1px solid light-dark(var(--border), #324f5e);
    background: light-dark(var(--bg-overlay), #142a36);
    color: var(--text-primary);
  }
  .ins-kind-badge.booking {
    color: light-dark(oklch(0.4 0.1 174), #78e0c7);
    border-color: light-dark(oklch(0.7 0.08 174), #2d6a62);
    background: light-dark(oklch(0.95 0.02 174), #113231);
  }
  .ins-kind-badge.pub-window {
    color: light-dark(oklch(0.42 0.09 215), #93e4f5);
    border-color: light-dark(oklch(0.7 0.07 215), #2d6272);
    background: light-dark(oklch(0.95 0.02 215), #112d38);
  }
  .ins-kind-badge.runway {
    color: light-dark(oklch(0.44 0.09 240), #9bc8f2);
    border-color: light-dark(oklch(0.7 0.07 240), #35587a);
  }
  .ins-close {
    padding: 5px;
    flex-shrink: 0;
  }
  .ins-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 3px;
    border-radius: 8px;
    background: light-dark(var(--bg-overlay), #0b1921);
    border: 1px solid light-dark(var(--border), #243c48);
  }
  .ins-tabs button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 560;
  }
  .ins-tabs button.active {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #16303d);
    border-color: light-dark(var(--border), #355a6b);
  }
  .ins-body {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .ins-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }
  .ins-grid dt,
  .ins-inline-dl dt {
    font-size: 10.5px;
    color: var(--text-muted);
  }
  .ins-grid dd,
  .ins-inline-dl dd {
    margin: 2px 0 0;
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  .ins-mini-chip {
    display: inline-block;
    margin-inline-start: 4px;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 10px;
    border: 1px solid light-dark(var(--border), #304b59);
  }
  .ins-section {
    padding: 9px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #243b47);
    background: light-dark(var(--bg-overlay), #0c1b24);
    display: grid;
    gap: 6px;
    font-size: 12px;
  }
  .ins-section h3 {
    margin: 0;
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .ins-section p,
  .ins-section ul {
    margin: 0;
  }
  .ins-conv-list {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 4px;
  }
  .ins-conv-list li {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11.5px;
  }
  .conv-zone {
    color: var(--text-muted);
  }
  .ins-inline-dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    margin: 0;
  }
  .ins-warn-box {
    border-color: light-dark(oklch(0.72 0.08 82), #6e5932);
    background: light-dark(oklch(0.96 0.02 82), #282013);
  }
  .ins-block-box {
    border-color: light-dark(oklch(0.7 0.11 22), #7a3c48);
    background: light-dark(oklch(0.96 0.02 22), #2e171d);
  }
  .ins-ok-box {
    border-color: light-dark(oklch(0.7 0.08 174), #2d6a62);
  }
  .ins-warn-text {
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .ins-conflict-list,
  .ins-audit-list {
    padding-inline-start: 16px;
    display: grid;
    gap: 4px;
    font-size: 11.5px;
  }
  .ins-conflict-list li.hard {
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
  }
  .ins-hint,
  .ins-readonly-note {
    font-size: 11.5px;
    color: var(--text-muted);
    line-height: 1.45;
  }
  .ins-actions {
    display: grid;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid light-dark(var(--border), #243b47);
  }
  .ins-move-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .ins-source-link {
    text-decoration: none;
  }
  .sim-fields {
    display: grid;
    gap: 8px;
  }
  .sim-fields label {
    display: grid;
    gap: 4px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .sim-fields input {
    width: 100%;
    box-sizing: border-box;
    padding: 7px 9px;
    border-radius: 7px;
    border: 1px solid light-dark(var(--border), #324f5e);
    background: light-dark(var(--bg-elevated), #0b1921);
    color: var(--text-primary);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
  .sim-alt-list {
    display: grid;
    gap: 6px;
  }
  .sim-alt-btn {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    text-align: start;
    white-space: normal;
    font-size: 11.5px;
    padding: 7px 9px;
  }
  .sim-alt-btn.selected {
    border-color: var(--accent, #6ad9c4);
  }
  .sim-alt-btn small {
    font-size: 10.5px;
    color: var(--text-muted);
  }
  .mono {
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 11px;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
