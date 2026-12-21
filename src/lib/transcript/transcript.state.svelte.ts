import { createTranscriptFixtures } from './fixtures';
import {
  approveHandoff,
  correctSegment,
  displayText,
  makeEditProposal,
  makeHandoff,
  newId,
  reviewEdit,
  searchTranscript,
  sourceRange,
} from './domain';
import type {
  AnnotationKind,
  InspectorView,
  LanguageView,
  ProductionHandoffPreview,
  SearchHit,
  SearchKind,
  SourceRange,
  TranscriptBundle,
} from './models';

export type TranscriptStoreInit = {
  bundles: TranscriptBundle[];
  scoped: true;
  readOnly?: boolean;
};

export class TranscriptStore {
  readonly scoped: boolean;
  readOnly = $state(false);
  bundles = $state<TranscriptBundle[]>([]);
  documentId = $state('');
  selectedId = $state('');
  wordIds = $state<string[]>([]);
  wordAnchor = $state('');
  playheadMs = $state(0);
  query = $state('');
  kind = $state<SearchKind>('speech');
  speakerId = $state('all');
  fromSeconds = $state(0);
  toSeconds = $state(110);
  language = $state<LanguageView>('original');
  conceptId = $state('');
  inspector = $state<InspectorView>('council');
  inspectorOpen = $state(true);
  inspectorWidth = $state(310);
  searchOpen = $state(false);
  compact = $state(false);
  overlays = $state(true);
  timestamps = $state(true);
  wordMode = $state(false);
  proposalId = $state('');
  referenceId = $state('');
  handoffId = $state('');
  notice = $state('');
  error = $state('');
  dialog = $state<'correction' | 'comment' | 'handoff' | 'reference' | null>(null);
  undoStack = $state<TranscriptBundle[]>([]);
  constructor(init?: TranscriptStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.bundles = structuredClone(init.bundles);
      const first = this.bundles[0];
      this.documentId = first?.document.id ?? '';
      this.selectedId = first?.segments[0]?.id ?? '';
      this.playheadMs = first?.segments[0]?.startMs ?? 0;
      this.toSeconds = Math.max(10, Math.ceil((first?.asset.durationMs ?? 0) / 1000));
    } else {
      this.scoped = false;
      this.bundles = createTranscriptFixtures();
      this.documentId = 'ct-transcript';
      this.selectedId = 'ct-s3';
      this.playheadMs = 28000;
      this.toSeconds = 110;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  get hasSegments() {
    return this.bundle.segments.length > 0;
  }
  get bundle() {
    return this.bundles.find((b) => b.document.id === this.documentId) ?? this.bundles[0];
  }
  get segment() {
    return this.bundle.segments.find((s) => s.id === this.selectedId) ?? this.bundle.segments[0];
  }
  addManualSegment(speakerName: string, text: string, durationSeconds = 15) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    const cleanText = text.trim();
    const cleanSpeaker = speakerName.trim() || 'Narrator';
    if (!cleanText) {
      this.error = 'Enter transcript segment text.';
      return false;
    }
    const durMs = Math.max(3000, Math.round(durationSeconds * 1000));
    let createdId = '';
    this.change((b) => {
      let speaker = b.speakers.find((s) => s.name.toLowerCase() === cleanSpeaker.toLowerCase());
      if (!speaker) {
        speaker = {
          id: newId('spk'),
          name: cleanSpeaker,
          role: 'Project speaker',
        };
        b.speakers.push(speaker);
      }
      const startMs = b.segments.length ? b.segments[b.segments.length - 1].endMs : 0;
      const endMs = startMs + durMs;
      createdId = `${b.document.id}-s${b.segments.length + 1}`;
      const isArabic = /[\u0600-\u06FF]/.test(cleanText);
      const isLatin = /[A-Za-z]/.test(cleanText);
      const lang: 'en' | 'ar' | 'mixed' = isArabic && isLatin ? 'mixed' : isArabic ? 'ar' : 'en';
      b.segments.push({
        id: createdId,
        transcriptId: b.document.id,
        speakerId: speaker.id,
        startMs,
        endMs,
        language: lang,
        originalText: cleanText,
        correctedText: null,
        reviewStatus: 'unreviewed',
        flags: [],
      });
      const tokens = cleanText.split(/\s+/).filter(Boolean);
      const step = durMs / Math.max(1, tokens.length);
      tokens.forEach((word, index) => {
        b.words.push({
          id: `${createdId}-w${index + 1}`,
          segmentId: createdId,
          text: word,
          startMs: Math.round(startMs + index * step),
          endMs: Math.round(startMs + (index + 1) * step),
          asrConfidence: 1,
        });
      });
      b.asset.durationMs = Math.max(b.asset.durationMs, endMs);
      b.document.revision += 1;
      b.document.subtitle = `${b.segments.length} manual timed ${b.segments.length === 1 ? 'segment' : 'segments'} · session only`;
      return b;
    }, 'Added manual timed transcript segment in this project session.');
    if (createdId) {
      this.selectedId = createdId;
      this.toSeconds = Math.max(this.toSeconds, Math.ceil(this.bundle.asset.durationMs / 1000));
    }
    return Boolean(createdId);
  }
  get hits() {
    if (!this.timeFilterValid) return [];
    return searchTranscript(
      this.bundle,
      this.query,
      this.kind,
      this.speakerId,
      this.fromSeconds * 1000,
      this.toSeconds * 1000,
      this.language,
    );
  }
  get timeFilterValid() {
    return (
      Number.isFinite(this.fromSeconds) &&
      Number.isFinite(this.toSeconds) &&
      this.fromSeconds >= 0 &&
      this.toSeconds > this.fromSeconds &&
      this.toSeconds <= this.bundle.asset.durationMs / 1000
    );
  }
  get visibleSegments() {
    const ids = new Set(this.hits.map((h) => h.segmentId)),
      concept = this.bundle.concepts.find((c) => c.id === this.conceptId);
    return this.bundle.segments.filter(
      (s) => ids.has(s.id) && (!concept || concept.segmentIds.includes(s.id)),
    );
  }
  get proposal() {
    return this.bundle.proposals.find((p) => p.id === this.proposalId);
  }
  get handoff() {
    return this.bundle.handoffs.find((h) => h.id === this.handoffId);
  }
  get reviewedCount() {
    return this.bundle.segments.filter((s) => s.reviewStatus === 'reviewed').length;
  }
  plain() {
    return $state.snapshot(this.bundle) as TranscriptBundle;
  }
  run(fn: () => void) {
    this.error = '';
    try {
      fn();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'The local action could not be completed.';
    }
  }
  change(fn: (b: TranscriptBundle) => TranscriptBundle | void, notice: string) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    this.run(() => {
      const before = this.plain(),
        next = structuredClone(before),
        result = fn(next) ?? next;
      this.undoStack = [...this.undoStack.slice(-24), before];
      this.bundles = this.bundles.map((b) => (b.document.id === this.documentId ? result : b));
      this.notice = notice;
    });
  }
  undo() {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const previous = this.undoStack.at(-1);
    if (!previous) return;
    this.bundles = this.bundles.map((b) => (b.document.id === this.documentId ? previous : b));
    this.undoStack = this.undoStack.slice(0, -1);
    this.wordIds = [];
    this.notice = 'Last local change undone.';
    this.error = '';
  }
  open(view: InspectorView) {
    this.inspector = view;
    this.inspectorOpen = true;
  }
  select(id: string, time?: number) {
    const s = this.bundle.segments.find((s) => s.id === id);
    if (!s) return;
    this.selectedId = id;
    this.wordIds = [];
    this.wordAnchor = '';
    this.playheadMs = time ?? s.startMs;
  }
  selectHit(hit: SearchHit) {
    this.select(hit.segmentId, hit.startMs);
    this.wordIds = hit.wordIds;
    const views: Partial<Record<SearchKind, InspectorView>> = {
      concept: 'concepts',
      claim: 'evidence',
      quote: 'quotes',
      key_moment: 'moment',
      ocr: 'moment',
      visual_event: 'moment',
      speakers: 'details',
    };
    if (views[hit.kind]) this.open(views[hit.kind]!);
  }
  chooseWord(segmentId: string, wordId: string, extend: boolean) {
    if (this.selectedId !== segmentId) this.select(segmentId);
    const words = this.bundle.words.filter((w) => w.segmentId === segmentId),
      a = words.findIndex((w) => w.id === this.wordAnchor),
      z = words.findIndex((w) => w.id === wordId);
    if (z < 0) return;
    this.wordIds =
      extend && a >= 0
        ? words.slice(Math.min(a, z), Math.max(a, z) + 1).map((w) => w.id)
        : [wordId];
    if (!extend || a < 0) this.wordAnchor = wordId;
    this.playheadMs = words[z].startMs;
  }
  seek(ms: number) {
    this.playheadMs = Math.max(0, Math.min(this.bundle.asset.durationMs, ms));
    const s = this.bundle.segments.find((s) => ms >= s.startMs && ms < s.endMs);
    if (s && s.id !== this.selectedId) {
      this.selectedId = s.id;
      this.wordIds = [];
    }
  }
  switchDocument(id: string) {
    if (!this.bundles.some((b) => b.document.id === id)) return;
    this.documentId = id;
    this.select(this.bundle.segments[0].id);
    this.clearFilters();
    this.language = 'original';
    this.undoStack = [];
    this.proposalId = '';
    this.handoffId = '';
    this.referenceId = '';
    this.dialog = null;
    this.notice = '';
    this.error = '';
  }
  clearFilters() {
    this.query = '';
    this.kind = 'speech';
    this.speakerId = 'all';
    this.fromSeconds = 0;
    this.toSeconds = this.bundle.asset.durationMs / 1000;
    this.conceptId = '';
  }
  range() {
    return sourceRange(this.plain(), this.selectedId, this.wordIds);
  }
  annotate(type: AnnotationKind, text?: string) {
    this.change(
      (b) => {
        const range = this.range(),
          id = newId(type);
        const label = text?.trim() || range.text;
        b.annotations.push({
          id,
          segmentId: range.segmentId,
          type,
          text: label,
          startMs: range.startMs,
          endMs: range.endMs,
          sourceRevision: b.document.revision,
          needsReview: false,
          reviewStatus: 'proposed',
        });
        if (type === 'key_moment')
          b.moments.push({
            id: newId('moment'),
            segmentId: range.segmentId,
            title: label,
            annotationId: id,
            sourceRevision: b.document.revision,
          });
        if (type === 'quote')
          b.quotes.push({
            id: newId('quote'),
            transcriptId: b.document.id,
            mediaAssetId: b.asset.id,
            sourceRevision: b.document.revision,
            range,
            speakerId: this.segment.speakerId,
            needsReview: false,
          });
      },
      `Local ${type.replaceAll('_', ' ')} created.`,
    );
    if (!this.error) this.open(type === 'quote' ? 'quotes' : 'moment');
  }
  correct(text: string, reason: string, revision: number) {
    this.change(
      (b) => correctSegment(b, this.selectedId, text, reason, revision),
      'Correction saved locally. Original media and timecodes are preserved.',
    );
    if (!this.error) {
      this.wordIds = [];
      this.dialog = null;
      this.open('history');
    }
  }
  reviewSegment() {
    this.change((b) => {
      b.segments.find((s) => s.id === this.selectedId)!.reviewStatus = 'reviewed';
      b.document.status = b.segments.every((s) => s.reviewStatus === 'reviewed')
        ? 'reviewed'
        : 'draft';
    }, 'Segment reviewed locally. Evidence status is unchanged.');
  }
  updateTranslation(text: string, language: 'en' | 'ar') {
    this.change((b) => {
      if (!text.trim()) throw new Error('Translation cannot be empty.');
      const t = b.translations.find(
        (t) => t.segmentId === this.selectedId && t.language === language,
      );
      if (!t) throw new Error('This view contains original text, not a translation.');
      t.text = text.trim();
      t.revision++;
      t.sourceRevision = b.document.revision;
      t.needsReview = false;
    }, 'Mock translation revised independently of the source.');
  }
  createProposal() {
    this.change((b) => {
      const p = makeEditProposal(b, [this.range()], 'Selected source assembly');
      b.proposals.push(p);
      this.proposalId = p.id;
    }, 'Edit proposal created. Source media is unchanged.');
    if (!this.error) this.open('edit');
  }
  addToProposal() {
    this.change((b) => {
      const p = b.proposals.find((p) => p.id === this.proposalId);
      if (!p || p.status !== 'draft' || p.sourceTranscriptRevision !== b.document.revision)
        throw new Error('Choose a current draft proposal.');
      const range = this.range();
      if (p.sourceRanges.some((r) => r.startMs === range.startMs && r.endMs === range.endMs))
        throw new Error('This excerpt is already included.');
      p.sourceRanges.push(range);
    }, 'Excerpt added to the draft.');
  }
  editRanges(fn: (ranges: SourceRange[]) => void) {
    this.change((b) => {
      const p = b.proposals.find((p) => p.id === this.proposalId);
      if (!p || p.status !== 'draft') throw new Error('Only draft excerpts can change.');
      fn(p.sourceRanges);
    }, 'Draft assembly updated.');
  }
  decideProposal(status: 'approved' | 'rejected') {
    this.change(
      (b) => reviewEdit(b, this.proposalId, status),
      `Mock edit proposal ${status}. No timeline was changed.`,
    );
  }
  prepareHandoff(destination: ProductionHandoffPreview['destination']) {
    this.change((b) => {
      const p = this.proposal,
        h = makeHandoff(
          b,
          destination === 'Studio' && p ? $state.snapshot(p.sourceRanges) : [this.range()],
          destination,
          destination === 'Studio' ? p?.id : null,
        );
      b.handoffs.push(h);
      this.handoffId = h.id;
    }, 'Structured handoff preview prepared locally.');
    if (!this.error) this.dialog = 'handoff';
  }
  approvePreview() {
    this.change(
      (b) => approveHandoff(b, this.handoffId),
      'Preview approved locally; nothing sent to another module.',
    );
  }
  requestReview(claimId: string | null = null) {
    this.change((b) => {
      const claim = b.claims.find((c) => c.id === claimId);
      if (claimId && !claim) throw new Error('Choose a claim in this transcript.');
      b.reviewRequests.push({
        id: newId('review'),
        claimId,
        segmentId: claim?.segmentId ?? this.selectedId,
        sourceRevision: b.document.revision,
        reason: 'Review source context, wording, and evidence support.',
        status: 'local-preview',
      });
    }, 'Research review request preview created. Nothing was sent.');
  }
  decideRecommendation(id: string, status: 'approved' | 'rejected') {
    this.change((b) => {
      const r = b.recommendations.find((r) => r.id === id);
      if (!r || r.status !== 'proposed')
        throw new Error('This recommendation was already reviewed.');
      if (status === 'approved' && r.sourceRevision !== b.document.revision)
        throw new Error(
          'Recommendation uses an earlier revision. Review the current source first.',
        );
      r.status = status;
    }, `Simulated recommendation ${status}.`);
  }
  useRecommendation(id: string) {
    const r = this.bundle.recommendations.find((r) => r.id === id);
    if (!r || r.status !== 'approved') return;
    if (r.sourceRevision !== this.bundle.document.revision) {
      this.error = 'This recommendation uses an earlier source revision.';
      return;
    }
    this.select(r.segmentId);
    if (r.action === 'edit') this.createProposal();
    else if (r.action === 'review_request') {
      this.requestReview(this.bundle.claims.find((c) => c.segmentId === r.segmentId)?.id ?? null);
      this.open('evidence');
    } else this.annotate(r.action, r.title);
  }
  chooseConcept(id: string) {
    this.conceptId = id;
    this.query = '';
    this.kind = 'speech';
    this.speakerId = 'all';
    this.fromSeconds = 0;
    this.toSeconds = this.bundle.asset.durationMs / 1000;
    const c = this.bundle.concepts.find((c) => c.id === id);
    if (c) this.select(c.segmentIds[0]);
    this.open('concepts');
  }
  text(id: string) {
    return displayText(
      this.bundle,
      this.bundle.segments.find((s) => s.id === id)!,
      this.language,
    );
  }
}
