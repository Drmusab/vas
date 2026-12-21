import { fixture as storyboard } from '../storyboard/fixtures.ts';
import {
  fields,
  methods,
  baseRequirements,
  blankSpec,
  writeField,
  capture,
  clone,
  makeShot,
  categories,
  type Plan,
  type Source,
  type Method,
  type Spec,
  type Option,
  type Shot,
} from './models.ts';

const examples: Record<Method, readonly string[]> = {
  'Live action': [
    'A-camera',
    '50 mm',
    'Medium close-up',
    'Eye level',
    'Locked frame',
    'Soft key and bounce',
    'Field interview site',
    'Lavalier and room tone',
    'Keep subject camera-left',
  ],
  'B-roll': [
    'Riverbank and field notes',
    'Field unit',
    'Follow the observer marking the gauge',
    'Hold the location before the detail',
    'Location reference',
    'Ground the observation',
  ],
  'Archive / stock': [
    'Earlier views of the river crossing',
    'Dated and attributable still',
    'Demo clearance worksheet',
    'Archive collection record',
    '16:9 still, uncropped master',
    'Contemporary map with disclosure',
  ],
  'Motion graphics': [
    'Reveal the distinction in two steps',
    'Restrained line animation',
    'Data marks, labels and qualification',
    'Valley graphic language',
    'Hold final comparison',
    'Field observation worksheet',
    '16:9 composition, editable layers',
  ],
  'AI generation': [
    'Illustrate a hypothetical change in rainfall',
    'Concept reference sheet',
    'Maintain setting and palette',
    'Label as synthetic illustration',
    'Editorial review before use',
    'Use a labeled diagram',
  ],
  'Screen capture': [
    'Analysis worksheet',
    'Chart and source notes',
    '1920 × 1080',
    'Open comparison and select series',
    'Highlight the active cell',
    'Use anonymized demonstration records',
  ],
  Diagram: [
    'Field observation worksheet',
    'Contrast association with a possible common cause',
    'Separate shape and color cues',
    'Label both axes and the qualification',
    'Check labels against source wording',
    'Reveal one relationship at a time',
  ],
};
export const setupFor: Record<Method, string> = {
  'Live action': 'A-cam interview',
  'B-roll': 'Field unit',
  'Archive / stock': 'Archive pulls',
  'Motion graphics': 'Motion design',
  'AI generation': 'Concept package',
  'Screen capture': 'Worksheet capture',
  Diagram: 'Diagram bench',
};
export function sampleSpec(kind: Method): Spec {
  const s = blankSpec(kind);
  fields[kind].forEach((k, i) => writeField(s, k, examples[kind][i]));
  return s;
}
export function alternative(kind: Method, label: string, id: string): Option {
  return {
    id,
    label,
    spec: blankSpec(kind),
    assumption:
      kind === 'Diagram'
        ? 'Source labels and an approved data reference can be supplied.'
        : 'The team can obtain the inputs for the proposed method.',
    tradeoff:
      kind === 'Diagram'
        ? 'Simpler production, with less motion to explain the sequence.'
        : 'Changes the production setup and requires a fresh feasibility review.',
    setup: setupFor[kind],
    requirements: baseRequirements(kind),
  };
}
const sceneIntents = [
  [
    'Establish the valley',
    'Meet the field observer',
    'Frame the investigation',
    'Locate the watershed',
    'Introduce the first measurement',
    'Listen to the river',
    'Identify the question',
    'Bridge into fieldwork',
  ],
  [
    'Locate the comparison area',
    'Trace the annual survey',
    'Identify the water gauge',
    'Show the study boundary',
    'Explain the baseline',
    'Recall an earlier season',
    'Enter the field site',
  ],
  [
    'Observe the upstream plant',
    'Record the bank erosion',
    'Introduce the conflicting accounts',
    'Compare the earlier record',
    'Follow the sampling route',
    'Inspect the field log',
    'Explain a missing reading',
    'Question the initial inference',
    'Transition to the demonstration',
  ],
  [
    'Introduce the correlation question',
    'Everyday examples of association',
    'Correlation vs Causation Explainer',
    'Expert qualification',
    'Historical comparison',
    'Trace the worksheet calculation',
    'Hypothetical controlled scenario',
    'Summarize the key distinction',
    'Field team cutaway',
    'Narration bridge',
    'Visual decision checklist',
    'Transition to the next question',
  ],
  [
    'Return to the researcher',
    'Show the river after rain',
    'Compare the two accounts',
    'Highlight a qualification',
    'Examine a second location',
    'Reveal the alternate explanation',
    'Read the survey note',
    'Compare the measurements',
    'Hold for the response',
    'Bridge to conclusions',
  ],
  [
    'Summarize the observation',
    'Return to the opening site',
    'Show the remaining uncertainty',
    'Review the methodology',
    'Label the key limitation',
    'Revisit the field map',
    'Describe the next observation',
    'Hold on the interview',
    'Compare before and after',
    'Prepare the closing note',
    'Return to the water',
    'Close on the valley',
  ],
];
const demonstration: Method[] = [
  'Live action',
  'B-roll',
  'Motion graphics',
  'Live action',
  'Archive / stock',
  'Screen capture',
  'AI generation',
  'Diagram',
  'B-roll',
  'Live action',
  'Diagram',
  'Live action',
];
const durations = [8, 10, 18, 20, 16, 12, 14, 12, 10, 8, 14, 8];
export function fixture(mode = 'valley') {
  const { board, sources: script } = storyboard('valley');
  const references = new Map<string, Source>();
  function source(id: string, kind: Source['kind'], version: string, label: string) {
    if (!references.has(id))
      references.set(id, { id, kind, version, label, available: true, change: 'Initial fixture' });
    return capture(references.get(id)!);
  }
  const scenes = board.sequences.map((seq, i) => ({
    id: 'S0' + (i + 1),
    title: seq.title,
    upstream: seq.id,
    image: board.refs.find((r) => r.id === seq.panels[0]?.asset),
  }));
  const plan: Plan = {
    id: 'valley-shot-plan',
    revision: 'SL-1.4',
    number: 4,
    parent: null,
    scenes,
    shots: [],
    order: [],
    coverage: [],
    decisions: [],
  };
  const base = [1, 11, 21, 41, 61, 81];
  board.sequences.forEach((seq, si) => {
    const scene = scenes[si];
    const group: Shot[] = [];
    sceneIntents[si].forEach((text, i) => {
      const method = si === 3 ? demonstration[i] : methods[(si + i) % methods.length];
      const frame = seq.panels[si === 3 && i === 2 ? 0 : i % seq.panels.length];
      const id = 'SH-' + String(base[si] + i).padStart(3, '0');
      const s = makeShot(
        id,
        scene.id,
        String(i + 1).padStart(2, '0'),
        si === 3 && i === 2
          ? 'Communicate the distinction between correlation and causation.'
          : frame.intent,
        method,
        plan.revision,
      );
      s.description = text;
      s.spec = sampleSpec(method);
      s.type =
        method === 'Motion graphics'
          ? 'Explainer'
          : method === 'Live action'
            ? 'Interview'
            : method;
      s.setup = setupFor[method];
      s.ms = (si === 3 ? durations[i] : [8, 12, 16, 10, 14][i % 5]) * 1000;
      s.priority =
        i === 0 || i === 2 || i === 7 ? 'Essential' : i % 5 === 1 ? 'Optional' : 'Supporting';
      s.review = 'Approved';
      s.execution = 'Not started';
      s.critical = i === 0 || (si === 3 && i === 2) || (si === 4 && i === 5);
      if (s.critical) {
        s.why = 'Carries the ' + scene.title.toLowerCase() + ' coverage contract.';
        s.fallback = 'Use a labeled graphic with the same source qualification.';
      }
      s.anchors = [
        source(frame.id, 'Storyboard', frame.revision, frame.title),
        ...frame.anchors.map((a) =>
          source(a.source.id, 'Script', a.source.revision, a.source.text),
        ),
        ...frame.moments.map((m) => source(m, 'Moment', 'moments-v7', m)),
        ...frame.beats.map((b) => source(b, 'Beat', 'narrative-v4', b)),
        ...new Set(frame.anchors.flatMap((a) => a.source.claims)),
      ].map((a) => (typeof a === 'string' ? source(a, 'Claim', 'research-demo-1', a) : a));
      if (frame.asset)
        s.anchors.push(
          source(
            frame.asset,
            'Asset',
            board.revision,
            board.refs.find((r) => r.id === frame.asset)?.title ?? frame.asset,
          ),
        );
      if (method === 'Motion graphics' || method === 'Diagram')
        s.anchors.push(source('STYLE-VALLEY', 'Style', 'style-v1', 'Valley graphic language'));
      s.requirements.forEach((r) => (r.state = 'Available'));
      if (method === 'Archive / stock' && i % 2 === 0) s.requirements[2].state = 'Pending';
      if (i === 8 && si === 3) s.requirements[1].state = 'Missing';
      if ((i + si) % 7 === 1) s.review = 'Needs review';
      if (id === 'SH-043') {
        s.execution = 'In progress';
        s.review = 'In review';
        s.anchors.push(
          source(seq.panels[1].id, 'Storyboard', seq.panels[1].revision, seq.panels[1].title),
        );
        s.options = [
          alternative('Diagram', 'Simplified diagram', 'OPT-DIAGRAM'),
          alternative('Live action', 'Live action + graphic overlay', 'OPT-LIVE'),
        ];
      }
      if (i === 3) s.depends = [group[0].id];
      group.push(s);
    });
    plan.shots.push(...group);
    const names =
      si === 3
        ? ['Master', 'Demonstration', 'Evidence close-up', 'Reaction', 'Transition']
        : ['Establishing', 'Context', 'Detail', 'Transition'];
    names.forEach((category, i) =>
      plan.coverage.push({
        id: scene.id + '-C' + i,
        scene: scene.id,
        category,
        state: 'Required',
        reason: '',
        eligible:
          i === 1 && si === 3
            ? [group[2].id, group[7].id]
            : [group[i === names.length - 1 ? group.length - 1 : i].id],
        method: 'Any',
      }),
    );
  });
  plan.order = plan.shots.map((s) => s.id);
  for (const s of plan.shots.filter((s) => s.review === 'Approved'))
    plan.decisions.push({
      id: 'seed-' + s.id,
      shot: s.id,
      revision: plan.revision,
      shotRevision: s.revision,
      before: 'In review',
      after: 'Approved',
      reason: 'Accepted in the illustrative production plan.',
      time: '2026-11-13T10:24:00Z',
      reviewer: 'Fixture editor',
    });
  const sources = [...references.values()];
  if (mode === 'empty') {
    plan.id = 'empty-shot-plan';
    plan.shots = [];
    plan.order = [];
    plan.coverage = [];
    plan.decisions = [];
  }
  if (mode === 'exceptions') {
    plan.id = 'exceptions-shot-plan';
    const [a, b, c, d] = plan.shots;
    a.anchors = [];
    a.ms = 0;
    a.fallback = '';
    b.number = a.number;
    c.anchors.push({ kind: 'Storyboard', id: 'PN-MISSING', version: 'v1', label: 'Missing frame' });
    const stale = sources.find((r) => r.kind === 'Script');
    if (stale) {
      stale.version += '-2';
      stale.change = 'Script text changed';
    }
    d.spec = blankSpec('AI generation');
    d.review = 'Draft';
    plan.shots.find((s) => s.id === 'SH-043')!.spec = blankSpec('Motion graphics');
    plan.coverage.push({
      id: 'unmapped',
      scene: a.scene,
      category: categories[2],
      eligible: [],
      method: 'Any',
      state: 'Required',
      reason: '',
    });
  }
  return {
    boardId: board.id,
    plan,
    sources,
    frames: clone(board.refs),
    panels: board.sequences.flatMap((seq, i) =>
      seq.panels.map((p) => ({
        id: p.id,
        revision: p.revision,
        title: p.title,
        intent: p.intent,
        scene: scenes[i].id,
        approved: p.review === 'Approved',
        asset: p.asset,
        ms: p.duration,
        anchors: p.anchors
          .map((a) =>
            capture({
              ...script.find((s) => s.id === a.source.id)!,
              kind: 'Script',
              version: a.source.revision,
              label: a.source.text,
              change: '',
            }),
          )
          .concat(
            [...new Set(p.anchors.flatMap((a) => a.source.claims)), ...p.moments, ...p.beats]
              .map((id) => references.get(id))
              .filter((s): s is Source => !!s)
              .map(capture),
          ),
      })),
    ),
  };
}

export function createSessionShotList(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}): { plan: Plan; sources: Source[] } {
  const plan: Plan = {
    id: `shot-plan-${seed.projectId}`,
    workspace: seed.workspaceId,
    project: seed.projectId,
    revision: `SL-${seed.projectId}-1`,
    number: 1,
    parent: null,
    scenes: [{ id: 'S01', title: `${seed.title} · Scene 01`, upstream: 'Project Script' }],
    shots: [],
    order: [],
    coverage: [],
    decisions: [],
  };
  return { plan, sources: [] };
}
