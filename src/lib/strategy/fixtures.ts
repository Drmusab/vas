import {
  type ChannelDoctrine,
  type Desk,
  type Scope,
  type StrategicObjective,
  type FinancialScenario,
  dimensions,
  labels,
  version,
  ref,
  lock,
  addEvent,
  identityKeys,
  audienceKeys,
  valueKeys,
  pillarKeys,
  guardKeys,
  type Fields,
} from './domain.ts';
import { seedAllocation } from './allocation-seed.ts';
import type { ChannelsFixtureDataset } from '../channels/domain.ts';

function fields<T extends readonly string[]>(keys: T, values: string[]): Fields<T> {
  if (keys.length !== values.length) throw Error('Incomplete fixture');
  return JSON.parse(JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, values[i]]))));
}
export function channels(d: ChannelsFixtureDataset, ws: string) {
  return d.destinations.filter(
    (c) => c.workspaceAccessRefs.includes(ws) && c.platformRef === 'youtube',
  );
}
function seedDoctrine(scope: Scope, time: string): ChannelDoctrine {
  const clinical = scope.workspaceId === 'ws-medical-media',
    shorts = scope.channelRef === 'CHN-YT-SHORTS';
  const focus = clinical
    ? 'image interpretation'
    : shorts
      ? 'one AI concept per short'
      : 'AI systems';
  const audience = clinical
    ? 'Clinical learners'
    : shorts
      ? 'The busy learner'
      : 'The curious learner';
  const pillars = [
    [
      'Systems & models',
      'Explain the mechanism',
      'A mental model',
      'Visual essay',
      'State limitations',
    ],
    [
      'Tools in practice',
      'Test one workflow',
      'A repeatable method',
      'Demo',
      'Disclose sponsorship',
    ],
    [
      'Failure analysis',
      'Trace a missed step',
      'A diagnostic checklist',
      'Case review',
      'Avoid generalizing',
    ],
    [
      'Evidence & context',
      'Examine the sources',
      'Calibrated trust',
      'Comparison',
      'Mark uncertainty',
    ],
    ['Field exercises', 'Apply a lesson', 'A worked example', 'Guided lab', 'Use original cases'],
    [
      'Open questions',
      'Frame the next lesson',
      'An inquiry to follow',
      'Q&A',
      'Separate speculation',
    ],
  ];
  return {
    ...version(scope, 'DOC', time),
    status: 'Approved',
    approvedBy: 'Demo editor',
    approvedAt: time,
    identity: fields(identityKeys, [
      'Make ' + focus + ' clear, practical and useful beyond a single lesson.',
      'Follow one question from first principles to a worked example.',
      'Viewers leave with a method they can test and explain.',
      'Clarity, curiosity and intellectual honesty.',
      'Independent thinking and practical learning.',
      'Trade evidence for clicks or disguise sponsorship.',
      'Visual educator and critical guide',
      'Build a connected reference library',
      'Check sources and reproduce examples',
      'Cite claims and label uncertainty',
    ]),
    audiences: [
      fields(audienceKeys, [
        audience,
        'A clear starting point',
        'Beginner to intermediate',
        'Build understanding',
        'Jargon and scattered lessons',
        'Explain a process independently',
        'Visual step-by-step walkthroughs',
        'English · global learners',
      ]),
      fields(audienceKeys, [
        'The ambitious builder',
        'Practical techniques',
        'Intermediate',
        'Apply ideas at work',
        'Theory without examples',
        'Adapt an example to a new task',
        'Demos and checklists',
        'English · working teams',
      ]),
      fields(audienceKeys, [
        'The forward thinker',
        'Context and trade-offs',
        'Advanced',
        'Anticipate change',
        'Unsupported predictions',
        'Evaluate alternatives',
        'Evidence reviews',
        'English · technical audiences',
      ]),
    ],
    value: fields(valueKeys, [
      audience,
      'Fragmented explanations',
      'Turn complex ideas into a clear method viewers can put to work.',
      'Pair a visual model with one reproducible example.',
      'Show where the method fails.',
      'Cite sources and publish corrections.',
      'Worked examples and source notes',
      'Transfer to new settings is untested.',
    ]),
    claims: ['Depth', 'Clarity', 'Context', 'Perspective', 'Value', 'Credibility', 'Execution'].map(
      (label, i) => ({
        label,
        text: [
          'Trace causes to the underlying mechanism.',
          'Use plain language and diagrams.',
          'Connect ideas to real decisions.',
          'Show an alternative interpretation.',
          'End with a practical next step.',
          'Make every claim traceable.',
          'Demonstrate with original visuals.',
        ][i],
        basis: 'Intended',
        source: '',
      }),
    ),
    pillars: pillars.map((v, i) => ({
      ...fields(pillarKeys, v.concat('Research review requested')),
      Name: clinical
        ? [
            'Reading sequence',
            'Case notes',
            'Common pitfalls',
            'Evidence review',
            'Teaching files',
            'Open questions',
          ][i]
        : v[0],
      id: 'P' + (i + 1),
      priority: i + 1,
      kind: i < 2 ? 'Core' : i === 2 ? 'Signature' : i === 5 ? 'Experimental' : 'Supporting',
      active: true,
      objectives: ['OBJ-' + (i + 1)],
    })),
    guards: fields(guardKeys, [
      'Thoughtful and direct',
      'Question, model, example',
      'Purposeful visuals',
      'Verify factual claims',
      'Cite primary sources',
      'No exaggerated promises',
      'Original work only',
      'Captions and transcripts',
      'Reproduce every example',
    ]),
    hard: ['Accuracy', 'Evidence standards', 'Anti-clickbait', 'Originality', 'Accessibility'],
  };
}
function seedScenarios(scope: Scope, time: string): FinancialScenario[] {
  return labels.map((label, i) => ({
    ...version(scope, 'FIN-' + (i + 1), time),
    label,
    platform: 'YouTube',
    period: 'First 28 days per episode',
    currency: 'USD',
    views: [24000, 85000, 150000][i],
    rpm: [3, 6, 8][i],
    definition: 'Eligible views',
    rpmBasis: 'Eligible views',
    included: [],
    income: { Sponsorship: 0, Affiliate: 0, Membership: 0, Product: 0 },
    costs: {
      Editing: 90,
      Research: 40,
      Assets: 10,
      'AI and tools': 15,
      Contractors: 0,
      Distribution: 5,
      'Other cash': 0,
    },
    hours: 12,
    timeValue: 20,
    overhead: 25,
    fixed: true,
    overlap: false,
    provenance: 'Illustrative editor assumptions · no historical revenue feed',
    limitations: 'Constant creator ad RPM and fixed costs. Taxes excluded.',
    reach: ['Narrow', 'Moderate', 'Broad'][i],
    loyalty: 'Untested',
    value: 'Reusable lesson',
    editorial: 'Source review required',
    sustainability: 'One release per cycle',
    isForecast: false,
  }));
}
import { newEconomy } from './commercial-seed.ts';
import { newInterventions } from './intervention.ts';
export function createDesk(
  d: ChannelsFixtureDataset,
  workspaceId: string,
  channelRef: string,
): Desk {
  if (!channels(d, workspaceId).some((c) => c.id === channelRef))
    throw Error('Channel unavailable in this workspace');
  const scope = { workspaceId, channelRef },
    now = d.evaluationClockIso,
    doc = seedDoctrine(scope, now);
  const objectives: StrategicObjective[] = [
    'Audience loyalty',
    'Practical value',
    'Editorial trust',
    'Discoverability',
    'Learning quality',
    'Sustainability',
  ].map((title, i) => ({
    ...version(scope, 'OBJ-' + (i + 1), now),
    title,
    outcome: [
      'Make a follow-up lesson easy to find',
      'Give viewers a repeatable method',
      'Deliver the stated promise',
      'Match a clear search intent',
      'Make difficult steps easier to follow',
      'Keep the series within capacity',
    ][i],
    audience: doc.audiences[i % 3].Name,
    pillar: 'P' + (i + 1),
    horizon: i < 2 ? 'Short' : i < 4 ? 'Medium' : 'Long',
    dimension: dimensions[[4, 1, 2, 5, 3, 6][i]],
    baseline: i ? 'Editorial review rubric' : 'BL-28 · prior comparable lessons',
    criterion: i
      ? 'Reviewer can verify the objective against an example'
      : 'Higher follow-up clicks per end-screen impression without misleading packaging',
    target: null,
    unit: '',
    owner: 'Channel editor',
    due: '2027-01-' + (12 + i),
    constraint: 'One editor · limited production hours',
    priority: i < 2 ? 'High' : i < 4 ? 'Medium' : 'Low',
    doctrine: ref(doc),
    status: 'Approved',
  }));
  const allocation = seedAllocation(doc, objectives, now);
  const s: Desk = {
    economy: newEconomy(scope, now),
    books: newInterventions(),
    allocation: allocation.session,
    ...scope,
    now,
    mode: 'Growth Command Center',
    dimension: dimensions[4],
    selected: objectives[0].id,
    window: 28,
    loaded: false,
    signal: 'Available',
    derivedPermission: 'Allowed',
    sharePermission: 'Allowed',
    newConflict: false,
    capacity: 16,
    budget: 300,
    permission: 'Allowed',
    skillState: 'Ready',
    optionalFailed: false,
    history: [lock(doc)],
    objectives: objectives.map(lock),
    draft: {
      allocation: allocation.draft,
      doc: null,
      objective: null,
      plan: null,
      scenarios: seedScenarios(scope, now),
      metadata: {
        intent: 'Understand model memory',
        title: 'How model memory works',
        description: 'Compare memory and context with a worked example',
        tags: 'model memory, context, Model Memory, viral',
      },
    },
    undo: [],
    redo: [],
    decisions: [],
    retired: [],
    rejected: [],
    packets: [],
    outcomes: [],
    log: [],
    notice: '',
    blocked: false,
    activeDecision: '',
    activePacket: '',
    sequence: 0,
    focusScenario: 'Base',
  };
  addEvent(s, 'Doctrine created', ref(doc), 'Approved initial editorial commitments', [
    'Demo editor',
  ]);
  return s;
}
