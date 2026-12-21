import { sourceEditions } from '../scenes-topics/catalog.ts';
import { createResearchFixtures } from '../research/fixtures.ts';
import { researchSkills } from '../research/registry.generated.ts';
import {
  councilRoles,
  roles,
  type Cut,
  type Moment,
  type Project,
  type Role,
  type SourceRecord,
  type Range,
} from './models.ts';
import { prepare, recordDecision, validRange } from './domain.ts';
export const scenarios = [
  ['doc', 'Documentary — The Turning Point', 'Historical documentary'],
  ['vsa', 'Virtual Assistant Systems — Productivity & Delegation', 'Technical tutorial'],
  ['interview', 'A change of perspective', 'Interview'],
  ['lecture', 'Reading the experiment', 'Scientific lecture'],
  ['sport', 'The second-half adjustment', 'Sports analysis'],
  ['investigation', 'Tracing the discrepancy', 'Investigative video'],
  ['100', 'Season review · 100 moments', 'Scale fixture'],
  ['500', 'Production archive · 500 moments', 'Scale fixture'],
] as const;
const skillAliases = [
  'shareable-moment-designer-skill',
  'story-reveal-timing',
  'silence-and-pause-architect-skill',
  'story-beats',
  'story-conflict-finder',
  'story-emotional-arc',
  'hook-payoff-bridge-skill',
  'story-red-team',
  'high-effort-moment',
  'short-form-repurposing-manifest',
];
export const skills = skillAliases.map((name, i) => {
  const s = researchSkills.find((s) => s.name === name || s.id === name);
  return {
    name,
    id: s?.id ?? name,
    status: s?.registryStatus ?? 'unavailable',
    capability: s?.description ?? 'Descriptor unavailable',
    role: councilRoles[[1, 0, 0, 0, 0, 0, 1, 2, 2, 3][i]],
    output: [
      'Context-loss review',
      'Reveal placement note',
      'Pause cue',
      'Beat reference',
      'Conflict framing note',
      'Emotional progression note',
      'Promise/payoff check',
      'Overclaim review',
      'Demonstration cue',
      'Reuse proposal',
    ][i],
  };
});
const research = createResearchFixtures();
const documentary = [
  [
    'Expectation breaks',
    'Turning Point',
    258,
    282,
    'The route looked simple on the map.',
    'When we reached the pass, the marked path disappeared.',
    'We had to reconsider the route before continuing.',
    'Introduces the decision that changes the journey.',
  ],
  [
    'Critical claim clarified',
    'Reveal',
    492,
    516,
    'We had only seen the lower ridge. That is the limit of the original account.',
    'From where I stood, it looked like the entire route was closed.',
    'I could speak only for our group and that morning. Another crossing remained unexamined.',
    'Reframes an earlier claim by narrowing the speaker’s vantage point.',
  ],
  [
    'Proof moment',
    'Evidence',
    725,
    751,
    'We compared the field notebook and the route map.',
    'These marks record the crossing our group actually reached.',
    'The notes document one journey, with gaps after the weather changed.',
    'Gives the audience a concrete record to examine.',
  ],
  [
    'Contradiction surfaces',
    'Conflict',
    1120,
    1144,
    'A second account describes the same morning.',
    'The dates agree, but the two witnesses remember different routes.',
    'Their positions on the ridge may explain the difference.',
    'Places competing accounts in their original setting.',
  ],
  [
    'Meaning lands',
    'Resolution',
    1450,
    1479,
    'The search began with a question about a single path.',
    'What changed was our understanding of the question itself.',
    'The next expedition will document the remaining section.',
    'Returns to the opening question with a bounded conclusion.',
  ],
] as const;
const otherStories: Record<
  string,
  {
    titles: string[];
    passages: string[];
    setup: string;
    qualification: string;
    claim: string;
    evidence: string;
  }
