import { createNarrativeFixtures } from './fixtures';
import {
  clone,
  commit,
  undo,
  redo,
  orderedBeats,
  validate,
  readiness,
  makeHandoff,
} from './domain';
import type {
  Command,
  NarrativeData,
  History,
  Link,
  PromiseLink,
  Handoff,
  Proposal,
} from './models';
export type NarrativeStoreInit = {
  datasets: NarrativeData[];
  scoped: true;
  readOnly?: boolean;
};

export class NarrativeStore {
  readonly scoped: boolean;
  readOnly = $state(false);
  datasets = $state<NarrativeData[]>([]);
  datasetId = $state('');
  data = $derived(this.datasets.find((d) => d.id === this.datasetId) ?? this.datasets[0]);
  findings = $derived(validate(this.data));
  ready = $derived(readiness(this.data, this.findings));
  ordered = $derived(orderedBeats(this.data));
  selection = $state({
    beatId: '',
    threadId: '',
    linkId: '',
    anchorId: '',
    proposalId: '',
  });
  view = $state<'Overview' | 'Beats' | 'Dependencies' | 'Promise / Payoff' | 'Proposals'>(
    'Overview',
  );
  mode = $state<'Source Order' | 'Narrative Order' | 'Arc View'>('Narrative Order');
  zoom = $state(1);
  pan = $state(0);
  filter = $state('all');
  compact = $state(false);
  councilOpen = $state(true);
  inspectorOpen = $state(true);
  councilTab = $state('Recommendations');
  expanded = $state<string[]>([]);
  query = $state('');
  history = $state<History>({ past: [], future: [] });
  histories: Record<string, History> = {};
  dialog = $state<
    | 'edit'
    | 'source'
    | 'link'
    | 'promise'
    | 'proposal'
    | 'handoff'
    | 'history'
    | 'remove'
    | 'attach'
    | null
  >(null);
  beatDraft = $state<Extract<Command, { type: 'edit' }> | null>(null);
  linkDraft = $state<Link | null>(null);
  promiseDraft = $state<PromiseLink | null>(null);
  handoff = $state<Handoff | null>(null);
  note = $state('');
  error = $state('');
  notice = $state('');
  proposalTitle = $state('');
  proposalReason = $state('');
  proposalPurpose = $state('');
  attachId = $state('');
  constructor(init?: NarrativeStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.datasets = clone(init.datasets);
      const first = this.datasets[0];
      this.datasetId = first?.id ?? '';
      this.selection.beatId = first?.beats[0]?.id ?? '';
      this.expanded = first?.chapters[0] ? [first.chapters[0].id] : [];
      this.councilOpen = false;
    } else {
      this.scoped = false;
      this.datasets = createNarrativeFixtures();
      this.datasetId = 'narrative-ct';
      this.selection.beatId = 'narrative-ct-b10';
      this.expanded = ['narrative-ct-c4'];
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  get hasBeats() {
    return this.data.beats.length > 0 && this.data.chapters.length > 0;
  }
  createChapterAndBeat(
    chapterTitle: string,
    beatTitle: string,
    beatPurpose = 'Establish the grounded narrative beat.',
  ): string | null {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return null;
    }
    const cleanChapter = chapterTitle.trim() || 'Opening Chapter';
    const cleanBeat = beatTitle.trim();
    if (!cleanBeat) {
      this.error = 'Enter a beat title.';
      return null;
    }
    const prev = clone(this.data);
    const next = clone(this.data);
    const chNum = next.chapters.length + 1;
    const bNum = next.beats.length + 1;
    const chapterId = `${next.id}-c${chNum}`;
    const beatId = `${next.id}-b${bNum}`;
    next.chapters.push({
      id: chapterId,
      title: cleanChapter,
      summary: beatPurpose.trim() || 'Project chapter draft.',
      role: chNum === 1 ? 'hook' : 'explanation',
      beatIds: [beatId],
      review: 'draft',
    });
    next.chapterOrder.push(chapterId);
    next.beats.push({
      id: beatId,
      chapterId,
      title: cleanBeat,
      description: beatPurpose.trim() || 'Grounded story beat.',
      purpose: beatPurpose.trim() || 'Advance the project narrative with linked evidence.',
      role: bNum === 1 ? 'hook' : 'evidence',
      anchorIds: [],
      threadIds: next.threads[0] ? [next.threads[0].id] : [],
      durationMs: 45000,
      review: 'draft',
      revision: 1,
      factual: true,
      draft: true,
      tension: 3,
      clarity: 4,
      annotation: '',
    });
    next.revision += 1;
    next.revisions.push({
      id: `${next.id}-r${next.revision}`,
      number: next.revision,
      action: `Created chapter "${cleanChapter}" and beat "${cleanBeat}"`,
      affectedIds: [chapterId, beatId],
    });
    this.history = { past: [...this.history.past.slice(-24), prev], future: [] };
    this.replace(next);
    this.selection.beatId = beatId;
    if (!this.expanded.includes(chapterId)) this.expanded = [...this.expanded, chapterId];
    this.error = '';
    this.notice = `Created beat "${cleanBeat}" (r1) in "${cleanChapter}".`;
    return beatId;
  }
  attachResearchAnchor(
    beatId: string,
    input: {
      type: 'research_source' | 'claim';
      targetId: string;
      sourceRevision: number;
      label: string;
    },
  ): boolean {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    const targetBeat = this.data.beats.find((b) => b.id === beatId);
    if (!targetBeat) {
      this.error = 'Select a story beat first.';
      return false;
    }
    const prev = clone(this.data);
    const next = clone(this.data);
    const beat = next.beats.find((b) => b.id === beatId)!;
    let anchor = next.anchors.find(
      (a) =>
        a.workspaceId === next.workspaceId &&
        a.projectId === next.projectId &&
        a.type === input.type &&
        a.targetId === input.targetId,
    );
    if (!anchor) {
      anchor = {
        id: `${next.id}-a${next.anchors.length + 1}`,
        workspaceId: next.workspaceId,
        projectId: next.projectId,
        type: input.type,
        targetId: input.targetId,
        sourceRevision: input.sourceRevision,
        label: input.label,
      };
      next.anchors.push(anchor);
    } else {
      anchor.sourceRevision = input.sourceRevision;
      anchor.label = input.label;
    }
    if (!beat.anchorIds.includes(anchor.id)) {
      beat.anchorIds.push(anchor.id);
    }
    beat.revision += 1;
    next.revision += 1;
    next.revisions.push({
      id: `${next.id}-r${next.revision}`,
      number: next.revision,
      action: `Anchored ${input.type} ${input.targetId} (r${input.sourceRevision}) to ${beat.title}`,
      affectedIds: [beat.id, anchor.id],
    });
    this.history = { past: [...this.history.past.slice(-24), prev], future: [] };
    this.replace(next);
    this.error = '';
    this.notice = `Linked canonical Research ${input.type === 'claim' ? 'claim' : 'source'} "${input.targetId}" (r${input.sourceRevision}) to "${beat.title}" (beat r${beat.revision}).`;
    return true;
  }
  get beat() {
    return this.data.beats.find((b) => b.id === this.selection.beatId);
  }
  get chapter() {
    return this.data.chapters.find((c) => c.id === this.beat?.chapterId);
  }
  get proposal() {
    return this.data.proposals.find((p) => p.id === this.selection.proposalId);
  }
  get baseline() {
    return this.history.past[0] ?? this.data;
  }
  replace(d: NarrativeData) {
    this.datasets = this.datasets.map((v) => (v.id === d.id ? d : v));
  }
  switchDataset(id: string) {
    if (!this.datasets.some((d) => d.id === id)) return;
    this.histories[this.datasetId] = clone(this.history);
    this.datasetId = id;
    this.history = clone(this.histories[id] ?? { past: [], future: [] });
    this.selection = {
      beatId: this.data.beats[9]?.id ?? '',
      threadId: '',
      linkId: '',
      anchorId: '',
      proposalId: '',
    };
    this.expanded = this.beat ? [this.beat.chapterId] : [];
    this.dialog = null;
    this.error = '';
    this.query = '';
    this.pan = 0;
  }
  selectBeat(id: string) {
    const b = this.data.beats.find((b) => b.id === id);
    if (!b) return;
    this.selection.beatId = id;
    if (!this.expanded.includes(b.chapterId)) this.expanded.push(b.chapterId);
  }
  run(cmd: Command) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      const result = commit(this.data, this.history, cmd);
      this.replace(result.data);
      this.history = result.history;
      this.error = '';
      this.notice = `Local revision ${this.data.revision} saved. Source records preserved.`;
      if (!this.beat) this.selectBeat(this.ordered[0]?.id ?? '');
      return true;
    } catch (e) {
      this.error = (e as Error).message;
      return false;
    }
  }
  undo() {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const r = undo(this.data, this.history);
    this.replace(r.data);
    this.history = r.history;
    if (!this.beat) this.selectBeat(this.ordered[0]?.id ?? '');
    this.notice = 'Undo restored the previous local draft.';
    this.error = '';
  }
  redo() {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const r = redo(this.data, this.history);
    this.replace(r.data);
    this.history = r.history;
    if (!this.beat) this.selectBeat(this.ordered[0]?.id ?? '');
    this.notice = 'Redo restored the local edit.';
    this.error = '';
  }
  addBeat(duplicate = false) {
    if (!this.beat) return;
    if (
      this.run(
        duplicate
          ? { type: 'duplicate', id: this.beat.id }
          : { type: 'add', chapterId: this.beat.chapterId },
      )
    ) {
      this.selectBeat(this.data.beats.at(-1)!.id);
      this.editBeat();
    }
  }
  editBeat() {
    const b = this.beat;
    if (!b) return;
    this.beatDraft = {
      type: 'edit',
      id: b.id,
      title: b.title,
      role: b.role,
      description: b.description,
      purpose: b.purpose,
      durationMs: b.durationMs,
      threadIds: [...b.threadIds],
      factual: b.factual,
    };
    this.error = '';
    this.dialog = 'edit';
  }
  openSource(id: string) {
    this.selection.anchorId = id;
    this.error = '';
    this.dialog = 'source';
  }
  openLink(link?: Link) {
    this.linkDraft = link
      ? clone(link)
      : {
          id: '',
          from: this.beat?.id ?? '',
          to: this.data.beats.find((b) => b.id !== this.beat?.id)?.id ?? '',
          type: 'requires_context',
          explanation: '',
          review: 'draft',
          draft: true,
        };
    this.selection.linkId = link?.id ?? '';
    this.error = '';
    this.dialog = 'link';
  }
  openPromise(p?: PromiseLink) {
    this.promiseDraft = p
      ? clone(p)
      : {
          id: '',
          setupId: this.beat?.id ?? '',
          payoffId: null,
          description: '',
          expected: '',
          planned: '',
          status: 'proposed',
          anchorIds: [...(this.beat?.anchorIds ?? [])],
          notes: '',
          exception: '',
          setupRevision: this.beat?.revision ?? 1,
        };
    this.error = '';
    this.dialog = 'promise';
  }
  openProposal(p?: Proposal) {
    this.selection.proposalId = p?.id ?? '';
    if (p?.beatIds[0]) this.selectBeat(p.beatIds[0]);
    this.note = '';
    this.proposalTitle = this.beat?.title ?? '';
    this.proposalPurpose = this.beat?.purpose ?? '';
    this.proposalReason = '';
    this.error = '';
    this.dialog = 'proposal';
  }
  createProposal() {
    if (!this.beat || !this.proposalTitle.trim() || !this.proposalReason.trim()) {
      this.error = 'Provide a title and rationale.';
      return;
    }
    const b = this.beat;
    if (
      this.run({
        type: 'proposal',
        proposal: {
          id: '',
          role: 'Story Beat Architect',
          title: this.proposalTitle,
          rationale: this.proposalReason,
          impact: 'Edits the selected beat title and editorial purpose only.',
          beatIds: [b.id],
          chapterIds: [b.chapterId],
          anchorIds: [...b.anchorIds],
          priority: 'normal',
          origin: 'editor',
          review: 'proposed',
          baseRevision: this.data.revision,
          action: {
            type: 'edit',
            beatId: b.id,
            title: this.proposalTitle,
            purpose: this.proposalPurpose,
          },
          reviewNote: '',
        },
      })
    ) {
      this.selection.proposalId = this.data.proposals.at(-1)!.id;
    }
  }
  openHandoff(destination: Handoff['destination']) {
    this.handoff = makeHandoff(this.data, destination);
    this.dialog = 'handoff';
    this.error = '';
  }
}
