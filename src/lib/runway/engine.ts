import { calendar, lower, type WorkingTime } from './calendar.ts';
import {
  DAY,
  instant,
  dependencyTypes,
  type Context,
  type Plan,
  type Task,
  type Edge,
  type Result,
  type Finding,
  type Position,
} from './models.ts';
export function network(p: Plan) {
  const incoming = new Map(p.tasks.map((t) => [t.id, [] as Edge[]])),
    outgoing = new Map(p.tasks.map((t) => [t.id, [] as Edge[]]));
  const findings: Finding[] = [];
  const fail = (message: string, ids: string[]) =>
    findings.push({ code: 'dependency', message, ids, blocking: true });
  if (incoming.size !== p.tasks.length) fail('Duplicate work-item assignment.', []);
  const ids = new Set<string>(),
    pairs = new Set<string>();
  for (const e of p.edges) {
    const pair = e.from + '|' + e.to + '|' + e.type;
    if (
      !incoming.has(e.from) ||
      !incoming.has(e.to) ||
      e.from === e.to ||
      ids.has(e.id) ||
      pairs.has(pair) ||
      !dependencyTypes.includes(e.type) ||
      !Number.isInteger(e.lag) ||
      Math.abs(e.lag) > 44640 ||
      (e.lag < 0 && !e.allowLead)
    ) {
      fail('Invalid or duplicated dependency ' + e.id, [e.from, e.to]);
      continue;
    }
    ids.add(e.id);
    pairs.add(pair);
    incoming.get(e.to)!.push(e);
    outgoing.get(e.from)!.push(e);
  }
  const degrees = new Map([...incoming].map(([k, v]) => [k, v.length])),
    order = p.tasks.filter((t) => degrees.get(t.id) === 0).map((t) => t.id);
  for (let i = 0; i < order.length; i++)
    for (const e of outgoing.get(order[i])!) {
      const left = degrees.get(e.to)! - 1;
      degrees.set(e.to, left);
      if (!left) order.push(e.to);
    }
  if (order.length !== p.tasks.length)
    fail(
      'A dependency cycle prevents scheduling these work items.',
      p.tasks.filter((t) => !order.includes(t.id)).map((t) => t.id),
    );
  return { incoming, outgoing, order, findings };
}
export function relatives(edges: Edge[], id: string, up = false) {
  const found = new Set<string>(),
    queue = [id];
  for (let i = 0; i < queue.length; i++)
    for (const e of edges) {
      if ((up ? e.to : e.from) !== queue[i]) continue;
      const n = up ? e.from : e.to;
      if (n !== id && !found.has(n)) {
        found.add(n);
        queue.push(n);
      }
    }
  return [...found];
}
export function schedule(p: Plan, ctx: Context): Result {
  const graph = network(p),
    findings = [...graph.findings];
  const empty: Result = {
    rows: [],
    gates: [],
    findings,
    finish: null,
    minutes: 0,
    paths: [],
    truncated: false,
  };
  const fail = (code: string, message: string, ids: string[]) =>
    findings.push({ code, message, ids, blocking: true });
  try {
    if (p.project !== ctx.project) fail('scope', 'Schedule and source workspace differ.', []);
    const origin = instant(p.start),
      clock = (id: string) => calendar(ctx.calendars, id, origin),
      projectClock = clock(p.calendar);
    const tasks = new Map(p.tasks.map((t) => [t.id, t])),
      rows = new Map<string, Position>();
    for (const t of p.tasks) {
      if (!ctx.items.some((i) => i.id === t.id))
        fail('item', 'Unknown shared work item ' + t.id, [t.id]);
      if (
        !Number.isInteger(t.minutes) ||
        t.minutes < 1 ||
        !Number.isFinite(t.effort) ||
        t.effort < 0
      )
        fail(
          'estimate',
          'Duration must be positive whole working minutes and effort nonnegative.',
          [t.id],
        );
      if (t.demand.some((d) => !Number.isFinite(d.units) || d.units <= 0))
        fail('demand', 'Resource demand must be positive.', [t.id]);
      clock(t.calendar);
      for (const date of [t.startAfter, t.fixedStart, t.finishBy]) if (date) instant(date);
    }
    for (const e of p.edges) clock(e.calendar);
    if (new Set(p.milestones.map((m) => m.id)).size !== p.milestones.length)
      fail('milestone', 'Duplicate milestone identity.', []);
    for (const m of p.milestones) {
      instant(m.target);
      if (!m.items.length || m.items.some((i) => !tasks.has(i)))
        fail('milestone', 'Milestone needs valid work-item links.', [m.id]);
    }
    if (findings.length || !tasks.size) return empty;
    const required = (e: Edge, start: number, finish: number) =>
      clock(e.calendar).shift(e.type[0] === 'F' ? finish : start, e.lag);
    const startFor = (edge: Edge, at: number, c: WorkingTime, t: Task) => {
      if (edge.type[1] === 'S') return c.index(at);
      let k = Math.max(0, c.index(at) - t.minutes);
      if (c.at(k + t.minutes, true) < at) k++;
      return k;
    };
    for (const id of graph.order) {
      const t = tasks.get(id)!,
        c = clock(t.calendar);
      let k = c.index(
        Math.max(
          origin,
          ...[t.startAfter, t.fixedStart].filter((x): x is string => !!x).map(instant),
        ),
      );
      let blockers: string[] = [];
      for (const e of graph.incoming.get(id)!) {
        const prev = rows.get(e.from)!,
          need = startFor(e, required(e, prev.start, prev.finish), c, t);
        if (need > k) {
          k = need;
          blockers = [];
        }
        if (need === k) blockers.push(e.from);
      }
      const start = c.at(k),
        finish = c.at(k + t.minutes, true);
      rows.set(id, {
        id,
        start,
        finish,
        latestStart: start,
        latestFinish: finish,
        float: 0,
        free: 0,
        critical: false,
        blockers,
      });
      if (t.fixedStart && start !== instant(t.fixedStart))
        fail('fixed', 'Fixed start conflicts with dependencies or the calendar.', [id]);
      if (t.finishBy && finish > instant(t.finishBy))
        fail('deadline', 'Finish exceeds the task deadline.', [id]);
    }
    const finish = Math.max(...[...rows.values()].map((r) => r.finish));
    const gates = p.milestones.map((m) => {
      const at = Math.max(...m.items.map((id) => rows.get(id)!.finish)),
        target = instant(m.target);
      if (at > target)
        findings.push({
          code: 'milestone',
          message: m.title + ' exceeds its target.',
          ids: [m.id, ...m.items],
          blocking: m.protected,
        });
      return {
        id: m.id,
        at,
        target,
        late: at > target,
        drivers: m.items.filter((id) => rows.get(id)!.finish === at),
      };
    });
    // Find the latest legal predecessor start that meets each successor's start/finish bound.
    // Searching working-minute indices preserves exact boundaries across differing shifts and leads.
    function back(id: string, deadline: boolean, early: boolean, latest: Map<string, number>) {
      const t = tasks.get(id)!,
        c = clock(t.calendar);
      let end = finish;
      if (deadline) {
        if (t.finishBy) end = Math.min(end, instant(t.finishBy));
        for (const m of p.milestones)
          if (m.protected && m.items.includes(id)) end = Math.min(end, instant(m.target));
      }
      let hi = c.index(end) - t.minutes;
      if (deadline && t.fixedStart) {
        const bound = instant(t.fixedStart),
          k = c.index(bound);
        hi = Math.min(hi, c.at(k) > bound ? k - 1 : k);
      }
      for (const e of graph.outgoing.get(id)!) {
        const s = tasks.get(e.to)!,
          other = rows.get(s.id)!,
          sc = clock(s.calendar);
        const sk = early ? sc.index(other.start) : latest.get(s.id)!;
        const limit = e.type[1] === 'S' ? sc.at(sk) : sc.at(sk + s.minutes, true);
        const tooLate = (k: number) => required(e, c.at(k), c.at(k + t.minutes, true)) > limit;
        if (tooLate(hi)) {
          const lo = c.index(origin - 180 * DAY);
          if (hi < lo || tooLate(lo))
            throw Error('Dependency bounds exceed the supported backward horizon.');
          hi = lower(lo, hi, tooLate) - 1;
        }
      }
      return hi;
    }
    const logical = new Map<string, number>(),
      allowed = new Map<string, number>();
    for (const id of [...graph.order].reverse()) {
      const t = tasks.get(id)!,
        r = rows.get(id)!,
        c = clock(t.calendar),
        k = c.index(r.start);
      const l = back(id, false, false, logical),
        a = back(id, true, false, allowed);
      logical.set(id, l);
      allowed.set(id, a);
      r.critical = l === k;
      r.latestStart = c.at(a);
      r.latestFinish = c.at(a + t.minutes, true);
      r.float = a - k;
      r.free = back(id, false, true, logical) - k;
    }
    const tight = new Map<string, string[]>(),
      hasParent = new Set<string>();
    for (const r of rows.values())
      if (r.critical) {
        const t = tasks.get(r.id)!,
          c = clock(t.calendar),
          k = c.index(r.start) + 1;
        for (const e of graph.outgoing.get(r.id)!) {
          const s = rows.get(e.to)!;
          if (
            s.critical &&
            required(e, c.at(k), c.at(k + t.minutes, true)) >
              (e.type[1] === 'S' ? s.start : s.finish)
          ) {
            const list = tight.get(r.id) ?? [];
            list.push(s.id);
            tight.set(r.id, list);
            hasParent.add(s.id);
          }
        }
      }
    const paths: string[][] = [];
    let truncated = false;
    function chain(id: string, prior: string[]) {
      if (paths.length >= 64) {
        truncated = true;
        return;
      }
      const path = [...prior, id],
        next = tight.get(id);
      if (!next?.length) paths.push(path);
      else for (const n of new Set(next)) chain(n, path);
    }
    for (const r of rows.values()) if (r.critical && !hasParent.has(r.id)) chain(r.id, []);
    return {
      rows: [...rows.values()],
      finish,
      minutes: projectClock.index(finish) - projectClock.index(origin),
      gates,
      findings,
      paths,
      truncated,
    };
  } catch (e) {
    fail('calendar', (e as Error).message, []);
    return empty;
  }
}
