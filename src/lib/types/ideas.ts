export type IdeaView = 'board' | 'timeline' | 'clusters' | 'mutation' | 'vault';
export type IdeaStatus = 'signal' | 'candidate' | 'selected' | 'ready';
export type IdeaPhase =
  'inspiration' | 'research' | 'development' | 'refinement' | 'approval' | 'ready';
export type Priority = 'High' | 'Medium' | 'Low';
export interface Idea {
  workspaceId: string;
  projectId: string;
  revision: number;
  sourceRefs: string[];
  clusterIds: string[];
  parentIdeaId?: string;
  constraints: string[];
  editorialApproval: 'pending' | 'approved';
  history: { revision: number; summary: string; at: string }[];
  id: string;
  title: string;
  description: string;
  status: IdeaStatus;
  phase: IdeaPhase;
  cluster: string;
  priority: Priority;
  tags: string[];
  image: number;
  impact: number;
  saved: boolean;
  audience: string;
  hook: string;
  outcome: string;
  duration: string;
  shots: number;
  sourceId?: string;
  notes: string;
}
export type SourceType = 'Web' | 'Articles' | 'Papers' | 'Scripts' | 'Images' | 'Video' | 'Library';
export interface Source {
  id: string;
  title: string;
  type: SourceType;
  publisher: string;
  tags: string[];
  topic: string;
  image: number;
  duration?: string;
}
export interface Cluster {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  icon: string;
  demand: number;
  fit: number;
  revision: number;
  memberIdeaIds: string[];
  rationale: string;
  editorialOpportunity: string;
  status: 'draft' | 'reviewed';
}
export type MutationDimension = 'angle' | 'format' | 'audience' | 'depth' | 'style' | 'series';
export interface IdeaMutation {
  id: string;
  originalIdeaId: string;
  inputRevision: number;
  dimension: MutationDimension;
  title: string;
  proposedChange: string;
  audience: string;
  format: string;
  constraints: string[];
  sourceRefs: string[];
  approvalStatus: 'pending' | 'accepted' | 'rejected';
  savedIdeaId?: string;
  simulated: true;
}
export type SkillAvailability =
  'available' | 'running' | 'needs-configuration' | 'unavailable' | 'failed';
export interface SkillRun {
  id: string;
  skillId: string;
  version: string;
  targetId: string;
  inputRevision: number;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  resultId?: string;
  errors: string[];
  warnings: string[];
  simulated: true;
}
export interface SkillProposal {
  id: string;
  runId: string;
  targetId: string;
  inputRevision: number;
  changes: Partial<Pick<Idea, 'title' | 'description' | 'hook' | 'outcome' | 'notes'>>;
  rationale: string;
  evidenceRefs: string[];
  reviewStatus: 'pending' | 'accepted' | 'rejected';
}
export interface ResearchBrief {
  schemaVersion: 1;
  source: import('./production.ts').RevisionRef;
  destination: 'Research Lab';
  ideaId: string;
  approvedPremise: string;
  targetAudience: string;
  editorialAngle: string;
  existingSources: string[];
  researchQuestions: string[];
  evidenceGaps: string[];
  constraints: string[];
  reviewStatus: 'draft' | 'approved';
}
export interface SeriesProposal {
  schemaVersion: 1;
  source: import('./production.ts').RevisionRef;
  destination: 'Series Studio';
  sourceIdeaId: string;
  seriesPremise: string;
  audience: string;
  candidateEpisodes: { ideaId: string; title: string }[];
  episodeRelationships: string[];
  continuityRequirements: string[];
  reviewStatus: 'pending';
}
export interface Recommendation {
  id: string;
  title: string;
  reason: string;
  tags: string[];
  image: number;
  cluster: string;
}
export interface TimelineStage {
  id: IdeaPhase;
  label: string;
  date: string;
  color: string;
  supporting: string;
  question: string;
  tasks: string[];
}
export const imagePath = (index: number) => `/images/reference-${index}.png`;
