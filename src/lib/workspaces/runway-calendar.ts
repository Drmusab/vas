import { assessment } from '../runway/analysis.ts';
import { fixture as runwayFixture } from '../runway/fixtures.ts';
import { iso, type Context, type Plan, type Result } from '../runway/models.ts';
import {
  findProject,
  findWorkspace,
  isCalendarDay,
  type CatalogState,
  type ProjectStatus,
  type WorkspaceTone,
} from './catalog.ts';

export interface ScopedRunwaySchedule {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly revision: string;
  readonly plan: Plan;
  readonly ctx: Context;
  readonly result: Result;
  readonly scopedRoute?: boolean;
}

export interface RunwayCalendarEntry {
  readonly source: 'runway';
  readonly readOnly: true;
  readonly id: string;
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly workspaceTone: WorkspaceTone;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly projectStatus: ProjectStatus;
  readonly itemKind: 'Runway milestone' | 'Runway task';
  readonly title: string;
  readonly date: string;
  readonly note: string;
  readonly revision: string;
  readonly runwayHref: string;
}

function dayFromIso(timestamp: string): string | null {
  const day = timestamp.slice(0, 10);
  return isCalendarDay(day) ? day : null;
}

/**
 * Seeds a deterministic, explicitly scoped Runway schedule bound strictly to
 * (vas-workspace, vsa-ep1-production) so Calendar demonstrates the read-only Runway overlay
 * without leaking foreign fixtures into unrelated workspaces or projects.
 */
export function createSeededScopedRunwaySchedules(): ScopedRunwaySchedule[] {
  const seeded = runwayFixture('Documentary');
  const evaluated = assessment(seeded.p, seeded.ctx);
  return [
    {
      workspaceId: 'vas-workspace',
      projectId: 'vsa-ep1-production',
      revision: seeded.p.revision,
      plan: seeded.p,
      ctx: seeded.ctx,
      result: evaluated.result,
    },
  ];
}

/**
 * Builds a read-only Calendar projection record from a canonical scoped Runway schedule.
 * Runway remains the sole schedule owner; Calendar never mutates these records.
 */
export function buildScopedRunwaySchedule(
  scope: { workspaceId: string; projectId: string },
  plan: Plan,
  ctx: Context,
  result?: Result,
): ScopedRunwaySchedule {
  const evaluated = result ?? assessment(plan, ctx).result;
  return {
    workspaceId: scope.workspaceId,
    projectId: scope.projectId,
    revision: plan.revision,
    plan,
    ctx,
    result: evaluated,
    scopedRoute: true,
  };
}

/**
 * Replaces or removes the projected read-only Runway schedule for a single (workspaceId, projectId).
 */
export function upsertScopedRunwaySchedule(
  schedules: readonly ScopedRunwaySchedule[],
  next: ScopedRunwaySchedule | null,
  scope: { workspaceId: string; projectId: string },
): ScopedRunwaySchedule[] {
  const rest = schedules.filter(
    (item) => !(item.workspaceId === scope.workspaceId && item.projectId === scope.projectId),
  );
  if (!next || (!next.plan.tasks.length && !next.plan.milestones.length)) {
    return rest;
  }
  return [...rest, next];
}

/**
 * Projects read-only Runway schedule items into Calendar strictly when (workspaceId, projectId)
 * matches an active (non-archived, non-completed, non-cancelled) project in the catalog.
 * Editing remains owned exclusively by Production Plan -> Runway.
 */
export function projectRunwayCalendarEntries(
  catalog: CatalogState,
  schedules: readonly ScopedRunwaySchedule[],
  workspaceId?: string,
): RunwayCalendarEntry[] {
  const entries: RunwayCalendarEntry[] = [];
  const seenKeys = new Set<string>();

  for (const schedule of schedules) {
    if (workspaceId && schedule.workspaceId !== workspaceId) continue;

    const workspace = findWorkspace(catalog, schedule.workspaceId);
    if (!workspace || workspace.archived) continue;

    const project = findProject(catalog, {
      workspaceId: schedule.workspaceId,
      projectId: schedule.projectId,
    });
    if (!project || project.archived) continue;
    if (project.status === 'Completed' || project.status === 'Cancelled') continue;

    const runwayHref = schedule.scopedRoute
      ? `/pre-production/production-plan/runway?workspace=${encodeURIComponent(workspace.workspaceId)}&project=${encodeURIComponent(project.projectId)}`
      : '/pre-production/production-plan/runway';

    const itemById = new Map(schedule.ctx.items.map((item) => [item.id, item]));
    const taskById = new Map(schedule.plan.tasks.map((task) => [task.id, task]));
    const gateById = new Map(schedule.result.gates.map((gate) => [gate.id, gate]));

    for (const ms of schedule.plan.milestones) {
      const gate = gateById.get(ms.id);
      const day = dayFromIso(gate ? iso(gate.at) : ms.target);
      if (!day) continue;
      const key = `${workspace.workspaceId}:${project.projectId}:ms:${ms.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      entries.push({
        source: 'runway',
        readOnly: true,
        id: `rw-ms-${ms.id}`,
        workspaceId: workspace.workspaceId,
        workspaceName: workspace.name,
        workspaceTone: workspace.tone,
        projectId: project.projectId,
        projectTitle: project.title,
        projectStatus: project.status,
        itemKind: 'Runway milestone',
        title: ms.title,
        date: day,
        note: `${ms.protected ? 'Protected Runway gate' : 'Runway gate'} · ${gate?.late ? 'At risk' : 'On schedule'}`,
        revision: schedule.revision,
        runwayHref,
      });
    }

    for (const row of schedule.result.rows) {
      if (!row.critical) continue;
      const day = dayFromIso(iso(row.finish));
      if (!day) continue;
      const item = itemById.get(row.id);
      const task = taskById.get(row.id);
      const key = `${workspace.workspaceId}:${project.projectId}:task:${row.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      entries.push({
        source: 'runway',
        readOnly: true,
        id: `rw-task-${row.id}`,
        workspaceId: workspace.workspaceId,
        workspaceName: workspace.name,
        workspaceTone: workspace.tone,
        projectId: project.projectId,
        projectTitle: project.title,
        projectStatus: project.status,
        itemKind: 'Runway task',
        title: item?.title ?? row.id,
        date: day,
        note: `${task?.lane ?? 'Critical path'} · ${row.id} · Edit in Runway`,
        revision: schedule.revision,
        runwayHref,
      });
    }
  }

  return entries.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.itemKind === b.itemKind ? 0 : a.itemKind === 'Runway milestone' ? -1 : 1) ||
      a.title.localeCompare(b.title),
  );
}
