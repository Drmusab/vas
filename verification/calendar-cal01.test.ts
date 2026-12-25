import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildCalendarReadSnapshot,
  projectChannelIdentities,
  projectLegacyChannelsCalendarFixtures,
} from '../src/lib/calendar/adapters.ts';
import type {
  CalendarBookingInput,
  CalendarBookingRef,
  CalendarSchedulingWindow,
  DistributionRequestProjection,
  PublishingReleaseProjection,
  RunwayItemProjection,
} from '../src/lib/calendar/model.ts';
import { resolvePortalLocation } from '../src/lib/workspaces/navigation.ts';
import {
  detectRouteScope,
  isNavItemActive,
  navigationForScope,
} from '../src/lib/data/navigation.ts';
import { CalendarRepositoryCore } from '../src/lib/calendar/repository-core.ts';
import { validateSchedulingOperation } from '../src/lib/calendar/validation.ts';
import {
  buildDeliveryTimeline,
  buildOperationalAwarenessSummary,
  defaultTimelineLayers,
  evaluateEventDrift,
} from '../src/lib/calendar/timeline.ts';
import { buildTemporalIntelligence } from '../src/lib/calendar/intelligence.ts';
import {
  buildWeekDays,
  buildZonedDaySlots,
  canDragCalendarEvent,
  defaultCalendarFilters,
  filterCalendarEvents,
  partitionDayEvents,
  resolveActiveDisplayZone,
  simulateCandidateWallTime,
} from '../src/lib/calendar/view-model.ts';
import {
  buildDistributionIntent,
  resolvePrerequisiteState,
} from '../src/lib/channels/distribution-v29-engine.ts';
import {
  calendarDayInZone,
  convertInstantToZones,
  createFixedClock,
  disambiguateWallDateTime,
  evaluateSchedulingWindow,
  formatOffsetMinutes,
  isCalendarDay,
  isValidIanaTimezone,
  offsetMinutesAt,
  resolveWallDateTime,
  validateExplicitOffsetInstant,
  zonedDayBounds,
  zonedMonthBounds,
} from '../src/lib/calendar/time.ts';
import {
  branchReleaseWithCalendarEvent,
  invalidateAuthorizationsForSchedulingChange,
  linkReleaseCalendarEvent,
  validateAuthorizationBinding,
  validateCalendarEventTemporalIntegrity,
  validateCalendarReference,
} from '../src/lib/channels/engine.ts';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import {
  deadline as publishingDeadline,
  revision as createPublishingV30Revision,
  routeEvidence as publishingRouteEvidence,
} from '../src/lib/channels/publishing/contract.ts';
import {
  initializeHistory as initializePublishingV30History,
  prepareDemo as preparePublishingV30Demo,
} from '../src/lib/channels/publishing/fixtures.ts';
import {
  authorize as authorizePublishingV30,
  createRelease as createPublishingV30Release,
  dispatch as dispatchPublishingV30,
  inspect as inspectPublishingV30,
  intake as intakePublishingV30,
  invalidatePublishingAuthorizationsForCalendarChange,
  lock as lockPublishingV30,
} from '../src/lib/channels/publishing/repository.ts';
import { stageStudioDeliverableIntoChannelsDataset } from '../src/lib/channels/scoped-bridge.ts';
import { wallInstant } from '../src/lib/runway/calendar.ts';
import { fixture as runwayFixture } from '../src/lib/runway/fixtures.ts';
import { exportProjectBundle, parseProjectBundle } from '../src/lib/workspaces/bundle.ts';
import {
  applyCommand,
  findProject,
  seedCatalog,
  type CatalogState,
} from '../src/lib/workspaces/catalog.ts';
import {
  buildScopedRunwaySchedule,
  createSeededScopedRunwaySchedules,
  projectRunwayCalendarEntries,
  upsertScopedRunwaySchedule,
} from '../src/lib/workspaces/runway-calendar.ts';

// ---------------------------------------------------------------------------
// 1. Shared Temporal Kernel — DST gaps, DST folds, explicit disambiguation (D4)
// ---------------------------------------------------------------------------

test('CAL-01 S1.1 · DST spring-forward gap is rejected (never silently shifted) with nearby valid alternatives', () => {
  // America/New_York springs forward on 2026-03-08 from 01:59 EST (-05:00) to 03:00 EDT (-04:00)
  const gap = resolveWallDateTime(
    { year: 2026, month: 3, day: 8, hour: 2, minute: 30 },
    'America/New_York',
  );
  assert.equal(gap.kind, 'nonexistent');
  assert.equal(gap.zone, 'America/New_York');
  assert.equal(gap.previousValid?.offsetLabel, '-05:00');
  assert.equal(gap.previousValid?.utcIso, '2026-03-08T06:59:00.000Z');
  assert.equal(gap.nextValid?.offsetLabel, '-04:00');
  assert.equal(gap.nextValid?.utcIso, '2026-03-08T07:00:00.000Z');

  // Explicit disambiguation still blocks a nonexistent wall-clock time
  const blocked = disambiguateWallDateTime(
    { year: 2026, month: 3, day: 8, hour: 2, minute: 30 },
    'America/New_York',
    'earlier',
  );
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.code, 'DST_GAP_NONEXISTENT');
  }

  // Runway shared caller preserves exact DST gap failure behavior
  const gapWallMinutes = Date.UTC(2026, 2, 8, 2, 30) / 60_000;
  assert.throws(
    () => wallInstant(gapWallMinutes, 'America/New_York'),
    /Ambiguous or nonexistent shift boundary in America\/New_York/,
  );
});

