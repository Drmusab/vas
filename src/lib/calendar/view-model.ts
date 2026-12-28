// Pure Calendar Workspace UI/UX View-Model & Temporal Presentation Helpers (CAL-01 Slice 3).
// Reuses the shared temporal kernel (time.ts) and canonical projections (model.ts) without
// duplicating validation, ownership, or persistence.

import type {
  CalendarChannelProjection,
  CalendarConflictFinding,
  CalendarEventProjection,
  CalendarWindowProjection,
  RunwayItemProjection,
} from './model.ts';
import {
  addCalendarDays,
  calendarDayInZone,
  convertInstantToZones,
  disambiguateWallDateTime,
  evaluateSchedulingWindow,
  formatCalendarDay,
  formatOffsetMinutes,
  isValidIanaTimezone,
  MS_PER_HOUR,
  offsetMinutesAt,
  parseCalendarDay,
  parseStrictUtcMs,
  resolveWallDateTime,
  utcToZonedParts,
  zonedDayBounds,
  type SchedulingWindowSpec,
  type WindowEvaluationResult,
  type ZonedDisplayConversion,
} from './time.ts';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda' | 'timeline';
export type CalendarDisplayZoneMode = 'local' | 'utc' | 'channel';
export type CalendarEventTypeFilter =
  'all' | 'bookings' | 'windows' | 'milestones' | 'runway' | 'distribution' | 'publishing';
export type CalendarLifecycleFilter =
  'all' | 'confirmed' | 'proposed' | 'active' | 'paused' | 'draft' | 'attention' | 'read-only';

export interface CalendarFilterState {
  readonly search: string;
  readonly projectId: string;
  readonly channelRef: string;
  readonly eventType: CalendarEventTypeFilter;
  readonly lifecycle: CalendarLifecycleFilter;
  readonly showRunway: boolean;
}

export const defaultCalendarFilters: CalendarFilterState = {
  search: '',
  projectId: '',
  channelRef: '',
  eventType: 'all',
  lifecycle: 'all',
  showRunway: true,
};

export interface ResolvedDisplayZoneState {
  readonly mode: CalendarDisplayZoneMode;
  readonly effectiveZone: string;
  readonly label: string;
  readonly channelZoneUnknown: boolean;
  readonly selectedChannelName: string | null;
}

export function resolveActiveDisplayZone(
  mode: CalendarDisplayZoneMode,
  localZone: string,
  channel: CalendarChannelProjection | null,
): ResolvedDisplayZoneState {
  const safeLocal = isValidIanaTimezone(localZone) ? localZone : 'UTC';
  if (mode === 'utc') {
    return {
      mode: 'utc',
      effectiveZone: 'UTC',
      label: 'UTC',
      channelZoneUnknown: false,
      selectedChannelName: null,
    };
  }
  if (mode === 'channel') {
    if (channel && channel.configuredTimezone && isValidIanaTimezone(channel.configuredTimezone)) {
      return {
        mode: 'channel',
        effectiveZone: channel.configuredTimezone,
        label: `${channel.displayName} (${channel.configuredTimezone})`,
        channelZoneUnknown: false,
        selectedChannelName: channel.displayName,
      };
    }
    return {
      mode: 'channel',
      effectiveZone: safeLocal,
      label: channel
        ? `${channel.displayName} (Unknown timezone · showing ${safeLocal})`
        : `Channel timezone unknown · showing ${safeLocal}`,
      channelZoneUnknown: true,
      selectedChannelName: channel?.displayName ?? null,
    };
  }
  return {
    mode: 'local',
    effectiveZone: safeLocal,
    label: `Local (${safeLocal})`,
    channelZoneUnknown: false,
    selectedChannelName: null,
  };
}

export interface ZonedHourSlot {
  readonly key: string;
  readonly day: string;
  readonly hour: number;
  readonly timeLabel: string; // HH:00
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly startUtcIso: string;
  readonly offsetMinutes: number;
  readonly offsetLabel: string;
  readonly disambiguation: 'unique' | 'earlier' | 'later';
  readonly skippedBeforeHour: number | null;
}

export interface ZonedDaySchedule {
  readonly day: string;
  readonly zone: string;
  readonly totalHours: number;
  readonly isDstDay: boolean;
  readonly dstKind: 'normal' | 'spring-forward-23h' | 'fall-back-25h' | 'non-hour-dst';
  readonly transitionNote: string | null;
  readonly slots: readonly ZonedHourSlot[];
}

