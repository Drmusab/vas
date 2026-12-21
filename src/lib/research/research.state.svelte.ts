import {
  createResearchFixtures,
  ensureResearchProject,
  ideasResearchScope,
  type SessionResearchProjectSeed,
} from './fixtures';
import { acceptIdeaQuestions } from './idea-intake';
import type { ResearchBrief } from '../types/ideas';
import { researchSkills, registrySnapshot } from './registry.generated';
import { MockResearchExecutionAdapter, MockResearchSearchProvider } from './services';
import {
  createClaimChallenge,
  evidenceLineage,
  handoffApprovalIssues,
  independentGroups,
  prepareProductionHandoff,
  isStoredResearchState,
  reviewResearchClaim,
  reviseResearchSource,
  sourceForEvidence,
} from './domain';
import type {
  ClaimStatus,
  EvidenceRelation,
  ProductionDestination,
  ResearchLens,
  ResearchRequest,
  ResearchSelection,
  ResearchState,
  ResearchView,
  ReviewStatus,
  SearchMode,
  SkillConfiguration,
  SourceType,
} from './models';

export const RESEARCH_CONTEXT = Symbol('vas-research-workspace');
const storageKey = 'vas-research-lab-v3.1';
export class ResearchStore {
  data = $state<ResearchState>() as ResearchState;
  private readonly key: string;
  readonly sessionOnly: boolean;
  constructor(
    workspace:
      | 'vas-workspace'
      | 'medical-media'
      | { initialState: ResearchState; sessionOnly: true } = 'vas-workspace',
  ) {
    if (typeof workspace === 'string') {
      this.sessionOnly = false;
      this.data = createResearchFixtures(workspace);
      this.key =
        workspace === ideasResearchScope.workspaceId ? storageKey + '-' + workspace : storageKey;
      if (workspace === ideasResearchScope.workspaceId)
        this.switchProject(ideasResearchScope.projectId);
    } else {
      this.sessionOnly = true;
      this.data = workspace.initialState;
      this.key = `${storageKey}-session-${workspace.initialState.workspace.id}`;
      this.savingEnabled = false;
      this.storageAvailable = false;
      const firstId = this.data.projects[0]?.id ?? '';
      if (firstId) {
        this.switchProject(firstId);
      }
      this.notice = '';
    }
  }
  ensureProject(project: SessionResearchProjectSeed, workspaceNiche = '') {
    this.data = ensureResearchProject(this.data, project, workspaceNiche);
    this.switchProject(project.projectId);
    this.persist();
  }
  receiveBrief(brief: ResearchBrief, reviewer: string) {
    this.data = acceptIdeaQuestions(this.data, brief, reviewer);
    this.persist();
  }
  projectId = $state('vsa');
  selectedSourceId = $state('vsa-s1');
  selectedClaimId = $state('vsa-c1');
  selectedRunId = $state('vsa-demo-run1');
  selectedFindingId = $state('vsa-f1');
  selectedCollectionId = $state('vsa-collection1');
  selectedHandoffId = $state('');
  selection = $state<ResearchSelection>({ kind: 'source', id: 'vsa-s1' });
  selectedAgentIds = $state<string[]>(['strategist', 'analyst']);
  sourceResults = $state<string[]>(['vsa-s1', 'vsa-s2', 'vsa-s3', 'vsa-s4', 'vsa-s5']);
  searching = $state(false);
  density = $state<'comfortable' | 'compact'>('comfortable');
  notice = $state('');
  storageAvailable = $state(true);
  private savingEnabled = true;
  readonly registry = registrySnapshot;
  readonly skills = researchSkills;
  onNavigate: (view: ResearchView) => void = () => {};
  private repository = {
    load: () => $state.snapshot(this.data),
    save: (state: ResearchState) => {
      this.data = state;
    },
  };
  private searchProvider = new MockResearchSearchProvider(this.repository);
  private executionAdapter = new MockResearchExecutionAdapter(
    this.repository,
    researchSkills.map((skill) => skill.id),
  );
  get project() {
    return (
      this.data.projects.find((project) => project.id === this.projectId) ?? this.data.projects[0]
    );
  }
  get lens() {
    return this.project.lens;
  }
  set lens(lens: ResearchLens) {
    this.data.projects = this.data.projects.map((project) =>
      project.id === this.projectId
        ? { ...project, lens, revision: project.revision + 1 }
        : project,
    );
  }
  get questions() {
    return this.data.questions.filter((item) => item.projectId === this.projectId);
  }
  get sources() {
    return this.data.sources.filter((item) => item.projectId === this.projectId);
  }
  get evidence() {
    return this.data.evidence.filter((item) => item.projectId === this.projectId);
  }
  get claims() {
    return this.data.claims.filter((item) => item.projectId === this.projectId);
  }
  get links() {
    const ids = new Set(this.claims.map((claim) => claim.id));
    return this.data.links.filter((link) => ids.has(link.claimId));
  }
  get findings() {
    return this.data.findings.filter((item) => item.projectId === this.projectId);
  }
  get insights() {
    return this.data.insights.filter((item) => item.projectId === this.projectId);
  }
  get runs() {
    return this.data.runs.filter((item) => item.projectId === this.projectId);
  }
  get gaps() {
    return this.data.gaps.filter((item) => item.projectId === this.projectId);
  }
  get reviews() {
    return this.data.reviews.filter((item) => item.projectId === this.projectId);
  }
  get notes() {
    return this.data.notes.filter((item) => item.projectId === this.projectId);
  }
  get visuals() {
    return this.data.visuals.filter((item) => item.projectId === this.projectId);
  }
  get dossiers() {
    return this.data.dossiers.filter((item) => item.projectId === this.projectId);
  }
  get collections() {
    return this.data.collections.filter((item) => item.projectId === this.projectId);
  }
  get handoffs() {
    return this.data.handoffs.filter((item) => item.projectId === this.projectId);
  }
  get selectedSource() {
    return this.sources.find((item) => item.id === this.selectedSourceId);
  }
  get selectedClaim() {
    return this.claims.find((item) => item.id === this.selectedClaimId);
  }
  get selectedRun() {
    return this.runs.find((item) => item.id === this.selectedRunId);
  }
  get selectedSkills() {
    return this.skills.filter((skill) => this.data.selectedSkillIds.includes(skill.id));
  }
  notify(message: string) {
    this.notice = message;
  }
  navigate(view: ResearchView) {
    this.onNavigate(view);
  }
  switchProject(id: string) {
    if (!this.data.projects.some((project) => project.id === id)) return;
    this.projectId = id;
    this.selectedSourceId = this.sources[0]?.id ?? '';
    this.selectedClaimId = this.claims[0]?.id ?? '';
    this.selectedFindingId = this.findings[0]?.id ?? '';
    this.selectedRunId = this.runs[0]?.id ?? '';
    this.selectedCollectionId = this.collections[0]?.id ?? '';
    this.selectedHandoffId = '';
    this.sourceResults = this.sources.map((source) => source.id);
    this.selection = this.selectedSourceId ? { kind: 'source', id: this.selectedSourceId } : null;
    this.notify('Project context changed. All Research views now use the selected project.');
  }
  selectSource(id: string) {
    if (this.sources.some((source) => source.id === id)) {
      this.selectedSourceId = id;
      this.selection = { kind: 'source', id };
    }
  }
  selectClaim(id: string) {
    if (this.claims.some((claim) => claim.id === id)) {
      this.selectedClaimId = id;
      this.selection = { kind: 'claim', id };
    }
  }
  selectRun(id: string) {
    if (this.runs.some((run) => run.id === id)) {
      this.selectedRunId = id;
      this.selection = { kind: 'run', id };
    }
  }
  selectFinding(id: string) {
    if (this.findings.some((finding) => finding.id === id)) {
      this.selectedFindingId = id;
      this.selection = { kind: 'finding', id };
    }
  }
  sourceSnapshot(sourceId: string) {
    const source = this.data.sources.find((item) => item.id === sourceId);
    return this.data.snapshots.find((snapshot) => snapshot.id === source?.currentSnapshotId);
  }
  sourceSpans(sourceId: string) {
    const ids = new Set(
      this.data.snapshots
        .filter((snapshot) => snapshot.sourceId === sourceId)
        .map((snapshot) => snapshot.id),
    );
    return this.data.spans.filter((span) => ids.has(span.snapshotId));
  }
  linksForClaim(claimId: string) {
    return this.data.links.filter((link) => link.claimId === claimId);
  }
  evidenceForClaim(claimId: string) {
    const ids = new Set(this.linksForClaim(claimId).map((link) => link.evidenceId));
    return this.data.evidence.filter((item) => ids.has(item.id));
  }
  sourceForEvidence(id: string) {
    return sourceForEvidence(this.data, id);
  }
  independentGroups(id: string) {
    return independentGroups(this.data, id);
  }
  lineage(id: string) {
    return evidenceLineage(this.data, id);
  }
  async query(text: string, mode: SearchMode = 'Local', sourceTypes: SourceType[] = []) {
    if (!text.trim()) {
      this.notify('Enter a research question or query.');
      return;
    }
    const projectId = this.projectId,
      lens = this.lens;
    this.searching = true;
    try {
      const result = await this.searchProvider.search({
        projectId,
        query: text,
        lens,
        mode,
        sourceTypes,
        minCredibility: 'all',
        minYear: 0,
        limit: 100,
      });
      this.data.queries = [
        ...this.data.queries,
        {
          id: crypto.randomUUID(),
          projectId,
          text: text.trim(),
          lens,
          mode,
          createdAt: new Date().toISOString(),
          saved: false,
        },
      ];
      if (this.projectId === projectId) this.sourceResults = result.sourceIds;
      this.notify(
        `${result.sourceIds.length} local fixture matches. No external search was performed.`,
      );
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Local search failed.');
    } finally {
      this.searching = false;
    }
  }
  saveQuery(id: string) {
    this.data.queries = this.data.queries.map((query) =>
      query.id === id ? { ...query, saved: !query.saved } : query,
    );
  }
  bookmarkSource(id: string) {
    this.data.sources = this.data.sources.map((source) =>
      source.id === id && source.projectId === this.projectId
        ? { ...source, bookmarked: !source.bookmarked }
        : source,
    );
  }
  collectSource(id: string) {
    this.data.sources = this.data.sources.map((source) =>
      source.id === id && source.projectId === this.projectId
        ? { ...source, collected: true }
        : source,
    );
    this.notify('Source added to the project evidence desk; claim support is unchanged.');
  }
  addSource(input: {
    title: string;
    publisher: string;
    excerpt: string;
    citation?: string;
    url?: string;
    sourceType?: SourceType;
  }): string | null {
    const title = input.title.trim();
    const excerpt = input.excerpt.trim();
    const publisher = input.publisher.trim() || 'Primary archive';
    if (!title || !excerpt) {
      this.notify('Enter both a source title and an excerpt to capture an immutable snapshot.');
      return null;
    }
    const index = this.sources.length + 1;
    const sourceId = `${this.projectId}-src-${index}`;
    const snapshotId = `${sourceId}-v1`;
    const spanId = `${sourceId}-span-1`;
    const now = new Date().toISOString();
    const year = Number(now.slice(0, 4)) || 2026;
    this.data.sources = [
      ...this.data.sources,
      {
        id: sourceId,
        projectId: this.projectId,
        title,
        authors: [publisher],
        publisher,
        year,
        type: input.sourceType ?? 'Archive',
        credibility: 'high',
        relevance: 'high',
        questionIds: [],
        bookmarked: true,
        collected: true,
        tags: [],
        currentSnapshotId: snapshotId,
        image: -1,
        lineage: 'original',
        independenceGroup: `group-${sourceId}`,
        citation: input.citation?.trim() || `${publisher} (${year}). ${title}.`,
        url: input.url?.trim() || `local://archive/${sourceId}`,
        illustrative: true,
      },
    ];
    this.data.snapshots = [
      ...this.data.snapshots,
      {
        id: snapshotId,
        sourceId,
        version: 1,
        capturedAt: now,
        content: excerpt,
        contentHash: `local-${sourceId}-v1`,
        immutable: true,
      },
    ];
    this.data.spans = [
      ...this.data.spans,
      {
        id: spanId,
        snapshotId,
        locator: 'Excerpt 1',
        kind: 'paragraph',
        text: excerpt,
      },
    ];
    this.sourceResults = [...new Set([...this.sourceResults, sourceId])];
    this.selectSource(sourceId);
    this.notify(`Captured source "${title}" with immutable snapshot ${snapshotId}.`);
    return sourceId;
  }
  addClaim(text: string): string | null {
    const clean = text.trim();
    if (!clean) {
      this.notify('Enter a claim statement to record.');
      return null;
    }
    const index = this.claims.length + 1;
    const claimId = `${this.projectId}-cl-${index}`;
    this.data.claims = [
      ...this.data.claims,
      {
        id: claimId,
        projectId: this.projectId,
        text: clean,
        status: 'insufficient',
        revision: 1,
        productionRelevance: 'Recorded in project evidence desk; requires supporting evidence.',
      },
    ];
    this.selectClaim(claimId);
    this.notify(
      `Recorded claim ${claimId} (status: insufficient). Extract and approve supporting evidence before review.`,
    );
    return claimId;
  }
  associateQuestion(sourceId: string, questionId: string) {
    if (!this.questions.some((question) => question.id === questionId)) return;
    this.data.sources = this.data.sources.map((source) =>
      source.id === sourceId && source.projectId === this.projectId
        ? { ...source, questionIds: [...new Set([...source.questionIds, questionId])] }
        : source,
    );
    this.notify('Research question linked to the source.');
  }
  extractEvidence(spanId: string, claimId?: string, relation: EvidenceRelation = 'contextualizes') {
    const span = this.data.spans.find((item) => item.id === spanId),
      snapshot = this.data.snapshots.find((item) => item.id === span?.snapshotId),
      source = this.sources.find((item) => item.id === snapshot?.sourceId);
    if (!span || !source) {
      this.notify('Choose a located source span in this project.');
      return;
    }
    if (claimId && !this.claims.some((claim) => claim.id === claimId)) {
      this.notify('Choose a claim from the active project.');
      return;
    }
    let evidence = this.evidence.find((item) => item.sourceSpanId === spanId);
    if (!evidence) {
      evidence = {
        id: crypto.randomUUID(),
        projectId: this.projectId,
        sourceSpanId: span.id,
        summary: span.text,
        quality: 'moderate',
        extractedBy: 'local-demo',
        reviewStatus: 'pending',
      };
      this.data.evidence = [...this.data.evidence, evidence];
    }
    if (
      claimId &&
      !this.data.links.some(
        (link) =>
          link.claimId === claimId && link.evidenceId === evidence.id && link.relation === relation,
      )
    )
      this.data.links = [
        ...this.data.links,
        {
          id: crypto.randomUUID(),
          claimId,
          evidenceId: evidence.id,
          relation,
          rationale: 'Editor-selected relationship; pending review.',
          reviewStatus: 'pending',
        },
      ];
    this.data.sources = this.data.sources.map((item) =>
      item.id === source.id ? { ...item, collected: true } : item,
    );
    this.notify(
      'Evidence captured with immutable snapshot and span provenance; review remains pending.',
    );
  }
  reviewEvidence(id: string, status: ReviewStatus, rationale: string) {
    const evidence = this.evidence.find((item) => item.id === id);
    if (!evidence || rationale.trim().length < 12) {
      this.notify(
        'Choose evidence in this project and provide a review rationale of at least 12 characters.',
      );
      return false;
    }
    const source = this.sourceForEvidence(id);
    this.data.evidence = this.data.evidence.map((item) =>
      item.id === id ? { ...item, reviewStatus: status } : item,
    );
    this.addNote(
      `Evidence review — ${id}`,
      `Local editorial decision: ${status}. Reviewer: local-editor. ${rationale.trim()}\nEvidence: ${id}; immutable source span: ${evidence.sourceSpanId}. Evidence quality and claim decisions were not changed.`,
      source ? [source.id] : [],
    );
    this.notify(
      'Evidence editorial review recorded. Quality, source credibility and claim decisions are unchanged.',
    );
    return true;
  }
  reviewClaim(id: string, status: ClaimStatus, rationale: string) {
    try {
      this.data = reviewResearchClaim($state.snapshot(this.data), id, status, rationale);
      this.notify(
        'Local editorial decision recorded. Source credibility and claim support remain distinct.',
      );
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Review failed.');
    }
  }
  challengeClaim(id: string) {
    try {
      const challenge = createClaimChallenge($state.snapshot(this.data), id);
      this.data.challenges = [...this.data.challenges, challenge];
      this.selectClaim(id);
      this.notify('Simulated challenge prepared. No claim or production text was rewritten.');
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Challenge unavailable.');
    }
  }
  reviseSource(id: string) {
    if (!this.sources.some((source) => source.id === id)) return;
    try {
      this.data = reviseResearchSource($state.snapshot(this.data), id).state;
      this.notify(
        'New source snapshot created. Historical evidence and production text are preserved; dependents are flagged for review.',
      );
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Revision failed.');
    }
  }
  addNote(title: string, text: string, sourceIds: string[] = []) {
    if (!title.trim() || !text.trim()) {
      this.notify('Add a note title and text.');
      return;
    }
    this.data.notes = [
      ...this.data.notes,
      {
        id: crypto.randomUUID(),
        projectId: this.projectId,
        title: title.trim(),
        text: text.trim(),
        sourceIds: sourceIds.filter((id) => this.sources.some((source) => source.id === id)),
        updatedAt: new Date().toISOString(),
      },
    ];
    this.notify('Research note saved locally.');
  }
  selectSkill(id: string) {
    if (!this.skills.some((skill) => skill.id === id)) return;
    this.data.selectedSkillIds = this.data.selectedSkillIds.includes(id)
      ? this.data.selectedSkillIds.filter((value) => value !== id)
      : [...this.data.selectedSkillIds, id];
  }
  configureSkill(id: string, configuration: Omit<SkillConfiguration, 'skillId'>) {
    if (!this.skills.some((skill) => skill.id === id)) return;
    const config = {
      ...configuration,
      skillId: id,
      timeoutMs: Math.max(1000, Math.min(300000, configuration.timeoutMs)),
      capabilities: [...configuration.capabilities],
    };
    this.data.skillConfigurations = [
      ...this.data.skillConfigurations.filter((item) => item.skillId !== id),
      config,
    ];
    this.notify('Local configuration preview saved. Execution contracts are still unverified.');
  }
  async createRun(options: Partial<ResearchRequest> = {}) {
    const request: ResearchRequest = {
      projectId: this.projectId,
      objective: this.project.objective,
      questionIds: this.questions.map((question) => question.id),
      sourceIds: this.sources.filter((source) => source.collected).map((source) => source.id),
      skillIds: [...this.data.selectedSkillIds],
      agentIds: [...this.selectedAgentIds],
      mode: 'Local',
      depth: 'standard',
      scenario: 'review',
      budget: {
        timeoutMs: 30000,
        maxSources: 20,
        maxParallel: 2,
        tokenBudget: null,
        costLimit: null,
        capabilities: ['read-selected-project'],
        enforced: false,
      },
      ...options,
    };
    try {
      const run = await this.executionAdapter.createRun(request);
      this.selectedRunId = run.id;
      this.selection = { kind: 'run', id: run.id };
      this.data.executions = [
        ...this.data.executions,
        ...request.skillIds.map((skillId) => ({
          id: crypto.randomUUID(),
          runId: run.id,
          skillId,
          status: 'planned' as const,
          warnings: ['Mock plan only. No executable manifest or runtime connection is available.'],
          simulated: true as const,
        })),
      ];
      this.notify(
        'Deterministic local run created. Advance phases explicitly to inspect the event journal.',
      );
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Run could not be created.');
    }
  }
  advanceRun(id = this.selectedRunId) {
    try {
      this.executionAdapter.advance(id);
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Invalid run transition.');
    }
  }
  async cancelRun(id = this.selectedRunId) {
    try {
      await this.executionAdapter.cancelRun(id);
      this.notify('Simulation cancelled; prior events remain in the journal.');
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Cancellation failed.');
    }
  }
  async resolveRunReview(id = this.selectedRunId) {
    try {
      await this.executionAdapter.resume(id);
      this.data.reviews = this.data.reviews.map((item) =>
        item.kind === 'run' && item.entityId === id ? { ...item, status: 'approved' } : item,
      );
      this.notify(
        'Demo continuation acknowledged. Claim verification and handoff approval were not changed.',
      );
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Run cannot resume.');
    }
  }
  runEvents(id: string) {
    return this.data.events
      .filter((event) => event.runId === id)
      .toSorted((a, b) => a.sequence - b.sequence);
  }
  async resyncRun(id = this.selectedRunId) {
    try {
      await this.executionAdapter.resynchronize(id);
      this.notify('Journal resynchronized from sequence 0. Duplicate events made no changes.');
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Resynchronization failed.');
    }
  }
  replayRun(id = this.selectedRunId) {
    try {
      this.executionAdapter.replay(id);
      this.notify('Run projection rebuilt from the ordered canonical journal.');
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Replay failed.');
    }
  }
  prepareHandoff(
    destination: ProductionDestination,
    findingIds = this.findings
      .filter((finding) => finding.reviewStatus === 'approved')
      .map((finding) => finding.id),
  ) {
    try {
      const handoff = prepareProductionHandoff(
        $state.snapshot(this.data),
        this.projectId,
        destination,
        findingIds,
      );
      this.data.handoffs = [...this.data.handoffs, handoff];
      this.data.reviews = [
        ...this.data.reviews,
        {
          id: `${handoff.id}-review`,
          projectId: this.projectId,
          title: `Review ${destination} handoff preview`,
          kind: 'handoff',
          entityId: handoff.id,
          status: 'pending',
          rationale:
            'Inspect source snapshots, claim validation and limitations before local approval.',
        },
      ];
      this.selectedHandoffId = handoff.id;
      this.selection = { kind: 'handoff', id: handoff.id };
      this.notify('Handoff preview prepared. No downstream artifact was changed.');
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'No handoff was prepared.');
    }
  }
  reviewHandoff(id: string, status: ReviewStatus) {
    const handoff = this.handoffs.find((item) => item.id === id);
    if (!handoff) return;
    if (status === 'approved') {
      const issues = handoffApprovalIssues(this.data, handoff);
      if (issues.length) {
        this.notify(`Handoff remains pending: ${issues.join(' ')}`);
        return;
      }
    }
    this.data.handoffs = this.data.handoffs.map((item) =>
      item.id === id ? { ...item, approvalState: status } : item,
    );
    this.data.reviews = this.data.reviews.map((item) =>
      item.kind === 'handoff' && item.entityId === id ? { ...item, status } : item,
    );
    this.notify(`Local handoff ${status}. Applied to production: no.`);
  }
  reviewQueue(id: string, status: ReviewStatus, rationale = 'Reviewed locally') {
    const item = this.reviews.find((review) => review.id === id);
    if (!item) return;
    if (item.kind === 'claim') {
      this.selectClaim(item.entityId);
      this.navigate('evidence');
      this.notify('Record a claim decision and rationale in its authoritative inspector.');
      return;
    }
    if (item.kind === 'handoff') {
      this.selectedHandoffId = item.entityId;
      this.reviewHandoff(item.entityId, status);
      return;
    }
    if (item.kind === 'run' && status === 'approved') {
      void this.resolveRunReview(item.entityId);
      return;
    }
    if (item.kind === 'revision' && status === 'approved')
      this.data.impacts = this.data.impacts.map((impact) =>
        impact.id === item.entityId ? { ...impact, acknowledged: true } : impact,
      );
    this.data.reviews = this.data.reviews.map((review) =>
      review.id === id ? { ...review, status, rationale } : review,
    );
    this.notify('Review queue decision recorded; production text remains unchanged.');
  }
  createCollection(name: string) {
    if (!name.trim()) {
      this.notify('Name the collection.');
      return;
    }
    const id = crypto.randomUUID();
    this.data.collections = [
      ...this.data.collections,
      {
        id,
        projectId: this.projectId,
        name: name.trim(),
        description: 'Local research collection',
        sourceIds: [],
        findingIds: [],
        dossierIds: [],
        noteIds: [],
        archived: false,
      },
    ];
    this.selectedCollectionId = id;
    this.notify('Research collection created.');
  }
  addToCollection(id: string, kind: 'source' | 'finding' | 'dossier' | 'note', entityId: string) {
    const collection = this.collections.find((item) => item.id === id);
    if (!collection) return;
    const key = (
      {
        source: 'sourceIds',
        finding: 'findingIds',
        dossier: 'dossierIds',
        note: 'noteIds',
      } as const
    )[kind];
    const dataset =
      kind === 'source'
        ? this.sources
        : kind === 'finding'
          ? this.findings
          : kind === 'dossier'
            ? this.dossiers
            : this.notes;
    if (!dataset.some((item) => item.id === entityId)) return;
    this.data.collections = this.data.collections.map((item) =>
      item.id === id ? { ...item, [key]: [...new Set([...item[key], entityId])] } : item,
    );
    this.notify('Canonical record linked to this collection.');
  }
  saveResearchSnapshot() {
    const id = crypto.randomUUID();
    this.data.researchSnapshots = [
      ...this.data.researchSnapshots,
      {
        id,
        projectId: this.projectId,
        title: `${this.project.title} — local snapshot`,
        createdAt: new Date().toISOString(),
        sourceSnapshotIds: this.sources
          .filter((source) => source.collected)
          .map((source) => source.currentSnapshotId),
        claimRevisions: this.claims.map((claim) => ({
          claimId: claim.id,
          revision: claim.revision,
        })),
        findingRevisions: this.findings.map((finding) => ({
          findingId: finding.id,
          revision: finding.revision,
        })),
      },
    ];
    this.notify(
      'Research snapshot saved with source version and claim/finding revision references.',
    );
  }
  editProject(objective: string, audience: string, scope: string) {
    if (!objective.trim() || !audience.trim()) {
      this.notify('Research objective and audience are required.');
      return;
    }
    this.data.projects = this.data.projects.map((project) =>
      project.id === this.projectId
        ? {
            ...project,
            objective: objective.trim(),
            audience: audience.trim(),
            scope: scope.trim(),
            revision: project.revision + 1,
          }
        : project,
    );
    this.notify('Research brief context updated across all seven views.');
  }
  createDossier(findingIds = this.findings.map((finding) => finding.id)) {
    const findings = this.findings.filter((finding) => findingIds.includes(finding.id));
    if (!findings.length) {
      this.notify('Choose findings for the dossier.');
      return;
    }
    const claimIds = [...new Set(findings.flatMap((finding) => finding.claimIds))],
      snapshotIds = [
        ...new Set(
          claimIds
            .flatMap((id) => this.lineage(id).map((item) => item.snapshot?.id))
            .filter((id): id is string => Boolean(id)),
        ),
      ];
    this.data.dossiers = [
      ...this.data.dossiers,
      {
        id: crypto.randomUUID(),
        projectId: this.projectId,
        title: `${this.project.title} — local synthesis dossier`,
        findingIds: findings.map((finding) => finding.id),
        claimIds,
        snapshotIds,
        reviewStatus: 'pending',
      },
    ];
    this.notify(
      'Local dossier saved to Research Vaults with evidence provenance and pending review.',
    );
  }
  private hydrated = false;
  hydrate() {
    if (this.sessionOnly || this.hydrated || typeof localStorage === 'undefined') return;
    this.hydrated = true;
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return;
      const saved: unknown = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') throw new Error('Invalid research state.');
      const value = saved as {
        data?: ResearchState;
        projectId?: string;
        selectedSourceId?: string;
        selectedClaimId?: string;
        density?: string;
      };
      if (
        !isStoredResearchState(
          value.data,
          this.skills.map((skill) => skill.id),
        ) ||
        value.data.workspace.id !== this.data.workspace.id
      )
        throw new Error('Saved research data failed validation.');
      this.data = value.data;
      if (value.projectId && this.data.projects.some((project) => project.id === value.projectId))
        this.switchProject(value.projectId);
      if (value.selectedSourceId) this.selectSource(value.selectedSourceId);
      if (value.selectedClaimId && this.claims.some((claim) => claim.id === value.selectedClaimId))
        this.selectedClaimId = value.selectedClaimId;
      if (value.density === 'compact') this.density = 'compact';
      this.notice = '';
    } catch {
      this.storageAvailable = false;
      this.savingEnabled = false;
      this.notify(
        'Saved research data is unavailable or failed validation. This session uses in-memory fixtures; saved data was not overwritten.',
      );
    }
  }
  persist() {
    if (this.sessionOnly || !this.savingEnabled) return;
    try {
      localStorage.setItem(
        this.key,
        JSON.stringify({
          data: $state.snapshot(this.data),
          projectId: this.projectId,
          selectedSourceId: this.selectedSourceId,
          selectedClaimId: this.selectedClaimId,
          density: this.density,
        }),
      );
      this.storageAvailable = true;
    } catch {
      this.storageAvailable = false;
    }
  }
}
