import { createProject } from './fixtures';
import { copy, filterMoments, historyStep, type Filters } from './domain';
import type { Project, Moment, Role } from './models';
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
export type KeyMomentsStoreInit = {
  project: Project;
  scoped: true;
  readOnly?: boolean;
};
export class Workspace {
  readonly scoped: boolean;
  readOnly = $state(false);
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
  constructor(init?: KeyMomentsStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.project = copy(init.project);
      this.selected = this.project.moments[0]?.id ?? '';
      this.time = this.project.moments[0]?.range.startMs ?? 0;
    } else {
      this.scoped = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  moment = $derived(
    this.project.moments.find((m) => m.id === this.selected) ?? this.project.moments[0],
  );
  results = $derived(filterMoments(this.project, this.filters));
  createManualMoment(input: {
    title: string;
    role?: Role;
    startSec?: number;
    endSec?: number;
    meaning?: string;
  }) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      this.error = 'Enter a moment title.';
      return false;
    }
    const startMs = Math.max(0, Math.round((input.startSec ?? 0) * 1000));
    const endMs = Math.max(startMs + 5000, Math.round((input.endSec ?? 20) * 1000));
    let createdId = '';
    const ok = this.edit((p) => {
      p.serial += 1;
      createdId = `KM-${String(p.serial).padStart(3, '0')}`;
      const segId = `${p.id}-seg-${p.serial}`;
      p.asset.durationMs = Math.max(p.asset.durationMs, endMs + 5000);
      p.records[segId] = {
        id: segId,
        kind: 'transcript',
        summary: input.meaning?.trim() || cleanTitle,
        revision: 1,
        available: true,
        review: 'awaiting review',
        range: { startMs, endMs },
        workspaceId: p.workspaceId,
        assetId: p.asset.id,
      };
      const cutId = `${createdId}-cut-1`;
      p.moments.push({
        id: createdId,
        workspaceId: p.workspaceId,
        assetId: p.asset.id,
        title: cleanTitle,
        role: input.role ?? 'Evidence',
        range: { startMs, endMs },
        status: 'candidate',
        meaning: input.meaning?.trim() || 'Project-authored key moment.',
        purpose: 'Anchor a verified story highlight inside this project.',
        contribution: 'Captured directly inside the project Key Moments engine.',
        origin: 'Manual mark',
        still: 0,
        refs: { [segId]: 1 },
        segments: [segId, segId, segId],
        requirements: [],
        cuts: [
          {
            id: cutId,
            name: 'Full moment',
            startMs,
            endMs,
            notes: 'Initial manual boundary',
            revision: 1,
          },
        ],
        preferred: cutId,
        revision: 1,
        note: '',
      });
    }, `Added key moment "${cleanTitle}" inside this project.`);
    if (ok && createdId) this.select(createdId);
    return ok;
  }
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
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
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
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const past = this.past.slice(),
      future = this.future.slice();
    this.project = historyStep(this.project, past, future, dir);
    this.past = past;
    this.future = future;
    this.checked = this.checked.filter((id) => this.project.moments.some((m) => m.id === id));
    if (!this.project.moments.some((m) => m.id === this.selected)) {
      if (this.project.moments[0]) this.select(this.project.moments[0].id);
      else this.selected = '';
    }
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
