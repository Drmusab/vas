import type { ResearchState } from '../research/models';
import { createSeriesFixtures } from './fixtures';
import { MockSeriesResearchAdapter, RegistrySeriesSkillCatalog } from './services';
import {
  assessEpisode,
  createSeasonValidationContext,
  evaluateViewerEntry,
  validateDependencyCandidate,
} from './validators';
import {
  entityFor,
  makeProposal,
  approveProposal,
  rejectProposal,
  applyProposal,
  inspectProposalFreshness,
  restoreAsProposal,
  reorderEpisodes,
  previewReorderImpact,
  transitionEpisode,
  unlockEpisode,
  previewChangeImpact,
  prepareSeriesHandoff,
  handoffIssues,
  isStoredSeriesState,
} from './domain';
import type {
  ArcBeat,
  CanonEntry,
  ChangeImpact,
  EpisodeLinkType,
  EpisodeWorkflowStatus,
  ResearchReference,
  SeriesEntityKind,
  SeriesPatch,
  SeriesState,
  SeriesView,
  SetupPayoffLink,
} from './models';

export interface DraftChangePreview {
  kind: SeriesEntityKind;
  targetId: string;
  baseRevision: number;
  changes: SeriesPatch;
  summary: string;
  rationale: string;
  actor: string;
  impact: ChangeImpact;
  originView: SeriesView;
}

export interface ReturnToDraftState {
  label: string;
  view: SeriesView;
  seriesId: string;
  seasonId: string;
  proposalId?: string;
  impactId?: string;
  hasDraftPreview?: boolean;
}

export const SERIES_CONTEXT = Symbol('vas-series-context');
const storageKey = 'vas-series-studio-v3.1';
const id = () => crypto.randomUUID();
const at = () => new Date().toISOString();
export type SeriesStoreInit =
  | 'vas-workspace'
  | 'medical-media'
  | {
      initialState: SeriesState;
      sessionOnly: true;
      researchProvider?: () => ResearchState;
    };

