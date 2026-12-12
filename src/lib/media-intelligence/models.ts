export type ID = string;

export type SearchModality = 'transcript' | 'visual' | 'ocr' | 'audio' | 'metadata';

export type SearchMode =
  | 'all'
  | 'assets'
  | 'moments'
  | 'segments'
  | 'transcript'
  | 'visual'
  | 'ocr'
  | 'audio'
  | 'metadata';

export type ObservationReviewStatus = 'machine-generated' | 'human-reviewed' | 'rejected';

export type IndexFreshnessStatus =
  'up-to-date' | 'stale-revision' | 'partial' | 'unindexed' | 'error';

export type MediaType = 'video' | 'audio' | 'image' | 'other';

export type RightsStatus = 'use-allowed' | 'restricted' | 'permission-pending' | 'unknown';

export type ResultLevel = 'asset' | 'segment' | 'moment';

export type MediaDetailMode =
  'transcript' | 'text-edit' | 'speakers' | 'translations' | 'captions' | 'summary';

export type SortKey = 'relevance' | 'title' | 'duration' | 'timecode' | 'freshness';

export interface MediaSegmentRef {
  workspaceId: ID;
  assetId: ID;
  assetRevisionId: ID;
  startMs: number;
  endMs: number;
}

export type MediaTarget =
  | {
      kind: 'asset';
      workspaceId: ID;
      assetId: ID;
      assetRevisionId: ID;
    }
  | {
      kind: 'segment';
      segment: MediaSegmentRef;
    };

export interface MediaObservation {
  id: ID;
  target: MediaTarget;
  modality: SearchModality;
  label: string;
  description: string;
  matchedSnippet?: string;
  searchTerms?: string[];
  analyzerId: string;
  analyzerVersion: string;
  indexRevisionId: ID;
  reviewStatus: ObservationReviewStatus;
  /** Documented deterministic fixture signal (never presented as real AI confidence). */
  demoSignalWeight?: number;
}

export interface MediaSearchHit {
  id: ID;
  target: MediaTarget;
  resultKind: ResultLevel;
  title: string;
  assetLabel: string;
  mediaType: MediaType;
  matchedObservationIds: ID[];
  matchedModalities: SearchModality[];
  explanation: string;
  indexRevisionId: ID;
  rightsStateRef?: ID;
  rightsStatus: RightsStatus;
  rightsSummary: string;
  freshnessStatus: IndexFreshnessStatus;
  /** Deterministic fixture ranking value; always labeled as Demo Relevance Score. */
  demoScore: number;
}

export interface AssetIndexState {
  assetId: ID;
  assetRevisionId: ID;
  indexedAssetRevisionId?: ID;
  indexRevisionId?: ID;
  status: IndexFreshnessStatus;
  indexedModalities: SearchModality[];
  errorMessage?: string;
  lastCheckedLabel: string;
}

/**
 * Read-only reference to canonical Library rights metadata.
 * Media Intelligence never grants clearance; missing rights resolve to 'unknown'.
 */
export interface LibraryRightsRef {
  id: ID;
  assetId: ID;
  workspaceId: ID;
  status: RightsStatus;
  summary: string;
  policyNote: string;
}

export interface TranscriptSegment {
  id: ID;
  assetId: ID;
  speakerLabel: string;
  language: string;
  direction: 'ltr' | 'rtl' | 'auto';
  startMs: number;
  endMs: number;
  text: string;
  revisionId: ID;
}

export interface TextEditOverlay {
  id: ID;
  segmentId: ID;
  assetId: ID;
  proposedText: string;
  note: string;
  updatedAt: string;
  status: 'local-overlay' | 'proposal-preview';
}

export interface SpeakerCluster {
  id: ID;
  clusterLabel: string;
  segmentIds: ID[];
  speakingTimeMs: number;
  note: string;
}

export interface TranslationSegment {
  id: ID;
  sourceSegmentId: ID;
  sourceLanguage: string;
  targetLanguage: string;
  direction: 'ltr' | 'rtl' | 'auto';
  startMs: number;
  endMs: number;
  sourceText: string;
  translatedText: string;
  revisionId: ID;
}

export interface CaptionCue {
  id: ID;
  assetId: ID;
  startMs: number;
  endMs: number;
  text: string;
  language: string;
  validationFlags: string[];
}

export interface AssetSummaryFixture {
  assetId: ID;
  revisionId: ID;
  headline: string;
  bullets: string[];
  sourceTimeRanges: { startMs: number; endMs: number; label: string }[];
  disclaimer: string;
}

