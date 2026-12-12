import type { PreviewOrigin } from '../types/production.ts';
/** Frontend fixture contracts. Nothing in this domain executes or persists externally. */
export type ReviewStatus = 'proposed' | 'approved' | 'rejected';
export type AnnotationKind =
  'ocr' | 'visual_event' | 'concept' | 'claim' | 'quote' | 'key_moment' | 'comment';
export type SearchKind = 'all' | 'speech' | 'speakers' | AnnotationKind;
export type LanguageView = 'original' | 'en' | 'ar';
export type InspectorView =
  'details' | 'moment' | 'concepts' | 'evidence' | 'quotes' | 'council' | 'edit' | 'history';
export interface MediaAsset {
  id: string;
  name: string;
  durationMs: number;
  thumbnail: string | null;
  playableUrl: null;
}
export interface TranscriptDocument {
  workspaceId: string;
  id: string;
  projectId: string;
  mediaAssetId: string;
  title: string;
  subtitle: string;
  language: 'en' | 'mixed';
  revision: number;
  status: 'draft' | 'reviewed';
  simulated: true;
}
export interface TranscriptWord {
  id: string;
  segmentId: string;
  text: string;
  startMs: number;
  endMs: number;
  asrConfidence: number;
}
export interface TranscriptSegment {
  id: string;
  transcriptId: string;
  speakerId: string;
  startMs: number;
  endMs: number;
  language: 'en' | 'ar' | 'mixed';
  originalText: string;
  correctedText: string | null;
  reviewStatus: 'unreviewed' | 'reviewed';
  flags: ('noise' | 'overlap' | 'low-confidence')[];
}
export interface SpeakerIdentity {
  id: string;
  name: string;
  role: string;
}
export interface TranscriptAnnotation {
  id: string;
  segmentId: string;
  type: AnnotationKind;
  text: string;
  startMs: number;
  endMs: number;
  sourceRevision: number;
  needsReview: boolean;
  reviewStatus: ReviewStatus;
}
export interface VisualObservation {
  id: string;
  segmentId: string;
  timeMs: number;
  label: string;
  description: string;
  thumbnail: string | null;
}
export interface OCRObservation {
  id: string;
  segmentId: string;
  timeMs: number;
  text: string;
  confidence: number;
}
export interface Concept {
  id: string;
  label: string;
  description: string;
  segmentIds: string[];
  matchingConfidence: number;
}
export interface SemanticMoment {
  id: string;
  segmentId: string;
  title: string;
  annotationId: string;
  sourceRevision: number;
}
export interface QuoteRecord {
  id: string;
  transcriptId: string;
  mediaAssetId: string;
  sourceRevision: number;
  range: SourceRange;
  speakerId: string;
  needsReview: boolean;
}
export interface ClaimReference {
  id: string;
  segmentId: string;
  text: string;
  status: 'supported' | 'needs-review' | 'contradicted';
  sourceIds: string[];
  rationale: string;
  sourceRevision: number;
  needsReview: boolean;
}
export interface EvidenceReference {
  id: string;
  title: string;
  publisher: string;
  excerpt: string;
  limitations: string;
  simulated: true;
}
export interface EditorialRecommendation {
  id: string;
  role:
    | 'Transcript Strategist'
    | 'Story Advisor'
    | 'Source Auditor'
    | 'Multimodal Analyst'
    | 'Studio Handoff Planner';
  segmentId: string;
  title: string;
  rationale: string;
  sourceIds: string[];
  action: 'key_moment' | 'review_request' | 'visual_event' | 'edit';
  status: ReviewStatus;
  sourceRevision: number;
}
export interface Translation {
  id: string;
  segmentId: string;
  sourceRevision: number;
  language: 'en' | 'ar';
  text: string;
  revision: number;
  needsReview: boolean;
}
export interface SourceRange {
  id: string;
  segmentId: string;
  startMs: number;
  endMs: number;
  wordIds: string[];
  text: string;
}
export interface EditProposal {
  id: string;
  transcriptId: string;
  mediaAssetId: string;
  sourceTranscriptRevision: number;
  title: string;
  sourceRanges: SourceRange[];
  status: 'draft' | 'approved' | 'rejected';
  applied: false;
}
export interface ProductionHandoffPreview extends PreviewOrigin {
  id: string;
  transcriptId: string;
  mediaAssetId: string;
  sourceTranscriptRevision: number;
  destination: 'Script' | 'Storyboard' | 'Studio';
  proposalId: string | null;
  ranges: SourceRange[];
  claimIds: string[];
  status: 'preview' | 'approved';
  applied: false;
}
export interface TranscriptRevision {
  id: string;
  revision: number;
  segmentId: string;
  before: string;
  after: string;
  reason: string;
  affectedIds: string[];
}
export interface ResearchReviewRequest {
  id: string;
  claimId: string | null;
  segmentId: string;
  sourceRevision: number;
  reason: string;
  status: 'local-preview';
}
export interface TranscriptBundle {
  document: TranscriptDocument;
  asset: MediaAsset;
  segments: TranscriptSegment[];
  words: TranscriptWord[];
  speakers: SpeakerIdentity[];
  annotations: TranscriptAnnotation[];
  observations: VisualObservation[];
  ocr: OCRObservation[];
  concepts: Concept[];
  moments: SemanticMoment[];
  quotes: QuoteRecord[];
  claims: ClaimReference[];
  references: EvidenceReference[];
  recommendations: EditorialRecommendation[];
  translations: Translation[];
  proposals: EditProposal[];
  handoffs: ProductionHandoffPreview[];
  revisions: TranscriptRevision[];
  reviewRequests: ResearchReviewRequest[];
}
export interface SearchHit {
  id: string;
  kind: SearchKind;
  segmentId: string;
  startMs: number;
  endMs: number;
  text: string;
  wordIds: string[];
  alignment: 'words' | 'segment' | 'observation';
}
