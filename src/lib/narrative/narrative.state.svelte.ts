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
export class NarrativeStore {
  datasets = $state(createNarrativeFixtures());
  datasetId = $state('narrative-ct');
  data = $derived(this.datasets.find((d) => d.id === this.datasetId)!);
  findings = $derived(validate(this.data));
  ready = $derived(readiness(this.data, this.findings));
  ordered = $derived(orderedBeats(this.data));
  selection = $state({
    beatId: 'narrative-ct-b10',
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
  expanded = $state<string[]>(['narrative-ct-c4']);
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
    const r = undo(this.data, this.history);
    this.replace(r.data);
    this.history = r.history;
    if (!this.beat) this.selectBeat(this.ordered[0]?.id ?? '');
    this.notice = 'Undo restored the previous local draft.';
    this.error = '';
  }
  redo() {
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