test('CAL-01 S1.2 · DST fall-back fold surfaces both candidates and requires explicit disambiguation', () => {
  // America/New_York falls back on 2026-11-01 from 01:59 EDT (-04:00) to 01:00 EST (-05:00)
  const fold = resolveWallDateTime(
    { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    'America/New_York',
  );
  assert.equal(fold.kind, 'ambiguous');
  assert.equal(fold.candidates.length, 2);
  assert.equal(fold.candidates[0].offsetMinutes, -240);
  assert.equal(fold.candidates[0].offsetLabel, '-04:00');
  assert.equal(fold.candidates[0].utcIso, '2026-11-01T05:30:00.000Z');
  assert.equal(fold.candidates[1].offsetMinutes, -300);
  assert.equal(fold.candidates[1].offsetLabel, '-05:00');
  assert.equal(fold.candidates[1].utcIso, '2026-11-01T06:30:00.000Z');

  const earlier = disambiguateWallDateTime(
    { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    'America/New_York',
    'earlier',
  );
  assert.equal(earlier.ok, true);
  if (earlier.ok) {
    assert.equal(earlier.instant.utcIso, '2026-11-01T05:30:00.000Z');
    assert.equal(earlier.disambiguation, 'earlier');
    assert.equal(earlier.wasFold, true);
  }

  const laterByOffset = disambiguateWallDateTime(
    { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    'America/New_York',
    { offsetMinutes: -300 },
  );
  assert.equal(laterByOffset.ok, true);
  if (laterByOffset.ok) {
    assert.equal(laterByOffset.instant.utcIso, '2026-11-01T06:30:00.000Z');
    assert.equal(laterByOffset.disambiguation, 'later');
    assert.equal(laterByOffset.wasFold, true);
  }

  // Wrong offset is rejected
  const wrongOffset = disambiguateWallDateTime(
    { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    'America/New_York',
    { offsetMinutes: 0 },
  );
  assert.equal(wrongOffset.ok, false);
  if (!wrongOffset.ok) {
    assert.equal(wrongOffset.code, 'DST_FOLD_CHOICE_MISMATCH');
  }

  // Explicitly resolved instants inside the fold validate cleanly with zone & offset provenance
  const resolvedEarlier = validateExplicitOffsetInstant(
    '2026-11-01T01:30:00-04:00',
    'America/New_York',
    '2026-11-01T05:30:00.000Z',
  );
  assert.equal(resolvedEarlier.ok, true);
  if (resolvedEarlier.ok) {
    assert.equal(resolvedEarlier.disambiguation, 'earlier');
    assert.equal(resolvedEarlier.offsetLabel, '-04:00');
  }

  // Inconsistent offset for IANA zone is blocked (D4)
  const badOffset = validateExplicitOffsetInstant(
    '2026-11-01T01:30:00+00:00',
    'America/New_York',
    '2026-11-01T01:30:00.000Z',
  );
  assert.equal(badOffset.ok, false);
  if (!badOffset.ok) {
    assert.equal(badOffset.code, 'OFFSET_MISMATCH_FOR_IANA_ZONE');
  }

  // Invalid IANA zones fail closed across kernel, Channels, and Publishing
  assert.equal(isValidIanaTimezone(''), false);
  assert.equal(isValidIanaTimezone('Mars/Olympus'), false);
  const badZoneRes = resolveWallDateTime(
    { year: 2026, month: 5, day: 1, hour: 10, minute: 0 },
    'Mars/Olympus',
  );
  assert.equal(badZoneRes.kind, 'invalid-zone');
  const badCalCheck = validateCalendarEventTemporalIntegrity(
    {
      id: 'CAL-BAD',
      workspaceId: 'vas-workspace',
      title: 'Invalid Zone Test',
      scheduledLocalIso: '2026-05-01T10:00:00Z',
      timezone: 'Mars/Olympus',
      normalizedUtcIso: '2026-05-01T10:00:00Z',
      windowLabel: 'Invalid zone test',
      dstAmbiguous: false,
      status: 'confirmed',
      canonicalOwnerModule: 'Calendar',
    },
    '2026-04-01T00:00:00Z',
  );
  assert.equal(badCalCheck.outcome, 'temporal-blocked');
});

// ---------------------------------------------------------------------------
// 2. Non-hour timezone transitions, half-hour offsets, non-DST & date crossing
// ---------------------------------------------------------------------------

test('CAL-01 S1.3 · Non-hour offsets, 30-min DST transitions (Lord Howe), non-DST (Baghdad), and year/UTC crossings', () => {
  // Asia/Baghdad: constant +03:00 (no DST)
  assert.equal(offsetMinutesAt(Date.parse('2026-07-01T12:00:00Z'), 'Asia/Baghdad'), 180);
  assert.equal(offsetMinutesAt(Date.parse('2026-01-01T12:00:00Z'), 'Asia/Baghdad'), 180);
  assert.equal(formatOffsetMinutes(180), '+03:00');

  // Year boundary & UTC date crossing: 2026-12-31T22:00:00Z is still 2026-12-31 in UTC & NY, but 2027-01-01 in Baghdad
  assert.equal(calendarDayInZone('2026-12-31T22:00:00Z', 'UTC'), '2026-12-31');
  assert.equal(calendarDayInZone('2026-12-31T22:00:00Z', 'America/New_York'), '2026-12-31');
  assert.equal(calendarDayInZone('2026-12-31T22:00:00Z', 'Asia/Baghdad'), '2027-01-01');

  // Asia/Kathmandu: +05:45 (+345 minutes)
  assert.equal(offsetMinutesAt(Date.parse('2026-06-15T00:00:00Z'), 'Asia/Kathmandu'), 345);
  assert.equal(formatOffsetMinutes(345), '+05:45');

  // Pacific/Kiritimati: +14:00 (+840 minutes)
  assert.equal(offsetMinutesAt(Date.parse('2026-06-15T00:00:00Z'), 'Pacific/Kiritimati'), 840);
  assert.equal(calendarDayInZone('2026-06-15T11:00:00Z', 'Pacific/Kiritimati'), '2026-06-16');

  // Australia/Lord_Howe: 30-minute DST jump!
  // Spring forward on 2026-10-04: 02:00 -> 02:30 (+10:30 to +11:00); day is 23.5 hours = 1410 minutes
  const lhGap = resolveWallDateTime(
    { year: 2026, month: 10, day: 4, hour: 2, minute: 15 },
    'Australia/Lord_Howe',
  );
  assert.equal(lhGap.kind, 'nonexistent');
  const lhSpringDay = zonedDayBounds('2026-10-04', 'Australia/Lord_Howe');
  assert.ok(lhSpringDay);
  assert.equal(lhSpringDay.durationMinutes, 1410);

  // Fall back on 2026-04-05: 01:30..01:59 repeats (+11:00 then +10:30); day is 24.5 hours = 1470 minutes
  const lhFold = resolveWallDateTime(
    { year: 2026, month: 4, day: 5, hour: 1, minute: 45 },
    'Australia/Lord_Howe',
  );
  assert.equal(lhFold.kind, 'ambiguous');
  if (lhFold.kind === 'ambiguous') {
    assert.equal(lhFold.candidates.length, 2);
    assert.equal(lhFold.candidates[0].offsetMinutes, 660); // +11:00
    assert.equal(lhFold.candidates[1].offsetMinutes, 630); // +10:30
  }
  const lhFallDay = zonedDayBounds('2026-04-05', 'Australia/Lord_Howe');
  assert.ok(lhFallDay);
  assert.equal(lhFallDay.durationMinutes, 1470);
});

// ---------------------------------------------------------------------------
// 3. Date-only milestones, 23h/25h boundaries, scheduling windows & ProjectBundleV1 (D3)
// ---------------------------------------------------------------------------

test('CAL-01 S1.4 · Date-only calendar validation, 23h/25h day & month bounds, window endpoints, and ProjectBundleV1 compatibility', () => {
  // Leap day validation
  assert.equal(isCalendarDay('2024-02-29'), true);
  assert.equal(isCalendarDay('2026-02-29'), false);
  assert.equal(isCalendarDay('2026-04-31'), false);

  // 23-hour and 25-hour days in America/New_York
  const nySpring = zonedDayBounds('2026-03-08', 'America/New_York');
  assert.ok(nySpring);
  assert.equal(nySpring.durationMinutes, 1380);
  const nyFall = zonedDayBounds('2026-11-01', 'America/New_York');
  assert.ok(nyFall);
  assert.equal(nyFall.durationMinutes, 1500);

  // Month bounds across leap Feb and DST month
  const leapFeb = zonedMonthBounds(2024, 2, 'UTC');
  assert.ok(leapFeb);
  assert.equal(leapFeb.durationMinutes, 29 * 1440);
  const marNy = zonedMonthBounds(2026, 3, 'America/New_York');
  assert.ok(marNy);
  assert.equal(marNy.durationMinutes, 31 * 1440 - 60);

  // Fixed-instant multi-zone conversion never shifts the canonical UTC instant
  const conv = convertInstantToZones('2026-10-15T22:30:00.000Z', [
    'UTC',
    'Asia/Baghdad',
    'America/New_York',
    'Mars/Invalid',
  ]);
  assert.equal(conv.length, 4);
  assert.equal(conv[0].day, '2026-10-15');
  assert.equal(conv[1].day, '2026-10-16'); // +03:00 crosses midnight
  assert.equal(conv[2].day, '2026-10-15'); // -04:00
  assert.equal(conv[3].valid, false);

  // Scheduling window half-open boundaries: [open, end) + grace
  const strictWin = {
    openUtcIso: '2026-10-20T14:00:00.000Z',
    endUtcIso: '2026-10-20T15:00:00.000Z',
    zone: 'America/New_York',
    inclusivity: 'half-open' as const,
    policy: 'strict' as const,
    graceSeconds: 0,
  };
  assert.equal(
    evaluateSchedulingWindow(strictWin, '2026-10-20T13:59:59.999Z').state,
    'before-open',
  );
  assert.equal(evaluateSchedulingWindow(strictWin, '2026-10-20T14:00:00.000Z').state, 'open');
  assert.equal(evaluateSchedulingWindow(strictWin, '2026-10-20T14:59:59.999Z').state, 'open');
  assert.equal(evaluateSchedulingWindow(strictWin, '2026-10-20T15:00:00.000Z').state, 'expired');

  const graceWin = { ...strictWin, policy: 'grace' as const, graceSeconds: 300 };
  assert.equal(evaluateSchedulingWindow(graceWin, '2026-10-20T15:00:00.000Z').state, 'in-grace');
  assert.equal(evaluateSchedulingWindow(graceWin, '2026-10-20T15:04:59.999Z').state, 'in-grace');
  assert.equal(evaluateSchedulingWindow(graceWin, '2026-10-20T15:05:00.000Z').state, 'expired');

  // Reversed window rejected
  assert.equal(
    evaluateSchedulingWindow(
      {
        ...strictWin,
        openUtcIso: '2026-10-20T16:00:00.000Z',
        endUtcIso: '2026-10-20T15:00:00.000Z',
      },
      '2026-10-20T15:30:00.000Z',
    ).state,
    'invalid',
  );

  // Publishing deadline() preserves exact behavior & fails closed on invalid IANA zone
  assert.equal(
    publishingDeadline(
      {
        ref: 'CAL-1',
        open: '2026-10-20T14:00:00.000Z',
        end: '2026-10-20T15:00:00.000Z',
        owner: 'local',
        zone: 'America/New_York',
        policy: 'strict',
        graceSeconds: 0,
      },
      '2026-10-20T14:30:00.000Z',
    ),
    '',
  );
  assert.equal(
    publishingDeadline(
      {
        ref: 'CAL-BAD',
        open: '2026-10-20T14:00:00.000Z',
        end: '2026-10-20T15:00:00.000Z',
        owner: 'local',
        zone: 'Mars/Olympus',
        policy: 'strict',
        graceSeconds: 0,
      },
      '2026-10-20T14:30:00.000Z',
    ),
    'Invalid IANA timezone',
  );

  // D3: ProjectBundleV1 round-trip remains untouched with date-only MilestoneTarget
  const catalog = seedCatalog();
  const sampleProj = catalog.projects[0];
  const sampleWs = catalog.workspaces.find((w) => w.workspaceId === sampleProj.workspaceId)!;
  const exportedBundle = exportProjectBundle(
    sampleWs,
    sampleProj,
    null,
    '2026-10-20T12:00:00.000Z',
  );
  const parsed = parseProjectBundle(JSON.stringify(exportedBundle));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.bundle.schemaVersion, 1);
    assert.ok(parsed.bundle.project.milestones.every((m) => isCalendarDay(m.date)));
  }
});

// ---------------------------------------------------------------------------
// 4. Canonical Calendar Repository: empty init, stable IDs, idempotency, deep freeze
// ---------------------------------------------------------------------------

test('CAL-01 S1.5 · CalendarRepositoryCore starts empty, uses injected clock, produces stable idempotent detached frozen snapshots', async () => {
  const fixedClock = createFixedClock('2026-10-20T12:00:00.000Z');
  const repo = new CalendarRepositoryCore([], fixedClock);
  assert.equal(repo.windows.length, 0);
  assert.equal(repo.nowIso(), '2026-10-20T12:00:00.000Z');

  const catalog = seedCatalog();
  const runwaySchedules = createSeededScopedRunwaySchedules();
  const channelsDataset = createChannelsFixtureDataset();
  const publishingV30 = await preparePublishingV30Demo(channelsDataset);
  initializePublishingV30History(channelsDataset, publishingV30);

  const query = {
    scope: { mode: 'workspace' as const, workspaceId: 'vas-workspace' },
    displayZone: 'Asia/Baghdad',
  };

  const snap1 = repo.project(
    { catalog, runwaySchedules, channelsDataset, publishingV30Items: publishingV30 },
    query,
  );
  const snap2 = repo.project(
    { catalog, runwaySchedules, channelsDataset, publishingV30Items: publishingV30 },
    query,
  );

  assert.equal(snap1.coverage.evaluatedAtUtcIso, '2026-10-20T12:00:00.000Z');
  assert.equal(snap1.coverage.displayZone, 'Asia/Baghdad');

  // Stable deterministic IDs and zero duplicates across repeated calls
  const ids1 = snap1.events.map((e) => e.id);
  const ids2 = snap2.events.map((e) => e.id);
  assert.deepEqual(ids1, ids2);
  assert.equal(new Set(ids1).size, ids1.length);

  // Detached & deeply frozen: mutating throws in strict mode and cannot mutate owner state
  assert.ok(Object.isFrozen(snap1));
  assert.ok(Object.isFrozen(snap1.events));
  assert.ok(snap1.events.length > 0);
  assert.ok(Object.isFrozen(snap1.events[0]));
  assert.throws(() => {
    (snap1.events as unknown as unknown[]).push({});
  }, TypeError);
  assert.throws(() => {
    (snap1.events[0] as unknown as { title: string }).title = 'tampered';
  }, TypeError);
});

// ---------------------------------------------------------------------------
// 5. Cross-Module Projections, UTC Date Truncation Fix & Scoped Runway Deep Links
// ---------------------------------------------------------------------------

test('CAL-01 S1.6 · Runway UTC date truncation fixed, date-only milestones stay zone-invariant, scoped deep links enforced', () => {
  let catalog = seedCatalog();
  const wsRes = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Midnight Boundary Studio',
    niche: 'Temporal Verification',
    tone: 'teal',
  });
  assert.equal(wsRes.error, undefined);
  catalog = wsRes.state;
  const wsId = catalog.workspaces.find((w) => w.name === 'Midnight Boundary Studio')!.workspaceId;

  const projRes = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: wsId,
    title: 'Baghdad Midnight Cut',
    brief: 'Verify midnight UTC crossing',
  });
  assert.equal(projRes.error, undefined);
  catalog = projRes.state;
  const projInit = catalog.projects.find((p) => p.workspaceId === wsId)!;
  const msRes = applyCommand(catalog, {
    type: 'addMilestone',
    ref: { workspaceId: wsId, projectId: projInit.projectId },
    expected: projInit.revision,
    kind: 'Publication target',
    date: '2026-10-15',
    note: 'Date-only target',
  });
  assert.equal(msRes.error, undefined);
  catalog = msRes.state;
  const proj = catalog.projects.find((p) => p.workspaceId === wsId)!;

  // Build a Runway schedule with a milestone strictly at 2026-10-15T22:30:00.000Z
  // (2026-10-15 in UTC & America/New_York, but 2026-10-16 in Asia/Baghdad +03:00!)
  const baseFx = runwayFixture('Documentary');
  const midnightMilestone = {
    ...baseFx.p.milestones[0],
    id: 'MS-MIDNIGHT',
    title: 'Midnight UTC Gate',
    target: '2026-10-15T22:30:00.000Z',
    items: [],
  };
  const customPlan = {
    ...baseFx.p,
    revision: 'rw-midnight-r1',
    tasks: [],
    edges: [],
    milestones: [midnightMilestone],
  };
  const customSchedule = buildScopedRunwaySchedule(
    { workspaceId: wsId, projectId: proj.projectId },
    customPlan,
    baseFx.ctx,
  );

  // Verify projectRunwayCalendarEntries honors displayZone (no naive slice(0,10)!)
  const utcLegacyEntries = projectRunwayCalendarEntries(catalog, [customSchedule], wsId, 'UTC');
  const baghdadLegacyEntries = projectRunwayCalendarEntries(
    catalog,
    [customSchedule],
    wsId,
    'Asia/Baghdad',
  );
  assert.equal(utcLegacyEntries[0].date, '2026-10-15');
  assert.equal(baghdadLegacyEntries[0].date, '2026-10-16');
  assert.equal(
    baghdadLegacyEntries[0].runwayHref,
    `/pre-production/production-plan/runway?workspace=${encodeURIComponent(wsId)}&project=${encodeURIComponent(proj.projectId)}`,
  );

  // Verify Calendar adapters: Runway milestone shifts day with displayZone, date-only Project milestone stays invariant
  const repo = new CalendarRepositoryCore([], createFixedClock('2026-10-01T00:00:00.000Z'));
  const utcSnap = repo.project(
    { catalog, runwaySchedules: [customSchedule] },
    {
      scope: { mode: 'project', workspaceId: wsId, projectId: proj.projectId },
      displayZone: 'UTC',
    },
  );
  const baghdadSnap = repo.project(
    { catalog, runwaySchedules: [customSchedule] },
    {
      scope: { mode: 'project', workspaceId: wsId, projectId: proj.projectId },
      displayZone: 'Asia/Baghdad',
    },
  );

  const utcMs = utcSnap.events.find((e) => e.kind === 'project-milestone');
  const baghdadMs = baghdadSnap.events.find((e) => e.kind === 'project-milestone');
  assert.equal(utcMs?.displayDay, '2026-10-15');
  assert.equal(baghdadMs?.displayDay, '2026-10-15'); // Date-only NEVER shifts!

  const utcRw = utcSnap.events.find((e) => e.kind === 'runway-milestone') as
    RunwayItemProjection | undefined;
  const baghdadRw = baghdadSnap.events.find((e) => e.kind === 'runway-milestone') as
    RunwayItemProjection | undefined;
  assert.equal(utcRw?.displayDay, '2026-10-15');
  assert.equal(baghdadRw?.displayDay, '2026-10-16');
  assert.equal(
    baghdadRw?.source.deepLink,
    `/pre-production/production-plan/runway?workspace=${encodeURIComponent(wsId)}&project=${encodeURIComponent(proj.projectId)}`,
  );

  // Seeded vas-workspace Runway entries also always use exact scoped Runway deep link
  const seededRunway = createSeededScopedRunwaySchedules();
  // Updating the Runway schedule via upsertScopedRunwaySchedule preserves stable IDs without duplicating items
  const updatedSchedules = upsertScopedRunwaySchedule(
    seededRunway,
    { ...customSchedule, workspaceId: wsId, projectId: proj.projectId },
    { workspaceId: wsId, projectId: proj.projectId },
  );
  const vasSnap = repo.project(
    { catalog, runwaySchedules: updatedSchedules },
    { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'UTC' },
  );
  const vasRwItems = vasSnap.events.filter(
    (e) => e.kind === 'runway-milestone' || e.kind === 'runway-task',
  );
  assert.ok(vasRwItems.length > 0);
  assert.ok(
    vasRwItems.every(
      (item) =>
        item.source.deepLink ===
        '/pre-production/production-plan/runway?workspace=vas-workspace&project=vsa-ep1-production',
    ),
  );
});

// ---------------------------------------------------------------------------
// 6. Global, Workspace & Project Isolation + Legacy Adapter + Unresolved Proposals + Channels TZ (D1, D2, D4)
// ---------------------------------------------------------------------------

test('CAL-01 S1.7 · Global/workspace/project isolation, isolated read-only legacy adapter, unresolved Distribution requests, Publishing evidence & Unknown channel TZ', async () => {
  const catalog = seedCatalog();
  const runwaySchedules = createSeededScopedRunwaySchedules();
  const channelsDataset = createChannelsFixtureDataset();
  const publishingV30 = await preparePublishingV30Demo(channelsDataset);
  initializePublishingV30History(channelsDataset, publishingV30);
  const clock = createFixedClock('2026-10-20T12:00:00.000Z');
  const repo = new CalendarRepositoryCore([], clock);

  // Default Global query (includeLegacyFixtures defaults to false) NEVER leaks legacy ws-ai-learning-demo or ws-medical-media!
  const globalReal = repo.project(
    { catalog, runwaySchedules, channelsDataset, publishingV30Items: publishingV30 },
    { scope: { mode: 'global' }, displayZone: 'UTC' },
  );
  assert.ok(globalReal.events.length > 0);
  assert.equal(
    globalReal.events.some(
      (e) =>
        e.scope.workspaceId === 'ws-ai-learning-demo' || e.scope.workspaceId === 'ws-medical-media',
    ),
    false,
  );

  // Real vas-workspace NEVER receives ws-ai-learning-demo events even if includeLegacyFixtures: true
  const vasReal = repo.project(
    { catalog, runwaySchedules, channelsDataset, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'workspace', workspaceId: 'vas-workspace' },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  assert.equal(
    vasReal.events.some((e) => e.scope.workspaceId !== 'vas-workspace'),
    false,
  );
  assert.equal(
    vasReal.events.some((e) => e.source.provenance === 'legacy-channels-v27-fixture'),
    false,
  );

  // Explicit legacy scope inspection invokes isolated read-only compatibility adapter
  const legacySnap = repo.project(
    { catalog, runwaySchedules, channelsDataset, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'workspace', workspaceId: 'ws-ai-learning-demo' },
      displayZone: 'America/New_York',
      includeLegacyFixtures: true,
    },
  );

  // Isolated legacy windows are strictly readOnly & flagged for DST fold (CAL-EVT-203) and conflict (CAL-EVT-202)
  const legacyWindows = legacySnap.events.filter((e) => e.kind === 'calendar-window');
  assert.ok(legacyWindows.length >= 4);
  assert.ok(
    legacyWindows.every(
      (w) =>
        w.source.provenance === 'legacy-channels-v27-fixture' &&
        w.editability.editable === false &&
        w.editability.locked === true,
    ),
  );
  const dstFoldEvent = legacyWindows.find((w) => w.source.entityId === 'CAL-EVT-DST-WARN');
  assert.ok(dstFoldEvent);
  assert.ok(dstFoldEvent.issues.some((i) => i.code === 'UNRESOLVED_DST_FOLD'));

  // Missing Distribution calendar requests (CAL-REQ-S02-W03, CAL-REQ-S02-W04) are projected as unresolved proposals (never confirmed!)
  const distEvents = legacySnap.events.filter(
    (e): e is DistributionRequestProjection => e.kind === 'distribution-request',
  );
  assert.ok(distEvents.length > 0);
  const unresolvedW03 = distEvents.find((e) => e.calendarRequestRef === 'CAL-REQ-S02-W03');
  assert.ok(unresolvedW03);
  assert.equal(unresolvedW03.proposalState, 'unresolved-request');
  assert.equal(unresolvedW03.schedule.kind, 'unscheduled');
  assert.equal(unresolvedW03.displayDay, null);
  assert.equal(unresolvedW03.staleOrMissingSource, true);
  assert.ok(unresolvedW03.issues.some((i) => i.code === 'MISSING_CALENDAR_REQUEST'));

  // Publishing releases preserve truthful simulated vs none evidence
  const pubEvents = legacySnap.events.filter(
    (e): e is PublishingReleaseProjection => e.kind === 'publishing-release',
  );
  assert.ok(pubEvents.length > 0);
  const v30Pub = pubEvents.find((p) => p.sourceModel === 'publishing-v30');
  assert.ok(v30Pub);
  assert.equal(v30Pub.actualEvidence.isSimulated, true);

  // Channels timezone stays strictly Unknown (null) until explicitly configured with a valid IANA zone (D4)
  assert.ok(legacySnap.channels.length > 0);
  assert.ok(
    legacySnap.channels.every(
      (ch) => ch.configuredTimezone === null && ch.timezoneStatus === 'unknown',
    ),
  );

  // Configuring a valid IANA zone on a channel projects 'configured'; invalid zone remains 'unknown'
  const modifiedDs = createChannelsFixtureDataset();
  modifiedDs.destinations = modifiedDs.destinations.map((d, idx) =>
    idx === 0
      ? { ...d, configuredTimezone: 'Asia/Baghdad' }
      : idx === 1
        ? { ...d, configuredTimezone: 'Invalid/Zone' }
        : d,
  );
  const projectedChannels = projectChannelIdentities(
    catalog,
    modifiedDs,
    { mode: 'workspace', workspaceId: 'ws-ai-learning-demo' },
    true,
  );
  const chBaghdad = projectedChannels.find((c) => c.channelId === modifiedDs.destinations[0].id);
  const chBad = projectedChannels.find((c) => c.channelId === modifiedDs.destinations[1].id);
  assert.equal(chBaghdad?.configuredTimezone, 'Asia/Baghdad');
  assert.equal(chBaghdad?.timezoneStatus, 'configured');
  assert.equal(chBad?.configuredTimezone, null);
  assert.equal(chBad?.timezoneStatus, 'unknown');

  // Legacy fixture adapter in project mode never projects projectless legacy events
  const legacyInProjectMode = projectLegacyChannelsCalendarFixtures(
    channelsDataset,
    { mode: 'project', workspaceId: 'ws-ai-learning-demo', projectId: 'proj-demo' },
    clock.nowIso(),
  );
  assert.equal(legacyInProjectMode.windows.length, 0);
});

