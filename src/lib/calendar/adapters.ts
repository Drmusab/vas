// Pure Typed Cross-Module Projection Adapters for VAS Calendar (CAL-01 Slice 1).
// Read-only projections from Workspaces, Runway, Distribution V29, Publishing V30/V27, and Connected Channels V28.
// Zero duplicate scheduling engines, zero demo-data fallback, strict exact (workspaceId, projectId) isolation (D1–D4).

import type { CanonicalCalendarEventRef, ChannelsFixtureDataset } from '../channels/domain.ts';
import { deriveIntentLifecycle } from '../channels/distribution-v29-engine.ts';
import {
  inspect as inspectPublishingV30,
  type Release as PublishingV30Release,
} from '../channels/publishing/repository.ts';
import { iso as runwayIso } from '../runway/models.ts';
import {
  canEdit,
  findProject,
  findWorkspace,
  type CatalogState,
  type Project,
  type Workspace,
} from '../workspaces/catalog.ts';
import { portalHref } from '../workspaces/navigation.ts';
import type { ScopedRunwaySchedule } from '../workspaces/runway-calendar.ts';
import {
  calendarEventId,
  detachAndFreeze,
  freezeDetached,
  type CalendarActualEvidence,
  type CalendarChannelProjection,
  type CalendarEventProjection,
  type CalendarProjectionIssue,
  type CalendarReadQuery,
  type CalendarReadSnapshot,
  type CalendarSchedulingWindow,
  type CalendarScopeDescriptor,
  type CalendarScopeQuery,
  type CalendarSourceModule,
  type CalendarWindowProjection,
  type DistributionRequestProjection,
  type ProjectMilestoneProjection,
  type PublishingReleaseProjection,
  type RunwayItemProjection,
} from './model.ts';
import {
  calendarDayInZone,
  evaluateSchedulingWindow,
  intervalsIntersect,
  isValidIanaTimezone,
  offsetMinutesAt,
  parseStrictUtcMs,
  validateExplicitOffsetInstant,
  zonedDaySpanBounds,
  formatOffsetMinutes,
  type SchedulePoint,
  type SchedulingWindowSpec,
  type TemporalClock,
  type ZonedRangeBounds,
} from './time.ts';

export interface CalendarProjectionSources {
  readonly catalog: CatalogState;
  readonly runwaySchedules: readonly ScopedRunwaySchedule[];
  readonly canonicalWindows: readonly CalendarSchedulingWindow[];
  readonly channelsDataset?: ChannelsFixtureDataset;
  readonly publishingV30Items?: readonly PublishingV30Release[];
  readonly clock: TemporalClock;
}

function scopeMatchesWorkspace(scope: CalendarScopeQuery, workspaceId: string): boolean {
  if (scope.mode === 'global') {
    return !scope.workspaceId || scope.workspaceId === workspaceId;
  }
  return scope.workspaceId === workspaceId;
}

function isWorkspaceAllowed(
  catalog: CatalogState,
  scope: CalendarScopeQuery,
  workspaceId: string,
  includeLegacyFixtures: boolean,
): boolean {
  if (!scopeMatchesWorkspace(scope, workspaceId)) return false;
  const ws = findWorkspace(catalog, workspaceId);
  if (ws) return !ws.archived;
  return includeLegacyFixtures;
}

function scopeMatchesProject(
  catalog: CatalogState,
  scope: CalendarScopeQuery,
  workspaceId: string,
  projectId: string | null,
  includeLegacyFixtures: boolean,
): boolean {
  if (!isWorkspaceAllowed(catalog, scope, workspaceId, includeLegacyFixtures)) return false;
  if (scope.mode === 'project') {
    return projectId !== null && scope.projectId === projectId;
  }
  return true;
}

function resolveCatalogWorkspace(
  catalog: CatalogState,
  workspaceId: string,
  channelsDataset?: ChannelsFixtureDataset,
): { readonly workspace: Workspace | null; readonly name: string; readonly archived: boolean } {
  const ws = findWorkspace(catalog, workspaceId);
  if (ws) return { workspace: ws, name: ws.name, archived: ws.archived };
  const legacyWs = channelsDataset?.workspaces.find((w) => w.id === workspaceId);
  if (legacyWs) return { workspace: null, name: legacyWs.label, archived: false };
  return { workspace: null, name: workspaceId, archived: false };
}

function isProjectActiveInCatalog(catalog: CatalogState, project: Project): boolean {
  if (project.archived) return false;
  const ws = findWorkspace(catalog, project.workspaceId);
  if (!ws || ws.archived) return false;
  return project.status !== 'Completed' && project.status !== 'Cancelled';
}

function buildScopeDescriptor(
  catalog: CatalogState,
  workspaceId: string,
  projectId: string | null,
  channelsDataset?: ChannelsFixtureDataset,
  preindexed?: {
    readonly workspaceById: ReadonlyMap<string, Workspace>;
    readonly projectByKey: ReadonlyMap<string, Project>;
  },
): CalendarScopeDescriptor {
  const ws = preindexed
    ? preindexed.workspaceById.get(workspaceId)
    : findWorkspace(catalog, workspaceId);
  const wsInfo = ws
    ? { workspace: ws, name: ws.name, archived: ws.archived }
    : resolveCatalogWorkspace(catalog, workspaceId, channelsDataset);
  const proj = projectId
    ? preindexed
      ? preindexed.projectByKey.get(`${workspaceId}:${projectId}`)
      : findProject(catalog, { workspaceId, projectId })
    : undefined;
  return {
    workspaceId,
    workspaceName: wsInfo.name,
    workspaceTone: wsInfo.workspace?.tone ?? null,
    projectId: proj ? proj.projectId : projectId,
    projectTitle: proj?.title ?? null,
    projectStatus: proj?.status ?? null,
  };
}

function normalizeLegacyCalendarEventToWindow(
  event: CanonicalCalendarEventRef,
  clockIso: string,
): {
  readonly window: CalendarSchedulingWindow;
  readonly issues: readonly CalendarProjectionIssue[];
} {
  const issues: CalendarProjectionIssue[] = [];
  const tzValid = isValidIanaTimezone(event.timezone);
  const utcMs = parseStrictUtcMs(event.normalizedUtcIso);
  const explicit = tzValid
    ? validateExplicitOffsetInstant(event.scheduledLocalIso, event.timezone, event.normalizedUtcIso)
    : null;

  let schedule: CalendarSchedulingWindow['schedule'];
  if (!tzValid) {
    issues.push({
      code: 'INVALID_TIMEZONE',
      severity: 'blocking',
      summary: `Legacy fixture event ${event.id} specifies invalid IANA timezone "${event.timezone}".`,
      sourceRef: event.id,
    });
    schedule = { kind: 'unscheduled' };
  } else if (!Number.isFinite(utcMs)) {
    issues.push({
      code: 'INCONSISTENT_OFFSET',
      severity: 'blocking',
      summary: `Legacy fixture event ${event.id} has an invalid UTC instant "${event.normalizedUtcIso}".`,
      sourceRef: event.id,
    });
    schedule = { kind: 'unscheduled' };
  } else if (explicit && explicit.ok) {
    schedule = {
      kind: 'fixed-instant',
      utcIso: explicit.utcIso,
      schedulingZone: explicit.zone,
      offsetMinutes: explicit.offsetMinutes,
      offsetLabel: explicit.offsetLabel,
      localIso: explicit.localIso,
      disambiguation: explicit.disambiguation,
      provenance: 'owner-record',
    };
  } else {
    issues.push({
      code:
        explicit?.code === 'OFFSET_MISMATCH_FOR_IANA_ZONE'
          ? 'DST_GAP_NONEXISTENT'
          : 'INCONSISTENT_OFFSET',
      severity: 'blocking',
      summary:
        explicit?.message ??
        `Legacy fixture event ${event.id} local timestamp is inconsistent with UTC instant.`,
      sourceRef: event.id,
    });
    const offsetMinutes = offsetMinutesAt(utcMs, event.timezone);
    schedule = {
      kind: 'fixed-instant',
      utcIso: new Date(utcMs).toISOString(),
      schedulingZone: event.timezone,
      offsetMinutes,
      offsetLabel: formatOffsetMinutes(offsetMinutes),
      localIso: event.scheduledLocalIso,
      disambiguation: 'unique',
      provenance: 'owner-record',
    };
  }

  if (event.dstAmbiguous) {
    issues.push({
      code: 'UNRESOLVED_DST_FOLD',
      severity: 'blocking',
      summary: `Calendar event ${event.id} is marked as an unresolved DST transition fold and cannot be confirmed without explicit disambiguation.`,
      sourceRef: event.id,
    });
  }
  if (event.status === 'conflict-flagged') {
    issues.push({
      code: 'CALENDAR_CONFLICT_FLAGGED',
      severity: 'blocking',
      summary: `Calendar event ${event.id} has an unresolved scheduling conflict.`,
      sourceRef: event.id,
    });
  }
  const nowMs = parseStrictUtcMs(clockIso);
  if (
    event.status === 'past-window' ||
    (Number.isFinite(utcMs) && Number.isFinite(nowMs) && utcMs < nowMs)
  ) {
    issues.push({
      code: 'WINDOW_EXPIRED',
      severity: 'warning',
      summary: `Calendar event ${event.id} (${event.normalizedUtcIso}) is in the past relative to ${clockIso}.`,
      sourceRef: event.id,
    });
  }

  const permittedWindow: SchedulingWindowSpec | null =
    tzValid && Number.isFinite(utcMs)
      ? {
          openUtcIso: new Date(utcMs).toISOString(),
          endUtcIso: new Date(utcMs + 3_600_000).toISOString(),
          zone: event.timezone,
          inclusivity: 'half-open',
          policy: 'strict',
          graceSeconds: 0,
        }
      : null;

  return {
    window: {
      id: event.id,
      revision: 1,
      workspaceId: event.workspaceId,
      projectId: null,
      channelRef: null,
      title: event.title,
      schedule,
      permittedWindow,
      status: event.status === 'tentative' ? 'proposed' : event.status,
      sourceRequestRef: null,
      ownerModule: 'Calendar',
      provenance: 'legacy-channels-v27-fixture',
      readOnly: true,
      createdAt: Number.isFinite(utcMs) ? new Date(utcMs).toISOString() : clockIso,
      updatedAt: Number.isFinite(utcMs) ? new Date(utcMs).toISOString() : clockIso,
    },
    issues,
  };
}

