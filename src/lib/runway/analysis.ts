import { calendar } from './calendar.ts';
import { schedule, relatives } from './engine.ts';
import { sourceFindings } from './contracts.ts';
import {
  clone,
  instant,
  type Context,
  type Plan,
  type Result,
  type Conflict,
  type Preset,
  type Task,
} from './models.ts';
export function capacity(p: Plan, ctx: Context, result: Result): Conflict[] {
  if (!result.rows.length) return [];
  const conflicts: Conflict[] = [],
    anchor = instant(p.start),
    clock = (id: string) => calendar(ctx.calendars, id, anchor);
  const used = new Set(p.tasks.flatMap((t) => t.demand.map((d) => d.resource)));
  for (const id of used) {
    const resource = ctx.resources.rows.find((r) => r.id === id);
    const events = new Map<number, { key: string; units: number; task: boolean }[]>();
    const event = (time: number, key: string, units: number, task: boolean) => {
      const list = events.get(time) ?? [];
      list.push({ key, units, task });
      events.set(time, list);
    };
    for (const t of p.tasks) {
      const ds = t.demand.filter((d) => d.resource === id);
      if (!ds.length) continue;
      const row = result.rows.find((r) => r.id === t.id);
      if (!row) continue;
      const load = ds.reduce((s, d) => s + d.units, 0);
      const state = !resource
        ? 'Missing capacity data'
        : ctx.resources.stale
          ? 'Stale snapshot'
          : ds.some((d) => !resource.capabilities.includes(d.capability))
            ? 'Missing capability'
            : null;
      if (state) {
        conflicts.push({
          resource: id,
          state,
          from: row.start,
          to: row.finish,
          ids: [t.id],
          load,
          available: 0,
        });
        continue;
      }
      for (const s of clock(t.calendar).slices(row.start, row.finish)) {
        event(s.a, t.id, load, true);
        event(s.b, t.id, -load, true);
      }
    }
    if (!resource || !events.size) continue;
    const lo = Math.min(...events.keys()),
      hi = Math.max(...events.keys());
    const units = p.capacityOverrides[id] ?? resource.capacity;
    for (const s of clock(resource.calendar).slices(lo, hi)) {
      event(s.a, 'capacity', units, false);
      event(s.b, 'capacity', -units, false);
    }
    for (const b of resource.bookings) {
      const a = Math.max(lo, instant(b.start)),
        z = Math.min(hi, instant(b.finish));
      if (a < z) {
        event(a, 'booking/' + b.id, b.units, false);
        event(z, 'booking/' + b.id, -b.units, false);
      }
    }
    const times = [...events.keys()].sort((a, b) => a - b),
      active = new Map<string, number>();
    let available = 0,
      booked = 0;
    for (let i = 0; i < times.length - 1; i++) {
      const time = times[i];
      for (const e of events.get(time)!) {
        if (e.task) {
          const amount = (active.get(e.key) ?? 0) + e.units;
          if (amount > 0) active.set(e.key, amount);
          else active.delete(e.key);
        } else if (e.key === 'capacity') available += e.units;
        else booked += e.units;
      }
      if (!active.size) continue;
      const load = [...active.values()].reduce((a, b) => a + b, 0) + booked,
        state =
          load > available
            ? 'Over capacity'
            : load >= available * 0.9 && load < available
              ? 'At risk'
              : null;
      if (state) {
        const ids = [...active.keys()].sort(),
          prev = conflicts.at(-1);
        if (
          prev &&
          prev.resource === id &&
          prev.to === time &&
          prev.state === state &&
          prev.load === load &&
          prev.available === available &&
          prev.ids.join() === ids.join()
        )
          prev.to = times[i + 1];
        else
          conflicts.push({
            resource: id,
            state,
            from: time,
            to: times[i + 1],
            ids,
            load,
            available,
          });
      }
    }
  }
  return conflicts;
}
export function forecastPlan(base: Plan, ctx: Context) {
  const p = clone(base);
  for (const a of ctx.actuals) {
    const t = p.tasks.find((t) => t.id === a.id);
    if (!t) continue;
    const c = calendar(ctx.calendars, t.calendar, instant(p.start)),
      start = instant(a.started),
      end = instant(a.finished ?? a.asOf);
    if (end < start || a.remaining < 0) throw Error('Invalid progress snapshot for ' + a.id);
    t.fixedStart = a.started;
    t.minutes = c.index(end) - c.index(start) + (a.finished ? 0 : a.remaining);
  }
  return p;
}
export function scenario(base: Plan, preset: Preset) {
  const p = clone(base);
  if (preset === 'Fast Delivery') {
    const e = p.edges.find((e) => e.id === 'DEP-02-03');
    if (e) {
      e.type = 'SS';
      e.lag = 480;
      p.assumptions.push(
        'Graphics can start after one working day of design. Overlap requires a capacity review.',
      );
    } else {
      const t = p.tasks[0];
      if (t) {
        t.minutes = Math.max(1, Math.ceil(t.minutes * 0.8));
        p.assumptions.push(
          'Explore a 20% shorter first task with its original effort. Producer confirmation required.',
        );
      }
    }
  }
  if (preset === 'Quality First') {
    const t = p.tasks.find((t) => t.id === 'WI-07') ?? p.tasks.at(-1);
    if (t) {
      t.minutes += 480;
      t.effort += 480;
      p.assumptions.push(
        'Add eight working hours for a second review and correction pass on ' + t.id + '.',
      );
    }
  }
  return p;
}
export function assessment(p: Plan, ctx: Context) {
  const result = schedule(p, ctx),
    conflicts = capacity(p, ctx, result);
  const problems = [
    ...result.findings.filter((f) => f.blocking).map((f) => f.message),
    ...sourceFindings(p, ctx),
    ...p.conditions,
  ];
  if (p.capacityPin !== ctx.resources.revision)
    problems.push('Review the updated Resources capacity snapshot.');
  if (!p.tasks.length) problems.push('Schedule at least one work item.');
  if (p.tasks.some((t) => !t.demand.length))
    problems.push('Supply resource demand for every assignment.');
  if (conflicts.some((c) => c.state !== 'At risk'))
    problems.push('Resolve capacity or capability findings.');
  if (Object.keys(p.capacityOverrides).length)
    problems.push('Hypothetical capacity needs a confirmed Resources snapshot before approval.');
  return { result, conflicts, problems: [...new Set(problems)] };
}
export function differences(a: Result, b: Result) {
  const rows = b.rows.flatMap((n) => {
    const old = a.rows.find((x) => x.id === n.id);
    return !old || n.start !== old.start || n.finish !== old.finish
      ? [
          {
            id: n.id,
            from: old?.start ?? null,
            to: n.start,
            oldFinish: old?.finish ?? null,
            finish: n.finish,
          },
        ]
      : [];
  });
  const gates = b.gates.flatMap((g) => {
    const old = a.gates.find((v) => v.id === g.id);
    return !old || old.at !== g.at || old.target !== g.target
      ? [
          {
            id: g.id,
            old: old?.at ?? null,
            at: g.at,
            oldTarget: old?.target ?? null,
            target: g.target,
            late: g.late,
            drivers: g.drivers,
          },
        ]
      : [];
  });
  return {
    rows,
    gates,
    delta: b.minutes - a.minutes,
    newCritical: b.rows
      .filter((r) => r.critical && !a.rows.some((v) => v.id === r.id && v.critical))
      .map((r) => r.id),
  };
}
export function options(p: Plan, ctx: Context, id: string) {
  const task = p.tasks.find((t) => t.id === id);
  if (!task) return [];
  const approach = (
    key: string,
    title: string,
    trigger: string,
    reason: string,
    tradeoff: string,
    change: (draft: Plan, t: Task) => void,
  ) => {
    const draft = clone(p),
      t = draft.tasks.find((t) => t.id === id)!;
    change(draft, t);
    draft.assumptions.push(reason);
    return {
      key,
      title,
      trigger,
      reason,
      tradeoff,
      id,
      affected: [id, ...relatives(p.edges, id)],
      draft,
    };
  };
  return [
    approach(
      'buffer',
      'Allow a review buffer',
      'Estimate uncertainty',
      'Reserve four additional working hours for this work item.',
      'Later finish if available float is insufficient.',
      (_d, t) => {
        t.minutes += 240;
        t.effort += 240;
      },
    ),
    approach(
      'parallel',
      'Test a second specialist',
      'Duration pressure',
      'Assume the work is divisible and a second qualified specialist can contribute.',
      'Hypothetical capacity and increased coordination effort require Resources confirmation.',
      (d, t) => {
        t.minutes = Math.max(1, Math.ceil(t.minutes * 0.75));
        t.effort += 120;
        for (const demand of t.demand) {
          demand.units += 1;
          d.capacityOverrides[demand.resource] =
            (ctx.resources.rows.find((r) => r.id === demand.resource)?.capacity ?? 0) + 1;
        }
      },
    ),
    approach(
      'alternative',
      'Preview an alternate production route',
      'Input or clearance delay',
      'Prepare a graphic substitute pending an upstream editorial decision.',
      'Scope and rights require revised Blueprint and Storyboard approval.',
      (d, t) => {
        t.lane = 'Motion graphics';
        t.demand = [{ resource: 'Design', units: 1, capability: 'Design' }];
        t.minutes = 960;
        t.effort = 960;
        d.conditions.push('Await revised upstream approval for alternate representation on ' + id);
      },
    ),
  ];
}