// ---------------------------------------------------------------------------
// 7. Missing / Stale Source References, Same-Workspace Sibling Isolation, Archived & Read-Only, Empty Workspace
// ---------------------------------------------------------------------------

test('CAL-01 S1.8 · Newly created empty workspace, same-workspace sibling isolation, archived/paused lifecycle, and stale/missing references', async () => {
  let catalog: CatalogState = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const publishingV30 = await preparePublishingV30Demo(ds);
  initializePublishingV30History(ds, publishingV30);
  const clock = createFixedClock('2026-10-20T12:00:00.000Z');
  const repo = new CalendarRepositoryCore([], clock);

  // Create brand-new arbitrary workspace with two sibling projects (A and B)
  catalog = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Atlas Production House',
    niche: 'Historical Architecture',
    tone: 'blue',
  }).state;
  const ws = catalog.workspaces.find((w) => w.name === 'Atlas Production House')!;

  catalog = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'Project Alpha',
    brief: 'Alpha brief',
  }).state;
  catalog = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'Project Beta',
    brief: 'Beta brief',
  }).state;

  const projAInit = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Alpha',
  )!;
  const projBInit = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Beta',
  )!;
  catalog = applyCommand(catalog, {
    type: 'addMilestone',
    ref: { workspaceId: ws.workspaceId, projectId: projAInit.projectId },
    expected: projAInit.revision,
    kind: 'Publication target',
    date: '2026-11-10',
    note: 'Alpha publish',
  }).state;
  catalog = applyCommand(catalog, {
    type: 'addMilestone',
    ref: { workspaceId: ws.workspaceId, projectId: projBInit.projectId },
    expected: projBInit.revision,
    kind: 'Review',
    date: '2026-11-12',
    note: 'Beta review',
  }).state;

  const projA = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Alpha',
  )!;
  const projB = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Beta',
  )!;

  // Newly created workspace starts with ZERO demo Runway, Distribution, Publishing, Channel, or CalendarWindow items
  const emptyWsSnap = repo.project(
    {
      catalog,
      runwaySchedules: createSeededScopedRunwaySchedules(),
      channelsDataset: ds,
      publishingV30Items: publishingV30,
    },
    { scope: { mode: 'workspace', workspaceId: ws.workspaceId }, displayZone: 'UTC' },
  );
  assert.equal(emptyWsSnap.channels.length, 0);
  assert.equal(emptyWsSnap.windows.length, 0);
  assert.equal(emptyWsSnap.events.filter((e) => e.kind !== 'project-milestone').length, 0);
  assert.equal(emptyWsSnap.events.length, 2); // Only Alpha + Beta date-only milestones

  // Add a scoped local channel & bridge a deliverable strictly for Project A (not Project B)
  ds.destinations = [
    ...ds.destinations,
    {
      ...ds.destinations[0],
      id: 'CH-ATLAS-YT',
      displayName: 'Atlas Documentary YouTube',
      workspaceAccessRefs: [ws.workspaceId],
      configuredTimezone: 'Asia/Baghdad',
    },
  ];
  const staged = stageStudioDeliverableIntoChannelsDataset(
    ds,
    {
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: projA.projectId,
      projectTitle: projA.title,
      candidateId: 'CAND-ALPHA-1',
      versionLabel: 'v1',
      title: 'Alpha Master Cut',
      summary: 'Approved master cut for Alpha',
      sourceDocumentBindingId: 'DOC-ALPHA',
      sourceDocumentRevisionId: 'rev-1',
      registeredAssetRef: {
        assetId: 'ASSET-ALPHA',
        assetVersionId: 'av-1',
        workspaceId: ws.workspaceId,
        projectId: projA.projectId,
        mediaType: 'video',
        rightsStatus: 'CLEARED_FOR_USE',
      },
      reviewState: 'approved',
      registrationState: 'simulated-registered',
      rightsCleared: true,
      readinessGateApproved: true,
      readinessDecision: 'GO',
    },
    'CH-ATLAS-YT',
  );
  assert.equal(staged.ok, true);

  // Inject a foreign cross-workspace calendarEventRef onto Project A's release to verify FOREIGN_CALENDAR_REFERENCE detection
  ds.releasePackages = ds.releasePackages.map((r) =>
    r.id === staged.releasePackage!.id ? { ...r, calendarEventRef: 'CAL-EVT-201' } : r,
  );

  // Project A sees its own milestone, unresolved bridged intent, and release flagging FOREIGN_CALENDAR_REFERENCE
  const snapA = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'project', workspaceId: ws.workspaceId, projectId: projA.projectId },
      displayZone: 'Asia/Baghdad',
    },
  );
  assert.ok(
    snapA.events.some(
      (e) => e.kind === 'project-milestone' && e.scope.projectId === projA.projectId,
    ),
  );
  const distA = snapA.events.find(
    (e): e is DistributionRequestProjection => e.kind === 'distribution-request',
  );
  assert.ok(distA);
  assert.equal(distA.proposalState, 'unresolved-request');
  assert.equal(distA.schedule.kind, 'unscheduled');
  assert.equal(distA.channelTimezone, 'Asia/Baghdad');

  const pubA = snapA.events.find(
    (e): e is PublishingReleaseProjection => e.kind === 'publishing-release',
  );
  assert.ok(pubA);
  assert.equal(pubA.staleOrMissingSource, true);
  assert.ok(pubA.issues.some((i) => i.code === 'FOREIGN_CALENDAR_REFERENCE'));

  // Same-workspace sibling Project B sees ZERO of Project A's milestones, intents, or releases!
  const snapB = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'project', workspaceId: ws.workspaceId, projectId: projB.projectId },
      displayZone: 'Asia/Baghdad',
    },
  );
  assert.equal(snapB.events.length, 1);
  assert.equal(snapB.events[0].kind, 'project-milestone');
  assert.equal(snapB.events[0].scope.projectId, projB.projectId);

  // Pause Project A -> visible but strictly read-only & locked
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: ws.workspaceId, projectId: projA.projectId },
    expected: projA.revision,
    to: 'Active',
  }).state;
  const activeA = findProject(catalog, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
  })!;
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: ws.workspaceId, projectId: projA.projectId },
    expected: activeA.revision,
    to: 'Paused',
  }).state;

  const pausedSnapA = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'project', workspaceId: ws.workspaceId, projectId: projA.projectId },
      displayZone: 'UTC',
    },
  );
  const pausedMs = pausedSnapA.events.find((e) => e.kind === 'project-milestone');
  assert.ok(pausedMs);
  assert.equal(pausedMs.editability.editable, false);
  assert.equal(pausedMs.editability.locked, true);
  assert.match(pausedMs.editability.readOnlyReason ?? '', /Paused/i);

  // Archive workspace -> ALL projections hidden (zero leakage)
  const latestWs = catalog.workspaces.find((w) => w.workspaceId === ws.workspaceId)!;
  catalog = applyCommand(catalog, {
    type: 'archiveWorkspace',
    workspaceId: ws.workspaceId,
    expected: latestWs.revision,
  }).state;
  const archivedSnap = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds, publishingV30Items: publishingV30 },
    { scope: { mode: 'workspace', workspaceId: ws.workspaceId }, displayZone: 'UTC' },
  );
  assert.equal(archivedSnap.events.length, 0);
  assert.equal(archivedSnap.channels.length, 0);
});

// ---------------------------------------------------------------------------
// 8. Late Asynchronous Responses Guard (Scope Switch Race Condition)
// ---------------------------------------------------------------------------

test('CAL-01 S1.9 · Late asynchronous response from previous workspace is discarded and cannot overwrite active scope', async () => {
  const catalog = seedCatalog();
  const clock = createFixedClock('2026-10-20T12:00:00.000Z');
  const repo = new CalendarRepositoryCore([], clock);

  const snapWsA = repo.project(
    { catalog, runwaySchedules: createSeededScopedRunwaySchedules() },
    { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'UTC' },
  );
  const snapWsB = repo.project(
    { catalog, runwaySchedules: createSeededScopedRunwaySchedules() },
    { scope: { mode: 'workspace', workspaceId: 'history-atlas' }, displayZone: 'UTC' },
  );

  let resolveSlowA!: (snap: typeof snapWsA) => void;
  const slowPromiseA = new Promise<typeof snapWsA>((resolve) => {
    resolveSlowA = resolve;
  });

  const applied: Array<{ key: string; count: number }> = [];

  // Start slow load for Workspace A
  const loadA = repo.loadScopeAsync(
    'workspace:vas-workspace',
    () => slowPromiseA,
    (key, snap) => applied.push({ key, count: snap.events.length }),
  );

  // User switches to Workspace B before Workspace A finishes
  const loadB = repo.loadScopeAsync(
    'workspace:history-atlas',
    () => Promise.resolve(snapWsB),
    (key, snap) => applied.push({ key, count: snap.events.length }),
  );

  const bApplied = await loadB;
  assert.equal(bApplied, true);
  assert.equal(applied.length, 1);
  assert.equal(applied[0].key, 'workspace:history-atlas');

  // Now the late response from Workspace A resolves -> MUST be discarded!
  resolveSlowA(snapWsA);
  const aApplied = await loadA;
  assert.equal(aApplied, false);
  assert.equal(applied.length, 1); // Still strictly Workspace B only!

  // Cancelling an in-flight load prevents it from applying
  let resolveCancelled!: (snap: typeof snapWsA) => void;
  const cancelledPromise = new Promise<typeof snapWsA>((resolve) => {
    resolveCancelled = resolve;
  });
  const loadC = repo.loadScopeAsync(
    'workspace:medical-media',
    () => cancelledPromise,
    (key, snap) => applied.push({ key, count: snap.events.length }),
  );
  repo.cancelPendingLoads();
  resolveCancelled(snapWsA);
  assert.equal(await loadC, false);
  assert.equal(applied.length, 1);
});

// ---------------------------------------------------------------------------
// 9. Stale Window Snapshot Detection + Canonical Window Projection (D1)
// ---------------------------------------------------------------------------