export class SeriesStore {
  private readonly workspaceId: string;
  private readonly key: string | null;
  readonly sessionOnly: boolean;
  data = $state<SeriesState>() as SeriesState;
  seriesId = $state('');
  seasonId = $state('');
  selectedEpisodeId = $state('');
  selectedCanonId = $state('');
  selectedThreadId = $state('');
  selectedBeatId = $state('');
  selectedProposalId = $state('');
  selectedReferenceId = $state('');
  selectedHandoffId = $state('');
  selectedImpactId = $state('');
  draftPreview = $state<DraftChangePreview | null>(null);
  returnToDraft = $state<ReturnToDraftState | null>(null);
  deepLinkNotice = $state('');
  invalidEpisodeRequested = $state('');
  viewerEntryMode = $state<'first-visit' | 'in-order' | 'custom'>('first-visit');
  viewerEntryCustomIds = $state<string[]>([]);
  recapDrafts = $state<Record<string, string>>({});
  reorderDraftIds = $state<string[] | null>(null);
  density = $state<'comfortable' | 'compact'>('comfortable');
  view = $state<SeriesView>('builder');
  notice = $state('');
  storageAvailable = $state(true);
  private savingEnabled = true;
  private validationEpoch = $state(0);
  readonly researchAdapter: MockSeriesResearchAdapter;
  readonly skillCatalog = new RegistrySeriesSkillCatalog();
  research = $state.raw<ReturnType<MockSeriesResearchAdapter['load']>>() as ReturnType<
    MockSeriesResearchAdapter['load']
  >;
  private readonly validationContext = $derived.by(() => {
    void this.validationEpoch;
    return createSeasonValidationContext(this.data, this.research, this.seasonId);
  });
  onNavigate: (view: SeriesView) => void = () => {};
  constructor(init: SeriesStoreInit = 'vas-workspace') {
    if (typeof init === 'string') {
      this.workspaceId = init;
      this.sessionOnly = false;
      this.key = init === 'medical-media' ? `${storageKey}-${init}` : storageKey;
      this.data = createSeriesFixtures(init);
      this.researchAdapter = new MockSeriesResearchAdapter(undefined, init);
    } else {
      this.workspaceId = init.initialState.workspace.id;
      this.sessionOnly = true;
      this.key = null;
      this.savingEnabled = false;
      this.storageAvailable = false;
      this.data = structuredClone(init.initialState);
      this.researchAdapter = new MockSeriesResearchAdapter(
        init.researchProvider,
        this.workspaceId,
        this.data.workspace.name,
      );
    }
    this.seriesId = this.data.series[0]?.id ?? '';
    this.seasonId = this.data.seasons.find((x) => x.seriesId === this.seriesId)?.id ?? '';
    this.selectedEpisodeId = this.data.episodes.find((x) => x.seasonId === this.seasonId)?.id ?? '';
    this.selectedCanonId = this.data.canon.find((x) => x.seriesId === this.seriesId)?.id ?? '';
    this.selectedThreadId = this.data.threads.find((x) => x.seasonId === this.seasonId)?.id ?? '';
    this.research = this.researchAdapter.load();
  }
  get hasSeries(): boolean {
    return this.data.series.length > 0 && Boolean(this.activeSeries) && Boolean(this.activeSeason);
  }
  get activeSeries() {
    return this.data.series.find((x) => x.id === this.seriesId);
  }
  get activeSeason() {
    return this.data.seasons.find((x) => x.id === this.seasonId);
  }
  get series() {
    return this.data.series.find((x) => x.id === this.seriesId)!;
  }
  get season() {
    return this.data.seasons.find((x) => x.id === this.seasonId)!;
  }
  get seasons() {
    return this.data.seasons
      .filter((x) => x.seriesId === this.seriesId)
      .toSorted((a, b) => a.order - b.order);
  }
  get episodes() {
    return this.data.episodes
      .filter((x) => x.seasonId === this.seasonId)
      .toSorted((a, b) => a.order - b.order);
  }
  get selectedEpisode() {
    return this.episodes.find((x) => x.id === this.selectedEpisodeId);
  }
  get blueprint() {
    return this.data.blueprints.find((x) => x.seriesId === this.seriesId)!;
  }
  get audience() {
    return this.data.audiences.find((x) => x.seriesId === this.seriesId)!;
  }
  get promise() {
    return this.data.promises.find((x) => x.seriesId === this.seriesId)!;
  }
  get bible() {
    return this.data.bibles.find((x) => x.seriesId === this.seriesId)!;
  }
  get entries() {
    return this.data.canon.filter((x) => x.seriesId === this.seriesId);
  }
  get selectedCanon() {
    return this.entries.find((x) => x.id === this.selectedCanonId);
  }
  get editorialRules() {
    return this.data.editorialRules.filter((x) => x.seriesId === this.seriesId);
  }
  get visualRules() {
    return this.data.visualRules.filter((x) => x.seriesId === this.seriesId);
  }
  get references() {
    return this.data.researchReferences.filter((x) => x.seriesId === this.seriesId);
  }
  get dependencies() {
    return this.data.dependencies.filter((x) => x.seasonId === this.seasonId);
  }
  get threads() {
    return this.data.threads.filter((x) => x.seasonId === this.seasonId);
  }
  get selectedThread() {
    return this.threads.find((x) => x.id === this.selectedThreadId);
  }
  get arcBeats() {
    const ids = new Set(this.threads.map((x) => x.id));
    return this.data.arcBeats.filter((x) => ids.has(x.threadId));
  }
  get selectedBeat() {
    return this.arcBeats.find((x) => x.id === this.selectedBeatId);
  }
  get episodeBeats() {
    const ids = new Set(this.episodes.map((x) => x.id));
    return this.data.episodeBeats.filter((x) => ids.has(x.episodeId));
  }
  get setups() {
    return this.data.setups.filter((x) => x.seasonId === this.seasonId);
  }
  get issues() {
    return this.validationContext.issues;
  }
  get reorderPreview() {
    if (!this.reorderDraftIds) return null;
    return previewReorderImpact(this.data, this.seasonId, this.reorderDraftIds, this.research);
  }
  viewerEntryFor(episodeId: string) {
    return evaluateViewerEntry(
      this.data,
      episodeId,
      this.viewerEntryMode,
      this.viewerEntryCustomIds,
      this.research,
      this.validationContext,
    );
  }
  proposalFreshness(proposalId: string) {
    const p = this.proposals.find((x) => x.id === proposalId);
    if (!p) return null;
    void this.validationEpoch;
    return inspectProposalFreshness(this.data, p, this.research);
  }
  get proposals() {
    return this.data.proposals.filter((x) => x.seriesId === this.seriesId);
  }
  get revisions() {
    return this.data.revisions.filter((x) => x.seriesId === this.seriesId);
  }
  get impacts() {
    return this.data.impacts.filter((x) => x.seriesId === this.seriesId);
  }
  get handoffs() {
    return this.data.handoffs.filter((x) => x.seriesId === this.seriesId);
  }
  get agents() {
    return this.data.agents;
  }
  get assignments() {
    return this.data.skillAssignments;
  }
  get recommendations() {
    return this.data.agentProposals.filter((x) => x.seriesId === this.seriesId);
  }
  get activity() {
    return this.data.events
      .filter((x) => x.seriesId === this.seriesId)
      .toSorted((a, b) => b.sequence - a.sequence);
  }
  get agentRuns() {
    return this.data.agentRuns.filter((x) => x.seriesId === this.seriesId);
  }
  navigate(view: SeriesView) {
    this.onNavigate(view);
  }
  notify(text: string) {
    this.notice = text;
  }
  private event(type: SeriesState['events'][number]['type'], entityId: string, message: string) {
    this.data.events = [
      ...this.data.events,
      {
        id: id(),
        seriesId: this.seriesId,
        sequence: Math.max(0, ...this.data.events.map((x) => x.sequence)) + 1,
        at: at(),
        type,
        entityId,
        message,
        simulated: true,
      },
    ];
  }
  private perform(action: () => SeriesState, message: string) {
    try {
      this.data = action();
      this.validationEpoch++;
      this.notify(message);
      return true;
    } catch (e) {
      this.notify(e instanceof Error ? e.message : 'The change could not be applied.');
      return false;
    }
  }
  private clearTransientDrafts() {
    this.draftPreview = null;
    this.returnToDraft = null;
    this.reorderDraftIds = null;
    this.viewerEntryMode = 'first-visit';
    this.viewerEntryCustomIds = [];
    this.recapDrafts = {};
    this.deepLinkNotice = '';
    this.invalidEpisodeRequested = '';
  }
  selectSeries(value: string) {
    if (!this.data.series.some((x) => x.id === value)) return;
    this.seriesId = value;
    const firstSeason = this.seasons[0];
    if (firstSeason) {
      this.selectSeason(firstSeason.id);
    } else {
      this.seasonId = '';
      this.selectedEpisodeId = '';
      this.selectedThreadId = '';
    }
    this.selectedCanonId = this.entries[0]?.id ?? '';
    this.selectedProposalId = '';
    this.selectedReferenceId = '';
    this.selectedHandoffId = '';
    this.selectedImpactId = '';
    this.clearTransientDrafts();
    this.validationEpoch++;
  }
  selectSeason(value: string) {
    if (!this.seasons.some((x) => x.id === value)) return;
    this.seasonId = value;
    this.selectedEpisodeId = this.episodes[0]?.id ?? '';
    this.selectedThreadId = this.threads[0]?.id ?? '';
    this.selectedBeatId = '';
    this.selectedProposalId = '';
    this.selectedImpactId = '';
    this.selectedHandoffId = '';
    this.draftPreview = null;
    this.reorderDraftIds = null;
    this.viewerEntryCustomIds = [];
    this.recapDrafts = {};
    this.invalidEpisodeRequested = '';
    this.validationEpoch++;
  }
  selectEpisode(value: string) {
    const e = this.data.episodes.find((x) => x.id === value && x.seriesId === this.seriesId);
    if (e) {
      if (e.seasonId !== this.seasonId) this.selectSeason(e.seasonId);
      this.selectedEpisodeId = value;
      this.invalidEpisodeRequested = '';
      this.deepLinkNotice = '';
      this.viewerEntryCustomIds = [];
    }
  }
  clearInvalidEpisode(requestedId: string, reason: string) {
    this.selectedEpisodeId = '';
    this.invalidEpisodeRequested = requestedId;
    this.deepLinkNotice = reason;
  }
  selectCanon(value: string) {
    if (this.entries.some((x) => x.id === value)) this.selectedCanonId = value;
  }
  selectThread(value: string) {
    if (this.threads.some((x) => x.id === value)) this.selectedThreadId = value;
  }
  selectBeat(value: string) {
    const beat = this.arcBeats.find((x) => x.id === value);
    if (beat) {
      this.selectedBeatId = value;
      this.selectThread(beat.threadId);
      this.selectEpisode(beat.episodeId);
    }
  }
  assessment(value: string) {
    const ep = this.data.episodes.find((x) => x.id === value);
    if (ep && ep.seasonId === this.seasonId) {
      return this.validationContext.assess(value);
    }
    return assessEpisode(this.data, value, this.research);
  }
  inspectReference(value: string) {
    if (this.references.some((x) => x.id === value)) this.selectedReferenceId = value;
  }
  inspectResearch(value: string) {
    this.inspectReference(value);
  }
  refreshResearch() {
    this.researchAdapter.refresh();
    this.research = this.researchAdapter.load();
    this.validationEpoch++;
    this.notify(
      'Read-only Research references refreshed. Review flags derive from current versions; editorial content is preserved.',
    );
  }
  openProposal(value: string) {
    if (this.proposals.some((x) => x.id === value)) {
      this.draftPreview = null;
      this.selectedImpactId = '';
      this.selectedProposalId = value;
    }
  }
  stageDraftPreview(
    kind: SeriesEntityKind,
    targetId: string,
    patch: SeriesPatch,
    summary: string,
    rationale = 'Editor-proposed local change',
    actor = 'local-editor',
  ) {
    try {
      const entity = entityFor(this.data, kind, targetId);
      if (!entity || ('seriesId' in entity ? entity.seriesId : entity.id) !== this.seriesId)
        throw new Error('Choose a record in the active series.');
      const candidate = makeProposal(
        $state.snapshot(this.data),
        kind,
        targetId,
        patch,
        summary,
        actor,
        this.research,
      );
      this.draftPreview = {
        kind,
        targetId,
        baseRevision: candidate.baseRevision,
        changes: candidate.changes,
        summary: candidate.summary,
        rationale,
        actor,
        impact: candidate.impact,
        originView: this.view,
      };
      this.selectedProposalId = '';
      this.selectedImpactId = '';
      return true;
    } catch (e) {
      this.notify(e instanceof Error ? e.message : 'Change preview unavailable.');
      return false;
    }
  }
  cancelDraftPreview() {
    this.draftPreview = null;
    if (this.returnToDraft?.hasDraftPreview) this.returnToDraft = null;
  }
  submitDraftPreview() {
    if (!this.draftPreview) return null;
    const { kind, targetId, changes, summary, rationale, actor } = this.draftPreview;
    const proposalId = this.proposeEdit(kind, targetId, changes, summary, rationale, actor);
    if (proposalId) {
      this.draftPreview = null;
      if (this.returnToDraft?.hasDraftPreview) {
        this.returnToDraft = {
          ...this.returnToDraft,
          hasDraftPreview: false,
          proposalId,
        };
      }
    }
    return proposalId;
  }
  jumpFromPreview(
    target: { kind: 'episode' | 'canon' | 'thread'; id: string },
    contextLabel: string,
  ) {
    this.returnToDraft = {
      label: contextLabel,
      view: this.view,
      seriesId: this.seriesId,
      seasonId: this.seasonId,
      proposalId: this.selectedProposalId || undefined,
      impactId: this.selectedImpactId || undefined,
      hasDraftPreview: Boolean(this.draftPreview),
    };
    this.selectedProposalId = '';
    this.selectedImpactId = '';
    if (target.kind === 'episode') {
      this.selectEpisode(target.id);
      this.navigate('episodes');
    } else if (target.kind === 'canon') {
      this.selectCanon(target.id);
      this.navigate('bible');
    } else {
      this.selectThread(target.id);
      this.navigate('arc-timeline');
    }
  }
  restoreReturnToDraft() {
    const saved = this.returnToDraft;
    if (!saved) return;
    if (saved.seriesId !== this.seriesId) this.selectSeries(saved.seriesId);
    if (saved.seasonId !== this.seasonId && this.seasons.some((s) => s.id === saved.seasonId)) {
      this.selectSeason(saved.seasonId);
    }
    this.navigate(saved.view);
    if (saved.proposalId && this.proposals.some((p) => p.id === saved.proposalId)) {
      this.selectedProposalId = saved.proposalId;
    } else if (saved.impactId && this.impacts.some((i) => i.id === saved.impactId)) {
      this.selectedImpactId = saved.impactId;
    }
    this.returnToDraft = null;
  }
  proposeEdit(
    kind: SeriesEntityKind,
    targetId: string,
    patch: SeriesPatch,
    summary: string,
    rationale = 'Editor-proposed local change',
    actor = 'local-editor',
  ) {
    try {
      const entity = entityFor(this.data, kind, targetId);
      if (!entity || ('seriesId' in entity ? entity.seriesId : entity.id) !== this.seriesId)
        throw new Error('Choose a record in the active series.');
      const proposal = {
        ...makeProposal(
          $state.snapshot(this.data),
          kind,
          targetId,
          patch,
          summary,
          actor,
          this.research,
        ),
        rationale,
      };
      this.data.proposals = [...this.data.proposals, proposal];
      this.data.impacts = [...this.data.impacts, proposal.impact];
      this.event('proposed', targetId, summary);
      this.selectedProposalId = proposal.id;
      this.validationEpoch++;
      return proposal.id;
    } catch (e) {
      this.notify(e instanceof Error ? e.message : 'Proposal unavailable.');
      return null;
    }
  }
  reproposeFresh(proposalId: string) {
    const old = this.proposals.find((p) => p.id === proposalId);
    if (!old) return null;
    return this.proposeEdit(
      old.targetKind,
      old.targetId,
      old.changes,
      old.summary,
      `${old.rationale} (Fresh review against current state and Research versions)`,
      old.actor,
    );
  }
  reviewProposal(value: string, decision: 'approved' | 'rejected') {
    if (!this.proposals.some((x) => x.id === value)) return;
    return this.perform(
      () =>
        decision === 'approved'
          ? approveProposal($state.snapshot(this.data), value, this.research)
          : rejectProposal($state.snapshot(this.data), value),
      `Proposal ${decision}. Apply is a separate explicit action.`,
    );
  }
  applyProposal(value: string) {
    if (!this.proposals.some((x) => x.id === value)) return;
    const ok = this.perform(
      () => applyProposal($state.snapshot(this.data), value, this.research),
      'Reviewed change applied as a new revision; dependent content is flagged for review.',
    );
    if (ok && this.returnToDraft?.proposalId === value) this.returnToDraft = null;
    return ok;
  }
  restoreRevision(value: string) {
    if (!this.revisions.some((x) => x.id === value)) return;
    try {
      const p = restoreAsProposal($state.snapshot(this.data), value, this.research);
      this.data.proposals = [...this.data.proposals, p];
      this.data.impacts = [...this.data.impacts, p.impact];
      this.selectedProposalId = p.id;
      this.event('proposed', p.targetId, 'Restore historical content as a new revision');
      this.validationEpoch++;
    } catch (e) {
      this.notify(e instanceof Error ? e.message : 'Restore unavailable.');
    }
  }
  previewImpact(kind: SeriesEntityKind, value: string) {
    const entity = entityFor(this.data, kind, value);
    if (!entity || ('seriesId' in entity ? entity.seriesId : entity.id) !== this.seriesId) return;
    const impact = previewChangeImpact(this.data, kind, value, this.research);
    this.data.impacts = [...this.data.impacts, impact];
    this.selectedProposalId = '';
    this.draftPreview = null;
    this.selectedImpactId = impact.id;
  }
  stageReorder(nextIds: string[]) {
    const currentIds = this.episodes.map((x) => x.id);
    if (JSON.stringify(nextIds) === JSON.stringify(currentIds)) {
      this.reorderDraftIds = null;
      return;
    }
    this.reorderDraftIds = [...nextIds];
  }
  stageMoveEpisode(value: string, delta: number) {
    const ids = [...(this.reorderDraftIds ?? this.episodes.map((x) => x.id))];
    const from = ids.indexOf(value),
      to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    this.stageReorder(ids);
  }
  cancelReorder() {
    this.reorderDraftIds = null;
  }
  confirmReorder() {
    if (!this.reorderDraftIds) return false;
    const nextIds = [...this.reorderDraftIds];
    const ok = this.perform(
      () => reorderEpisodes($state.snapshot(this.data), this.seasonId, nextIds),
      'Episode order updated with stable IDs. Dependency and payoff order were rechecked.',
    );
    if (ok) this.reorderDraftIds = null;
    return ok;
  }
  proposeDraftSetupAnswer(
    setupLinkId: string,
    targetEpisodeId: string,
    beatTitle: string,
    beatDescription: string,
  ) {
    const link = this.setups.find((s) => s.id === setupLinkId);
    const ep = this.episodes.find((e) => e.id === targetEpisodeId);
    if (!link || !ep) {
      this.notify('Choose an active open setup and destination episode in this season.');
      return null;
    }
    if (ep.status === 'locked') {
      this.notify('Unlock the destination episode before proposing a candidate payoff beat.');
      return null;
    }
    const existingBeat = this.arcBeats.find(
      (b) =>
        b.threadId === link.threadId &&
        b.episodeId === targetEpisodeId &&
        ['payoff', 'resolution'].includes(b.type) &&
        b.title.trim().toLowerCase() === beatTitle.trim().toLowerCase(),
    );
    const beatId =
      existingBeat?.id ??
      this.addArcBeat({
        threadId: link.threadId,
        episodeId: targetEpisodeId,
        title: beatTitle,
        type: 'resolution',
        description: beatDescription,
        researchReferenceIds: [],
      });
    if (!beatId) return null;
    this.selectBeat(beatId);
    return this.proposeEdit(
      'setup',
      link.id,
      {
        payoffBeatId: beatId,
        status: 'open',
        reviewStatus: 'pending',
        reviewRationale:
          'Candidate resolution beat linked as a draft; thread stays unresolved until beat approval and link review are complete.',
      },
      `Link draft resolution beat to ${link.promise}`,
      'Proposed candidate answer remains a draft until both the beat approval and setup/payoff review are approved.',
    );
  }
  checkContinuity() {
    this.event(
      'review',
      this.seasonId,
      `Continuity check: ${this.issues.length} explainable findings`,
    );
    this.notify(
      `Continuity checked: ${this.issues.filter((x) => x.severity === 'blocking').length} blocking issues; ${this.issues.filter((x) => x.severity !== 'blocking').length} review recommendations or warnings.`,
    );
  }
  moveEpisode(value: string, delta: number) {
    const ids = this.episodes.map((x) => x.id),
      from = ids.indexOf(value),
      to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    this.perform(
      () => reorderEpisodes($state.snapshot(this.data), this.seasonId, ids),
      'Episode order updated with stable IDs. Dependency and payoff order were rechecked.',
    );
    this.previewImpact('episode', value);
  }
  transitionEpisode(value: string, status: EpisodeWorkflowStatus) {
    if (!this.episodes.some((x) => x.id === value)) return;
    this.perform(
      () => transitionEpisode($state.snapshot(this.data), value, status, this.research),
      'Episode workflow updated after checking readiness.',
    );
  }
  unlockEpisode(value: string, rationale: string) {
    if (!this.episodes.some((x) => x.id === value)) return;
    this.perform(
      () => unlockEpisode($state.snapshot(this.data), value, rationale),
      'Episode explicitly unlocked as a new revision for editorial review.',
    );
  }
  createSeason(title: string, objective = 'Define this season’s editorial objective.') {
    if (!this.seriesId) return this.notify('Create a series first.');
    if (!title.trim()) return this.notify('Name the season.');
    const value = id();
    this.data.seasons = [
      ...this.data.seasons,
      {
        id: value,
        seriesId: this.seriesId,
        title: title.trim(),
        objective,
        order: this.seasons.length + 1,
        status: 'draft',
        revision: 1,
      },
    ];
    this.event('created', value, 'Created a draft season');
    this.selectSeason(value);
  }
  createSeries(title: string, domain = 'General') {
    if (!title.trim()) return this.notify('Name the series.');
    const value = id(),
      seasonId = id(),
      audienceId = id(),
      promiseId = id();
    this.data.series = [
      ...this.data.series,
      {
        id: value,
        workspaceId: this.data.workspace.id,
        title: title.trim(),
        description: 'Draft series concept',
        category: 'Educational',
        domain,
        format: 'Documentary',
        language: 'English',
        platforms: ['Video'],
        tags: [],
        image: -1,
        status: 'draft',
        revision: 1,
      },
    ];
    this.data.seasons = [
      ...this.data.seasons,
      {
        id: seasonId,
        seriesId: value,
        title: 'Season 1',
        order: 1,
        objective: 'Define the season objective.',
        status: 'draft',
        revision: 1,
      },
    ];
    this.data.audiences = [
      ...this.data.audiences,
      {
        id: audienceId,
        seriesId: value,
        profile: 'Define the audience',
        priorKnowledge: 'Beginner',
        needs: 'Identify audience needs',
        outcomes: [],
        expectations: 'Define content expectations',
        revision: 1,
      },
    ];
    this.data.promises = [
      ...this.data.promises,
      {
        id: promiseId,
        seriesId: value,
        text: 'Define the viewer promise',
        audienceLevel: 'beginner',
        status: 'draft',
        revision: 1,
      },
    ];
    this.data.blueprints = [
      ...this.data.blueprints,
      {
        id: id(),
        seriesId: value,
        premise: 'Define the central question or tension.',
        valueProposition: 'Define the distinct value.',
        audienceId,
        promiseId,
        includedTopics: [],
        excludedTopics: [],
        depth: 'Introductory',
        boundaries: 'Define scope boundaries.',
        researchRequirements: 'Link required claims to located evidence.',
        editorialConstraints: 'Editorial review required.',
        revision: 1,
      },
    ];
    this.data.bibles = [
      ...this.data.bibles,
      {
        id: id(),
        seriesId: value,
        title: 'Series Bible',
        overview: 'Draft editorial canon',
        revision: 1,
      },
    ];
    this.selectSeries(value);
    this.event('created', value, 'Created a draft series and first season');
    this.notify('Draft series created. Define its blueprint, promise and evidence requirements.');
    return value;
  }
  createEpisode(title: string) {
    if (!this.seriesId || !this.seasonId) return this.notify('Create a series and season first.');
    if (!title.trim()) return this.notify('Name the episode.');
    const value = id();
    this.data.episodes = [
      ...this.data.episodes,
      {
        id: value,
        seriesId: this.seriesId,
        seasonId: this.seasonId,
        order: this.episodes.length + 1,
        title: title.trim(),
        centralQuestion: '',
        viewerPromise: '',
        objective: '',
        takeaway: '',
        viewerSuccessCriterion: '',
        narrativeFunction: '',
        audienceLevel: this.promise?.audienceLevel ?? 'beginner',
        format: this.activeSeries?.format ?? 'Documentary',
        estimatedDurationMinutes: 12,
        status: 'idea',
        opening: '',
        topics: [],
        examples: [],
        resolution: '',
        nextConnection: '',
        researchReferenceIds: [],
        canonEntryIds: [],
        narrativeThreadIds: [],
        requiredClaimIds: [],
        evidenceReview: 'pending',
        editorialApproval: 'pending',
        blockingWaiver: '',
        releaseDate: '',
        revision: 1,
        needsReview: false,
      },
    ];
    this.selectedEpisodeId = value;
    this.event('created', value, 'Created a draft episode');
    this.notify('Draft episode added. Complete its plan before requesting readiness.');
    return value;
  }
  addCanon(fields: Omit<CanonEntry, 'id' | 'seriesId' | 'revision' | 'needsReview'>) {
    if (!fields.title.trim() || !fields.definition.trim())
      return this.notify('Canon title and definition are required.');
    if (
      fields.episodeIds.some(
        (x) => !this.data.episodes.some((e) => e.id === x && e.seriesId === this.seriesId),
      ) ||
      fields.linkedConceptIds.some((x) => !this.entries.some((e) => e.id === x)) ||
      fields.researchReferenceIds.some((x) => !this.references.some((r) => r.id === x))
    )
      return this.notify('Canon links must belong to this series.');
    const value = id();
    this.data.canon = [
      ...this.data.canon,
      {
        ...fields,
        id: value,
        seriesId: this.seriesId,
        approval: 'draft',
        revision: 1,
        needsReview: false,
      },
    ];
    this.selectedCanonId = value;
    this.event('created', value, 'Created draft canon entry');
    return value;
  }
  addThread(fields: { title: string; description: string; category: string }) {
    if (!fields.title.trim()) return this.notify('Name the thread.');
    const value = id();
    this.data.threads = [
      ...this.data.threads,
      {
        ...fields,
        id: value,
        seriesId: this.seriesId,
        seasonId: this.seasonId,
        status: 'draft',
        color: '#91b0cf',
        revision: 1,
      },
    ];
    this.selectedThreadId = value;
    this.event('created', value, 'Created narrative thread');
    return value;
  }
  addArcBeat(
    fields: Pick<
      ArcBeat,
      'threadId' | 'episodeId' | 'title' | 'type' | 'description' | 'researchReferenceIds'
    >,
  ) {
    if (this.episodes.some((e) => e.id === fields.episodeId && e.status === 'locked'))
      return this.notify('Unlock the episode before adding narrative content.');
    if (
      !fields.title.trim() ||
      !this.threads.some((t) => t.id === fields.threadId) ||
      !this.episodes.some((e) => e.id === fields.episodeId) ||
      fields.researchReferenceIds.some((x) => !this.references.some((r) => r.id === x))
    )
      return this.notify(
        'Beat requires a title, episode, thread and valid references in this season.',
      );
    const value = id();
    this.data.arcBeats = [
      ...this.data.arcBeats,
      { ...fields, id: value, seriesId: this.seriesId, approval: 'draft', revision: 1 },
    ];
    this.selectedBeatId = value;
    this.event('created', value, 'Created draft narrative beat');
    return value;
  }
  addSetup(
    fields: Pick<
      SetupPayoffLink,
      | 'threadId'
      | 'setupBeatId'
      | 'payoffBeatId'
      | 'promise'
      | 'nonlinearReviewed'
      | 'reviewRationale'
    >,
  ) {
    const start = this.arcBeats.find((x) => x.id === fields.setupBeatId),
      end = this.arcBeats.find((x) => x.id === fields.payoffBeatId);
    if (
      !start ||
      start.type !== 'setup' ||
      start.threadId !== fields.threadId ||
      !fields.promise.trim() ||
      (fields.payoffBeatId &&
        (!end || !['payoff', 'resolution'].includes(end.type) || end.threadId !== fields.threadId))
    )
      return this.notify('Choose an actual setup and payoff/resolution in the same thread.');
    if (fields.nonlinearReviewed && fields.reviewRationale.trim().length < 12)
      return this.notify('Explain the reviewed nonlinear exception in at least 12 characters.');
    const value = id();
    this.data.setups = [
      ...this.data.setups,
      {
        ...fields,
        id: value,
        seriesId: this.seriesId,
        seasonId: this.seasonId,
        status: 'open',
        reviewStatus: 'pending',
        revision: 1,
      },
    ];
    this.event('created', value, 'Created setup/payoff relationship for review');
    return this.proposeEdit(
      'setup',
      value,
      { status: end ? 'resolved' : 'open', reviewStatus: 'approved' },
      'Review setup/payoff relationship',
      fields.reviewRationale || 'Review narrative order and promise.',
    );
  }
  proposeDependency(from: string, to: string, type: EpisodeLinkType, description: string) {
    const candidate = {
      id: id(),
      seriesId: this.seriesId,
      seasonId: this.seasonId,
      fromEpisodeId: from,
      toEpisodeId: to,
      type,
      description,
      status: 'proposed' as const,
      revision: 1,
    };
    const errors = validateDependencyCandidate(this.data, candidate);
    if (errors.length) {
      this.notify(errors.join(' '));
      return null;
    }
    this.data.dependencies = [...this.data.dependencies, candidate];
    return this.proposeEdit(
      'dependency',
      candidate.id,
      { status: 'approved' },
      'Add reviewed episode relationship',
      description,
    );
  }
  removeDependency(value: string) {
    const dependency = this.dependencies.find((x) => x.id === value);
    if (!dependency) return;
    if (dependency.status === 'withdrawn') return;
    return this.proposeEdit(
      'dependency',
      value,
      { status: 'withdrawn' },
      'Withdraw active dependency for review',
      'Retain the relationship and its audit references as a withdrawn record.',
    );
  }
  linkResearchFinding(episodeId: string, findingId: string) {
    const episode = this.episodes.find((x) => x.id === episodeId),
      finding = this.research.findings.find((x) => x.id === findingId);
    if (!episode || !finding) return;
    if (episode.status === 'locked')
      return this.notify('Unlock this episode before linking new research.');
    const evidence = this.research.evidence.find((x) => finding.evidenceIds.includes(x.id)),
      span = this.research.spans.find((x) => x.id === evidence?.sourceSpanId),
      snapshot = this.research.snapshots.find((x) => x.id === span?.snapshotId);
    if (!snapshot || !evidence) return this.notify('Finding needs located evidence provenance.');
    const ref: ResearchReference = {
      id: id(),
      seriesId: this.seriesId,
      episodeId,
      researchProjectId: finding.projectId,
      workspaceId: this.data.workspace.id,
      sourceId: snapshot.sourceId,
      sourceSnapshotId: snapshot.id,
      evidenceId: evidence.id,
      findingId,
      findingRevision: finding.revision,
      claimId: finding.claimIds[0],
      claimRevision: this.research.claims.find((x) => x.id === finding.claimIds[0])?.revision,
      linkedAt: at(),
      reviewedAt: null,
      reviewState: 'pending',
      required: true,
    };
    this.data.researchReferences = [...this.data.researchReferences, ref];
    return this.proposeEdit(
      'episode',
      episodeId,
      { researchReferenceIds: [...episode.researchReferenceIds, ref.id] },
      'Link Research finding to episode',
    );
  }
  linkClaimToBeat(beatId: string, claimId: string) {
    const beat = this.arcBeats.find((x) => x.id === beatId),
      claim = this.research.claims.find((x) => x.id === claimId),
      link = this.research.links.find((x) => x.claimId === claimId);
    const evidence = this.research.evidence.find((x) => x.id === link?.evidenceId),
      span = this.research.spans.find((x) => x.id === evidence?.sourceSpanId),
      snapshot = this.research.snapshots.find((x) => x.id === span?.snapshotId);
    if (!beat || !claim || !snapshot || !evidence)
      return this.notify('Choose a claim with located evidence.');
    if (this.episodes.some((e) => e.id === beat.episodeId && e.status === 'locked'))
      return this.notify('Unlock the episode before changing its beat references.');
    const ref: ResearchReference = {
      id: id(),
      seriesId: this.seriesId,
      arcBeatId: beatId,
      researchProjectId: claim.projectId,
      workspaceId: this.data.workspace.id,
      sourceId: snapshot.sourceId,
      sourceSnapshotId: snapshot.id,
      claimId,
      claimRevision: claim.revision,
      evidenceId: evidence.id,
      linkedAt: at(),
      reviewedAt: null,
      reviewState: 'pending',
      required: true,
    };
    this.data.researchReferences = [...this.data.researchReferences, ref];
    return this.proposeEdit(
      'beat',
      beatId,
      { researchReferenceIds: [...beat.researchReferenceIds, ref.id] },
      'Link claim to narrative beat',
    );
  }
  prepareHandoff(episodeId: string) {
    if (!this.episodes.some((x) => x.id === episodeId)) return;
    try {
      const handoff = prepareSeriesHandoff(this.data, episodeId, this.research);
      this.data.handoffs = [...this.data.handoffs, handoff];
      this.selectedHandoffId = handoff.id;
    } catch (e) {
      this.notify(e instanceof Error ? e.message : 'Handoff preview unavailable.');
    }
  }
  reviewReference(value: string) {
    const reference = this.references.find((r) => r.id === value);
    if (!reference) return;
    const inspected = this.researchAdapter.inspect($state.snapshot(reference));
    const issues = inspected.issues.filter(
      (message) => message !== 'Series reference review remains pending.',
    );
    if (issues.length) return this.notify(issues.join(' '));
    this.data.researchReferences = this.data.researchReferences.map((r) =>
      r.id === value ? { ...r, reviewState: 'reviewed', reviewedAt: at() } : r,
    );
    this.event(
      'review',
      value,
      'Reviewed the captured Research reference; canonical Research records unchanged.',
    );
    this.notify('Reference review recorded for the captured source and claim versions.');
  }
  reviewHandoff(value: string, status: 'approved' | 'rejected') {
    const handoff = this.handoffs.find((x) => x.id === value);
    if (!handoff || handoff.status !== 'pending') return;
    if (status === 'approved') {
      const issues = handoffIssues(this.data, handoff, this.research);
      if (issues.length) return this.notify(issues.join(' '));
    }
    this.data.handoffs = this.data.handoffs.map((x) => (x.id === value ? { ...x, status } : x));
    this.event('review', value, `Local handoff ${status}; downstream applied: no`);
  }
  evaluateCouncil(agentId: string) {
    const agent = this.agents.find((x) => x.id === agentId);
    if (!agent) return;
    const issues = this.issues;
    const suggestions = issues.slice(0, 4).map((issue) => ({
      id: id(),
      seriesId: this.seriesId,
      agentId,
      title: issue.title,
      explanation: `${issue.explanation} ${issue.suggestedAction}`,
      changeProposalId: null,
      episodeIds: [...issue.episodeIds],
      status: 'pending' as const,
      simulated: true as const,
    }));
    this.data.agentProposals = [...this.data.agentProposals, ...suggestions];
    this.data.agentRuns = [
      ...this.data.agentRuns,
      {
        id: id(),
        seriesId: this.seriesId,
        agentId,
        episodeId: this.selectedEpisodeId || null,
        status: 'completed',
        proposalIds: suggestions.map((x) => x.id),
        summary: `Rule-based evaluation found ${issues.length} conditions. No model or skill executed.`,
        at: at(),
        simulated: true,
      },
    ];
    this.event('review', agentId, `Local ${agent.name} evaluation`);
    this.notify(`${suggestions.length} review recommendations prepared from deterministic checks.`);
  }
  reviewRecommendation(value: string, status: 'approved' | 'rejected') {
    const p = this.recommendations.find((x) => x.id === value);
    if (!p || p.status !== 'pending') return;
    this.data.agentProposals = this.data.agentProposals.map((x) =>
      x.id === value ? { ...x, status } : x,
    );
    this.event('review', value, `Recommendation ${status}; canonical content unchanged`);
    this.notify(
      `Recommendation ${status}. Any linked content edit needs a separate reviewed proposal.`,
    );
  }
  hydrate() {
    if (this.sessionOnly || !this.key) {
      this.refreshResearch();
      this.notice = '';
      return;
    }
    try {
      this.refreshResearch();
      const raw = localStorage.getItem(this.key);
      if (!raw) {
        this.notice = '';
        return;
      }
      const v = JSON.parse(raw);
      if (!isStoredSeriesState(v.data) || v.data.workspace.id !== this.workspaceId)
        throw new Error('Invalid saved Series data');
      v.data.conceptMappings ??= [];
      for (const ep of v.data.episodes) ep.viewerSuccessCriterion ??= '';
      this.data = v.data;
      this.validationEpoch++;
      if (this.data.series.some((x) => x.id === v.seriesId)) this.selectSeries(v.seriesId);
      if (this.seasons.some((x) => x.id === v.seasonId)) this.selectSeason(v.seasonId);
      this.selectEpisode(v.episodeId);
      this.selectCanon(v.canonId);
      this.selectThread(v.threadId);
      if (v.density === 'compact') this.density = 'compact';
      this.notice = '';
    } catch {
      this.storageAvailable = false;
      this.savingEnabled = false;
      this.notify(
        'Saved Series data could not be validated. This session uses local fixtures; saved data was preserved.',
      );
    }
  }
  persist() {
    if (this.sessionOnly || !this.savingEnabled || !this.key) return;
    try {
      localStorage.setItem(
        this.key,
        JSON.stringify({
          data: $state.snapshot(this.data),
          seriesId: this.seriesId,
          seasonId: this.seasonId,
          episodeId: this.selectedEpisodeId,
          canonId: this.selectedCanonId,
          threadId: this.selectedThreadId,
          density: this.density,
        }),
      );
      this.storageAvailable = true;
    } catch {
      this.storageAvailable = false;
    }
  }
}