/**
 * Isolated read-only compatibility adapter for legacy Channels V27 calendarEvents fixtures (D1/D2).
 * Matches strictly by exact workspaceId — NEVER maps legacy demo IDs onto real session workspaces.
 */
export function projectLegacyChannelsCalendarFixtures(
  channelsDataset: ChannelsFixtureDataset | undefined,
  scope: CalendarScopeQuery,
  clockIso: string,
): {
  readonly windows: readonly CalendarSchedulingWindow[];
  readonly issuesByWindowId: ReadonlyMap<string, readonly CalendarProjectionIssue[]>;
} {
  if (!channelsDataset) {
    return { windows: [], issuesByWindowId: new Map() };
  }
  const windows: CalendarSchedulingWindow[] = [];
  const issuesByWindowId = new Map<string, readonly CalendarProjectionIssue[]>();
  const seen = new Set<string>();

  for (const event of channelsDataset.calendarEvents) {
    if (!scopeMatchesWorkspace(scope, event.workspaceId)) continue;
    if (scope.mode === 'project') continue; // Legacy V27 calendar events carry no projectId
    const key = `${event.workspaceId}:${event.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const normalized = normalizeLegacyCalendarEventToWindow(event, clockIso);
    windows.push(normalized.window);
    issuesByWindowId.set(key, normalized.issues);
  }
  return { windows, issuesByWindowId };
}

/**
 * Adapter 1: Projects Channel identities & configured timezones (strictly Unknown unless explicitly configured — D4).
 */
export function projectChannelIdentities(
  catalog: CatalogState,
  channelsDataset: ChannelsFixtureDataset | undefined,
  scope: CalendarScopeQuery,
  includeLegacyFixtures = false,
): readonly CalendarChannelProjection[] {
  if (!channelsDataset) return [];
  const result: CalendarChannelProjection[] = [];
  const seen = new Set<string>();

  const v28DestById = new Map(channelsDataset.v28Connected.destinations.map((d) => [d.id, d]));

  for (const dest of channelsDataset.destinations) {
    const matchingWorkspaces = dest.workspaceAccessRefs.filter((wsId) =>
      isWorkspaceAllowed(catalog, scope, wsId, includeLegacyFixtures),
    );
    if (matchingWorkspaces.length === 0) continue;
    if (seen.has(dest.id)) continue;
    seen.add(dest.id);

    const v28 = v28DestById.get(dest.id);
    const rawTz = dest.configuredTimezone ?? v28?.configuredTimezone ?? null;
    const configuredTimezone = rawTz && isValidIanaTimezone(rawTz) ? rawTz.trim() : null;

    const schedSnap = channelsDataset.v28Connected.currentSnapshots.find(
      (s) =>
        s.destinationRef === dest.id && (s.operation === 'schedule' || s.operation === 'publish'),
    );

    result.push({
      channelId: dest.id,
      workspaceIds: [...matchingWorkspaces],
      displayName: dest.displayName,
      handleLabel: dest.handleLabel,
      platformRef: dest.platformRef,
      configuredTimezone,
      timezoneStatus: configuredTimezone ? 'configured' : 'unknown',
      supportsNativeExternalScheduling: schedSnap
        ? schedSnap.supportsNativeExternalScheduling
        : null,
      sourceRevision: v28?.v28Code ?? dest.id,
    });
  }

  return result;
}

/**
 * Adapter 2: Projects Workspaces project milestones (`MilestoneTarget` date-only — D3).
 * Preserves date-only semantics regardless of display timezone; enforces archived & read-only lifecycle rules.
 */
export function projectWorkspaceMilestones(
  catalog: CatalogState,
  scope: CalendarScopeQuery,
): readonly ProjectMilestoneProjection[] {
  const out: ProjectMilestoneProjection[] = [];
  const seen = new Set<string>();

  for (const project of catalog.projects) {
    if (!scopeMatchesProject(catalog, scope, project.workspaceId, project.projectId, false)) {
      continue;
    }
    if (!isProjectActiveInCatalog(catalog, project)) continue;

    const workspace = findWorkspace(catalog, project.workspaceId)!;
    const editable = canEdit(catalog, project);
    const readOnlyReason = editable
      ? null
      : `Project "${project.title}" is ${project.status} (read-only).`;

    for (const ms of project.milestones) {
      const id = calendarEventId(
        'project-milestone',
        workspace.workspaceId,
        project.projectId,
        ms.id,
      );
      if (seen.has(id)) continue;
      seen.add(id);

      out.push({
        id,
        kind: 'project-milestone',
        milestoneKind: ms.kind,
        milestoneId: ms.id,
        note: ms.note,
        scope: {
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          workspaceTone: workspace.tone,
          projectId: project.projectId,
          projectTitle: project.title,
          projectStatus: project.status,
        },
        channelRef: null,
        channelLabel: null,
        channelTimezone: null,
        seriesRef: project.origin?.seriesId ?? null,
        episodeRef: project.origin?.episodeId ?? null,
        source: {
          module: 'Workspaces',
          entityKind: 'MilestoneTarget',
          entityId: ms.id,
          revision: `r${project.revision}`,
          provenance: 'canonical-owner',
          deepLink: portalHref({
            workspaceId: workspace.workspaceId,
            projectId: project.projectId,
          }),
        },
        title: `${project.title} — ${ms.kind}`,
        subtitle: ms.note || `${ms.kind} target`,
        statusLabel: project.status,
        editability: {
          editable,
          locked: !editable,
          readOnlyReason,
          ownerActionHint: editable
            ? 'Owned by Workspaces project milestones'
            : 'Resume project to Draft/Active in Project Overview to edit',
        },
        schedule: { kind: 'date-only', day: ms.date },
        endUtcIso: null,
        displayDay: ms.date, // Date-only: intentionally invariant across display timezones!
        permittedWindow: null,
        actualEvidence: {
          state: 'none',
          actualTimestampIso: null,
          receiptRefs: [],
          verificationState: null,
          isSimulated: false,
        },
        issues: [],
        staleOrMissingSource: false,
      });
    }
  }

  return out;
}

/**
 * Adapter 3: Projects Runway tasks and milestones read-only using timezone-aware calendarDayInZone
 * (fixes UTC truncation) and exact scoped Runway deep links.
 * Never duplicates Runway's CPM/dependency calculator.
 */
export function projectRunwayScheduleItems(
  catalog: CatalogState,
  schedules: readonly ScopedRunwaySchedule[],
  scope: CalendarScopeQuery,
  displayZone: string,
): readonly RunwayItemProjection[] {
  const out: RunwayItemProjection[] = [];
  const seen = new Set<string>();
  const zone = isValidIanaTimezone(displayZone) ? displayZone : 'UTC';

  for (const schedule of schedules) {
    if (!scopeMatchesProject(catalog, scope, schedule.workspaceId, schedule.projectId, false)) {
      continue;
    }

    const workspace = findWorkspace(catalog, schedule.workspaceId);
    if (!workspace || workspace.archived) continue;
    const project = findProject(catalog, {
      workspaceId: schedule.workspaceId,
      projectId: schedule.projectId,
    });
    if (!project || !isProjectActiveInCatalog(catalog, project)) continue;

    const deepLink = `/pre-production/production-plan/runway?workspace=${encodeURIComponent(workspace.workspaceId)}&project=${encodeURIComponent(project.projectId)}`;
    const itemById = new Map(schedule.ctx.items.map((item) => [item.id, item]));
    const taskById = new Map(schedule.plan.tasks.map((task) => [task.id, task]));
    const gateById = new Map(schedule.result.gates.map((gate) => [gate.id, gate]));
    const actualById = new Map(schedule.ctx.actuals.map((act) => [act.id, act]));
    const calZoneById = new Map(schedule.ctx.calendars.map((c) => [c.id, c.zone]));
    const planZone = calZoneById.get(schedule.plan.calendar) ?? 'UTC';
    const scopeDesc: CalendarScopeDescriptor = {
      workspaceId: workspace.workspaceId,
      workspaceName: workspace.name,
      workspaceTone: workspace.tone,
      projectId: project.projectId,
      projectTitle: project.title,
      projectStatus: project.status,
    };

    for (const ms of schedule.plan.milestones) {
      const gate = gateById.get(ms.id);
      const utcIso = gate ? runwayIso(gate.at) : ms.target;
      const utcMs = Date.parse(utcIso);
      if (!Number.isFinite(utcMs)) continue;
      const schedZone = isValidIanaTimezone(planZone) ? planZone : 'UTC';
      const offsetMin = offsetMinutesAt(utcMs, schedZone);
      const id = calendarEventId(
        'runway-milestone',
        workspace.workspaceId,
        project.projectId,
        ms.id,
      );
      if (seen.has(id)) continue;
      seen.add(id);

      const displayDay = calendarDayInZone(utcMs, zone);
      const issues: CalendarProjectionIssue[] = [];
      if (!isValidIanaTimezone(planZone)) {
        issues.push({
          code: 'INVALID_TIMEZONE',
          severity: 'blocking',
          summary: `Runway calendar "${schedule.plan.calendar}" specifies invalid timezone "${planZone}".`,
          sourceRef: ms.id,
        });
      }

      out.push({
        id,
        kind: 'runway-milestone',
        runwayItemId: ms.id,
        lane: null,
        critical: Boolean(gate?.late),
        protectedGate: ms.protected,
        late: Boolean(gate?.late),
        dependencyRefs: [...ms.items],
        resourceRefs: [],
        scope: scopeDesc,
        channelRef: null,
        channelLabel: null,
        channelTimezone: null,
        seriesRef: project.origin?.seriesId ?? null,
        episodeRef: project.origin?.episodeId ?? null,
        source: {
          module: 'Runway',
          entityKind: 'Milestone',
          entityId: ms.id,
          revision: schedule.revision,
          provenance: 'canonical-owner',
          deepLink,
        },
        title: ms.title,
        subtitle: `${ms.protected ? 'Protected Runway gate' : 'Runway gate'} · ${gate?.late ? 'At risk' : 'On schedule'}`,
        statusLabel: gate?.late ? 'Late' : 'On schedule',
        editability: {
          editable: false,
          locked: ms.protected,
          readOnlyReason: 'Owned by Production Plan → Runway (read-only projection).',
          ownerActionHint: 'Open Production Plan → Runway to edit milestones or dependencies.',
        },
        schedule: {
          kind: 'fixed-instant',
          utcIso: new Date(utcMs).toISOString(),
          schedulingZone: schedZone,
          offsetMinutes: offsetMin,
          offsetLabel: formatOffsetMinutes(offsetMin),
          localIso: new Date(utcMs).toISOString(),
          disambiguation: 'unique',
          provenance: 'owner-record',
        },
        endUtcIso: new Date(utcMs).toISOString(),
        displayDay,
        permittedWindow: null,
        actualEvidence: {
          state: 'none',
          actualTimestampIso: null,
          receiptRefs: [],
          verificationState: null,
          isSimulated: false,
        },
        issues,
        staleOrMissingSource: false,
      });
    }

    for (const row of schedule.result.rows) {
      const startUtc = runwayIso(row.start);
      const finishUtc = runwayIso(row.finish);
      const startMs = Date.parse(startUtc);
      const finishMs = Date.parse(finishUtc);
      if (!Number.isFinite(startMs) || !Number.isFinite(finishMs)) continue;

      const item = itemById.get(row.id);
      const task = taskById.get(row.id);
      const actual = actualById.get(row.id);
      const rawZone = (task && calZoneById.get(task.calendar)) ?? planZone;
      const schedZone = isValidIanaTimezone(rawZone) ? rawZone : 'UTC';
      const offsetMin = offsetMinutesAt(startMs, schedZone);
      const id = calendarEventId('runway-task', workspace.workspaceId, project.projectId, row.id);
      if (seen.has(id)) continue;
      seen.add(id);

      const displayDay = calendarDayInZone(finishMs, zone);
      const depRefs = schedule.plan.edges
        .filter((e) => e.to === row.id)
        .map((e) => `${e.from}:${e.type}`);
      const resRefs = task ? task.demand.map((d) => d.resource) : [];

      const actualEvidence: CalendarActualEvidence = actual
        ? {
            state: 'observed-runway',
            actualTimestampIso: actual.finished ?? actual.asOf,
            receiptRefs: [actual.id],
            verificationState: actual.finished ? 'finished' : 'in-progress',
            isSimulated: Boolean(schedule.ctx.fixture),
          }
        : {
            state: 'none',
            actualTimestampIso: null,
            receiptRefs: [],
            verificationState: null,
            isSimulated: false,
          };

      out.push({
        id,
        kind: 'runway-task',
        runwayItemId: row.id,
        lane: task?.lane ?? null,
        critical: row.critical,
        protectedGate: false,
        late: row.float < 0,
        dependencyRefs: depRefs,
        resourceRefs: resRefs,
        scope: scopeDesc,
        channelRef: null,
        channelLabel: null,
        channelTimezone: null,
        seriesRef: project.origin?.seriesId ?? null,
        episodeRef: project.origin?.episodeId ?? null,
        source: {
          module: 'Runway',
          entityKind: 'Task',
          entityId: row.id,
          revision: schedule.revision,
          provenance: 'canonical-owner',
          deepLink,
        },
        title: item?.title ?? row.id,
        subtitle: `${task?.lane ?? 'Runway'} · ${row.critical ? 'Critical path' : 'Float available'} · ${row.id}`,
        statusLabel: row.critical ? 'Critical path' : 'Scheduled task',
        editability: {
          editable: false,
          locked: false,
          readOnlyReason: 'Owned by Production Plan → Runway (read-only projection).',
          ownerActionHint: 'Open Production Plan → Runway to edit work items or execution lanes.',
        },
        schedule: {
          kind: 'fixed-instant',
          utcIso: new Date(startMs).toISOString(),
          schedulingZone: schedZone,
          offsetMinutes: offsetMin,
          offsetLabel: formatOffsetMinutes(offsetMin),
          localIso: new Date(startMs).toISOString(),
          disambiguation: 'unique',
          provenance: 'owner-record',
        },
        endUtcIso: new Date(finishMs).toISOString(),
        displayDay,
        permittedWindow: null,
        actualEvidence,
        issues: [],
        staleOrMissingSource: false,
      });
    }
  }

  return out;
}

/**
 * Adapter 4: Projects Distribution V29 intents and waves with calendarRequestRef.
 * Missing or unlinked scheduling requests are explicitly projected as `unresolved-request` proposals
 * (NEVER automatically confirmed and NEVER assigned fabricated dates).
 */
export function projectDistributionCalendarRequests(
  catalog: CatalogState,
  channelsDataset: ChannelsFixtureDataset | undefined,
  windowLookup: ReadonlyMap<string, CalendarSchedulingWindow>,
  windowIssues: ReadonlyMap<string, readonly CalendarProjectionIssue[]>,
  channelsById: ReadonlyMap<string, CalendarChannelProjection>,
  scope: CalendarScopeQuery,
  displayZone: string,
  includeLegacyFixtures = false,
): readonly DistributionRequestProjection[] {
  if (!channelsDataset) return [];
  const out: DistributionRequestProjection[] = [];
  const seen = new Set<string>();
  const zone = isValidIanaTimezone(displayZone) ? displayZone : 'UTC';
  const v29 = channelsDataset.v29Distribution;

  // 1. Project DistributionIntentPayload items strictly matching workspace & optional project
  for (const intent of v29.intentPayloads) {
    const plan = v29.plans.find((p) => p.revisionId === intent.distributionPlanRevisionRef);
    const scopedV27Plan = channelsDataset.distributionPlans.find(
      (p) =>
        p.workspaceId === intent.workspaceId &&
        (`${p.id}@r${p.revision}` === intent.distributionPlanRevisionRef ||
          intent.distributionPlanRevisionRef.startsWith(`${p.id}@`)),
    );
    const linkedProjectId = plan?.projectRefs[0] ?? scopedV27Plan?.projectId ?? null;
    if (
      !scopeMatchesProject(
        catalog,
        scope,
        intent.workspaceId,
        linkedProjectId,
        includeLegacyFixtures,
      )
    ) {
      continue;
    }

    // Respect archived workspace/project lifecycle when present in CatalogState
    const ws = findWorkspace(catalog, intent.workspaceId);
    if (ws?.archived) continue;
    const proj = linkedProjectId
      ? findProject(catalog, { workspaceId: intent.workspaceId, projectId: linkedProjectId })
      : undefined;
    if (proj && !isProjectActiveInCatalog(catalog, proj)) continue;

    const id = calendarEventId(
      'distribution-request',
      intent.workspaceId,
      linkedProjectId,
      intent.id,
    );
    if (seen.has(id)) continue;
    seen.add(id);

    const lifecycle = deriveIntentLifecycle({ intentId: intent.id, events: v29.intentEvents });
    const isStale = lifecycle === 'invalidated' || lifecycle === 'superseded';

    const winKey = intent.calendarRequestRef
      ? `${intent.workspaceId}:${intent.calendarRequestRef}`
      : null;
    const matchedWindow = winKey ? windowLookup.get(winKey) : undefined;
    const channel = channelsById.get(intent.destinationChannelRef);
    const issues: CalendarProjectionIssue[] = [];

    if (isStale) {
      issues.push({
        code: 'STALE_SOURCE_REFERENCE',
        severity: 'blocking',
        summary: `Distribution intent ${intent.id} lifecycle is "${lifecycle}".`,
        sourceRef: intent.id,
      });
    }

    let proposalState: DistributionRequestProjection['proposalState'];
    let schedule: SchedulePoint = { kind: 'unscheduled' };
    let displayDay: string | null = null;
    let permittedWindow: SchedulingWindowSpec | null = null;
    let endUtcIso: string | null = null;
    let staleOrMissingSource = isStale;

    if (!intent.calendarRequestRef || !matchedWindow) {
      proposalState = isStale ? 'stale-intent' : 'unresolved-request';
      staleOrMissingSource = true;
      issues.push({
        code: 'MISSING_CALENDAR_REQUEST',
        severity: 'warning',
        summary: intent.calendarRequestRef
          ? `Distribution intent ${intent.id} references missing Calendar request "${intent.calendarRequestRef}" (unresolved proposal).`
          : `Distribution intent ${intent.id} has no scheduled Calendar window yet (unresolved proposal).`,
        sourceRef: intent.calendarRequestRef ?? intent.id,
      });
    } else {
      proposalState = isStale
        ? 'stale-intent'
        : matchedWindow.status === 'confirmed'
          ? 'confirmed-window'
          : 'proposed-window';
      schedule = matchedWindow.schedule;
      permittedWindow = matchedWindow.permittedWindow;
      endUtcIso = matchedWindow.permittedWindow?.endUtcIso ?? null;
      if (schedule.kind === 'fixed-instant') {
        displayDay = calendarDayInZone(schedule.utcIso, zone);
      } else if (schedule.kind === 'wall-clock-intent' && schedule.selectedUtcIso) {
        displayDay = calendarDayInZone(schedule.selectedUtcIso, zone);
      }
      const winIss = windowIssues.get(winKey!);
      if (winIss) issues.push(...winIss);
    }

    const deepLink = `/channels/distribution?workspace=${encodeURIComponent(intent.workspaceId)}${linkedProjectId ? `&project=${encodeURIComponent(linkedProjectId)}` : ''}`;

    out.push({
      id,
      kind: 'distribution-request',
      intentId: intent.id,
      planRevisionRef: intent.distributionPlanRevisionRef,
      bindingRevisionRef: intent.destinationBindingRevisionRef,
      waveRef: intent.waveRef,
      calendarRequestRef: intent.calendarRequestRef,
      proposalState,
      dependencyRefs: [...intent.dependencyRefs],
      pendingPrerequisiteRefs: [...intent.pendingPrerequisiteRefs],
      deliveryModePreference: intent.deliveryModePreference,
      scope: buildScopeDescriptor(catalog, intent.workspaceId, linkedProjectId, channelsDataset),
      channelRef: intent.destinationChannelRef,
      channelLabel: channel?.displayName ?? intent.destinationChannelRef,
      channelTimezone: channel?.configuredTimezone ?? null,
      seriesRef: plan?.seriesRef ?? null,
      episodeRef: plan?.episodeRef ?? null,
      source: {
        module: 'Distribution',
        entityKind: 'DistributionIntentPayload',
        entityId: intent.id,
        revision: intent.destinationBindingRevisionRef,
        provenance: 'canonical-owner',
        deepLink,
      },
      title: `${intent.destinationChannelRef} · ${intent.communicationPurpose} (${intent.waveRef ?? 'Unassigned wave'})`,
      subtitle: `${intent.distributionPlanRevisionRef} · ${intent.readiness}`,
      statusLabel:
        proposalState === 'unresolved-request'
          ? 'Unresolved proposal'
          : proposalState === 'confirmed-window'
            ? 'Confirmed window'
            : proposalState === 'stale-intent'
              ? 'Stale intent'
              : 'Proposed window',
      editability: {
        editable: false,
        locked: true,
        readOnlyReason:
          'DistributionIntentPayload is immutable; request scheduling changes via Calendar or Distribution.',
        ownerActionHint:
          'Open Channels → Distribution to review waves, bindings, and dependencies.',
      },
      schedule,
      endUtcIso,
      displayDay,
      permittedWindow,
      actualEvidence: {
        state: 'none',
        actualTimestampIso: null,
        receiptRefs: [],
        verificationState: null,
        isSimulated: intent.isSimulated,
      },
      issues,
      staleOrMissingSource,
    });
  }

  // 2. Project Distribution waves carrying an explicit calendarRequestRef (e.g., CAL-REQ-S02-W03/W04)
  // that do NOT already have an intent projection for that wave+ref
  const coveredWaveRequests = new Set(
    out
      .filter((e) => e.waveRef && e.calendarRequestRef)
      .map((e) => `${e.scope.workspaceId}:${e.waveRef}:${e.calendarRequestRef}`),
  );

  for (const wave of v29.waves) {
    if (!wave.calendarRequestRef) continue;
    const plan = v29.plans.find(
      (p) => p.id === wave.planId && p.status !== 'superseded' && p.status !== 'archived',
    );
    if (!plan) continue;
    const linkedProjectId = plan.projectRefs[0] ?? null;
    if (
      !scopeMatchesProject(catalog, scope, plan.workspaceId, linkedProjectId, includeLegacyFixtures)
    ) {
      continue;
    }
    const ws = findWorkspace(catalog, plan.workspaceId);
    if (ws?.archived) continue;

    if (coveredWaveRequests.has(`${plan.workspaceId}:${wave.id}:${wave.calendarRequestRef}`)) {
      continue;
    }

    const id = calendarEventId(
      'distribution-request',
      plan.workspaceId,
      linkedProjectId,
      `wave:${wave.planId}:${wave.id}:${wave.calendarRequestRef}`,
    );
    if (seen.has(id)) continue;
    seen.add(id);

    const winKey = `${plan.workspaceId}:${wave.calendarRequestRef}`;
    const matchedWindow = windowLookup.get(winKey);
    const waveDeps = v29.dependencies
      .filter((d) => d.dependent.kind === 'wave' && d.dependent.ref === wave.id)
      .map((d) => d.id);
    const pendingWaveDeps = v29.dependencies
      .filter(
        (d) =>
          d.dependent.kind === 'wave' &&
          d.dependent.ref === wave.id &&
          d.mandatory &&
          !d.currentlySatisfiedInFixture,
      )
      .map((d) => d.id);

    const issues: CalendarProjectionIssue[] = [];
    let proposalState: DistributionRequestProjection['proposalState'];
    let schedule: SchedulePoint = { kind: 'unscheduled' };
    let displayDay: string | null = null;
    let permittedWindow: SchedulingWindowSpec | null = null;
    let endUtcIso: string | null = null;
    let staleOrMissingSource = false;

    if (!matchedWindow) {
      proposalState = 'unresolved-request';
      staleOrMissingSource = true;
      issues.push({
        code: 'MISSING_CALENDAR_REQUEST',
        severity: 'warning',
        summary: `Wave ${wave.code} requests "${wave.calendarRequestRef}", which is not resolved in Calendar yet (unresolved proposal).`,
        sourceRef: wave.calendarRequestRef,
      });
    } else {
      proposalState = matchedWindow.status === 'confirmed' ? 'confirmed-window' : 'proposed-window';
      schedule = matchedWindow.schedule;
      permittedWindow = matchedWindow.permittedWindow;
      endUtcIso = matchedWindow.permittedWindow?.endUtcIso ?? null;
      if (schedule.kind === 'fixed-instant') {
        displayDay = calendarDayInZone(schedule.utcIso, zone);
      } else if (schedule.kind === 'wall-clock-intent' && schedule.selectedUtcIso) {
        displayDay = calendarDayInZone(schedule.selectedUtcIso, zone);
      }
      const winIss = windowIssues.get(winKey);
      if (winIss) issues.push(...winIss);
    }

    out.push({
      id,
      kind: 'distribution-request',
      intentId: null,
      planRevisionRef: plan.revisionId,
      bindingRevisionRef: null,
      waveRef: wave.id,
      calendarRequestRef: wave.calendarRequestRef,
      proposalState,
      dependencyRefs: waveDeps,
      pendingPrerequisiteRefs: pendingWaveDeps,
      deliveryModePreference: null,
      scope: buildScopeDescriptor(catalog, plan.workspaceId, linkedProjectId, channelsDataset),
      channelRef: null,
      channelLabel: null,
      channelTimezone: null,
      seriesRef: plan.seriesRef,
      episodeRef: plan.episodeRef,
      source: {
        module: 'Distribution',
        entityKind: 'DistributionWave',
        entityId: wave.id,
        revision: `${plan.revisionId}#w${wave.revision}`,
        provenance: 'canonical-owner',
        deepLink: `/channels/distribution?workspace=${encodeURIComponent(plan.workspaceId)}`,
      },
      title: wave.title,
      subtitle: `${plan.campaignLabel} · ${wave.purpose}`,
      statusLabel:
        proposalState === 'unresolved-request'
          ? 'Unresolved proposal'
          : proposalState === 'confirmed-window'
            ? 'Confirmed window'
            : 'Proposed window',
      editability: {
        editable: false,
        locked: false,
        readOnlyReason: 'Owned by Channels → Distribution waves (read-only projection).',
        ownerActionHint: 'Open Channels → Distribution to manage waves and schedule requests.',
      },
      schedule,
      endUtcIso,
      displayDay,
      permittedWindow,
      actualEvidence: {
        state: 'none',
        actualTimestampIso: null,
        receiptRefs: [],
        verificationState: null,
        isSimulated: plan.isSimulated,
      },
      issues,
      staleOrMissingSource,
    });
  }

  return out;
}

