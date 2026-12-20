import type { Workspace, ResearchState, ResearchSkill } from '../research/models';
export type { Workspace } from '../research/models';

export type SeriesView = 'builder' | 'bible' | 'episodes' | 'arc-timeline';
export type EpisodeWorkflowStatus =
  'idea' | 'drafting' | 'evidence-review' | 'editorial-review' | 'ready-for-script' | 'locked';
export type CanonApproval = 'draft' | 'proposed' | 'approved' | 'deprecated';
export type NormativeRule = 'required' | 'recommended' | 'allowed' | 'avoid' | 'forbidden';
export type CanonType =
  | 'definition'
  | 'term'
  | 'concept'
  | 'framework'
  | 'example'
  | 'editorial-rule'
  | 'prohibited-framing'
  | 'visual-motif'
  | 'narrative-convention'
  | 'reusable-explanation';
export type ArcBeatType =
  | 'setup'
  | 'development'
  | 'turning-point'
  | 'callback'
  | 'payoff'
  | 'resolution'
  | 'open-question'
  | 'supporting';
export type EpisodeLinkType =
  'prerequisite' | 'reference' | 'follow-up' | 'shared-concept' | 'editorial-recommendation';
export type SeriesSeverity = 'info' | 'recommendation' | 'warning' | 'blocking';
export type EditorialStatus = 'draft' | 'in-progress' | 'needs-review' | 'approved';
export interface Series {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  category: string;
  domain: string;
  format: string;
  language: string;
  platforms: string[];
  tags: string[];
  image: number;
  status: EditorialStatus;
  revision: number;
}
export interface Season {
  id: string;
  seriesId: string;
  title: string;
  order: number;
  objective: string;
  status: EditorialStatus;
  revision: number;
}
export interface AudienceProfile {
  id: string;
  seriesId: string;
  profile: string;
  priorKnowledge: string;
  needs: string;
  outcomes: string[];
  expectations: string;
  revision: number;
}
export interface SeriesPromise {
  id: string;
  seriesId: string;
  text: string;
  audienceLevel: string;
  status: CanonApproval;
  revision: number;
}
export interface SeriesBlueprint {
  id: string;
  seriesId: string;
  premise: string;
  valueProposition: string;
  audienceId: string;
  promiseId: string;
  includedTopics: string[];
  excludedTopics: string[];
  depth: string;
  boundaries: string;
  researchRequirements: string;
  editorialConstraints: string;
  revision: number;
}
export interface SeriesBible {
  id: string;
  seriesId: string;
  title: string;
  overview: string;
  revision: number;
}
export interface CanonEntry {
  id: string;
  seriesId: string;
  title: string;
  type: CanonType;
  definition: string;
  usageExample: string;
  scope: string;
  approval: CanonApproval;
  normative: NormativeRule;
  aliases: string[];
  linkedConceptIds: string[];
  episodeIds: string[];
  researchReferenceIds: string[];
  revision: number;
  needsReview: boolean;
}
export interface EditorialRule {
  id: string;
  seriesId: string;
  title: string;
  text: string;
  category: 'audience' | 'format' | 'evidence' | 'editorial';
  normative: NormativeRule;
  approval: CanonApproval;
  revision: number;
}
export interface VisualStyleRule {
  id: string;
  seriesId: string;
  title: string;
  text: string;
  motif: string;
  approval: CanonApproval;
  revision: number;
}
export interface EpisodePlan {
  id: string;
  seriesId: string;
  seasonId: string;
  order: number;
  title: string;
  centralQuestion: string;
  viewerPromise: string;
  objective: string;
  takeaway: string;
  viewerSuccessCriterion?: string;
  narrativeFunction: string;
  audienceLevel: string;
  format: string;
  estimatedDurationMinutes: number;
  status: EpisodeWorkflowStatus;
  opening: string;
  topics: string[];
  examples: string[];
  resolution: string;
  nextConnection: string;
  researchReferenceIds: string[];
  canonEntryIds: string[];
  narrativeThreadIds: string[];
  requiredClaimIds: string[];
  evidenceReview: 'pending' | 'approved';
  editorialApproval: 'pending' | 'approved';
  blockingWaiver: string;
  releaseDate: string;
  revision: number;
  needsReview: boolean;
}
export type Episode = EpisodePlan;
export interface EpisodeBeat {
  id: string;
  seriesId: string;
  episodeId: string;
  order: number;
  title: string;
  description: string;
  type: ArcBeatType;
  researchReferenceIds: string[];
  revision: number;
}
export interface EpisodeDependency {
  id: string;
  seriesId: string;
  seasonId: string;
  fromEpisodeId: string;
  toEpisodeId: string;
  type: EpisodeLinkType;
  description: string;
  status: 'proposed' | 'approved' | 'withdrawn';
  revision: number;
}
export interface NarrativeThread {
  id: string;
  seriesId: string;
  seasonId: string;
  title: string;
  description: string;
  category: string;
  status: 'draft' | 'active' | 'resolved';
  color: string;
  revision: number;
}
export interface ArcBeat {
  id: string;
  seriesId: string;
  threadId: string;
  episodeId: string;
  title: string;
  type: ArcBeatType;
  description: string;
  researchReferenceIds: string[];
  approval: CanonApproval;
  revision: number;
}
export interface SetupPayoffLink {
  id: string;
  seriesId: string;
  seasonId: string;
  threadId: string;
  setupBeatId: string;
  payoffBeatId: string | null;
  promise: string;
  status: 'open' | 'resolved';
  reviewStatus: 'pending' | 'approved';
  nonlinearReviewed: boolean;
  reviewRationale: string;
  revision: number;
}
/** IDs and captured versions only; canonical source/claim/evidence records stay in Research Lab. */
export interface ResearchReference {
  workspaceId?: string;
  id: string;
  seriesId: string;
  episodeId?: string;
  canonEntryId?: string;
  arcBeatId?: string;
  researchProjectId: string;
  sourceId: string;
  sourceSnapshotId: string;
  claimId?: string;
  claimRevision?: number;
  evidenceId?: string;
  findingId?: string;
  findingRevision?: number;
  linkedAt: string;
  reviewedAt: string | null;
  reviewState: 'pending' | 'reviewed';
  required: boolean;
}
export interface ContinuityIssue {
  id: string;
  seriesId: string;
  seasonId: string;
  code: string;
  severity: SeriesSeverity;
  title: string;
  explanation: string;
  episodeIds: string[];
  threadIds: string[];
  canonEntryIds: string[];
  researchReferenceIds: string[];
  suggestedAction: string;
  whyItMatters?: string;
  evidenceLocation?: string;
  matchedField?: string;
  matchedExcerpt?: string;
}
export type SetupLinkClassification =
  'open-question' | 'broken-reference' | 'linked-draft' | 'approved-resolution';
