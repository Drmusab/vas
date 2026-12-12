import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, workday } from '../src/lib/runway/fixtures.ts';
import { calendar, wallInstant } from '../src/lib/runway/calendar.ts';
import { instant, clone } from '../src/lib/runway/models.ts';
import { schedule, network, relatives } from '../src/lib/runway/engine.ts';
import {
  assessment,
  capacity,
  differences,
  forecastPlan,
  scenario,
} from '../src/lib/runway/analysis.ts';
import { Repository, manifest, imported, readCapacity } from '../src/lib/runway/repository.ts';
import { intake, ripple } from '../src/lib/runway/contracts.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
import { fixture as blueprint } from '../src/lib/blueprint/fixtures.ts';
const time = instant('2026-11-09T09:00Z'),
  d = 480;
function small() {
  const { p, ctx } = fixture();
  p.tasks = p.tasks.slice(0, 4);
  p.tasks.forEach((t, i) => {
    t.minutes = [d, 2 * d, 2 * d, d][i];
    t.calendar = 'Office';
  });
  p.edges = [];
  p.milestones = [];
  const edge = (a: number, b: number) =>
    p.edges.push({
      id: a + '-' + b,
      from: p.tasks[a].id,
      to: p.tasks[b].id,
      type: 'FS',
      calendar: 'Office',
      lag: 0,
      allowLead: false,
    });
  edge(0, 1);
  edge(0, 2);
  edge(1, 3);
  edge(2, 3);
  return { p, ctx };
}
test('Working arithmetic honors weekends, individual shifts, holidays and whole-minute boundaries', () => {
  const c = calendar([{ ...workday, exceptions: { '2026-11-16': [] } }], 'Office', time);
  assert.equal(c.shift(instant('2026-11-13T16:00Z'), 120), instant('2026-11-17T10:00Z'));
  assert.equal(c.shift(instant('2026-11-17T10:00Z'), -120), instant('2026-11-13T16:00Z'));
  const night = calendar([{ ...workday, windows: [[1320, 1560]] }], 'Office', time);
  assert.equal(night.shift(instant('2026-11-09T22:00Z'), 210), instant('2026-11-10T01:30Z'));
  assert.throws(() => instant('2026-11-11T09:00'));
  assert.throws(() => instant('2026-02-30T10:00Z'));
  assert.throws(() => calendar([{ ...workday, windows: [[600, 500]] }], 'Office', time));
});
test('IANA conversion handles spring gaps, ambiguous fall times and DST-crossing shifts', () => {
  const z = 'America/New_York';
  assert.equal(wallInstant(instant('2026-11-09T09:00Z'), z), instant('2026-11-09T14:00Z'));
  assert.throws(() => wallInstant(instant('2026-03-08T02:30Z'), z));
  assert.throws(() => wallInstant(instant('2026-11-01T01:30Z'), z));
  const c = calendar(
    [{ ...workday, zone: z, exceptions: { '2026-03-08': [[60, 240]] } }],
    'Office',
    time,
  );
  assert.equal(c.index(instant('2026-03-08T08:00Z')) - c.index(instant('2026-03-08T06:00Z')), 120);
});
test('Diamond CPM computes exact ES, EF, LS, LF, both critical chains and completion', () => {
  const { p, ctx } = small(),
    r = schedule(p, ctx);
  assert.equal(r.findings.length, 0);
  assert.equal(r.minutes, 4 * d);
  assert.equal(r.finish, instant('2026-11-12T17:00Z'));
  assert.equal(r.paths.length, 2);
  for (const row of r.rows) {
    assert.equal(row.float, 0);
    assert.equal(row.latestStart, row.start);
    assert.equal(row.latestFinish, row.finish);
  }
  assert.equal(r.rows.at(-1)!.blockers.length, 2);
  assert.equal(network(p).order[3], 'WI-04');
  p.tasks[2].minutes = d;
  const alt = schedule(p, ctx),
    c = alt.rows.find((x) => x.id === 'WI-03')!;
  assert.equal(c.float, d);
  assert.equal(c.free, d);
  assert.equal(alt.paths.length, 1);
  assert.equal(c.latestStart, instant('2026-11-11T09:00Z'));
  p.tasks[2].minutes += 240;
  assert.equal(schedule(p, ctx).finish, alt.finish);
  p.tasks[2].minutes += d;
  assert.ok(schedule(p, ctx).finish! > alt.finish!);
});
test('Dependency validator rejects missing endpoints, duplicate relations, cycles and self-links', () => {
  for (const change of ['missing predecessor', 'missing successor', 'self', 'cycle', 'duplicate']) {
    const { p, ctx } = small(),
      e = { ...p.edges[0], id: 'invalid' };
    if (change === 'missing predecessor') e.from = '?';
    if (change === 'missing successor') e.to = '?';
    if (change === 'self') e.from = e.to;
    if (change === 'cycle') [e.to, e.from] = [e.from, e.to];
    p.edges.push(e);
    assert.equal(schedule(p, ctx).rows.length, 0);
    assert.ok(assessment(p, ctx).problems.length);
  }
});
test('Advanced edge types use the appropriate endpoint for positive lag and authorized lead', () => {
  const { p, ctx } = small();
  p.tasks = p.tasks.slice(0, 2);
  p.tasks[0].minutes = 480;
  p.tasks[1].minutes = 120;
  p.edges = p.edges.slice(0, 1);
  const e = p.edges[0];
  for (const [type, lag, expected] of [
    ['FS', 60, '2026-11-10T10:00Z'],
    ['SS', 120, '2026-11-09T11:00Z'],
    ['FF', 60, '2026-11-09T16:00Z'],
    ['SF', 240, '2026-11-09T11:00Z'],
    ['FS', -120, '2026-11-09T15:00Z'],
  ] as const) {
    e.type = type;
    e.lag = lag;
    e.allowLead = lag < 0;
    const r = schedule(p, ctx);
    assert.deepEqual(r.findings, []);
    assert.equal(r.rows[1].start, instant(expected));
  }
  e.allowLead = false;
  assert.equal(schedule(p, ctx).rows.length, 0);
});
test('Deadline constraints produce negative float without silently shifting protected targets', () => {
  const { p, ctx } = small();
  p.milestones = [
    { id: 'gate', protected: true, title: 'Lock', target: '2026-11-11T17:00Z', items: ['WI-04'] },
  ];
  const r = schedule(p, ctx);
  assert.ok(r.gates[0].late);
  assert.equal(r.rows.at(-1)!.float, -480);
  assert.ok(r.findings[0].blocking);
  p.milestones = [];
  p.edges = [];
  p.tasks[0].fixedStart = '2026-11-14T09:00Z';
  assert.ok(schedule(p, ctx).findings.some((f) => f.code === 'fixed'));
});
test('Baseline, actual projection and presets compute distinct schedules and feasibility', () => {
  const r = new Repository(),
    b = r.base!,
    f = assessment(forecastPlan(b.plan, r.ctx), r.ctx),
    fast = assessment(scenario(b.plan, 'Fast Delivery'), r.ctx),
    quality = assessment(scenario(b.plan, 'Quality First'), r.ctx);
  assert.equal(b.result.minutes, 14 * d);
  assert.equal(f.result.minutes, 16 * d);
  assert.equal(f.result.gates.filter((g) => g.late).length, 2);
  assert.equal(fast.result.minutes, 13 * d);
  assert.equal(fast.conflicts[0].state, 'Over capacity');
  assert.ok(fast.problems.length);
  assert.equal(quality.result.minutes, 15 * d);
  assert.throws(() => {
    b.plan.tasks[0].minutes = 1;
  });
  assert.equal(b.plan.tasks[0].minutes, 2 * d);
  assert.ok(differences(b.result, f.result).rows.length);
  assert.ok(relatives(b.plan.edges, 'WI-01').includes('WI-08'));
});
test('Resource sweep uses real overlap intervals, capacity calendars, capabilities, demand and bookings', () => {
  const { p, ctx } = small();
  p.tasks = p.tasks.slice(0, 2);
  p.edges = [];
  p.tasks.forEach((t) => {
    t.demand = [{ resource: 'Design', units: 1, capability: 'Design' }];
    t.minutes = d;
  });
  const r = schedule(p, ctx);
  let c = capacity(p, ctx, r);
  assert.equal(c[0].from, time);
  assert.equal(c[0].to, time + d);
  assert.equal(c[0].load, 2);
  const design = ctx.resources.rows.find((v) => v.id === 'Design')!;
  design.capacity = 2;
  assert.equal(capacity(p, ctx, r).length, 0);
  design.bookings = [
    { id: 'prior', start: '2026-11-09T12:00Z', finish: '2026-11-09T13:00Z', units: 1 },
  ];
  assert.equal(capacity(p, ctx, r)[0].from, time + 180);
  design.bookings = [];
  design.calendar = 'Early shift';
  assert.equal(capacity(p, ctx, r)[0].available, 0);
  design.capabilities = [];
  assert.equal(capacity(p, ctx, r)[0].state, 'Missing capability');
  ctx.resources.stale = true;
  assert.equal(capacity(p, ctx, r)[0].state, 'Stale snapshot');
  ctx.resources.rows = [];
  c = capacity(p, ctx, r);
  assert.equal(c[0].state, 'Missing capacity data');
});
test('Scenario history, restore, approval and recovery preserve earlier baselines and receipts', () => {
  const r = new Repository(),
    b = r.base!;
  r.switch('Custom');
  r.commit('Extend narration by one hour', (p) => (p.tasks[4].minutes += 60));
  const rev = r.p.revision;
  assert.notEqual(rev, b.plan.revision);
  r.undo();
  assert.equal(r.p.tasks[4].minutes, b.plan.tasks[4].minutes);
  r.undo(true);
  assert.equal(r.p.revision, rev);
  r.switch('Balanced');
  assert.equal(r.p.tasks[4].minutes, b.plan.tasks[4].minutes);
  r.switch('Custom');
  assert.throws(() => r.approve('Editor', false));
  r.approve('Editor', true);
  assert.equal(r.baselines.length, 2);
  assert.equal(r.baselines[0].id, b.id);
  r.restore(b.id);
  assert.notEqual(r.p.revision, b.plan.revision);
  r.recover('buffer', 'WI-05', 'Apply to scenario', 'Reserve review time');
  const receipt = r.receipts[0];
  r.undo();
  assert.equal(r.receipts[0], receipt);
  assert.throws(() => receipt.assumptions.push('edit'));
  r.switch('Fast Delivery');
  assert.throws(() => r.approve('Editor', true));
});
test('Blueprint compiler export intake, scoped references and destination handoffs', () => {
  const p = blueprint(),
    m = compile(p, 'WP-007', true),
    raw = JSON.parse(serialize(m, 'Runway', 'JSON'));
  const c = intake(raw),
    r = imported([c]);
  assert.equal(r.ctx.items[0].refs[0], 'REQ-009');
  assert.equal(r.base, undefined);
  assert.ok(assessment(r.p, r.ctx).problems.length);
  r.ctx.resources = readCapacity(
    {
      project: r.ctx.project,
      revision: 'R1',
      schemaVersion: 1,
      workspace: r.ctx.contracts[0].workspace,
      stale: false,
      rows: [
        {
          id: 'Editorial',
          title: 'Edit',
          capacity: 1,
          calendar: 'Office',
          capabilities: ['Editorial'],
          bookings: [],
        },
      ],
    },
    r.ctx,
  );
  assert.ok(assessment(r.p, r.ctx).problems.some((m) => m.includes('capacity snapshot')));
  r.commit('Review capacity revision', (p) => (p.capacityPin = 'R1'));
  const b = r.approve('Producer', true);
  for (const dest of ['Calendar', 'Readiness', 'Studio', 'Schedule']) {
    const x = manifest(b, dest);
    assert.equal(x.baseline, b.id);
    assert.equal(x.contractIds['WP-007'], m.id);
  }
  assert.throws(() => intake({ ...raw, state: 'Eligible' }));
  assert.throws(() =>
    intake({ ...raw, requirements: [{ ...raw.requirements[0], project: 'other' }] }),
  );
  assert.throws(() => imported([c, { ...c, series: 'foreign' }]));
});
test('Each imported requirement retains only its own deliverables and source references', () => {
  const raw = JSON.parse(serialize(compile(blueprint(), 'WP-007', true), 'Runway', 'JSON'));
  const requirement = {
    ...raw.requirements[0],
    id: 'REQ-EXTRA',
    origins: [{ kind: 'manual', author: 'Producer', rationale: 'Second delivery requirement' }],
  };
  raw.requirements.push(requirement);
  raw.deliverables.push({ ...raw.deliverables[0], id: 'DEL-EXTRA' });
  raw.criteria.push({ ...raw.criteria[0], id: 'AC-EXTRA', deliverable: 'DEL-EXTRA' });
  raw.links.push(
    { kind: 'Assignment', from: 'REQ-EXTRA', to: 'WP-007' },
    { kind: 'Ownership', from: 'WP-007', to: 'DEL-EXTRA' },
    { kind: 'Satisfaction', from: 'REQ-EXTRA', to: 'DEL-EXTRA' },
  );
  const r = imported([intake(raw)]);
  assert.deepEqual(r.ctx.items.find((i) => i.id.endsWith('/REQ-EXTRA'))?.refs, [
    'REQ-EXTRA',
    'DEL-EXTRA',
  ]);
  assert.ok(!r.ctx.items[0].refs.includes('DEL-EXTRA'));
  raw.requirements.at(-1).origins = [{ kind: 'external', source: 'missing', revision: 'none' }];
  assert.throws(() => intake(raw), /trace/);
});
test('Observing a new source reports only linked assignments and never reschedules baseline', () => {
  const r = new Repository(),
    b = r.base!,
    c = r.ctx.contracts[0];
  const n = clone(c);
  n.id += '-next';
  n.revision += '-next';
  n.package.label += ' revised';
  const report = ripple(c, n, r.ctx);
  assert.equal(report.classification, 'Description only');
  const dates = clone(b.result.rows);
  r.reviewSource(n);
  assert.deepEqual(b.result.rows, dates);
  assert.ok(!report.direct.includes('WI-05'));
  assert.ok(assessment(r.p, r.ctx).problems.some((p) => p.includes('source revision')));
  assert.throws(() => r.approve('Reviewer', true));
});
test('Separate task calendars preserve finish constraints across a weekend and overnight blackout', () => {
  const { ctx, p } = small();
  p.tasks = p.tasks.slice(0, 2);
  p.edges = p.edges.slice(0, 1);
  p.start = '2026-11-13T15:00Z';
  p.tasks[0].minutes = 120;
  p.tasks[1].calendar = 'Early shift';
  p.tasks[1].minutes = 180;
  let r = schedule(p, ctx);
  assert.equal(r.rows[0].finish, instant('2026-11-13T17:00Z'));
  assert.equal(r.rows[1].start, instant('2026-11-16T07:00Z'));
  assert.equal(r.rows[1].finish, instant('2026-11-16T10:00Z'));
  p.edges[0].type = 'FF';
  r = schedule(p, ctx);
  assert.ok(r.rows[1].finish >= r.rows[0].finish);
  assert.ok(r.rows.every((row) => row.latestFinish >= row.finish));
});
test('Disconnected tasks retain their own float and invalid temporal edits leave history intact', () => {
  const { ctx, p } = small();
  p.edges = [];
  const result = schedule(p, ctx);
  assert.equal(result.paths.length, 2);
  assert.equal(result.rows[0].float, 480);
  assert.equal(result.minutes, 960);
  const r = new Repository(),
    before = clone(r.p);
  assert.throws(() => r.commit('Invalid duration', (p) => (p.tasks[0].minutes = 0)));
  assert.deepEqual(r.p, before);
  assert.equal(r.history.length, 0);
});
test('Protected targets, calendars and dependencies can be edited and undone as one revision', () => {
  const r = new Repository(),
    before = clone(r.p);
  r.commit('Review revised gate and timing', (p) => {
    p.milestones[0].target = '2026-11-25T17:00Z';
    p.tasks[4].calendar = 'Early shift';
    p.edges[0].lag = 60;
  });
  assert.equal(r.history.length, 1);
  assert.ok(r.history[0].edges.length);
  r.undo();
  assert.deepEqual(r.p, before);
  r.undo(true);
  assert.equal(r.p.edges[0].lag, 60);
});
test('A proposed contingency remains conditional and decision history records a deferral without editing scope', () => {
  const r = new Repository(),
    base = r.base!,
    before = clone(r.p);
  r.recover('alternative', 'WI-04', 'Defer', 'Await archive rights meeting');
  assert.deepEqual(r.p, before);
  assert.equal(r.receipts[0].baseline, base.id);
  r.recover('alternative', 'WI-04', 'Apply to scenario', 'Request reviewed graphics');
  assert.ok(assessment(r.p, r.ctx).problems.some((m) => m.includes('upstream approval')));
  assert.throws(() => r.approve('Producer', true));
  assert.equal(base.plan.tasks.find((t) => t.id === 'WI-04')!.lane, 'Archive acquisition');
});
