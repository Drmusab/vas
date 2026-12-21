import { createProject } from '../key-moments/fixtures.ts';
import { researchSkills, registrySnapshot } from '../research/registry.generated.ts';
import type { FlowData, Unit } from './models.ts';
import { copy, decide, handoff, propose } from './domain.ts';
export { registrySnapshot };
const aliases = [
  'educational-breakdown-skill',
  'cognitive-load-regulator',
  'educational-entertainment-balance-skill',
  'analogy-generator',
  'myth-debunking-skill',
  'concept-compression-skill',
  'viewer-participation-skill',
  'visual-explanation-planner',
  'story-audio-accessibility',
  'sound-design-for-learning',
];
export const skills = aliases.map((alias, i) => {
  const item = researchSkills.find(
    (s) =>
      s.id === alias ||
      s.name === alias ||
      s.id === alias + '-skill' ||
      s.name === alias + '-skill',
  );
  return {
    alias,
    item,
    rule: [
      'TF02',
      'TF15',
      'TF05',
      'TF08',
      'TF08',
      'TF15',
      'TF06',
      'TF09',
      'TF09-channel',
      'TF09-channel',
    ][i],
    output: [
      'Map an outcome to a unit.',
      'Review long explanations and annotated term density.',
      'Place a concrete example near the explanation.',
      'Qualify the limits of an analogy.',
      'Inspect a producer-authored misconception.',
      'Introduce fewer new terms in one passage.',
      'Draft an explain-back prompt.',
      'Plan a source-linked explanatory diagram.',
      'Review captions and unexplained visual references.',
      'Plan an audio cue alongside the visual transition.',
    ][i],
  };
});
export function createTeachingFixture(key = 'vsa'): FlowData {
  const owner = createProject(key === 'doc' ? 'doc' : 'vsa');
  const data: FlowData = {
    id: key,
    title:
      key === 'doc'
        ? 'The Turning Point — Explanation Clarity'
        : 'Understanding Virtual Assistant Systems',
    workspaceId: owner.workspaceId,
    assetId: owner.asset.id,
    sources: {},
    draft: {
      revision: 1,
      mode: key === 'doc' ? 'Explanation Clarity' : 'Instructional Design',
      units: [],
      objectives: [],
      concepts: [],
      dependencies: [],
      deferrals: [],
      checks: [],
      misconceptions: [],
      lens: {
        name: 'Beginner',
        known: [],
        vocabulary: 'Define specialist terms in plain language.',
        depth: 'Explain the mechanism and one limitation.',
        exampleComplexity: 'One concrete decision at a time.',
      },
    },
    proposals: [],
    decisions: [],
    handoffs: [],
    findingReviews: [],
    runs: [],
    serial: 0,
  };
  for (const r of Object.values(owner.records)) {
    const route =
      r.kind === 'transcript'
        ? '/pre-production/transcript'
        : r.kind === 'beat'
          ? '/pre-production/story/narrative-structure'
          : r.kind === 'scene' || r.kind === 'visual'
            ? '/pre-production/story/scenes-topics'
            : r.kind === 'claim' || r.kind === 'evidence'
              ? '/pre-production/research/sources-evidence'
              : '/pre-production/story/key-moments';
    data.sources[r.id] = {
      ...copy(r),
      owner:
        r.kind === 'transcript'
          ? 'Transcript'
          : r.kind === 'beat'
            ? 'Narrative Structure'
            : r.kind === 'scene' || r.kind === 'visual'
              ? 'Scenes & Topics'
              : r.kind === 'claim' || r.kind === 'evidence'
                ? 'Research Lab'
                : 'Key Moments',
      href: route,
    };
  }
  for (const m of owner.moments.filter((m) => m.status === 'approved'))
    data.sources[m.id] = {
      id: m.id,
      kind: 'moment',
      summary: m.title + ' — ' + m.meaning,
      revision: m.revision,
      available: true,
      review: 'reviewed',
      range: copy(m.range),
      workspaceId: owner.workspaceId,
      assetId: owner.asset.id,
      owner: 'Key Moments',
      href: '/pre-production/story/key-moments',
    };
  const sourceRefs = (i: number) => copy(owner.moments[Math.min(i, owner.moments.length - 1)].refs);
  const kinds = [
    'Prior Knowledge',
    'Core Explanation',
    'Worked Example',
    'Misconception Check',
    'Knowledge Check',
    'Transfer Task',
  ] as const;
  const titles =
    key === 'doc'
      ? [
          'Set the vantage point',
          'Explain the route',
          'Read the field record',
          'Qualify the account',
          'Reflect on the evidence',
          'Reframe the question',
        ]
      : [
          'Prior Knowledge',
          'Core Explanation',
          'Worked Example',
          'Misconception Check',
          'Knowledge Check',
          'Transfer Task',
        ];
  const notes = [
    'Activate the goal, inputs, and current audience assumptions.',
    'Introduce the delegation mechanism and decision boundaries.',
    'Walk through a concrete handoff with a review step.',
    'Address the assumption that delegation removes accountability.',
    'Ask the viewer to explain a decision and its constraint.',
    'Apply the mechanism to a new situation with different constraints.',
  ];
  data.draft.units = kinds.map((kind, i): Unit => ({
    id: 'u' + (i + 1),
    title: titles[i],
    function: kind,
    durationMs: [36000, 140000, 78000, 60000, 80000, 122000][i],
    notes: notes[i],
    requires: [
      [],
      ['goal', 'authority'],
      ['mechanism'],
      ['mechanism'],
      ['review'],
      ['mechanism', 'review'],
    ][i],
    introduces: [['goal'], ['mechanism'], ['example'], ['review'], [], ['transfer', 'limit']][i],
    explains: [['goal'], ['mechanism'], ['example'], ['review'], [], ['transfer', 'limit']][i],
    mentions: [[], ['transfer'], ['exception'], ['limit'], [], []][i],
    terms: [2, 14, 4, 3, 1, 2][i],
    visualDemand: i === 1 ? 4 : 1,
    visualRequired: [1, 2, 3].includes(i),
    verbal: notes[i],
    visual:
      i === 2
        ? 'Show the handoff record, then reveal the review decision.'
        : i === 3
          ? 'A bounded comparison of delegation and responsibility.'
          : '',
    visualRef:
      i >= 2
        ? (Object.keys(sourceRefs(i)).find((id) => data.sources[id]?.kind === 'visual') ??
          Object.keys(sourceRefs(i))[0])
        : '',
    visualOffsetMs: i === 3 ? 5000 : 0,
    redundantText: i === 3,
    unexplainedVisual: false,
    refs: sourceRefs(i),
    status: 'Draft',
    revision: 1,
    reviewedRevision: 1,
  }));
  data.draft.concepts = [
    ['goal', 'Goal & inputs'],
    ['mechanism', 'Core mechanism'],
    ['example', 'Example context'],
    ['review', 'Human review'],
    ['transfer', 'Application & transfer'],
    ['limit', 'Nuanced limitation'],
    ['exception', 'Exception routing'],
    ['authority', 'Decision authority'],
  ].map(([id, title]) => ({ id, title }));
  data.draft.dependencies = [
    ['goal', 'mechanism', 'Define the task before explaining its delegation.'],
    ['authority', 'mechanism', 'The decision boundary limits the delegated task.'],
    ['mechanism', 'example', 'The example applies the mechanism.'],
    ['mechanism', 'review', 'Review checks the output of the mechanism.'],
    ['review', 'transfer', 'Transfer retains a review step.'],
  ].map(([from, to, rationale]) => ({ from, to, rationale }));
  const objectiveTitles = [
    'Understand the core mechanism',
    'Recognize prerequisites',
    'Apply the concept to a practical case',
    'Transfer the idea to a new scenario',
  ];
  data.draft.objectives = objectiveTitles.map((title, i) => ({
    id: 'o' + (i + 1),
    title,
    outcome: [
      'Explain how delegation works and its boundaries.',
      'Identify the essential prior knowledge.',
      'Use the mechanism in a realistic example.',
      'Adapt the approach to different constraints.',
    ][i],
    action: ['Explain', 'Identify', 'Apply', 'Adapt'][i],
    audience: 'Beginner; no specialist terminology assumed.',
    type: i < 2 ? 'Understand' : 'Apply',
    concepts: [['mechanism'], ['goal', 'authority'], ['example'], ['transfer']][i],
    unitIds: [['u2'], ['u1', 'u4'], ['u3'], []][i],
    requiresExample: i === 0,
    requiresCheck: i === 2,
    status: 'Draft',
    revision: 1,
    reviewedRevision: 1,
    refs: sourceRefs(i),
  }));
  data.draft.deferrals = [
    {
      id: 'def-transfer',
      conceptId: 'transfer',
      from: 'u2',
      to: 'u6',
      rationale:
        'Name the destination early; explain it once the mechanism and review are established.',
      accepted: true,
    },
  ];
  data.draft.checks = [
    {
      id: 'check1',
      title: 'Explain the boundary',
      type: 'Explain back',
      objectiveId: 'o1',
      unitId: 'u5',
      concepts: ['mechanism', 'review'],
      prompt: 'Which decision stays with the human, and why?',
      reasoning: 'Name the delegated task, its limit, and the review decision.',
      feedback: 'If the limit is missing, revisit the core explanation.',
      status: 'Draft',
      revision: 1,
      reviewedRevision: 1,
      refs: sourceRefs(4),
    },
    {
      id: 'check2',
      title: 'A new set of constraints',
      type: 'Practical scenario',
      objectiveId: 'o3',
      unitId: 'u6',
      concepts: ['mechanism', 'transfer'],
      prompt:
        'Your inputs are incomplete and the deadline is shorter. How would you adapt the handoff?',
      reasoning: 'Identify missing inputs, narrow the task, and retain review.',
      feedback: 'Compare the proposed boundary with the original example.',
      status: 'Draft',
      revision: 1,
      reviewedRevision: 1,
      refs: sourceRefs(4),
    },
  ];
  // Missing check fixture: the application objective has a task, but no authored expected reasoning yet.
  data.draft.checks[1].reasoning = '';
  data.draft.misconceptions = [
    {
      id: 'm1',
      unitId: 'u2',
      category: 'Misleading analogy',
      original: 'Delegation works like an autopilot.',
      sourceId: Object.keys(sourceRefs(1))[0],
      rationale: 'Producer-authored planning phrase may imply independence from human review.',
      severity: 'Review',
      clarification:
        'Delegation resembles a bounded handoff: goals, authority, and human review remain explicit.',
      status: 'Open',
      reviewNote: '',
      requestEvidence: false,
    },
    {
      id: 'm2',
      unitId: 'u3',
      category: 'Missing qualification',
      original: 'The same process works in every case.',
      sourceId: Object.keys(sourceRefs(2))[0],
      rationale: 'The worked example uses only one set of constraints.',
      severity: 'Review',
      clarification: 'This example assumes complete inputs and a reviewable output.',
      status: 'Open',
      reviewNote: '',
      requestEvidence: false,
    },
    {
      id: 'm3',
      unitId: 'u4',
      category: 'Ambiguous definition',
      original: 'Review means checking everything.',
      sourceId: Object.keys(sourceRefs(3))[0],
      rationale: 'The level of review has not been specified.',
      severity: 'Advisory',
      clarification: 'Choose review criteria based on the task and consequences.',
      status: 'Open',
      reviewNote: '',
      requestEvidence: false,
    },
  ];
  const staleId = Object.keys(data.draft.units[3].refs).find(
    (id) => data.sources[id]?.kind === 'transcript',
  );
  if (staleId) data.draft.units[3].refs[staleId] = 0;
  if (key === 'doc') {
    data.draft.objectives = [];
    data.draft.checks = [];
    data.draft.misconceptions = [];
    data.draft.concepts = [
      { id: 'goal', title: 'Vantage point' },
      { id: 'mechanism', title: 'Route and account' },
      { id: 'example', title: 'Field record' },
      { id: 'review', title: 'Qualification' },
      { id: 'transfer', title: 'Reframed question' },
    ];
    data.draft.dependencies = data.draft.dependencies.filter((e) => e.from !== 'authority');
    data.draft.units.forEach((u) => {
      u.requires = u.requires.filter((c) => c !== 'authority');
      u.mentions = u.mentions.filter((c) => c !== 'limit' && c !== 'exception');
      u.introduces = u.introduces.filter((c) => c !== 'limit');
      u.explains = u.explains.filter((c) => c !== 'limit');
      u.notes = 'Clarify the account using its original vantage point and source context.';
      u.verbal = u.notes;
      u.refs = sourceRefs(Number(u.id.slice(1)) - 1);
    });
  }
  const approved = propose(
    data,
    'Opening context note',
    ['u1'],
    {
      kind: 'note',
      unitId: 'u1',
      text: 'State the audience assumptions before introducing the mechanism.',
    },
    'Add a concise statement of the assumed prior knowledge.',
    'Makes the explanation boundary explicit.',
    'Reviewed fixture',
  );
  decide(data, 'proposal', approved, 'Needs Review', 'Inspect the opening source anchor.');
  decide(
    data,
    'proposal',
    approved,
    'Approved',
    'Source anchor and requested instructional change reviewed for this local fixture.',
  );
  handoff(data, approved);
  const rejected = propose(
    data,
    'Remove the review step',
    ['u4'],
    { kind: 'note', unitId: 'u4', text: 'Remove review.' },
    'Omit the review step.',
    'Shorten the explanation.',
    'Rejected fixture',
  );
  decide(data, 'proposal', rejected, 'Needs Review', 'Review the effect on the mechanism.');
  decide(
    data,
    'proposal',
    rejected,
    'Rejected',
    'Removing the review step loses a necessary boundary.',
  );
  return data;
}

export function createSessionTeachingFlow(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}): FlowData {
  return {
    id: seed.projectId,
    title: seed.title,
    workspaceId: seed.workspaceId,
    assetId: `asset-${seed.projectId}`,
    sources: {},
    draft: {
      revision: 1,
      mode: 'Instructional Design',
      units: [],
      objectives: [],
      concepts: [],
      dependencies: [],
      deferrals: [],
      checks: [],
      misconceptions: [],
      lens: {
        name: 'Beginner',
        known: [],
        vocabulary: 'Define specialist terms in plain language.',
        depth: 'Explain the mechanism and one limitation.',
        exampleComplexity: 'One concrete decision at a time.',
      },
    },
    proposals: [],
    decisions: [],
    handoffs: [],
    findingReviews: [],
    runs: [],
    serial: 0,
  };
}
