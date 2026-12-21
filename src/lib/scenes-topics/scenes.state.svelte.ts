import { createScenesFixtures } from './fixtures';
import { sourceEditions } from './catalog';
import {
  applyBoundary,
  approveHandoff,
  coverage,
  draftImpact,
  id,
  makeHandoff,
  matrix,
  newOpportunity,
  opportunityStale,
  overlapMs,
  pushHistory,
  reviewLink,
  topicStats,
  transitionOpportunity,
  undoHistory,
  validateData,
} from './domain';
import type {
  AdvisorRole,
  EditorialOpportunity,
  SceneBoundaryDraft,
  SceneSelection,
  SceneTopicData,
  SceneView,
  OpportunityType,
} from './models';
export type ScenesStoreInit = {
  data: SceneTopicData;
  source: (typeof sourceEditions)[number];
  scoped: true;
  readOnly?: boolean;
};
export class ScenesStore {
  readonly scoped: boolean;
  readOnly = $state(false);
  private customSource?: (typeof sourceEditions)[number];
  datasets = $state<SceneTopicData[]>([]);
  datasetId = $state('');
  data = $derived(this.datasets.find((d) => d.id === this.datasetId) ?? this.datasets[0]);
  cells = $derived(matrix(this.data));
  topicMetrics = $derived(
    new Map(this.data.topics.map((t) => [t.id, topicStats(this.data, t.id)])),
  );
  selection = $state<SceneSelection>({
    sceneId: 'ct-long-scene-4',
    topicId: '',
    conceptId: '',
    occurrenceId: '',
    opportunityId: '',
    timeMs: 246000,
  });
  mode = $state<'scenes' | 'topics' | 'both'>('both');
  zoom = $state(1);
  transitions = $state(true);
  compact = $state(false);
  sceneQuery = $state('');
  topicQuery = $state('');
  sceneTopicFilter = $state('all');
  favoritesOnly = $state(false);
  category = $state('all');
  topicSort = $state('name');
  sceneSort = $state('time');
  view = $state<SceneView>('overview');
  advisorOpen = $state(true);
  advisorRole = $state<AdvisorRole>('Content Optimizer');
  advisorTab = $state<'recommendations' | 'insights' | 'source' | 'queue' | 'activity' | 'skills'>(
    'recommendations',
  );
  dialog = $state<'boundary' | 'reference' | 'opportunity' | 'handoff' | null>(null);
  referenceId = $state('');
  handoffId = $state('');
  boundary = $state<SceneBoundaryDraft | null>(null);
  opportunityDraft = $state<{
    title: string;
    rationale: string;
    destination: EditorialOpportunity['destination'];
    basedOnRevision: number;
  } | null>(null);
  reviewReason = $state('');
  generationType = $state<OpportunityType>('explainer');
  error = $state('');
  notice = $state('');
  history = $state<SceneTopicData[]>([]);
  constructor(init?: ScenesStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.customSource = structuredClone(init.source);
      this.datasets = [structuredClone(init.data)];
      this.datasetId = init.data.id;
      this.selection = {
        sceneId: init.data.scenes[0]?.id ?? '',
        topicId: '',
        conceptId: '',
        occurrenceId: '',
        opportunityId: '',
        timeMs: init.data.scenes[0]?.startMs ?? 0,
      };
      this.advisorOpen = false;
    } else {
      this.scoped = false;
      this.datasets = createScenesFixtures();
      this.datasetId = 'ct-long';
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  addScopedScene(title: string, topicName = '', durationSeconds = 45) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      this.error = 'Enter a scene title.';
      return false;
    }
    const durMs = Math.max(5000, Math.round(durationSeconds * 1000));
    let createdId = '';
    this.change((d) => {
      const startMs = d.scenes.length ? d.scenes[d.scenes.length - 1].endMs : 0;
      const endMs = startMs + durMs;
      const num = d.scenes.length + 1;
      createdId = `${d.id}-scene-${num}`;
      d.asset.durationMs = Math.max(d.asset.durationMs, endMs);
      if (this.customSource) this.customSource.asset.durationMs = d.asset.durationMs;
      d.scenes.push({
        id: createdId,
        workspaceId: d.asset.workspaceId,
        mediaAssetId: d.asset.id,
        sourceRevision: d.asset.sourceRevision,
        title: cleanTitle,
        summary: `Project-authored scene "${cleanTitle}" (${Math.round(durMs / 1000)}s).`,
        startMs,
        endMs,
        reviewStatus: 'proposed',
        number: num,
        revision: 1,
        thumbnail: null,
        bookmarked: false,
        notes: '',
        referenceIds: [],
      });
      const cleanTopic = topicName.trim();
      if (cleanTopic) {
        let topic = d.topics.find(
          (t) => t.canonicalName.toLowerCase() === cleanTopic.toLowerCase(),
        );
        if (!topic) {
          topic = {
            id: `${d.id}-topic-${d.topics.length + 1}`,
            workspaceId: d.asset.workspaceId,
            canonicalName: cleanTopic,
            aliases: [],
            category: 'core',
            color: '#73cfc6',
          };
          d.topics.push(topic);
        }
        const occId = `${d.id}-occ-${d.occurrences.length + 1}`;
        d.occurrences.push({
          id: occId,
          topicId: topic.id,
          mediaAssetId: d.asset.id,
          startMs,
          endMs,
          modality: 'mixed',
          detectionRunId: `${d.id}-manual`,
          referenceIds: [],
          context: `${cleanTopic} in ${cleanTitle}.`,
        });
        d.links.push({
          id: `${d.id}-link-${d.links.length + 1}`,
          sceneId: createdId,
          topicId: topic.id,
          occurrenceIds: [occId],
          evidenceReferenceIds: [],
          reviewStatus: 'proposed',
          explanation: `Author-tagged topic "${cleanTopic}" for scene "${cleanTitle}".`,
          strength: 'medium',
          strengthSource: 'fixture',
          needsReview: false,
          reviewedSceneRevision: null,
        });
      }
      return d;
    }, `Added scene "${cleanTitle}" inside this project.`);
    if (createdId) this.selectScene(createdId);
    return Boolean(createdId);
  }
  get scene() {
    return this.data.scenes.find((s) => s.id === this.selection.sceneId);
  }
  get topic() {
    return this.data.topics.find((t) => t.id === this.selection.topicId);
  }
  get concept() {
    return this.data.concepts.find((c) => c.id === this.selection.conceptId);
  }
  get cell() {
    return this.cells.find(
      (c) => c.sceneId === this.selection.sceneId && c.topicId === this.selection.topicId,
    );
  }
  get link() {
    return this.data.links.find((l) => l.id === this.cell?.linkId);
  }
  get opportunity() {
    return this.data.opportunities.find((o) => o.id === this.selection.opportunityId);
  }
  get source() {
    return this.customSource ?? sourceEditions.find((s) => s.key === this.datasetId)!;
  }
  get transcriptCoverage() {
    return coverage(this.data.scenes, this.source.segments);
  }
  get sceneTopics() {
    return this.data.topics.filter((t) =>
      this.cells.some(
        (c) =>
          c.sceneId === this.selection.sceneId &&
          c.topicId === t.id &&
          c.overlapMs > 0 &&
          c.reviewStatus !== 'rejected',
      ),
    );
  }
  get relatedSceneIds() {
    if (this.selection.conceptId) return this.concept?.sceneIds ?? [];
    if (this.selection.occurrenceId) {
      const o = this.data.occurrences.find((o) => o.id === this.selection.occurrenceId);
      return o ? this.data.scenes.filter((s) => overlapMs(s, o) > 0).map((s) => s.id) : [];
    }
    return this.selection.topicId
      ? this.cells
          .filter((c) => c.topicId === this.selection.topicId && c.overlapMs > 0)
          .map((c) => c.sceneId)
      : [];
  }
  get visibleScenes() {
    return this.data.scenes
      .filter(
        (s) =>
          (!this.favoritesOnly || s.bookmarked) &&
          (!this.sceneQuery ||
            `${s.title} ${s.summary}`
              .toLocaleLowerCase()
              .includes(this.sceneQuery.toLocaleLowerCase())) &&
          (this.sceneTopicFilter === 'all' ||
            this.cells.some(
              (c) => c.sceneId === s.id && c.topicId === this.sceneTopicFilter && c.overlapMs > 0,
            )),
      )
      .toSorted((a, b) =>
        this.sceneSort === 'title' ? a.title.localeCompare(b.title) : a.startMs - b.startMs,
      );
  }
  get visibleTopics() {
    return this.data.topics
      .filter(
        (t) =>
          (this.category === 'all' || t.category === this.category) &&
          `${t.canonicalName} ${t.aliases.join(' ')}`
            .toLocaleLowerCase()
            .includes(this.topicQuery.toLocaleLowerCase()),
      )
      .toSorted((a, b) =>
        this.topicSort === 'occurrences'
          ? (this.topicMetrics.get(b.id)?.occurrences ?? 0) -
            (this.topicMetrics.get(a.id)?.occurrences ?? 0)
          : this.topicSort === 'coverage'
            ? (this.topicMetrics.get(b.id)?.coverageMs ?? 0) -
              (this.topicMetrics.get(a.id)?.coverageMs ?? 0)
            : a.canonicalName.localeCompare(b.canonicalName),
      );
  }
  get relatedOpportunities() {
    return this.data.opportunities.filter((o) => o.sourceSceneIds.includes(this.selection.sceneId));
  }
  get recommendations() {
    return this.data.recommendations.filter(
      (r) => r.role === this.advisorRole && r.sceneIds.includes(this.selection.sceneId),
    );
  }
  snapshot() {
    return $state.snapshot(this.data) as SceneTopicData;
  }
  change(fn: (d: SceneTopicData) => SceneTopicData | void, message: string) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    this.error = '';
    try {
      const before = this.snapshot(),
        copy = structuredClone(before),
        next = fn(copy) ?? copy;
      validateData(next);
      this.history = pushHistory($state.snapshot(this.history), before);
      this.datasets = this.datasets.map((d) => (d.id === this.datasetId ? next : d));
      this.notice = message;
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Could not complete this local action.';
    }
  }
  undo() {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const previous = undoHistory($state.snapshot(this.history));
    if (previous.data) {
      this.datasets = this.datasets.map((d) => (d.id === this.datasetId ? previous.data! : d));
      this.history = previous.history;
      this.boundary = null;
      this.dialog = null;
      this.notice = 'Last local change undone.';
      this.error = '';
    }
  }
  selectScene(sceneId: string, keepContext = false) {
    const s = this.data.scenes.find((s) => s.id === sceneId);
    if (!s) return;
    this.selection = {
      ...this.selection,
      sceneId,
      timeMs: s.startMs,
      ...(!keepContext ? { topicId: '', conceptId: '', occurrenceId: '' } : {}),
    };
    this.reviewReason = '';
    if (!keepContext) this.view = 'overview';
  }
  selectTopic(topicId: string) {
    this.selection = { ...this.selection, topicId, conceptId: '', occurrenceId: '' };
    if (!this.relatedSceneIds.includes(this.selection.sceneId) && this.relatedSceneIds[0])
      this.selectScene(this.relatedSceneIds[0], true);
    this.view = 'topics';
  }
  selectOccurrence(oid: string) {
    const o = this.data.occurrences.find((o) => o.id === oid);
    if (!o) return;
    this.selection = { ...this.selection, topicId: o.topicId, conceptId: '', occurrenceId: oid };
    const s = this.data.scenes.find((s) => overlapMs(s, o) > 0);
    if (s) this.selectScene(s.id, true);
    this.selection.timeMs = o.startMs;
    this.view = 'topics';
  }
  selectCell(sceneId: string, topicId: string) {
    this.selectScene(sceneId);
    this.selection.topicId = topicId;
    this.view = 'relationship';
  }
  selectConcept(cid: string) {
    const c = this.data.concepts.find((c) => c.id === cid);
    if (!c) return;
    this.selection.conceptId = cid;
    this.selection.topicId = c.topicIds[0] ?? '';
    this.selection.occurrenceId = '';
    if (!c.sceneIds.includes(this.selection.sceneId) && c.sceneIds[0])
      this.selectScene(c.sceneIds[0], true);
    this.view = 'concepts';
  }
  seek(ms: number) {
    const time = Math.max(0, Math.min(this.data.asset.durationMs, ms));
    const scene = this.data.scenes.find((s) => time >= s.startMs && time < s.endMs);
    if (scene) this.selectScene(scene.id, true);
    else this.selection.sceneId = '';
    this.selection.timeMs = time;
  }
  switchDataset(key: string) {
    if (!this.datasets.some((d) => d.id === key)) return;
    this.datasetId = key;
    this.selection = {
      sceneId: this.data.scenes[3]?.id ?? this.data.scenes[0]?.id ?? '',
      topicId: '',
      conceptId: '',
      occurrenceId: '',
      opportunityId: '',
      timeMs: this.data.scenes[3]?.startMs ?? 0,
    };
    this.sceneQuery = '';
    this.topicQuery = '';
    this.sceneTopicFilter = 'all';
    this.favoritesOnly = false;
    this.category = 'all';
    this.history = [];
    this.dialog = null;
    this.boundary = null;
    this.view = 'overview';
    this.zoom = 1;
    this.error = '';
    this.notice = '';
  }
  bookmark(sceneId: string) {
    this.change((d) => {
      const s = d.scenes.find((s) => s.id === sceneId);
      if (s) s.bookmarked = !s.bookmarked;
    }, 'Scene bookmark updated locally.');
  }
  openReference(rid: string) {
    this.referenceId = rid;
    this.dialog = 'reference';
    this.error = '';
  }
  openBoundary() {
    if (!this.scene) return;
    this.boundary = {
      sceneId: this.scene.id,
      startMs: this.scene.startMs,
      endMs: this.scene.endMs,
      basedOnRevision: this.scene.revision,
      notes: this.scene.notes,
      reason: '',
    };
    this.dialog = 'boundary';
    this.error = '';
  }
  get boundaryImpact() {
    if (!this.boundary) return null;
    try {
      return draftImpact(this.data, this.boundary);
    } catch {
      return null;
    }
  }
  saveBoundary() {
    if (!this.boundary) return;
    const draft = $state.snapshot(this.boundary);
    this.change(
      (d) => applyBoundary(d, draft),
      'Local boundary draft saved. Source media, shots, and transcript records are unchanged.',
    );
    if (!this.error) {
      this.dialog = null;
      this.view = 'history';
      this.selection.timeMs = this.scene?.startMs ?? 0;
    }
  }
  decideLink(status: 'approved' | 'rejected') {
    if (!this.link) return;
    this.change(
      (d) => reviewLink(d, this.link!.id, status, this.reviewReason),
      'Relationship review saved locally; no evidence verification was performed.',
    );
  }
  flagConcept() {
    this.change((d) => {
      const c = d.concepts.find((c) => c.id === this.selection.conceptId);
      if (c) {
        c.reviewStatus = 'ambiguous';
        d.events.push({
          id: id('event'),
          entityId: c.id,
          action: 'Concept flagged',
          rationale: 'Potential ambiguity requires editorial review.',
        });
      }
    }, 'Concept flagged for ambiguity review.');
  }
  generate(
    type: OpportunityType = this.generationType,
    sceneIds: string[] = [this.selection.sceneId],
  ) {
    this.change((d) => {
      const o = newOpportunity(d, sceneIds, type);
      d.opportunities.push(o);
      this.selection.opportunityId = o.id;
    }, 'Deterministic opportunity draft created.');
    if (!this.error) {
      this.view = 'opportunities';
      this.editOpportunity(this.selection.opportunityId);
    }
  }
  editOpportunity(oid: string) {
    this.selection.opportunityId = oid;
    const o = this.opportunity;
    if (!o) return;
    this.opportunityDraft = {
      title: o.title,
      rationale: o.rationale,
      destination: o.destination,
      basedOnRevision: o.revision,
    };
    this.dialog = 'opportunity';
    this.error = '';
  }
  saveOpportunity() {
    const patch = this.opportunityDraft;
    if (!patch) return;
    this.change((d) => {
      const o = d.opportunities.find((o) => o.id === this.selection.opportunityId);
      if (!o || o.status !== 'draft' || o.revision !== patch.basedOnRevision)
        throw new Error('Return this opportunity to draft before editing.');
      if (!patch.title.trim() || patch.rationale.trim().length < 10)
        throw new Error('Provide a title and a rationale of at least 10 characters.');
      o.title = patch.title.trim();
      o.rationale = patch.rationale.trim();
      o.destination = patch.destination;
      o.revision++;
    }, 'Opportunity draft updated.');
    if (!this.error) this.dialog = null;
  }
  transition(oid: string, status: EditorialOpportunity['status']) {
    this.change(
      (d) => transitionOpportunity(d, oid, status),
      `Opportunity moved to ${status.replace('_', ' ')}. Nothing was sent.`,
    );
    if (this.dialog === 'opportunity' && this.opportunity)
      this.opportunityDraft = {
        title: this.opportunity.title,
        rationale: this.opportunity.rationale,
        destination: this.opportunity.destination,
        basedOnRevision: this.opportunity.revision,
      };
  }
  stale(o: EditorialOpportunity) {
    return opportunityStale(this.data, o);
  }
  handoff(oid: string) {
    this.change((d) => {
      const h = makeHandoff(d, oid);
      d.handoffs.push(h);
      this.handoffId = h.id;
    }, 'Structured handoff preview prepared.');
    if (!this.error) this.dialog = 'handoff';
  }
  approvePreview() {
    this.change(
      (d) => approveHandoff(d, this.handoffId),
      'Preview approved locally. No destination module was modified.',
    );
  }
  decideRecommendation(rid: string, status: 'approved' | 'rejected' | 'dismissed') {
    this.change((d) => {
      const r = d.recommendations.find((r) => r.id === rid);
      if (!r || r.status !== 'proposed')
        throw new Error('This recommendation was already reviewed.');
      if (
        status === 'approved' &&
        Object.entries(r.sceneRevisions).some(
          ([id, v]) => d.scenes.find((s) => s.id === id)?.revision !== v,
        )
      )
        throw new Error('Source scene revision changed. Review its current context first.');
      r.status = status;
      d.events.push({
        id: id('event'),
        entityId: r.id,
        action: `Recommendation ${status}`,
        rationale: r.explanation,
      });
    }, `Simulated recommendation ${status}.`);
  }
  recommendationDraft(rid: string) {
    const r = this.data.recommendations.find((r) => r.id === rid);
    if (!r) return;
    if (
      Object.entries(r.sceneRevisions).some(
        ([id, v]) => this.data.scenes.find((s) => s.id === id)?.revision !== v,
      )
    ) {
      this.error = 'This recommendation uses an earlier scene revision.';
      return;
    }
    this.generate(r.action, r.sceneIds);
  }
}
