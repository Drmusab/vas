// Framework-Independent Canonical Calendar Repository Core (CAL-01 Slice 1, D1).
// Owns session-only CalendarSchedulingWindow records in memory (starts strictly empty; zero demo fallback;
// zero new persistence). Wrapped by CalendarRepository in repository.svelte.ts for ProductionSession reactivity.
// Owns manual production bookings as well as detached, read-only projections from other domains.

import {
  canEdit,
  createLatestLoader,
  findWorkspace,
  type CatalogState,
  type LatestLoader,
} from '../workspaces/catalog.ts';
import { buildCalendarReadSnapshot, type CalendarProjectionSources } from './adapters.ts';
import {
  detachAndFreeze,
  bookingKinds,
  type CalendarBookingInput,
  type CalendarBookingRef,
  type CalendarReadQuery,
  type CalendarReadSnapshot,
  type CalendarSchedulingWindow,
} from './model.ts';
import {
  disambiguateWallDateTime,
  evaluateSchedulingWindow,
  parseCalendarDay,
  resolveWallDateTime,
  systemClock,
  type TemporalClock,
} from './time.ts';

export class CalendarRepositoryCore {
  private _windows: readonly CalendarSchedulingWindow[] = [];
  private clock: TemporalClock = systemClock();
  private readonly scopeLoader: LatestLoader<string, CalendarReadSnapshot> = createLatestLoader();
  private _revision = 0;

  constructor(initialWindows: readonly CalendarSchedulingWindow[] = [], clock?: TemporalClock) {
    this._windows = detachAndFreeze([...initialWindows]);
    if (clock) this.clock = clock;
  }

  get revision(): number {
    return this._revision;
  }

  /** Returns deeply frozen, detached copies of canonical Calendar windows. */
  get windows(): readonly CalendarSchedulingWindow[] {
    return detachAndFreeze(this._windows);
  }

  setClock(clock: TemporalClock): void {
    this.clock = clock;
  }

  nowIso(): string {
    return this.clock.nowIso();
  }

  /**
   * Look up a single canonical scheduling window strictly within an exact workspaceId scope (D2).
   * Returns a detached frozen copy or undefined.
   */
  findWindow(workspaceId: string, windowId: string): CalendarSchedulingWindow | undefined {
    const match = this._windows.find((w) => w.workspaceId === workspaceId && w.id === windowId);
    return match ? detachAndFreeze(match) : undefined;
  }

  private requireWritableScope(
    catalog: CatalogState,
    workspaceId: string,
    projectId: string | null,
  ): void {
    const workspace = findWorkspace(catalog, workspaceId);
    if (!workspace || workspace.archived) {
      throw new Error('Select an active workspace before booking time.');
    }
    if (projectId !== null && !canEdit(catalog, { workspaceId, projectId })) {
      throw new Error('Choose a Draft or Active project in this workspace.');
    }
  }

  private requireBooking(catalog: CatalogState, ref: CalendarBookingRef): CalendarSchedulingWindow {
    const booking = this._windows.find(
      (window) =>
        window.id === ref.windowId &&
        window.workspaceId === ref.workspaceId &&
        window.projectId === ref.projectId,
    );
    if (
      !booking ||
      !booking.bookingKind ||
      booking.readOnly ||
      booking.provenance !== 'calendar-repository' ||
      booking.channelRef !== null ||
      booking.sourceRequestRef !== null ||
      booking.status !== 'confirmed'
    ) {
      throw new Error('This production booking is unavailable for editing.');
    }
    this.requireWritableScope(catalog, booking.workspaceId, booking.projectId);
    if (booking.revision !== ref.expectedRevision) {
      throw new Error('The booking has changed. Reopen it before making further changes.');
    }
    return booking;
  }

  private replaceWindow(next: CalendarSchedulingWindow): CalendarSchedulingWindow {
    this._windows = detachAndFreeze([
      ...this._windows.filter(
        (window) => window.id !== next.id || window.workspaceId !== next.workspaceId,
      ),
      next,
    ]);
    this._revision += 1;
    return detachAndFreeze(next);
  }

