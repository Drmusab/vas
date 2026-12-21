import { fixture as scriptFixture } from '../script/fixtures.ts';
import { blocks } from '../script/models.ts';
import { seconds } from '../script/integrity.ts';
import { researchSkills } from '../research/registry.generated.ts';
import {
  clone,
  emptyPanel,
  treatment,
  type Board,
  type FrameKind,
  type Reference,
  type Panel,
  type Modality,
  type SourceBlock,
} from './models.ts';
export const projects = [
  ['valley', 'Restoring the Valley'],
  ['archive', 'The Lost Crossing'],
  ['science', 'Light through Water'],
  ['interview', 'Voices from the Field'],
  ['tutorial', 'Inside a Caption Workflow'],
  ['blank', 'Empty storyboard'],
] as const;
const catalog: [FrameKind, string][] = [
  ['valley', 'Valley establishing still'],
  ['interview', 'Field interview still'],
  ['field', 'Notebook detail'],
  ['mountain', 'Mountain pass'],
  ['sunset', 'Last light in the valley'],
  ['map', 'Watershed map study'],
  ['archive', 'Archive building study'],
  ['plant', 'Industrial skyline study'],
  ['trend', 'Parallel trend diagram'],
  ['scatter', 'Association diagram'],
  ['flow', 'Hidden variable diagram'],
  ['type', 'Editorial title card'],
  ['captions', 'Caption timing study'],
  ['refraction', 'Light path study'],
];
const refs: Reference[] = catalog.map(([kind, title], i) => ({
  id: 'REF-' + kind,
  title,
  kind,
  available: true,
  origin: i < 5 ? 'Key Moments · local reference still' : 'Storyboard · local vector study',
  provenance: i < 5 ? 'Illustrative demo still' : 'Planning illustration',
}));
type Card = [string, string, Modality, FrameKind, number];
const valley: Card[] = [
  [
    'Observed change',
    'Open wide on the valley before introducing the field observation.',
    'B-roll',
    'valley',
    10,
  ],
  [
    'Research question',
    'Let the field researcher pose the question in their own words.',
    'Live action',
    'interview',
    10,
  ],
  ['The watershed', 'Trace the study area and the flow of water downstream.', 'Map', 'map', 16],
  [
    'Earlier seasons',
    'Set the observation beside an earlier account of the valley.',
    'Archive',
    'archive',
    16,
  ],
  [
    'Changing conditions',
    'Establish the industrial setting upstream.',
    'Documentary footage',
    'plant',
    14,
  ],
  [
    'Two rising lines',
    'Show two measures changing together over time.',
    'Data visualization',
    'trend',
    14,
  ],
  [
    'Correlation vs causation',
    'Distinguish an observed association from a causal explanation.',
    'Diagram',
    'scatter',
    18,
  ],
  [
    'The hidden variable',
    'Reveal how rainfall could affect both observations.',
    'Animation',
    'flow',
    16,
  ],
  ['Across the basin', 'Locate the comparison area on the same watershed.', 'Map', 'map', 14],
  [
    'Field interpretation',
    'Return to the researcher for the limits of the finding.',
    'Live action',
    'interview',
    16,
  ],
  ['What we can say', 'Summarize the observation and its qualification.', 'Typography', 'type', 14],
  [
    'Practical implication',
    'End on the valley as the field team plans the next observation.',
    'B-roll',
    'sunset',
    18,
  ],
];
const other: Record<string, [string, string, string[], string[]]> = {
  archive: [
    'The Lost Crossing — Historical Documentary',
    'Archive plan',
    [
      'River crossing',
      'The survey',
      'An earlier route',
      'Changing banks',
      'Oral history',
      'The site today',
    ],
    [
      'Establish the crossing in the present landscape.',
      'Locate the original route in the written survey.',
      'Distinguish the surviving account from the planned reconstruction.',
    ],
  ],
  science: [
    'Light through Water — Scientific Explainer',
    'Science plan',
    [
      'A bending line',
      'The viewing angle',
      'Two media',
      'Ray paths',
      'What changes',
      'Try another angle',
    ],
    [
      'A submerged line appears displaced.',
      'The ray diagram models the change in direction at an interface.',
      'Compare the observed image with the explanatory sketch.',
    ],
  ],
  interview: [
    'Voices from the Field — Interview',
    'Interview plan',
    [
      'Meet the speaker',
      'First impressions',
      'A field note',
      'A difficult question',
      'The clarification',
      'Looking back',
    ],
    [
      'Open on the interview location.',
      'The speaker qualifies an earlier statement.',
      'Return to the field notes for context.',
    ],
  ],
  tutorial: [
    'Inside a Caption Workflow — Visual Tutorial',
    'Tutorial plan',
    [
      'First listen',
      'Caption track',
      'Speaker change',
      'Timing check',
      'Second reader',
      'Final review',
    ],
    [
      'Mark the pause before the second speaker.',
      'Compare the caption boundary with the spoken words.',
      'Review the revision with a second reader.',
    ],
  ],
};
const projectFrames: Record<string, [Modality, FrameKind][]> = {
  archive: [
    ['B-roll', 'valley'],
    ['Map', 'map'],
    ['Archive', 'archive'],
    ['Illustration', 'archive'],
    ['Live action', 'interview'],
    ['B-roll', 'sunset'],
  ],
  science: [
    ['Illustration', 'refraction'],
    ['Diagram', 'refraction'],
    ['Diagram', 'refraction'],
    ['Animation', 'refraction'],
    ['Simulation', 'refraction'],
    ['Diagram', 'refraction'],
  ],
  interview: [
    ['Live action', 'interview'],
    ['B-roll', 'valley'],
    ['B-roll', 'field'],
    ['Live action', 'interview'],
    ['Live action', 'interview'],
    ['B-roll', 'sunset'],
  ],
  tutorial: [
    ['Screen recording', 'captions'],
    ['Diagram', 'captions'],
    ['Live action', 'interview'],
    ['Screen recording', 'captions'],
    ['Screen recording', 'captions'],
    ['Diagram', 'captions'],
  ],
};
export function fixture(key: string) {
  const doc = scriptFixture(key === 'tutorial' ? 'tutorial' : 'valley').draft;
  const captured = blocks(doc).filter((b) =>
    ['SB-040', 'SB-042', 'SB-045', 'SB-047'].includes(b.id),
  );
  const sources: SourceBlock[] = captured.map((b, i) => ({
    id: b.id,
    revision: doc.id + '@' + b.textRevision,
    text: b.text,
    seconds: seconds(b, doc),
    beats: [i === 1 ? 'B-04' : 'B-0' + (i + 1)],
    claims: b.links.filter((l) => l.target.startsWith('CL-')).map((l) => l.target),
    available: true,
    position: i,
    change: '',
  }));
  const secondary = other[key];
  if (secondary && key !== 'tutorial')
    sources.forEach((s, i) =>
      Object.assign(s, {
        id: key + '-block-' + (i + 1),
        text: secondary[3][i] ?? 'Leave a pause for the closing voiceover.',
        revision: key + '-script@1',
        claims: [],
      }),
    );
  const board: Board = {
    id: key + '-plan',
    project: key,
    title:
      secondary?.[0] ??
      (key === 'blank' ? 'Untitled visual plan' : 'Restoring the Valley — Documentary Visual Plan'),
    revision: key + '-v3',
    number: 3,
    parent: null,
    sequences: [],
    refs: clone(refs),
    free: [],
    receipts: [],
    exceptions: [],
  };
  if (key === 'blank') return { board, sources: [] as SourceBlock[] };
  board.free = [sources[3].id];
  const rows = secondary
    ? secondary[2].map((title, i): Card => [
        title,
        secondary[3][Math.floor(i / 2)],
        ...projectFrames[key][i],
        10 + i * 2,
      ])
    : valley;
  const titles = secondary
    ? secondary[2]
    : ['Hook', 'Context', 'Problem', 'Demonstration', 'Reveal', 'Resolution'];
  let cursor = 0;
  titles.forEach((title, i) => {
    const seq = {
      id: 'SQ-0' + (i + 1),
      title,
      sceneIds: ['Scene ' + String(i + 1).padStart(2, '0')],
      panels: [] as Panel[],
    };
    const count = secondary ? (key === 'tutorial' ? 8 : 1) : [2, 2, 2, 3, 2, 1][i];
    for (let j = 0; j < count; j++) {
      const index = cursor++;
      const [name, purpose, mode, art, duration] = rows[secondary ? i : index];
      const id = 'PN-' + String(index + 1).padStart(3, '0'),
        p = emptyPanel(id, 'SHOT-' + i + '-' + Math.floor(j / 2));
      const linked = [sources[secondary ? Math.floor(i / 2) : index < 3 ? 0 : index < 9 ? 1 : 2]];
      if (!secondary && index === 6) linked.push(sources[0]);
      Object.assign(p, {
        title: name + (key === 'tutorial' && j ? ' · ' + (j + 1) : ''),
        intent: purpose,
        description: purpose,
        asset: 'REF-' + art,
        modality: mode,
        duration: duration * 1000,
        transition: index === 6 ? 'Dissolve' : 'Cut',
        camera: mode === 'Live action' ? 'Medium close-up' : 'Wide frame',
        motion: mode === 'Live action' ? 'Hold on the speaker' : 'Slow reveal',
        composition:
          art === 'scatter'
            ? 'Pair the observed trend with a labeled possible common cause.'
            : 'Keep the subject clear of the caption area.',
        revision: board.revision,
        review: index === 4 ? 'In review' : index === 5 ? 'Needs review' : 'Approved',
        readiness: index === 5 ? 'Awaiting design' : 'Reference available',
        need: index === 5 ? 'Approved data artwork' : 'Production visual based on the reference',
        acquisition: art === 'interview' ? 'Film on location' : 'Editorial design',
        beats: [...new Set(linked.flatMap((s) => s.beats))],
        moments: art === 'interview' ? ['KM-024'] : [],
      });
      p.anchors = linked.map((s, k) => ({
        id: id + '-a' + k,
        source: clone(s),
        relation: 'Illustrates',
      }));
      p.truth = {
        representation: art === 'archive' ? 'Archival reference' : 'Illustration',
        rights: art === 'archive' ? 'Needs review' : 'Not applicable',
        evidence: 'Not assessed',
        disclosure: 'Illustrative planning reference',
        sourceNote: art === 'archive' ? 'Archive acquisition pending' : 'Local planning study',
      };
      Object.assign(p.continuity, {
        setting: secondary?.[0].split(' — ')[0] ?? 'Valley',
        style: secondary?.[1] ?? 'Field documentary',
        lighting: key === 'tutorial' || key === 'science' ? 'Controlled light' : 'Natural light',
        enter: j ? 'Left' : '',
        exit: 'Right',
      });
      if (index === 5) p.continuity.enter = 'Right';
      if (!secondary && index === 6) {
        p.variants = [
          {
            id: 'ALT-01',
            name: 'Progressive title reveal',
            panelRevision: p.revision,
            treatment: {
              ...treatment(p),
              asset: 'REF-type',
              modality: 'Typography',
              duration: 12000,
              description: 'Reveal the qualification after the observation.',
            },
            status: 'Candidate',
          },
        ];
      }
      seq.panels.push(p);
    }
    board.sequences.push(seq);
  });
  if (secondary && key === 'archive') {
    board.sequences[2].panels[0].asset = '';
    board.sequences[2].panels[0].readiness = 'Asset requested';
  }
  if (key === 'tutorial') board.sequences[4].title = 'Timing review · مراجعة التوقيت';
  if (key === 'science') {
    sources[1].revision += ':2';
    sources[1].change = 'Text changed';
  }
  board.receipts = board.sequences.flatMap((seq) =>
    seq.panels
      .filter((p) => p.review === 'Approved')
      .map((p) => ({
        id: 'FIX-' + p.id,
        target: p.id,
        panelRevision: p.revision,
        revision: board.revision,
        sourceVersions: p.anchors.map((a) => a.source.id + '@' + a.source.revision),
        before: 'In review',
        after: 'Approved',
        reason: 'Accepted the illustrative visual plan in the demo fixture.',
        reviewer: 'Fixture editor',
        at: '2026-11-13T10:24:00Z',
      })),
  );
  return { board, sources };
}

