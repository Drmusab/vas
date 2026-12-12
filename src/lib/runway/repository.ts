import { assessment, forecastPlan, scenario, options } from './analysis.ts';
import { ripple, record } from './contracts.ts';
import { fixture, fromContracts } from './fixtures.ts';
import {
  clone,
  freeze,
  uid,
  instant,
  iso,
  type Plan,
  type Context,
  type Preset,
  type Baseline,
  type Receipt,
  type Revision,
  type Contract,
  type Resource,
} from './models.ts';
export function readCapacity(value: unknown, ctx: Context, verifiedLegacyScope = false) {
  const v = record(value);
  const workspace = ctx.contracts[0]?.workspace ?? (ctx.fixture ? 'VAS' : undefined);
  if (
    !workspace ||
    (v.schemaVersion !== undefined && v.schemaVersion !== 1) ||
    (v.workspace === undefined
      ? v.schemaVersion !== undefined || !verifiedLegacyScope
      : v.workspace !== workspace)
  )
    throw Error(
      'Capacity must match the schedule workspace. Verify the origin of an unversioned snapshot before importing it.',
    );
  if (
    v.project !== ctx.project ||
    typeof v.revision !== 'string' ||
    !v.revision.trim() ||
    typeof v.stale !== 'boolean' ||
    !Array.isArray(v.rows)
  )
    throw Error('Supply project, revision, stale and resource rows.');
  const rows: Resource[] = v.rows.map((raw: unknown) => {
    const r = record(raw);
    if (
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.title !== 'string' ||
      typeof r.capacity !== 'number' ||
      !Number.isFinite(r.capacity) ||
      r.capacity < 0 ||
      typeof r.calendar !== 'string' ||
      !ctx.calendars.some((c) => c.id === r.calendar) ||
      !Array.isArray(r.capabilities) ||
      r.capabilities.some((c) => typeof c !== 'string') ||
      !Array.isArray(r.bookings)
    )
      throw Error('Invalid resource, capability, capacity or calendar.');
    const bookings = r.bookings.map((raw: unknown) => {
      const b = record(raw);
      if (
        typeof b.id !== 'string' ||
        typeof b.start !== 'string' ||
        typeof b.finish !== 'string' ||
        instant(b.start) >= instant(b.finish) ||
        typeof b.units !== 'number' ||
        !Number.isFinite(b.units) ||
        b.units <= 0
      )
        throw Error('Invalid booking interval.');
      return { id: b.id, start: b.start, finish: b.finish, units: b.units };
    });
    return {
      id: r.id,
      title: r.title,
      capacity: r.capacity,
      calendar: r.calendar,
      capabilities: r.capabilities as string[],
      bookings,
    };
  });
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    throw Error('Duplicate resource identity.');
  return { revision: v.revision, stale: v.stale, rows };
}
type Entry = { before: Plan; after: Plan };
type Branch = { p: Plan; past: Entry[]; future: Entry[] };
export class Repository {
  ctx: Context;
  original: Plan;
  baselines: Baseline[] = [];
  receipts: Receipt[] = [];
  history: Revision[] = [];
  branches = new Map<Preset, Branch>();
  mode: Preset = 'Balanced';
  version = 0;
  constructor(input = fixture(), seed = true) {
    this.ctx = clone(input.ctx);
    this.original = clone(input.p);
    this.branches.set('Balanced', { p: clone(input.p), past: [], future: [] });
    if (
      seed &&
      input.ctx.fixture &&
      input.p.tasks.length &&
      !assessment(input.p, input.ctx).problems.length
    )
      this.approve('Fixture producer', true);
  }
  get branch() {
    return this.branches.get(this.mode)!;
  }
  get p() {
    return this.branch.p;
  }
  get base() {
    return this.baselines.at(-1);
  }
  get forecast() {
    return this.base ? forecastPlan(this.base.plan, this.ctx) : null;
  }
  switch(mode: Preset) {
    if (!this.branches.has(mode)) {
      const origin = this.base?.plan ?? this.original,
        p = scenario(origin, mode);
      if (mode !== 'Balanced') {
        p.revision = uid('RW');
        this.history.push(
          freeze({
            id: p.revision,
            parent: origin.revision,
            reason: 'Open ' + mode + ' scenario',
            items: p.tasks
              .filter(
                (t) =>
                  JSON.stringify(t) !== JSON.stringify(origin.tasks.find((n) => n.id === t.id)),
              )
              .map((t) => t.id),
            edges: p.edges
              .filter(
                (e) =>
                  JSON.stringify(e) !== JSON.stringify(origin.edges.find((n) => n.id === e.id)),
              )
              .map((e) => e.id),
            sources: [...Object.values(p.pins), this.ctx.resources.revision],
            findings: assessment(p, this.ctx).problems,
            author: 'Local producer',
            at: new Date().toISOString(),
          }),
        );
      }
      this.branches.set(mode, { p, past: [], future: [] });
    }
    this.mode = mode;
    this.version++;
  }
  commit(reason: string, fn: (p: Plan) => void) {
    if (!reason.trim()) throw Error('Describe the schedule change.');
    const before = this.p,
      p = clone(before);
    fn(p);
    const audit = assessment(p, this.ctx);
    const invalid = audit.result.findings.find((f) =>
      ['calendar', 'dependency', 'item', 'scope', 'estimate', 'demand'].includes(f.code),
    );
    if (invalid) throw Error(invalid.message);
    if (JSON.stringify(before) === JSON.stringify(p)) return;
    p.revision = uid('RW');
    const change = <T extends { id: string }>(a: T[], b: T[]) =>
      [...new Set([...a, ...b].map((i) => i.id))].filter(
        (id) =>
          JSON.stringify(a.find((i) => i.id === id)) !== JSON.stringify(b.find((i) => i.id === id)),
      );
    this.history.push(
      freeze({
        id: p.revision,
        parent: before.revision,
        reason,
        items: change(before.tasks, p.tasks),
        edges: change(before.edges, p.edges),
        sources: [...Object.values(p.pins), this.ctx.resources.revision],
        findings: audit.problems,
        author: 'Local producer',
        at: new Date().toISOString(),
      }),
    );
    this.branch.p = p;
    this.branch.past = [...this.branch.past.slice(-79), { before, after: p }];
    this.branch.future = [];
    this.version++;
  }
  undo(redo = false) {
    const b = this.branch,
      from = redo ? b.future : b.past,
      to = redo ? b.past : b.future;
    const e = from.pop();
    if (e) {
      to.push(e);
      b.p = redo ? e.after : e.before;
      this.version++;
    }
  }
  approve(author: string, confirmed: boolean) {
    if (!confirmed || !author.trim())
      throw Error('Review the findings, enter a reviewer and confirm approval.');
    const a = assessment(this.p, this.ctx);
    if (this.base && this.p.baseline !== this.base.id)
      throw Error('The scenario is based on a superseded baseline. Rebase it before approval.');
    if (a.problems.length) throw Error(a.problems.join(' '));
    const id = uid('BASE');
    const plan = { ...clone(this.p), baseline: id };
    const b = freeze({
      id,
      plan,
      result: clone(a.result),
      sources: clone(this.ctx.contracts),
      calendars: clone(this.ctx.calendars),
      resourceRevision: this.ctx.resources.revision,
      author: author.trim(),
      at: new Date().toISOString(),
    });
    this.baselines = [...this.baselines, b];
    this.branch.p = clone(plan);
    this.branch.past = [];
    this.branch.future = [];
    this.version++;
    return b;
  }
  restore(id: string) {
    const b = this.baselines.find((b) => b.id === id);
    if (!b) throw Error('Unavailable baseline.');
    this.switch('Custom');
    this.commit('Restore baseline ' + id, (p) =>
      Object.assign(p, clone(b.plan), { revision: uid('DRAFT'), baseline: this.base?.id ?? '' }),
    );
  }
  reviewSource(next: Contract) {
    const old = this.ctx.contracts.find((c) => c.package.id === next.package.id);
    if (!old) throw Error('Review a revision of an existing package.');
    const report = ripple(old, next, this.ctx);
    if (old.id === next.id && JSON.stringify(old) !== JSON.stringify(next))
      throw Error('Content changed under the same immutable contract ID.');
    this.ctx = {
      ...this.ctx,
      contracts: this.ctx.contracts.map((c) => (c === old ? clone(next) : c)),
    };
    this.version++;
    return report;
  }
  recover(key: string, id: string, disposition: string, reason: string) {
    const proposals = options(this.p, this.ctx, id),
      o = proposals.find((o) => o.key === key);
    if (!o || !reason.trim())
      throw Error('Select an alternative and record the decision rationale.');
    const before = assessment(this.p, this.ctx),
      after = assessment(o.draft, this.ctx);
    if (disposition === 'Apply to scenario')
      this.commit(o.title, (p) => Object.assign(p, clone(o.draft)));
    this.receipts.push(
      freeze({
        id: uid('REC'),
        trigger: o.trigger,
        baseline: this.p.baseline,
        alternatives: proposals.map((v) => v.title),
        decision: disposition + ' · ' + o.title + ' · ' + reason,
        assumptions: clone(o.draft.assumptions),
        tradeoff: o.tradeoff,
        before: before.result.finish,
        after: after.result.finish,
        revision: this.p.revision,
        author: 'Local producer',
        at: new Date().toISOString(),
      }),
    );
    this.version++;
  }
}
export function imported(contracts: Contract[]) {
  const c = contracts[0];
  if (
    !c ||
    contracts.some(
      (v) =>
        v.project !== c.project ||
        v.workspace !== c.workspace ||
        v.series !== c.series ||
        v.episode !== c.episode,
    ) ||
    new Set(contracts.map((c) => c.package.id)).size !== contracts.length
  )
    throw Error('Import distinct packages from one Blueprint scope.');
  return new Repository(fromContracts(contracts), false);
}
export function manifest(b: Baseline, destination: string) {
  const scope = b.sources[0];
  const common = {
    schemaVersion: 1,
    workspace: scope?.workspace,
    series: scope?.series,
    episode: scope?.episode,
    destination,
    state: 'Approved schedule · frontend handoff preview',
    baseline: b.id,
    revision: b.plan.revision,
    project: b.plan.project,
    approvedBy: b.author,
    approvedAt: b.at,
    contractIds: b.plan.pins,
    resources: b.resourceRevision,
  };
  const placements = b.result.rows.map((r) => ({
    workItemId: r.id,
    startAt: iso(r.start),
    finishAt: iso(r.finish),
  }));
  if (destination === 'Calendar')
    return {
      ...common,
      events: placements,
      milestones: b.result.gates.map((g) => ({ id: g.id, at: iso(g.at) })),
    };
  if (destination === 'Readiness')
    return {
      ...common,
      findings: b.result.findings,
      protectedMilestones: b.plan.milestones.filter((m) => m.protected),
      authorization: 'Requires a separate Readiness decision',
    };
  if (destination === 'Studio')
    return {
      ...common,
      work: placements,
      deliverables: b.sources.flatMap((c) => c.outputs),
      execution: 'Preview only',
    };
  return {
    ...common,
    placements,
    dependencies: b.plan.edges,
    milestones: b.plan.milestones,
    workingCalendars: b.calendars,
    assignments: b.plan.tasks,
    criticalPaths: b.result.paths,
    assumptions: b.plan.assumptions,
  };
}