/**
 * Adapter 5: Projects Publishing V30 `Release[]` and Channels V27 `ReleasePackage[]` read-only.
 * Never modifies Publishing status, authorization, or historical receipts; distinguishes simulated vs user-reported vs none.
 */
export function projectPublishingReleases(
  catalog: CatalogState,
  channelsDataset: ChannelsFixtureDataset | undefined,
  publishingV30Items: readonly PublishingV30Release[] | undefined,
  windowLookup: ReadonlyMap<string, CalendarSchedulingWindow>,
  windowIssues: ReadonlyMap<string, readonly CalendarProjectionIssue[]>,
  channelsById: ReadonlyMap<string, CalendarChannelProjection>,
  scope: CalendarScopeQuery,
  displayZone: string,
  clockIso: string,
  includeLegacyFixtures = false,
): readonly PublishingReleaseProjection[] {
  if (!channelsDataset) return [];
  const out: PublishingReleaseProjection[] = [];
  const seen = new Set<string>();
  const zone = isValidIanaTimezone(displayZone) ? displayZone : 'UTC';

  // 1. Publishing V30 canonical Release items (when present for exact workspace)
  for (const item of publishingV30Items ?? []) {
    const p = item.head.payload;
    const plan = channelsDataset.v29Distribution.plans.find(
      (pl) => pl.revisionId === p.intent.distributionPlanRevisionRef,
    );
    const linkedProjectId = plan?.projectRefs[0] ?? null;
    if (!scopeMatchesProject(catalog, scope, p.workspace, linkedProjectId, includeLegacyFixtures)) {
      continue;
    }
    const ws = findWorkspace(catalog, p.workspace);
    if (ws?.archived) continue;

    const inspected = inspectPublishingV30(channelsDataset, item, p.workspace);
    const id = calendarEventId(
      'publishing-release',
      p.workspace,
      linkedProjectId,
      `v30:${item.head.id}`,
    );
    if (seen.has(id)) continue;
    seen.add(id);

    const w = p.window;
    const openMs = parseStrictUtcMs(w.open);
    const endMs = parseStrictUtcMs(w.end);
    const winZoneValid = isValidIanaTimezone(w.zone);
    const issues: CalendarProjectionIssue[] = [];

    if (!winZoneValid) {
      issues.push({
        code: 'INVALID_TIMEZONE',
        severity: 'blocking',
        summary: `Publishing V30 release ${item.head.id} has invalid window timezone "${w.zone}".`,
        sourceRef: item.head.id,
      });
    }

    const permittedWindow: SchedulingWindowSpec | null =
      winZoneValid && Number.isFinite(openMs) && Number.isFinite(endMs)
        ? {
            openUtcIso: new Date(openMs).toISOString(),
            endUtcIso: new Date(endMs).toISOString(),
            zone: w.zone,
            inclusivity: 'half-open',
            policy: w.policy,
            graceSeconds: w.graceSeconds,
          }
        : null;

    if (permittedWindow) {
      const evalWin = evaluateSchedulingWindow(permittedWindow, clockIso);
      if (evalWin.state === 'expired') {
        issues.push({
          code: 'WINDOW_EXPIRED',
          severity: 'blocking',
          summary: `Release window for ${item.head.id} expired (${w.end}, policy: ${w.policy}).`,
          sourceRef: w.ref ?? item.head.id,
        });
      }
    }

    let staleOrMissingSource = false;
    if (w.ref) {
      const matched = windowLookup.get(`${p.workspace}:${w.ref}`);
      if (!matched) {
        staleOrMissingSource = true;
        issues.push({
          code: 'MISSING_CALENDAR_WINDOW',
          severity: 'blocking',
          summary: `Publishing V30 release ${item.head.id} references missing Calendar window "${w.ref}".`,
          sourceRef: w.ref,
        });
      } else {
        const winUtc = matched.schedule.kind === 'fixed-instant' ? matched.schedule.utcIso : null;
        if (winUtc && winUtc !== w.open) {
          staleOrMissingSource = true;
          issues.push({
            code: 'STALE_CALENDAR_WINDOW_SNAPSHOT',
            severity: 'blocking',
            summary: `Pinned release window (${w.open}) diverges from current Calendar window "${w.ref}" (${winUtc}); fresh revision and authorization required.`,
            sourceRef: w.ref,
          });
        }
        const wi = windowIssues.get(`${p.workspace}:${w.ref}`);
        if (wi) issues.push(...wi);
      }
    }

    const schedZone = winZoneValid ? w.zone : 'UTC';
    const offsetMin = Number.isFinite(openMs) ? offsetMinutesAt(openMs, schedZone) : 0;
    const schedule: SchedulePoint = Number.isFinite(openMs)
      ? {
          kind: 'fixed-instant',
          utcIso: new Date(openMs).toISOString(),
          schedulingZone: schedZone,
          offsetMinutes: offsetMin,
          offsetLabel: formatOffsetMinutes(offsetMin),
          localIso: new Date(openMs).toISOString(),
          disambiguation: 'unique',
          provenance: 'owner-record',
        }
      : { kind: 'unscheduled' };

    const rec = inspected.records[0];
    const actualEvidence: CalendarActualEvidence = rec
      ? {
          state: rec.verificationState === 'user-reported' ? 'user-reported' : 'simulated',
          actualTimestampIso: rec.publishedAt,
          receiptRefs: [...rec.receiptRefs],
          verificationState: inspected.report?.outcome ?? rec.verificationState,
          isSimulated: rec.origin === 'synthetic-fixture' || item.simulation,
        }
      : {
          state: 'none',
          actualTimestampIso: null,
          receiptRefs: [],
          verificationState: null,
          isSimulated: item.simulation,
        };

    const channel = channelsById.get(p.intent.destinationChannelRef);
    out.push({
      id,
      kind: 'publishing-release',
      releaseId: item.id,
      releaseRevisionId: item.head.id,
      fingerprint: item.head.fingerprint,
      deliveryMode: p.route,
      lifecycleStage: inspected.stage,
      authorizationState: inspected.authority,
      calendarEventRef: w.ref,
      passportRef: p.route === 'manual' ? `${item.head.id}/manifest` : null,
      sourceModel: 'publishing-v30',
      scope: buildScopeDescriptor(catalog, p.workspace, linkedProjectId, channelsDataset),
      channelRef: p.intent.destinationChannelRef,
      channelLabel: channel?.displayName ?? p.intent.destinationChannelRef,
      channelTimezone: channel?.configuredTimezone ?? null,
      seriesRef: plan?.seriesRef ?? null,
      episodeRef: plan?.episodeRef ?? null,
      source: {
        module: 'Publishing',
        entityKind: 'PublishingV30Release',
        entityId: item.id,
        revision: item.head.id,
        provenance: 'canonical-owner',
        deepLink: `/channels/publishing?workspace=${encodeURIComponent(p.workspace)}`,
      },
      title: `${item.label} · ${p.metadata.title}`,
      subtitle: `${inspected.stage} · ${inspected.authority} · ${p.route}`,
      statusLabel: inspected.stage,
      editability: {
        editable: false,
        locked: inspected.locked || inspected.occupied,
        readOnlyReason:
          'Owned by Channels → Publishing (read-only lifecycle & window snapshot projection).',
        ownerActionHint: 'Open Channels → Publishing to review preflight, lock, or authorize.',
      },
      schedule,
      endUtcIso: Number.isFinite(endMs) ? new Date(endMs).toISOString() : null,
      displayDay: Number.isFinite(openMs) ? calendarDayInZone(openMs, zone) : null,
      permittedWindow,
      actualEvidence,
      issues,
      staleOrMissingSource,
    });
  }

  // 2. Channels V27 / Scoped Bridge ReleasePackage items (exact workspace & project scope)
  for (const rel of channelsDataset.releasePackages) {
    if (rel.status === 'superseded') continue;
    if (
      !scopeMatchesProject(catalog, scope, rel.workspaceId, rel.projectId, includeLegacyFixtures)
    ) {
      continue;
    }

    const ws = findWorkspace(catalog, rel.workspaceId);
    if (ws?.archived) continue;
    const proj = findProject(catalog, { workspaceId: rel.workspaceId, projectId: rel.projectId });
    if (proj && !isProjectActiveInCatalog(catalog, proj)) continue;

    const id = calendarEventId(
      'publishing-release',
      rel.workspaceId,
      rel.projectId,
      `v27:${rel.revisionId}`,
    );
    if (seen.has(id)) continue;
    seen.add(id);

    const issues: CalendarProjectionIssue[] = [];
    let staleOrMissingSource = false;
    let schedule: SchedulePoint = { kind: 'unscheduled' };
    let endUtcIso: string | null = null;
    let displayDay: string | null = null;
    let permittedWindow: SchedulingWindowSpec | null = null;

    if (rel.calendarEventRef) {
      const sameWsWin = windowLookup.get(`${rel.workspaceId}:${rel.calendarEventRef}`);
      if (!sameWsWin) {
        staleOrMissingSource = true;
        const foreignExists = channelsDataset.calendarEvents.some(
          (c) => c.id === rel.calendarEventRef && c.workspaceId !== rel.workspaceId,
        );
        issues.push({
          code: foreignExists ? 'FOREIGN_CALENDAR_REFERENCE' : 'MISSING_CALENDAR_WINDOW',
          severity: 'blocking',
          summary: foreignExists
            ? `Release ${rel.revisionId} references Calendar event "${rel.calendarEventRef}" belonging to another workspace.`
            : `Release ${rel.revisionId} references missing Calendar window "${rel.calendarEventRef}".`,
          sourceRef: rel.calendarEventRef,
        });
      } else {
        schedule = sameWsWin.schedule;
        permittedWindow = sameWsWin.permittedWindow;
        endUtcIso = sameWsWin.permittedWindow?.endUtcIso ?? null;
        if (schedule.kind === 'fixed-instant') {
          displayDay = calendarDayInZone(schedule.utcIso, zone);
        } else if (schedule.kind === 'wall-clock-intent' && schedule.selectedUtcIso) {
          displayDay = calendarDayInZone(schedule.selectedUtcIso, zone);
        }
        const wi = windowIssues.get(`${rel.workspaceId}:${rel.calendarEventRef}`);
        if (wi) issues.push(...wi);
      }
    }

    const latestAuth = channelsDataset.authorizations.findLast(
      (a) => a.releaseRevisionRef === rel.revisionId,
    );
    const authorizationState = !latestAuth
      ? 'Not authorized'
      : latestAuth.revoked
        ? 'Revoked'
        : latestAuth.releaseFingerprint !== rel.releaseFingerprint
          ? 'Fingerprint mismatch'
          : 'Authorized (simulation)';

    const pub = channelsDataset.publicationRecords.find(
      (p) => p.workspaceId === rel.workspaceId && p.releasePackageRevisionRef === rel.revisionId,
    );
    const receipts = pub
      ? channelsDataset.publicationReceipts.filter((r) => r.publicationRecordRef === pub.id)
      : [];
    const actualEvidence: CalendarActualEvidence = pub
      ? {
          state:
            pub.verificationState === 'user-reported' ||
            receipts.some((r) => r.kind === 'user-reported')
              ? 'user-reported'
              : pub.publicationOutcome === 'outcome-unknown'
                ? 'unknown'
                : 'simulated',
          actualTimestampIso: pub.publishedAt,
          receiptRefs: [...pub.receiptRefs],
          verificationState: pub.verificationState,
          isSimulated:
            pub.origin === 'synthetic-fixture' ||
            receipts.some((r) => r.kind === 'synthetic' || r.origin === 'synthetic-fixture'),
        }
      : {
          state: 'none',
          actualTimestampIso: null,
          receiptRefs: [],
          verificationState: null,
          isSimulated: false,
        };

    const passport = channelsDataset.manualPackages.find(
      (m) => m.workspaceId === rel.workspaceId && m.releaseRevisionRef === rel.revisionId,
    );
    const channel = channelsById.get(rel.targetChannelRef);
    const plan = channelsDataset.distributionPlans.find((p) => p.id === rel.distributionPlanRef);

    out.push({
      id,
      kind: 'publishing-release',
      releaseId: rel.id,
      releaseRevisionId: rel.revisionId,
      fingerprint: rel.releaseFingerprint,
      deliveryMode: rel.deliveryMode,
      lifecycleStage: rel.status,
      authorizationState,
      calendarEventRef: rel.calendarEventRef,
      passportRef: passport?.id ?? null,
      sourceModel: 'channels-v27',
      scope: buildScopeDescriptor(catalog, rel.workspaceId, rel.projectId, channelsDataset),
      channelRef: rel.targetChannelRef,
      channelLabel: channel?.displayName ?? rel.targetChannelRef,
      channelTimezone: channel?.configuredTimezone ?? null,
      seriesRef: plan?.seriesRef ?? null,
      episodeRef: plan?.episodeRef ?? null,
      source: {
        module: 'Publishing',
        entityKind: 'ReleasePackage',
        entityId: rel.id,
        revision: rel.revisionId,
        provenance: 'canonical-owner',
        deepLink: `/channels/publishing?workspace=${encodeURIComponent(rel.workspaceId)}&project=${encodeURIComponent(rel.projectId)}`,
      },
      title: rel.title,
      subtitle: `${rel.status} · ${authorizationState} · ${rel.releaseWindowLabel}`,
      statusLabel: pub?.publicationOutcome === 'published' ? 'Published (sim)' : rel.status,
      editability: {
        editable: false,
        locked: rel.immutableLocked || rel.status === 'authorized' || Boolean(pub),
        readOnlyReason:
          'Owned by Channels → Publishing (locked releases require revision branching and fresh authorization).',
        ownerActionHint: 'Open Channels → Publishing to inspect preflight, branch, or authorize.',
      },
      schedule,
      endUtcIso,
      displayDay,
      permittedWindow,
      actualEvidence,
      issues,
      staleOrMissingSource,
    });
  }

  return out;
}

