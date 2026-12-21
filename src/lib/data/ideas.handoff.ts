import type { Idea, ResearchBrief, SeriesProposal } from '../types/ideas';
import { ref } from '../types/production.ts';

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
