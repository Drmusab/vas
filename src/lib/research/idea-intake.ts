import type { ResearchBrief } from '../types/ideas.ts';
import type { ResearchState } from './models.ts';
import { identity, sameScope } from '../types/production.ts';

export function acceptIdeaQuestions(
  state: ResearchState,
  brief: ResearchBrief,
  reviewer: string,
): ResearchState {
  const source = brief.source;
  const project = state.projects.find(
    (item) =>
      sameScope({ workspaceId: state.workspace.id, projectId: item.id }, source) &&
      item.workspaceId === source.workspaceId,
  );
  if (
    !project ||
    brief.schemaVersion !== 1 ||
    brief.destination !== 'Research Lab' ||
    source.module !== 'Ideas Lab' ||
    source.entityType !== 'idea' ||
    source.entityId !== brief.ideaId ||
    !source.revisionId
  )
    throw Error('A versioned idea brief in the receiving workspace and project is required.');
  if (
    !reviewer.trim() ||
    brief.reviewStatus !== 'approved' ||
    !brief.approvedPremise.trim() ||
    !brief.researchQuestions.length
  )
    throw Error('Approve the idea premise and review its questions before intake.');
  if (
    state.questions.some(
      (q) =>
        q.origin &&
        identity(q.origin) === identity(source) &&
        q.origin.revisionId === source.revisionId,
    )
  )
    throw Error('Research already received this idea revision.');
  const questions = brief.researchQuestions.map((text, i) => ({
    id: JSON.stringify([source.entityId, source.revisionId, i]),
    projectId: project.id,
    text,
    status: 'open' as const,
    origin: { ...source },
    reviewer: reviewer.trim(),
  }));
  return {
    ...state,
    questions: [...state.questions, ...questions],
    projects: state.projects.map((p) => (p === project ? { ...p, revision: p.revision + 1 } : p)),
  };
}