/**
 * Adapter 6: Projects standalone canonical CalendarSchedulingWindow entities (and isolated legacy fixtures when requested).
 */
export function projectCalendarWindows(
  catalog: CatalogState,
  windows: readonly CalendarSchedulingWindow[],
  windowIssues: ReadonlyMap<string, readonly CalendarProjectionIssue[]>,
  channelsDataset: ChannelsFixtureDataset | undefined,
  channelsById: ReadonlyMap<string, CalendarChannelProjection>,
  scope: CalendarScopeQuery,
  displayZone: string,
  includeLegacyFixtures = false,
  options?: {
    readonly workspaceById: ReadonlyMap<string, Workspace>;
    readonly projectByKey: ReadonlyMap<string, Project>;
    readonly linkedReleasesByWindowKey: ReadonlyMap<string, readonly string[]>;
    readonly range?: CalendarReadQuery['range'];
    readonly rangeBounds: ZonedRangeBounds | null;
    readonly includeUnscheduled: boolean;
    readonly skippedStats: { totalCount: number; unscheduledCount: number };
    readonly getWindowIssues: (win: CalendarSchedulingWindow) => readonly CalendarProjectionIssue[];
  },
): readonly CalendarWindowProjection[] {
  const out: CalendarWindowProjection[] = [];
  const seen = new Set<string>();
  const zone = isValidIanaTimezone(displayZone) ? displayZone : 'UTC';
  const hasRangeFilter = Boolean(options?.range);
  const rangeBounds = options?.rangeBounds ?? null;
  const includeUnscheduled = options?.includeUnscheduled ?? true;

  for (const win of windows) {
    if (
      !scopeMatchesProject(catalog, scope, win.workspaceId, win.projectId, includeLegacyFixtures)
    ) {
      continue;
    }
    const ws = options
      ? options.workspaceById.get(win.workspaceId)
      : findWorkspace(catalog, win.workspaceId);
    if (ws?.archived) continue;
    const proj = win.projectId
      ? options
        ? options.projectByKey.get(`${win.workspaceId}:${win.projectId}`)
        : findProject(catalog, { workspaceId: win.workspaceId, projectId: win.projectId })
      : undefined;
    if (win.bookingKind && win.projectId && !proj) continue;
    if (
      proj &&
      (proj.archived ||
        !ws ||
        ws.archived ||
        proj.status === 'Completed' ||
        proj.status === 'Cancelled')
    ) {
      continue;
    }

    const id = calendarEventId('calendar-window', win.workspaceId, win.projectId, win.id);
    if (seen.has(id)) continue;
    seen.add(id);

    // Range-first pruning: skip expensive projection/formatter work for out-of-range windows
    // while keeping exact coverage counts identical.
    if (hasRangeFilter) {
      const startUtcIso =
        win.schedule.kind === 'fixed-instant'
          ? win.schedule.utcIso
          : win.schedule.kind === 'wall-clock-intent'
            ? win.schedule.selectedUtcIso
            : null;
      const isUnscheduled = win.schedule.kind === 'unscheduled';
      if (isUnscheduled || !startUtcIso) {
        if (!includeUnscheduled) {
          options!.skippedStats.totalCount += 1;
          if (isUnscheduled) options!.skippedStats.unscheduledCount += 1;
          continue;
        }
      } else if (!rangeBounds) {
        options!.skippedStats.totalCount += 1;
        continue;
      } else {
        const startMs = Date.parse(startUtcIso);
        const endIso = win.permittedWindow?.endUtcIso ?? null;
        const endMs = endIso ? Date.parse(endIso) : startMs;
        if (Number.isFinite(startMs)) {
          const safeEndMs = Number.isFinite(endMs) && endMs >= startMs ? endMs : startMs;
          if (
            !intervalsIntersect(startMs, safeEndMs, rangeBounds.startUtcMs, rangeBounds.endUtcMs)
          ) {
            options!.skippedStats.totalCount += 1;
            continue;
          }
        } else if (!includeUnscheduled) {
          options!.skippedStats.totalCount += 1;
          continue;
        }
      }
    }

    const linkedReleases = options
      ? [...(options.linkedReleasesByWindowKey.get(`${win.workspaceId}:${win.id}`) ?? [])]
      : (channelsDataset?.releasePackages ?? [])
          .filter(
            (r) =>
              r.workspaceId === win.workspaceId &&
              r.calendarEventRef === win.id &&
              r.status !== 'superseded',
          )
          .map((r) => r.revisionId);

    const channel = win.channelRef ? channelsById.get(win.channelRef) : undefined;
    let displayDay: string | null = null;
    if (win.schedule.kind === 'fixed-instant') {
      displayDay = calendarDayInZone(win.schedule.utcIso, zone);
    } else if (win.schedule.kind === 'wall-clock-intent' && win.schedule.selectedUtcIso) {
      displayDay = calendarDayInZone(win.schedule.selectedUtcIso, zone);
    }

    const issues = options
      ? [...options.getWindowIssues(win)]
      : [...(windowIssues.get(`${win.workspaceId}:${win.id}`) ?? [])];
    if (win.channelRef && (!channel || channel.timezoneStatus === 'unknown')) {
      issues.push({
        code: 'UNKNOWN_CHANNEL_TIMEZONE',
        severity: 'info',
        summary: `Channel ${win.channelRef} has no configured timezone (remains Unknown until set by user).`,
        sourceRef: win.channelRef,
      });
    }

    const deepLink = ws ? portalHref(ws, 'agenda') : '/calendar';

    out.push({
      id,
      kind: 'calendar-window',
      windowId: win.id,
      windowStatus: win.status,
      ...(win.bookingKind ? { bookingKind: win.bookingKind } : {}),
      ...(win.sourceRequestRef ? { sourceRequestRef: win.sourceRequestRef } : {}),
      ...(win.waveRef ? { waveRef: win.waveRef } : {}),
      ...(win.intentRef ? { intentRef: win.intentRef } : {}),
      ...(win.resourceRefs && win.resourceRefs.length > 0
        ? { resourceRefs: [...win.resourceRefs] }
        : {}),
      linkedReleaseRevisionRefs: linkedReleases,
      scope: buildScopeDescriptor(
        catalog,
        win.workspaceId,
        win.projectId,
        channelsDataset,
        options,
      ),
      channelRef: win.channelRef,
      channelLabel: channel?.displayName ?? win.channelRef,
      channelTimezone: channel?.configuredTimezone ?? null,
      seriesRef: proj?.origin?.seriesId ?? null,
      episodeRef: proj?.origin?.episodeId ?? null,
      source: {
        module: 'Calendar',
        entityKind: 'CalendarSchedulingWindow',
        entityId: win.id,
        revision: `r${win.revision}`,
        provenance: win.provenance,
        deepLink,
      },
      title: win.title,
      subtitle:
        win.provenance === 'legacy-channels-v27-fixture'
          ? `Legacy Channels V27 fixture (read-only) · ${win.status}`
          : `${win.bookingKind ?? 'Calendar window'} · ${win.status}`,
      statusLabel: win.status,
      editability: {
        editable: !win.readOnly && win.status !== 'cancelled' && (!proj || canEdit(catalog, proj)),
        locked:
          win.readOnly || win.status === 'cancelled' || Boolean(proj && !canEdit(catalog, proj)),
        readOnlyReason: win.readOnly
          ? 'Legacy Channels V27 fixture calendar event is read-only.'
          : win.status === 'cancelled'
            ? 'Booking is cancelled (read-only history).'
            : proj && !canEdit(catalog, proj)
              ? `Project "${proj.title}" is ${proj.status} (read-only).`
              : null,
        ownerActionHint: win.readOnly
          ? 'Read-only legacy compatibility fixture'
          : win.bookingKind
            ? 'Open the owning workspace Calendar to edit this booking.'
            : 'Owned by canonical CalendarRepository',
      },
      schedule: win.schedule,
      endUtcIso: win.permittedWindow?.endUtcIso ?? null,
      displayDay,
      permittedWindow: win.permittedWindow,
      actualEvidence: {
        state: 'none',
        actualTimestampIso: null,
        receiptRefs: [],
        verificationState: null,
        isSimulated: win.provenance === 'legacy-channels-v27-fixture',
      },
      issues,
      staleOrMissingSource: false,
    });
  }

  return out;
}

