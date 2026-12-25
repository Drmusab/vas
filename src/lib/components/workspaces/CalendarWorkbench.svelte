<script lang="ts">
  import { onMount } from 'svelte';
  import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Plus,
    ArrowUpRight,
    RotateCcw,
    RotateCw,
  } from 'lucide-svelte';
  import { productionSession } from '$lib/integration/session';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import {
    addCalendarDays,
    calendarDayInZone,
    formatCalendarDay,
    isCalendarDay,
    resolveDeviceTimezone,
  } from '$lib/calendar/time';
  import { calendarRepository } from '$lib/calendar/repository.svelte';
  import type {
    CalendarBookingInput,
    CalendarBookingRef,
    CalendarDistributionScheduleInput,
    CalendarEventProjection,
    CalendarScheduleImpactPreview,
    CalendarScopeQuery,
    CalendarSchedulingWindow,
    CalendarWindowProjection,
    DistributionRequestProjection,
  } from '$lib/calendar/model';
  import type { Workspace } from '$lib/workspaces/catalog';
  import CalendarBookingDialog from './CalendarBookingDialog.svelte';
  import WorkspaceBadge from './WorkspaceBadge.svelte';

  let {
    workspace = null,
    initialDay = null,
  }: { workspace?: Workspace | null; initialDay?: string | null } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const repository = calendarRepository(session);
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const initialToday = calendarDayInZone(repository.nowIso(), 'UTC')!;
  let displayZone = $state('UTC');
  let today = $state(initialToday);
  let month = $state(initialToday.slice(0, 7) + '-01');
  let selectedDay = $state<string | null>(null);
  let filterWorkspace = $state('');
  let showRunway = $state(true);
  let bookingOpen = $state(false);
  let bookingDay = $state(initialToday);
  let editing = $state<CalendarSchedulingWindow | null>(null);
  let proposingRequest = $state<DistributionRequestProjection | null>(null);
  let notice = $state('');
  let actionError = $state('');

  let scope = $derived<CalendarScopeQuery>(
    workspace
      ? { mode: 'workspace', workspaceId: workspace.workspaceId }
      : { mode: 'global', ...(filterWorkspace ? { workspaceId: filterWorkspace } : {}) },
  );
  let activeWorkspaces = $derived(registry.data.workspaces.filter((item) => !item.archived));
  let filteredWorkspace = $derived(
    activeWorkspaces.find((item) => item.workspaceId === filterWorkspace),
  );
  let snapshot = $derived(
    repository.querySession(session, {
      scope,
      displayZone,
      includeLegacyFixtures: false,
      includeUnscheduled: true,
    }),
  );
  let unresolvedRequests = $derived(
    snapshot.events.filter(
      (event): event is DistributionRequestProjection =>
        event.kind === 'distribution-request' && event.proposalState === 'unresolved-request',
    ),
  );
  let proposedDistributionWindows = $derived(
    snapshot.events.filter(
      (event): event is CalendarWindowProjection =>
        event.kind === 'calendar-window' && !event.bookingKind && event.windowStatus === 'proposed',
    ),
  );
  let scopeConflicts = $derived(repository.evaluateScopeConflicts(session, scope));
  let allEvents = $derived(
    snapshot.events
      .filter(
        (event) =>
          event.displayDay &&
          !(event.kind === 'calendar-window' && event.windowStatus === 'cancelled'),
      )
      .sort((a, b) => a.displayDay!.localeCompare(b.displayDay!)),
  );
  let runwayCount = $derived(allEvents.filter(isRunway).length);
  let events = $derived(showRunway ? allEvents : allEvents.filter((event) => !isRunway(event)));
  let bookingCount = $derived(
    events.filter((event) => event.kind === 'calendar-window' && event.bookingKind).length,
  );
  let agenda = $derived(
    selectedDay ? events.filter((event) => eventOnDay(event, selectedDay!)) : events,
  );
  let monthLabel = $derived(
    new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(month + 'T00:00:00Z'),
    ),
  );
  let monthDays = $derived.by(() => {
    const first = new Date(month + 'T00:00:00Z');
    const offset = (first.getUTCDay() + 6) % 7;
    const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
    const numberOfDays = Math.round((next.getTime() - first.getTime()) / 86_400_000);
    const start = addCalendarDays(month, -offset)!;
    return Array.from({ length: Math.ceil((offset + numberOfDays) / 7) * 7 }, (_, index) => {
      const day = addCalendarDays(start, index)!;
      return {
        day,
        inMonth: day.slice(0, 7) === month.slice(0, 7),
        events: events.filter((event) => eventOnDay(event, day)),
      };
    });
  });

  onMount(() => {
    displayZone = resolveDeviceTimezone();
    today = calendarDayInZone(repository.nowIso(), displayZone)!;
    if (isCalendarDay(initialDay)) {
      selectDay(initialDay!);
    } else {
      month = today.slice(0, 7) + '-01';
    }
  });
  $effect(() => {
    const day = initialDay;
    if (isCalendarDay(day)) selectDay(day!);
  });

  function isRunway(event: CalendarEventProjection) {
    return event.kind === 'runway-task' || event.kind === 'runway-milestone';
  }

  function eventOnDay(event: CalendarEventProjection, day: string): boolean {
    if (
      event.kind === 'calendar-window' &&
      event.schedule.kind === 'fixed-instant' &&
      event.endUtcIso
    ) {
      // Endpoints are half-open. A booking ending at midnight does not occupy the following day.
      const last = calendarDayInZone(Date.parse(event.endUtcIso) - 1, displayZone);
      return !!event.displayDay && !!last && day >= event.displayDay && day <= last;
    }
    return event.displayDay === day;
  }

  function moveMonth(delta: number) {
    const date = new Date(month + 'T00:00:00Z');
    month = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, 1))
      .toISOString()
      .slice(0, 10);
    selectedDay = null;
  }

  function selectDay(day: string) {
    selectedDay = day;
    month = day.slice(0, 7) + '-01';
  }

  function eventKind(event: CalendarEventProjection): string {
    if (event.kind === 'project-milestone') return event.milestoneKind;
    if (event.kind === 'runway-task') return 'Runway task';
    if (event.kind === 'runway-milestone') return 'Runway milestone';
    if (event.kind === 'calendar-window') return event.bookingKind ?? 'Calendar window';
    return event.kind === 'distribution-request' ? 'Distribution' : 'Publishing';
  }

  function timeLabel(event: CalendarEventProjection): string {
    if (event.schedule.kind === 'date-only') return 'All day';
    if (event.schedule.kind === 'unscheduled') return 'Unscheduled';
    const instant =
      event.schedule.kind === 'fixed-instant'
        ? event.schedule.utcIso
        : event.schedule.selectedUtcIso;
    if (!instant) return 'Unresolved time';
    const formatter = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: displayZone,
    });
    const start = formatter.format(new Date(instant));
    if (event.kind !== 'calendar-window' || !event.endUtcIso) return start;
    const end = formatter.format(new Date(event.endUtcIso));
    const endDay = calendarDayInZone(event.endUtcIso, displayZone);
    return `${start}–${end}${endDay && endDay !== event.displayDay ? ' · ' + formatCalendarDay(endDay).full : ''}`;
  }

  function rowTitle(event: CalendarEventProjection): string {
    return event.kind === 'project-milestone' || isRunway(event)
      ? (event.scope.projectTitle ?? event.title)
      : event.title;
  }

  function rowMeta(event: CalendarEventProjection): string {
    const parts = [eventKind(event)];
    if (event.kind === 'project-milestone') {
      if (event.note) parts.push(event.note);
    } else if (isRunway(event)) {
      parts.push(event.title, event.subtitle, 'Edit in Runway');
    } else {
      parts.push(timeLabel(event));
      if (event.scope.projectTitle) parts.push(event.scope.projectTitle);
    }
    if (!workspace) parts.push(event.scope.workspaceName);
    return parts.join(' · ');
  }

  function openBooking() {
    if (!workspace) return;
    editing = null;
    proposingRequest = null;
    actionError = '';
    bookingDay = selectedDay ?? (month === today.slice(0, 7) + '-01' ? today : month);
    bookingOpen = true;
  }

  function openProposalDialog(req: DistributionRequestProjection) {
    if (!workspace) return;
    editing = null;
    proposingRequest = req;
    actionError = '';
    bookingDay = selectedDay ?? (month === today.slice(0, 7) + '-01' ? today : month);
    bookingOpen = true;
  }

  function editBooking(event: CalendarEventProjection) {
    if (
      !workspace ||
      event.kind !== 'calendar-window' ||
      !event.bookingKind ||
      !event.editability.editable ||
      event.scope.workspaceId !== workspace.workspaceId
    )
      return;
    const booking = repository.findWindow(workspace.workspaceId, event.windowId);
    if (!booking) return;
    editing = booking;
    proposingRequest = null;
    actionError = '';
    bookingDay = event.displayDay ?? today;
    bookingOpen = true;
  }

  function saveBooking(
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
    preview?: CalendarScheduleImpactPreview,
  ) {
    actionError = '';
    const saved = repository.saveBooking(registry.data, input, ref, session, preview);
    registry.markChanged();
    bookingOpen = false;
    editing = null;
    proposingRequest = null;
    if (saved.schedule.kind === 'fixed-instant') {
      const displayDay = calendarDayInZone(saved.schedule.utcIso, displayZone);
      if (displayDay) selectDay(displayDay);
    }
    notice = ref
      ? 'Booking updated in both calendars.'
      : 'Booking added to this workspace and the global calendar.';
  }

  function proposeDistribution(
    input: CalendarDistributionScheduleInput,
    preview?: CalendarScheduleImpactPreview,
  ) {
    actionError = '';
    const res = repository.proposeDistributionWindowSession(session, input, preview);
    if (!res.ok) {
      throw new Error(res.summary);
    }
    registry.markChanged();
    bookingOpen = false;
    proposingRequest = null;
    if (res.window.schedule.kind === 'fixed-instant') {
      const displayDay = calendarDayInZone(res.window.schedule.utcIso, displayZone);
      if (displayDay) selectDay(displayDay);
    }
    notice = res.auditEntry.summary;
  }

  function confirmProposal(event: CalendarWindowProjection) {
    if (!workspace) return;
    actionError = '';
    const win = repository.findWindow(workspace.workspaceId, event.windowId);
    if (!win) {
      actionError = 'Proposed window no longer exists.';
      return;
    }
    const ref = {
      workspaceId: win.workspaceId,
      projectId: win.projectId,
      windowId: win.id,
      expectedRevision: win.revision,
    };
    const preview = repository.previewConfirmDistributionWindowSession(session, ref);
    if (!preview.canCommit) {
      actionError = preview.validation.hardBlockers[0]?.summary ?? 'Confirmation blocked.';
      return;
    }
    const res = repository.confirmDistributionWindowSession(session, ref, preview);
    if (!res.ok) {
      actionError = res.summary;
      return;
    }
    registry.markChanged();
    notice = res.auditEntry.summary;
  }

  function runHistoryStep(direction: 'undo' | 'redo') {
    actionError = '';
    const res =
      direction === 'undo' ? repository.undoSession(session) : repository.redoSession(session);
    if (!res.ok) {
      actionError = res.summary;
      return;
    }
    registry.markChanged();
    if (
      res.window.workspaceId === workspace?.workspaceId &&
      res.window.schedule.kind === 'fixed-instant'
    ) {
      const day = calendarDayInZone(res.window.schedule.utcIso, displayZone);
      if (day) selectDay(day);
    }
    notice = res.auditEntry.summary;
  }

  function cancelBooking(ref: CalendarBookingRef) {
    actionError = '';
    repository.cancelBooking(registry.data, ref, session);
    registry.markChanged();
    bookingOpen = false;
    editing = null;
    notice = 'Booking cancelled in both calendars.';
  }

  function ownerCalendarHref(event: CalendarEventProjection) {
    return (
      portalHref({ workspaceId: event.scope.workspaceId }, 'agenda') +
      (event.displayDay ? '&day=' + encodeURIComponent(event.displayDay) : '')
    );
  }

  function rowHref(event: CalendarEventProjection) {
    if (event.kind === 'calendar-window' && event.bookingKind) {
      if (!workspace) return ownerCalendarHref(event);
      if (event.scope.projectId) {
        return portalHref({
          workspaceId: event.scope.workspaceId,
          projectId: event.scope.projectId,
        });
      }
    }
    return event.source.deepLink;
  }
