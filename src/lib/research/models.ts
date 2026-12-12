export type ResearchView =
  'overview' | 'discovery' | 'evidence' | 'skills' | 'runs' | 'synthesis' | 'vaults';
export type ResearchLens =
  | 'Scientific'
  | 'Technical'
  | 'Historical'
  | 'Human-Centric'
  | 'Comparative'
  | 'Clinical'
  | 'Market'
  | 'Workflow'
  | 'Content';
export type ResearchPhase =
  'plan' | 'discover' | 'screen' | 'extract' | 'verify' | 'synthesize' | 'handoff';
export type SkillPhase = 'Plan' | 'Discover' | 'Evaluate' | 'Verify' | 'Synthesize' | 'Handoff';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type ClaimStatus = 'unreviewed' | 'supported' | 'challenged' | 'insufficient';
export type SourceType =
  'Paper' | 'Report' | 'Article' | 'Video' | 'Archive' | 'Dataset' | 'Document';
export type EvidenceRelation = 'supports' | 'contradicts' | 'contextualizes';
export interface Workspace {
  id: string;
  name: string;
}
export interface ResearchProject {
  id: string;
  workspaceId: string;
  title: string;
  subtitle: string;
  objective: string;
  audience: string;
  domain: 'technology' | 'medical' | 'history';
  tags: string[];
  lens: ResearchLens;
  image: number;
  status: 'in-progress' | 'review';
  scope: string;
  revision: number;
  productionStages: {
    name: string;
    status: 'Not Started' | 'Planned' | 'In Progress' | 'Blocked' | 'Complete';
  }[];
}
export interface ResearchQuestion {
  id: string;
  projectId: string;
  text: string;
  status: 'open' | 'addressed';
  origin?: import('../types/production.ts').RevisionRef;
  reviewer?: string;
}
export interface ResearchQuery {
  id: string;
  projectId: string;
  text: string;
  lens: ResearchLens;
  mode: SearchMode;
  createdAt: string;
  saved: boolean;
}
export type SearchMode = 'Web' | 'Academic' | 'Local';
export interface ResearchSource {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  publisher: string;
  year: number;
  type: SourceType;
  credibility: 'high' | 'medium' | 'unassessed';
  relevance: 'high' | 'medium';
  questionIds: string[];
  bookmarked: boolean;
  collected: boolean;
  tags: string[];
  currentSnapshotId: string;
  image: number;
  lineage: 'original' | 'secondary' | 'reproduced' | 'independent' | 'uncertain';
  derivedFromSourceId?: string;
  independenceGroup: string;
  citation: string;
  url?: string;
  illustrative: true;
}
export interface SourceSnapshot {
  id: string;
  sourceId: string;
  version: number;
  capturedAt: string;
  content: string;
  contentHash: string;
  immutable: true;
}
export interface SourceSpan {
  id: string;
  snapshotId: string;
  text: string;
  locator: string;
  kind: 'paragraph' | 'page' | 'timestamp';
}
export interface EvidenceItem {
  id: string;
  projectId: string;
  sourceSpanId: string;
  summary: string;
  quality: 'strong' | 'moderate' | 'weak';
  extractedBy: 'fixture' | 'local-demo';
  reviewStatus: ReviewStatus;
}
export interface Claim {
  id: string;
  projectId: string;
  text: string;
  status: ClaimStatus;
  revision: number;
  productionRelevance: string;
}
export interface ClaimEvidenceLink {
  id: string;
  claimId: string;
  evidenceId: string;
  relation: EvidenceRelation;
  rationale: string;
  reviewStatus: ReviewStatus;
  reviewerId?: string;
  reviewedAt?: string;
}
export interface ValidationDecision {
  id: string;
  claimId: string;
  claimRevision: number;
  decision: ClaimStatus;
  rationale: string;
  reviewerId: string;
  reviewedAt: string;
  evidenceLinkIds: string[];
  illustrative: true;
}
export interface ResearchFinding {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  claimIds: string[];
  evidenceIds: string[];
  reviewStatus: ReviewStatus;
  limitations: string[];
  revision: number;
}
export interface ResearchInsight {
  id: string;
  projectId: string;
  title: string;
  description: string;
  findingIds: string[];
  kind: 'evidence' | 'creative-hypothesis';
  reviewStatus: ReviewStatus;
}
export interface ResearchSkillManifest {
  skillId: string;
  version: string | null;
  runtime: 'python' | 'typescript' | 'rust' | 'external' | null;
  inputSchema: unknown;
  outputSchema: unknown;
  requiredCapabilities: string[] | null;
  dependencies: string[] | null;
  timeoutMs: number | null;
  auditStatus: string;
  executableStatus: 'unavailable' | 'unverified' | 'ready' | 'blocked';
}
export interface ResearchSkill {
  id: string;
  name: string;
  description: string;
  lifecycleStage: string;
  registryStatus: string;
  quality: number;
  scriptCount: number;
  findingCount: number;
  scriptReferences: string[];
  phases: SkillPhase[];
  capabilityTags: string[];
  manifest: ResearchSkillManifest;
}
export interface RegistrySnapshot {
  generated: string;
  sourcePath: string;
  sha256: string;
  totalSkills: number;
  totalScripts: number;
  totalFindings: number;
  stages: { name: string; skills: number; scripts: number; findings: number }[];
  skills: ResearchSkill[];
}
export interface SkillConfiguration {
  skillId: string;
  input: string;
  timeoutMs: number;
  capabilities: string[];
  reviewed: boolean;
}
export interface SkillExecution {
  id: string;
  runId: string;
  skillId: string;
  status: 'planned' | 'simulated' | 'blocked';
  warnings: string[];
  simulated: true;
}
export interface ResearchAgent {
  id: string;
  name: string;
  responsibility: string;
  skillIds: string[];
  configured: boolean;
  connected: false;
}
export interface ResearchTool {
  id: string;
  name: string;
  kind: 'search' | 'retrieval' | 'export';
  connected: false;
  description: string;
}
export interface ResourceBudget {
  timeoutMs: number;
  maxSources: number;
  maxParallel: number;
  tokenBudget: number | null;
  costLimit: number | null;
  capabilities: string[];
  enforced: false;
}
export interface ResearchRequest {
  projectId: string;
  objective: string;
  questionIds: string[];
  sourceIds: string[];
  skillIds: string[];
  agentIds: string[];
  mode: SearchMode;
  depth: 'quick' | 'standard' | 'deep';
  scenario: 'complete' | 'review' | 'blocked' | 'failure';
  budget: ResourceBudget;
}
export type RunStatus =
  'running' | 'needs-review' | 'blocked' | 'cancelled' | 'completed' | 'failed';
