<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    AlertTriangle,
    ArrowUpRight,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Filter,
    Keyboard,
    Plus,
    RotateCcw,
    RotateCw,
    Search,
    SlidersHorizontal,
    Sparkles,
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
  import {
    buildWeekDays,
    buildZonedDaySlots,
    canDragCalendarEvent,
    defaultCalendarFilters,
    eventOccursOnDay,
    filterCalendarEvents,
    formatRangeHeading,
    isRunwayEvent,
    partitionDayEvents,
    resolveActiveDisplayZone,
    stepAnchorDay,
    type CalendarDisplayZoneMode,
    type CalendarEventTypeFilter,
    type CalendarLifecycleFilter,
    type CalendarViewMode,
    type ZonedHourSlot,
  } from '$lib/calendar/view-model';
  import {
    buildDeliveryTimeline,
    buildOperationalAwarenessSummary,
    defaultTimelineLayers,
    type TimelineGroupBy,
    type TimelineLayerState,
    type TimelineRangeDays,
  } from '$lib/calendar/timeline';
  import {
    buildTemporalIntelligence,
    type LearningImprovementSuggestion,
  } from '$lib/calendar/intelligence';
  import type {
    CalendarAlternativeSlot,
    CalendarBookingInput,
    CalendarBookingRef,
    CalendarConflictFinding,
    CalendarDistributionScheduleInput,
    CalendarEventProjection,
    CalendarRescheduleWindowInput,
    CalendarScheduleImpactPreview,
    CalendarScopeQuery,
    CalendarSchedulingWindow,
    CalendarWindowProjection,
    CalendarWindowRef,
    DistributionRequestProjection,
  } from '$lib/calendar/model';
  import type { Workspace } from '$lib/workspaces/catalog';
  import CalendarAttentionPanel from './CalendarAttentionPanel.svelte';
  import CalendarBookingDialog from './CalendarBookingDialog.svelte';
  import CalendarDeliveryTimeline from './CalendarDeliveryTimeline.svelte';
  import CalendarEventInspector from './CalendarEventInspector.svelte';
  import CalendarImpactConfirmDialog from './CalendarImpactConfirmDialog.svelte';
  import CalendarIntelligencePanel from './CalendarIntelligencePanel.svelte';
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

  // Core shared session/UI state preserved across view switches
  let viewMode = $state<CalendarViewMode>('month');
  let localZone = $state('UTC');
  let zoneMode = $state<CalendarDisplayZoneMode>('local');
  let selectedChannelZoneId = $state('');
  let today = $state(initialToday);
  let month = $state(initialToday.slice(0, 7) + '-01');
  let selectedDay = $state<string | null>(null);
  let focusedDay = $state<string>(initialToday);
  let expandedOverflowDay = $state<string | null>(null);

  // Scope & discovery filters
  let filterWorkspace = $state('');
  let searchQuery = $state(defaultCalendarFilters.search);
  let filterProjectId = $state(defaultCalendarFilters.projectId);
  let filterChannelRef = $state(defaultCalendarFilters.channelRef);
  let filterEventType = $state<CalendarEventTypeFilter>(defaultCalendarFilters.eventType);
  let filterLifecycle = $state<CalendarLifecycleFilter>(defaultCalendarFilters.lifecycle);
  let showRunway = $state(defaultCalendarFilters.showRunway);
  let showFilters = $state(false);
  let showShortcuts = $state(false);
  let showIntelligence = $state(false);

  // Delivery Timeline (Slice 4) & local directional motion state (Slice 5)
  let timelineGroupBy = $state<TimelineGroupBy>('project');
  let timelineRangeDays = $state<TimelineRangeDays>(30);
  let timelineLayers = $state<TimelineLayerState>({ ...defaultTimelineLayers });
  let rangeStepDirection = $state<'none' | 'forward' | 'backward'>('none');
  let rangeTransitionSeq = $state(0);

  // Agenda virtualization for dense datasets (> 60 items)
  const AGENDA_VIRTUAL_THRESHOLD = 60;
  const AGENDA_ROW_PX = 64;
  let agendaListEl = $state<HTMLDivElement | null>(null);
  let agendaScrollTop = $state(0);
  const agendaViewportPx = 520;

  // Selection & Inspector
  let selectedEventId = $state<string | null>(null);
  let inspectorRef = $state<CalendarEventInspector | null>(null);
  let timelineRef = $state<CalendarDeliveryTimeline | null>(null);
  let lastInspectorTrigger: HTMLElement | null = null;
  let lastInspectorEventId: string | null = null;
  let monthGridEl = $state<HTMLElement | null>(null);
  let workbenchEl = $state<HTMLElement | null>(null);

  // Dialogs & pending previews
  let bookingOpen = $state(false);
  let bookingDay = $state(initialToday);
  let editing = $state<CalendarSchedulingWindow | null>(null);
  let proposingRequest = $state<DistributionRequestProjection | null>(null);

  type PendingImpactAction =
    | {
        readonly kind: 'reschedule-booking';
        readonly title: string;
        readonly subtitle: string;
        readonly input: CalendarBookingInput;
        readonly ref: CalendarBookingRef;
        readonly preview: CalendarScheduleImpactPreview;
      }
    | {
        readonly kind: 'reschedule-window';
        readonly title: string;
        readonly subtitle: string;
        readonly next: CalendarRescheduleWindowInput;
        readonly ref: CalendarWindowRef;
        readonly preview: CalendarScheduleImpactPreview;
      }
    | {
        readonly kind: 'confirm-window';
        readonly title: string;
        readonly subtitle: string;
        readonly ref: CalendarWindowRef;
        readonly preview: CalendarScheduleImpactPreview;
      };

  let pendingImpact = $state<PendingImpactAction | null>(null);
  let impactError = $state('');

  // Constrained drag & drop state
  let draggingEvent = $state<CalendarWindowProjection | null>(null);
  let dropHoverKey = $state<string | null>(null);
  let dropHoverState = $state<{ eligible: boolean; reason: string } | null>(null);

  // Feedback & live announcements
  let notice = $state('');
  let actionError = $state('');
  let politeAnnouncement = $state('');
  let assertiveAnnouncement = $state('');

  let scope = $derived<CalendarScopeQuery>(
    workspace
      ? { mode: 'workspace', workspaceId: workspace.workspaceId }
      : { mode: 'global', ...(filterWorkspace ? { workspaceId: filterWorkspace } : {}) },
  );
  let activeWorkspaces = $derived(registry.data.workspaces.filter((item) => !item.archived));
  let filteredWorkspace = $derived(
    activeWorkspaces.find((item) => item.workspaceId === filterWorkspace),
  );

  // Query channels first to resolve Channel Timezone display preference without mutating canonical data
  let baseSnapshot = $derived(
    repository.querySession(session, {
      scope,
      displayZone: localZone,
      includeLegacyFixtures: false,
      includeUnscheduled: true,
    }),
  );
  let scopeChannels = $derived(baseSnapshot.channels);
  let activeChannelForZone = $derived(
    scopeChannels.find((ch) => ch.channelId === selectedChannelZoneId) ?? scopeChannels[0] ?? null,
  );
  let resolvedDisplayZone = $derived(
    resolveActiveDisplayZone(zoneMode, localZone, activeChannelForZone),
  );
  let displayZone = $derived(resolvedDisplayZone.effectiveZone);

  let snapshot = $derived(
    displayZone === localZone
      ? baseSnapshot
      : repository.querySession(session, {
          scope,
          displayZone,
          includeLegacyFixtures: false,
          includeUnscheduled: true,
        }),
  );

  let scopeProjects = $derived(
    registry.data.projects.filter((project) => {
      if (project.archived) return false;
      if (workspace) return project.workspaceId === workspace.workspaceId;
      if (filterWorkspace) return project.workspaceId === filterWorkspace;
      return activeWorkspaces.some((ws) => ws.workspaceId === project.workspaceId);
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

  const hourMinuteFormatters = new Map<string, Intl.DateTimeFormat>();
  function getHourMinuteFormatter(zone: string): Intl.DateTimeFormat {
    let fmt = hourMinuteFormatters.get(zone);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: zone,
      });
      if (hourMinuteFormatters.size >= 32) {
        const oldest = hourMinuteFormatters.keys().next().value;
        if (oldest !== undefined) hourMinuteFormatters.delete(oldest);
      }
      hourMinuteFormatters.set(zone, fmt);
    }
    return fmt;
  }

  let allScheduledEvents = $derived(
    snapshot.events
      .filter(
        (event) =>
          event.displayDay &&
          !(event.kind === 'calendar-window' && event.windowStatus === 'cancelled'),
      )
      .sort((a, b) => (a.displayDay! < b.displayDay! ? -1 : a.displayDay! > b.displayDay! ? 1 : 0)),
  );
  let runwayCount = $derived(allScheduledEvents.filter(isRunwayEvent).length);

  let filteredEvents = $derived(
    filterCalendarEvents(allScheduledEvents, {
      search: searchQuery,
      projectId: filterProjectId,
      channelRef: filterChannelRef,
      eventType: filterEventType,
      lifecycle: filterLifecycle,
      showRunway,
    }),
  );

  let bookingCount = $derived(
    filteredEvents.filter((event) => event.kind === 'calendar-window' && event.bookingKind).length,
  );
  let issueEvents = $derived(
    snapshot.events.filter(
      (event) =>
        !(event.kind === 'calendar-window' && event.windowStatus === 'cancelled') &&
        (event.issues.length > 0 || event.staleOrMissingSource),
    ),
  );

  let activeFilterCount = $derived(
    (searchQuery.trim() ? 1 : 0) +
      (filterProjectId ? 1 : 0) +
      (filterChannelRef ? 1 : 0) +
      (filterEventType !== 'all' ? 1 : 0) +
      (filterLifecycle !== 'all' ? 1 : 0),
  );

  let anchorDay = $derived(
    selectedDay ?? focusedDay ?? (month === today.slice(0, 7) + '-01' ? today : month),
  );
  let rangeHeading = $derived(formatRangeHeading(anchorDay, viewMode, displayZone));

  let selectedEvent = $derived(
    selectedEventId ? (snapshot.events.find((item) => item.id === selectedEventId) ?? null) : null,
  );

  let agenda = $derived(
    selectedDay && viewMode !== 'agenda'
      ? filteredEvents.filter((event) => eventOccursOnDay(event, selectedDay!, displayZone))
      : filteredEvents,
  );
  let useAgendaVirtual = $derived(agenda.length > AGENDA_VIRTUAL_THRESHOLD);
  let agendaMaxScrollTop = $derived(
    useAgendaVirtual ? Math.max(0, agenda.length * AGENDA_ROW_PX - agendaViewportPx) : 0,
  );
  let agendaClampedScrollTop = $derived(
    useAgendaVirtual ? Math.min(agendaScrollTop, agendaMaxScrollTop) : 0,
  );
  let agendaStartIdx = $derived(
    useAgendaVirtual ? Math.max(0, Math.floor(agendaClampedScrollTop / AGENDA_ROW_PX) - 4) : 0,
  );
  let agendaEndIdx = $derived(
    useAgendaVirtual
      ? Math.min(
          agenda.length,
          Math.ceil((agendaClampedScrollTop + agendaViewportPx) / AGENDA_ROW_PX) + 6,
        )
      : agenda.length,
  );
  let visibleAgenda = $derived(agenda.slice(agendaStartIdx, agendaEndIdx));
  let agendaTopSpacerPx = $derived(useAgendaVirtual ? agendaStartIdx * AGENDA_ROW_PX : 0);
  let agendaBottomSpacerPx = $derived(
    useAgendaVirtual ? Math.max(0, (agenda.length - agendaEndIdx) * AGENDA_ROW_PX) : 0,
  );

  $effect(() => {
    if (!useAgendaVirtual && agendaScrollTop !== 0) {
      agendaScrollTop = 0;
      if (agendaListEl) agendaListEl.scrollTop = 0;
    } else if (useAgendaVirtual && agendaScrollTop > agendaMaxScrollTop) {
      agendaScrollTop = agendaMaxScrollTop;
      if (agendaListEl) agendaListEl.scrollTop = agendaMaxScrollTop;
    }
  });

  // Slice 5 O(N) Month event pre-bucketing (avoids 42 * O(N) re-filtering per render)
  let monthWeeks = $derived.by(() => {
    const first = new Date(month + 'T00:00:00Z');
    const offset = (first.getUTCDay() + 6) % 7;
    const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
    const numberOfDays = Math.round((next.getTime() - first.getTime()) / 86_400_000);
    const totalCells = Math.ceil((offset + numberOfDays) / 7) * 7;
    const start = addCalendarDays(month, -offset)!;
    const end = addCalendarDays(start, totalCells - 1)!;

    const byDay = new Map<string, CalendarEventProjection[]>();
    for (const event of filteredEvents) {
      if (
        event.kind === 'calendar-window' &&
        event.schedule.kind === 'fixed-instant' &&
        event.endUtcIso
      ) {
        const firstDay = event.displayDay;
        const lastDay = calendarDayInZone(Date.parse(event.endUtcIso) - 1, displayZone);
        if (!firstDay || !lastDay || lastDay < start || firstDay > end) continue;
        let cur = firstDay < start ? start : firstDay;
        const stop = lastDay > end ? end : lastDay;
        while (cur && cur <= stop) {
          const list = byDay.get(cur) ?? [];
          list.push(event);
          byDay.set(cur, list);
          cur = addCalendarDays(cur, 1)!;
        }
      } else if (event.displayDay && event.displayDay >= start && event.displayDay <= end) {
        const list = byDay.get(event.displayDay) ?? [];
        list.push(event);
        byDay.set(event.displayDay, list);
      }
    }

    const cells = Array.from({ length: totalCells }, (_, index) => {
      const day = addCalendarDays(start, index)!;
      return {
        day,
        inMonth: day.slice(0, 7) === month.slice(0, 7),
        events: byDay.get(day) ?? [],
      };
    });
    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  });

  // Slice 4 Delivery Timeline & Operational Awareness models
  let timelineModel = $derived(
    buildDeliveryTimeline({
      events: filteredEvents,
      conflicts: scopeConflicts,
      anchorDay,
      rangeDays: timelineRangeDays,
      displayZone,
      groupBy: timelineGroupBy,
      nowIso: repository.nowIso(),
      layers: timelineLayers,
    }),
  );
  let operationalAwareness = $derived(
    buildOperationalAwarenessSummary({
      events: snapshot.events,
      conflicts: scopeConflicts,
      nowIso: repository.nowIso(),
    }),
  );

  // Slice 6 Evidence-Linked Temporal Intelligence report
  let intelligenceReport = $derived(
    buildTemporalIntelligence({
      scope,
      scopeLabel: workspace
        ? workspace.name
        : filteredWorkspace
          ? filteredWorkspace.name
          : 'All accessible workspaces',
      events: snapshot.events,
      channels: scopeChannels,
      conflicts: scopeConflicts,
      nowIso: repository.nowIso(),
      displayZone,
      anchorDay,
    }),
  );

  let weekDays = $derived(buildWeekDays(anchorDay));
  let weekSchedules = $derived(weekDays.map((day) => buildZonedDaySlots(day, displayZone)));
  let weekPartitions = $derived(
    weekSchedules.map((sched) => partitionDayEvents(filteredEvents, sched)),
  );
  let weekRowCount = $derived(Math.max(24, ...weekSchedules.map((sched) => sched.slots.length)));

  let daySchedule = $derived(buildZonedDaySlots(anchorDay, displayZone));
  let dayPartition = $derived(partitionDayEvents(filteredEvents, daySchedule));

  // Clear incompatible selection/filters on workspace switch
  let lastScopeKey = '';
  $effect(() => {
    const key = `${workspace?.workspaceId ?? 'global'}:${filterWorkspace}`;
    if (lastScopeKey && key !== lastScopeKey) {
      selectedEventId = null;
      filterProjectId = '';
      filterChannelRef = '';
      expandedOverflowDay = null;
      draggingEvent = null;
      dropHoverKey = null;
      dropHoverState = null;
    }
    lastScopeKey = key;
  });

  onMount(() => {
    localZone = resolveDeviceTimezone();
    today = calendarDayInZone(repository.nowIso(), localZone)!;
    if (isCalendarDay(initialDay)) {
      selectDay(initialDay!);
    } else {
      month = today.slice(0, 7) + '-01';
      focusedDay = today;
    }

    const onKey = (ev: KeyboardEvent) => handleShortcut(ev);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  $effect(() => {
    const day = initialDay;
    if (isCalendarDay(day)) selectDay(day!);
  });

  function announcePolite(msg: string) {
    politeAnnouncement = '';
    queueMicrotask(() => {
      politeAnnouncement = msg;
    });
  }

  function announceAssertive(msg: string) {
    assertiveAnnouncement = '';
    queueMicrotask(() => {
      assertiveAnnouncement = msg;
    });
  }

  function switchView(next: CalendarViewMode) {
    viewMode = next;
    expandedOverflowDay = null;
    announcePolite(
      `Switched to ${next} view, ${formatRangeHeading(anchorDay, next, displayZone)}.`,
    );
  }

  function navigateRange(delta: number) {
    const nextAnchor =
      viewMode === 'timeline'
        ? (addCalendarDays(anchorDay, delta * Math.max(7, Math.floor(timelineRangeDays / 2))) ??
          anchorDay)
        : stepAnchorDay(anchorDay, viewMode, delta);
    month = nextAnchor.slice(0, 7) + '-01';
    focusedDay = nextAnchor;
    if (viewMode === 'month') {
      selectedDay = null;
    } else {
      selectedDay = nextAnchor;
    }
    rangeStepDirection = delta > 0 ? 'forward' : 'backward';
    rangeTransitionSeq += 1;
    expandedOverflowDay = null;
    announcePolite(`Moved to ${formatRangeHeading(nextAnchor, viewMode, displayZone)}.`);
  }

  function goToday() {
    const currentToday = calendarDayInZone(repository.nowIso(), displayZone) ?? today;
    today = currentToday;
    selectDay(currentToday);
    announcePolite(`Jumped to today, ${formatCalendarDay(currentToday).full}.`);
  }

  function selectDay(day: string) {
    selectedDay = day;
    focusedDay = day;
    month = day.slice(0, 7) + '-01';
  }

  async function focusMonthCell(day: string) {
    focusedDay = day;
    month = day.slice(0, 7) + '-01';
    await tick();
    monthGridEl?.querySelector<HTMLElement>(`.calendar-day[data-day="${day}"]`)?.focus();
  }

  function onGridKeydown(event: KeyboardEvent, day: string) {
    if (event.target !== event.currentTarget) return;
    let delta: number | null = null;
    if (event.key === 'ArrowRight') delta = 1;
    else if (event.key === 'ArrowLeft') delta = -1;
    else if (event.key === 'ArrowDown') delta = 7;
    else if (event.key === 'ArrowUp') delta = -7;
    else if (event.key === 'PageDown') {
      event.preventDefault();
      navigateRange(1);
      return;
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      navigateRange(-1);
      return;
    } else if (event.key === 'Home') {
      event.preventDefault();
      const week = buildWeekDays(day);
      if (week[0]) void focusMonthCell(week[0]);
      return;
    } else if (event.key === 'End') {
      event.preventDefault();
      const week = buildWeekDays(day);
      if (week[6]) void focusMonthCell(week[6]);
      return;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectDay(day);
      announcePolite(`Selected ${formatCalendarDay(day).full}.`);
      return;
    }
    if (delta !== null) {
      event.preventDefault();
      const next = addCalendarDays(day, delta);
      if (next) void focusMonthCell(next);
    }
  }

  function handleShortcut(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (document.querySelector('dialog[open]')) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 't') {
      event.preventDefault();
      goToday();
    } else if (key === 'm') {
      event.preventDefault();
      switchView('month');
    } else if (key === 'w') {
      event.preventDefault();
      switchView('week');
    } else if (key === 'd') {
      event.preventDefault();
      switchView('day');
    } else if (key === 'a') {
      event.preventDefault();
      switchView('agenda');
    } else if (key === 'l') {
      event.preventDefault();
      switchView('timeline');
    } else if (event.key === '[') {
      event.preventDefault();
      navigateRange(-1);
    } else if (event.key === ']') {
      event.preventDefault();
      navigateRange(1);
    } else if (event.key === '?') {
      event.preventDefault();
      showShortcuts = !showShortcuts;
    } else if (event.key === 'Escape') {
      if (expandedOverflowDay) {
        expandedOverflowDay = null;
      } else if (showShortcuts) {
        showShortcuts = false;
      } else if (selectedEventId) {
        closeInspector();
      }
    }
  }

  async function openInspector(
    event: CalendarEventProjection,
    trigger?: HTMLElement | null,
    moveFocus = true,
  ) {
    lastInspectorTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    lastInspectorEventId = event.id;
    selectedEventId = event.id;
    if (event.displayDay) {
      focusedDay = event.displayDay;
    }
    announcePolite(`Opened Event Inspector for ${event.title}.`);
    if (moveFocus) {
      await tick();
      inspectorRef?.focusHeading();
    }
  }

  async function focusAgendaIndex(targetIdx: number, preferInspect = false): Promise<boolean> {
    if (!agendaListEl || agenda.length === 0) return false;
    const clamped = Math.max(0, Math.min(agenda.length - 1, targetIdx));
    if (useAgendaVirtual) {
      const targetTop = Math.max(
        0,
        Math.min(agendaMaxScrollTop, clamped * AGENDA_ROW_PX - Math.floor(agendaViewportPx / 3)),
      );
      if (clamped < agendaStartIdx + 2 || clamped >= agendaEndIdx - 2) {
        agendaScrollTop = targetTop;
        agendaListEl.scrollTop = targetTop;
      }
    }
    await tick();
    const itemEl = agendaListEl.querySelector<HTMLElement>(`[data-agenda-pos="${clamped + 1}"]`);
    const focusTarget = preferInspect
      ? (itemEl?.querySelector<HTMLElement>('.agenda-inspect-btn, .vp-agenda-row') ?? itemEl)
      : (itemEl?.querySelector<HTMLElement>('.vp-agenda-row, .agenda-inspect-btn') ?? itemEl);
    if (focusTarget) {
      focusTarget.focus();
      return true;
    }
    agendaListEl.focus({ preventScroll: true });
    return true;
  }

  function handleAgendaScroll(e: Event) {
    if (!useAgendaVirtual) return;
    const container = e.currentTarget as HTMLDivElement;
    const activeBefore = document.activeElement as HTMLElement | null;
    const hadFocusInside = Boolean(activeBefore && container.contains(activeBefore));
    agendaScrollTop = container.scrollTop;
    if (hadFocusInside) {
      queueMicrotask(() => {
        if (
          activeBefore &&
          !activeBefore.isConnected &&
          (document.activeElement === document.body || !document.activeElement)
        ) {
          container.focus({ preventScroll: true });
        }
      });
    }
  }

  $effect(() => {
    const el = agendaListEl;
    if (!el) return;
    el.addEventListener('keydown', handleAgendaKeydown);
    return () => el.removeEventListener('keydown', handleAgendaKeydown);
  });

  function handleAgendaKeydown(e: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) return;
    const targetEl = e.target as HTMLElement | null;
    const rowEl = targetEl?.closest<HTMLElement>('[data-agenda-pos]');
    const currentIdx = rowEl ? Number(rowEl.dataset.agendaPos) - 1 : agendaStartIdx;
    const pageStep = Math.max(1, Math.floor(agendaViewportPx / AGENDA_ROW_PX));
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown') nextIdx = currentIdx + 1;
    else if (e.key === 'ArrowUp') nextIdx = currentIdx - 1;
    else if (e.key === 'PageDown') nextIdx = currentIdx + pageStep;
    else if (e.key === 'PageUp') nextIdx = currentIdx - pageStep;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = agenda.length - 1;
    e.preventDefault();
    void focusAgendaIndex(nextIdx, Boolean(targetEl?.classList.contains('agenda-inspect-btn')));
  }

  async function closeInspector() {
    const closingId = lastInspectorEventId ?? selectedEventId;
    const returnTo = lastInspectorTrigger;
    selectedEventId = null;
    lastInspectorTrigger = null;
    lastInspectorEventId = null;
    await tick();
    if (returnTo && returnTo.isConnected) {
      returnTo.focus();
      return;
    }
    if (viewMode === 'timeline' && timelineRef) {
      if (await timelineRef.focusEvent(closingId)) return;
    }
    if (closingId && agendaListEl) {
      const agendaIdx = agenda.findIndex((item) => item.id === closingId);
      if (agendaIdx >= 0 && (await focusAgendaIndex(agendaIdx, true))) return;
    }
    const dayCell = monthGridEl?.querySelector<HTMLElement>(
      `.calendar-day[data-day="${focusedDay}"]`,
    );
    if (dayCell) {
      dayCell.focus();
      return;
    }
    if (agendaListEl) {
      agendaListEl.focus({ preventScroll: true });
      return;
    }
    workbenchEl?.querySelector<HTMLElement>('.view-switcher button.active')?.focus();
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
    const formatter = getHourMinuteFormatter(displayZone);
    const start = formatter.format(new Date(instant));
    if (event.kind !== 'calendar-window' || !event.endUtcIso) return start;
    const end = formatter.format(new Date(event.endUtcIso));
    const endDay = calendarDayInZone(event.endUtcIso, displayZone);
    return `${start}–${end}${endDay && endDay !== event.displayDay ? ' · ' + formatCalendarDay(endDay).full : ''}`;
  }

  function rowTitle(event: CalendarEventProjection): string {
    return event.kind === 'project-milestone' || isRunwayEvent(event)
      ? (event.scope.projectTitle ?? event.title)
      : event.title;
  }

  function rowMeta(event: CalendarEventProjection): string {
    const parts = [eventKind(event)];
    if (event.kind === 'project-milestone') {
      if (event.note) parts.push(event.note);
    } else if (isRunwayEvent(event)) {
      parts.push(event.title, event.subtitle, 'Edit in Runway');
    } else {
      parts.push(timeLabel(event));
      if (event.scope.projectTitle) parts.push(event.scope.projectTitle);
    }
    if (!workspace) parts.push(event.scope.workspaceName);
    return parts.join(' · ');
  }

  function resetFilters() {
    searchQuery = '';
    filterProjectId = '';
    filterChannelRef = '';
    filterEventType = 'all';
    filterLifecycle = 'all';
  }

  // Booking & Distribution commands (preserving canonical owner boundaries)
  function openBooking(dayOverride?: string) {
    if (!workspace) return;
    editing = null;
    proposingRequest = null;
    actionError = '';
    bookingDay =
      dayOverride ?? selectedDay ?? (month === today.slice(0, 7) + '-01' ? today : month);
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
      const targetDay = calendarDayInZone(saved.schedule.utcIso, displayZone);
      if (targetDay) selectDay(targetDay);
    }
    notice = ref
      ? 'Booking updated in both calendars.'
      : 'Booking added to this workspace and the global calendar.';
    announcePolite(notice);
  }

  function proposeDistribution(
    input: CalendarDistributionScheduleInput,
    preview?: CalendarScheduleImpactPreview,
  ) {
    actionError = '';
    const res = repository.proposeDistributionWindowSession(session, input, preview);
    if (!res.ok) {
      announceAssertive(res.summary);
      throw new Error(res.summary);
    }
    registry.markChanged();
    bookingOpen = false;
    proposingRequest = null;
    if (res.window.schedule.kind === 'fixed-instant') {
      const targetDay = calendarDayInZone(res.window.schedule.utcIso, displayZone);
      if (targetDay) selectDay(targetDay);
    }
    notice = res.auditEntry.summary;
    announcePolite(notice);
  }

  function buildReschedulePreview(
    win: CalendarSchedulingWindow,
    target: {
      day: string;
      time: string;
      zone: string;
      disambiguation?: 'earlier' | 'later';
    },
  ): PendingImpactAction {
    const durationMinutes =
      win.permittedWindow && win.schedule.kind === 'fixed-instant'
        ? Math.max(
            1,
            Math.round(
              (Date.parse(win.permittedWindow.endUtcIso) - Date.parse(win.schedule.utcIso)) /
                60_000,
            ),
          )
        : 60;

    if (win.bookingKind) {
      const ref: CalendarBookingRef = {
        workspaceId: win.workspaceId,
        projectId: win.projectId,
        windowId: win.id,
        expectedRevision: win.revision,
      };
      const input: CalendarBookingInput = {
        workspaceId: win.workspaceId,
        projectId: win.projectId,
        title: win.title,
        kind: win.bookingKind,
        day: target.day,
        time: target.time,
        zone: target.zone,
        durationMinutes,
        ...(target.disambiguation ? { disambiguation: target.disambiguation } : {}),
        ...(win.resourceRefs ? { resourceRefs: win.resourceRefs } : {}),
      };
      const preview = repository.previewBookingSession(session, input, ref);
      return {
        kind: 'reschedule-booking',
        title: `Schedule Impact Preview · ${win.title}`,
        subtitle: `Reschedule booking to ${target.day} ${target.time} (${target.zone})`,
        input,
        ref,
        preview,
      };
    }

    const ref: CalendarWindowRef = {
      workspaceId: win.workspaceId,
      projectId: win.projectId,
      windowId: win.id,
      expectedRevision: win.revision,
    };
    const next: CalendarRescheduleWindowInput = {
      title: win.title,
      day: target.day,
      time: target.time,
      zone: target.zone,
      durationMinutes,
      ...(target.disambiguation ? { disambiguation: target.disambiguation } : {}),
      ...(win.permittedWindow ? { windowPolicy: win.permittedWindow.policy } : {}),
      ...(win.resourceRefs ? { resourceRefs: win.resourceRefs } : {}),
    };
    const preview = repository.previewRescheduleWindowSession(session, ref, next);
    return {
      kind: 'reschedule-window',
      title: `Schedule Impact Preview · ${win.title}`,
      subtitle: `Reschedule window to ${target.day} ${target.time} (${target.zone})`,
      next,
      ref,
      preview,
    };
  }

  function requestWindowConfirm(event: CalendarWindowProjection) {
    if (!workspace) return;
    actionError = '';
    const win = repository.findWindow(workspace.workspaceId, event.windowId);
    if (!win) {
      actionError = 'Proposed window no longer exists.';
      announceAssertive(actionError);
      return;
    }
    const ref: CalendarWindowRef = {
      workspaceId: win.workspaceId,
      projectId: win.projectId,
      windowId: win.id,
      expectedRevision: win.revision,
    };
    const preview = repository.previewConfirmDistributionWindowSession(session, ref);
    impactError = '';
    pendingImpact = {
      kind: 'confirm-window',
      title: `Confirm Publication Window · ${win.title}`,
      subtitle: `Review validation, dependencies, and authorization impact before confirming.`,
      ref,
      preview,
    };
    if (!preview.canCommit) {
      announceAssertive(preview.validation.hardBlockers[0]?.summary ?? 'Confirmation blocked.');
    }
  }

  function requestQuickReschedule(event: CalendarWindowProjection, deltaDays: number) {
    if (!workspace) return;
    const win = repository.findWindow(workspace.workspaceId, event.windowId);
    if (!win || win.schedule.kind !== 'fixed-instant') return;
    const currentDay = win.schedule.localIso.slice(0, 10);
    const currentTime = win.schedule.localIso.slice(11, 16);
    const nextDay = addCalendarDays(currentDay, deltaDays);
    if (!nextDay) return;
    impactError = '';
    pendingImpact = buildReschedulePreview(win, {
      day: nextDay,
      time: currentTime,
      zone: win.schedule.schedulingZone,
    });
    if (!pendingImpact.preview.canCommit) {
      announceAssertive(
        pendingImpact.preview.validation.hardBlockers[0]?.summary ?? 'Reschedule blocked.',
      );
    }
  }

  function requestSimulatedReschedule(
    event: CalendarWindowProjection,
    target: { day: string; time: string; zone: string; disambiguation?: 'earlier' | 'later' },
  ) {
    if (!workspace) return;
    const win = repository.findWindow(workspace.workspaceId, event.windowId);
    if (!win) return;
    impactError = '';
    pendingImpact = buildReschedulePreview(win, target);
  }

  function requestLearningSuggestion(suggestion: LearningImprovementSuggestion) {
    if (
      !workspace ||
      !suggestion.targetWindowId ||
      !suggestion.proposedDay ||
      !suggestion.proposedTime ||
      !suggestion.proposedZone
    ) {
      return;
    }
    const win = repository.findWindow(workspace.workspaceId, suggestion.targetWindowId);
    if (!win || win.readOnly) {
      actionError = 'This advisory suggestion targets a read-only or unavailable event.';
      announceAssertive(actionError);
      return;
    }
    impactError = '';
    pendingImpact = buildReschedulePreview(win, {
      day: suggestion.proposedDay,
      time: suggestion.proposedTime,
      zone: suggestion.proposedZone,
    });
  }

  function requestConflictAlternative(
    conflict: CalendarConflictFinding,
    alt: CalendarAlternativeSlot,
  ) {
    if (!workspace) return;
    const win = conflict.ownEventRefs
      .map((ref) => repository.findWindow(workspace.workspaceId, ref))
      .find((w): w is CalendarSchedulingWindow => Boolean(w && !w.readOnly));
    if (!win) {
      actionError =
        'Select an editable booking or window in this workspace to apply an alternative.';
      announceAssertive(actionError);
      return;
    }
    impactError = '';
    pendingImpact = buildReschedulePreview(win, {
      day: alt.day,
      time: alt.time,
      zone: alt.zone,
    });
  }

  function switchPendingAlternative(alt: CalendarAlternativeSlot) {
    if (!pendingImpact || !workspace) return;
    const winId = pendingImpact.ref.windowId;
    const win = repository.findWindow(workspace.workspaceId, winId);
    if (!win) return;
    impactError = '';
    pendingImpact = buildReschedulePreview(win, {
      day: alt.day,
      time: alt.time,
      zone: alt.zone,
    });
  }

  function commitPendingImpact() {
    if (!pendingImpact) return;
    impactError = '';
    try {
      if (pendingImpact.kind === 'reschedule-booking') {
        const saved = repository.saveBooking(
          registry.data,
          pendingImpact.input,
          pendingImpact.ref,
          session,
          pendingImpact.preview,
        );
        registry.markChanged();
        if (saved.schedule.kind === 'fixed-instant') {
          const d = calendarDayInZone(saved.schedule.utcIso, displayZone);
          if (d) selectDay(d);
        }
        notice = 'Booking rescheduled with validated impact preview.';
      } else if (pendingImpact.kind === 'reschedule-window') {
        const res = repository.rescheduleWindowSession(
          session,
          pendingImpact.ref,
          pendingImpact.next,
          pendingImpact.preview,
        );
        if (!res.ok) {
          impactError = res.summary;
          announceAssertive(res.summary);
          return;
        }
        registry.markChanged();
        if (res.window.schedule.kind === 'fixed-instant') {
          const d = calendarDayInZone(res.window.schedule.utcIso, displayZone);
          if (d) selectDay(d);
        }
        notice = res.auditEntry.summary;
      } else {
        const res = repository.confirmDistributionWindowSession(
          session,
          pendingImpact.ref,
          pendingImpact.preview,
        );
        if (!res.ok) {
          impactError = res.summary;
          announceAssertive(res.summary);
          return;
        }
        registry.markChanged();
        notice = res.auditEntry.summary;
      }
      pendingImpact = null;
      announcePolite(notice);
    } catch (err) {
      impactError = err instanceof Error ? err.message : 'Unable to commit schedule change.';
      announceAssertive(impactError);
    }
  }

  // Constrained Drag & Drop handlers (strictly reusing canonical preview engine)
  function startDrag(event: CalendarEventProjection, dragEv: DragEvent) {
    if (!canDragCalendarEvent(event, workspace?.workspaceId ?? null)) {
      dragEv.preventDefault();
      return;
    }
    draggingEvent = event;
    dropHoverKey = null;
    dropHoverState = null;
    dragEv.dataTransfer?.setData('text/plain', event.windowId);
    if (dragEv.dataTransfer) dragEv.dataTransfer.effectAllowed = 'move';
    announcePolite(`Dragging ${event.title}. Drop on a day or time slot to preview impact.`);
  }

  function endDrag() {
    draggingEvent = null;
    dropHoverKey = null;
    dropHoverState = null;
  }

  function evaluateDropPreview(day: string, slot?: ZonedHourSlot): PendingImpactAction | null {
    if (!draggingEvent || !workspace) return null;
    const win = repository.findWindow(workspace.workspaceId, draggingEvent.windowId);
    if (!win) return null;
    const fallbackTime =
      win.schedule.kind === 'fixed-instant' ? win.schedule.localIso.slice(11, 16) : '09:00';
    const targetZone = slot
      ? displayZone
      : win.schedule.kind === 'fixed-instant'
        ? win.schedule.schedulingZone
        : displayZone;
    return buildReschedulePreview(win, {
      day,
      time: slot ? slot.timeLabel : fallbackTime,
      zone: targetZone,
      ...(slot && slot.disambiguation !== 'unique' ? { disambiguation: slot.disambiguation } : {}),
    });
  }

  function handleDragOver(key: string, day: string, dragEv: DragEvent, slot?: ZonedHourSlot) {
    if (!draggingEvent) return;
    dragEv.preventDefault();
    if (dropHoverKey === key) return;
    dropHoverKey = key;
    const evaluated = evaluateDropPreview(day, slot);
    if (!evaluated) {
      dropHoverState = { eligible: false, reason: 'Event cannot be moved in this scope.' };
      return;
    }
    const eligible = evaluated.preview.canCommit;
    const reason = eligible
      ? (evaluated.preview.validation.advisoryWarnings[0]?.summary ?? 'Eligible drop target')
      : (evaluated.preview.validation.hardBlockers[0]?.summary ?? 'Prohibited drop zone');
    dropHoverState = { eligible, reason };
    if (dragEv.dataTransfer) {
      dragEv.dataTransfer.dropEffect = eligible ? 'move' : 'none';
    }
  }

  function handleDrop(day: string, dragEv: DragEvent, slot?: ZonedHourSlot) {
    dragEv.preventDefault();
    if (!draggingEvent) return;
    const evaluated = evaluateDropPreview(day, slot);
    endDrag();
    if (!evaluated) return;
    impactError = '';
    pendingImpact = evaluated;
    if (!evaluated.preview.canCommit) {
      announceAssertive(
        evaluated.preview.validation.hardBlockers[0]?.summary ??
          'Drop target blocked by scheduling constraints.',
      );
    } else {
      announcePolite('Schedule impact preview opened. Confirm to apply move.');
    }
  }

  function runHistoryStep(direction: 'undo' | 'redo') {
    actionError = '';
    const res =
      direction === 'undo' ? repository.undoSession(session) : repository.redoSession(session);
    if (!res.ok) {
      actionError = res.summary;
      announceAssertive(actionError);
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
    announcePolite(notice);
  }

  function cancelBooking(ref: CalendarBookingRef) {
    actionError = '';
    repository.cancelBooking(registry.data, ref, session);
    registry.markChanged();
    bookingOpen = false;
    editing = null;
    if (selectedEvent?.kind === 'calendar-window' && selectedEvent.windowId === ref.windowId) {
      selectedEventId = null;
    }
    notice = 'Booking cancelled in both calendars.';
    announcePolite(notice);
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

<div class="sr-only" aria-live="polite" aria-atomic="true">{politeAnnouncement}</div>
<div class="sr-only" aria-live="assertive" aria-atomic="true">{assertiveAnnouncement}</div>

<header class="vp-title-bar">
  <div class="vp-title-main">
    {#if workspace}<WorkspaceBadge tone={workspace.tone} large />
    {:else}<span class="calendar-icon"><CalendarDays size={27} /></span>{/if}
    <div>
      <h1 dir="auto">{workspace ? workspace.name + ' · Calendar' : 'Calendar'}</h1>
      <p class="vp-sub">
        {workspace
          ? 'Operational schedule · Bookings, publication windows, milestones, and read-only Runway projections.'
          : 'Global schedule · Scoped overview across all accessible workspace calendars.'}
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
      <button class="vp-primary" type="button" onclick={() => openBooking()}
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

<CalendarAttentionPanel
  workspaceMode={Boolean(workspace)}
  {unresolvedRequests}
  proposedWindows={proposedDistributionWindows}
  conflicts={scopeConflicts}
  {issueEvents}
  awareness={operationalAwareness}
  formatTimeLabel={timeLabel}
  onproposerequest={openProposalDialog}
  onconfirmproposal={requestWindowConfirm}
  oninspectevent={(ev) => openInspector(ev)}
  onapplyalternative={requestConflictAlternative}
/>

{#if showIntelligence}
  <CalendarIntelligencePanel
    report={intelligenceReport}
    workspaceMode={Boolean(workspace)}
    onpreviewsuggestion={requestLearningSuggestion}
  />
{/if}

{#if notice}<p class="calendar-notice" role="status">{notice}</p>{/if}
{#if actionError}<p class="calendar-error" role="alert">{actionError}</p>{/if}

<div bind:this={workbenchEl} class="calendar-layout" class:has-inspector={Boolean(selectedEvent)}>
  <div class="calendar-primary">
    <section
      class="vp-panel calendar-panel"
      aria-label={workspace ? 'Workspace calendar' : 'Global calendar'}
    >
      <div class="calendar-toolbar">
        <div class="vp-actions">
          <h2 class="tabular">{rangeHeading}</h2>
          <button
            class="vp-secondary calendar-arrow"
            type="button"
            aria-label={viewMode === 'month' ? 'Previous month' : `Previous ${viewMode}`}
            onclick={() => navigateRange(-1)}><ChevronLeft size={17} /></button
          >
          <button
            class="vp-secondary calendar-arrow"
            type="button"
            aria-label={viewMode === 'month' ? 'Next month' : `Next ${viewMode}`}
            onclick={() => navigateRange(1)}><ChevronRight size={17} /></button
          >
          <button class="vp-secondary" type="button" onclick={goToday}>Today</button>
        </div>

        <div class="calendar-controls">
          <div class="view-switcher" role="group" aria-label="Calendar view mode">
            {#each [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['agenda', 'Agenda'], ['timeline', 'Timeline']] as [id, label] (id)}
              <button
                type="button"
                class:active={viewMode === id}
                aria-pressed={viewMode === id}
                onclick={() => switchView(id as CalendarViewMode)}
              >
                {label}
              </button>
            {/each}
          </div>

          <div class="tz-switcher" role="group" aria-label="Display timezone mode">
            <button
              type="button"
              class:active={zoneMode === 'local'}
              aria-pressed={zoneMode === 'local'}
              onclick={() => (zoneMode = 'local')}
            >
              Local
            </button>
            <button
              type="button"
              class:active={zoneMode === 'utc'}
              aria-pressed={zoneMode === 'utc'}
              onclick={() => (zoneMode = 'utc')}
            >
              UTC
            </button>
            <button
              type="button"
              class:active={zoneMode === 'channel'}
              aria-pressed={zoneMode === 'channel'}
              onclick={() => (zoneMode = 'channel')}
            >
              Channel TZ
            </button>
            {#if zoneMode === 'channel' && scopeChannels.length > 0}
              <select
                class="tz-channel-select"
                aria-label="Channel timezone source"
                bind:value={selectedChannelZoneId}
              >
                {#each scopeChannels as ch (ch.channelId)}
                  <option value={ch.channelId}>
                    {ch.displayName} ({ch.configuredTimezone ?? 'Unknown'})
                  </option>
                {/each}
              </select>
            {/if}
          </div>

          <button
            type="button"
            class="vp-secondary compact-btn"
            class:active={showIntelligence}
            aria-expanded={showIntelligence}
            onclick={() => (showIntelligence = !showIntelligence)}
          >
            <Sparkles size={14} /> Intelligence
          </button>
          <button
            type="button"
            class="vp-secondary compact-btn"
            aria-expanded={showFilters}
            onclick={() => (showFilters = !showFilters)}
          >
            <SlidersHorizontal size={14} /> Filters{activeFilterCount
              ? ` (${activeFilterCount})`
              : ''}
          </button>
          <button
            type="button"
            class="vp-secondary compact-btn"
            aria-expanded={showShortcuts}
            aria-label="Keyboard shortcuts help"
            onclick={() => (showShortcuts = !showShortcuts)}
          >
            <Keyboard size={14} />
          </button>
        </div>
      </div>

      <div class="calendar-subbar">
        <label class="cal-search">
          <Search size={13} aria-hidden="true" />
          <input
            aria-label="Search calendar events"
            placeholder="Search events, projects, channels…"
            bind:value={searchQuery}
          />
        </label>
        <div class="calendar-key">
          <span><i class="booking-dot"></i><b class="tabular">{bookingCount}</b> bookings</span>
          <span><i class="milestone-dot"></i>Project dates</span>
          <span><i class="runway-dot"></i>Runway</span>
          <span class="calendar-zone tabular" data-display-zone={displayZone}>
            <Clock3 size={13} />{resolvedDisplayZone.label}
          </span>
        </div>
      </div>

      {#if resolvedDisplayZone.channelZoneUnknown}
        <p class="tz-unknown-note" role="status">
          <AlertTriangle size={13} /> Channel timezone is unconfigured (Unknown). Displaying in {displayZone}
          without altering scheduled instants.
        </p>
      {/if}

      {#if showFilters}
        <div class="cal-filters" aria-label="Calendar filters">
          <label>
            <Filter size={12} /> Project
            <select aria-label="Filter by project" bind:value={filterProjectId}>
              <option value="">All projects</option>
              {#each scopeProjects as proj (proj.projectId)}
                <option value={proj.projectId}>{proj.title}</option>
              {/each}
            </select>
          </label>
          <label>
            Channel
            <select aria-label="Filter by channel" bind:value={filterChannelRef}>
              <option value="">All channels</option>
              {#each scopeChannels as ch (ch.channelId)}
                <option value={ch.channelId}>{ch.displayName}</option>
              {/each}
            </select>
          </label>
          <label>
            Event type
            <select aria-label="Filter by event type" bind:value={filterEventType}>
              <option value="all">All types</option>
              <option value="bookings">Bookings</option>
              <option value="windows">Publication windows</option>
              <option value="milestones">Project milestones</option>
              <option value="runway">Runway projections</option>
              <option value="distribution">Distribution requests</option>
              <option value="publishing">Publishing releases</option>
            </select>
          </label>
          <label>
            Lifecycle / status
            <select aria-label="Filter by lifecycle status" bind:value={filterLifecycle}>
              <option value="all">All statuses</option>
              <option value="confirmed">Confirmed / verified</option>
              <option value="proposed">Proposed / unresolved</option>
              <option value="active">Active project</option>
              <option value="paused">Paused project</option>
              <option value="draft">Draft project</option>
              <option value="attention">Needs attention</option>
              <option value="read-only">Read-only</option>
            </select>
          </label>
          {#if activeFilterCount > 0}
            <button type="button" class="vp-secondary compact-btn" onclick={resetFilters}>
              Clear filters
            </button>
          {/if}
        </div>
      {/if}

      {#if showShortcuts}
        <div class="shortcuts-strip" role="note" aria-label="Calendar keyboard shortcuts">
          <span><kbd>M</kbd> Month</span>
          <span><kbd>W</kbd> Week</span>
          <span><kbd>D</kbd> Day</span>
          <span><kbd>A</kbd> Agenda</span>
          <span><kbd>L</kbd> Timeline</span>
          <span><kbd>T</kbd> Today</span>
          <span><kbd>[</kbd> / <kbd>]</kbd> Prev / Next</span>
          <span><kbd>Arrows</kbd> Navigate grid</span>
          <span><kbd>Enter</kbd> Select / Inspect</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      {/if}

      {#if draggingEvent && dropHoverState}
        <p class="drag-feedback" class:blocked={!dropHoverState.eligible} role="status">
          Moving "{draggingEvent.title}": {dropHoverState.reason}
        </p>
      {/if}

      {#key `${viewMode}:${rangeTransitionSeq}`}
        <div
          class="calendar-view-stage"
          data-view-mode={viewMode}
          data-step-dir={rangeStepDirection}
        >
          {#if viewMode === 'month'}
            <div bind:this={monthGridEl} class="calendar-grid" role="grid" aria-label="Month view">
              <div class="calendar-row-header" role="row">
                {#each weekdays as label (label)}
                  <div class="calendar-weekday" role="columnheader">{label}</div>
                {/each}
              </div>
              {#each monthWeeks as week, wIdx (week[0]?.day ?? wIdx)}
                <div class="calendar-week-row" role="row">
                  {#each week as cell (cell.day)}
                    {@const dropKey = `month:${cell.day}`}
                    {@const isDropHover = dropHoverKey === dropKey}
                    {@const isExpanded = expandedOverflowDay === cell.day}
                    <div
                      role="gridcell"
                      data-day={cell.day}
                      tabindex={cell.day === focusedDay ? 0 : -1}
                      class="calendar-day"
                      class:outside={!cell.inMonth}
                      class:today={cell.day === today}
                      class:selected={cell.day === selectedDay}
                      class:drop-eligible={isDropHover && dropHoverState?.eligible}
                      class:drop-blocked={isDropHover && dropHoverState && !dropHoverState.eligible}
                      aria-selected={cell.day === selectedDay}
                      aria-label={`Select ${cell.day}, ${cell.events.length} scheduled ${cell.events.length === 1 ? 'item' : 'items'}`}
                      onclick={() => selectDay(cell.day)}
                      onkeydown={(e) => onGridKeydown(e, cell.day)}
                      ondragover={(e) => handleDragOver(dropKey, cell.day, e)}
                      ondrop={(e) => handleDrop(cell.day, e)}
                    >
                      <span class="calendar-day-number">
                        {Number(cell.day.slice(8))}
                        {#if cell.events.length}<small class="tabular">{cell.events.length}</small
                          >{/if}
                      </span>
                      {#each isExpanded ? cell.events : cell.events.slice(0, 2) as event (event.id)}
                        {@const draggable = canDragCalendarEvent(
                          event,
                          workspace?.workspaceId ?? null,
                        )}
                        <button
                          type="button"
                          class="calendar-pill"
                          class:booking={event.kind === 'calendar-window' &&
                            Boolean(event.bookingKind)}
                          class:pub-window={event.kind === 'calendar-window' && !event.bookingKind}
                          class:runway={isRunwayEvent(event)}
                          class:selected-ev={selectedEventId === event.id}
                          {draggable}
                          title={rowTitle(event)}
                          ondragstart={(e) => startDrag(event, e)}
                          ondragend={endDrag}
                          onclick={(e) => {
                            e.stopPropagation();
                            selectDay(cell.day);
                            void openInspector(event, e.currentTarget);
                          }}
                        >
                          {event.kind === 'calendar-window' && event.bookingKind
                            ? event.title
                            : eventKind(event) + ' · ' + rowTitle(event)}
                        </button>
                      {/each}
                      {#if cell.events.length > 2}
                        <button
                          type="button"
                          class="calendar-more-btn"
                          aria-expanded={isExpanded}
                          onclick={(e) => {
                            e.stopPropagation();
                            expandedOverflowDay = isExpanded ? null : cell.day;
                          }}
                        >
                          {isExpanded ? 'Show fewer' : `+${cell.events.length - 2} more`}
                        </button>
                      {/if}
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
          {:else if viewMode === 'week'}
            <div class="week-scroll" aria-label="Week view">
              <div class="week-grid" role="grid" aria-label="Week schedule">
                <div class="week-corner" role="columnheader">Time</div>
                {#each weekSchedules as sched (sched.day)}
                  {@const d = formatCalendarDay(sched.day)}
                  <button
                    type="button"
                    class="week-day-head"
                    class:today={sched.day === today}
                    class:selected={sched.day === selectedDay}
                    onclick={() => selectDay(sched.day)}
                  >
                    <span class="tabular">{d.month} {d.day}</span>
                    {#if sched.isDstDay}
                      <small class="dst-tag tabular">{sched.totalHours}h DST</small>
                    {/if}
                  </button>
                {/each}

                <div class="week-time-cell all-day-label">All day</div>
                {#each weekSchedules as sched, idx (sched.day + ':allday')}
                  {@const dropKey = `week-allday:${sched.day}`}
                  <div
                    class="week-slot all-day-slot"
                    class:drop-eligible={dropHoverKey === dropKey && dropHoverState?.eligible}
                    class:drop-blocked={dropHoverKey === dropKey &&
                      dropHoverState &&
                      !dropHoverState.eligible}
                    ondragover={(e) => handleDragOver(dropKey, sched.day, e)}
                    ondrop={(e) => handleDrop(sched.day, e)}
                    role="gridcell"
                    tabindex="-1"
                  >
                    {#each weekPartitions[idx].allDay as ev (ev.id)}
                      <button
                        type="button"
                        class="calendar-pill"
                        class:booking={ev.kind === 'calendar-window' && Boolean(ev.bookingKind)}
                        class:runway={isRunwayEvent(ev)}
                        class:selected-ev={selectedEventId === ev.id}
                        onclick={(e) => openInspector(ev, e.currentTarget)}
                      >
                        {rowTitle(ev)}
                      </button>
                    {/each}
                  </div>
                {/each}

                {#each Array.from({ length: weekRowCount }, (_, r) => r) as rowIdx (rowIdx)}
                  {@const refSlot = weekSchedules.find((s) => s.slots[rowIdx])?.slots[rowIdx]}
                  <div class="week-time-cell tabular">
                    {refSlot ? refSlot.timeLabel : ''}
                  </div>
                  {#each weekSchedules as sched, dayIdx (sched.day + ':' + rowIdx)}
                    {@const slot = sched.slots[rowIdx]}
                    {#if slot}
                      {@const slotEvents = weekPartitions[dayIdx].bySlotKey.get(slot.key) ?? []}
                      {@const dropKey = `week:${slot.key}`}
                      <div
                        class="week-slot"
                        class:dst-fold={slot.disambiguation !== 'unique'}
                        class:dst-gap-after={slot.skippedBeforeHour !== null}
                        class:drop-eligible={dropHoverKey === dropKey && dropHoverState?.eligible}
                        class:drop-blocked={dropHoverKey === dropKey &&
                          dropHoverState &&
                          !dropHoverState.eligible}
                        role="gridcell"
                        tabindex="-1"
                        ondragover={(e) => handleDragOver(dropKey, sched.day, e, slot)}
                        ondrop={(e) => handleDrop(sched.day, e, slot)}
                      >
                        {#if slot.disambiguation !== 'unique'}
                          <small class="slot-dst-meta tabular"
                            >{slot.timeLabel} ({slot.disambiguation} · UTC{slot.offsetLabel})</small
                          >
                        {/if}
                        {#each slotEvents as ev (ev.id)}
                          {@const draggable = canDragCalendarEvent(
                            ev,
                            workspace?.workspaceId ?? null,
                          )}
                          <button
                            type="button"
                            class="calendar-pill"
                            class:booking={ev.kind === 'calendar-window' && Boolean(ev.bookingKind)}
                            class:pub-window={ev.kind === 'calendar-window' && !ev.bookingKind}
                            class:runway={isRunwayEvent(ev)}
                            class:selected-ev={selectedEventId === ev.id}
                            {draggable}
                            ondragstart={(e) => startDrag(ev, e)}
                            ondragend={endDrag}
                            onclick={(e) => openInspector(ev, e.currentTarget)}
                          >
                            {ev.title}
                          </button>
                        {/each}
                      </div>
                    {:else}
                      <div class="week-slot empty-23h" aria-label="Hour skipped by DST"></div>
                    {/if}
                  {/each}
                {/each}
              </div>
            </div>
          {:else if viewMode === 'day'}
            <div class="day-view" aria-label="Day view">
              {#if daySchedule.isDstDay && daySchedule.transitionNote}
                <p class="dst-day-banner" role="status">
                  <AlertTriangle size={14} />
                  {daySchedule.transitionNote}
                </p>
              {/if}

              <div class="day-allday-row">
                <span class="day-slot-label">All day / Date-only</span>
                <div class="day-slot-content">
                  {#if dayPartition.allDay.length}
                    {#each dayPartition.allDay as ev (ev.id)}
                      <button
                        type="button"
                        class="day-event-card"
                        class:runway={isRunwayEvent(ev)}
                        class:selected-ev={selectedEventId === ev.id}
                        onclick={(e) => openInspector(ev, e.currentTarget)}
                      >
                        <strong dir="auto">{rowTitle(ev)}</strong>
                        <small>{rowMeta(ev)}</small>
                      </button>
                    {/each}
                  {:else}
                    <span class="day-empty-slot">No date-only milestones on this day</span>
                  {/if}
                </div>
              </div>

              <div class="day-slots" role="list" aria-label="Hourly schedule">
                {#each daySchedule.slots as slot (slot.key)}
                  {@const slotEvents = dayPartition.bySlotKey.get(slot.key) ?? []}
                  {@const dropKey = `day:${slot.key}`}
                  {#if slot.skippedBeforeHour !== null}
                    <div class="day-gap-marker" role="note">
                      <AlertTriangle size={13} />
                      {String(slot.skippedBeforeHour).padStart(2, '0')}:00 skipped (DST
                      spring-forward gap in {daySchedule.zone})
                    </div>
                  {/if}
                  <div
                    role="listitem"
                    class="day-slot-row"
                    data-hour-slot={slot.key}
                    class:dst-fold={slot.disambiguation !== 'unique'}
                    class:drop-eligible={dropHoverKey === dropKey && dropHoverState?.eligible}
                    class:drop-blocked={dropHoverKey === dropKey &&
                      dropHoverState &&
                      !dropHoverState.eligible}
                    ondragover={(e) => handleDragOver(dropKey, daySchedule.day, e, slot)}
                    ondrop={(e) => handleDrop(daySchedule.day, e, slot)}
                  >
                    <div class="day-slot-label tabular">
                      <span>{slot.timeLabel}</span>
                      {#if slot.disambiguation !== 'unique'}
                        <small>{slot.disambiguation} · UTC{slot.offsetLabel}</small>
                      {/if}
                    </div>
                    <div class="day-slot-content">
                      {#each slotEvents as ev (ev.id)}
                        {@const draggable = canDragCalendarEvent(
                          ev,
                          workspace?.workspaceId ?? null,
                        )}
                        <button
                          type="button"
                          class="day-event-card"
                          class:booking={ev.kind === 'calendar-window' && Boolean(ev.bookingKind)}
                          class:pub-window={ev.kind === 'calendar-window' && !ev.bookingKind}
                          class:runway={isRunwayEvent(ev)}
                          class:selected-ev={selectedEventId === ev.id}
                          {draggable}
                          ondragstart={(e) => startDrag(ev, e)}
                          ondragend={endDrag}
                          onclick={(e) => openInspector(ev, e.currentTarget)}
                        >
                          <strong dir="auto">{ev.title}</strong>
                          <small class="tabular">{timeLabel(ev)} · {eventKind(ev)}</small>
                        </button>
                      {/each}
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {:else if viewMode === 'timeline'}
            <CalendarDeliveryTimeline
              bind:this={timelineRef}
              model={timelineModel}
              groupBy={timelineGroupBy}
              rangeDays={timelineRangeDays}
              layers={timelineLayers}
              {selectedEventId}
              ongroupchange={(next) => (timelineGroupBy = next)}
              onrangechange={(next) => (timelineRangeDays = next)}
              onlayerchange={(key) => {
                timelineLayers = { ...timelineLayers, [key]: !timelineLayers[key] };
              }}
              onselectevent={(ev, trigger) => openInspector(ev, trigger)}
            />
          {:else}
            <div class="agenda-view-note" aria-label="Agenda view summary">
              Showing all {filteredEvents.length} matching scheduled item{filteredEvents.length ===
              1
                ? ''
                : 's'} in chronological order below.
            </div>
          {/if}
        </div>
      {/key}
    </section>

    <section
      class="vp-panel calendar-agenda"
      aria-label={workspace ? 'Workspace calendar agenda' : 'Global calendar agenda'}
    >
      <div class="vp-head">
        <h2>
          {selectedDay && viewMode !== 'agenda'
            ? formatCalendarDay(selectedDay).full
            : workspace
              ? 'Scheduled dates'
              : 'Upcoming dates'} ({agenda.length})
        </h2>
        <div class="vp-actions">
          {#if selectedDay && viewMode !== 'agenda'}<button
              class="vp-secondary"
              type="button"
              onclick={() => (selectedDay = null)}>All dates</button
            >{/if}
          <button
            type="button"
            class="vp-filter-pill"
            class:active={showRunway}
            aria-pressed={showRunway}
            onclick={() => (showRunway = !showRunway)}>Runway overlay ({runwayCount})</button
          >
          {#if workspace && selectedDay}<button
              type="button"
              class="vp-primary"
              onclick={() => openBooking(selectedDay!)}><Plus size={14} />Book this day</button
            >{/if}
        </div>
      </div>

      {#if agenda.length}
        <div
          bind:this={agendaListEl}
          class="vp-agenda-list"
          role="list"
          aria-label="Scheduled calendar items"
          tabindex="-1"
          style={useAgendaVirtual
            ? `max-height: ${agendaViewportPx}px; overflow-y: auto;`
            : undefined}
          onscroll={handleAgendaScroll}
        >
          {#if agendaTopSpacerPx > 0}
            <div style={`height: ${agendaTopSpacerPx}px;`} aria-hidden="true"></div>
          {/if}
          {#each visibleAgenda as event, agendaOffset (event.id)}
            {@const agendaPos = agendaStartIdx + agendaOffset + 1}
            {@const editable =
              !!workspace &&
              event.kind === 'calendar-window' &&
              !!event.bookingKind &&
              event.editability.editable}
            {@const day = formatCalendarDay(
              selectedDay && viewMode !== 'agenda' ? selectedDay : event.displayDay!,
            )}
            {#snippet rowContent()}
              <time
                class="vp-date-tile tabular"
                datetime={selectedDay && viewMode !== 'agenda' ? selectedDay : event.displayDay!}
                title={day.full}
              >
                <span>{day.month}</span><b>{day.day}</b>
              </time>
              <span class="vp-grow">
                <strong dir="auto">{rowTitle(event)}</strong>
                <small dir="auto">{rowMeta(event)}</small>
              </span>
              {#if event.scope.projectStatus === 'Paused'}<span class="vp-badge paused">Paused</span
                >
              {:else if event.scope.projectStatus === 'Draft' && event.kind === 'project-milestone'}<span
                  class="vp-badge">Draft</span
                >{/if}
              {#if isRunwayEvent(event)}<span class="vp-chip runway">Runway</span><span
                  class="vp-chip">Read-only</span
                >
              {:else if event.kind === 'calendar-window' && event.bookingKind}<span
                  class="vp-chip booked">Booked</span
                >
              {:else if event.kind === 'publishing-release' || event.kind === 'distribution-request' || event.kind === 'calendar-window'}<span
                  class="vp-chip">{eventKind(event)}</span
                >{/if}
              <ChevronRight size={15} />
            {/snippet}

            {#if isRunwayEvent(event)}
              <div
                role="listitem"
                aria-setsize={agenda.length}
                aria-posinset={agendaPos}
                data-agenda-pos={agendaPos}
              >
                <a
                  class="vp-agenda-row"
                  data-agenda-source="runway"
                  data-readonly="true"
                  href={rowHref(event)}>{@render rowContent()}</a
                >
              </div>
            {:else if editable}
              <div
                class="agenda-row-wrap"
                role="listitem"
                aria-setsize={agenda.length}
                aria-posinset={agendaPos}
                data-agenda-pos={agendaPos}
              >
                <button
                  class="vp-agenda-row"
                  data-agenda-source="booking"
                  data-booking-id={event.source.entityId}
                  type="button"
                  onclick={() => editBooking(event)}>{@render rowContent()}</button
                >
                <button
                  type="button"
                  class="vp-secondary agenda-inspect-btn"
                  aria-label={`Inspect ${event.title}`}
                  onclick={(e) => openInspector(event, e.currentTarget)}
                >
                  Inspect
                </button>
              </div>
            {:else}
              <div
                class="agenda-row-wrap"
                role="listitem"
                aria-setsize={agenda.length}
                aria-posinset={agendaPos}
                data-agenda-pos={agendaPos}
              >
                <a
                  class="vp-agenda-row"
                  data-agenda-source={event.kind === 'project-milestone'
                    ? 'portal'
                    : event.kind === 'calendar-window' && event.bookingKind
                      ? 'booking'
                      : event.kind === 'calendar-window'
                        ? 'calendar-window'
                        : event.source.module}
                  data-booking-id={event.kind === 'calendar-window' && event.bookingKind
                    ? event.windowId
                    : undefined}
                  href={rowHref(event)}>{@render rowContent()}</a
                >
                <button
                  type="button"
                  class="vp-secondary agenda-inspect-btn"
                  aria-label={`Inspect ${rowTitle(event)}`}
                  onclick={(e) => openInspector(event, e.currentTarget)}
                >
                  Inspect
                </button>
              </div>
            {/if}
          {/each}
          {#if agendaBottomSpacerPx > 0}
            <div style={`height: ${agendaBottomSpacerPx}px;`} aria-hidden="true"></div>
          {/if}
        </div>
      {:else}
        <p class="vp-empty">
          {activeFilterCount > 0
            ? 'No events match your current search or filters.'
            : selectedDay && viewMode !== 'agenda'
              ? 'Nothing scheduled for this day.'
              : 'No active dates or bookings.'}
          {workspace
            ? ' Use Book time to schedule a video or activity.'
            : ' Open a workspace calendar to add a booking.'}
        </p>
      {/if}
    </section>
  </div>

  {#if selectedEvent}
    <CalendarEventInspector
      bind:this={inspectorRef}
      event={selectedEvent}
      workspaceMode={Boolean(workspace)}
      {displayZone}
      {localZone}
      conflicts={scopeConflicts}
      auditLog={repository.auditLog}
      onclose={closeInspector}
      oneditbooking={editBooking}
      oncancelbooking={(ev) => {
        if (!workspace) return;
        const win = repository.findWindow(workspace.workspaceId, ev.windowId);
        if (!win) return;
        cancelBooking({
          workspaceId: win.workspaceId,
          projectId: win.projectId,
          windowId: win.id,
          expectedRevision: win.revision,
        });
      }}
      onproposerequest={openProposalDialog}
      onconfirmproposal={requestWindowConfirm}
      onquickreschedule={requestQuickReschedule}
      onapplysimulatedtime={requestSimulatedReschedule}
    />
  {/if}
</div>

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

{#if pendingImpact}
  <CalendarImpactConfirmDialog
    title={pendingImpact.title}
    subtitle={pendingImpact.subtitle}
    confirmLabel={pendingImpact.kind === 'confirm-window'
      ? 'Confirm publication window'
      : 'Confirm reschedule'}
    preview={pendingImpact.preview}
    {displayZone}
    error={impactError}
    onclose={() => {
      pendingImpact = null;
      impactError = '';
    }}
    onconfirm={commitPendingImpact}
    onselectalternative={pendingImpact.kind === 'confirm-window'
      ? undefined
      : switchPendingAlternative}
  />
{/if}

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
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
    margin-bottom: 14px;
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
  .calendar-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .calendar-layout.has-inspector {
    grid-template-columns: minmax(0, 1fr) 360px;
  }
  .calendar-primary {
    min-width: 0;
    display: grid;
    gap: 16px;
  }
  .calendar-panel {
    padding: 14px;
    min-width: 0;
  }
  .calendar-toolbar {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 10px;
  }
  .calendar-toolbar h2 {
    min-width: 132px;
  }
  .calendar-arrow {
    padding: 6px;
  }
  .calendar-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .view-switcher,
  .tz-switcher {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px;
    padding: 2px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #2a4350);
    background: light-dark(var(--bg-overlay), #0c1b24);
  }
  .view-switcher button,
  .tz-switcher button {
    padding: 5px 9px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 560;
  }
  .view-switcher button.active,
  .tz-switcher button.active {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #163440);
    border-color: light-dark(oklch(0.66 0.07 182), #34686d);
  }
  .tz-channel-select {
    max-width: 190px;
    padding: 4px 7px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #2c4654);
    background: light-dark(var(--bg-elevated), #10242e);
    color: var(--text-primary);
    font-size: 11.5px;
  }
  .compact-btn {
    padding: 6px 10px;
    font-size: 12px;
  }
  .calendar-subbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .cal-search {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #29424f);
    background: light-dark(var(--bg-elevated), #0b1b24);
    color: var(--text-muted);
    min-width: 210px;
    flex: 1 1 220px;
    max-width: 340px;
  }
  .cal-search input {
    border: 0;
    background: transparent;
    color: var(--text-primary);
    width: 100%;
    min-width: 0;
    font-size: 12.5px;
    outline: none;
  }
  .calendar-key {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 11px;
    font-size: 11.5px;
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
  .tz-unknown-note,
  .dst-day-banner,
  .drag-feedback {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0 0 10px;
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 12px;
    border: 1px solid light-dark(oklch(0.72 0.08 82), #6e5932);
    background: light-dark(oklch(0.96 0.02 82), #2a2214);
    color: light-dark(oklch(0.42 0.09 82), #f2d29b);
  }
  .drag-feedback.blocked {
    border-color: light-dark(oklch(0.7 0.11 22), #7a3c48);
    background: light-dark(oklch(0.96 0.02 22), #30181f);
    color: light-dark(oklch(0.44 0.14 22), #ffb4bc);
  }
  .cal-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 10px;
    padding: 10px 12px;
    margin-bottom: 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #263e4b);
    background: light-dark(var(--bg-overlay), #0c1b24);
  }
  .cal-filters label {
    display: grid;
    gap: 4px;
    font-size: 11px;
    color: var(--text-muted);
    min-width: 135px;
    flex: 1 1 140px;
  }
  .cal-filters select {
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #304b59);
    background: light-dark(var(--bg-elevated), #10242e);
    color: var(--text-primary);
    font-size: 12px;
  }
  .shortcuts-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    padding: 8px 10px;
    margin-bottom: 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #263e4b);
    background: light-dark(var(--bg-overlay), #0c1b24);
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .shortcuts-strip kbd {
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid light-dark(var(--border), #385463);
    background: light-dark(var(--bg-elevated), #132833);
    color: var(--text-primary);
    font-size: 10.5px;
    font-family: var(--font-mono, ui-monospace, monospace);
  }
  .calendar-view-stage {
    overflow: hidden;
    animation: cal-view-fade 160ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .calendar-view-stage[data-step-dir='forward'] {
    animation-name: cal-step-forward;
  }
  .calendar-view-stage[data-step-dir='backward'] {
    animation-name: cal-step-backward;
  }
  @keyframes cal-view-fade {
    from {
      opacity: 0.88;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes cal-step-forward {
    from {
      opacity: 0.86;
      transform: translateX(8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes cal-step-backward {
    from {
      opacity: 0.86;
      transform: translateX(-8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .calendar-view-stage,
    .calendar-view-stage[data-step-dir='forward'],
    .calendar-view-stage[data-step-dir='backward'] {
      animation: none;
    }
  }
  .calendar-grid {
    display: grid;
    border: 1px solid light-dark(var(--border), #2a414c);
    border-radius: 8px;
    overflow: hidden;
  }
  .calendar-row-header,
  .calendar-week-row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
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
    min-height: clamp(74px, 7.5vw, 108px);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 7px 6px;
    border-top: 1px solid light-dark(var(--border), #2a414c);
    border-right: 1px solid light-dark(var(--border), #2a414c);
    background: light-dark(var(--bg-elevated), #0e2029);
    text-align: left;
    cursor: pointer;
  }
  .calendar-day:nth-child(7n) {
    border-right: 0;
  }
  .calendar-day:hover {
    background: light-dark(var(--bg-overlay), #16303b);
  }
  .calendar-day:focus-visible {
    outline: 2px solid var(--accent, #6ad9c4);
    outline-offset: -2px;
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
  .drop-eligible {
    box-shadow: inset 0 0 0 2px #63d6bc !important;
    background: light-dark(oklch(0.95 0.03 176), #143f3c) !important;
  }
  .drop-blocked {
    box-shadow: inset 0 0 0 2px #e06d7d !important;
    background: light-dark(oklch(0.96 0.03 20), #3b1b22) !important;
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
    display: block;
    width: 100%;
    text-align: left;
    border: 0;
    color: var(--text-primary);
    background: light-dark(oklch(0.94 0.027 278.2), #292c47);
    border-left: 2px solid light-dark(oklch(0.62 0.087 279.6), #9fa5e1);
    border-radius: 3px;
    padding: 3px 5px;
    font-size: 10.5px;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .calendar-pill.booking {
    color: light-dark(oklch(0.42 0.08 179.5), #a5eadb);
    background: light-dark(oklch(0.94 0.028 181.5), #16443d);
    border-color: light-dark(oklch(0.62 0.112 176.3), #63d6bc);
  }
  .calendar-pill.pub-window {
    color: light-dark(oklch(0.42 0.08 212), #9ce5f5);
    background: light-dark(oklch(0.94 0.028 212), #143642);
    border-color: light-dark(oklch(0.62 0.09 212), #5cc3dc);
  }
  .calendar-pill.runway {
    color: light-dark(oklch(0.44 0.06 244.2), #bddffc);
    background: light-dark(oklch(0.94 0.028 245.8), #1c364c);
    border-color: light-dark(oklch(0.62 0.089 241.8), #70abd7);
  }
  .calendar-pill.selected-ev,
  .day-event-card.selected-ev {
    outline: 1.5px solid var(--accent, #6ad9c4);
  }
  .calendar-more-btn {
    align-self: flex-start;
    padding: 1px 4px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    font-size: 10px;
    font-weight: 600;
    color: light-dark(oklch(0.42 0.09 182), #8ee4d4);
  }
  .week-scroll {
    max-width: 100%;
    overflow-x: auto;
    border: 1px solid light-dark(var(--border), #2a414c);
    border-radius: 8px;
  }
  .week-grid {
    display: grid;
    grid-template-columns: 64px repeat(7, minmax(110px, 1fr));
    min-width: 780px;
  }
  .week-corner,
  .week-day-head {
    padding: 8px 6px;
    background: light-dark(var(--bg-overlay), #152933);
    border-bottom: 1px solid light-dark(var(--border), #2a414c);
    border-right: 1px solid light-dark(var(--border), #243b46);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-primary);
    text-align: center;
  }
  .week-day-head {
    border-top: 0;
    border-left: 0;
    display: grid;
    gap: 2px;
  }
  .week-day-head.today {
    color: light-dark(oklch(0.45 0.09 179), #9de9d8);
  }
  .week-day-head.selected {
    background: light-dark(oklch(0.93 0.03 180), #173c3f);
  }
  .dst-tag {
    font-size: 10px;
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .week-time-cell {
    padding: 6px;
    font-size: 11px;
    color: var(--text-muted);
    background: light-dark(var(--bg-elevated), #0d1d26);
    border-bottom: 1px solid light-dark(var(--border-soft), #1e333e);
    border-right: 1px solid light-dark(var(--border), #243b46);
  }
  .week-slot {
    min-height: 36px;
    padding: 3px 4px;
    display: grid;
    gap: 3px;
    align-content: start;
    border-bottom: 1px solid light-dark(var(--border-soft), #1e333e);
    border-right: 1px solid light-dark(var(--border-soft), #1e333e);
    background: light-dark(var(--bg-elevated), #0e2029);
  }
  .week-slot.all-day-slot {
    background: light-dark(var(--bg-overlay), #112631);
    min-height: 40px;
  }
  .week-slot.dst-fold,
  .day-slot-row.dst-fold {
    background: light-dark(oklch(0.96 0.02 82), #1f2219);
  }
  .week-slot.empty-23h {
    background: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 6px,
      rgb(120 150 165 / 12%) 6px,
      rgb(120 150 165 / 12%) 12px
    );
  }
  .slot-dst-meta {
    font-size: 9.5px;
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .day-view {
    display: grid;
    gap: 8px;
  }
  .day-allday-row,
  .day-slot-row {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr);
    gap: 10px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border-soft), #223844);
    background: light-dark(var(--bg-elevated), #0e2029);
  }
  .day-allday-row {
    background: light-dark(var(--bg-overlay), #122733);
  }
  .day-slot-label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-muted);
    display: grid;
    align-content: start;
    gap: 2px;
  }
  .day-slot-label small {
    font-size: 10px;
    font-weight: 500;
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .day-slot-content {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
  }
  .day-empty-slot {
    font-size: 12px;
    color: var(--text-muted);
  }
  .day-gap-marker {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px dashed light-dark(oklch(0.7 0.09 82), #8c703c);
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
    font-size: 11.5px;
  }
  .day-event-card {
    display: grid;
    gap: 2px;
    text-align: left;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #304b5a);
    background: light-dark(var(--bg-overlay), #142b37);
    color: var(--text-primary);
    min-width: 170px;
    flex: 1 1 200px;
  }
  .day-event-card.booking {
    border-left: 3px solid #63d6bc;
  }
  .day-event-card.pub-window {
    border-left: 3px solid #5cc3dc;
  }
  .day-event-card.runway {
    border-left: 3px solid #70abd7;
  }
  .day-event-card small {
    font-size: 11px;
    color: var(--text-muted);
  }
  .agenda-view-note {
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border-soft), #223844);
    background: light-dark(var(--bg-overlay), #0e2029);
    font-size: 12.5px;
    color: var(--text-muted);
  }
  .calendar-agenda {
    min-width: 0;
  }
  .agenda-row-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    border-top: 1px solid light-dark(var(--border-soft), #20343f);
  }
  .agenda-row-wrap .vp-agenda-row {
    border-top: 0;
    flex: 1 1 auto;
    min-width: 0;
  }
  .agenda-inspect-btn {
    padding: 5px 9px;
    font-size: 11.5px;
    flex-shrink: 0;
  }
  .vp-agenda-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 0;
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
    margin: 0 0 12px;
    padding: 9px 12px;
    color: light-dark(oklch(0.45 0.074 182), #9fe7da);
    background: light-dark(var(--bg-overlay), #17403b);
    border-radius: 6px;
    font-size: 12px;
  }
  .calendar-error {
    margin: 0 0 12px;
    padding: 9px 12px;
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
    background: light-dark(var(--bg-overlay), #362529);
    border-radius: 6px;
    font-size: 12px;
  }
  @media (max-width: 1120px) {
    .calendar-layout.has-inspector {
      grid-template-columns: minmax(0, 1fr);
    }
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
      font-size: 9.5px;
      padding: 2px 3px;
    }
    .calendar-key {
      gap: 9px;
    }
    .day-allday-row,
    .day-slot-row {
      grid-template-columns: 78px minmax(0, 1fr);
    }
  }
  @media (max-width: 480px) {
    .calendar-day {
      min-height: 52px;
    }
    .calendar-pill {
      font-size: 0;
      height: 5px;
      padding: 0;
    }
    .calendar-more-btn {
      font-size: 8.5px;
    }
    .vp-agenda-row {
      gap: 6px;
    }
    .vp-agenda-row .vp-chip {
      display: none;
    }
    .agenda-inspect-btn {
      padding: 4px 7px;
      font-size: 10.5px;
    }
  }
</style>
