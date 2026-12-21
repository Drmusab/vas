import type { Idea, IdeaMutation, MutationDimension } from '$lib/types/ideas';

/** Bounded presentation samples, not an AI or skill execution. */
export function simulateMutations(
  seed: Idea,
  dimensions: MutationDimension[],
  count: number,
): IdeaMutation[] {
  const frames: Record<MutationDimension, string[]> = {
    angle: ['Case walkthrough', 'Common pitfalls', 'Compare two approaches'],
    format: ['60-second visual summary', 'Step-by-step carousel', 'Long-form teaching review'],
    audience:
      seed.workspaceId === 'medical-media'
        ? ['For residents and trainees', 'For interdisciplinary learners', 'For general radiology']
        : [
            'For first-time viewers',
            'For interdisciplinary learners',
            'For experienced practitioners',
          ],
    depth: ['A beginner introduction', 'An advanced focused review', 'One finding in detail'],
    style: ['Question-led teaching', 'An analogy-led explanation', 'A practical checklist'],
    series: ['Episode 1: foundations', 'Episode 2: interpretation', 'Episode 3: application'],
  };
  return dimensions.flatMap((dimension) =>
    frames[dimension].slice(0, count).map((frame) => ({
      id: crypto.randomUUID(),
      originalIdeaId: seed.id,
      inputRevision: seed.revision,
      dimension,
      title: `${frame}: ${seed.title}`,
      proposedChange: `${frame}. ${seed.description} Develop this proposed direction and verify its claims before approval.`,
      audience: dimension === 'audience' ? frame.replace('For ', '') : seed.audience,
      format: dimension === 'format' ? frame : seed.duration,
      constraints: [
        ...seed.constraints,
        'Preserve the core topic. Review continuity and scope before handoff.',
      ],
      sourceRefs: [...seed.sourceRefs],
      approvalStatus: 'pending' as const,
      simulated: true as const,
    })),
  );
}