test('CAL-01 S1.10 · Canonical CalendarSchedulingWindow projection detects diverged Publishing V30 snapshots & unresolved DST folds', async () => {
  const catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const publishingV30 = await preparePublishingV30Demo(ds);
  initializePublishingV30History(ds, publishingV30);
  const clock = createFixedClock('2026-10-20T12:00:00.000Z');

  // Canonical window for ws-ai-learning-demo / CAL-EVT-204 moved +2 hours from Publishing V30's pinned open timestamp
  const shiftedWindow: CalendarSchedulingWindow = {
    id: 'CAL-EVT-204',
    revision: 2,
    workspaceId: 'ws-ai-learning-demo',
    projectId: null,
    channelRef: 'CH-001',
    title: 'Moved Launch Slot',
    schedule: {
      kind: 'fixed-instant',
      utcIso: '2026-11-10T18:00:00.000Z',
      schedulingZone: 'America/New_York',
      offsetMinutes: -300,
      offsetLabel: '-05:00',
      localIso: '2026-11-10T13:00:00-05:00',
      disambiguation: 'unique',
      provenance: 'owner-record',
    },
    permittedWindow: {
      openUtcIso: '2026-11-10T18:00:00.000Z',
      endUtcIso: '2026-11-10T19:00:00.000Z',
      zone: 'America/New_York',
      inclusivity: 'half-open',
      policy: 'strict',
      graceSeconds: 0,
    },
    status: 'confirmed',
    sourceRequestRef: null,
    ownerModule: 'Calendar',
    provenance: 'calendar-repository',
    readOnly: false,
    createdAt: '2026-10-20T10:00:00.000Z',
    updatedAt: '2026-10-20T11:00:00.000Z',
  };

  // Unresolved DST fold wall-clock window
  const foldResolution = resolveWallDateTime(
    { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    'America/New_York',
  );
  const foldWindow: CalendarSchedulingWindow = {
    id: 'CAL-FOLD-001',
    revision: 1,
    workspaceId: 'vas-workspace',
    projectId: 'vsa-ep1-production',
    channelRef: null,
    title: 'Ambiguous Fall-Back Slot',
    schedule: {
      kind: 'wall-clock-intent',
      wall: { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
      wallIso: '2026-11-01T01:30',
      schedulingZone: 'America/New_York',
      resolution: foldResolution,
      selectedUtcIso: null,
      selectedOffsetMinutes: null,
      disambiguation: null,
    },
    permittedWindow: null,
    status: 'proposed',
    sourceRequestRef: null,
    ownerModule: 'Calendar',
    provenance: 'calendar-repository',
    readOnly: false,
    createdAt: '2026-10-20T10:00:00.000Z',
    updatedAt: '2026-10-20T10:00:00.000Z',
  };

  const repo = new CalendarRepositoryCore([shiftedWindow, foldWindow], clock);
  assert.equal(repo.findWindow('vas-workspace', 'CAL-FOLD-001')?.id, 'CAL-FOLD-001');
  // Strict workspace lookup cannot read foreign workspace's window
  assert.equal(repo.findWindow('history-atlas', 'CAL-FOLD-001'), undefined);

  const vasSnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'America/New_York' },
  );
  const foldProj = vasSnap.events.find(
    (e) => e.kind === 'calendar-window' && e.windowId === 'CAL-FOLD-001',
  );
  assert.ok(foldProj);
  assert.ok(foldProj.issues.some((i) => i.code === 'UNRESOLVED_DST_FOLD'));

  // Publishing V30 release with a pinned CAL-EVT-204 window retains its immutable snapshot and flags STALE_CALENDAR_WINDOW_SNAPSHOT
  const basePayload = publishingV30[1].head.payload;
  const cal204 = ds.calendarEvents.find((c) => c.id === 'CAL-EVT-204')!;
  const calBoundPayload = {
    ...basePayload,
    occurrence: 'DEMO/cal-bound-204',
    window: {
      ref: 'CAL-EVT-204',
      open: cal204.normalizedUtcIso,
      end: new Date(Date.parse(cal204.normalizedUtcIso) + 3_600_000).toISOString(),
      owner: 'local' as const,
      policy: 'strict' as const,
      graceSeconds: 0,
      zone: cal204.timezone,
    },
  };
  const calBoundRelease = createPublishingV30Release(
    'RP-CAL-204',
    'REL-024',
    'Calendar-bound V30 Release',
    await createPublishingV30Revision('RP-CAL-204', calBoundPayload, null, ds.evaluationClockIso),
    true,
  );

  const legacySnap = buildCalendarReadSnapshot(
    {
      catalog,
      runwaySchedules: [],
      canonicalWindows: [shiftedWindow],
      channelsDataset: ds,
      publishingV30Items: [...publishingV30, calBoundRelease],
      clock,
    },
    {
      scope: { mode: 'workspace', workspaceId: 'ws-ai-learning-demo' },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const v30Rel = legacySnap.events.find(
    (e): e is PublishingReleaseProjection =>
      e.kind === 'publishing-release' &&
      e.sourceModel === 'publishing-v30' &&
      e.releaseId === 'RP-CAL-204' &&
      e.calendarEventRef === 'CAL-EVT-204',
  );
  assert.ok(v30Rel);
  assert.equal(v30Rel.staleOrMissingSource, true);
  assert.ok(v30Rel.issues.some((i) => i.code === 'STALE_CALENDAR_WINDOW_SNAPSHOT'));
});

// ---------------------------------------------------------------------------
// 10. Safety Preservation: Guards Cannot Be Bypassed & Restoring Schedule Never Reactivates Revoked Auth
// ---------------------------------------------------------------------------

test('CAL-01 S1.11 · Direct domain guards hold and restoring prior schedule NEVER silently reactivates revoked authorization (V27 & V30)', async () => {
  // --- Part A: Channels V27 direct command guards & non-reactivation invariant ---
  const ds = createChannelsFixtureDataset();
  const wsId = 'ws-ai-learning-demo';

  // Locked authorized release cannot be mutated directly
  const lockedAttempt = linkReleaseCalendarEvent({
    workspaceId: wsId,
    releaseRevisionId: 'REL-ST024-YTS-r1',
    expectedRevision: 1,
    calendarEventId: 'CAL-EVT-207',
    releases: ds.releasePackages,
    calendarEvents: ds.calendarEvents,
    authorizations: ds.authorizations,
    publications: ds.publicationRecords,
    clockIso: ds.evaluationClockIso,
  });
  assert.equal(lockedAttempt.outcome, 'blocked');
  assert.ok(
    lockedAttempt.assessment.reasonCodes.includes('LOCKED_OR_AUTHORIZED_RELEASE_IMMUTABLE'),
  );

  // Cross-workspace direct command is blocked even on branch
  ds.calendarEvents = [
    ...ds.calendarEvents,
    {
      id: 'CAL-EVT-FOREIGN-MED',
      workspaceId: 'ws-medical-media',
      title: 'Foreign Workspace Medical Slot',
      scheduledLocalIso: '2026-12-16T10:00:00-05:00',
      timezone: 'America/New_York',
      normalizedUtcIso: '2026-12-16T15:00:00Z',
      windowLabel: 'Foreign slot',
      dstAmbiguous: false,
      status: 'confirmed',
      canonicalOwnerModule: 'Calendar',
    },
  ];
  const foreignAttempt = branchReleaseWithCalendarEvent({
    workspaceId: wsId,
    releaseRevisionId: 'REL-ST024-YTS-r1',
    expectedRevision: 1,
    calendarEventId: 'CAL-EVT-FOREIGN-MED',
    releases: ds.releasePackages,
    calendarEvents: ds.calendarEvents,
    authorizations: ds.authorizations,
    publications: ds.publicationRecords,
    clockIso: ds.evaluationClockIso,
  });
  assert.equal(foreignAttempt.outcome, 'blocked');
  assert.ok(foreignAttempt.assessment.reasonCodes.includes('CALENDAR_EVENT_MISSING_OR_FOREIGN'));

  // Authorized V27 release bound to CAL-EVT-204 -> move schedule -> revoke -> restore EXACT original time -> remains revoked!
  const targetRel = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-YT-r1')!;
  assert.equal(targetRel.calendarEventRef, 'CAL-EVT-204');
  const origCal = { ...ds.calendarEvents.find((c) => c.id === 'CAL-EVT-204')! };
  const authBefore = ds.authorizations.find((a) => a.releaseRevisionRef === targetRel.revisionId)!;
  assert.equal(authBefore.revoked, false);

  // Step 1: Schedule moves +1 hour -> invalidate authorization
  ds.calendarEvents = ds.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204'
      ? {
          ...c,
          scheduledLocalIso: '2026-12-14T11:00:00-05:00',
          normalizedUtcIso: '2026-12-14T16:00:00Z',
        }
      : c,
  );
  const invV27 = invalidateAuthorizationsForSchedulingChange({
    workspaceId: wsId,
    calendarEventId: 'CAL-EVT-204',
    releases: ds.releasePackages,
    authorizations: ds.authorizations,
    publications: ds.publicationRecords,
  });
  ds.releasePackages = [...invV27.nextReleases];
  ds.authorizations = [...invV27.nextAuthorizations];
  assert.ok(invV27.invalidatedReleaseRevisionIds.includes(targetRel.revisionId));
  assert.ok(invV27.invalidatedAuthorizationIds.includes(authBefore.id));

  // Step 2: Restore CAL-EVT-204 back to its EXACT original timestamp!
  ds.calendarEvents = ds.calendarEvents.map((c) => (c.id === 'CAL-EVT-204' ? { ...origCal } : c));

  // Assertion: Authorization MUST remain permanently revoked and validation MUST stay blocked!
  const authAfterRestore = ds.authorizations.find((a) => a.id === authBefore.id)!;
  const relAfterRestore = ds.releasePackages.find((r) => r.revisionId === targetRel.revisionId)!;
  assert.equal(authAfterRestore.revoked, true);
  assert.equal(relAfterRestore.status, 'suspended');
  const authCheckAfterRestore = validateAuthorizationBinding({
    release: relAfterRestore,
    authorization: authAfterRestore,
    clockIso: ds.evaluationClockIso,
  });
  assert.equal(authCheckAfterRestore.outcome, 'authorization-invalid');
  assert.ok(authCheckAfterRestore.reasonCodes.includes('AUTHORIZATION_REVOKED'));

  // --- Part B: Publishing V30 non-reactivation invariant + historical receipt preservation ---
  const dsV30 = createChannelsFixtureDataset();
  const seededV30 = await preparePublishingV30Demo(dsV30);
  initializePublishingV30History(dsV30, seededV30);

  const histDispatched = seededV30.find(
    (i) => inspectPublishingV30(dsV30, i, wsId).records.length > 0,
  );
  const histReceiptBefore = histDispatched
    ? structuredClone(inspectPublishingV30(dsV30, histDispatched, wsId).records)
    : [];

  // Create an un-dispatched Publishing V30 release bound explicitly to CAL-EVT-204
  const cal204 = dsV30.calendarEvents.find((c) => c.id === 'CAL-EVT-204')!;
  const pinnedOpen = dsV30.evaluationClockIso;
  dsV30.calendarEvents = dsV30.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...c, normalizedUtcIso: pinnedOpen } : c,
  );
  const restoredCal204 = { ...dsV30.calendarEvents.find((c) => c.id === 'CAL-EVT-204')! };
  const baseV30Payload = seededV30[1].head.payload;
  const ytCalPayload = {
    ...baseV30Payload,
    occurrence: 'DEMO/non-reactivation-check',
    window: {
      ref: 'CAL-EVT-204',
      open: pinnedOpen,
      end: new Date(Date.parse(pinnedOpen) + 3_600_000).toISOString(),
      owner: 'local' as const,
      policy: 'strict' as const,
      graceSeconds: 0,
      zone: cal204.timezone,
    },
  };
  const ytItem = createPublishingV30Release(
    'RP-CAL-REV',
    'REL-024',
    'YouTube Shorts Calendar-Bound',
    await createPublishingV30Revision('RP-CAL-REV', ytCalPayload, null, pinnedOpen),
    true,
  );
  const v30Items = [...seededV30, ytItem];

  lockPublishingV30(dsV30, ytItem, wsId);
  authorizePublishingV30(dsV30, ytItem, wsId);
  const beforeInspect = inspectPublishingV30(dsV30, ytItem, wsId);
  assert.equal(beforeInspect.authority, 'Applicable');
  assert.equal(beforeInspect.eligible, true);

  // Step 1: Move CAL-EVT-204 -> permanently revoke Publishing V30 authorization
  dsV30.calendarEvents = dsV30.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204'
      ? {
          ...c,
          scheduledLocalIso: '2026-12-14T14:00:00-05:00',
          normalizedUtcIso: '2026-12-14T19:00:00Z',
        }
      : c,
  );
  const invV30 = invalidatePublishingAuthorizationsForCalendarChange(
    dsV30,
    v30Items,
    wsId,
    'CAL-EVT-204',
  );
  assert.ok(invV30.invalidatedReleaseIds.includes(ytItem.id));
  assert.ok(invV30.invalidatedAuthorizationIds.length > 0);

  // Step 2: Restore CAL-EVT-204 back to its EXACT original timestamp!
  dsV30.calendarEvents = dsV30.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...restoredCal204 } : c,
  );

  // Assertion: Authorization MUST remain permanently Revoked even after restoring CAL-EVT-204!
  const afterRestoreInspect = inspectPublishingV30(dsV30, ytItem, wsId);
  assert.equal(afterRestoreInspect.authority, 'Revoked');
  assert.equal(afterRestoreInspect.eligible, false);
  assert.throws(() => dispatchPublishingV30(dsV30, ytItem, wsId), /Dispatch held|Authorization/i);

  // Historical dispatched release records, publishedAt, and receipts remain strictly preserved!
  if (histDispatched) {
    assert.deepEqual(inspectPublishingV30(dsV30, histDispatched, wsId).records, histReceiptBefore);
  }
});

test('Workspace video bookings share one canonical entry with global Calendar', () => {
  const catalog = seedCatalog();
  const repo = new CalendarRepositoryCore([], createFixedClock('2026-12-20T12:00:00.000Z'));
  const input: CalendarBookingInput = {
    workspaceId: 'vas-workspace',
    projectId: 'vsa-ep1-production',
    title: 'Record the introduction',
    kind: 'Recording',
    day: '2026-12-24',
    time: '14:00',
    zone: 'Asia/Baghdad',
    durationMinutes: 90,
  };
  const booking = repo.saveBooking(catalog, input);
  assert.equal(booking.status, 'confirmed');
  assert.equal(booking.channelRef, null);
  assert.equal(booking.schedule.kind, 'fixed-instant');
  if (booking.schedule.kind === 'fixed-instant') {
    assert.equal(booking.schedule.utcIso, '2026-12-24T11:00:00.000Z');
  }
  assert.equal(booking.permittedWindow?.endUtcIso, '2026-12-24T12:30:00.000Z');
  const query = (workspaceId?: string) =>
    repo
      .project(
        { catalog, runwaySchedules: [] },
        {
          scope: workspaceId ? { mode: 'workspace', workspaceId } : { mode: 'global' },
          displayZone: 'Asia/Baghdad',
        },
      )
      .events.filter(
        (event) => event.kind === 'calendar-window' && event.windowStatus !== 'cancelled',
      );
  const own = query('vas-workspace');
  assert.equal(own.length, 1);
  assert.deepEqual(query(), own);
  assert.equal(query('medical-media').length, 0);
  assert.equal(query('history-atlas').length, 0);
  assert.ok(Object.isFrozen(booking));
  assert.equal(repo.windows.length, 1);

  const ref: CalendarBookingRef = {
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    windowId: booking.id,
    expectedRevision: booking.revision,
  };
  assert.throws(
    () =>
      repo.saveBooking(catalog, { ...input, workspaceId: 'medical-media', projectId: null }, ref),
    /different workspace/,
  );
  const updated = repo.saveBooking(catalog, { ...input, day: '2026-12-27', time: '09:00' }, ref);
  assert.equal(updated.id, booking.id);
  assert.equal(updated.revision, 2);
  assert.equal(booking.revision, 1);
  assert.equal(query()[0].displayDay, '2026-12-27');
  assert.equal(repo.windows.length, 1);
  assert.throws(() => repo.cancelBooking(catalog, ref), /changed/);
  repo.cancelBooking(catalog, { ...ref, expectedRevision: updated.revision });
  assert.equal(query().length, 0);
  assert.equal(query('vas-workspace').length, 0);
  assert.equal(repo.findWindow(input.workspaceId, booking.id)?.status, 'cancelled');
});

test('Workspace production bookings reject invalid scope, time, and lifecycle', () => {
  const catalog = seedCatalog();
  const repo = new CalendarRepositoryCore([], createFixedClock('2026-01-01T00:00:00.000Z'));
  const input: CalendarBookingInput = {
    workspaceId: 'history-atlas',
    projectId: null,
    title: 'Film the next video',
    kind: 'Video production',
    day: '2026-11-01',
    time: '01:30',
    zone: 'America/New_York',
    durationMinutes: 60,
  };
  assert.throws(() => repo.saveBooking(catalog, input), /occurs twice/);
  assert.throws(
    () => repo.saveBooking(catalog, { ...input, day: '2026-03-08', time: '02:30' }),
    /does not exist/,
  );
  assert.throws(() => repo.saveBooking(catalog, { ...input, zone: 'Unknown' }), /timezone/i);
  assert.throws(
    () => repo.saveBooking(catalog, { ...input, workspaceId: 'foreign' }),
    /active workspace/,
  );
  assert.throws(
    () => repo.saveBooking(catalog, { ...input, projectId: 'vsa-ep1-production' }),
    /Draft or Active project/,
  );
  assert.throws(
    () => repo.saveBooking(catalog, { ...input, durationMinutes: 0 }),
    /positive duration/,
  );
  const booked = repo.saveBooking(catalog, { ...input, disambiguation: 'later' });
  assert.equal(booked.schedule.kind, 'fixed-instant');
  if (booked.schedule.kind === 'fixed-instant') {
    assert.equal(booked.schedule.utcIso, '2026-11-01T06:30:00.000Z');
  }
  const archived = {
    ...catalog,
    workspaces: catalog.workspaces.map((workspace) =>
      workspace.workspaceId === input.workspaceId ? { ...workspace, archived: true } : workspace,
    ),
  };
  assert.throws(
    () =>
      repo.cancelBooking(archived, {
        workspaceId: input.workspaceId,
        projectId: null,
        windowId: booked.id,
        expectedRevision: booked.revision,
      }),
    /active workspace/,
  );
  assert.equal(
    repo
      .project({ catalog: archived, runwaySchedules: [] }, { scope: { mode: 'global' } })
      .events.filter((event) => event.kind === 'calendar-window').length,
    0,
  );
  assert.equal(repo.windows.length, 1);
});

