import type { Idea, SkillAvailability, SkillProposal, SkillRun } from '$lib/types/ideas';

export interface SkillCapability {
  id: string;
  name: string;
  description: string;
  group: 'Generate' | 'Analyze' | 'Refine' | 'Structure' | 'Handoff';
  availability: SkillAvailability;
  inputs: string[];
  canSimulate: boolean;
}

// Capability references only. No manifests or executable runtime are present in this repository.
export const skillCatalog: SkillCapability[] = [
  {
    id: 'idea-bank',
    name: 'Idea capture',
    description: 'Capture a concept with its source context.',
    group: 'Generate',
    availability: 'needs-configuration',
    inputs: ['Title', 'Premise'],
    canSimulate: true,
  },
  {
    id: 'idea-expansion',
    name: 'Idea expansion',
    description: 'Explore a bounded alternative while preserving the seed.',
    group: 'Generate',
    availability: 'needs-configuration',
    inputs: ['Selected idea', 'Premise'],
    canSimulate: true,
  },
  {
    id: 'story-angle-selector',
    name: 'Angle exploration',
    description: 'Propose a focused editorial angle.',
    group: 'Generate',
    availability: 'needs-configuration',
    inputs: ['Premise', 'Audience'],
    canSimulate: true,
  },
  {
    id: 'idea-quality-filter',
    name: 'Idea evaluation',
    description: 'Prepare an evaluation checklist; evidence requires human review.',
    group: 'Analyze',
    availability: 'needs-configuration',
    inputs: ['Premise', 'Audience', 'Source context'],
    canSimulate: true,
  },
  {
    id: 'audience-avatar',
    name: 'Audience context',
    description: 'Prepare learner questions from the supplied audience.',
    group: 'Analyze',
    availability: 'needs-configuration',
    inputs: ['Audience'],
    canSimulate: true,
  },
  {
    id: 'content-gap-finder-skill',
    name: 'Content gap hypotheses',
    description: 'Suggest questions to validate against evidence.',
    group: 'Analyze',
    availability: 'needs-configuration',
    inputs: ['Idea inventory', 'Source context'],
    canSimulate: true,
  },
  {
    id: 'weak-idea-repair',
    name: 'Idea repair',
    description: 'Propose a clearer premise and a smaller scope.',
    group: 'Refine',
    availability: 'needs-configuration',
    inputs: ['Premise', 'Constraints'],
    canSimulate: true,
  },
  {
    id: 'boring-topic-rescue-skill',
    name: 'Refine the hook',
    description: 'Draft a question-led opening for editorial review.',
    group: 'Refine',
    availability: 'needs-configuration',
    inputs: ['Premise', 'Audience'],
    canSimulate: true,
  },
  {
    id: 'narrative-batching-skill',
    name: 'Thematic grouping',
    description: 'Prepare a grouping rationale from the supplied inventory.',
    group: 'Structure',
    availability: 'needs-configuration',
    inputs: ['Idea inventory'],
    canSimulate: true,
  },
  {
    id: 'one-idea-seven-styles-skill',
    name: 'Seven fixed styles',
    description: 'The original seven-style contract cannot be verified here.',
    group: 'Structure',
    availability: 'unavailable',
    inputs: ['Verified skill manifest'],
    canSimulate: false,
  },
  {
    id: 'series-builder',
    name: 'Series proposal',
    description: 'Prepare an episode planning checklist for a local proposal.',
    group: 'Handoff',
    availability: 'needs-configuration',
    inputs: ['Premise', 'Audience', 'Related ideas'],
    canSimulate: true,
  },
];

export function availabilityLabel(status: SkillAvailability): string {
  return {
    available: 'Available',
    running: 'Running',
    'needs-configuration': 'Needs configuration',
    unavailable: 'Unavailable',
    failed: 'Failed',
  }[status];
}

/** Deterministic frontend demonstration; never invokes or impersonates an installed Skill. */
export function simulateSkill(
  skillId: string,
  idea: Idea,
): { run: SkillRun; proposal: SkillProposal } {
  const capability = skillCatalog.find((item) => item.id === skillId);
  if (!capability?.canSimulate)
    throw new Error('This skill contract is unavailable for simulation.');
  if (!idea.description.trim() || !idea.audience.trim())
    throw new Error('Add a premise and target audience before running a demonstration.');
  const runId = crypto.randomUUID();
  const proposalId = crypto.randomUUID();
  const note =
    skillId === 'idea-quality-filter'
      ? 'Evaluation checklist: verify the source claims, confirm image rights and privacy, review the teaching outcome, and assess production feasibility. No automated score or approval was assigned.'
      : skillId === 'audience-avatar'
        ? `Audience questions to validate for ${idea.audience}: What do they already know? Which decision should this idea help them make? Which terminology needs explanation?`
        : skillId === 'content-gap-finder-skill'
          ? `Content gap hypothesis: compare “${idea.title}” with existing teaching material to identify unanswered learner questions. This is an editorial hypothesis, not measured audience demand.`
          : skillId === 'narrative-batching-skill'
            ? `Grouping proposal: review this idea with ${idea.cluster} and explain the shared learning objective. Check for duplicated examples before merging.`
            : skillId === 'series-builder'
              ? 'Series planning proposal: introduce the core concept, develop a comparison case, then synthesize key takeaways. Review episode continuity and evidence before creating a series.'
              : skillId === 'idea-bank'
                ? 'Capture checklist: retain the source context, define one learning question, and describe the audience before promoting the idea.'
                : `Alternative exploration: develop one supporting example for “${idea.title}”, keep the original premise, and test the narrower angle with the intended audience.`;
  const changes: SkillProposal['changes'] =
    skillId === 'weak-idea-repair'
      ? {
          description: `${idea.description.replace(/[.!?]+$/, '')}. Focus on one learning question and one annotated example.`,
        }
      : skillId === 'boring-topic-rescue-skill' || skillId === 'story-angle-selector'
        ? {
            hook: `What should ${idea.audience.toLowerCase()} look for first? Explore this question through one clearly explained example.`,
          }
        : {
            notes: `${idea.notes}${idea.notes ? '\n\n' : ''}Demo proposal — ${capability.name}:\n${note}`,
          };
  return {
    run: {
      id: runId,
      skillId,
      version: 'frontend-demo-v1',
      targetId: idea.id,
      inputRevision: idea.revision,
      status: 'completed',
      progress: 100,
      resultId: proposalId,
      errors: [],
      warnings: [
        'Simulated locally. No Skill Runtime or AI service was invoked.',
        'Illustrative sources have not been verified.',
      ],
      simulated: true,
    },
    proposal: {
      id: proposalId,
      runId,
      targetId: idea.id,
      inputRevision: idea.revision,
      changes,
      rationale: `Deterministic demo of ${capability.name}. Review the proposed text before accepting.`,
      evidenceRefs: [...idea.sourceRefs],
      reviewStatus: 'pending',
    },
  };
}
