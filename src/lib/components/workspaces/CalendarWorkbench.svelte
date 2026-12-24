<script lang="ts">
  import { onMount } from 'svelte';
  import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Plus,
    ArrowUpRight,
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
    CalendarEventProjection,
    CalendarScopeQuery,
    CalendarSchedulingWindow,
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
  let notice = $state('');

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
      includeUnscheduled: false,
    }),
  );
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
    bookingDay = event.displayDay ?? today;
    bookingOpen = true;
  }

  function saveBooking(input: CalendarBookingInput, ref?: CalendarBookingRef) {
    const saved = repository.saveBooking(registry.data, input, ref);
    registry.markChanged();
    bookingOpen = false;
    editing = null;
    if (saved.schedule.kind === 'fixed-instant') {
      const displayDay = calendarDayInZone(saved.schedule.utcIso, displayZone);
      if (displayDay) selectDay(displayDay);
    }
    notice = ref
      ? 'Booking updated in both calendars.'
      : 'Booking added to this workspace and the global calendar.';
  }

  function cancelBooking(ref: CalendarBookingRef) {
    repository.cancelBooking(registry.data, ref);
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
    onclose={() => {
      bookingOpen = false;
      editing = null;
    }}
    onsave={saveBooking}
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
    border: 1px solid #2d5d59;
    color: #78daca;
    background: #143438;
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
    color: #b7d3df;
    border-radius: 6px;
    border: 1px solid #263f4b;
    background: #10242d;
  }
  .calendar-workspace-links a:hover {
    border-color: #65bfaf;
    color: #9be3d9;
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
    color: #a8bdc9;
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
    background: #63d6bc;
  }
  .milestone-dot {
    background: #9fa5e1;
  }
  .runway-dot {
    background: #70abd7;
  }
  .calendar-zone {
    color: #8da8b4;
  }
  .calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    border: 1px solid #2a414c;
    border-radius: 8px;
    overflow: hidden;
  }
  .calendar-weekday {
    padding: 8px 2px;
    color: #a9bec8;
    background: #152933;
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
    border-top: 1px solid #2a414c;
    border-right: 1px solid #2a414c;
    background: #0e2029;
    text-align: left;
  }
  .calendar-day:nth-child(7n) {
    border-right: 0;
  }
  .calendar-day:hover {
    background: #19353e;
  }
  .calendar-day.outside {
    background: #0c1922;
    color: #607c89;
  }
  .calendar-day.today .calendar-day-number {
    color: #9de9d8;
  }
  .calendar-day.selected {
    background: #153a3b;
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
    color: #95c8c3;
    font-size: 10px;
  }
  .calendar-pill {
    color: #d4d4f5;
    background: #292c47;
    border-left: 2px solid #9fa5e1;
    border-radius: 3px;
    padding: 3px 4px;
    font-size: 10px;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .calendar-pill.booking {
    color: #a5eadb;
    background: #16443d;
    border-color: #63d6bc;
  }
  .calendar-pill.runway {
    color: #bddffc;
    background: #1c364c;
    border-color: #70abd7;
  }
  .calendar-more {
    font-size: 9px;
    color: #a8b8c3;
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
    border-top: 1px solid #20343f;
    color: #88a1b1;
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
    color: #e4eff1;
  }
  .vp-agenda-row small {
    font-size: 12px;
    color: #96aebc;
  }
  .vp-agenda-row:hover strong {
    color: #75dbc9;
  }
  .booked {
    color: #a4e5d7;
    background: #16443d;
    border-color: #316a5d;
  }
  .calendar-notice {
    padding: 9px 12px;
    color: #9fe7da;
    background: #17403b;
    border-radius: 6px;
    font-size: 12px;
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