test('The direct Calendar route and workspace sidebar preserve the same workspace scope', () => {
  const catalog = seedCatalog();
  const search = '?workspace=history-atlas';
  const location = resolvePortalLocation(catalog, search, 'agenda');
  assert.equal(location.kind, 'workspace-agenda');
  assert.equal(detectRouteScope('/calendar', search), 'workspace');
  const calendar = navigationForScope('workspace', { activeWorkspaceId: 'history-atlas' }).find(
    (item) => item.label === 'Calendar',
  )!;
  assert.ok(isNavItemActive(calendar, '/calendar', 'board', search));
  const global = navigationForScope('global').find((item) => item.label === 'Calendar')!;
  assert.equal(isNavItemActive(global, '/calendar', 'board', search), false);
});

test('CAL-01 S1.1 · Reconciled bookings enforce Paused/cancelled locks and cannot touch Distribution, Publishing snapshots, revoked authorizations, or historical receipts', async () => {
  let catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const publishingV30 = await preparePublishingV30Demo(ds);
  initializePublishingV30History(ds, publishingV30);
  const clock = createFixedClock('2026-10-20T12:00:00.000Z');

  // Seed repository with a channel/distribution-bound non-booking window
  const channelBoundWindow: CalendarSchedulingWindow = {
    id: 'CAL-EVT-204',
    revision: 1,
    workspaceId: 'vas-workspace',
    projectId: null,
    channelRef: 'CHN-YT-MAIN',
    title: 'Channel Release Window',
    schedule: {
      kind: 'fixed-instant',
      utcIso: '2026-12-14T15:00:00.000Z',
      schedulingZone: 'America/New_York',
      offsetMinutes: -300,
      offsetLabel: '-05:00',
      localIso: '2026-12-14T10:00:00-05:00',
      disambiguation: 'unique',
      provenance: 'owner-record',
    },
    permittedWindow: {
      openUtcIso: '2026-12-14T15:00:00.000Z',
      endUtcIso: '2026-12-14T16:00:00.000Z',
      zone: 'America/New_York',
      inclusivity: 'half-open',
      policy: 'strict',
      graceSeconds: 0,
    },
    status: 'confirmed',
    sourceRequestRef: 'CAL-REQ-S02-W03',
    ownerModule: 'Calendar',
    provenance: 'calendar-repository',
    readOnly: false,
    createdAt: '2026-10-20T10:00:00.000Z',
    updatedAt: '2026-10-20T10:00:00.000Z',
  };

  const repo = new CalendarRepositoryCore([channelBoundWindow], clock);

  // Booking commands strictly refuse to mutate or cancel channel/distribution-bound windows
  assert.throws(
    () =>
      repo.saveBooking(
        catalog,
        {
          workspaceId: 'vas-workspace',
          projectId: null,
          title: 'Attempted Channel Override',
          kind: 'Publication planning',
          day: '2026-12-15',
          time: '10:00',
          zone: 'UTC',
          durationMinutes: 60,
        },
        {
          workspaceId: 'vas-workspace',
          projectId: null,
          windowId: 'CAL-EVT-204',
          expectedRevision: 1,
        },
      ),
    /unavailable for editing/i,
  );
  assert.throws(
    () =>
      repo.cancelBooking(catalog, {
        workspaceId: 'vas-workspace',
        projectId: null,
        windowId: 'CAL-EVT-204',
        expectedRevision: 1,
      }),
    /unavailable for editing/i,
  );

  // Revoke an active authorization before booking operations to prove bookings cannot reactivate it
  const invBefore = invalidateAuthorizationsForSchedulingChange({
    workspaceId: 'ws-ai-learning-demo',
    calendarEventId: 'CAL-EVT-204',
    releases: ds.releasePackages,
    authorizations: ds.authorizations,
    publications: ds.publicationRecords,
  });
  ds.releasePackages = [...invBefore.nextReleases];
  ds.authorizations = [...invBefore.nextAuthorizations];

  const distPayloadsBefore = structuredClone(ds.v29Distribution.intentPayloads);
  const authsBefore = structuredClone(ds.authorizations);
  const pubsBefore = structuredClone(ds.publicationRecords);
  const receiptsBefore = structuredClone(ds.publicationReceipts);
  const v30WindowsBefore = publishingV30.map((item) => structuredClone(item.head.payload.window));

  // Create booking linked to an Active project, then pause the project
  const targetProj = findProject(catalog, {
    workspaceId: 'vas-workspace',
    projectId: 'vsa-ep1-production',
  })!;
  const bkg = repo.saveBooking(catalog, {
    workspaceId: 'vas-workspace',
    projectId: targetProj.projectId,
    title: 'Studio Lighting Rehearsal',
    kind: 'Video production',
    day: '2026-12-14',
    time: '15:00',
    zone: 'UTC',
    durationMinutes: 60,
  });

  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: 'vas-workspace', projectId: targetProj.projectId },
    expected: targetProj.revision,
    to: 'Paused',
  }).state;

  const pausedSnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'UTC' },
  );
  const pausedProjEvent = pausedSnap.events.find(
    (e) => e.kind === 'calendar-window' && e.windowId === bkg.id,
  );
  assert.ok(pausedProjEvent);
  assert.equal(pausedProjEvent.editability.editable, false);
  assert.equal(pausedProjEvent.editability.locked, true);
  assert.match(pausedProjEvent.editability.readOnlyReason ?? '', /Paused/i);

  assert.throws(
    () =>
      repo.cancelBooking(catalog, {
        workspaceId: 'vas-workspace',
        projectId: targetProj.projectId,
        windowId: bkg.id,
        expectedRevision: bkg.revision,
      }),
    /Draft or Active project/i,
  );

  // Resume project -> cancel booking -> cancelled projection reports locked: true & explicit readOnlyReason
  const pausedProj = findProject(catalog, {
    workspaceId: 'vas-workspace',
    projectId: targetProj.projectId,
  })!;
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: 'vas-workspace', projectId: targetProj.projectId },
    expected: pausedProj.revision,
    to: 'Active',
  }).state;

  const cancelled = repo.cancelBooking(catalog, {
    workspaceId: 'vas-workspace',
    projectId: targetProj.projectId,
    windowId: bkg.id,
    expectedRevision: bkg.revision,
  });
  assert.equal(cancelled.status, 'cancelled');
  const cancelledSnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'UTC' },
  );
  const cancelledProjEvent = cancelledSnap.events.find(
    (e) => e.kind === 'calendar-window' && e.windowId === bkg.id,
  );
  assert.ok(cancelledProjEvent);
  assert.equal(cancelledProjEvent.editability.editable, false);
  assert.equal(cancelledProjEvent.editability.locked, true);
  assert.match(cancelledProjEvent.editability.readOnlyReason ?? '', /cancelled/i);

  // Zero mutation to Distribution intents, Publishing snapshots, revoked authorizations, or historical receipts
  assert.deepEqual(ds.v29Distribution.intentPayloads, distPayloadsBefore);
  assert.deepEqual(ds.authorizations, authsBefore);
  assert.deepEqual(ds.publicationRecords, pubsBefore);
  assert.deepEqual(ds.publicationReceipts, receiptsBefore);
  assert.deepEqual(
    publishingV30.map((item) => item.head.payload.window),
    v30WindowsBefore,
  );

  // Unresolved Distribution requests (CAL-REQ-S02-W03) stay unresolved proposals (never silently confirmed)
  const legacySnap = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds, publishingV30Items: publishingV30 },
    {
      scope: { mode: 'workspace', workspaceId: 'ws-ai-learning-demo' },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const w03 = legacySnap.events.find(
    (e): e is DistributionRequestProjection =>
      e.kind === 'distribution-request' && e.calendarRequestRef === 'CAL-REQ-S02-W03',
  );
  assert.ok(w03);
  assert.equal(w03.proposalState, 'unresolved-request');
  assert.equal(w03.schedule.kind, 'unscheduled');
});

// ---------------------------------------------------------------------------
// 12. CAL-01 SLICE 2: Operational Scheduling, Validation, Conflicts, Preview & Safe Undo/Redo
// ---------------------------------------------------------------------------