</script>

<header class="vp-title-bar">
  <div class="vp-title-main">
    {#if workspace}<WorkspaceBadge tone={workspace.tone} large />
    {:else}<span class="calendar-icon"><CalendarDays size={27} /></span>{/if}
    <div>
      <h1 dir="auto">{workspace ? workspace.name + ' · Calendar' : 'Calendar'}</h1>
      <p class="vp-sub">
        {workspace
          ? 'Book video production and other activities for this workspace.'
          : 'Global schedule · View bookings from all your workspace calendars.'}
      </p>
    </div>
  </div>
  <div class="vp-actions">
    {#if workspace}
      <a class="vp-secondary" href={portalHref(undefined, 'agenda')}
        ><CalendarDays size={15} />All workspaces calendar</a
      >
      <a class="vp-secondary" href={portalHref(workspace)}>Back to workspace</a>
      <button
        class="vp-secondary"
        type="button"
        aria-label="Undo calendar change"
        disabled={!repository.canUndo}
        onclick={() => runHistoryStep('undo')}><RotateCcw size={15} />Undo</button
      >
      <button
        class="vp-secondary"
        type="button"
        aria-label="Redo calendar change"
        disabled={!repository.canRedo}
        onclick={() => runHistoryStep('redo')}><RotateCw size={15} />Redo</button
      >
      <button class="vp-primary" type="button" onclick={openBooking}
        ><Plus size={17} />Book time</button
      >
    {:else}
      <a class="vp-secondary" href={portalHref()}>Choose workspace <ArrowUpRight size={14} /></a>
    {/if}
  </div>
</header>

{#if !workspace}
  <div class="calendar-global-scope">
    <div class="vp-filter-bar" role="group" aria-label="Filter calendar by workspace">
      <button
        class="vp-filter-pill"
        class:active={!filterWorkspace}
        aria-pressed={!filterWorkspace}
        onclick={() => {
          filterWorkspace = '';
          selectedDay = null;
        }}>All workspaces</button
      >
      {#each activeWorkspaces as item (item.workspaceId)}
        <button
          class="vp-filter-pill"
          class:active={filterWorkspace === item.workspaceId}
          aria-pressed={filterWorkspace === item.workspaceId}
          onclick={() => {
            filterWorkspace = item.workspaceId;
            selectedDay = null;
          }}
          dir="auto">{item.name}</button
        >
      {/each}
    </div>
    {#if filteredWorkspace}
      <a class="vp-link" href={portalHref(filteredWorkspace, 'agenda')}>
        Open {filteredWorkspace.name} calendar <ArrowUpRight size={14} />
      </a>
    {:else}
      <div class="calendar-workspace-links" aria-label="Workspace calendars">
        {#each activeWorkspaces as item (item.workspaceId)}
          <a href={portalHref(item, 'agenda')} dir="auto"
            ><WorkspaceBadge tone={item.tone} />{item.name} <ArrowUpRight size={13} /></a
          >
        {/each}
      </div>
    {/if}
  </div>
{/if}

<section
  class="vp-panel calendar-panel"
  aria-label={workspace ? 'Workspace calendar' : 'Global calendar'}
>
  <div class="calendar-toolbar">
    <div class="vp-actions">
      <h2>{monthLabel}</h2>
      <button
        class="vp-secondary calendar-arrow"
        type="button"
        aria-label="Previous month"
        onclick={() => moveMonth(-1)}><ChevronLeft size={17} /></button
      >
      <button
        class="vp-secondary calendar-arrow"
        type="button"
        aria-label="Next month"
        onclick={() => moveMonth(1)}><ChevronRight size={17} /></button
      >
      <button class="vp-secondary" type="button" onclick={() => selectDay(today)}>Today</button>
    </div>
    <div class="calendar-key">
      <span><i class="booking-dot"></i>{bookingCount} bookings</span>
      <span><i class="milestone-dot"></i>Project dates</span>
      <span><i class="runway-dot"></i>Runway</span>
      <span class="calendar-zone"><Clock3 size={13} />{displayZone}</span>
    </div>
  </div>
  <div class="calendar-grid" aria-label="Month view">
    {#each weekdays as label}<div class="calendar-weekday">{label}</div>{/each}
    {#each monthDays as cell (cell.day)}
      <button
        type="button"
        class="calendar-day"
        class:outside={!cell.inMonth}
        class:today={cell.day === today}
        class:selected={cell.day === selectedDay}
        aria-pressed={cell.day === selectedDay}
        aria-label={`Select ${cell.day}, ${cell.events.length} scheduled ${cell.events.length === 1 ? 'item' : 'items'}`}
        onclick={() => selectDay(cell.day)}
      >
        <span class="calendar-day-number"
          >{Number(cell.day.slice(8))}{#if cell.events.length}<small>{cell.events.length}</small
            >{/if}</span
        >
        {#each cell.events.slice(0, 2) as event (event.id)}
          <span
            class="calendar-pill"
            class:booking={event.kind === 'calendar-window' && Boolean(event.bookingKind)}
            class:runway={isRunway(event)}
            title={rowTitle(event)}
          >
            {event.kind === 'calendar-window' && event.bookingKind
              ? event.title
              : eventKind(event) + ' · ' + rowTitle(event)}
          </span>
        {/each}
        {#if cell.events.length > 2}<small class="calendar-more"
            >+{cell.events.length - 2} more</small
          >{/if}
      </button>
    {/each}
  </div>
</section>

<section
  class="vp-panel calendar-agenda"
  aria-label={workspace ? 'Workspace calendar agenda' : 'Global calendar agenda'}
>
  <div class="vp-head">
    <h2>
      {selectedDay
        ? formatCalendarDay(selectedDay).full
        : workspace
          ? 'Scheduled dates'
          : 'Upcoming dates'} ({agenda.length})
    </h2>
    <div class="vp-actions">
      {#if selectedDay}<button class="vp-secondary" onclick={() => (selectedDay = null)}
          >All dates</button
        >{/if}
      <button
        type="button"
        class="vp-filter-pill"
        class:active={showRunway}
        aria-pressed={showRunway}
        onclick={() => (showRunway = !showRunway)}>Runway overlay ({runwayCount})</button
      >
      {#if workspace && selectedDay}<button type="button" class="vp-primary" onclick={openBooking}
          ><Plus size={14} />Book this day</button
        >{/if}
    </div>
  </div>
  {#if notice}<p class="calendar-notice" role="status">{notice}</p>{/if}
  {#if actionError}<p class="calendar-error" role="alert">{actionError}</p>{/if}
  {#if scopeConflicts.length > 0}
    <div class="calendar-conflicts" aria-label="Scheduling conflicts">
      <strong>Scheduling conflicts ({scopeConflicts.length})</strong>
      {#each scopeConflicts as item (item.id)}
        <p class="conflict-item" class:hard={item.severity === 'hard-block'}>
          <span
            >{item.severity === 'hard-block'
              ? 'Hard block'
              : item.severity === 'soft-warning'
                ? 'Advisory'
                : 'Unknown'}</span
          >
          {item.summary}
        </p>
      {/each}
    </div>
  {/if}
  {#if workspace && (unresolvedRequests.length > 0 || proposedDistributionWindows.length > 0)}
    <div class="calendar-requests" aria-label="Distribution scheduling requests">
      <strong>
        Distribution requests & proposals ({unresolvedRequests.length +
          proposedDistributionWindows.length})
      </strong>
      {#each unresolvedRequests as req (req.id)}
        <div class="request-row" data-request-ref={req.calendarRequestRef ?? req.id}>
          <span class="vp-grow">
            <strong dir="auto">{req.title}</strong>
            <small>{req.subtitle} · Unresolved proposal (awaiting Calendar window)</small>
          </span>
          <button type="button" class="vp-secondary" onclick={() => openProposalDialog(req)}>
            Propose window
          </button>
        </div>
      {/each}
      {#each proposedDistributionWindows as prop (prop.id)}
        <div class="request-row" data-proposed-window={prop.windowId}>
          <span class="vp-grow">
            <strong dir="auto">{prop.title}</strong>
            <small>{prop.displayDay} · {timeLabel(prop)} · Proposed (unconfirmed)</small>
          </span>
          <button type="button" class="vp-primary" onclick={() => confirmProposal(prop)}>
            Confirm window
          </button>
        </div>
      {/each}
    </div>
  {/if}
  {#if agenda.length}
    <div class="vp-agenda-list">
      {#each agenda as event (event.id)}
        {@const editable =
          !!workspace &&
          event.kind === 'calendar-window' &&
          !!event.bookingKind &&
          event.editability.editable}
        {@const day = formatCalendarDay(selectedDay ?? event.displayDay!)}
        {#snippet rowContent()}
          <time class="vp-date-tile" datetime={selectedDay ?? event.displayDay!} title={day.full}>
            <span>{day.month}</span><b>{day.day}</b>
          </time>
          <span class="vp-grow">
            <strong dir="auto">{rowTitle(event)}</strong>
            <small dir="auto">{rowMeta(event)}</small>
          </span>
          {#if event.scope.projectStatus === 'Paused'}<span class="vp-badge paused">Paused</span>
          {:else if event.scope.projectStatus === 'Draft' && event.kind === 'project-milestone'}<span
              class="vp-badge">Draft</span
            >{/if}
          {#if isRunway(event)}<span class="vp-chip runway">Runway</span><span class="vp-chip"
              >Read-only</span
            >
          {:else if event.kind === 'calendar-window' && event.bookingKind}<span
              class="vp-chip booked">Booked</span
            >
          {:else if event.kind === 'publishing-release' || event.kind === 'distribution-request'}<span
              class="vp-chip">{eventKind(event)}</span
            >{/if}
          <ChevronRight size={15} />
        {/snippet}
        {#if editable}
          <button
            class="vp-agenda-row"
            data-agenda-source="booking"
            data-booking-id={event.source.entityId}
            type="button"
            onclick={() => editBooking(event)}>{@render rowContent()}</button
          >
        {:else}
          <a
            class="vp-agenda-row"
            data-agenda-source={isRunway(event)
              ? 'runway'
              : event.kind === 'project-milestone'
                ? 'portal'
                : event.kind === 'calendar-window' && event.bookingKind
                  ? 'booking'
                  : event.kind === 'calendar-window'
                    ? 'calendar-window'
                    : event.source.module}
            data-readonly={isRunway(event) ? 'true' : undefined}
            data-booking-id={event.kind === 'calendar-window' && event.bookingKind
              ? event.windowId
              : undefined}
            href={rowHref(event)}>{@render rowContent()}</a
          >
        {/if}
      {/each}
    </div>
  {:else}
    <p class="vp-empty">
      {selectedDay ? 'Nothing scheduled for this day.' : 'No active dates or bookings.'}
      {workspace
        ? ' Use Book time to schedule a video or activity.'
        : ' Open a workspace calendar to add a booking.'}
    </p>
  {/if}
</section>

{#if bookingOpen && workspace}
  <CalendarBookingDialog
    {workspace}
    catalog={registry.data}
    day={bookingDay}
    {displayZone}
    booking={editing}
    proposalRequest={proposingRequest}
    previewImpact={(input, ref) => repository.previewBookingSession(session, input, ref)}
    previewProposal={(input) => repository.previewDistributionProposalSession(session, input)}
    onclose={() => {
      bookingOpen = false;
      editing = null;
      proposingRequest = null;
    }}
    onsave={saveBooking}
    onpropose={proposeDistribution}
    oncancelbooking={cancelBooking}
  />
{/if}

<style>
  .calendar-icon {
    display: grid;
    place-items: center;
    width: 54px;
    height: 54px;
    border-radius: 12px;
    border: 1px solid light-dark(oklch(0.62 0.053 188.3), #2d5d59);
    color: light-dark(oklch(0.45 0.096 182.1), #78daca);
    background: light-dark(var(--bg-overlay), #143438);
    flex-shrink: 0;
  }
  .calendar-global-scope {
    margin-bottom: 17px;
    display: grid;
    gap: 9px;
  }
  .calendar-global-scope .vp-filter-bar {
    margin-bottom: 0;
  }
  .calendar-workspace-links {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .calendar-workspace-links a {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 9px;
    font-size: 12px;
    color: var(--text-primary);
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #263f4b);
    background: light-dark(var(--bg-elevated), #10242d);
  }
  .calendar-workspace-links a:hover {
    border-color: light-dark(oklch(0.62 0.09 180.8), #65bfaf);
    color: light-dark(oklch(0.45 0.073 185.1), #9be3d9);
  }
  .calendar-panel {
    padding: 14px;
    margin-bottom: 16px;
    min-width: 0;
  }
  .calendar-toolbar {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 13px;
  }
  .calendar-toolbar h2 {
    min-width: 128px;
  }
  .calendar-arrow {
    padding: 6px;
  }
  .calendar-key {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    font-size: 11px;
    color: var(--text-primary);
  }
  .calendar-key span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .calendar-key i {
    width: 8px;
    height: 8px;
    border-radius: 3px;
  }
  .booking-dot {
    background: light-dark(oklch(0.46 0.112 176.3), #63d6bc);
  }
  .milestone-dot {
    background: light-dark(oklch(0.46 0.087 279.6), #9fa5e1);
  }
  .runway-dot {
    background: light-dark(oklch(0.46 0.089 241.8), #70abd7);
  }
  .calendar-zone {
    color: var(--text-muted);
  }
  .calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    border: 1px solid light-dark(var(--border), #2a414c);
    border-radius: 8px;
    overflow: hidden;
  }
  .calendar-weekday {
    padding: 8px 2px;
    color: var(--text-primary);
    background: light-dark(var(--bg-overlay), #152933);
    text-align: center;
    font-size: 11px;
    font-weight: 600;
  }
  .calendar-day {
    min-width: 0;
    min-height: clamp(70px, 7vw, 104px);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 7px 6px;
    border-top: 1px solid light-dark(var(--border), #2a414c);
    border-right: 1px solid light-dark(var(--border), #2a414c);
    background: light-dark(var(--bg-elevated), #0e2029);
    text-align: left;
  }
  .calendar-day:nth-child(7n) {
    border-right: 0;
  }
  .calendar-day:hover {
    background: light-dark(var(--bg-overlay), #19353e);
  }
  .calendar-day.outside {
    background: light-dark(var(--bg-elevated), #0c1922);
    color: var(--text-dim);
  }
  .calendar-day.today .calendar-day-number {
    color: light-dark(oklch(0.45 0.079 178.8), #9de9d8);
  }
  .calendar-day.selected {
    background: light-dark(var(--bg-overlay), #153a3b);
    box-shadow: inset 0 0 0 1px #61cbb8;
  }
  .calendar-day-number {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 3px;
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    font-weight: 600;
  }
  .calendar-day-number small {
    color: light-dark(oklch(0.45 0.054 188.6), #95c8c3);
    font-size: 10px;
  }
  .calendar-pill {
    color: var(--text-primary);
    background: light-dark(oklch(0.94 0.027 278.2), #292c47);
    border-left: 2px solid light-dark(oklch(0.62 0.087 279.6), #9fa5e1);
    border-radius: 3px;
    padding: 3px 4px;
    font-size: 10px;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .calendar-pill.booking {
    color: light-dark(oklch(0.45 0.072 179.5), #a5eadb);
    background: light-dark(oklch(0.94 0.028 181.5), #16443d);
    border-color: light-dark(oklch(0.62 0.112 176.3), #63d6bc);
  }
  .calendar-pill.runway {
    color: light-dark(oklch(0.45 0.054 244.2), #bddffc);
    background: light-dark(oklch(0.94 0.028 245.8), #1c364c);
    border-color: light-dark(oklch(0.62 0.089 241.8), #70abd7);
  }
  .calendar-more {
    font-size: 9px;
    color: var(--text-primary);
    line-height: 1;
  }
  .calendar-agenda {
    min-width: 0;
  }
  .vp-agenda-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 13px 0;
    border-top: 1px solid light-dark(var(--border-soft), #20343f);
    color: var(--text-muted);
    text-align: left;
  }
  .vp-agenda-row strong,
  .vp-agenda-row small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vp-agenda-row strong {
    font-size: 14px;
    font-weight: 550;
    color: var(--text-primary);
  }
  .vp-agenda-row small {
    font-size: 12px;
    color: var(--text-muted);
  }
  .vp-agenda-row:hover strong {
    color: light-dark(oklch(0.45 0.1 180.9), #75dbc9);
  }
  .booked {
    color: light-dark(oklch(0.45 0.068 179.8), #a4e5d7);
    background: light-dark(oklch(0.94 0.028 181.5), #16443d);
    border-color: light-dark(oklch(0.62 0.064 176.5), #316a5d);
  }
  .calendar-notice {
    padding: 9px 12px;
    color: light-dark(oklch(0.45 0.074 182), #9fe7da);
    background: light-dark(var(--bg-overlay), #17403b);
    border-radius: 6px;
    font-size: 12px;
  }
  .calendar-error {
    padding: 9px 12px;
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
    background: light-dark(var(--bg-overlay), #362529);
    border-radius: 6px;
    font-size: 12px;
  }
  .calendar-conflicts,
  .calendar-requests {
    display: grid;
    gap: 8px;
    margin: 10px 0;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #2b4450);
    background: light-dark(var(--bg-elevated), #0d1f28);
    font-size: 12px;
  }
  .conflict-item {
    margin: 0;
    color: light-dark(oklch(0.45 0.075 90.4), #e9d59e);
  }
  .conflict-item.hard {
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
  }
  .conflict-item span {
    display: inline-block;
    margin-right: 6px;
    padding: 1px 6px;
    border-radius: 4px;
    background: light-dark(var(--bg-overlay), #1d323d);
    font-size: 10px;
    font-weight: 600;
  }
  .request-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 8px;
    border-top: 1px solid light-dark(var(--border-soft), #1e333e);
  }
  .request-row strong,
  .request-row small {
    display: block;
  }
  .request-row small {
    color: var(--text-muted);
    font-size: 11px;
  }
  @media (max-width: 760px) {
    .calendar-panel {
      padding: 9px;
    }
    .calendar-day {
      min-height: 65px;
      padding: 4px 3px;
    }
    .calendar-pill {
      font-size: 9px;
      padding: 2px;
    }
    .calendar-key {
      gap: 9px;
    }
  }
  @media (max-width: 480px) {
    .calendar-day {
      min-height: 49px;
    }
    .calendar-pill {
      font-size: 0;
      height: 4px;
      padding: 0;
    }
    .calendar-more {
      font-size: 8px;
    }
    .vp-agenda-row {
      gap: 6px;
    }
    .vp-agenda-row .vp-chip {
      display: none;
    }
  }
</style>