export interface EpisodeConceptMapping {
  id: string;
  seriesId: string;
  seasonId: string;
  conceptId: string;
  label: string;
  introducedInEpisodeId: string;
  introducedInBeatId?: string;
  requiredByEpisodeIds: string[];
  recapHint: string;
}
export interface ViewerEntryConceptItem {
  conceptId: string;
  label: string;
  introducedInEpisodeId: string;
  introducedInEpisodeTitle: string;
  introducedInEpisodeOrder: number;
  introducedInBeatId?: string;
  recapHint: string;
}
export interface ViewerEntryUpstreamIssue {
  episodeId: string;
  episodeTitle: string;
  episodeOrder: number;
  code: string;
  title: string;
  explanation: string;
  researchReferenceIds: string[];
}
export interface ViewerEntryResult {
  episodeId: string;
  mode: 'first-visit' | 'in-order' | 'custom';
  watchedEpisodeIds: string[];
  mappingKnown: boolean;
  missingConcepts: ViewerEntryConceptItem[];
  coveredConcepts: Omit<ViewerEntryConceptItem, 'recapHint'>[];
  upstreamIssues: ViewerEntryUpstreamIssue[];
}
export interface ReorderPreview {
  seasonId: string;
  nextEpisodeIds: string[];
  movedEpisodeIds: string[];
  newlyBrokenPrerequisites: ContinuityIssue[];
  displacedPayoffs: ContinuityIssue[];
  protectedEpisodeIds: string[];
  valid: boolean;
  error?: string;
}
export interface ReadinessAssessment {
  episodeId: string;
  planning: { complete: number; total: number; missing: string[] };
  evidenceReady: boolean;
  dependenciesReady: boolean;
  canonReady: boolean;
  editorialReady: boolean;
  scriptEligible: boolean;
  issues: ContinuityIssue[];
  blockers: string[];
  assessedRevision: number;
}
export type SeriesEntityKind =
  | 'series'
  | 'season'
  | 'blueprint'
  | 'audience'
  | 'promise'
  | 'bible'
  | 'canon'
  | 'editorial-rule'
  | 'visual-rule'
  | 'episode'
  | 'episode-beat'
  | 'thread'
  | 'beat'
  | 'dependency'
  | 'setup';
