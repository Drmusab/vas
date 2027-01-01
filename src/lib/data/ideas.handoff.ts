import type { Idea, ResearchBrief, SeriesProposal } from '../types/ideas';
import { ref } from '../types/production.ts';
import type { Project } from '../workspaces/catalog.ts';

export interface ProjectResearchBriefInput {
  project: Project;
  workspaceName: string;
  premise: string;
  audience: string;
  angle: string;
  editorialApproval: 'pending' | 'approved';
  sourceRefs?: readonly string[];
  constraints?: readonly string[];
}

/** Local payload preparation only. Consumers must review and perform the actual handoff. */
export function prepareResearchBrief(idea: Idea): ResearchBrief {
  return {
    schemaVersion: 1,
    source: ref(idea, 'idea', idea.id, String(idea.revision)),
    destination: 'Research Lab',
    ideaId: idea.id,
    approvedPremise: idea.editorialApproval === 'approved' ? idea.description : '',
    targetAudience: idea.audience,
    editorialAngle: idea.hook,
    existingSources: [...idea.sourceRefs],
    researchQuestions: [
      `What evidence supports the premise: ${idea.description}?`,
      `Which examples best support the learning outcome: ${idea.outcome}?`,
      'Which competing interpretations or limitations should be explained?',
    ],
    evidenceGaps: [
      idea.sourceRefs.length
        ? 'Linked source records are illustrative and require verification.'
        : 'No source references have been linked.',
      idea.workspaceId === 'medical-media'
        ? 'Clinical claims, image rights, consent, and privacy require review.'
        : 'Source claims, visual rights, attribution, and accuracy require review.',
    ],
    constraints: [...idea.constraints],
    reviewStatus: idea.editorialApproval === 'approved' ? 'approved' : 'draft',
  };
}

/**
 * Prepares a versioned ResearchBrief for a scoped (workspaceId, projectId) project
 * by delegating to the canonical Ideas handoff contract (prepareResearchBrief).
 * Preserves editorialApproval, revision pinning, and sameScope validation without weakening Research gates.
 */
export function prepareProjectResearchBrief(input: ProjectResearchBriefInput): ResearchBrief {
  const premise = input.premise.trim() || input.project.brief.trim();
  const audience = input.audience.trim() || `${input.workspaceName} audience`;
  const angle = input.angle.trim() || input.project.title;
  const ideaId = input.project.sourceIdeaId
    ? `idea-${input.project.sourceIdeaId}`
    : input.project.sourceSignalId
      ? `signal-${input.project.sourceSignalId}`
      : `project-${input.project.projectId}`;

  const syntheticIdea: Idea = {
    workspaceId: input.project.workspaceId,
    projectId: input.project.projectId,
    revision: input.project.revision,
    sourceRefs: [
      ...(input.sourceRefs ?? (input.project.sourceNewsId ? [input.project.sourceNewsId] : [])),
    ],
    clusterIds: [],
    constraints: [
      ...(input.constraints ?? [
        'Session-only workspace handoff; verify sources independently in Research Lab.',
      ]),
    ],
    editorialApproval: input.editorialApproval,
    history: [],
    id: ideaId,
    title: input.project.title,
    description: premise,
    status: input.editorialApproval === 'approved' ? 'ready' : 'candidate',
    phase: input.editorialApproval === 'approved' ? 'approval' : 'development',
    cluster: input.workspaceName,
    priority: 'Medium',
    tags: input.project.sourceIdeaId ? ['promoted-idea'] : ['project-brief'],
    image: 0,
    impact: 70,
    saved: true,
    audience,
    hook: angle,
    outcome: premise || input.project.title,
    duration: '8 min',
    shots: 0,
    sourceId: input.project.sourceNewsId,
    notes: input.project.brief,
  };

  return prepareResearchBrief(syntheticIdea);
}

export function prepareSeriesProposal(seed: Idea, candidates: Idea[]): SeriesProposal {
  const episodes = [...new Map([seed, ...candidates].map((idea) => [idea.id, idea])).values()];
  return {
    schemaVersion: 1,
    source: ref(seed, 'idea', seed.id, String(seed.revision)),
    destination: 'Series Studio',
    sourceIdeaId: seed.id,
    seriesPremise: seed.description,
    audience: seed.audience,
    candidateEpisodes: episodes.map((idea) => ({ ideaId: idea.id, title: idea.title })),
    episodeRelationships: episodes
      .slice(1)
      .map(
        (idea, index) =>
          `${episodes[index].id} → ${idea.id}: proposed teaching order; editor review required`,
      ),
    continuityRequirements: [
      'Keep terminology and audience level consistent.',
      'Review progression and remove repeated examples.',
      'Verify source claims and visual rights for every episode.',
      ...seed.constraints,
    ],
    reviewStatus: 'pending',
  };
}
