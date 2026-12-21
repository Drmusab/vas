import { fixture } from './fixtures';
import { analyze } from './analysis';
import { Repository } from './repository';
import { active, connected, type Kind, type Node, type Plan, type Snapshot } from './models';
import type { Manifest } from './compiler';
export const filters = [
  'All requirements',
  'Proposed',
  'Defined',
  'Needs review',
  'Missing specification',
  'Deliverable linked',
  'Unassigned',
  'Archived',
] as const;
export type View = 'Requirements' | 'Work packages' | 'Deliverables' | 'Contracts' | 'Gaps';
export type BlueprintStoreInit = {
  plan: Plan;
  scoped: true;
  readOnly?: boolean;
};
export class Workspace {
  readonly scopedSession: boolean;
  readOnly = $state(false);
  repo = new Repository(fixture());
  plan = $state.raw(this.repo.plan);
  report = $derived(analyze(this.plan));
  history = $state.raw<Snapshot[]>(this.repo.snapshots);
  canUndo = $state(false);
  canRedo = $state(false);
  session = $state('documentary');
  sessions = new Map<string, { repo: Repository; manifests: Manifest[] }>();
  id = $state('REQ-002');
  selected = $derived(this.plan.nodes.find((n) => n.id === this.id));
  view = $state<View>('Requirements');
  filter = $state('All requirements');
  search = $state('');
  sort = $state('Record order');
  desc = $state(false);
  marks = $state<string[]>([]);
  focus = $state('Split');
  dialog = $state('');
  target = $state('');
  error = $state('');
  notice = $state('');
  nav = $state(false);
  manifests = $state.raw<Manifest[]>([]);
  constructor(init?: BlueprintStoreInit) {
    if (init?.scoped) {
      this.scopedSession = true;
      this.readOnly = Boolean(init.readOnly);
      this.repo = new Repository(structuredClone(init.plan));
      this.plan = this.repo.plan;
      this.history = this.repo.snapshots;
      this.session = init.plan.project;
      this.id = this.plan.nodes[0]?.id ?? '';
    } else {
      this.scopedSession = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  scoped = $derived(
    this.plan.nodes.filter((n) =>
      this.view === 'Requirements'
        ? n.kind === 'Requirement'
        : this.view === 'Work packages'
          ? n.kind === 'Work package'
          : n.kind === 'Deliverable',
    ),
  );
  matches(n: Node, f: string) {
    if (f === 'All requirements') return true;
    if (n.kind !== 'Requirement') return false;
    if (f === 'Proposed' || f === 'Archived') return n.life === f;
    if (f === 'Defined') return this.report.specification(n) === 'Complete';
    if (f === 'Needs review') return ['Needs review', 'In review'].includes(n.review);
    if (f === 'Missing specification') return this.report.specification(n) !== 'Complete';
    if (f === 'Deliverable linked') return connected(this.plan, n.id, 'Satisfaction').length > 0;
    if (f === 'Unassigned') return !connected(this.plan, n.id, 'Assignment').length;
    if (f.startsWith('Category · ')) return n.category === f.slice(11);
    if (f.startsWith('Package · '))
      return connected(this.plan, n.id, 'Assignment').includes(f.slice(10));
    return n.origins.some((o) =>
      o.kind === 'manual'
        ? f === 'Origin · Manual'
        : f === 'Origin · ' + this.plan.sources.find((s) => s.id === o.source)?.module,
    );
  }
  rows = $derived.by(() => {
    const query = this.search.trim().toLowerCase();
    const rows = this.scoped.filter(
      (n) =>
        (this.view !== 'Requirements' || this.matches(n, this.filter)) &&
        (!query ||
          [
            n.id,
            n.title,
            n.purpose,
            n.review,
            this.report.specification(n),
            ...(n.kind === 'Requirement'
              ? [
                  n.category,
                  ...n.origins.map((o) => (o.kind === 'manual' ? o.rationale : o.source)),
                ]
              : []),
            ...this.plan.links
              .filter((l) => l.from === n.id || l.to === n.id)
              .flatMap((l) => [l.from, l.to]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(query)),
    );
    if (this.sort !== 'Record order') {
      const value = (n: Node) =>
        this.sort === 'ID'
          ? n.id
          : this.sort === 'Title'
            ? n.title
            : this.sort === 'Specification'
              ? this.report.specification(n)
              : n.review;
      rows.sort((a, b) => value(a).localeCompare(value(b)) * (this.desc ? -1 : 1));
    }
    return rows;
  });
  switchView(v: View) {
    if (this.focus === 'Focus blueprint') this.focus = 'Split';
    this.view = v;
    this.filter = 'All requirements';
    this.search = '';
    this.marks = [];
    if (['Contracts', 'Gaps'].includes(v)) return;
    const kind: Kind =
      v === 'Requirements' ? 'Requirement' : v === 'Deliverables' ? 'Deliverable' : 'Work package';
    if (this.selected?.kind !== kind)
      this.id = this.plan.nodes.find((n) => n.kind === kind)?.id ?? '';
  }
  select(id: string) {
    if (this.plan.nodes.some((n) => n.id === id)) this.id = id;
  }
  group(f: string) {
    if (this.focus === 'Focus blueprint') this.focus = 'Split';
    this.view = 'Requirements';
    this.filter = f;
    this.marks = [];
    this.nav = false;
  }
  open(name: string, id = this.id) {
    this.dialog = name;
    this.target = id;
    this.error = '';
  }
  close() {
    this.dialog = '';
    this.error = '';
  }
  sync() {
    this.plan = this.repo.plan;
    this.history = this.repo.snapshots;
    this.canUndo = !!this.repo.past.length;
    this.canRedo = !!this.repo.future.length;
    this.marks = this.marks.filter((id) => this.plan.nodes.some((n) => n.id === id));
    if (!this.plan.nodes.some((n) => n.id === this.id))
      this.id = this.plan.nodes.find(active)?.id ?? '';
  }
  run(fn: () => void, message = '') {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      fn();
      this.sync();
      this.error = '';
      this.notice = message;
      return true;
    } catch (e) {
      this.error = (e as Error).message;
      return false;
    }
  }
  change(reason: string, fn: (p: Plan) => void) {
    return this.run(() => this.repo.commit(reason, fn), reason);
  }
  undo(redo = false) {
    this.run(() => this.repo.undo(redo), redo ? 'Revision reapplied.' : 'Revision undone.');
  }
  switchProject(mode: string) {
    this.sessions.set(this.session, { repo: this.repo, manifests: this.manifests });
    const saved = this.sessions.get(mode);
    this.repo = saved?.repo ?? new Repository(fixture(mode));
    this.manifests = saved?.manifests ?? [];
    this.session = mode;
    this.notice = '';
    this.nav = false;
    this.id = 'REQ-002';
    this.view = 'Requirements';
    this.filter = 'All requirements';
    this.search = '';
    this.marks = [];
    this.close();
    this.sync();
  }
}