/**
 * Builds the exact local hour slots for a calendar day in an IANA timezone.
 * Correctly yields 23 slots on spring-forward days, 25 slots (with earlier/later fold
 * disambiguation) on fall-back days, and handles non-hour transitions cleanly.
 */
export function buildZonedDaySlots(day: string, zone: string): ZonedDaySchedule {
  const safeZone = isValidIanaTimezone(zone) ? zone : 'UTC';
  const bounds = zonedDayBounds(day, safeZone);
  if (!bounds) {
    return {
      day,
      zone: safeZone,
      totalHours: 24,
      isDstDay: false,
      dstKind: 'normal',
      transitionNote: null,
      slots: [],
    };
  }

  const startMs = parseStrictUtcMs(bounds.startUtcIso);
  const endMs = parseStrictUtcMs(bounds.endUtcIso);
  const rawSlots: {
    startUtcMs: number;
    endUtcMs: number;
    hour: number;
    offsetMinutes: number;
    offsetLabel: string;
  }[] = [];

  for (let cursor = startMs; cursor < endMs; cursor += MS_PER_HOUR) {
    const parts = utcToZonedParts(cursor, safeZone);
    const off = offsetMinutesAt(cursor, safeZone);
    rawSlots.push({
      startUtcMs: cursor,
      endUtcMs: Math.min(cursor + MS_PER_HOUR, endMs),
      hour: parts.hour,
      offsetMinutes: off,
      offsetLabel: formatOffsetMinutes(off),
    });
  }

  const hourCounts = new Map<number, number>();
  for (const slot of rawSlots) {
    hourCounts.set(slot.hour, (hourCounts.get(slot.hour) ?? 0) + 1);
  }
  const seenHours = new Map<number, number>();
  const slots: ZonedHourSlot[] = [];
  let prevHour: number | null = null;
  let gapHour: number | null = null;
  let foldHour: number | null = null;

  for (const slot of rawSlots) {
    const count = hourCounts.get(slot.hour) ?? 1;
    const occ = (seenHours.get(slot.hour) ?? 0) + 1;
    seenHours.set(slot.hour, occ);
    const disambiguation: 'unique' | 'earlier' | 'later' =
      count > 1 ? (occ === 1 ? 'earlier' : 'later') : 'unique';
    if (disambiguation !== 'unique') foldHour = slot.hour;
    const skippedBeforeHour = prevHour !== null && slot.hour > prevHour + 1 ? prevHour + 1 : null;
    if (skippedBeforeHour !== null) gapHour = skippedBeforeHour;
    prevHour = slot.hour;
    const hh = String(slot.hour).padStart(2, '0');
    slots.push({
      key: `${day}T${hh}:${disambiguation}:${slot.offsetMinutes}`,
      day,
      hour: slot.hour,
      timeLabel: `${hh}:00`,
      startUtcMs: slot.startUtcMs,
      endUtcMs: slot.endUtcMs,
      startUtcIso: new Date(slot.startUtcMs).toISOString(),
      offsetMinutes: slot.offsetMinutes,
      offsetLabel: slot.offsetLabel,
      disambiguation,
      skippedBeforeHour,
    });
  }

  const totalHours = Math.round(((endMs - startMs) / MS_PER_HOUR) * 100) / 100;
  const isDstDay = totalHours !== 24 || gapHour !== null || foldHour !== null;
  let dstKind: ZonedDaySchedule['dstKind'] = 'normal';
  let transitionNote: string | null = null;
  if (totalHours === 23 || gapHour !== null) {
    dstKind = 'spring-forward-23h';
    transitionNote =
      gapHour !== null
        ? `23-hour DST spring-forward day in ${safeZone}: ${String(gapHour).padStart(2, '0')}:00 is skipped.`
        : `23-hour DST spring-forward day in ${safeZone}.`;
  } else if (totalHours === 25 || foldHour !== null) {
    dstKind = 'fall-back-25h';
    transitionNote =
      foldHour !== null
        ? `25-hour DST fall-back day in ${safeZone}: ${String(foldHour).padStart(2, '0')}:00 occurs twice (earlier & later offsets).`
        : `25-hour DST fall-back day in ${safeZone}.`;
  } else if (isDstDay) {
    dstKind = 'non-hour-dst';
    transitionNote = `${totalHours}-hour DST transition day in ${safeZone}.`;
  }

  return {
    day,
    zone: safeZone,
    totalHours,
    isDstDay,
    dstKind,
    transitionNote,
    slots,
  };
}