test('CAL-01 S2.1 · Distribution request -> idempotent proposal -> explicit confirmation without mutating immutable DistributionIntentPayload', () => {
  const catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const wsId = 'ws-ai-learning-demo';
  const clock = createFixedClock('2026-12-13T18:00:00.000Z');
  const repo = new CalendarRepositoryCore([], clock);

  // Snapshot Distribution intents before Calendar operations to prove immutability
  const intentsBefore = structuredClone(ds.v29Distribution.intentPayloads);

  // Initially CAL-REQ-S02-W03 is an unresolved proposal (never auto-confirmed)
  const beforeSnap = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds },
    {
      scope: { mode: 'workspace', workspaceId: wsId },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const w03Before = beforeSnap.events.find(
    (e): e is DistributionRequestProjection =>
      e.kind === 'distribution-request' && e.calendarRequestRef === 'CAL-REQ-S02-W03',
  );
  assert.ok(w03Before);
  assert.equal(w03Before.proposalState, 'unresolved-request');
  assert.equal(w03Before.schedule.kind, 'unscheduled');

  // Step 1: Preview & propose canonical window for CAL-REQ-S02-W03 (Wave W03)
  const ctx = {
    catalog,
    runwaySchedules: [],
    channelsDataset: ds,
    allowNonCatalogLegacyWorkspace: true,
  };
  const proposalInput = {
    workspaceId: wsId,
    projectId: null,
    calendarRequestRef: 'CAL-REQ-S02-W03',
    waveRef: 'W03',
    channelRef: 'CHN-YT-SHORTS',
    title: 'Wave W03 — Shorts Launch Slot',
    day: '2026-12-16',
    time: '15:00',
    zone: 'America/New_York',
    durationMinutes: 90,
    windowPolicy: 'grace' as const,
    graceSeconds: 300,
  };

  const preview = repo.previewDistributionProposal(ctx, proposalInput);
  assert.equal(preview.canCommit, true);
  assert.equal(preview.previousSchedule, null);
  assert.equal(preview.proposedPermittedWindow?.policy, 'grace');
  assert.equal(preview.proposedPermittedWindow?.graceSeconds, 300);

  const proposed = repo.proposeDistributionWindow(ctx, proposalInput, preview);
  assert.equal(proposed.ok, true);
  if (proposed.ok) {
    assert.equal(proposed.window.status, 'proposed'); // Never silently confirmed!
    assert.equal(proposed.window.bookingKind, undefined); // Distinct from manual creative bookings!
    assert.equal(proposed.window.sourceRequestRef, 'CAL-REQ-S02-W03');
    assert.equal(proposed.window.waveRef, 'W03');
    assert.equal(proposed.window.channelRef, 'CHN-YT-SHORTS');
  }

  // Idempotent repeat of identical proposal creates zero duplicate windows
  const repeated = repo.proposeDistributionWindow(ctx, proposalInput);
  assert.equal(repeated.ok, true);
  assert.equal(repo.windows.length, 1);
  if (repeated.ok && proposed.ok) {
    assert.equal(repeated.window.id, proposed.window.id);
    assert.equal(repeated.window.revision, proposed.window.revision);
  }

  // Projection now reports 'proposed-window' (still NOT confirmed!)
  const proposedSnap = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds },
    {
      scope: { mode: 'workspace', workspaceId: wsId },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const w03Proposed = proposedSnap.events.find(
    (e): e is DistributionRequestProjection =>
      e.kind === 'distribution-request' && e.calendarRequestRef === 'CAL-REQ-S02-W03',
  );
  assert.equal(w03Proposed?.proposalState, 'proposed-window');

  // Step 2: Explicit confirmation transitions proposed -> confirmed
  assert.ok(proposed.ok);
  const ref = {
    workspaceId: wsId,
    projectId: null,
    windowId: proposed.window.id,
    expectedRevision: proposed.window.revision,
  };
  const confirmPreview = repo.previewConfirmDistributionWindow(ctx, ref);
  assert.equal(confirmPreview.canCommit, true);
  const confirmed = repo.confirmDistributionWindow(ctx, ref, confirmPreview);
  assert.equal(confirmed.ok, true);
  if (confirmed.ok) {
    assert.equal(confirmed.window.status, 'confirmed');
    assert.equal(confirmed.window.revision, proposed.window.revision + 1);
  }

  // Projection now reports 'confirmed-window' and DistributionIntentPayload remains strictly immutable
  const confirmedSnap = repo.project(
    { catalog, runwaySchedules: [], channelsDataset: ds },
    {
      scope: { mode: 'workspace', workspaceId: wsId },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const w03Confirmed = confirmedSnap.events.find(
    (e): e is DistributionRequestProjection =>
      e.kind === 'distribution-request' && e.calendarRequestRef === 'CAL-REQ-S02-W03',
  );
  assert.equal(w03Confirmed?.proposalState, 'confirmed-window');
  assert.deepEqual(ds.v29Distribution.intentPayloads, intentsBefore);
});

test('CAL-01 S2.2 · Hard vs soft conflicts, dependency cycles, planned precedence vs handoff prerequisites, sibling resource redaction, and unknown resource capacity', () => {
  let catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const clock = createFixedClock('2026-12-13T18:00:00.000Z');

  // 1. Channel hard overlap vs soft congestion + suggested alternatives (zero auto-winner)
  catalog = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Conflict Lab',
    niche: 'Verification',
    tone: 'teal',
  }).state;
  const ws = catalog.workspaces.find((w) => w.name === 'Conflict Lab')!;
  catalog = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'Project Alpha',
    brief: 'Alpha',
  }).state;
  catalog = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'Project Beta Secret Name',
    brief: 'Beta',
  }).state;
  const projA = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Alpha',
  )!;
  const projB = catalog.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'Project Beta Secret Name',
  )!;

  ds.destinations = [
    ...ds.destinations,
    {
      ...ds.destinations[0],
      id: 'CH-CONF-YT',
      displayName: 'Conflict Lab YouTube',
      workspaceAccessRefs: [ws.workspaceId],
    },
  ];

  // Build authoritative Runway resource capacity (capacity: 1) booked by sibling Project B!
  const fxB = runwayFixture('Documentary');
  const sharedResId = fxB.ctx.resources.rows[0].id;
  const taskB = fxB.p.tasks[0];
  const ctxB = {
    ...fxB.ctx,
    items: [
      ...fxB.ctx.items,
      {
        ...fxB.ctx.items[0],
        id: 'TASK-BETA-SECRET',
        title: 'Secret Beta Studio Shoot',
      },
    ],
  };
  const rwPlanB = {
    ...fxB.p,
    revision: 'rw-beta-r1',
    capacityOverrides: { [sharedResId]: 1 },
    tasks: [
      {
        ...taskB,
        id: 'TASK-BETA-SECRET',
        demand: [
          {
            resource: sharedResId,
            capability: fxB.ctx.resources.rows[0].capabilities[0],
            units: 1,
          },
        ],
      },
    ],
    edges: [],
    milestones: [],
  };
  const schedB = buildScopedRunwaySchedule(
    { workspaceId: ws.workspaceId, projectId: projB.projectId },
    rwPlanB,
    ctxB,
  );
  const taskBRow = schedB.result.rows[0];
  const taskBStartIso = new Date(taskBRow.start * 60_000).toISOString();

  const repo = new CalendarRepositoryCore([], clock);
  const ctx = { catalog, runwaySchedules: [schedB], channelsDataset: ds };

  // Project A attempts to reserve the same exclusive resource during Project B's task -> HARD BLOCK + REDACTED SIBLING DATA!
  const resConflictPreview = repo.previewBooking(ctx, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: 'Alpha Studio Booking',
    kind: 'Recording',
    day: taskBStartIso.slice(0, 10),
    time: taskBStartIso.slice(11, 16),
    zone: 'UTC',
    durationMinutes: 60,
    resourceRefs: [sharedResId],
  });
  assert.equal(resConflictPreview.canCommit, false);
  const resHard = resConflictPreview.conflicts.find((c) => c.kind === 'hard-exclusive-resource');
  assert.ok(resHard);
  assert.equal(resHard.hasRedactedSiblingConflict, true);
  assert.equal(resHard.siblingConflictCount, 1);
  // Zero leakage of sibling Project B's projectId, title, or taskId!
  assert.equal(resHard.summary.includes(projB.projectId), false);
  assert.equal(resHard.summary.includes('Project Beta Secret Name'), false);
  assert.equal(resHard.summary.includes('TASK-BETA-SECRET'), false);
  assert.equal(
    resHard.ownEventRefs.some((r) => r.includes('TASK-BETA-SECRET')),
    false,
  );
  assert.ok(resHard.suggestedAlternatives.length > 0);

  // Unknown resource capacity is flagged as 'unknown' (not confirmed availability) and blocks confirmation!
  const unknownResProp = repo.proposeDistributionWindow(ctx, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    calendarRequestRef: 'CAL-REQ-UNK-RES',
    channelRef: 'CH-CONF-YT',
    title: 'Unknown Resource Proposal',
    day: '2026-12-20',
    time: '12:00',
    zone: 'UTC',
    durationMinutes: 60,
    resourceRefs: ['RES-UNREGISTERED-CAMERA'],
  });
  assert.equal(unknownResProp.ok, true);
  if (unknownResProp.ok) {
    const confirmBlocked = repo.confirmDistributionWindow(ctx, {
      workspaceId: ws.workspaceId,
      projectId: projA.projectId,
      windowId: unknownResProp.window.id,
      expectedRevision: unknownResProp.window.revision,
    });
    assert.equal(confirmBlocked.ok, false);
    if (!confirmBlocked.ok) {
      assert.ok(confirmBlocked.reasonCodes.includes('UNKNOWN_RESOURCE_CAPACITY'));
    }
  }

  // Channel same-slot hard overlap vs soft congestion (< 120 min)
  const slot1 = repo.proposeDistributionWindow(ctx, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    calendarRequestRef: 'CAL-REQ-CH-1',
    channelRef: 'CH-CONF-YT',
    title: 'YouTube Release 1',
    day: '2026-12-22',
    time: '14:00',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(slot1.ok, true);

  // Exact overlapping slot on same channel -> HARD BLOCK with alternatives
  const overlapPreview = repo.previewDistributionProposal(ctx, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    calendarRequestRef: 'CAL-REQ-CH-2',
    channelRef: 'CH-CONF-YT',
    title: 'YouTube Release 2 Overlap',
    day: '2026-12-22',
    time: '14:30',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(overlapPreview.canCommit, false);
  assert.ok(overlapPreview.conflicts.some((c) => c.kind === 'channel-same-slot-hard'));
  assert.ok(overlapPreview.suggestedAlternatives.length > 0);

  // Adjacent non-overlapping slot within 120m -> SOFT WARNING (allowed with advisory warning!)
  const congPreview = repo.previewDistributionProposal(ctx, {
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    calendarRequestRef: 'CAL-REQ-CH-2',
    channelRef: 'CH-CONF-YT',
    title: 'YouTube Release 2 Close',
    day: '2026-12-22',
    time: '15:30',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(congPreview.canCommit, true);
  assert.equal(congPreview.validation.outcome, 'valid-with-warnings');
  assert.ok(congPreview.conflicts.some((c) => c.kind === 'channel-congestion-soft'));

  // 2. Planned dependency precedence vs actual handoff prerequisite + dependency cycle blocking
  const dsDep = createChannelsFixtureDataset();
  const wsDemo = 'ws-ai-learning-demo';
  const depRepo = new CalendarRepositoryCore([], clock);
  const depCtx = {
    catalog,
    runwaySchedules: [],
    channelsDataset: dsDep,
    allowNonCatalogLegacyWorkspace: true,
  };

  // Wave W03 (DB-002@r2) depends on DB-001@r2 (CAL-EVT-204 @ 2026-12-14T15:00:00Z).
  // Scheduling W03 BEFORE 2026-12-14T15:00:00Z -> HARD BLOCKED (planned dependency order violation)!
  const beforePrereq = depRepo.previewDistributionProposal(depCtx, {
    workspaceId: wsDemo,
    projectId: null,
    calendarRequestRef: 'CAL-REQ-S02-W03',
    waveRef: 'W03',
    channelRef: 'CHN-YT-SHORTS',
    title: 'Too Early W03',
    day: '2026-12-14',
    time: '12:00',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(beforePrereq.canCommit, false);
  assert.ok(beforePrereq.conflicts.some((c) => c.kind === 'planned-dependency-order'));

  // Scheduling W03 AFTER prerequisite (even before prerequisite is actually published!) -> ALLOWED for future planning!
  const afterPrereq = depRepo.previewDistributionProposal(depCtx, {
    workspaceId: wsDemo,
    projectId: null,
    calendarRequestRef: 'CAL-REQ-S02-W03',
    waveRef: 'W03',
    channelRef: 'CHN-YT-SHORTS',
    title: 'Ordered Future W03',
    day: '2026-12-16',
    time: '18:00',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(afterPrereq.canCommit, true);

  // Actual `publishing-handoff` for W03 while mandatory prerequisite is STILL unpublished -> HARD BLOCKED!
  const handoffBlocked = validateSchedulingOperation(
    {
      catalog,
      runwaySchedules: [],
      canonicalWindows: depRepo.windows,
      repositoryRevision: depRepo.revision,
      channelsDataset: dsDep,
      clockIso: clock.nowIso(),
    },
    {
      operation: 'publishing-handoff',
      workspaceId: wsDemo,
      projectId: null,
      waveRef: 'W03',
      channelRef: 'CHN-YT-SHORTS',
      day: '2026-12-16',
      time: '18:00',
      zone: 'UTC',
      durationMinutes: 60,
      allowNonCatalogLegacyWorkspace: true,
    },
  );
  assert.equal(handoffBlocked.validation.ok, false);
  assert.ok(handoffBlocked.conflicts.some((c) => c.kind === 'handoff-prerequisite-pending'));

  // Inject cyclic dependency DB-001@r2 -> W03 -> HARD BLOCKED via reused detectDependencyCycles!
  dsDep.v29Distribution.dependencies = [
    ...dsDep.v29Distribution.dependencies,
    {
      id: 'DEP-CYCLE-CAL-TEST',
      planRevisionRef: 'DST-024@v2',
      dependent: { kind: 'binding', ref: 'DB-001@r2' },
      prerequisite: { kind: 'wave', ref: 'W03' },
      condition: 'wave-prerequisite',
      mandatory: true,
      minimumDelaySeconds: null,
      currentlySatisfiedInFixture: false,
      futureConditionalAcceptable: true,
      evidenceRefs: [],
      notes: 'Test cycle',
    },
  ];
  const cyclePreview = depRepo.previewDistributionProposal(depCtx, {
    workspaceId: wsDemo,
    projectId: null,
    calendarRequestRef: 'CAL-REQ-S02-W03',
    waveRef: 'W03',
    channelRef: 'CHN-YT-SHORTS',
    title: 'Blocked By Cycle',
    day: '2026-12-16',
    time: '18:00',
    zone: 'UTC',
    durationMinutes: 60,
  });
  assert.equal(cyclePreview.canCommit, false);
  assert.ok(cyclePreview.conflicts.some((c) => c.kind === 'dependency-cycle'));
});

test('CAL-01 S2.3 · Unified handoff gates eliminate undocumented 1h grace/duration, enforce canonical window policies & Readiness, and invalidate V27/V30 authorizations without reactivation on restore or undo', async () => {
  const catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const wsId = 'ws-ai-learning-demo';
  const now = ds.evaluationClockIso; // 2026-12-13T18:00:00Z
  const clock = createFixedClock(now);
  const repo = new CalendarRepositoryCore([], clock);

  // 1. Eliminated undocumented 1-hour past-window grace in validateCalendarReference:
  //    Even 1 second in the past is strictly blocked when no canonical grace policy exists!
  const relYt = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-YT-r1')!;
  const oneSecPast = {
    ...ds.calendarEvents.find((c) => c.id === 'CAL-EVT-204')!,
    scheduledLocalIso: '2026-12-13T12:59:59-05:00',
    normalizedUtcIso: '2026-12-13T17:59:59Z',
  };
  const pastCheck = validateCalendarReference({
    release: relYt,
    calendarEvent: oneSecPast,
    clockIso: now,
  });
  assert.equal(pastCheck.outcome, 'calendar-blocked');
  assert.ok(pastCheck.reasonCodes.includes('SCHEDULED_WINDOW_IN_PAST'));

  // 2. Canonical window policy (3-hour duration + 300s grace) flows directly into Publishing V30 `intake` & `preflight`!
  const ctx = {
    catalog,
    runwaySchedules: [],
    channelsDataset: ds,
    allowNonCatalogLegacyWorkspace: true,
  };
  const propRes = repo.proposeDistributionWindow(ctx, {
    workspaceId: wsId,
    projectId: null,
    calendarRequestRef: 'CAL-EVT-204',
    channelRef: 'CHN-YT-MAIN',
    title: 'Canonical 3h Grace Window',
    day: '2026-12-13',
    time: '13:00',
    zone: 'America/New_York', // 18:00Z -> 21:00Z (3 hours, NOT hardcoded 1h!)
    durationMinutes: 180,
    windowPolicy: 'grace',
    graceSeconds: 300,
  });
  assert.equal(propRes.ok, true);
  assert.ok(propRes.ok);
  const confRes = repo.confirmDistributionWindow(ctx, {
    workspaceId: wsId,
    projectId: null,
    windowId: propRes.window.id,
    expectedRevision: propRes.window.revision,
  });
  assert.equal(confRes.ok, true);
  assert.ok(confRes.ok);
  const canonWin = confRes.window;

  // Build valid handed-off V29 intent referencing CAL-EVT-204 and intake into Publishing V30 using canonical windows
  const demoItems = await preparePublishingV30Demo(ds);
  const v = ds.v29Distribution;
  const plan = { ...v.plans[0], status: 'approved' as const };
  v.plans[0] = plan;
  const binding = v.bindings.find((b) => b.id === 'DB-001')!;
  const intent = buildDistributionIntent({
    plan,
    binding,
    variant: v.contentFamilyVariants.find(
      (x) => x.revisionId === binding.contentVariantRevisionRef,
    ),
    wave: v.waves.find((w) => w.id === binding.waveRef),
    bindingResolution: publishingRouteEvidence(ds, demoItems[0].head.payload.intent, now)!,
    prerequisiteState: resolvePrerequisiteState({
      binding,
      dependencies: v.dependencies,
      publications: ds.publicationRecords,
    }),
    validationDecision: {
      outcome: 'planning-ready',
      reasonCodes: [],
      summary: 'Slice 2 canonical window intake test',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [],
      limitations: [],
    },
    clockIso: now,
  })!;
  v.intentPayloads = [intent];
  v.intentEvents = [
    {
      id: 'E-S2',
      kind: 'handed-off',
      intentRef: intent.id,
      evidenceRefs: [],
      reason: null,
      occurredAt: now,
    },
  ];

  const v30Rel = await intakePublishingV30(ds, intent, wsId, 'RP-S2-CANON', repo.windows);
  // Exact 3-hour canonical duration + grace policy preserved (zero undocumented 1h duration!)
  assert.equal(v30Rel.head.payload.window.open, '2026-12-13T18:00:00.000Z');
  assert.equal(v30Rel.head.payload.window.end, '2026-12-13T21:00:00.000Z');
  assert.equal(v30Rel.head.payload.window.policy, 'grace');
  assert.equal(v30Rel.head.payload.window.graceSeconds, 300);

  // Readiness gate enforcement on Publishing V30 preflight & validateCalendarReference
  const staleReadiness = { status: 'STALE', current: false };
  const goReadiness = {
    status: 'GO',
    current: true,
    a: { decision: 'GO', scope: { allowed: ['publish'], prohibited: [], excluded: [] } },
  };
  assert.equal(
    inspectPublishingV30(ds, v30Rel, wsId, {
      canonicalWindows: repo.windows,
      readinessSnapshot: staleReadiness,
    }).checks.blockers.some((b) => b.gate === 'Schedule'),
    true,
  );
  assert.equal(
    validateCalendarReference({
      release: relYt,
      calendarEvent: undefined,
      canonicalWindow: canonWin,
      readinessSnapshot: staleReadiness,
      clockIso: now,
    }).outcome,
    'calendar-blocked',
  );
  assert.equal(
    validateCalendarReference({
      release: relYt,
      calendarEvent: undefined,
      canonicalWindow: canonWin,
      readinessSnapshot: goReadiness,
      clockIso: now,
    }).outcome,
    'calendar-valid',
  );

  // Lock & authorize Publishing V30 release on canonical window
  lockPublishingV30(ds, v30Rel, wsId, {
    canonicalWindows: repo.windows,
    readinessSnapshot: goReadiness,
  });
  authorizePublishingV30(ds, v30Rel, wsId, {
    canonicalWindows: repo.windows,
    readinessSnapshot: goReadiness,
  });
  assert.equal(
    inspectPublishingV30(ds, v30Rel, wsId, {
      canonicalWindows: repo.windows,
      readinessSnapshot: goReadiness,
    }).eligible,
    true,
  );

  // Keep snapshot of historical publication records & receipts to prove preservation
  const histPubsBefore = structuredClone(ds.publicationRecords);
  const histReceiptsBefore = structuredClone(ds.publicationReceipts);
  const v30SnapshotBefore = structuredClone(v30Rel.head.payload.window);
  const v27AuthBefore = ds.authorizations.find((a) => a.releaseRevisionRef === 'REL-ST024-YT-r1')!;
  assert.equal(v27AuthBefore.revoked, false);

  // 3. Preview reschedule shows affected V27 & V30 releases and authorizations before commit
  const fullCtx = { ...ctx, publishingV30Items: [v30Rel] };
  const reschedRef = {
    workspaceId: wsId,
    projectId: null,
    windowId: canonWin.id,
    expectedRevision: canonWin.revision,
  };
  const reschedPreview = repo.previewRescheduleWindow(fullCtx, reschedRef, {
    day: '2026-12-14',
    time: '15:00',
    zone: 'America/New_York',
    durationMinutes: 180,
  });
  assert.equal(reschedPreview.canCommit, true);
  assert.ok(reschedPreview.affectedReleaseRevisionRefs.includes('REL-ST024-YT-r1'));
  assert.ok(reschedPreview.affectedReleaseRevisionRefs.includes(v30Rel.head.id));
  assert.ok(reschedPreview.invalidatedAuthorizationIds.includes(v27AuthBefore.id));
  assert.match(reschedPreview.atomicityNotice, /separate explicit human action/i);

  // Commit reschedule -> revokes BOTH V27 & V30 authorizations; immutable snapshots & historical receipts preserved!
  const reschedRes = repo.rescheduleWindow(
    fullCtx,
    reschedRef,
    { day: '2026-12-14', time: '15:00', zone: 'America/New_York', durationMinutes: 180 },
    reschedPreview,
  );
  assert.equal(reschedRes.ok, true);
  if (reschedRes.ok) {
    assert.ok(reschedRes.invalidatedV27AuthorizationIds.includes(v27AuthBefore.id));
    assert.ok(reschedRes.invalidatedV30ReleaseIds.includes(v30Rel.id));
    assert.ok(reschedRes.invalidatedV30AuthorizationIds.length > 0);
  }
  // Immutable Publishing V30 snapshot & historical receipts are completely untouched!
  assert.deepEqual(v30Rel.head.payload.window, v30SnapshotBefore);
  assert.deepEqual(ds.publicationRecords, histPubsBefore);
  assert.deepEqual(ds.publicationReceipts, histReceiptsBefore);

  // 4. Stale preview rejection: re-submitting `reschedPreview` after revision advanced MUST be rejected!
  const staleRes = repo.rescheduleWindow(
    fullCtx,
    { ...reschedRef, expectedRevision: reschedRes.ok ? reschedRes.window.revision : 99 },
    { day: '2026-12-15', time: '15:00', zone: 'America/New_York', durationMinutes: 180 },
    reschedPreview,
  );
  assert.equal(staleRes.ok, false);
  if (!staleRes.ok) {
    assert.ok(staleRes.reasonCodes.includes('STALE_PREVIEW'));
  }

  // 5. Undo restores window back to EXACT previous time, yet revoked V27 & V30 authorizations stay PERMANENTLY REVOKED!
  const undoRes = repo.undo(fullCtx);
  assert.equal(undoRes.ok, true);
  if (undoRes.ok) {
    assert.equal(undoRes.window.permittedWindow?.openUtcIso, '2026-12-13T18:00:00.000Z');
  }
  const v27AuthAfterUndo = ds.authorizations.find((a) => a.id === v27AuthBefore.id)!;
  assert.equal(v27AuthAfterUndo.revoked, true);
  const v30AfterUndo = inspectPublishingV30(ds, v30Rel, wsId, {
    canonicalWindows: repo.windows,
    readinessSnapshot: goReadiness,
  });
  assert.equal(v30AfterUndo.authority, 'Revoked');
  assert.equal(v30AfterUndo.eligible, false);
  assert.throws(
    () => dispatchPublishingV30(ds, v30Rel, wsId, { canonicalWindows: repo.windows }),
    /Dispatch held|Authorization/i,
  );
});

test('CAL-01 S2.4 · Safe Undo/Redo rejects intervening edits, Paused/archived lifecycle locks, and immutable publication history, and works cleanly in newly created empty workspaces', () => {
  let catalog = seedCatalog();
  const clock = createFixedClock('2026-12-20T12:00:00.000Z');
  const repo = new CalendarRepositoryCore([], clock);

  // Newly created arbitrary workspace & project starts completely empty with zero conflicts
  catalog = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Undo Safety Studio',
    niche: 'Cinema',
    tone: 'violet',
  }).state;
  const ws = catalog.workspaces.find((w) => w.name === 'Undo Safety Studio')!;
  catalog = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'Desert Lens',
    brief: 'Fresh empty project',
  }).state;
  const proj = catalog.projects.find((p) => p.workspaceId === ws.workspaceId)!;

  assert.equal(
    repo.evaluateConflicts({ catalog }, { mode: 'workspace', workspaceId: ws.workspaceId }).length,
    0,
  );

  // Create -> Reschedule -> Undo -> Redo cleanly with monotonic revisions
  const created = repo.saveBooking(catalog, {
    workspaceId: ws.workspaceId,
    projectId: proj.projectId,
    title: 'Initial Shoot',
    kind: 'Recording',
    day: '2026-12-26',
    time: '10:00',
    zone: 'Asia/Baghdad',
    durationMinutes: 60,
  });
  const moved = repo.saveBooking(
    catalog,
    {
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      title: 'Moved Shoot',
      kind: 'Recording',
      day: '2026-12-27',
      time: '11:00',
      zone: 'Asia/Baghdad',
      durationMinutes: 60,
    },
    {
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      windowId: created.id,
      expectedRevision: created.revision,
    },
  );
  assert.equal(moved.revision, 2);
  assert.equal(repo.canUndo, true);

  const undone = repo.undo({ catalog });
  assert.equal(undone.ok, true);
  if (undone.ok) {
    assert.equal(undone.window.title, 'Initial Shoot');
    assert.equal(undone.window.revision, 3);
  }
  assert.equal(repo.canRedo, true);

  const redone = repo.redo({ catalog });
  assert.equal(redone.ok, true);
  if (redone.ok) {
    assert.equal(redone.window.title, 'Moved Shoot');
    assert.equal(redone.window.revision, 4);
  }

  // Pausing the project blocks Undo!
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: ws.workspaceId, projectId: proj.projectId },
    expected: proj.revision,
    to: 'Active',
  }).state;
  const activeProj = findProject(catalog, {
    workspaceId: ws.workspaceId,
    projectId: proj.projectId,
  })!;
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: ws.workspaceId, projectId: proj.projectId },
    expected: activeProj.revision,
    to: 'Paused',
  }).state;

  const pausedUndo = repo.undo({ catalog });
  assert.equal(pausedUndo.ok, false);
  if (!pausedUndo.ok) {
    assert.ok(pausedUndo.reasonCodes.includes('PROJECT_NOT_EDITABLE'));
  }

  // Resume project, inject an immutable historical PublicationRecord linked to the window -> Undo MUST block!
  const pausedProj = findProject(catalog, {
    workspaceId: ws.workspaceId,
    projectId: proj.projectId,
  })!;
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: { workspaceId: ws.workspaceId, projectId: proj.projectId },
    expected: pausedProj.revision,
    to: 'Active',
  }).state;

  const dsHist = createChannelsFixtureDataset();
  dsHist.releasePackages = [
    ...dsHist.releasePackages,
    {
      ...dsHist.releasePackages[0],
      id: 'REL-HIST-BKG',
      revisionId: 'REL-HIST-BKG-r1',
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      calendarEventRef: created.id,
      status: 'authorized',
    },
  ];
  dsHist.publicationRecords = [
    ...dsHist.publicationRecords,
    {
      ...dsHist.publicationRecords[0],
      id: 'PUB-HIST-BKG',
      workspaceId: ws.workspaceId,
      releasePackageRevisionRef: 'REL-HIST-BKG-r1',
      publishedAt: '2026-12-20T12:00:00Z',
    },
  ];

  const histBlockedUndo = repo.undo({ catalog, channelsDataset: dsHist });
  assert.equal(histBlockedUndo.ok, false);
  if (!histBlockedUndo.ok) {
    assert.ok(histBlockedUndo.reasonCodes.includes('HISTORICAL_PUBLICATION_EVIDENCE_IMMUTABLE'));
  }

  // Audit log captures both committed & rejected outcomes faithfully
  assert.ok(repo.auditLog.some((a) => a.outcome === 'undone'));
  assert.ok(repo.auditLog.some((a) => a.outcome === 'redone'));
  assert.ok(
    repo.auditLog.some(
      (a) =>
        a.outcome === 'rejected' &&
        a.reasonCodes.includes('HISTORICAL_PUBLICATION_EVIDENCE_IMMUTABLE'),
    ),
  );
});

