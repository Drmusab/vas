// Reproducible CAL-01 Slice 5 Performance Benchmark Suite.
// Measures cold & warm projection, range switch, filtering, conflict evaluation, and Delivery Timeline
// construction across 5 fixed deterministic datasets:
//   1. Typical Calendar usage
//   2. 1,000 events across multiple workspaces
//   3. Dense same-day event overlaps (250 overlapping events on one day)
//   4. 1,000 timeline rows across grouped lanes
//   5. 500 dependency references

import { performance } from 'node:perf_hooks';
import { CalendarRepositoryCore } from '../src/lib/calendar/repository-core.ts';
import { createFixedClock } from '../src/lib/calendar/time.ts';
import { buildDeliveryTimeline, defaultTimelineLayers } from '../src/lib/calendar/timeline.ts';
import { defaultCalendarFilters, filterCalendarEvents } from '../src/lib/calendar/view-model.ts';
import { assessment } from '../src/lib/runway/analysis.ts';
import { fixture as runwayFixture } from '../src/lib/runway/fixtures.ts';
import { seedCatalog } from '../src/lib/workspaces/catalog.ts';

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

function measureRuns(runs, fn) {
  const samples = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn(i);
    samples.push(performance.now() - t0);
  }
  return {
    coldMs: Number(samples[0].toFixed(2)),
    p50Ms: percentile(samples.slice(1).length ? samples.slice(1) : samples, 50),
    p95Ms: percentile(samples.slice(1).length ? samples.slice(1) : samples, 95),
  };
}

function buildSyntheticWindows(count, mode) {
  const workspaces = ['vas-workspace', 'medical-media', 'history-atlas'];
  const channels = ['CH-YT-01', 'CH-YT-02', 'CH-IG-01', 'CH-TT-01', 'CH-LI-01'];
  const resources = ['studio-a', 'studio-b', 'voice-booth', 'color-suite'];
  const baseMs = Date.parse('2027-01-01T08:00:00.000Z');
  const windows = [];
  for (let i = 0; i < count; i++) {
    const ws = workspaces[i % workspaces.length];
    const startMs =
      mode === 'dense-same-day'
        ? Date.parse('2027-01-15T09:00:00.000Z') + (i % 8) * 15 * 60_000
        : baseMs + Math.floor(i / 4) * 6 * 3_600_000 + (i % 4) * 30 * 60_000;
    const endMs = startMs + 60 * 60_000;
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(endMs).toISOString();
    windows.push({
      id: `BENCH-WIN-${i + 1}`,
      revision: 1,
      workspaceId: ws,
      projectId: null,
      channelRef: mode === 'timeline-1000' ? channels[i % channels.length] : null,
      title: `Scheduled Production Slot #${i + 1}`,
      bookingKind: mode === 'timeline-1000' ? undefined : 'Video production',
      schedule: {
        kind: 'fixed-instant',
        utcIso: startIso,
        schedulingZone: 'UTC',
        offsetMinutes: 0,
        offsetLabel: '+00:00',
        localIso: startIso.slice(0, 19),
        disambiguation: 'unique',
        provenance: 'explicit-utc',
      },
      permittedWindow: {
        openUtcIso: startIso,
        endUtcIso: endIso,
        zone: 'UTC',
        inclusivity: 'half-open',
        policy: 'strict',
        graceSeconds: 0,
      },
      status: 'confirmed',
      sourceRequestRef: null,
      resourceRefs: [resources[i % resources.length]],
      ownerModule: 'Calendar',
      provenance: 'calendar-repository',
      readOnly: false,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    });
  }
  return windows;
}

function buildDependencySchedules(count) {
  const seeded = runwayFixture('Documentary');
  const baseEval = assessment(seeded.p, seeded.ctx);
  const templateTask = seeded.p.tasks[0];
  const baseMin = Math.floor(Date.parse('2027-01-02T09:00:00.000Z') / 60_000);
  const tasks = [];
  const edges = [];
  const rows = [];
  for (let i = 0; i < count; i++) {
    const id = `RW-DEP-${i + 1}`;
    const startMin = baseMin + i * 60;
    const finishMin = startMin + 120;
    tasks.push({
      ...templateTask,
      id,
      title: `Runway Node #${i + 1}`,
      lane: `Lane ${(i % 6) + 1}`,
    });
    rows.push({
      id,
      start: startMin,
      finish: finishMin,
      earlyStart: startMin,
      earlyFinish: finishMin,
      lateStart: startMin,
      lateFinish: finishMin,
      float: i % 5 === 0 ? 0 : 120,
      critical: i % 5 === 0,
      overloaded: false,
      late: false,
    });
    if (i > 0) {
      edges.push({
        id: `EDGE-${i}`,
        from: `RW-DEP-${i}`,
        to: id,
        type: 'FS',
        lag: 0,
      });
    }
  }
  return [
    {
      workspaceId: 'vas-workspace',
      projectId: 'vsa-ep1-production',
      revision: 'rw-bench-500-r1',
      plan: {
        ...seeded.p,
        tasks,
        milestones: [],
        edges,
      },
      ctx: {
        ...seeded.ctx,
        zone: 'UTC',
      },
      result: {
        ...baseEval,
        rows,
        gates: [],
      },
      scopedRoute: true,
    },
  ];
}