/** Returns Monday..Sunday (7 YYYY-MM-DD strings) containing anchorDay. */
export function buildWeekDays(anchorDay: string): readonly string[] {
  const parsed = parseCalendarDay(anchorDay);
  if (!parsed) return [];
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const mondayOffset = (d.getUTCDay() + 6) % 7;
  const monday = addCalendarDays(anchorDay, -mondayOffset)!;
  return Array.from({ length: 7 }, (_, i) => addCalendarDays(monday, i)!);
}

/** Shifts an anchor day according to the current view mode. */
export function stepAnchorDay(anchorDay: string, mode: CalendarViewMode, delta: number): string {
  if (mode === 'week') return addCalendarDays(anchorDay, delta * 7) ?? anchorDay;
  if (mode === 'day') return addCalendarDays(anchorDay, delta) ?? anchorDay;
  const parsed = parseCalendarDay(anchorDay);
  if (!parsed) return anchorDay;
  const target = new Date(Date.UTC(parsed.year, parsed.month - 1 + delta, 1));
  return target.toISOString().slice(0, 10);
}

const monthYearFormatters = new Map<string, Intl.DateTimeFormat>();

function getMonthYearFormatter(zone: string): Intl.DateTimeFormat {
  let fmt = monthYearFormatters.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: zone,
    });
    if (monthYearFormatters.size >= 32) {
      const oldest = monthYearFormatters.keys().next().value;
      if (oldest !== undefined) monthYearFormatters.delete(oldest);
    }
    monthYearFormatters.set(zone, fmt);
  }
  return fmt;
}

export function formatRangeHeading(
  anchorDay: string,
  mode: CalendarViewMode,
  displayZone: string,
): string {
  const parsed = parseCalendarDay(anchorDay);
  if (!parsed) return anchorDay;
  if (mode === 'month' || mode === 'agenda') {
    return getMonthYearFormatter('UTC').format(
      new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
    );
  }
  if (mode === 'week') {
    const days = buildWeekDays(anchorDay);
    if (days.length === 7) {
      const first = formatCalendarDay(days[0]);
      const last = formatCalendarDay(days[6]);
      return `${first.month} ${first.day} – ${last.month} ${last.day}, ${days[6].slice(0, 4)}`;
    }
  }
  const daySched = buildZonedDaySlots(anchorDay, displayZone);
  const full = formatCalendarDay(anchorDay).full;
  return daySched.isDstDay ? `${full} · ${daySched.totalHours}h DST` : full;
}

export function isRunwayEvent(event: CalendarEventProjection): event is RunwayItemProjection {
  return event.kind === 'runway-task' || event.kind === 'runway-milestone';
}

export function eventOccursOnDay(
  event: CalendarEventProjection,
  day: string,
  displayZone: string,
): boolean {
  if (event.schedule.kind === 'date-only') {
    return event.schedule.day === day;
  }
  if (
    event.kind === 'calendar-window' &&
    event.schedule.kind === 'fixed-instant' &&
    event.endUtcIso
  ) {
    const endMs = parseStrictUtcMs(event.endUtcIso);
    const last = Number.isFinite(endMs) ? calendarDayInZone(endMs - 1, displayZone) : null;
    return Boolean(event.displayDay && last && day >= event.displayDay && day <= last);
  }
  return event.displayDay === day;
}

