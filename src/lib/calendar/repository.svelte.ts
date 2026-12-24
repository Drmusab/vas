// Canonical Session-Scoped Calendar Repository retained inside ProductionSession (CAL-01 Slice 1, D1).
// Delegates pure storage, clock, detached projection, and late-async guards to CalendarRepositoryCore
// while adding Svelte 5 reactivity and direct read access to all ProductionSession owners.

import { channelsWorkspace } from '../channels/workspace.svelte.ts';
import { productionSpaces } from '../integration/production-spaces.svelte.ts';
import type { ProductionSession } from '../integration/session.ts';
import { workspaceRegistry } from '../workspaces/registry.svelte.ts';
import {
  buildScopedRunwaySchedule,
  type ScopedRunwaySchedule,
} from '../workspaces/runway-calendar.ts';
import type { CalendarProjectionSources } from './adapters.ts';
import type {
  CalendarBookingInput,
  CalendarBookingRef,
  CalendarReadQuery,
  CalendarReadSnapshot,
  CalendarSchedulingWindow,
} from './model.ts';
import type { CatalogState } from '../workspaces/catalog.ts';
import { CalendarRepositoryCore } from './repository-core.ts';
import type { TemporalClock } from './time.ts';

/**
 * Collects live scoped Runway schedules from ProductionSpaces (if already visited) merged cleanly
 * with WorkspaceRegistry.runwaySchedules (if Runway was not yet visited in the session).
 * Deduplicates strictly by (workspaceId, projectId), with live RunwayWorkspace taking precedence.
 */
function collectSessionRunwaySchedules(
  session: ProductionSession,
): readonly ScopedRunwaySchedule[] {
  const registry = workspaceRegistry(session);
  const spaces = productionSpaces(session);
  const byScope = new Map<string, ScopedRunwaySchedule>();

  for (const seeded of registry.runwaySchedules) {
    byScope.set(`${seeded.workspaceId}:${seeded.projectId}`, seeded);
  }

  for (const project of registry.data.projects) {
    const liveRunway = spaces.peekRunway(project);
    if (!liveRunway) continue;
    const plan = liveRunway.base?.plan ?? liveRunway.p;
    const result = liveRunway.base?.result ?? liveRunway.audit.result;
    const key = `${project.workspaceId}:${project.projectId}`;
    if (!plan.tasks.length && !plan.milestones.length) {
      byScope.delete(key);
    } else {
      byScope.set(key, buildScopedRunwaySchedule(project, plan, liveRunway.ctx, result));
    }
  }

  return [...byScope.values()];
}

export class CalendarRepository {
  private readonly core = new CalendarRepositoryCore();
  revision = $state(0);

  /** Returns deeply frozen, detached copies of canonical Calendar windows. */
  get windows(): readonly CalendarSchedulingWindow[] {
    void this.revision;
    return this.core.windows;
  }

  setClock(clock: TemporalClock): void {
    this.core.setClock(clock);
  }

  nowIso(): string {
    return this.core.nowIso();
  }

  findWindow(workspaceId: string, windowId: string): CalendarSchedulingWindow | undefined {
    void this.revision;
    return this.core.findWindow(workspaceId, windowId);
  }

  saveBooking(
    catalog: CatalogState,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
  ): CalendarSchedulingWindow {
    const booking = this.core.saveBooking(catalog, input, ref);
    this.revision = this.core.revision;
    return booking;
  }

  cancelBooking(catalog: CatalogState, ref: CalendarBookingRef): CalendarSchedulingWindow {
    const booking = this.core.cancelBooking(catalog, ref);
    this.revision = this.core.revision;
    return booking;
  }

  project(
    sources: Omit<CalendarProjectionSources, 'canonicalWindows' | 'clock'> & {
      readonly clock?: TemporalClock;
    },
    query: CalendarReadQuery,
  ): CalendarReadSnapshot {
    void this.revision;
    return this.core.project(sources, query);
  }

  /**
   * Reads directly from all canonical ProductionSession owners (Workspaces, Runway, Channels/Distribution/Publishing)
   * without requiring the user to have previously visited those modules.
   */
  querySession(session: ProductionSession, query: CalendarReadQuery): CalendarReadSnapshot {
    void this.revision;
    const registry = workspaceRegistry(session);
    const channels = channelsWorkspace(session);
    const runwaySchedules = collectSessionRunwaySchedules(session);

    return this.core.project(
      {
        catalog: registry.data,
        runwaySchedules,
        channelsDataset: channels.dataset,
        publishingV30Items: channels.publishingItems,
      },
      query,
    );
  }

  loadScopeAsync(
    scopeKey: string,
    run: () => Promise<CalendarReadSnapshot>,
    onApply: (scopeKey: string, snapshot: CalendarReadSnapshot) => void,
  ): Promise<boolean> {
    return this.core.loadScopeAsync(scopeKey, run, onApply);
  }

  cancelPendingLoads(): void {
    this.core.cancelPendingLoads();
  }
}

export function calendarRepository(session: ProductionSession): CalendarRepository {
  return session.owner(CalendarRepository);
}