  /** Create or reschedule one workspace-owned creative production booking. */
  saveBooking(
    catalog: CatalogState,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
  ): CalendarSchedulingWindow {
    const previous = ref ? this.requireBooking(catalog, ref) : null;
    if (previous && previous.workspaceId !== input.workspaceId) {
      throw new Error('A booking cannot be moved to a different workspace.');
    }
    this.requireWritableScope(catalog, input.workspaceId, input.projectId);
    const title = input.title.trim();
    if (!title) throw new Error('Enter a title for the video or activity.');
    if (!bookingKinds.includes(input.kind)) throw new Error('Choose a booking type.');
    const date = parseCalendarDay(input.day);
    const time = /^(\d{2}):(\d{2})$/.exec(input.time);
    if (!date || !time) throw new Error('Choose a valid date and start time.');
    if (!Number.isSafeInteger(input.durationMinutes) || input.durationMinutes <= 0) {
      throw new Error('Enter a positive duration in whole minutes.');
    }
    const wall = { ...date, hour: Number(time[1]), minute: Number(time[2]) };
    const resolution = resolveWallDateTime(wall, input.zone);
    if (resolution.kind === 'ambiguous' && !input.disambiguation) {
      throw new Error('This time occurs twice. Choose the earlier or later occurrence.');
    }
    const resolved = disambiguateWallDateTime(wall, input.zone, input.disambiguation ?? 'earlier');
    if (!resolved.ok) throw new Error(resolved.message);
    const { instant } = resolved;
    const end = new Date(instant.utcMs + input.durationMinutes * 60_000);
    if (!Number.isFinite(end.getTime())) throw new Error('The booking duration is too long.');
    const now = this.nowIso();
    const permittedWindow = {
      openUtcIso: instant.utcIso,
      endUtcIso: end.toISOString(),
      zone: resolved.zone,
      inclusivity: 'half-open',
      policy: 'strict',
      graceSeconds: 0,
    } as const;
    if (!evaluateSchedulingWindow(permittedWindow, now).valid) {
      throw new Error('The booking dates or timezone are invalid.');
    }

    let sequence = this._revision + 1;
    while (this._windows.some((window) => window.id === `CAL-BKG-${sequence}`)) sequence += 1;
    return this.replaceWindow({
      id: previous?.id ?? `CAL-BKG-${sequence}`,
      revision: (previous?.revision ?? 0) + 1,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      channelRef: null,
      title,
      bookingKind: input.kind,
      schedule: {
        kind: 'fixed-instant',
        utcIso: instant.utcIso,
        schedulingZone: resolved.zone,
        offsetMinutes: instant.offsetMinutes,
        offsetLabel: instant.offsetLabel,
        localIso: instant.localIso,
        disambiguation: resolved.disambiguation,
        provenance: 'disambiguated-wall',
      },
      permittedWindow,
      status: 'confirmed',
      sourceRequestRef: null,
      ownerModule: 'Calendar',
      provenance: 'calendar-repository',
      readOnly: false,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    });
  }

  cancelBooking(catalog: CatalogState, ref: CalendarBookingRef): CalendarSchedulingWindow {
    const previous = this.requireBooking(catalog, ref);
    return this.replaceWindow({
      ...previous,
      revision: previous.revision + 1,
      status: 'cancelled',
      updatedAt: this.nowIso(),
    });
  }

  /**
   * Pure synchronous read projection over explicitly supplied canonical owner snapshots.
   * Always returns a detached, deeply frozen CalendarReadSnapshot.
   */
  project(
    sources: Omit<CalendarProjectionSources, 'canonicalWindows' | 'clock'> & {
      readonly clock?: TemporalClock;
    },
    query: CalendarReadQuery,
  ): CalendarReadSnapshot {
    return buildCalendarReadSnapshot(
      {
        ...sources,
        canonicalWindows: this._windows,
        clock: sources.clock ?? this.clock,
      },
      query,
    );
  }

  /**
   * Guards asynchronous scope/range loading against late out-of-order responses after a workspace/project switch.
   * Returns `true` only if this request remained the latest in-flight load when resolved; otherwise discards it.
   */
  loadScopeAsync(
    scopeKey: string,
    run: () => Promise<CalendarReadSnapshot>,
    onApply: (scopeKey: string, snapshot: CalendarReadSnapshot) => void,
  ): Promise<boolean> {
    return this.scopeLoader.load(scopeKey, run, (key, snapshot) => {
      onApply(key, detachAndFreeze(snapshot));
    });
  }

  cancelPendingLoads(): void {
    this.scopeLoader.cancel();
  }
}