export type SeriesPatchValue = string | number | boolean | string[] | null;
export type SeriesPatch = Record<string, SeriesPatchValue>;
export type SeriesEntity =
  | Series
  | Season
  | SeriesBlueprint
  | AudienceProfile
  | SeriesPromise
  | SeriesBible
  | CanonEntry
  | EditorialRule
  | VisualStyleRule
  | EpisodePlan
  | EpisodeBeat
  | NarrativeThread
  | ArcBeat
  | EpisodeDependency
  | SetupPayoffLink;
export interface ImpactEpisodeDetail {
  episodeId: string;
  seasonId: string;
  relation: 'target' | 'direct' | 'downstream';
  protectedLocked: boolean;
  reasonPath: string;
  viaIds: string[];
}
export interface ResearchVersionSnapshot {
  referenceId: string;
  sourceId: string;
  sourceSnapshotId: string;
  currentSourceSnapshotId: string | null;
  claimId?: string;
  claimRevision?: number;
  currentClaimRevision: number | null;
  findingId?: string;
  findingRevision?: number;
  currentFindingRevision: number | null;
  reviewState: 'pending' | 'reviewed';
  issueCount: number;
}
export interface ChangeImpact {
  id: string;
  seriesId: string;
  targetKind: SeriesEntityKind;
  targetId: string;
  episodeIds: string[];
  directEpisodeIds?: string[];
  downstreamEpisodeIds?: string[];
  episodeDetails?: ImpactEpisodeDetail[];
  researchVersions?: ResearchVersionSnapshot[];
  threadIds: string[];
  canonEntryIds: string[];
  researchReferenceIds: string[];
  lockedEpisodeIds: string[];
  actions: string[];
  approvalState: 'pending' | 'approved' | 'rejected';
  simulated: true;
}
export interface ProposalFreshnessDiff {
  stale: boolean;
  targetRevisionChanged: boolean;
  currentBaseRevision: number | null;
  addedEpisodeIds: string[];
  removedEpisodeIds: string[];
  addedLockedEpisodeIds: string[];
  removedLockedEpisodeIds: string[];
  changedResearchVersions: {
    referenceId: string;
    sourceId: string;
    beforeSnapshot: string;
    afterSnapshot: string | null;
    beforeClaimRev: number | null;
    afterClaimRev: number | null;
    beforeIssues: number;
    afterIssues: number;
  }[];
  reasons: string[];
}
export interface ChangeProposal {
  id: string;
  seriesId: string;
  targetKind: SeriesEntityKind;
  targetId: string;
  baseRevision: number;
  changes: Readonly<SeriesPatch>;
  summary: string;
  rationale: string;
  actor: string;
  status: 'pending' | 'approved' | 'rejected' | 'applied';
  impact: ChangeImpact;
  createdAt: string;
  reviewedAt: string | null;
  simulated: true;
}
export interface AgentReviewProposal {
  id: string;
  seriesId: string;
  agentId: string;
  title: string;
  explanation: string;
  changeProposalId: string | null;
  episodeIds: string[];
  status: 'pending' | 'approved' | 'rejected';
  simulated: true;
}
export interface SeriesRevision {
  id: string;
  seriesId: string;
  targetKind: SeriesEntityKind;
  targetId: string;
  previousRevision: number;
  revision: number;
  actor: string;
  at: string;
  summary: string;
  approval: 'approved';
  before: SeriesEntity;
  after: SeriesEntity;
  restoredFromRevisionId?: string;
  affectedEpisodeIds: string[];
}
export interface SeriesEvent {
  id: string;
  seriesId: string;
  sequence: number;
  at: string;
  type:
    | 'created'
    | 'proposed'
    | 'approved'
    | 'rejected'
    | 'applied'
    | 'restored'
    | 'reordered'
    | 'workflow'
    | 'unlocked'
    | 'review';
  entityId: string;
  message: string;
  simulated: true;
}
export interface SeriesAgent {
  id: string;
  name: string;
  role: string;
  capability: string;
  skillIds: string[];
  configured: boolean;
  connected: false;
}
export interface SeriesSkillAssignment {
  id: string;
  agentId: string;
  requestedSkillId: string;
  skillId: string | null;
  views: SeriesView[];
  capability: string;
  mappingBasis: string;
}
export interface SeriesAgentRun {
  id: string;
  seriesId: string;
  agentId: string;
  episodeId: string | null;
  status: 'completed';
  proposalIds: string[];
  summary: string;
  at: string;
  simulated: true;
}
export interface HandoffBeatProvenance {
  id: string;
  revision: number;
  signature: string;
}
export interface HandoffResearchProvenance {
  id: string;
  sourceSnapshotId: string;
  claimRevision?: number;
  findingRevision?: number;
  reviewState: 'pending' | 'reviewed';
}
export interface SeriesProductionHandoff {
  schemaVersion?: 1;
  workspaceId?: string;
  id: string;
  seriesId: string;
  seasonId: string;
  episodeId: string;
  episodeRevision: number;
  destination: 'Script' | 'Storyboard' | 'Shot List' | 'Production Plan';
  objective: string;
  viewerPromise: string;
  viewerSuccessCriterion?: string;
  outline: string[];
  canonRevisions: { id: string; revision: number }[];
  researchReferenceIds: string[];
  researchProvenance?: HandoffResearchProvenance[];
  requiredClaimIds: string[];
  narrativeBeats: string[];
  beatProvenance?: HandoffBeatProvenance[];
  openIssues: string[];
  requestedAction: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  simulated: true;
  applied: false;
}
export interface SeriesState {
  schemaVersion: 1;
  workspace: Workspace;
  series: Series[];
  seasons: Season[];
  audiences: AudienceProfile[];
  promises: SeriesPromise[];
  blueprints: SeriesBlueprint[];
  bibles: SeriesBible[];
  canon: CanonEntry[];
  editorialRules: EditorialRule[];
  visualRules: VisualStyleRule[];
  episodes: EpisodePlan[];
  episodeBeats: EpisodeBeat[];
  dependencies: EpisodeDependency[];
  threads: NarrativeThread[];
  arcBeats: ArcBeat[];
  setups: SetupPayoffLink[];
  researchReferences: ResearchReference[];
  revisions: SeriesRevision[];
  proposals: ChangeProposal[];
  impacts: ChangeImpact[];
  agentProposals: AgentReviewProposal[];
  agents: SeriesAgent[];
  skillAssignments: SeriesSkillAssignment[];
  agentRuns: SeriesAgentRun[];
  events: SeriesEvent[];
  handoffs: SeriesProductionHandoff[];
  conceptMappings?: EpisodeConceptMapping[];
}
export interface SeriesResearchAdapter {
  load(): ResearchState;
  inspect(reference: ResearchReference): ResearchReferenceInspection;
  refresh(): void;
}
export interface ResearchReferenceInspection {
  reference: ResearchReference;
  source: ResearchState['sources'][number] | undefined;
  snapshot: ResearchState['snapshots'][number] | undefined;
  claim: ResearchState['claims'][number] | undefined;
  evidence: ResearchState['evidence'][number] | undefined;
  finding: ResearchState['findings'][number] | undefined;
  citation: string;
  issues: string[];
  stale: boolean;
  readOnly: true;
}
export interface SeriesSkillCatalog {
  skills(): ResearchSkill[];
  resolve(id: string): ResearchSkill | undefined;
}
export interface SeriesRepository {
  load(): SeriesState;
  save(state: SeriesState): void;
}
export interface SeriesPersistenceAdapter {
  available: boolean;
  load(): Promise<SeriesState | null>;
  save(state: SeriesState): Promise<void>;
}
export interface SeriesNativeAdapter {
  connected: false;
  request(operation: string, entityId: string): Promise<{ available: false; reason: string }>;
}
export interface SeriesUndoAdapter {
  available: false;
  reason: string;
}
