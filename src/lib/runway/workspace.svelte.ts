import { assessment, differences, forecastPlan, options } from './analysis';
import { fixture } from './fixtures';
import { Repository, imported } from './repository';
import { relatives } from './engine';
import { calendar } from './calendar';
import {
  clone,
  instant,
  iso,
  type Contract,
  type Preset,
  type Plan,
  type Baseline,
  type Receipt,
  type Revision,
} from './models';
export type RunwayStoreInit = {
  input: ReturnType<typeof fixture>;
  scoped: true;
  readOnly?: boolean;
};
export class Workspace {
  readonly scoped: boolean;
  readOnly = $state(false);
  repo = new Repository();
  revision = $state(0);
  ctx = $state.raw(this.repo.ctx);
  p = $state.raw(this.repo.p);
  base = $state.raw<Baseline | undefined>(this.repo.base);
  baselines = $state.raw<Baseline[]>(this.repo.baselines);
  receipts = $state.raw<Receipt[]>([]);
  history = $state.raw<Revision[]>([]);
  mode = $state<Preset>('Balanced');
  dataset = $state('Documentary');
  id = $state('WI-03');
  kind = $state<'Task' | 'Dependency' | 'Milestone'>('Task');
  search = $state('');
  pkg = $state('All packages');
  filter = $state('All');
  group = $state('Work package');
  xray = $state(false);
  zoom = $state(1);
  focus = $state(false);
  dock = $state(true);
  tab = $state('Execution overview');
  dialog = $state('');
  notice = $state('');
  error = $state('');
  jump = $state('');
  counter = $state(0);
  draft = $state.raw<Plan | null>(null);
  reason = $state('');
  observed = $state.raw<ReturnType<Repository['reviewSource']> | null>(null);
  constructor(init?: RunwayStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.repo = new Repository(init.input, false);
      this.ctx = this.repo.ctx;
      this.p = this.repo.p;
      this.base = this.repo.base;
      this.baselines = this.repo.baselines;
      this.dataset = init.input.ctx.project;
      this.id = this.p.tasks[0]?.id ?? '';
    } else {
      this.scoped = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  audit = $derived(assessment(this.p, this.ctx));
  forecast = $derived(
    this.base ? assessment(forecastPlan(this.base.plan, this.ctx), this.ctx) : null,
  );
  preview = $derived(this.draft ? assessment(this.draft, this.ctx) : null);
  changes = $derived(this.preview ? differences(this.audit.result, this.preview.result) : null);
  task = $derived(this.p.tasks.find((t) => t.id === this.id));
  item = $derived(this.ctx.items.find((n) => n.id === this.id));
  contract = $derived(
    this.ctx.contracts.find((c) => c.package.id === (this.item?.package ?? this.pkg)) ??
      this.ctx.contracts[0],
  );
  related = $derived(
    new Set([
      this.id,
      ...relatives(this.p.edges, this.id),
      ...relatives(this.p.edges, this.id, true),
    ]),
  );
  visible = $derived.by(() => {
    const query = this.search.toLowerCase().trim();
    return this.ctx.items.filter((i) => {
      const t = this.p.tasks.find((t) => t.id === i.id);
      if (!t || (this.pkg !== 'All packages' && i.package !== this.pkg)) return false;
      const c = this.ctx.contracts.find((c) => c.package.id === i.package),
        r = this.audit.result.rows.find((r) => r.id === i.id);
      const gates = this.p.milestones.filter((m) => m.items.includes(i.id));
      return (
        (this.filter !== 'Critical path' || r?.critical) &&
        (this.filter !== 'Milestones' || gates.length > 0) &&
        [
          i.id,
          i.title,
          i.package,
          c?.package.label,
          t.lane,
          ...i.refs,
          ...gates.map((g) => g.title),
          ...t.demand.map((d) => d.resource),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query)
      );
    });
  });
  status = $derived(
    this.base && this.p.baseline !== this.base.id
      ? 'Superseded baseline'
      : this.p.capacityPin !== this.ctx.resources.revision ||
          this.ctx.contracts.some((c) => c.id !== this.p.pins[c.package.id])
        ? 'Stale inputs'
        : this.base?.plan.revision === this.p.revision
          ? 'Approved baseline'
          : 'Scenario draft',
  );
  progress = $derived.by(() => {
    const actual = this.ctx.actuals;
    const supplied = actual.filter((a) => this.p.tasks.some((t) => t.id === a.id));
    const worked = supplied.reduce((n, a) => n + a.worked, 0),
      remaining = supplied.reduce((n, a) => n + a.remaining, 0);
    return supplied.length
      ? {
          percent: worked + remaining ? Math.round((100 * worked) / (worked + remaining)) : null,
          done: supplied.filter((a) => a.finished).length,
          observed: supplied.length,
          total: this.p.tasks.length,
        }
      : null;
  });
  select(id: string, kind: Workspace['kind'] = 'Task') {
    this.kind = kind;
    this.id = id;
  }
  locate(id: string) {
    this.select(id);
    this.jump = id;
    this.counter++;
  }
  sync() {
    this.ctx = this.repo.ctx;
    this.p = this.repo.p;
    this.base = this.repo.base;
    this.baselines = this.repo.baselines;
    this.mode = this.repo.mode;
    this.history = [...this.repo.history];
    this.receipts = [...this.repo.receipts];
    this.revision++;
    if (
      !this.p.tasks.some((t) => t.id === this.id) &&
      !this.p.edges.some((e) => e.id === this.id) &&
      !this.p.milestones.some((g) => g.id === this.id)
    )
      this.select(this.p.tasks[0]?.id ?? '');
  }
  open(name: string) {
    this.dialog = name;
    this.error = '';
  }
  close() {
    this.dialog = '';
    this.draft = null;
    this.reason = '';
    this.error = '';
  }
  run(fn: () => void, note = '') {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      fn();
      this.sync();
      this.notice = note;
      this.error = '';
      return true;
    } catch (e) {
      this.error = (e as Error).message;
      return false;
    }
  }
  sessions = new Map<string, Repository>();
  load(mode: string) {
    this.sessions.set(this.dataset, this.repo);
    this.repo = this.sessions.get(mode) ?? new Repository(fixture(mode));
    this.dataset = mode;
    this.pkg = 'All packages';
    this.filter = 'All';
    this.search = '';
    this.observed = null;
    this.close();
    this.notice = '';
    this.select('WI-03');
    this.sync();
  }
  loadContracts(cs: Contract[]) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const next = imported(cs);
    this.sessions.set(this.dataset, this.repo);
    const name = 'Imported · ' + cs[0].id;
    let key = name;
    for (let i = 2; this.sessions.has(key); i++) key = name + ' (' + i + ')';
    this.repo = next;
    this.sessions.set(key, next);
    this.dataset = key;
    this.pkg = 'All packages';
    this.filter = 'All';
    this.search = '';
    this.observed = null;
    this.select('');
    this.close();
    this.sync();
  }
  switch(mode: Preset) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    this.close();
    this.repo.switch(mode);
    this.sync();
  }
  edit(label: string, fn: (p: Plan) => void, review = true) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    try {
      const p = clone(this.p);
      fn(p);
      this.draft = p;
      this.reason = label;
      this.error = '';
      if (review) this.open('Review schedule edit');
    } catch (e) {
      this.error = (e as Error).message;
    }
  }
  movement(id: string, minutes: number, resize: boolean, review = true) {
    this.edit(
      resize ? 'Resize duration' : 'Move work item',
      (p) => {
        const t = p.tasks.find((t) => t.id === id)!,
          r = this.audit.result.rows.find((r) => r.id === id);
        if (!r) throw Error('Resolve the scheduling findings first.');
        if (resize) t.minutes = Math.max(1, t.minutes + minutes);
        else {
          const c = calendar(this.ctx.calendars, t.calendar, instant(p.start));
          const at = c.at(Math.max(c.index(instant(p.start)), c.index(r.start) + minutes));
          t.startAfter = iso(at);
          if (t.fixedStart) t.fixedStart = iso(at);
        }
      },
      review,
    );
  }
  apply() {
    const d = this.draft;
    if (!d) return;
    if (
      this.run(() => this.repo.commit(this.reason, (p) => Object.assign(p, clone(d))), this.reason)
    )
      this.close();
  }
  recoveries = $derived(this.task ? options(this.p, this.ctx, this.task.id) : []);
}