> = {
  interview: {
    titles: [
      'The first commission',
      'A change of perspective',
      'Reading a notebook',
      'The competing memory',
      'What stayed with me',
    ],
    passages: [
      'My first commission began with one conversation.',
      'At the time I thought the decision had been mine alone.',
      'I wrote the date on the back of the print.',
      'My collaborator remembers the order differently.',
      'We still return to that conversation when we work together.',
    ],
    setup: 'The interviewer asks whose perspective the answer represents.',
    qualification: 'The speaker limits the account to their own recollection.',
    claim: 'The commission changed direction after the first conversation.',
    evidence: 'Interview notebook entry, supplied as an illustrative excerpt.',
  },
  lecture: {
    titles: [
      'The experimental question',
      'Interpreting the first reading',
      'Demonstrating the control',
      'An alternative explanation',
      'Limits of the conclusion',
    ],
    passages: [
      'We will compare two readings from the classroom apparatus.',
      'The second reading increased relative to the first.',
      'Here is the same sequence with the control in place.',
      'A difference in calibration could affect that comparison.',
      'The observation supports a follow-up experiment.',
    ],
    setup: 'The lecturer introduces the conditions used for these readings.',
    qualification: 'The lecturer limits the comparison to this apparatus and trial.',
    claim: 'The second reading differed under these classroom conditions.',
    evidence: 'Illustrative observation sheet for the control trial.',
  },
  sport: {
    titles: [
      'The opening shape',
      'A second-half adjustment',
      'The passing sequence',
      'A different angle',
      'The final possession',
    ],
    passages: [
      'Watch the starting positions before the restart.',
      'The wide player moves inside as the ball changes sides.',
      'These three passes show the change in spacing.',
      'From the reverse angle the defender is still covering the lane.',
      'On the final possession the team returns to its opening shape.',
    ],
    setup: 'The analyst identifies the possession and both teams’ starting shapes.',
    qualification:
      'The movement describes this possession. The remaining possessions have not been reviewed.',
    claim: 'The adjustment opened space on this possession.',
    evidence: 'Illustrative possession log and diagram reference.',
  },
  investigation: {
    titles: [
      'The records request',
      'An entry changes the account',
      'Comparing two ledgers',
      'The unresolved date',
      'What the files establish',
    ],
    passages: [
      'The original request covered the spring reporting period.',
      'The later ledger lists an entry missing from the earlier copy.',
      'Here are the two entries side by side.',
      'The notation may represent a filing date or a transaction date.',
      'The documents establish the difference, while its cause remains open.',
    ],
    setup: 'The reporter identifies the two copies and the period covered.',
    qualification: 'The discrepancy alone does not establish its cause.',
    claim: 'An entry differs between the two copies.',
    evidence: 'Illustrative ledger excerpt with edition and passage references.',
  },
};
function ref(
  p: Project,
  id: string,
  kind: SourceRecord['kind'],
  summary: string,
  range?: Range,
  revision = 1,
  review: SourceRecord['review'] = 'illustrative',
) {
  p.records[id] = {
    id,
    kind,
    summary,
    range,
    revision,
    available: true,
    review,
    assetId: p.asset.id,
    workspaceId: p.workspaceId,
  };
  return id;
}
function cuts(range: Range, before: Range, after: Range, id: string): Cut[] {
  return [
    { ...range, name: 'Short cut' },
    { startMs: before.startMs, endMs: range.endMs, name: 'Contextual cut' },
    { startMs: before.startMs, endMs: after.endMs, name: 'Qualified cut' },
  ].map((c, i) => ({ ...c, id: id + '-cut-' + (i + 1), revision: 1, notes: '' }));
}
export function addCandidate(
  p: Project,
  title: string,
  role: Role,
  range: Range,
  segmentId: string,
  origin: Moment['origin'] = 'Manual mark',
) {
  const source = p.records[segmentId];
  if (
    !title.trim() ||
    !roles.includes(role) ||
    !validRange(range, p.asset.durationMs) ||
    !source?.available ||
    source.kind !== 'transcript' ||
    !source.range ||
    source.workspaceId !== p.workspaceId ||
    source.assetId !== p.asset.id ||
    source.range.startMs > range.startMs ||
    source.range.endMs < range.endMs
  )
    throw Error('Choose a transcript passage and a bounded interval inside it.');
  const neighbors = Object.values(p.records).filter(
    (r) =>
      r.id !== segmentId &&
      r.available &&
      r.kind === 'transcript' &&
      r.assetId === p.asset.id &&
      r.workspaceId === p.workspaceId &&
      r.range,
  );
  const preceding = neighbors
    .filter((r) => r.range!.endMs <= source.range!.startMs)
    .sort((a, b) => b.range!.endMs - a.range!.endMs)[0];
  const following = neighbors
    .filter((r) => r.range!.startMs >= source.range!.endMs)
    .sort((a, b) => a.range!.startMs - b.range!.startMs)[0];
  const id = p.id + '-new-' + ++p.serial;
  const variants = cuts(
    range,
    { startMs: source.range.startMs, endMs: range.startMs },
    { startMs: range.endMs, endMs: source.range.endMs },
    id,
  );
  const m: Moment = {
    id,
    workspaceId: p.workspaceId,
    assetId: p.asset.id,
    title: title.trim(),
    role,
    range: { ...range },
    status: 'candidate',
    meaning: 'Review this passage for its intended narrative contribution.',
    purpose: 'Editorial selection',
    contribution: 'Source passage selected for review.',
    origin,
    still: -1,
    refs: { [p.asset.id]: p.records[p.asset.id].revision, [segmentId]: source.revision },
    segments: [preceding?.id ?? '', segmentId, following?.id ?? ''],
    requirements: [],
    cuts: variants,
    preferred: variants[0].id,
    revision: 0,
    note: '',
  };
  for (const neighbor of [preceding, following])
    if (neighbor) m.refs[neighbor.id] = neighbor.revision;
  p.moments.push(m);
  return m;
}
export function createProject(key: string): Project {
  const scenario = scenarios.find((s) => s[0] === key);
  if (!scenario) throw Error('Unknown project.');
  const doc = key === 'doc',
    technical = key === 'vsa',
    edition = sourceEditions.find((d) => d.key === 'vsa-long')!;
  const story = otherStories[key];
  const count = key === '500' ? 500 : key === '100' ? 100 : 5;
  const asset = technical
    ? { ...edition.asset }
    : {
        id: key + '-source',
        name: scenario[1],
        durationMs: doc ? 1727000 : count > 5 ? count * 8000 + 60000 : 480000,
        thumbnail: null,
        playableUrl: null,
      };
  const p: Project = {
    id: key,
    title: scenario[1],
    genre: scenario[2],
    workspaceId: technical ? 'vas-workspace' : 'km-' + key,
    asset,
    records: {},
    moments: [],
    relationships: [],
    decisions: [],
    recommendations: [],
    proposals: [],
    comparisons: [],
    handoffs: [],
    serial: 0,
    imported: false,
  };
  ref(p, asset.id, 'media', asset.name);
  const claimId = technical ? 'vsa-c2' : key + '-claim-01',
    evidenceId = technical ? 'vsa-e1' : key + '-field-record';
  ref(
    p,
    claimId,
    'claim',
    technical
      ? research.claims.find((c) => c.id === claimId)!.text
      : (story?.claim ?? 'A witness account with limited scope.'),
    undefined,
    1,
    'awaiting review',
  );
  ref(
    p,
    evidenceId,
    'evidence',
    technical
      ? research.evidence.find((e) => e.id === evidenceId)!.summary
      : (story?.evidence ?? 'Illustrative field record cited in this passage.'),
  );
  for (let i = 0; i < count; i++) {
    const j = i % 5,
      row = documentary[j],
      session = technical ? edition.segments[i] : undefined;
    const start = doc
      ? row[2] * 1000
      : technical
        ? session!.startMs + 12000
        : count > 5
          ? 24000 + i * 8000
          : 30000 + i * 75000;
    const range = {
      startMs: start,
      endMs: doc ? row[3] * 1000 : start + (count > 5 ? 14000 : 16000),
    };
    const before = { startMs: Math.max(0, start - (doc ? 23000 : 10000)), endMs: start },
      after = {
        startMs: range.endMs,
        endMs: Math.min(asset.durationMs, range.endMs + (doc ? 26000 : 9000)),
      };
    const id = doc
      ? ['KM-001', 'KM-024', 'KM-031', 'KM-042', 'KM-053'][j]
      : key + '-KM-' + String(i + 1).padStart(3, '0');
    const title = doc
      ? row[0]
      : technical
        ? [
            'The delegation question',
            'تحديد المهمة والمدخلات',
            'Workflow demonstration',
            'Review and correct',
            'The handoff',
          ][j]
        : (story?.titles[j] ??
          [
            [
              'Opening question',
              'Perspective shifts',
              'The supporting example',
              'A second account',
              'Closing reflection',
            ][j],
            scenario[2],
            ...(count > 5 ? [String(i + 1)] : []),
          ].join(' · '));
    const role = doc
      ? row[1]
      : (['Explanation', 'Contrast', 'Demonstration', 'Evidence', 'Resolution'][j] as Role);
    const excerpts = doc
      ? [row[4], row[5], row[6]]
      : story
        ? [story.setup, story.passages[j], story.qualification]
        : [
            'The speaker introduces the example.',
            'Consider this example in its original setting.',
            'The speaker limits the interpretation to this example.',
          ];
    const localIds = [before, range, after].map((r, k) => {
      if (!technical) return ref(p, id + '-span-' + k, 'transcript', excerpts[k], r);
      const passage = edition.segments[i + k - 1];
      return passage
        ? ref(p, passage.id, 'transcript', passage.originalText, {
            startMs: passage.startMs,
            endMs: passage.endMs,
          })
        : '';
    }) as Moment['segments'];
    const scene = ref(
      p,
      technical ? 'vsa-long-scene-' + (i + 1) : id + '-scene',
      'scene',
      technical ? edition.titles[i] : 'Scene · ' + title,
    );
    const visual = ref(
      p,
      technical ? edition.visuals[i].id : id + '-visual',
      'visual',
      technical ? edition.visuals[i].description : 'Illustrative visual reference · ' + title,
      technical
        ? { startMs: edition.visuals[i].timeMs, endMs: edition.visuals[i].timeMs + 1 }
        : range,
    );
    const extra = technical
      ? [ref(p, 'narrative-vsa-b' + (i * 3 + 1), 'beat', edition.titles[i])]
      : [];
    const refs = Object.fromEntries(
      [
        asset.id,
        ...localIds.filter(Boolean),
        scene,
        visual,
        ...extra,
        ...(j === 1 || j === 3 ? [claimId] : []),
        ...(j === 2 || j === 4 ? [evidenceId] : []),
      ].map((id) => [id, p.records[id].revision]),
    );
    const setup = technical ? (p.records[localIds[0]]?.range ?? before) : before,
      qualification = technical ? p.records[localIds[2]].range! : after;
    const variants = cuts(range, setup, qualification, id);
    const m: Moment = {
      id,
      title,
      role,
      workspaceId: p.workspaceId,
      assetId: asset.id,
      range,
      status: ['candidate', 'needs_context', 'in_review', 'candidate', 'in_review'][
        j
      ] as Moment['status'],
      meaning: doc
        ? row[7]
        : 'Places the ' + role.toLowerCase() + ' within the ' + scenario[2].toLowerCase() + '.',
      purpose: [
        'Open the story',
        'Explain a change',
        'Support an explanation',
        'Compare accounts',
        'Close the story',
      ][j],
      contribution: doc ? row[7] : title,
      origin: i % 2 ? 'Mock analysis' : 'Manual mark',
      still: doc ? j : -1,
      refs,
      segments: localIds,
      requirements:
        j === 1
          ? [
              {
                refId: localIds[0],
                text: technical
                  ? 'Include the preceding definition of the delegation task.'
                  : (story?.setup ?? 'Include the setup that limits the account.'),
                layer: 'narrative',
                requiredRange: setup,
                severity: 'warning',
              },
              {
                refId: localIds[2],
                text: technical
                  ? 'Include the source passage describing the workflow and its limits.'
                  : (story?.qualification ??
                    'Qualification excluded. Include the follow-up that limits the statement.'),
                layer: 'evidence',
                requiredRange: qualification,
                severity: 'blocking',
              },
            ]
          : [],
      cuts: variants,
      preferred: variants[0].id,
      revision: 0,
      note: '',
    };
    p.moments.push(m);
    if (j === 3) m.refs[scene] = 0;
    if (j === 4) {
      recordDecision(
        p,
        m,
        'approved',
        'The closing passage preserves the stated scope.',
        'Demo editor',
        true,
      );
      p.decisions.at(-1)!.createdAt = '2026-11-01T09:00:00Z';
    }
  }
  const [first, reveal, proof, conflict, end] = p.moments;
  p.relationships = [
    [first, reveal, 'Setup For', 'The opening question prepares the later explanation.'],
    [proof, reveal, 'Clarifies', 'The example clarifies the scope of the statement.'],
    [conflict, reveal, 'Contradicts', 'Two accounts invite an editorial comparison.'],
    [end, first, 'Payoff Of', 'The closing reflection returns to the opening.'],
  ].map(([from, to, type, reason], i) => ({
    id: key + '-rel-' + i,
    from: (from as Moment).id,
    to: (to as Moment).id,
    type: type as Project['relationships'][number]['type'],
    reason: String(reason),
    refs: [(from as Moment).segments[1], (to as Moment).segments[1]],
  }));
  p.recommendations = [reveal, reveal, proof, end, conflict].map((m, i) => ({
    id: key + '-rec-' + i,
    momentId: m.id,
    role: councilRoles[i % 4],
    title: [
      'Clarify the audience promise',
      'Retain the qualification',
      'Inspect the supporting record',
      'Prepare a bounded clip proposal',
      'Open with the competing account',
    ][i],
    rationale: i === 1 ? 'The short cut omits the annotated follow-up.' : m.meaning,
    refs: [m.segments[1], ...m.requirements.map((r) => r.refId)],
    priority: i === 1 ? 'High' : 'Normal',
    impact: 'Adds an editorial proposal for this candidate.',
    action: [
      'Link the reveal to the opening question.',
      'Use the qualified cut and retain the follow-up.',
      'Request an evidence review before reuse.',
      'Prepare a closing-clip draft with source references.',
      'Move the competing account into the opening.',
    ][i],
    origin: 'Simulated council',
    status: i === 4 ? 'rejected' : 'pending',
    reviewNote: i === 4 ? 'Earlier context is needed.' : '',
  }));
  prepare(p, end, 'Studio', 'Closing passage, reviewed in the illustrative fixture.');
  return p;
}

export function createSessionKeyMomentsProject(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
  brief?: string;
}): Project {
  return {
    id: seed.projectId,
    title: seed.title,
    genre: seed.brief?.trim() ? `Project · ${seed.brief.trim().slice(0, 72)}` : 'Session project',
    workspaceId: seed.workspaceId,
    asset: {
      id: `asset-${seed.projectId}`,
      name: seed.title,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
    },
    records: {},
    moments: [],
    decisions: [],
    handoffs: [],
    relationships: [],
    recommendations: [],
    proposals: [],
    comparisons: [],
    serial: 0,
    imported: false,
  };
}