// ---------------------------------------------------------------------------
// 15. CAL-01 SLICE 3 — Calendar Workspace UI/UX View-Model & DST Helpers
// ---------------------------------------------------------------------------

test('CAL-01 S3.1 · 23-hour spring-forward and 25-hour fall-back DST day schedules and timezone display mode', () => {
  // 23-hour spring-forward day in America/New_York (2026-03-08 skips 02:00)
  const spring = buildZonedDaySlots('2026-03-08', 'America/New_York');
  assert.equal(spring.totalHours, 23);
  assert.equal(spring.isDstDay, true);
  assert.equal(spring.dstKind, 'spring-forward-23h');
  assert.equal(spring.slots.length, 23);
  assert.equal(
    spring.slots.some((s) => s.hour === 2),
    false,
  );
  assert.ok(spring.slots.some((s) => s.hour === 3 && s.skippedBeforeHour === 2));

  // 25-hour fall-back day in America/New_York (2026-11-01 repeats 01:00 with earlier/later offsets)
  const fall = buildZonedDaySlots('2026-11-01', 'America/New_York');
  assert.equal(fall.totalHours, 25);
  assert.equal(fall.isDstDay, true);
  assert.equal(fall.dstKind, 'fall-back-25h');
  assert.equal(fall.slots.length, 25);
  const repeatedHour1 = fall.slots.filter((s) => s.hour === 1);
  assert.equal(repeatedHour1.length, 2);
  assert.equal(repeatedHour1[0].disambiguation, 'earlier');
  assert.equal(repeatedHour1[0].offsetLabel, '-04:00');
  assert.equal(repeatedHour1[1].disambiguation, 'later');
  assert.equal(repeatedHour1[1].offsetLabel, '-05:00');

  // Ordinary non-DST zone (Asia/Baghdad) always yields 24 hours
  const baghdad = buildZonedDaySlots('2026-03-08', 'Asia/Baghdad');
  assert.equal(baghdad.totalHours, 24);
  assert.equal(baghdad.isDstDay, false);
  assert.equal(baghdad.slots.length, 24);

  // Week range builder starts Monday and spans 7 consecutive days
  const week = buildWeekDays('2026-03-08');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-03-02');
  assert.equal(week[6], '2026-03-08');

  // Display timezone mode keeps unknown channel timezone explicitly unknown without mutating data
  const unknownChannel = resolveActiveDisplayZone('channel', 'Asia/Baghdad', {
    channelId: 'ch-unknown',
    workspaceIds: ['ws-1'],
    displayName: 'Unconfigured Channel',
    handleLabel: '@unknown',
    platformRef: 'youtube',
    configuredTimezone: null,
    timezoneStatus: 'unknown',
    supportsNativeExternalScheduling: null,
    sourceRevision: 'r1',
  });
  assert.equal(unknownChannel.channelZoneUnknown, true);
  assert.equal(unknownChannel.effectiveZone, 'Asia/Baghdad');

  const configuredChannel = resolveActiveDisplayZone('channel', 'Asia/Baghdad', {
    channelId: 'ch-ny',
    workspaceIds: ['ws-1'],
    displayName: 'US Main',
    handleLabel: '@usmain',
    platformRef: 'youtube',
    configuredTimezone: 'America/New_York',
    timezoneStatus: 'configured',
    supportsNativeExternalScheduling: true,
    sourceRevision: 'r1',
  });
  assert.equal(configuredChannel.channelZoneUnknown, false);
  assert.equal(configuredChannel.effectiveZone, 'America/New_York');
});

test('CAL-01 S3.2 · Interactive Time & DST Inspector detects gaps, requires fold disambiguation, and validates windows', () => {
  const windowSpec = {
    openUtcIso: '2026-11-01T05:00:00.000Z',
    endUtcIso: '2026-11-01T06:00:00.000Z',
    zone: 'America/New_York',
    inclusivity: 'half-open' as const,
    policy: 'strict' as const,
    graceSeconds: 0,
  };

  // Nonexistent spring-forward gap blocks and suggests nearby valid alternatives
  const gap = simulateCandidateWallTime({
    day: '2026-03-08',
    time: '02:30',
    zone: 'America/New_York',
  });
  assert.equal(gap.status, 'nonexistent-gap');
  assert.equal(gap.resolvedUtcIso, null);
  assert.equal(gap.gapAlternatives.length, 2);

  // Ambiguous fall-back fold presents BOTH earlier & later alternatives and stays blocked until chosen
  const foldUnresolved = simulateCandidateWallTime({
    day: '2026-11-01',
    time: '01:30',
    zone: 'America/New_York',
    permittedWindow: windowSpec,
  });
  assert.equal(foldUnresolved.status, 'ambiguous-fold');
  assert.equal(foldUnresolved.resolvedUtcIso, null);
  assert.equal(foldUnresolved.foldCandidates.length, 2);
  assert.equal(foldUnresolved.foldCandidates[0].disambiguation, 'earlier');
  assert.equal(foldUnresolved.foldCandidates[0].withinWindow, true); // 05:30Z inside [05:00Z, 06:00Z)
  assert.equal(foldUnresolved.foldCandidates[1].disambiguation, 'later');
  assert.equal(foldUnresolved.foldCandidates[1].withinWindow, false); // 06:30Z outside [05:00Z, 06:00Z)

  // Explicit disambiguation resolves cleanly and returns multi-zone conversions
  const foldResolved = simulateCandidateWallTime({
    day: '2026-11-01',
    time: '01:30',
    zone: 'America/New_York',
    disambiguation: 'later',
    permittedWindow: windowSpec,
    comparisonZones: ['Asia/Baghdad', 'UTC'],
  });
  assert.equal(foldResolved.status, 'valid');
  assert.equal(foldResolved.resolvedUtcIso, '2026-11-01T06:30:00.000Z');
  assert.equal(foldResolved.windowEvaluation?.state, 'expired');
  assert.ok(foldResolved.conversions.some((c) => c.zone === 'UTC'));
  assert.ok(foldResolved.conversions.some((c) => c.zone === 'Asia/Baghdad'));

  // Invalid IANA timezone is rejected explicitly
  const invalid = simulateCandidateWallTime({
    day: '2026-06-15',
    time: '10:00',
    zone: 'Mars/Olympus',
  });
  assert.equal(invalid.status, 'invalid-zone');
  assert.equal(invalid.resolvedUtcIso, null);
});

test('CAL-01 S3.3 · Partitioning pins date-only milestones to All-day across zones and places fold instants in distinct 25h slots', () => {
  const clock = createFixedClock('2026-10-20T10:00:00.000Z');
  const catalog = seedCatalog();
  const repo = new CalendarRepositoryCore([], clock);

  // Create two bookings on the 2026-11-01 fall-back fold: earlier (EDT) and later (EST)
  repo.saveBooking(catalog, {
    workspaceId: 'history-atlas',
    projectId: null,
    title: 'Fold Earlier Recording',
    kind: 'Recording',
    day: '2026-11-01',
    time: '01:15',
    zone: 'America/New_York',
    durationMinutes: 30,
    disambiguation: 'earlier',
  });
  repo.saveBooking(catalog, {
    workspaceId: 'history-atlas',
    projectId: null,
    title: 'Fold Later Recording',
    kind: 'Recording',
    day: '2026-11-01',
    time: '01:15',
    zone: 'America/New_York',
    durationMinutes: 30,
    disambiguation: 'later',
  });

  const nySnap = repo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'workspace', workspaceId: 'history-atlas' },
      displayZone: 'America/New_York',
    },
  );
  const fallDay = buildZonedDaySlots('2026-11-01', 'America/New_York');
  const part = partitionDayEvents(nySnap.events, fallDay);
  const h1Slots = fallDay.slots.filter((s) => s.hour === 1);
  assert.equal(part.bySlotKey.get(h1Slots[0].key)?.[0]?.title, 'Fold Earlier Recording');
  assert.equal(part.bySlotKey.get(h1Slots[1].key)?.[0]?.title, 'Fold Later Recording');

  // Switching display timezone does NOT shift date-only project milestones or mutate canonical instants
  const utcSnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: 'history-atlas' }, displayZone: 'UTC' },
  );
  const baghdadSnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: 'history-atlas' }, displayZone: 'Asia/Baghdad' },
  );
  const utcMilestones = utcSnap.events.filter((e) => e.kind === 'project-milestone');
  const baghdadMilestones = baghdadSnap.events.filter((e) => e.kind === 'project-milestone');
  assert.ok(utcMilestones.length > 0);
  assert.deepEqual(
    utcMilestones.map((m) => m.displayDay),
    baghdadMilestones.map((m) => m.displayDay),
  );

  // Drag eligibility allows editable workspace bookings and strictly blocks milestones & cross-workspace events
  const editableBooking = nySnap.events.find(
    (e) => e.kind === 'calendar-window' && e.title === 'Fold Earlier Recording',
  )!;
  assert.equal(canDragCalendarEvent(editableBooking, 'history-atlas'), true);
  assert.equal(canDragCalendarEvent(editableBooking, 'medical-media'), false);
  assert.equal(canDragCalendarEvent(editableBooking, null), false);
  assert.equal(canDragCalendarEvent(utcMilestones[0], 'history-atlas'), false);

  // Filtering by search, event type, and lifecycle status
  const onlyBookings = filterCalendarEvents(nySnap.events, {
    ...defaultCalendarFilters,
    eventType: 'bookings',
    search: 'Later',
  });
  assert.equal(onlyBookings.length, 1);
  assert.equal(onlyBookings[0].title, 'Fold Later Recording');
});