/**
 * Read-only frontend projection of a canonical Library asset.
 * Library owns canonical assets, files, revisions, metadata and rights references.
 */
export interface LibraryAssetFixture {
  id: ID;
  assetRevisionId: ID;
  workspaceId: ID;
  workspaceName: string;
  projectId: ID;
  projectLabel: string;
  seasonLabel: string;
  title: string;
  sourceReference: string;
  mediaType: MediaType;
  sourceState: 'original' | 'proxy-reviewed' | 'archival';
  thumbnailPath: string;
  dimensions?: string;
  frameRate?: string;
  durationMs: number | null;
  language: string;
  tags: string[];
  description: string;
  rightsRefId?: ID;
  requiresResearchVerification?: boolean;
  metadataNotes?: string;
  demoAliases?: string[];
}

export interface MediaWorkspaceInfo {
  id: ID;
  name: string;
  genre: string;
  description: string;
}

export type FilterField =
  'modality' | 'mediaType' | 'projectId' | 'language' | 'reviewStatus' | 'rightsAllowed';

export type FilterOperator = 'eq' | 'neq' | 'in' | 'contains';

export interface FilterCondition {
  kind: 'condition';
  field: FilterField;
  operator: FilterOperator;
  value: string | string[] | boolean;
}

export interface FilterGroup {
  kind: 'group';
  combinator: 'AND' | 'OR';
  children: Array<FilterCondition | FilterGroup>;
}

export interface SmartCollection {
  id: ID;
  workspaceId: ID;
  name: string;
  description?: string;
  queryText: string;
  filterAst: FilterGroup;
  querySchemaVersion: string;
  snapshotRevisionId?: ID;
  snapshotCreatedAt?: string;
  snapshotHitIds?: ID[];
}

export type HandoffTarget =
  | 'library'
  | 'research'
  | 'ideas'
  | 'story-intelligence'
  | 'storyboard'
  | 'shot-list'
  | 'blueprint'
  | 'runway'
  | 'studio';

export interface DiscoveryHandoff {
  id: ID;
  workspaceId: ID;
  projectId?: ID;
  targetModule: HandoffTarget;
  source: MediaTarget;
  indexRevisionId: ID;
  observationIds: ID[];
  contextNote: string;
  rightsStateRef?: ID;
  rightsStatus: RightsStatus;
  warnings: string[];
  status: 'draft' | 'reviewed';
  dispatched: false;
  navigationHref?: string;
}

export interface DiscoveryFilterState {
  projectId: string;
  season: string;
  mediaTypes: MediaType[];
  sourceState: string;
  language: string;
  minDurationSec: number | null;
  maxDurationSec: number | null;
  rightsStatuses: RightsStatus[];
  freshnessStatuses: IndexFreshnessStatus[];
  reviewStatuses: ObservationReviewStatus[];
}

export interface CollectionActivityEvent {
  id: ID;
  workspaceId: ID;
  label: string;
  delta: string;
  timestamp: string;
}

export interface MediaSkillAdapter {
  requestedId: string;
  skillId: string;
  name: string;
  capability: string;
  lifecycleStage: string;
  registryStatus: string;
  auditStatus: string;
  findingCount: number;
  scriptCount: number;
  connectionStatus: 'Skill Adapter — Not Connected';
  executable: false;
  inputContract: string;
  outputContract: string;
  relevantModule: string;
  scopeLimitations: string;
}

export type AdvisorRole =
  | 'Query Refinement'
  | 'B-roll Discovery'
  | 'Source Context Review'
  | 'Asset Reference Planning'
  | 'Rights Reminder'
  | 'Handoff Preparation';

export interface AdvisorRecommendation {
  id: ID;
  role: AdvisorRole;
  title: string;
  explanation: string;
  assumptions: string[];
  skillId: string;
  actionLabel?: string;
  suggestedQuery?: string;
  simulated: true;
}

export interface MediaWorkspaceDataset {
  schemaVersion: 1;
  workspaces: MediaWorkspaceInfo[];
  assets: LibraryAssetFixture[];
  rights: LibraryRightsRef[];
  indexStates: AssetIndexState[];
  observations: MediaObservation[];
  transcripts: TranscriptSegment[];
  speakers: Record<ID, SpeakerCluster[]>;
  translations: TranslationSegment[];
  captions: CaptionCue[];
  summaries: AssetSummaryFixture[];
  collections: SmartCollection[];
  overlays: TextEditOverlay[];
  activity: CollectionActivityEvent[];
}