export function eventStartUtcMs(event: CalendarEventProjection): number | null {
  if (event.schedule.kind === 'fixed-instant') {
    const ms = parseStrictUtcMs(event.schedule.utcIso);
    return Number.isFinite(ms) ? ms : null;
  }
  if (event.schedule.kind === 'wall-clock-intent' && event.schedule.selectedUtcIso) {
    const ms = parseStrictUtcMs(event.schedule.selectedUtcIso);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * Places timed events into the exact ZonedHourSlot matching their UTC instant.
 * Date-only milestones always stay in the all-day lane and never shift across timezones.
 */
export function partitionDayEvents(
  events: readonly CalendarEventProjection[],
  daySchedule: ZonedDaySchedule,
): {
  readonly allDay: readonly CalendarEventProjection[];
  readonly bySlotKey: ReadonlyMap<string, readonly CalendarEventProjection[]>;
} {
  const allDay: CalendarEventProjection[] = [];
  const buckets = new Map<string, CalendarEventProjection[]>();
  for (const slot of daySchedule.slots) buckets.set(slot.key, []);

  for (const event of events) {
    if (!eventOccursOnDay(event, daySchedule.day, daySchedule.zone)) continue;
    if (event.schedule.kind === 'date-only' || event.schedule.kind === 'unscheduled') {
      allDay.push(event);
      continue;
    }
    const startMs = eventStartUtcMs(event);
    if (startMs === null) {
      allDay.push(event);
      continue;
    }
    const match = daySchedule.slots.find(
      (slot) => startMs >= slot.startUtcMs && startMs < slot.endUtcMs,
    );
    if (match) {
      buckets.get(match.key)!.push(event);
    } else if (daySchedule.slots.length > 0 && startMs < daySchedule.slots[0].startUtcMs) {
      // Multi-day timed event continuing from previous day shows in the all-day continuation bar.
      allDay.push(event);
    } else {
      allDay.push(event);
    }
  }

  return { allDay, bySlotKey: buckets };
}

export function filterCalendarEvents(
  events: readonly CalendarEventProjection[],
  filters: CalendarFilterState,
): readonly CalendarEventProjection[] {
  const needle = filters.search.trim().toLowerCase();
  return events.filter((event) => {
    if (!filters.showRunway && isRunwayEvent(event)) return false;
    if (filters.projectId && event.scope.projectId !== filters.projectId) return false;
    if (filters.channelRef && event.channelRef !== filters.channelRef) return false;

    if (filters.eventType !== 'all') {
      if (
        filters.eventType === 'bookings' &&
        !(event.kind === 'calendar-window' && Boolean(event.bookingKind))
      )
        return false;
      if (
        filters.eventType === 'windows' &&
        !(event.kind === 'calendar-window' && !event.bookingKind)
      )
        return false;
      if (filters.eventType === 'milestones' && event.kind !== 'project-milestone') return false;
      if (filters.eventType === 'runway' && !isRunwayEvent(event)) return false;
      if (filters.eventType === 'distribution' && event.kind !== 'distribution-request')
        return false;
      if (filters.eventType === 'publishing' && event.kind !== 'publishing-release') return false;
    }

    if (filters.lifecycle !== 'all') {
      const statusLower = event.statusLabel.toLowerCase();
      if (filters.lifecycle === 'confirmed') {
        const ok =
          (event.kind === 'calendar-window' && event.windowStatus === 'confirmed') ||
          statusLower.includes('confirmed') ||
          statusLower.includes('verified');
        if (!ok) return false;
      } else if (filters.lifecycle === 'proposed') {
        const ok =
          (event.kind === 'calendar-window' && event.windowStatus === 'proposed') ||
          (event.kind === 'distribution-request' && event.proposalState === 'unresolved-request');
        if (!ok) return false;
      } else if (filters.lifecycle === 'active') {
        if (event.scope.projectStatus !== 'Active') return false;
      } else if (filters.lifecycle === 'paused') {
        if (event.scope.projectStatus !== 'Paused') return false;
      } else if (filters.lifecycle === 'draft') {
        if (event.scope.projectStatus !== 'Draft') return false;
      } else if (filters.lifecycle === 'attention') {
        const needsAttention =
          event.issues.length > 0 ||
          event.staleOrMissingSource ||
          (event.kind === 'distribution-request' && event.proposalState === 'unresolved-request') ||
          (event.kind === 'calendar-window' &&
            (event.windowStatus === 'proposed' || event.windowStatus === 'conflict-flagged'));
        if (!needsAttention) return false;
      } else if (filters.lifecycle === 'read-only') {
        if (event.editability.editable) return false;
      }
    }

    if (needle) {
      const hay = [
        event.title,
        event.subtitle,
        event.statusLabel,
        event.scope.workspaceName,
        event.scope.projectTitle ?? '',
        event.channelLabel ?? '',
        event.source.entityId,
        event.source.module,
        event.kind === 'project-milestone' ? event.note : '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }

    return true;
  });
}

export function canDragCalendarEvent(
  event: CalendarEventProjection,
  activeWorkspaceId: string | null,
): event is CalendarWindowProjection {
  if (!activeWorkspaceId) return false;
  if (event.kind !== 'calendar-window') return false;
  if (!event.editability.editable || event.editability.locked) return false;
  if (event.scope.workspaceId !== activeWorkspaceId) return false;
  if (event.windowStatus === 'cancelled') return false;
  return true;
}

export interface TimeInspectorCandidateAlternative {
  readonly label: string;
  readonly day: string;
  readonly time: string;
  readonly zone: string;
  readonly utcIso: string;
  readonly offsetLabel: string;
  readonly disambiguation: 'unique' | 'earlier' | 'later';
  readonly withinWindow: boolean | null;
  readonly windowSummary: string | null;
}

export interface TimeInspectorSimulation {
  readonly status:
    'valid' | 'ambiguous-fold' | 'nonexistent-gap' | 'invalid-zone' | 'invalid-input';
  readonly summary: string;
  readonly zone: string;
  readonly resolvedUtcIso: string | null;
  readonly offsetLabel: string | null;
  readonly conversions: readonly ZonedDisplayConversion[];
  readonly windowEvaluation: WindowEvaluationResult | null;
  readonly foldCandidates: readonly TimeInspectorCandidateAlternative[];
  readonly gapAlternatives: readonly TimeInspectorCandidateAlternative[];
}

/**
 * Pure non-mutating interactive Time & DST Inspector simulator built strictly over time.ts.
 */
export function simulateCandidateWallTime(params: {
  readonly day: string;
  readonly time: string;
  readonly zone: string;
  readonly disambiguation?: '' | 'earlier' | 'later';
  readonly permittedWindow?: SchedulingWindowSpec | null;
  readonly comparisonZones?: readonly string[];
}): TimeInspectorSimulation {
  const parsedDay = parseCalendarDay(params.day);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(params.time.trim());
  const zone = params.zone.trim();
  if (!parsedDay || !timeMatch) {
    return {
      status: 'invalid-input',
      summary: 'Enter a valid YYYY-MM-DD date and HH:MM local time.',
      zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates: [],
      gapAlternatives: [],
    };
  }
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour > 23 || minute > 59) {
    return {
      status: 'invalid-input',
      summary: 'Time must be between 00:00 and 23:59.',
      zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates: [],
      gapAlternatives: [],
    };
  }

  const wall = { ...parsedDay, hour, minute };
  const resolution = resolveWallDateTime(wall, zone);
  const zones = [...new Set([zone, 'UTC', ...(params.comparisonZones ?? [])])].filter((z) =>
    isValidIanaTimezone(z),
  );

  if (resolution.kind === 'invalid-zone') {
    return {
      status: 'invalid-zone',
      summary: `Invalid IANA timezone "${zone}". Confirmation is blocked until a valid zone is entered.`,
      zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates: [],
      gapAlternatives: [],
    };
  }

  if (resolution.kind === 'nonexistent') {
    const prevEval = params.permittedWindow
      ? evaluateSchedulingWindow(params.permittedWindow, resolution.previousValid.utcIso)
      : null;
    const nextEval = params.permittedWindow
      ? evaluateSchedulingWindow(params.permittedWindow, resolution.nextValid.utcIso)
      : null;
    const gapAlternatives: TimeInspectorCandidateAlternative[] = [
      {
        label: `Before gap · ${resolution.previousValid.localIso.slice(0, 16).replace('T', ' ')} (UTC${resolution.previousValid.offsetLabel})`,
        day: resolution.previousValid.localIso.slice(0, 10),
        time: resolution.previousValid.localIso.slice(11, 16),
        zone: resolution.zone,
        utcIso: resolution.previousValid.utcIso,
        offsetLabel: resolution.previousValid.offsetLabel,
        disambiguation: 'unique',
        withinWindow: prevEval ? prevEval.state === 'open' || prevEval.state === 'in-grace' : null,
        windowSummary: prevEval ? prevEval.reasonCode : null,
      },
      {
        label: `After gap · ${resolution.nextValid.localIso.slice(0, 16).replace('T', ' ')} (UTC${resolution.nextValid.offsetLabel})`,
        day: resolution.nextValid.localIso.slice(0, 10),
        time: resolution.nextValid.localIso.slice(11, 16),
        zone: resolution.zone,
        utcIso: resolution.nextValid.utcIso,
        offsetLabel: resolution.nextValid.offsetLabel,
        disambiguation: 'unique',
        withinWindow: nextEval ? nextEval.state === 'open' || nextEval.state === 'in-grace' : null,
        windowSummary: nextEval ? nextEval.reasonCode : null,
      },
    ];
    return {
      status: 'nonexistent-gap',
      summary: `${params.day} ${params.time} does not exist in ${resolution.zone} (DST spring-forward gap). Choose one of the nearby valid times below.`,
      zone: resolution.zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates: [],
      gapAlternatives,
    };
  }

  if (resolution.kind === 'ambiguous') {
    const foldCandidates: TimeInspectorCandidateAlternative[] = resolution.candidates.map(
      (cand, idx) => {
        const dis: 'earlier' | 'later' = idx === 0 ? 'earlier' : 'later';
        const wEval = params.permittedWindow
          ? evaluateSchedulingWindow(params.permittedWindow, cand.utcIso)
          : null;
        return {
          label: `${dis === 'earlier' ? 'Earlier' : 'Later'} occurrence · UTC${cand.offsetLabel} (${cand.utcIso.slice(11, 16)}Z)`,
          day: params.day,
          time: params.time,
          zone: resolution.zone,
          utcIso: cand.utcIso,
          offsetLabel: cand.offsetLabel,
          disambiguation: dis,
          withinWindow: wEval ? wEval.state === 'open' || wEval.state === 'in-grace' : null,
          windowSummary: wEval ? wEval.reasonCode : null,
        };
      },
    );

    if (params.disambiguation === 'earlier' || params.disambiguation === 'later') {
      const disRes = disambiguateWallDateTime(wall, resolution.zone, params.disambiguation);
      if (disRes.ok) {
        const wEval = params.permittedWindow
          ? evaluateSchedulingWindow(params.permittedWindow, disRes.instant.utcIso)
          : null;
        return {
          status: 'valid',
          summary: `Explicitly disambiguated (${params.disambiguation} · UTC${disRes.instant.offsetLabel}) in ${resolution.zone}.`,
          zone: resolution.zone,
          resolvedUtcIso: disRes.instant.utcIso,
          offsetLabel: disRes.instant.offsetLabel,
          conversions: convertInstantToZones(disRes.instant.utcIso, zones),
          windowEvaluation: wEval,
          foldCandidates,
          gapAlternatives: [],
        };
      }
    }

    return {
      status: 'ambiguous-fold',
      summary: `${params.day} ${params.time} occurs twice in ${resolution.zone} (DST fall-back fold). Explicit selection of the earlier or later offset is required.`,
      zone: resolution.zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates,
      gapAlternatives: [],
    };
  }

  if (resolution.kind !== 'valid') {
    return {
      status: 'invalid-input',
      summary: 'Invalid local wall date/time.',
      zone,
      resolvedUtcIso: null,
      offsetLabel: null,
      conversions: [],
      windowEvaluation: null,
      foldCandidates: [],
      gapAlternatives: [],
    };
  }

  const wEval = params.permittedWindow
    ? evaluateSchedulingWindow(params.permittedWindow, resolution.instant.utcIso)
    : null;
  return {
    status: 'valid',
    summary: `Unambiguous local time in ${resolution.zone} (UTC${resolution.instant.offsetLabel}).`,
    zone: resolution.zone,
    resolvedUtcIso: resolution.instant.utcIso,
    offsetLabel: resolution.instant.offsetLabel,
    conversions: convertInstantToZones(resolution.instant.utcIso, zones),
    windowEvaluation: wEval,
    foldCandidates: [],
    gapAlternatives: [],
  };
}

export function findConflictsForEvent(
  event: CalendarEventProjection,
  conflicts: readonly CalendarConflictFinding[],
): readonly CalendarConflictFinding[] {
  const keys = new Set<string>([event.id, event.source.entityId]);
  if (event.kind === 'calendar-window') keys.add(event.windowId);
  if (event.kind === 'publishing-release') {
    keys.add(event.releaseId);
    keys.add(event.releaseRevisionId);
  }
  return conflicts.filter((conflict) => conflict.ownEventRefs.some((ref) => keys.has(ref)));
}