function eventIntersectsRange(
  event: CalendarEventProjection,
  range: CalendarReadQuery['range'],
  rangeBounds: ZonedRangeBounds | null,
  includeUnscheduled: boolean,
): boolean {
  if (!range) return true;
  if (event.schedule.kind === 'unscheduled') {
    return includeUnscheduled;
  }
  if (event.schedule.kind === 'date-only') {
    if (range.kind === 'day-span') {
      return event.schedule.day >= range.startDay && event.schedule.day <= range.endDay;
    }
    if (!rangeBounds) return false;
    const startDay = calendarDayInZone(rangeBounds.startUtcMs, rangeBounds.zone);
    const endDay = calendarDayInZone(rangeBounds.endUtcMs - 1, rangeBounds.zone);
    if (!startDay || !endDay) return false;
    return event.schedule.day >= startDay && event.schedule.day <= endDay;
  }
  if (!rangeBounds) return false;

  const startUtcIso =
    event.schedule.kind === 'fixed-instant' ? event.schedule.utcIso : event.schedule.selectedUtcIso;
  if (!startUtcIso) {
    return includeUnscheduled;
  }
  const startMs = Date.parse(startUtcIso);
  const endMs = event.endUtcIso ? Date.parse(event.endUtcIso) : startMs;
  if (!Number.isFinite(startMs)) return includeUnscheduled;
  const safeEndMs = Number.isFinite(endMs) && endMs >= startMs ? endMs : startMs;
  return intervalsIntersect(startMs, safeEndMs, rangeBounds.startUtcMs, rangeBounds.endUtcMs);
}

