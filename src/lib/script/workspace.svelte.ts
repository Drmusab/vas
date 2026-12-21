import { fixture } from './fixtures';
import {
  blocks,
  clone,
  snapshot,
  uid,
  findBlock,
  newBlock,
  type Draft,
  type Block,
  type BlockType,
  type Snapshot,
  type Source,
  type Handoff,
  type Intent,
  type Reviewed,
  type Status,
} from './models';
import { editText, seconds, warnings, validate } from './integrity';
import {
  duplicateBlock,
  duplicateSection,
  sectionFor,
  reorder,
  splitBlock,
  mergeNext,
  proposal,
  review,
} from './editing';
type Session = {
  d: Draft;
  history: Snapshot[];
  sources: Source[];
  past: Draft[];
  future: Draft[];
  handoffs: Handoff[];
  saved: number;
  section: string;
  block: string;
  selectedProposal: string;
};
export interface ScriptProjectSeed {
  workspaceId: string;
  projectId: string;
  title: string;
  brief: string;
  seriesId?: string | null;
}
function projectSeed(project: ScriptProjectSeed) {
  const draft: Draft = {
    id: 'DRAFT-1',
    documentId: JSON.stringify([project.workspaceId, project.projectId, 'script']),
    project: project.projectId,
    workspace: project.workspaceId,
    title: project.title,
    number: 1,
    label: 'Draft v1',
    parent: null,
    revision: 1,
    context: {
      format: 'Video essay',
      genre: '',
      audience: '',
      language: 'Auto',
      style: '',
      voice: '',
      objective: project.brief,
      promise: '',
      series: project.seriesId ?? '',
      structure: '',
      budget: 480,
      wpm: 145,
      rates: {},
    },
    sections: [
      {
        id: 'SEC-1',
        title: 'Opening',
        status: 'Draft',
        beats: [],
        blocks: [newBlock('SB-001', 'Narration', '')],
      },
    ],
    terms: [],
    proposals: [],
    events: [],
    comments: [],
  };
  return { draft, history: [] as Snapshot[], sources: [] as Source[] };
}
const READ_ONLY_DIALOGS = new Set([
  'Export script',
  'Revision details',
  'Source record',
  'Context inspector',
  'Sections',
  'Review history',
  'Skill descriptor',
  'Evidence links',
  'Comments',
  'Production cues',
  'Script lexicon',
]);
const blankSeed = projectSeed({ workspaceId: '', projectId: '', title: '', brief: '' });
export class ScriptWorkspace {
  readonly scoped: boolean;
  readOnly = $state(false);
  lockReason = $state('');
  initial: ReturnType<typeof fixture>;
  d = $state.raw<Draft>(blankSeed.draft);
  history = $state.raw<Snapshot[]>(blankSeed.history);
  sources = $state.raw<Source[]>(blankSeed.sources);
  past = $state.raw<Draft[]>([]);
  future = $state.raw<Draft[]>([]);
  handoffs = $state.raw<Handoff[]>([]);
  cache = new Map<string, Session>();
  saved = $state(1);
  clock = 1;
  sectionId = $state('SEC-1');
  blockId = $state('SB-001');
  editing = $state('');
  cursor = $state({ start: 0, end: 0, id: '', revision: 0 });
  selectedProposal = $state('');
  dialog = $state('');
  detail = $state('');
  error = $state('');
  message = $state('');
  query = $state('');
  kind = $state('All');
  needs = $state(false);
  focus = $state(false);
  navOpen = $state(true);
  lenses = $state({ sources: true, timing: true, cues: true, reviews: true });
  chosen = $state<string[]>([]);
  typing = '';
  constructor(project?: ScriptProjectSeed) {
    this.scoped = Boolean(project);
    this.initial = project ? projectSeed(project) : fixture('valley');
    this.d = this.initial.draft;
    this.history = this.initial.history;
    this.sources = this.initial.sources;
    this.saved = this.initial.draft.revision;
    this.clock = this.initial.draft.revision;
    this.sectionId = project ? 'SEC-1' : 'SEC-3';
    this.blockId = project ? 'SB-001' : 'SB-042';
    this.selectedProposal = project ? '' : 'RW-01';
  }
  section = $derived(this.d.sections.find((s) => s.id === this.sectionId) ?? this.d.sections[0]);
  block = $derived(
    this.section?.blocks.find((b) => b.id === this.blockId) ?? this.section?.blocks[0],
  );
  all = $derived(blocks(this.d));
  activeProposal = $derived(
    this.d.proposals.find((p) => p.id === this.selectedProposal && p.blockId === this.block?.id) ??
      this.d.proposals.findLast((p) => p.blockId === this.block?.id),
  );
  blockWarnings = $derived(this.block ? warnings(this.block, this.d, this.sources) : []);
  dirty = $derived(this.d.revision !== this.saved);
  total = $derived(this.all.reduce((sum, b) => sum + seconds(b, this.d), 0));
  isPending(b: Block) {
    return (
      ['Needs Review', 'In Review', 'Rejected'].includes(b.status) ||
      b.flags.length > 0 ||
      b.anchors.some((a) => a.state !== 'valid') ||
      b.links.some(
        (l) =>
          !this.sources.some((s) => s.id === l.target && s.available && s.revision === l.revision),
      )
    );
  }
  visible = $derived(
    this.d.sections.flatMap((s) =>
      s.blocks
        .filter(
          (b) =>
            b.id === this.editing ||
            ((this.kind === 'All' || b.type === this.kind) &&
              (!this.needs || this.isPending(b)) &&
              [
                s.title,
                b.id,
                b.text,
                b.speaker,
                ...b.links.map((r) => r.target),
                ...b.cues.map((c) => c.description),
                ...this.d.comments.filter((c) => c.target === b.id).map((c) => c.text),
              ]
                .join(' ')
                .toLowerCase()
                .includes(this.query.trim().toLowerCase())),
        )
        .map((b) => ({ s, b })),
    ),
  );
  sync() {
    if (!this.d.sections.some((s) => s.id === this.sectionId))
      this.sectionId = this.d.sections[0]?.id ?? '';
    if (!this.section?.blocks.some((b) => b.id === this.blockId))
      this.blockId = this.section?.blocks[0]?.id ?? '';
    this.chosen = this.chosen.filter((id) => this.all.some((b) => b.id === id));
  }
  select(section: string, block = '') {
    this.sectionId = section;
    this.blockId = block || this.d.sections.find((s) => s.id === section)?.blocks[0]?.id || '';
    if (this.editing !== this.blockId) this.stopEdit();
    this.error = '';
  }
  stopEdit() {
    this.editing = '';
    this.typing = '';
  }
  resetFilters() {
    this.kind = 'All';
    this.needs = false;
    this.query = '';
  }
  get range(): [number, number] | undefined {
    const c = this.cursor;
    return c.id === this.block?.id && c.revision === this.block?.textRevision && c.end > c.start
      ? [c.start, c.end]
      : undefined;
  }
  setReadOnly(locked: boolean, reason = '') {
    this.readOnly = locked;
    this.lockReason = locked ? reason : '';
    if (locked) {
      this.stopEdit();
      if (this.dialog && !READ_ONLY_DIALOGS.has(this.dialog)) {
        this.close();
      }
    }
  }
  private guardEditable(): boolean {
    if (!this.readOnly) return true;
    this.error =
      this.lockReason ||
      'This script is read-only while the project is locked. Revision history and Export remain available.';
    return false;
  }
  exportSnapshot(): { draft: Draft; history: Snapshot[]; sources: Source[] } {
    return {
      draft: clone($state.snapshot(this.d)),
      history: clone($state.snapshot(this.history)),
      sources: clone($state.snapshot(this.sources)),
    };
  }
  loadSnapshot(snapshotData: { draft: Draft; history: Snapshot[]; sources: Source[] }) {
    this.d = clone(snapshotData.draft);
    this.history = clone(snapshotData.history);
    this.sources = clone(snapshotData.sources);
    this.past = [];
    this.future = [];
    this.saved = this.d.revision;
    this.clock = Math.max(this.d.revision, ...this.history.map((item) => item.draft.revision), 1);
    this.sectionId = this.d.sections[0]?.id ?? '';
    this.blockId = this.d.sections[0]?.blocks[0]?.id ?? '';
    this.selectedProposal = '';
    this.stopEdit();
    this.sync();
  }
  checkpoint() {
    this.past = [...this.past.slice(-99), this.d];
    this.future = [];
  }
  change(fn: (d: Draft) => void, msg = 'Updated the working draft.') {
    if (!this.guardEditable()) return false;
    try {
      const next = clone(this.d);
      next.revision = ++this.clock;
      fn(next);
      this.checkpoint();
      this.d = next;
      this.typing = '';
      this.sync();
      this.message = msg;
      this.error = '';
      return true;
    } catch (e) {
      this.error = (e as Error).message;
      return false;
    }
  }
  type(id: string, text: string) {
    if (!this.guardEditable()) return;
    const section = sectionFor(this.d, id),
      old = findBlock(this.d, id);
    if (old.text === text) return;
    const b = clone(old),
      revision = ++this.clock;
    editText(this.d, b, text, revision);
    if (this.typing !== id) this.checkpoint();
    this.typing = id;
    this.future = [];
    this.d = {
      ...this.d,
      revision,
      sections: this.d.sections.map((s) =>
        s === section
          ? {
              ...s,
              status: s.status === 'Draft' ? 'Draft' : 'Needs Review',
              blocks: s.blocks.map((x) => (x === old ? b : x)),
            }
          : s,
      ),
    };
    this.error = '';
  }
  undo(redo = false) {
    if (!this.guardEditable()) return;
    const list = redo ? this.future : this.past;
    if (!list.length) return;
    const next = list.at(-1)!;
    if (redo) {
      this.past = [...this.past, this.d];
      this.future = list.slice(0, -1);
    } else {
      this.future = [...this.future, this.d];
      this.past = list.slice(0, -1);
    }
    this.d = next;
    this.stopEdit();
    this.sync();
    this.message = redo ? 'Redid the last edit.' : 'Undid the last edit.';
  }
  open(name: string, detail = '') {
    if (this.readOnly && !READ_ONLY_DIALOGS.has(name)) {
      this.guardEditable();
      return;
    }
    this.dialog = name;
    this.detail = detail;
    this.typing = '';
    this.error = '';
  }
  close() {
    this.dialog = '';
    this.detail = '';
    this.error = '';
  }
  addSection(title: string) {
    if (!title.trim()) {
      this.error = 'Enter a section title.';
      return false;
    }
    const id = uid('SEC');
    const ok = this.change((d) => {
      d.sections.push({ id, title: title.trim(), status: 'Draft', beats: [], blocks: [] });
    });
    if (ok) {
      this.resetFilters();
      this.select(id);
    }
    return ok;
  }
  addBlock(type: BlockType) {
    const section = this.section?.id,
      id = uid('SB');
    if (!section) {
      this.error = 'Add a section first.';
      return false;
    }
    const ok = this.change((d) => {
      const s = d.sections.find((s) => s.id === section)!;
      const i = s.blocks.findIndex((b) => b.id === this.block?.id);
      s.blocks.splice(i + 1, 0, newBlock(id, type));
      s.status = 'Draft';
    });
    if (ok) {
      this.resetFilters();
      this.select(section, id);
      this.editing = id;
    }
    return ok;
  }
  sectionAction(action: string, title = '') {
    const id = this.section?.id;
    if (!id) return false;
    let selected = id;
    const ok = this.change((d) => {
      const i = d.sections.findIndex((s) => s.id === id),
        s = d.sections[i];
      if (action === 'Rename') {
        if (!title.trim()) throw Error('Enter a section title.');
        s.title = title.trim();
      } else if (action === 'Duplicate') {
        const copy = duplicateSection(s);
        d.sections.splice(i + 1, 0, copy);
        selected = copy.id;
      } else if (action === 'Remove') {
        d.sections.splice(i, 1);
        selected = d.sections[Math.min(i, d.sections.length - 1)]?.id ?? '';
      } else reorder(d.sections, i, action === 'Earlier' ? -1 : 1);
    });
    if (ok) this.select(selected);
    return ok;
  }
  blockAction(action: string) {
    const id = this.block?.id;
    if (!id) return false;
    const sid = this.section!.id;
    let next = id;
    const ok = this.change((d) => {
      const s = sectionFor(d, id),
        b = findBlock(d, id),
        i = s.blocks.indexOf(b);
      if (action === 'Duplicate') {
        const v = duplicateBlock(b);
        s.blocks.splice(i + 1, 0, v);
        next = v.id;
      } else if (action === 'Remove') {
        s.blocks.splice(i, 1);
        next = s.blocks[Math.min(i, s.blocks.length - 1)]?.id ?? '';
      } else if (action === 'Split') {
        if (this.cursor.id !== id || this.cursor.revision !== b.textRevision)
          throw Error('Edit the block and place the cursor at the split point.');
        next = splitBlock(d, b, this.cursor.start, d.revision);
      } else if (action === 'Merge next') mergeNext(d, b, d.revision);
      else reorder(s.blocks, i, action === 'Earlier' ? -1 : 1);
      s.status = 'Needs Review';
    });
    if (ok) {
      this.select(sid, next);
      this.stopEdit();
    }
    return ok;
  }
  propose(intent: Intent) {
    if (!this.block) return false;
    const id = this.block.id;
    let selected = '';
    const ok = this.change((d) => {
      const p = proposal(d, findBlock(d, id), intent);
      d.proposals.push(p);
      selected = p.id;
    }, 'Created a local rewrite proposal.');
    if (ok) this.selectedProposal = selected;
    return ok;
  }
  target(d: Draft, id: string): Reviewed | undefined {
    return [
      ...d.sections,
      ...blocks(d),
      ...blocks(d).flatMap((b) => [...b.anchors, ...b.cues]),
      ...d.proposals,
    ].find((x) => x.id === id);
  }
  record(id: string, status: Status, rationale: string) {
    return this.change((d) => {
      const t = this.target(d, id);
      if (!t) throw Error('Review target is unavailable.');
      review(d, t, status, rationale, 'flags' in t ? (t as Block).flags : []);
      if (status === 'Approved' && 'flags' in t) (t as Block).flags = [];
    }, 'Recorded the editorial decision.');
  }
  saveRevision(mode: 'snapshot' | 'new' | 'restore', name: string, note: string, restoreId = '') {
    if (!this.guardEditable()) return false;
    if (!name.trim()) {
      this.error = 'Enter a revision name.';
      return false;
    }
    const original = this.history.find((s) => s.id === restoreId);
    if (mode === 'restore' && !original) {
      this.error = 'Choose an existing revision.';
      return false;
    }
    const issues = validate(this.d, this.sources, this.history);
    if (issues.length) {
      this.error = issues.join(' ');
      return false;
    }
    const saved = snapshot(
      { ...this.d, label: mode === 'snapshot' ? name.trim() : this.d.label },
      uid('SNAP'),
      note || 'Editorial checkpoint',
    );
    this.history = [...this.history, saved];
    if (mode === 'snapshot') {
      this.saved = this.d.revision;
      this.message = 'Created an immutable session snapshot.';
      return true;
    }
    const base = mode === 'restore' ? original! : saved;
    const d = clone(base.draft);
    d.id = uid('DRAFT');
    d.parent = base.id;
    d.number = Math.max(this.d.number, ...this.history.map((s) => s.draft.number)) + 1;
    d.label = name.trim();
    d.revision = ++this.clock;
    this.d = d;
    this.past = [];
    this.future = [];
    this.saved = d.revision;
    this.selectedProposal = '';
    this.stopEdit();
    this.sync();
    this.message = 'Opened a new working draft. The previous version is available in history.';
    return true;
  }
  switchProject(key: string) {
    if (this.scoped) {
      throw Error('Demo document switching is disabled inside a scoped project script.');
    }
    if (key === this.d.project) return;
    this.cache.set(this.d.project, {
      d: this.d,
      history: this.history,
      sources: this.sources,
      past: this.past,
      future: this.future,
      handoffs: this.handoffs,
      saved: this.saved,
      block: this.blockId,
      section: this.sectionId,
      selectedProposal: this.selectedProposal,
    });
    const saved = this.cache.get(key);
    const seed = saved ? null : fixture(key);
    this.d = saved?.d ?? seed!.draft;
    this.history = saved?.history ?? seed!.history;
    this.sources = saved?.sources ?? seed!.sources;
    this.past = saved?.past ?? [];
    this.future = saved?.future ?? [];
    this.handoffs = saved?.handoffs ?? [];
    this.saved = saved?.saved ?? this.d.revision;
    this.selectedProposal = saved?.selectedProposal ?? 'RW-01';
    this.chosen = [];
    this.resetFilters();
    this.select(saved?.section ?? this.d.sections[2]?.id ?? '', saved?.block ?? 'SB-042');
    this.stopEdit();
    this.sync();
    this.message = '';
  }
}
