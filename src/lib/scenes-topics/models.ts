import type { PreviewOrigin } from '../types/production.ts';
import type { MediaAsset } from '../transcript/models';
export type ID = string;
export interface Interval {
  startMs: number;
  endMs: number;
}
export interface MediaAssetReference extends MediaAsset {
  workspaceId: ID;
  sourceRevision: number;
  title: string;
  subtitle: string;
  projectId: string;
  fixture: true;
}
export interface EditorialScene extends Interval {
  id: ID;
  workspaceId: ID;
  mediaAssetId: ID;
  sourceRevision: number;
  title: string;
  summary: string;
  reviewStatus: 'proposed' | 'reviewed';
  number: number;
  revision: number;
  thumbnail: string | null;
  bookmarked: boolean;
  notes: string;
  referenceIds: ID[];
}
export interface Shot extends Interval {
  id: ID;
  mediaAssetId: ID;
  representativeFrameId?: ID;
}
export interface Topic {
  id: ID;
  workspaceId: ID;
  canonicalName: string;
  aliases: string[];
  parentTopicId?: ID;
  category: 'core' | 'context' | 'technique';
  color: string;
}
export interface TopicOccurrence extends Interval {
  id: ID;
  topicId: ID;
  mediaAssetId: ID;
  modality: 'speech' | 'ocr' | 'visual' | 'mixed';
  detectionRunId: ID;
  modelRelevance?: number;
  referenceIds: ID[];
  context: string;
}
export interface SceneTopicLink {
  id: ID;
  sceneId: ID;
  topicId: ID;
  occurrenceIds: ID[];
  evidenceReferenceIds: ID[];
  reviewStatus: 'proposed' | 'approved' | 'rejected';
  explanation: string;
  strength: 'high' | 'medium' | 'low';
  strengthSource: 'fixture';
  needsReview: boolean;
  reviewedSceneRevision: number | null;
}
export interface ConceptReference {
  id: ID;
  name: string;
  aliases: string[];
  type: 'definition' | 'mechanism' | 'technical term' | 'object';
  description: string;
  topicIds: ID[];
  sceneIds: ID[];
  referenceIds: ID[];
  ontologyReference?: string;
  reviewStatus: 'proposed' | 'reviewed' | 'ambiguous';
}
/** Read-only locator; authoritative text and verification remain with their owner. */
export interface EvidenceReference {
  id: ID;
  owner: 'Transcript' | 'Research' | 'Media' | 'Key Moments';
  kind: 'transcript' | 'ocr' | 'visual' | 'research' | 'key_moment';
  targetId: ID;
  targetRevision: number;
  mediaAssetId?: ID;
  interval?: Interval;
  label: string;
}
export type OpportunityType =
  | 'explainer'
  | 'comparison'
  | 'visualization'
  | 'clip'
  | 'research_followup'
  | 'educational_breakdown'
  | 'topic_deep_dive';
export type Destination =
  'Ideas Lab' | 'Script' | 'Storyboard' | 'Key Moments' | 'Research Lab' | 'Studio';
export interface EditorialOpportunity {
  id: ID;
  sourceSceneIds: ID[];
  topicIds: ID[];
  type: OpportunityType;
  rationale: string;
  status: 'draft' | 'approved' | 'rejected' | 'in_review';
  title: string;
  durationMs: number;
  referenceIds: ID[];
  destination: Destination;
  sceneRevisions: Record<ID, number>;
  revision: number;
  needsReview: boolean;
}
export type AdvisorRole =
  'Content Optimizer' | 'Comparison Builder' | 'Teaching Designer' | 'Quality Reviewer';
export interface EditorialRecommendation {
  id: ID;
  role: AdvisorRole;
  sceneIds: ID[];
  topicIds: ID[];
  action: OpportunityType;
  title: string;
  explanation: string;
  referenceIds: ID[];
  priority: 'normal' | 'high';
  status: 'proposed' | 'approved' | 'rejected' | 'dismissed';
  createdAt: string;
  origin: 'simulated';
  sceneRevisions: Record<ID, number>;
}
export interface SceneBoundaryDraft extends Interval {
  sceneId: ID;
  basedOnRevision: number;
  notes: string;
  reason: string;
}
export interface SceneRevision {
  id: ID;
  sceneId: ID;
  revision: number;
  before: Interval;
  after: Interval;
  previousNotes: string;
  notes: string;
  reason: string;
  affectedLinkIds: ID[];
  affectedOpportunityIds: ID[];
}
export interface HandoffPreview extends PreviewOrigin {
  id: ID;
  opportunityId: ID;
  opportunityRevision: number;
  destination: Destination;
  mediaAssetId: ID;
  sourceRevision: number;
  sceneRevisions: Record<ID, number>;
  ranges: (Interval & { sceneId: ID })[];
  topicIds: ID[];
  referenceIds: ID[];
  status: 'preview' | 'approved';
  applied: false;
}
export interface ReviewEvent {
  id: ID;
  entityId: ID;
  action: string;
  rationale: string;
}
export interface SceneTopicData {
  id: ID;
  asset: MediaAssetReference;
  scenes: EditorialScene[];
  shots: Shot[];
  topics: Topic[];
  occurrences: TopicOccurrence[];
  links: SceneTopicLink[];
  concepts: ConceptReference[];
  references: EvidenceReference[];
  opportunities: EditorialOpportunity[];
  recommendations: EditorialRecommendation[];
  revisions: SceneRevision[];
  handoffs: HandoffPreview[];
  events: ReviewEvent[];
  waveform: number[];
}
export interface SceneSelection {
  sceneId: ID;
  topicId: ID;
  conceptId: ID;
  occurrenceId: ID;
  opportunityId: ID;
  timeMs: number;
}
export interface SceneTopicMatrixCell {
  sceneId: ID;
  topicId: ID;
  occurrenceIds: ID[];
  overlapMs: number;
  linkId: ID | null;
  strength: SceneTopicLink['strength'] | 'none';
  reviewStatus: SceneTopicLink['reviewStatus'] | 'unlinked';
  needsReview: boolean;
}
export type SceneView =
  | 'overview'
  | 'topics'
  | 'concepts'
  | 'source'
  | 'related'
  | 'opportunities'
  | 'history'
  | 'relationship';