const catalog = seedCatalog();
const clock = createFixedClock('2027-01-15T12:00:00.000Z');
const memBefore = process.memoryUsage().heapUsed;

// 1. Typical Calendar usage
const typicalRepo = new CalendarRepositoryCore(buildSyntheticWindows(24, 'typical'), clock);
const typicalProject = measureRuns(15, () =>
  typicalRepo.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'global' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-01-31' },
      displayZone: 'Asia/Baghdad',
    },
  ),
);

// 2. 1,000 events across multiple workspaces
const repo1000 = new CalendarRepositoryCore(buildSyntheticWindows(1000, 'spread-1000'), clock);
let snap1000 = null;
const proj1000 = measureRuns(10, () => {
  snap1000 = repo1000.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'global' },
      range: { kind: 'day-span', startDay: '2027-01-01', endDay: '2027-03-31' },
      displayZone: 'America/New_York',
    },
  );
});
const rangeSwitch1000 = measureRuns(10, (i) => {
  const startDay = i % 2 === 0 ? '2027-01-01' : '2027-02-01';
  const endDay = i % 2 === 0 ? '2027-01-31' : '2027-02-28';
  repo1000.project(
    { catalog, runwaySchedules: [] },
    {
      scope: { mode: 'global' },
      range: { kind: 'day-span', startDay, endDay },
      displayZone: 'UTC',
    },
  );
});
const filter1000 = measureRuns(15, () =>
  filterCalendarEvents(snap1000.events, {
    ...defaultCalendarFilters,
    search: 'Slot #42',
    eventType: 'bookings',
  }),
);
const conflicts1000 = measureRuns(5, () =>
  repo1000.evaluateConflicts({ catalog }, { mode: 'global' }),
);

// 3. Dense same-day event overlaps (250 overlapping events)
const denseRepo = new CalendarRepositoryCore(buildSyntheticWindows(250, 'dense-same-day'), clock);
const denseConflicts = measureRuns(5, () =>
  denseRepo.evaluateConflicts({ catalog }, { mode: 'global' }),
);

// 4. 1,000 timeline rows across channels
const tlRepo = new CalendarRepositoryCore(buildSyntheticWindows(1000, 'timeline-1000'), clock);
const tlSnap = tlRepo.project(
  { catalog, runwaySchedules: [] },
  { scope: { mode: 'global' }, displayZone: 'UTC' },
);
const timeline1000 = measureRuns(10, () =>
  buildDeliveryTimeline({
    events: tlSnap.events,
    conflicts: [],
    anchorDay: '2027-01-15',
    rangeDays: 60,
    displayZone: 'UTC',
    groupBy: 'channel',
    nowIso: clock.nowIso(),
    layers: defaultTimelineLayers,
  }),
);

// 5. 500 dependency references
const depSchedules = buildDependencySchedules(500);
const depRepo = new CalendarRepositoryCore([], clock);
const depSnap = depRepo.project(
  { catalog, runwaySchedules: depSchedules },
  { scope: { mode: 'workspace', workspaceId: 'vas-workspace' }, displayZone: 'UTC' },
);
let depEdgeCount = 0;
const timelineDeps500 = measureRuns(10, () => {
  const tl = buildDeliveryTimeline({
    events: depSnap.events,
    conflicts: [],
    anchorDay: '2027-01-15',
    rangeDays: 60,
    displayZone: 'UTC',
    groupBy: 'project',
    nowIso: clock.nowIso(),
    layers: defaultTimelineLayers,
  });
  depEdgeCount = tl.edges.length;
});

const memAfter = process.memoryUsage().heapUsed;
const report = {
  runtime: { node: process.version, platform: process.platform, arch: process.arch },
  datasets: {
    typical_24: { project: typicalProject },
    events_1000: {
      eventCount: snap1000.events.length,
      project: proj1000,
      rangeSwitch: rangeSwitch1000,
      filter: filter1000,
      conflicts: conflicts1000,
    },
    dense_same_day_250: {
      conflicts: denseConflicts,
    },
    timeline_1000: {
      eventCount: tlSnap.events.length,
      build: timeline1000,
    },
    dependencies_500: {
      eventCount: depSnap.events.length,
      edgeCount: depEdgeCount,
      build: timelineDeps500,
    },
  },
  heapDeltaMb: Number(((memAfter - memBefore) / (1024 * 1024)).toFixed(2)),
};

console.log(JSON.stringify(report, null, 2));
