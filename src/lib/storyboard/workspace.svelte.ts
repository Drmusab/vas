import { fixture } from './fixtures';
import {
  allPanels,
  clone,
  uid,
  locate,
  sequence,
  emptyPanel,
  type Board,
  type Panel,
  type SourceBlock,
  type Snapshot,
  type Reference,
  type triggers,
} from './models';
import {
  atTime,
  timeline,
  warningList,
  status,
  unresolved,
  movePanel,
  copyPanel,
  copySequence,
  validate,
  snapshot,
  changeSource,
  receipt,
  handoff,
} from './planning';
type Session = {
  board: Board;
  sources: SourceBlock[];
  history: Snapshot[];
  past: Board[];
  future: Board[];
  panel: string;
  seq: string;
  packages: ReturnType<typeof handoff>[];
};
export type StoryboardStoreInit = {
  board: Board;
  sources: SourceBlock[];
  scoped: true;
  readOnly?: boolean;
};
export class StoryboardWorkspace {
  readonly scoped: boolean;
  readOnly = $state(false);
  seed = fixture('valley');
  b = $state.raw(this.seed.board);
  sources = $state.raw(this.seed.sources);
  history = $state.raw<Snapshot[]>([
    snapshot(this.seed.board, this.seed.sources, 'Initial visual plan'),
  ]);
  past = $state.raw<Board[]>([]);
  future = $state.raw<Board[]>([]);
  packages = $state.raw<ReturnType<typeof handoff>[]>([]);
  sessions = new Map<string, Session>();
  urls = $state.raw<Record<string, string>>({});
  panelId = $state('PN-007');
  seqId = $state('SQ-04');
  marked = $state<string[]>([]);
  highlighted = $state<string[]>([]);
  view = $state<'Board' | 'Director' | 'Animatic'>('Board');
  query = $state('');
  modality = $state('All');
  reviewFilter = $state('All');
  onlySeq = $state(false);
  nav = $state(false);
  zoom = $state(1);
  focus = $state(false);
  dialog = $state('');
  detail = $state('');
  err = $state('');
  message = $state('');
  playing = $state(false);
  position = $state(timeline(this.seed.board).find((r) => r.id === 'PN-007')?.start ?? 0);
  speed = $state(1);
  captions = $state(true);
  dragged = $state('');
  constructor(init?: StoryboardStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.b = clone(init.board);
      this.sources = clone(init.sources);
      this.history = [snapshot(this.b, this.sources, 'Initial project visual plan')];
      this.seqId = this.b.sequences[0]?.id ?? '';
      this.panelId = allPanels(this.b)[0]?.id ?? '';
      this.position = 0;
    } else {
      this.scoped = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  panels = $derived(allPanels(this.b));
  rows = $derived(timeline(this.b));
  total = $derived(this.rows.at(-1)?.end ?? 0);
  panel = $derived(this.panels.find((p) => p.id === this.panelId));
  seq = $derived(this.b.sequences.find((s) => s.id === this.seqId));
  warnings = $derived(warningList(this.b, this.sources));
  openWarnings = $derived(this.warnings.filter((w) => unresolved(this.b, w)));
  active = $derived(atTime(this.rows, this.position));
  activePanel = $derived(this.panels.find((p) => p.id === this.active?.id));
  visible = $derived(
    this.b.sequences.flatMap((seq) =>
      this.onlySeq && seq.id !== this.seqId
        ? []
        : seq.panels.filter(
            (p) =>
              (this.modality === 'All' || p.modality === this.modality) &&
              (this.reviewFilter === 'All' || status(p, this.sources) === this.reviewFilter) &&
              [
                seq.title,
                p.id,
                p.title,
                p.intent,
                p.description,
                p.shot,
                ...p.anchors.map((a) => a.source.id + ' ' + a.source.text),
                ...p.beats,
                ...p.moments,
              ]
                .join(' ')
                .toLowerCase()
                .includes(this.query.trim().toLowerCase()),
          ),
    ),
  );
  pinScriptBlock(panelId: string, source: SourceBlock) {
    const changed = this.change((board) => {
      const panel = locate(board, panelId).panel;
      const prior = panel.anchors.find((anchor) => anchor.source.id === source.id);
      if (prior) prior.source = source;
      else panel.anchors.push({ id: uid('ANCHOR'), source, relation: 'Explains' });
      panel.review = 'Needs review';
      panel.revision = board.revision;
    });
    if (changed) this.sources = [...this.sources.filter((item) => item.id !== source.id), source];
    return changed;
  }
  select(id: string, seek = true) {
    const { seq } = locate(this.b, id);
    this.panelId = id;
    this.seqId = seq.id;
    if (seek) {
      this.playing = false;
      this.position = this.rows.find((r) => r.id === id)?.start ?? 0;
    }
  }
  selectSeq(id: string) {
    const seq = sequence(this.b, id);
    this.seqId = id;
    if (seq.panels.length) this.select(seq.panels[0].id);
    else {
      this.panelId = '';
      this.playing = false;
    }
    this.nav = false;
  }
  resetFilters() {
    this.highlighted = [];
    this.query = '';
    this.modality = 'All';
    this.reviewFilter = 'All';
    this.onlySeq = false;
  }
  mark(id: string) {
    this.marked = this.marked.includes(id)
      ? this.marked.filter((v) => v !== id)
      : [...this.marked, id];
  }
  sync() {
    let seq = this.b.sequences.find((s) => s.id === this.seqId) ?? this.b.sequences[0];
    const p = allPanels(this.b).find((p) => p.id === this.panelId) ?? seq?.panels[0];
    if (p) seq = locate(this.b, p.id).seq;
    this.seqId = seq?.id ?? '';
    this.panelId = p?.id ?? '';
    this.marked = this.marked.filter((id) => allPanels(this.b).some((p) => p.id === id));
    this.playing = false;
    this.position = this.rows.find((r) => r.id === this.panelId)?.start ?? 0;
  }
  change(fn: (b: Board) => void, message = 'Updated the working visual plan.') {
    if (this.readOnly) {
      this.err = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      const old = this.b,
        next = clone(old);
      next.revision = uid('REV');
      next.number++;
      next.parent =
        this.history
          .slice()
          .reverse()
          .find((s) => s.board.revision === old.revision)?.id ?? old.parent;
      fn(next);
      validate(next);
      const prior = new Map(allPanels(old).map((p) => [p.id, p]));
      for (const s of next.sequences)
        s.panels = s.panels.map((p) => {
          const o = prior.get(p.id);
          return o && JSON.stringify(o) === JSON.stringify(p) ? o : p;
        });
      this.past = [...this.past.slice(-79), old];
      this.future = [];
      this.b = next;
      this.sync();
      this.err = '';
      this.message = message;
      return true;
    } catch (e) {
      this.err = (e as Error).message;
      return false;
    }
  }
  edit(fn: (p: Panel, b: Board) => void, msg?: string) {
    const id = this.panelId;
    return this.change((b) => fn(locate(b, id).panel, b), msg);
  }
  undo(redo = false) {
    if (this.readOnly) {
      this.err = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const list = redo ? this.future : this.past;
    if (!list.length) return;
    const prev = this.b;
    this.b = list.at(-1)!;
    if (redo) {
      this.future = list.slice(0, -1);
      this.past = [...this.past, prev];
    } else {
      this.past = list.slice(0, -1);
      this.future = [...this.future, prev];
    }
    this.sync();
    this.message = redo ? 'Redid the change.' : 'Undid the change.';
    this.err = '';
  }
  open(name: string, detail = '') {
    this.playing = false;
    this.dialog = name;
    this.detail = detail;
    this.err = '';
  }
  close() {
    this.dialog = '';
    this.detail = '';
    this.err = '';
  }
  mode(v: typeof this.view) {
    this.playing = false;
    this.view = v;
  }
  seek(ms: number) {
    this.position = Math.min(this.total, Math.max(0, ms));
    const id = atTime(this.rows, this.position)?.id;
    if (id && id !== this.panelId) this.select(id, false);
  }
  step(by: number) {
    const i = this.rows.findIndex((r) => r.id === this.panelId);
    const r = this.rows[Math.max(0, Math.min(this.rows.length - 1, i + by))];
    if (r) this.select(r.id);
  }
  play() {
    if (!this.total) return;
    if (this.position >= this.total) this.seek(0);
    this.playing = !this.playing;
  }
  relocate(id: string, target: string, at: number) {
    if (this.change((b) => movePanel(b, id, target, at))) {
      this.resetFilters();
      this.select(id);
    }
  }
  panelAction(action: 'Earlier' | 'Later' | 'Duplicate' | 'Remove') {
    if (!this.panel) return;
    const id = this.panel.id;
    let next = '';
    const ok = this.change((b) => {
      const { seq, panel, index } = locate(b, id);
      if (action === 'Remove') {
        seq.panels.splice(index, 1);
        next = seq.panels[Math.min(index, seq.panels.length - 1)]?.id ?? '';
      } else if (action === 'Duplicate') {
        const p = copyPanel(b, panel, uid('SHOT'));
        seq.panels.splice(index + 1, 0, p);
        next = p.id;
      } else {
        const to = index + (action === 'Earlier' ? -1 : 1);
        if (to < 0 || to >= seq.panels.length)
          throw Error('The frame is already at this boundary.');
        movePanel(b, id, seq.id, to);
      }
    });
    if (ok) {
      if (next) this.select(next);
      this.close();
    }
  }
  seqAction(action: string, title: string) {
    const id = this.seqId;
    let next = id;
    const ok = this.change((b) => {
      if (action === 'Add') {
        if (!title.trim()) throw Error('Name the sequence.');
        next = uid('SQ');
        b.sequences.push({ id: next, title: title.trim(), sceneIds: [], panels: [] });
        return;
      }
      const s = sequence(b, id),
        i = b.sequences.indexOf(s);
      if (action === 'Rename') {
        if (!title.trim()) throw Error('Name the sequence.');
        s.title = title.trim();
      } else if (action === 'Duplicate') next = copySequence(b, id).id;
      else if (action === 'Remove') {
        b.sequences.splice(i, 1);
        next = b.sequences[0]?.id ?? '';
      } else {
        const at = i + (action === 'Earlier' ? -1 : 1);
        if (at < 0 || at >= b.sequences.length)
          throw Error('The sequence is already at this boundary.');
        b.sequences.splice(i, 1);
        b.sequences.splice(at, 0, s);
      }
    });
    if (ok) {
      this.resetFilters();
      if (next) this.selectSeq(next);
      this.close();
    }
  }
  add(title: string) {
    const id = uid('PN'),
      seqId = this.seqId;
    const ok = this.change((b) => {
      const s = sequence(b, seqId),
        p = emptyPanel(id, uid('SHOT'));
      p.title = title.trim();
      p.revision = b.revision;
      s.panels.push(p);
    });
    if (ok) {
      this.resetFilters();
      this.select(id);
      this.open('Edit frame');
    }
  }
  advanceSource(id: string, why: (typeof triggers)[number]) {
    this.sources = changeSource(this.sources, id, why, uid('SCRIPT'));
    this.playing = false;
    this.message = 'Updated the read-only fixture comparison.';
  }
  capture(note: string, approved = false) {
    if (this.readOnly) {
      this.err = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      const next = clone(this.b);
      if (approved) receipt(next, undefined, 'Working board', 'Approved snapshot', note);
      const s = snapshot(next, this.sources, note, approved);
      this.history = [...this.history, s];
      this.message = 'Captured ' + note;
      this.err = '';
      return true;
    } catch (e) {
      this.err = (e as Error).message;
      return false;
    }
  }
  restore(id: string) {
    const s = this.history.find((s) => s.id === id);
    if (!s) return;
    const outgoing = snapshot(this.b, this.sources, 'Before restoring ' + s.note);
    const ok = this.change((b) => {
      const rev = b.revision,
        num = b.number;
      Object.assign(b, clone(s.board), { revision: rev, number: num, parent: s.id });
    }, 'Restored as a new working revision.');
    if (ok) {
      this.history = [...this.history, outgoing];
      this.close();
    }
  }
  switch(key: string) {
    if (key === this.b.project) return;
    this.sessions.set(this.b.project, {
      board: this.b,
      sources: this.sources,
      history: this.history,
      past: this.past,
      future: this.future,
      packages: this.packages,
      panel: this.panelId,
      seq: this.seqId,
    });
    const old = this.sessions.get(key),
      f = old ?? fixture(key);
    this.b = f.board;
    this.sources = f.sources;
    this.history = old?.history ?? [snapshot(f.board, f.sources, 'Initial visual plan')];
    this.past = old?.past ?? [];
    this.future = old?.future ?? [];
    this.packages = old?.packages ?? [];
    this.panelId = old?.panel ?? allPanels(f.board)[0]?.id ?? '';
    this.seqId = old?.seq ?? f.board.sequences[0]?.id ?? '';
    this.marked = [];
    this.resetFilters();
    this.view = 'Board';
    this.sync();
    this.close();
    this.message = '';
  }
  importFile(file: File) {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      this.err = 'Choose a PNG, JPEG, WebP or GIF image.';
      return;
    }
    const id = uid('REF'),
      url = URL.createObjectURL(file);
    const ref: Reference = {
      id,
      title: file.name,
      kind: 'import',
      available: true,
      origin: 'Session image import',
      provenance: 'User supplied · unassessed',
    };
    if (this.change((b) => b.refs.push(ref))) {
      this.urls = { ...this.urls, [id]: url };
    } else URL.revokeObjectURL(url);
  }
  destroy() {
    this.playing = false;
    Object.values(this.urls).forEach((url) => URL.revokeObjectURL(url));
  }
}