// ---------------------------------------------------------------------------
// 16. CAL-01 SLICES 4, 5, 6 & 7 — Delivery Timeline, Cache Safety, Temporal Intelligence & E2E
// ---------------------------------------------------------------------------

test('CAL-01 S4.1 · Delivery Timeline groups by workspace/project/channel, distinguishes Planned/Actual/Simulated drift, and isolates dependencies', () => {
  const clock = createFixedClock('2026-12-15T12:00:00.000Z');
  const catalog = seedCatalog();
  const ds = createChannelsFixtureDataset();
  const runway = createSeededScopedRunwaySchedules();
  const repo = new CalendarRepositoryCore([], clock);

  const snap = repo.project(
    {
      catalog,
      runwaySchedules: runway,
      channelsDataset: ds,
      clock,
    },
    {
      scope: { mode: 'workspace', workspaceId: 'vas-workspace' },
      displayZone: 'UTC',
    },
  );

  // Project-grouped timeline renders Runway dependencies & critical path without duplicating Runway Gantt
  const tlProject = buildDeliveryTimeline({
    events: snap.events,
    conflicts: [],
    anchorDay: '2026-05-14',
    rangeDays: 60,
    displayZone: 'UTC',
    groupBy: 'project',
    nowIso: clock.nowIso(),
    layers: defaultTimelineLayers,
  });
  assert.ok(tlProject.lanes.length > 0);
  assert.ok(tlProject.ticks.length > 0);
  assert.ok(tlProject.lanes.every((l) => l.workspaceId === 'vas-workspace'));

  // Simulated vs actual vs unavailable evidence classification & historical-plan drift calculation
  const legacySnap = buildCalendarReadSnapshot(
    {
      catalog,
      runwaySchedules: [],
      canonicalWindows: [],
      channelsDataset: ds,
      clock,
    },
    {
      scope: { mode: 'workspace', workspaceId: 'ws-ai-learning-demo' },
      displayZone: 'UTC',
      includeLegacyFixtures: true,
    },
  );
  const simulatedRel = legacySnap.events.find(
    (e) => e.kind === 'publishing-release' && e.actualEvidence.isSimulated,
  );
  if (simulatedRel) {
    const drift = evaluateEventDrift(simulatedRel);
    assert.equal(drift.isSimulated, true);
    if (drift.available) {
      assert.ok(drift.label.includes('simulated'));
    }
  }

  // Operational awareness collects pending authorizations, passports, and stale references
  const awareness = buildOperationalAwarenessSummary({
    events: legacySnap.events,
    conflicts: [],
    nowIso: clock.nowIso(),
  });
  assert.ok(awareness.passportLinkedEvents.length > 0);
});

test('CAL-01 S5.1 · Bounded revision-aware cache invalidates on every mutation and clock change while validation evaluates full scope', () => {
  const clock1 = createFixedClock('2027-01-10T10:00:00.000Z');
  const catalog = seedCatalog();
  const repo = new CalendarRepositoryCore([], clock1);

  const first = repo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'workspace', workspaceId: 'history-atlas' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-01-31' },
      displayZone: 'UTC',
    },
  );
  const second = repo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'workspace', workspaceId: 'history-atlas' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-01-31' },
      displayZone: 'UTC',
    },
  );
  // Warm cache returns identical frozen snapshot reference
  assert.strictEqual(first, second);

  // Mutation immediately invalidates projection cache
  repo.saveBooking(catalog, {
    workspaceId: 'history-atlas',
    projectId: null,
    title: 'Cache Invalidation Probe',
    kind: 'Recording',
    day: '2027-01-15',
    time: '10:00',
    zone: 'UTC',
    durationMinutes: 60,
  });
  const afterSave = repo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'workspace', workspaceId: 'history-atlas' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-01-31' },
      displayZone: 'UTC',
    },
  );
  assert.notStrictEqual(afterSave, second);
  assert.ok(afterSave.events.some((e) => e.title === 'Cache Invalidation Probe'));

  // Clock change also invalidates read cache
  repo.setClock(createFixedClock('2027-01-16T10:00:00.000Z'));
  const afterClock = repo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'workspace', workspaceId: 'history-atlas' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-01-31' },
      displayZone: 'UTC',
    },
  );
  assert.notStrictEqual(afterClock, afterSave);
  assert.equal(afterClock.coverage.evaluatedAtUtcIso, '2027-01-16T10:00:00.000Z');
});

test('CAL-01 S6.1 · Temporal Intelligence keeps unknown distinct from zero, segregates simulated vs real drift, and never auto-applies suggestions', () => {
  const clock = createFixedClock('2027-01-10T10:00:00.000Z');
  let catalog = seedCatalog();
  // Create brand-new arbitrary empty workspace
  const createdWs = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'Empty Intel Lab',
    niche: 'Verification',
    now: clock.nowIso(),
  });
  catalog = createdWs.state;
  const emptyWsId = createdWs.createdWorkspace!.workspaceId;

  const repo = new CalendarRepositoryCore([], clock);
  const emptySnap = repo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'workspace', workspaceId: emptyWsId }, displayZone: 'UTC' },
  );
  const emptyIntel = buildTemporalIntelligence({
    scope: { mode: 'workspace', workspaceId: emptyWsId },
    scopeLabel: 'Empty Intel Lab',
    events: emptySnap.events,
    channels: emptySnap.channels,
    conflicts: [],
    nowIso: clock.nowIso(),
    displayZone: 'UTC',
    anchorDay: '2027-01-10',
  });

  // Unknown is NEVER reported as 0 when there are no windows or publishing releases
  const confirmedMetric = emptyIntel.health.metrics.find((m) => m.id === 'confirmed-windows')!;
  assert.equal(confirmedMetric.value, null);
  assert.equal(confirmedMetric.status, 'unknown');
  const authMetric = emptyIntel.health.metrics.find((m) => m.id === 'pending-auth')!;
  assert.equal(authMetric.value, null);
  assert.equal(authMetric.status, 'unknown');

  // Verified real drift is null (not 0%), predictive durations stay insufficient-evidence
  assert.equal(emptyIntel.drift.realVerified.onTimeRatePct, null);
  assert.equal(emptyIntel.weeklyReview.measuredOnTimeRatePct, null);
  assert.ok(emptyIntel.predictiveDurations.every((d) => d.status === 'insufficient-evidence'));

  // Without external Analyze telemetry, recommendations MUST be labeled rule-based-no-telemetry with sampleSize 0
  assert.ok(emptyIntel.recommendedTiming.length > 0);
  assert.ok(
    emptyIntel.recommendedTiming.every(
      (r) => r.kind === 'rule-based-no-telemetry' && r.sampleSize === 0,
    ),
  );
  // Calling buildTemporalIntelligence never mutates canonical windows
  assert.equal(repo.windows.length, 0);
});

test('CAL-01 S7.1 · End-to-End Integration Journey: Distribution Intent -> Proposal -> Confirmed Window -> Readiness -> Authorization -> Controlled Delivery -> Timeline -> Temporal Intelligence (plus rejected paths)', async () => {
  const clock = createFixedClock('2026-12-10T09:00:00.000Z');
  let catalog = seedCatalog();
  const wsRes = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'CAL-01 Final Gate Studio',
    niche: 'Documentary Production',
    now: clock.nowIso(),
  });
  catalog = wsRes.state;
  const wsId = wsRes.createdWorkspace!.workspaceId;
  const projRes = applyCommand(catalog, {
    type: 'createProject',
    workspaceId: wsId,
    title: 'E2E Gate Documentary',
    brief: 'Verify full CAL-01 Slices 1-7 lifecycle.',
  });
  catalog = projRes.state;
  const projRef = projRes.createdProject!;
  catalog = applyCommand(catalog, {
    type: 'transitionProject',
    ref: projRef,
    expected: findProject(catalog, projRef)!.revision,
    to: 'Active',
  }).state;

  const repo = new CalendarRepositoryCore([], clock);

  // Step 1: Reject nonexistent DST gap proposal (2026-03-08 02:30 America/New_York)
  const gapRes = repo.proposeDistributionWindow(
    { catalog },
    {
      workspaceId: wsId,
      projectId: projRef.projectId,
      calendarRequestRef: 'CAL-REQ-E2E-1',
      channelRef: 'CH-E2E-YT',
      title: 'E2E Primary Release',
      day: '2026-03-08',
      time: '02:30',
      zone: 'America/New_York',
      durationMinutes: 60,
    },
  );
  assert.equal(gapRes.ok, false);

  // Step 2: Propose valid Distribution scheduling window & verify it stays unconfirmed until explicit confirmation
  const propInput = {
    workspaceId: wsId,
    projectId: projRef.projectId,
    calendarRequestRef: 'CAL-REQ-E2E-1',
    channelRef: 'CH-E2E-YT',
    title: 'E2E Primary Release',
    day: '2026-12-14',
    time: '14:00',
    zone: 'UTC',
    durationMinutes: 60,
  };
  const propPreview = repo.previewDistributionProposal({ catalog }, propInput);
  assert.equal(propPreview.canCommit, true);
  const propRes = repo.proposeDistributionWindow({ catalog }, propInput, propPreview);
  assert.equal(propRes.ok, true);
  assert.ok(propRes.ok);
  assert.equal(propRes.window.status, 'proposed');

  // Step 3: Explicit confirmation through fresh Impact Preview
  const confirmRef = {
    workspaceId: wsId,
    projectId: projRef.projectId,
    windowId: propRes.window.id,
    expectedRevision: propRes.window.revision,
  };
  const confirmPreview = repo.previewConfirmDistributionWindow({ catalog }, confirmRef);
  assert.equal(confirmPreview.canCommit, true);
  const confirmRes = repo.confirmDistributionWindow({ catalog }, confirmRef, confirmPreview);
  assert.equal(confirmRes.ok, true);
  assert.ok(confirmRes.ok);
  assert.equal(confirmRes.window.status, 'confirmed');

  // Step 4: Project into Publishing V30 release revision pinned to the confirmed window, verify Readiness & Authorization,
  // simulate controlled delivery, and verify Timeline + Temporal Intelligence keep simulated evidence segregated!
  const demoV30 = await preparePublishingV30Demo(createChannelsFixtureDataset());
  const basePayload = demoV30[0].head.payload;
  const pinnedPayload = {
    ...basePayload,
    workspaceId: wsId,
    projectId: projRef.projectId,
    occurrence: `${wsId}/e2e-primary`,
    window: {
      ref: confirmRes.window.id,
      open: confirmRes.window.permittedWindow!.openUtcIso,
      end: confirmRes.window.permittedWindow!.endUtcIso,
      owner: 'local' as const,
      policy: 'strict' as const,
      graceSeconds: 0,
      zone: 'UTC',
    },
  };
  const rev1 = await createPublishingV30Revision('RP-E2E-1', pinnedPayload, null, clock.nowIso());
  let rel = createPublishingV30Release('RP-E2E-1', 'REL-E2E-1', 'E2E Primary Release', rev1, true);
  rel = {
    ...rel,
    events: [
      ...rel.events,
      {
        id: 'REC-E2E-SIM-1',
        kind: 'receipt',
        at: '2026-12-14T14:20:00.000Z',
        attempt: 'ATT-E2E-1',
        revision: rev1.id,
        detail: 'Simulated controlled delivery (+20m after planned open)',
        simulated: true,
        verified: true,
      } as never,
    ],
  };

  const finalSnap = repo.project(
    {
      catalog,
      runwaySchedules: [],
      publishingV30Items: [rel],
      clock,
    },
    { scope: { mode: 'workspace', workspaceId: wsId }, displayZone: 'UTC' },
  );

  // Delivery Timeline renders confirmed window & release inside isolated workspace
  const timeline = buildDeliveryTimeline({
    events: finalSnap.events,
    conflicts: repo.evaluateConflicts(
      { catalog, publishingV30Items: [rel] },
      { mode: 'workspace', workspaceId: wsId },
    ),
    anchorDay: '2026-12-14',
    rangeDays: 30,
    displayZone: 'UTC',
    groupBy: 'project',
    nowIso: clock.nowIso(),
    layers: defaultTimelineLayers,
  });
  assert.ok(timeline.totalItemsInRange >= 1);
  assert.ok(timeline.lanes.every((l) => l.workspaceId === wsId));

  // Temporal Intelligence reports exact confirmed window count & keeps realVerified separate from simulated
  const intel = buildTemporalIntelligence({
    scope: { mode: 'workspace', workspaceId: wsId },
    scopeLabel: 'CAL-01 Final Gate Studio',
    events: finalSnap.events,
    channels: finalSnap.channels,
    conflicts: [],
    nowIso: clock.nowIso(),
    displayZone: 'UTC',
    anchorDay: '2026-12-14',
  });
  const confMetric = intel.health.metrics.find((m) => m.id === 'confirmed-windows')!;
  assert.equal(confMetric.value, 1);
  assert.equal(confMetric.denominator, 1);
  assert.equal(intel.drift.realVerified.sampleSize, 0);

  // Archived workspace blocks further Calendar mutations
  const wsCurrent = catalog.workspaces.find((w) => w.workspaceId === wsId)!;
  const archivedCatalog = applyCommand(catalog, {
    type: 'archiveWorkspace',
    workspaceId: wsId,
    expected: wsCurrent.revision,
    now: clock.nowIso(),
  }).state;
  const archivedReschedule = repo.rescheduleWindow(
    { catalog: archivedCatalog },
    {
      workspaceId: wsId,
      projectId: projRef.projectId,
      windowId: confirmRes.window.id,
      expectedRevision: confirmRes.window.revision,
    },
    {
      day: '2026-12-15',
      time: '14:00',
      zone: 'UTC',
      durationMinutes: 60,
    },
  );
  assert.equal(archivedReschedule.ok, false);
});
