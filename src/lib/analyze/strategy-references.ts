import type {
  AnalyticalFinding,
  OpportunityRecord,
  ExperimentResult,
  RevisionRef,
} from './domain.ts';
// The older Analyze fixtures belong to separate workspaces. This read-only sample
// represents the owner response for one scoped lesson series in Channels.
export function lessonReferences(workspaceId: string, channelRef: string) {
  if (workspaceId !== 'ws-ai-learning-demo' || channelRef !== 'CHN-YT-MAIN') return null;
  const finding: AnalyticalFinding = {
    id: 'AF-YT-PATH',
    revisionId: 'r1',
    workspaceId,
    title: 'Follow-up navigation',
    analystRef: 'Demo analyst',
    publicationIds: ['YT-LESSON-A', 'YT-LESSON-B'],
    observation:
      'Follow-up links received 18 clicks across 900 eligible end-screen impressions. Earlier comparable lessons had 30 clicks across 900 impressions.',
    evidencePassportId: 'EP-PATH-28',
    alternativeExplanations: ['Topic mix changed', 'The next lesson may be hard to find'],
    confounderRefs: ['Release interval', 'Traffic source mix'],
    attributionLevel: 'descriptive',
    status: 'reviewed',
    limitations: ['Aggregate clicks cannot identify returning viewers or prove loyalty.'],
  };
  const baselineRef: RevisionRef = {
    entityId: 'BL-28',
    revisionId: 'r1',
    workspaceId,
    module: 'Analyze',
    label: 'Previous 28-day lesson cohort',
  };
  const opportunity: OpportunityRecord = {
    id: 'OPP-YT-PATH',
    workspaceId,
    title: 'Make the next lesson visible',
    supportingPublicationIds: finding.publicationIds,
    observedPattern: finding.observation,
    baselineRef,
    estimatedRelevance: 'exploratory',
    knownLimitations: finding.limitations,
    alternativeExplanations: finding.alternativeExplanations,
    suggestedExperimentTitle: 'Connected lessons with a single next step',
    destinationModule: 'strategy',
  };
  return { finding, opportunity };
}
export function reviewedExperiment(
  workspaceId: string,
  channelRef: string,
  packet: string,
  validity: 'supported' | 'not-supported' | 'inconclusive',
): ExperimentResult | null {
  if (!lessonReferences(workspaceId, channelRef) || !packet) return null;
  return {
    id: 'RESULT-' + packet,
    revisionId: 'r1',
    experimentDesignRef: {
      workspaceId,
      entityId: 'EXP-' + packet,
      revisionId: 'r1',
      module: 'Analyze / Experiments',
    },
    evidencePassportId: 'EP-' + packet,
    observationRefs: ['REVIEW-' + packet],
    calculationStatus: 'descriptive-only',
    validity,
    validityFindings: [
      validity === 'supported'
        ? 'The reviewer found support for the test criterion within the sample.'
        : validity === 'not-supported'
          ? 'The reviewed sample did not support the proposed intervention.'
          : 'The reviewer needs another observation window.',
    ],
    guardrailFindings: [],
    limitations: [
      'Simulated assessment for this intervention only. No conclusion about long-term loyalty.',
    ],
    reviewedByUserId: 'Demo analyst',
  };
}