function eventSortKey(e: CalendarEventProjection): string {
  const timeKey =
    e.schedule.kind === 'fixed-instant'
      ? e.schedule.utcIso
      : e.schedule.kind === 'date-only'
        ? `${e.schedule.day}T00:00:00.000Z`
        : e.schedule.kind === 'wall-clock-intent' && e.schedule.selectedUtcIso
          ? e.schedule.selectedUtcIso
          : '9999-99-99T99:99:99.999Z';
  return `${timeKey}|${e.kind}|${e.id}`;
}

/**
 * Pure top-level scoped Calendar projection aggregator returning a deeply frozen, detached snapshot.
 */
export function buildCalendarReadSnapshot(
  sources: CalendarProjectionSources,
  query: CalendarReadQuery,
): CalendarReadSnapshot {
  const clockIso = sources.clock.nowIso();
  const clockMs = parseStrictUtcMs(clockIso);
  const fastClock: TemporalClock = Number.isFinite(clockMs)
    ? { nowIso: () => clockIso, nowMs: () => clockMs }
    : sources.clock;
  const displayZone =
    query.displayZone && isValidIanaTimezone(query.displayZone) ? query.displayZone.trim() : 'UTC';
  const includeRunway = query.includeRunway ?? true;
  const includeChannels = query.includeChannels ?? true;
  const includeLegacyFixtures = query.includeLegacyFixtures ?? false;
  const includeUnscheduled = query.includeUnscheduled ?? true;
  const includeStandaloneWindows = query.includeStandaloneWindows ?? true;

  const sourcesEvaluated: CalendarSourceModule[] = ['Workspaces', 'Calendar'];
  if (includeRunway) sourcesEvaluated.push('Runway');
  if (includeChannels && sources.channelsDataset) {
    sourcesEvaluated.push('Distribution', 'Publishing');
  }

  // Pre-index lookup maps once per snapshot build (eliminates O(W * R) and O(N * P) scans).
  const workspaceById = new Map<string, Workspace>();
  for (const w of sources.catalog.workspaces) workspaceById.set(w.workspaceId, w);
  const projectByKey = new Map<string, Project>();
  for (const p of sources.catalog.projects) projectByKey.set(`${p.workspaceId}:${p.projectId}`, p);
  const linkedReleasesByWindowKey = new Map<string, string[]>();
  if (sources.channelsDataset) {
    for (const r of sources.channelsDataset.releasePackages) {
      if (r.status === 'superseded' || !r.calendarEventRef) continue;
      const key = `${r.workspaceId}:${r.calendarEventRef}`;
      const list = linkedReleasesByWindowKey.get(key);
      if (list) list.push(r.revisionId);
      else linkedReleasesByWindowKey.set(key, [r.revisionId]);
    }
  }

  // Compute rangeBounds once before standalone window projection to enable range-first pruning.
  let rangeBounds: ZonedRangeBounds | null = null;
  if (query.range) {
    if (query.range.kind === 'day-span') {
      rangeBounds = zonedDaySpanBounds(query.range.startDay, query.range.endDay, displayZone);
    } else {
      const s = parseStrictUtcMs(query.range.startUtcIso);
      const e = parseStrictUtcMs(query.range.endUtcIso);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
        rangeBounds = {
          startUtcMs: s,
          endUtcMs: e,
          startUtcIso: new Date(s).toISOString(),
          endUtcIso: new Date(e).toISOString(),
          zone: displayZone,
          durationMinutes: Math.round((e - s) / 60_000),
        };
      }
    }
  }

  // Merge canonical windows + read-only legacy fixtures (canonical wins on identical (ws, id), never mutating legacy).
  const windowLookup = new Map<string, CalendarSchedulingWindow>();
  const windowIssues = new Map<string, readonly CalendarProjectionIssue[]>();

  if (includeLegacyFixtures && sources.channelsDataset) {
    const legacy = projectLegacyChannelsCalendarFixtures(
      sources.channelsDataset,
      query.scope,
      clockIso,
    );
    for (const w of legacy.windows) {
      windowLookup.set(`${w.workspaceId}:${w.id}`, w);
    }
    for (const [k, v] of legacy.issuesByWindowId) {
      windowIssues.set(k, v);
    }
  }

  const computeCanonicalWindowIssues = (
    w: CalendarSchedulingWindow,
  ): readonly CalendarProjectionIssue[] => {
    const key = `${w.workspaceId}:${w.id}`;
    const existing = windowIssues.get(key);
    if (existing) return existing;
    const iss: CalendarProjectionIssue[] = [];
    if (w.schedule.kind === 'wall-clock-intent') {
      if (w.schedule.resolution.kind === 'ambiguous' && !w.schedule.selectedUtcIso) {
        iss.push({
          code: 'UNRESOLVED_DST_FOLD',
          severity: 'blocking',
          summary: `Window ${w.id} has an unresolved DST fold at ${w.schedule.wallIso} (${w.schedule.schedulingZone}).`,
          sourceRef: w.id,
        });
      } else if (w.schedule.resolution.kind === 'nonexistent') {
        iss.push({
          code: 'DST_GAP_NONEXISTENT',
          severity: 'blocking',
          summary: `Window ${w.id} targets nonexistent DST gap time ${w.schedule.wallIso} (${w.schedule.schedulingZone}).`,
          sourceRef: w.id,
        });
      } else if (w.schedule.resolution.kind === 'invalid-zone') {
        iss.push({
          code: 'INVALID_TIMEZONE',
          severity: 'blocking',
          summary: `Window ${w.id} specifies invalid timezone "${w.schedule.schedulingZone}".`,
          sourceRef: w.id,
        });
      }
    }
    if (w.permittedWindow) {
      const ev = evaluateSchedulingWindow(w.permittedWindow, fastClock);
      if (ev.state === 'expired') {
        iss.push({
          code: 'WINDOW_EXPIRED',
          severity: 'warning',
          summary: `Window ${w.id} expired at ${w.permittedWindow.endUtcIso}.`,
          sourceRef: w.id,
        });
      }
    }
    windowIssues.set(key, iss);
    if (w.sourceRequestRef && w.status !== 'cancelled') {
      windowIssues.set(`${w.workspaceId}:${w.sourceRequestRef}`, iss);
    }
    return iss;
  };

  for (const w of sources.canonicalWindows) {
    const ws = workspaceById.get(w.workspaceId);
    const allowed =
      scopeMatchesWorkspace(query.scope, w.workspaceId) &&
      (ws ? !ws.archived : includeLegacyFixtures);
    if (!allowed) continue;
    const key = `${w.workspaceId}:${w.id}`;
    windowLookup.set(key, w);
    if (w.sourceRequestRef && w.status !== 'cancelled') {
      windowLookup.set(`${w.workspaceId}:${w.sourceRequestRef}`, w);
    }
    // Precompute eagerly only for windows linked to Distribution/Publishing or when un-ranged;
    // standalone out-of-range windows defer evaluation until actually projected.
    if (
      !query.range ||
      (w.sourceRequestRef !== null && w.status !== 'cancelled') ||
      linkedReleasesByWindowKey.has(key)
    ) {
      computeCanonicalWindowIssues(w);
    }
  }

  // Deduplicate allScopedWindows strictly by (workspaceId, window.id)
  const uniqueScopedWindows = new Map<string, CalendarSchedulingWindow>();
  for (const w of windowLookup.values()) {
    uniqueScopedWindows.set(`${w.workspaceId}:${w.id}`, w);
  }
  const allScopedWindows = [...uniqueScopedWindows.values()];
  const channels = includeChannels
    ? projectChannelIdentities(
        sources.catalog,
        sources.channelsDataset,
        query.scope,
        includeLegacyFixtures,
      )
    : [];
  const channelsById = new Map(channels.map((c) => [c.channelId, c]));
  const skippedStats = { totalCount: 0, unscheduledCount: 0 };

  const allInScopeEvents: CalendarEventProjection[] = [
    ...projectWorkspaceMilestones(sources.catalog, query.scope),
    ...(includeRunway
      ? projectRunwayScheduleItems(
          sources.catalog,
          sources.runwaySchedules,
          query.scope,
          displayZone,
        )
      : []),
    ...(includeChannels
      ? projectDistributionCalendarRequests(
          sources.catalog,
          sources.channelsDataset,
          windowLookup,
          windowIssues,
          channelsById,
          query.scope,
          displayZone,
          includeLegacyFixtures,
        )
      : []),
    ...(includeChannels
      ? projectPublishingReleases(
          sources.catalog,
          sources.channelsDataset,
          sources.publishingV30Items,
          windowLookup,
          windowIssues,
          channelsById,
          query.scope,
          displayZone,
          clockIso,
          includeLegacyFixtures,
        )
      : []),
    ...(includeStandaloneWindows
      ? projectCalendarWindows(
          sources.catalog,
          allScopedWindows,
          windowIssues,
          sources.channelsDataset,
          channelsById,
          query.scope,
          displayZone,
          includeLegacyFixtures,
          {
            workspaceById,
            projectByKey,
            linkedReleasesByWindowKey,
            range: query.range,
            rangeBounds,
            includeUnscheduled,
            skippedStats,
            getWindowIssues: computeCanonicalWindowIssues,
          },
        )
      : []),
  ];

  // Deduplicate defensively by stable ID
  const dedupedMap = new Map<string, CalendarEventProjection>();
  for (const ev of allInScopeEvents) {
    if (!dedupedMap.has(ev.id)) dedupedMap.set(ev.id, ev);
  }
  const dedupedInScope = [...dedupedMap.values()];

  const visibleWithKeys = dedupedInScope
    .filter((ev) => eventIntersectsRange(ev, query.range, rangeBounds, includeUnscheduled))
    .map((ev) => ({ ev, key: eventSortKey(ev) }));
  visibleWithKeys.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const visibleEvents = visibleWithKeys.map((item) => item.ev);

  const unscheduledCount =
    dedupedInScope.filter((e) => e.schedule.kind === 'unscheduled').length +
    skippedStats.unscheduledCount;
  const missingSourceCount = dedupedInScope.filter((e) =>
    e.issues.some(
      (i) =>
        i.code === 'MISSING_CALENDAR_REQUEST' ||
        i.code === 'MISSING_CALENDAR_WINDOW' ||
        i.code === 'FOREIGN_CALENDAR_REFERENCE',
    ),
  ).length;
  const staleSourceCount = dedupedInScope.filter((e) => e.staleOrMissingSource).length;

  return freezeDetached<CalendarReadSnapshot>({
    scope: query.scope,
    events: visibleEvents,
    channels,
    windows: allScopedWindows,
    coverage: {
      evaluatedAtUtcIso: clockIso,
      displayZone,
      rangeBoundsUtc: rangeBounds
        ? { startUtcIso: rangeBounds.startUtcIso, endUtcIso: rangeBounds.endUtcIso }
        : null,
      totalInScopeCount: dedupedInScope.length + skippedStats.totalCount,
      visibleInRangeCount: visibleEvents.length,
      unscheduledCount,
      missingSourceCount,
      staleSourceCount,
      sourcesEvaluated,
    },
  });
}