export interface ResearchRun {
  id: string;
  projectId: string;
  objective: string;
  request: ResearchRequest;
  status: RunStatus;
  phase: ResearchPhase;
  stages: Record<ResearchPhase, 'pending' | 'running' | 'complete' | 'blocked'>;
  lastSequence: number;
  warnings: string[];
  outputIds: string[];
  createdAt: string;
  gateResolved: boolean;
  simulated: true;
}
export type ResearchEventData =
  | { type: 'run.created'; request: ResearchRequest }
  | { type: 'phase.advanced'; completed: ResearchPhase; next: ResearchPhase }
  | { type: 'review.requested'; message: string }
  | { type: 'run.blocked'; message: string }
  | { type: 'run.resumed'; message: string }
  | { type: 'run.warning'; message: string }
  | { type: 'run.cancelled'; message: string }
  | { type: 'run.failed'; message: string }
  | { type: 'run.completed'; outputIds: string[] };
export interface ResearchEvent<T = ResearchEventData> {
  eventId: string;
  runId: string;
  sequence: number;
  emittedAt: string;
  type: ResearchEventData['type'];
  data: T;
  schemaVersion: 1;
}
export interface ResearchGap {
  id: string;
  projectId: string;
  title: string;
  kind: 'primary-source' | 'independence' | 'contradiction' | 'citation' | 'contract';
  claimId?: string;
  status: 'open' | 'reviewed';
}
export interface ReviewQueueItem {
  id: string;
  projectId: string;
  title: string;
  kind: 'claim' | 'run' | 'handoff' | 'revision';
  entityId: string;
  status: ReviewStatus;
  rationale: string;
}
export interface ResearchNote {
  id: string;
  projectId: string;
  title: string;
  text: string;
  sourceIds: string[];
  updatedAt: string;
}
export interface VisualReference {
  id: string;
  projectId: string;
  title: string;
  sourceId: string;
  image: number;
  rights: 'unverified';
  proposedUse: string;
}
export interface ResearchDossier {
  id: string;
  projectId: string;
  title: string;
  findingIds: string[];
  claimIds: string[];
  snapshotIds: string[];
  reviewStatus: ReviewStatus;
}
export interface ResearchCollection {
  id: string;
  projectId: string;
  name: string;
  description: string;
  sourceIds: string[];
  findingIds: string[];
  dossierIds: string[];
  noteIds: string[];
  archived: boolean;
}
export interface ResearchSnapshot {
  id: string;
  projectId: string;
  title: string;
  createdAt: string;
  sourceSnapshotIds: string[];
  claimRevisions: { claimId: string; revision: number }[];
  findingRevisions: { findingId: string; revision: number }[];
}
export type ProductionDestination =
  | 'Ideas Lab'
  | 'Series Studio'
  | 'Script'
  | 'Storyboard'
  | 'Shot List'
  | 'Production Plan'
  | 'Media Intelligence';
