import { growthReferences, opportunityPin } from '../analyze/growth-opportunities.ts';
import { version, ref, same, type ChannelDoctrine, type StrategicObjective } from './domain.ts';
import {
  cycleScope,
  levers,
  type GrowthThesis,
  type AllocationDraft,
  type AllocationSession,
  type OpportunityRelationship,
  type GrowthCommitmentLevel,
} from './allocation.ts';

export function seedAllocation(
  doc: ChannelDoctrine,
  goals: StrategicObjective[],
  now: string,
): { draft: AllocationDraft; session: AllocationSession } {
  const catalog = growthReferences(doc),
    available = same(doc, cycleScope);
  const scope = { ...cycleScope, channelRef: doc.channelRef, workspaceId: doc.workspaceId };
  function thesis(
    id: string,
    title: string,
    why: string,
    mechanism: string,
    objectiveIds: number[],
    indices: number[],
    lever: number,
    level: GrowthCommitmentLevel,
  ): GrowthThesis {
    const goal = goals[objectiveIds[0]],
      items = indices.map((i) => catalog[i]);
    return {
      ...version(doc, id, now),
      title,
      rationale: why,
      mechanism,
      doctrine: ref(doc),
      audience: goal.audience,
      need: doc.audiences.find((a) => a.Name === goal.audience)!.Need,
      value: goal.outcome,
      primary: levers[lever],
      secondary: [levers[lever === 4 ? 3 : 0]],
      objectives: objectiveIds.map((i) => ref(goals[i])),
      pillars: objectiveIds.map((i) => goals[i].pillar),
      hypotheses: [],
      opportunities: items.map(opportunityPin),
      requested: level,
      assumptions: 'The lesson cohort and production effort remain comparable.',
      cost: (
        {
          'TH-004': 'Postpone a standalone lesson to plan a sequence of connected examples.',
          'TH-006': 'Updating two existing lessons leaves less time to answer new questions.',
          'TH-007': 'Rewriting search introductions delays the next worked example.',
          'TH-008': 'A template trial uses the editing time available for a new lesson.',
          'TH-009': 'A source audit takes time away from the next thumbnail test.',
          'TH-010': 'Producing more lessons leaves fewer hours to verify each example.',
        } as Record<string, string>
      )[id],
      falsification: 'A matched pilot fails the evaluation criterion over the next 28 days.',
      criteria: goal.criterion,
      reviewDue: '2026-12-29',
      support: items.flatMap((o) => o.supportingEvidenceRefs.map((r) => r.entityId)),
      counter: items.flatMap((o) => o.counterEvidenceRefs.map((r) => r.entityId)),
      archived: false,
      isSimulated: true,
    };
  }
  const theses = available
    ? [
        thesis(
          'TH-004',
          'Audience Continuity',
          'Give each lesson a useful continuation.',
          'Connect worked examples so viewers can find a relevant next lesson.',
          [0, 1],
          [0, 1],
          4,
          'Validate',
        ),
        thesis(
          'TH-006',
          'Evergreen Depth',
          'Refresh high-value lessons.',
          'Replace outdated steps and demonstrate the new workflow.',
          [1, 4],
          [2, 3],
          1,
          'Commit',
        ),
        thesis(
          'TH-007',
          'Search to Series',
          'Connect search terms to lessons.',
          'Use familiar words in the opening to set accurate expectations.',
          [3, 0],
          [4, 5],
          5,
          'Validate',
        ),
        thesis(
          'TH-008',
          'Monetization Readiness',
          'Review production costs.',
          'Compare a reusable template against manual editing.',
          [5],
          [6],
          7,
          'Explore',
        ),
        thesis(
          'TH-009',
          'Trust Reinforcement',
          'Protect source quality.',
          'Add a source note for each central claim.',
          [2],
          [8],
          0,
          'Explore',
        ),
        thesis(
          'TH-010',
          'Publishing Volume',
          'Consider a higher cadence.',
          'Compare two shorter lessons with the current release cadence.',
          [3],
          [7],
          2,
          'Defer',
        ),
      ]
    : [];
  const envelope = available
    ? {
        ...version(doc, 'CAP-12', now),
        ...scope,
        availableMinutes: 4800,
        minimumReserveMinutes: 960,
        maximumConcurrent: 5,
        sourceRef: 'Production Plan · demo PP-12 v1',
        sourceKind: 'Mock source' as const,
        existingRefs: [],
        observedAt: now,
        expiresAt: '2027-01-01T00:00:00Z',
        limitations:
          'Dedicated channel pool after obligations. No booking or shared-pool authority.',
        isSimulated: true as const,
      }
    : null;
  const plan: AllocationDraft['plan'] = {
    ...version(doc, 'ALLOC', now),
    ...scope,
    doctrine: ref(doc),
    envelope: envelope ? ref(envelope) : '',
    previous: null,
    decision: null,
    status: 'Draft',
    summary: 'December planning baseline',
    reserveMinutes: 960,
    isSimulated: true,
    slices: theses.map((t, i) => ({
      id: 'SL-' + t.id,
      thesis: ref(t),
      minutes: [20, 16, 12, 8, 8, 0][i] * 60,
      children: t.opportunities.map((opportunity, j) => ({
        id: 'SUB-' + opportunity,
        opportunity,
        minutes: j ? 0 : [12, 16, 8, 8, 8, 0][i] * 60,
        requested: t.requested,
      })),
    })),
  };
  function relation(
    a: number,
    b: number,
    kind: OpportunityRelationship['kind'],
    reason: string,
    supported = false,
  ): OpportunityRelationship {
    return {
      ...scope,
      source: opportunityPin(catalog[a]),
      target: opportunityPin(catalog[b]),
      direction: kind === 'Prerequisite' ? 'Directed' : 'Both',
      kind,
      reason,
      status: supported ? 'Supported' : 'Unverified',
      evidence: catalog[a].supportingEvidenceRefs.map((r) => r.entityId),
      limit: 'Editorial assessment only. Combined effects are unknown.',
    };
  }
  const relations = available
    ? [
        relation(0, 2, 'Complementary', 'A refreshed example can lead into a series.'),
        relation(
          4,
          1,
          'Prerequisite',
          'Review the search path before adding a new entry link.',
          true,
        ),
        relation(7, 0, 'Audience conflict', 'A faster cadence could dilute cumulative teaching.'),
        relation(7, 2, 'Competing', 'Both draw on the same editor.'),
        relation(9, 4, 'Substitute', 'Both revise the discovery promise.'),
      ]
    : [];
  return {
    draft: { plan, theses, envelope },
    session: {
      thesis: theses[0]?.id ?? '',
      opportunity: theses[0]?.opportunities[0] ?? '',
      alt: theses[1]?.id ?? '',
      inspector: true,
      filter: 'All',
      search: '',
      sort: 'Thesis',
      view: 'Allocation',
      revisions: [],
      approved: [],
      proposals: [],
      selectedProposal: '',
      handoffs: [],
      outcomes: [],
      relations,
      rights: 'Allowed',
      production: 'Allowed',
      governance: 'Allowed',
      missingEnvelope: false,
      withdrawn: '',
      completed: [],
      concentration: 50,
      change: 0,
      revision: 1,
      comparison: '',
      counter: 10,
    },
  };
}
