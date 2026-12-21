import { fixture } from './fixtures';
import { assessPlan, coverageResult, setupGroups } from './validation';
import type { Package } from './production';
import type { Intent } from './adapters';
import {
  Repository,
  create,
  duplicate,
  remove,
  nudge,
  moveStory,
  touch,
  type Permit,
} from './commands';
import {
  byId,
  clone,
  saveSnapshot,
  type Method,
  type Coverage,
  type Plan,
  type Shot,
  type Snapshot,
  type Source,
} from './models';
export const columns = [
  'Shot ID',
  'Scene',
  'Order',
  'Type',
  'Description',
  'Priority',
  'Method',
  'Setup',
  'Duration',
  'Assets',
  'Status',
  'Handoff',
] as const;
export type Column = (typeof columns)[number];
type Mode = 'valley' | 'empty' | 'exceptions';
export type ShotListStoreInit = {
  plan: Plan;
  sources: Source[];
  scoped: true;
  readOnly?: boolean;
};
export class Workspace {
  readonly scoped: boolean;
  readOnly = $state(false);
  seed = fixture();
  repo = new Repository(this.seed.plan, this.seed.sources);
  sessions = new Map<Mode, Repository>();
  mode = $state<Mode>('valley');
  plan = $state.raw(this.repo.plan);
  sources = $state.raw(this.repo.sources);
  history = $state.raw<Snapshot[]>([]);
  canUndo = $state(false);
  canRedo = $state(false);
  packages = $state.raw<Package[]>([]);
  packageSessions = new Map<Mode, Package[]>();
  constructor(init?: ShotListStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.repo = new Repository(clone(init.plan), clone(init.sources));
      this.plan = this.repo.plan;
      this.sources = this.repo.sources;
      this.mode = 'empty';
      this.scene = this.plan.scenes[0]?.id ?? '';
      this.id = this.plan.shots[0]?.id ?? '';
    } else {
      this.scoped = false;
    }
    this.repo.snapshots = [saveSnapshot(this.plan, this.sources, 'Initial production plan')];
    this.history = this.repo.snapshots;
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  pinPanel(shotId: string, panelId: string, revision: string, label: string) {
    const anchor = { kind: 'Storyboard' as const, id: panelId, version: revision, label };
    const other = (entry: { kind: string; id: string }) =>
      entry.kind !== anchor.kind || entry.id !== panelId;
    const changed = this.change((plan) => {
      const shot = byId(plan, shotId);
      shot.anchors = [...shot.anchors.filter(other), anchor];
      touch(plan, shot);
    });
    if (changed) {
      this.repo.sources = [
        ...this.sources.filter(other),
        { ...anchor, available: true, change: 'Reviewed local handoff' },
      ];
      this.sync();
    }
    return changed;
  }
  importIntent(row: Intent, kind: Method) {
    let id = '';
    const links = [
      { id: row.id, version: row.revision, kind: 'Storyboard' as const, label: row.title },
      ...row.anchors,
    ];
    if (row.asset) {
      const asset = this.sources.find((s) => s.kind === 'Asset' && s.id === row.asset);
      if (asset)
        links.push({ id: asset.id, version: asset.version, label: asset.label, kind: asset.kind });
      else links.push({ id: row.asset, version: 'Unresolved', label: row.asset, kind: 'Asset' });
    }
    const newSources = links
      .filter((a) => !this.sources.some((s) => s.kind === a.kind && s.id === a.id))
      .map((a) => ({
        ...a,
        available: a.kind === 'Script' || a.kind === 'Storyboard',
        change: 'Imported reference',
      }));
    if (
      this.change((p) => {
        const s = create(p, row.scene, row.title, kind);
        s.intent = row.intent;
        s.ms = row.ms;
        s.anchors = clone(links);
        if (row.origin) s.origin = clone(row.origin);
        id = s.id;
      })
    ) {
      this.repo.sources = [...this.sources, ...newSources];
      this.scene = row.scene;
      this.id = id;
      this.reset();
      this.sync();
      this.close();
    }
  }
  checks = $derived(assessPlan(this.plan, this.sources));
  coverage = $derived(
    this.plan.coverage.map((c) => ({
      record: c,
      state: coverageResult(c, this.plan, this.checks),
    })),
  );
  required = $derived(this.coverage.filter((c) => c.record.state === 'Required'));
  impact(c: Coverage, id: string) {
    const remaining = { ...c, eligible: c.eligible.filter((candidate) => candidate !== id) };
    return (
      c.category +
      ' · ' +
      coverageResult(c, this.plan, this.checks) +
      ' → ' +
      coverageResult(remaining, this.plan, this.checks) +
      ' if shot is lost'
    );
  }
  groups = $derived(setupGroups(this.plan));
  scene = $state('S04');
  id = $state('SH-043');
  marked = $state<string[]>([]);
  query = $state('');
  method = $state('All');
  filter = $state('All');
  sort = $state('Story order');
  desc = $state(false);
  visibleCols = $state<Column[]>([...columns]);
  view = $state('Table');
  dialog = $state('');
  nav = $state(false);
  error = $state('');
  notice = $state('');
  drag = '';
  selected = $derived(this.plan.shots.find((s) => s.id === this.id));
  story = $derived(this.plan.shots.filter((s) => !this.scene || s.scene === this.scene));
  positions = $derived.by(() => {
    const sceneCounts = new Map<string, number>();
    return new Map(
      this.plan.shots.map((s) => {
        const n = (sceneCounts.get(s.scene) ?? 0) + 1;
        sceneCounts.set(s.scene, n);
        return [s.id, n];
      }),
    );
  });
  sync() {
    this.plan = this.repo.plan;
    this.sources = this.repo.sources;
    this.history = this.repo.snapshots;
    this.canUndo = !!this.repo.past.length;
    this.canRedo = !!this.repo.future.length;
    this.marked = this.marked.filter((id) => this.plan.shots.some((s) => s.id === id));
    if (!this.plan.shots.some((s) => s.id === this.id && (!this.scene || s.scene === this.scene)))
      this.id = this.plan.shots.find((s) => !this.scene || s.scene === this.scene)?.id ?? '';
  }
  run(fn: () => void, msg = '') {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      fn();
      this.sync();
      this.error = '';
      this.notice = msg;
      return true;
    } catch (e) {
      this.error = (e as Error).message;
      return false;
    }
  }
  change(fn: (p: Plan) => void, msg = 'Saved working revision.') {
    return this.run(() => this.repo.commit(fn), msg);
  }
  edit(fn: (s: Shot, p: Plan) => void, msg?: string) {
    const id = this.id;
    return this.change((p) => fn(byId(p, id), p), msg);
  }
  select(id: string) {
    if (this.plan.shots.some((s) => s.id === id)) this.id = id;
  }
  chooseScene(id: string) {
    this.scene = id;
    this.id = this.plan.shots.find((s) => !id || s.scene === id)?.id ?? '';
    this.nav = false;
  }
  mark(id: string) {
    this.marked = this.marked.includes(id)
      ? this.marked.filter((x) => x !== id)
      : [...this.marked, id];
  }
  target = $state('');
  open(name: string, target = '') {
    this.dialog = name;
    this.target = target;
    this.error = '';
  }
  close() {
    this.dialog = '';
    this.error = '';
  }
  reset() {
    this.query = '';
    this.filter = 'All';
    this.method = 'All';
  }
  switch(mode: Mode) {
    if (mode === this.mode) return;
    this.sessions.set(this.mode, this.repo);
    this.packageSessions.set(this.mode, this.packages);
    const f = fixture(mode);
    this.repo = this.sessions.get(mode) ?? new Repository(f.plan, f.sources);
    if (!this.repo.snapshots.length)
      this.repo.snapshots = [
        saveSnapshot(this.repo.plan, this.repo.sources, 'Initial production plan'),
      ];
    this.packages = this.packageSessions.get(mode) ?? [];
    this.mode = mode;
    this.scene = mode === 'valley' ? 'S04' : 'S01';
    this.id = mode === 'valley' ? 'SH-043' : '';
    this.marked = [];
    this.reset();
    this.close();
    this.view = 'Table';
    this.notice = '';
    this.sync();
  }
  undo(redo = false) {
    this.run(() => this.repo.undo(redo), redo ? 'Change reapplied.' : 'Change undone.');
  }
  add(scene: string, description: string, kind: Method) {
    let id = '';
    if (
      this.change((p) => {
        id = create(p, scene, description, kind).id;
      })
    ) {
      this.scene = scene;
      this.reset();
      this.id = id;
      this.open('Shot specification');
    }
  }
  copy() {
    let id = '';
    if (
      this.change((p) => {
        id = duplicate(p, this.id).id;
      })
    ) {
      this.reset();
      this.id = id;
      this.close();
    }
  }
  delete(permit: Permit) {
    if (this.change((p) => remove(p, this.id, permit))) this.close();
  }
  shift(id: string, n: number) {
    this.change((p) => nudge(p, id, n));
  }
  drop(id: string) {
    if (this.drag && this.drag !== id) this.change((p) => moveStory(p, this.drag, id));
    this.drag = '';
  }
  checkpoint(name: string) {
    return this.run(() => {
      this.repo.snapshots = [...this.repo.snapshots, saveSnapshot(this.plan, this.sources, name)];
    }, 'Snapshot saved for this session.');
  }
  restore(s: Snapshot) {
    const outgoing = saveSnapshot(this.plan, this.sources, 'Before restoring ' + s.name);
    if (
      this.change((p) => {
        const rev = p.revision,
          n = p.number;
        Object.assign(p, clone(s.plan), { revision: rev, number: n, parent: s.plan.revision });
      })
    ) {
      this.repo.snapshots = [...this.repo.snapshots, outgoing];
      this.sync();
      this.close();
    }
  }
}