export interface ProductionArtifact {
  id: string;
  projectId: string;
  title: string;
  kind: 'idea' | 'script' | 'scene' | 'episode' | 'plan';
  findingIds: string[];
  claimIds: string[];
  status: 'draft' | 'approved';
  needsReview: boolean;
}
export interface ProductionHandoff {
  schemaVersion?: 1;
  workspaceId?: string;
  id: string;
  projectId: string;
  destination: ProductionDestination;
  proposedOperation: string;
  findingIds: string[];
  claimIds: string[];
  sourceIds: string[];
  snapshotIds: string[];
  evidenceLinks: ClaimEvidenceLink[];
  validation: { claimId: string; status: ClaimStatus; revision: number }[];
  findingRevisions: { findingId: string; revision: number; reviewStatus: ReviewStatus }[];
  evidenceReview: {
    evidenceId: string;
    sourceSpanId: string;
    summary: string;
    quality: EvidenceItem['quality'];
    reviewStatus: ReviewStatus;
  }[];
  limitations: string[];
  approvalState: ReviewStatus;
  createdAt: string;
  simulated: true;
  applied: false;
}
export interface ClaimChallenge {
  id: string;
  projectId: string;
  claimId: string;
  claimRevision: number;
  supportingIds: string[];
  conflictingIds: string[];
  weaknesses: string[];
  missingInformation: string[];
  recommendations: string[];
  simulated: true;
}
export interface RevisionImpact {
  id: string;
  projectId: string;
  sourceId: string;
  previousSnapshotId: string;
  nextSnapshotId: string;
  evidenceIds: string[];
  claimIds: string[];
  findingIds: string[];
  artifactIds: string[];
  dossierIds: string[];
  acknowledged: boolean;
}
export interface ResearchState {
  schemaVersion: 1;
  workspace: Workspace;
  projects: ResearchProject[];
  questions: ResearchQuestion[];
  queries: ResearchQuery[];
  sources: ResearchSource[];
  snapshots: SourceSnapshot[];
  spans: SourceSpan[];
  evidence: EvidenceItem[];
  claims: Claim[];
  links: ClaimEvidenceLink[];
  decisions: ValidationDecision[];
  findings: ResearchFinding[];
  insights: ResearchInsight[];
  agents: ResearchAgent[];
  tools: ResearchTool[];
  runs: ResearchRun[];
  events: ResearchEvent[];
  executions: SkillExecution[];
  gaps: ResearchGap[];
  reviews: ReviewQueueItem[];
  notes: ResearchNote[];
  visuals: VisualReference[];
  dossiers: ResearchDossier[];
  collections: ResearchCollection[];
  researchSnapshots: ResearchSnapshot[];
  artifacts: ProductionArtifact[];
  handoffs: ProductionHandoff[];
  challenges: ClaimChallenge[];
  impacts: RevisionImpact[];
  selectedSkillIds: string[];
  skillConfigurations: SkillConfiguration[];
}
export interface SearchRequest {
  projectId: string;
  query: string;
  lens: ResearchLens;
  mode: SearchMode;
  sourceTypes: SourceType[];
  minCredibility: 'all' | 'high';
  minYear: number;
  signal?: AbortSignal;
  limit: number;
}
export interface SearchResult {
  providerId: string;
  sourceIds: string[];
  query: string;
  warnings: string[];
  partial: boolean;
  cost: null;
  simulated: true;
}
export interface ResearchSearchProvider {
  providerId: string;
  search(request: SearchRequest): Promise<SearchResult>;
}
/** Normalized, reference-only result boundary; providers cannot replace canonical records. */
export interface ResearchResult {
  schemaVersion: 1;
  runId: string;
  projectId: string;
  throughSequence: number;
  status: ResearchRun['status'];
  sourceIds: string[];
  evidenceIds: string[];
  claimIds: string[];
  findingIds: string[];
  dossierIds: string[];
  handoffIds: string[];
  warnings: string[];
  partial: boolean;
  simulated: boolean;
}
export interface ResearchExecutionAdapter {
  createRun(request: ResearchRequest): Promise<ResearchRun>;
  cancelRun(runId: string): Promise<void>;
  getRun(runId: string): Promise<ResearchRun>;
  getEvents(runId: string, afterSequence?: number): Promise<ResearchEvent[]>;
}
export interface ResearchRepository {
  load(): ResearchState;
  save(state: ResearchState): void;
}
export type ResearchSelection = {
  kind: 'source' | 'claim' | 'finding' | 'run' | 'collection' | 'handoff';
  id: string;
} | null;