export function createSessionStoryboard(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}): { board: Board; sources: SourceBlock[] } {
  const board: Board = {
    id: `SB-${seed.projectId}`,
    workspace: seed.workspaceId,
    project: seed.projectId,
    title: seed.title,
    revision: `REV-${seed.projectId}-1`,
    number: 1,
    parent: null,
    sequences: [
      {
        id: 'SQ-01',
        title: 'Sequence 01 · Opening',
        sceneIds: ['S01'],
        panels: [],
      },
    ],
    refs: [],
    free: [],
    receipts: [],
    exceptions: [],
  };
  return { board, sources: [] };
}
const library = [
  ['visual-storyboard', 'Mark a foreground, subject and background plane.', 'composition'],
  ['visual-explanation-planner', 'Reveal the mechanism in two clearly labeled steps.', 'motion'],
  [
    'visual-evidence-planner',
    'Reserve room for the source label beside the visual.',
    'composition',
  ],
  ['concept-to-scene-skill', 'Stage the concept as a single observable action.', 'description'],
  [
    'scene-prompt-packager-skill',
    'Describe the subject, setting and framing in the shot brief.',
    'description',
  ],
  ['visual-style-bible-skill', 'Repeat the established two-color graphic language.', 'composition'],
  [
    'character-consistency-spec-skill',
    'Keep the subject on the established side of frame.',
    'composition',
  ],
  [
    'story-visual-density-planner',
    'Hold on the key visual before introducing a second element.',
    'motion',
  ],
  [
    'faceless-documentary-visual',
    'Use a close view of the field notes to carry the narration.',
    'description',
  ],
  ['story-asset-manifest', 'Request a clean source frame and a caption-safe version.', 'need'],
  ['story-to-animation-prompt-skill', 'Reveal the diagram one relationship at a time.', 'motion'],
  ['video-editor-handoff-skill', 'Record the planned transition and caption position.', 'need'],
] as const;
export const skills = library.map(([key, sample, field]) => {
  const row = researchSkills.find((s) => s.id === key || s.name === key || s.id === key + '-skill');
  return {
    id: row?.id ?? key,
    name: key,
    registry: row?.registryStatus ?? 'Unavailable',
    sample,
    field,
  };
});
