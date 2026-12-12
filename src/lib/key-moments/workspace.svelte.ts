import { createProject } from './fixtures';
import { copy, filterMoments, historyStep, type Filters } from './domain';
import type { Project, Moment } from './models';
export const panels = {
  passport: 'Moment Passport',
  review: 'Editorial review',
  cuts: 'Cut Sandbox',
  compare: 'Moment Comparator',
  trust: 'Trust Delta',
  handoff: 'Lineage & handoff drafts',
  council: 'Editorial AI Council',
  skills: 'Mapped skill descriptors',
  graph: 'Moment Constellations',
  import: 'Import candidates',
  queue: 'Review queue',
  portfolio: 'Moment Portfolio',
} as const;
export type Panel = keyof typeof panels;
const defaults = (): Filters => ({
  q: '',
  role: 'All',
  status: 'All',
  warnings: false,
  priority: false,
});
interface Session {
  project: Project;
  past: Project[];
  future: Project[];
  selected: string;
  time: number;
  checked: string[];
}
export class Workspace {
  project = $state.raw<Project>(createProject('doc'));
  selected = $state('KM-024');
  time = $state(492000);
  checked = $state.raw<string[]>([]);
  filters = $state<Filters>(defaults());
  view = $state<'List' | 'Gallery' | 'Atlas'>('List');
  panel = $state<Panel | null>(null);
  past = $state.raw<Project[]>([]);
  future = $state.raw<Project[]>([]);
  sessions = new Map<string, Session>();
  notice = $state('');
  error = $state('');
  moment = $derived(
    this.project.moments.find((m) => m.id === this.selected) ?? this.project.moments[0],
  );
  results = $derived(filterMoments(this.project, this.filters));
  select(id: string) {
    const m = this.project.moments.find((m) => m.id === id);
    if (m) {
      this.selected = id;
      this.seek(m.range.startMs);
      this.error = '';
    }
  }
  seek(t: number) {
    if (Number.isFinite(t))
      this.time = Math.min(this.project.asset.durationMs, Math.max(0, Math.round(t)));
  }
  toggle(id: string) {
    this.checked = this.checked.includes(id)
      ? this.checked.filter((x) => x !== id)
      : [...this.checked, id];
  }
  private opener: HTMLElement | null = null;
  open(panel: Panel | null) {
    if (panel && !this.panel && typeof document !== 'undefined')
      this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.error = '';
    this.notice = '';
    this.panel = panel;
    if (!panel) {
      const opener = this.opener;
      this.opener = null;
      queueMicrotask(() => {
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      });
    }
  }

  reset() {
    this.filters = defaults();
  }
  edit(fn: (p: Project, m: Moment) => void, message: string) {
    const next = copy(this.project);
    try {
      fn(
        next,
        next.moments.find((m) => m.id === this.selected)!,
      );
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      return false;
    }
    this.past = [...this.past.slice(-19), this.project];
    this.future = [];
    this.project = next;
    this.notice = message;
    this.error = '';
    return true;
  }
  history(dir: 'undo' | 'redo') {
    const past = this.past.slice(),
      future = this.future.slice();
    this.project = historyStep(this.project, past, future, dir);
    this.past = past;
    this.future = future;
    this.checked = this.checked.filter((id) => this.project.moments.some((m) => m.id === id));
    if (!this.project.moments.some((m) => m.id === this.selected))
      this.select(this.project.moments[0].id);
    this.notice = dir === 'undo' ? 'Local change undone.' : 'Local change restored.';
    this.error = '';
  }
  switchProject(id: string) {
    if (id === this.project.id) return;
    this.sessions.set(this.project.id, {
      project: this.project,
      past: this.past,
      future: this.future,
      checked: this.checked,
      selected: this.selected,
      time: this.time,
    });
    const cached = this.sessions.get(id);
    this.project = cached?.project ?? createProject(id);
    this.past = cached?.past ?? [];
    this.future = cached?.future ?? [];
    this.checked = cached?.checked ?? [];
    this.select(cached?.selected ?? this.project.moments[1].id);
    if (cached) this.seek(cached.time);
    this.reset();
    this.open(null);
  }
}
