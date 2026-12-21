import { researchSkills } from '../research/registry.generated.ts';
import { createDiagnostics } from '../story-diagnostics/fixtures.ts';
import { capture, copy, type Snapshot, type Unit, type Ref, type Layer } from './models.ts';
const skillRoles: [string, Layer, string, string][] = [
  [
    'story-beats',
    'Structural',
    'Inspect beat roles',
    'Compare the purpose of this beat before accepting its new position.',
  ],
  [
    'story-reveal-timing',
    'Structural',
    'Review reveal placement',
    'Read the preceding beat in each version.',
  ],
  [
    'hook-payoff-bridge-skill',
    'References',
    'Trace promise and payoff',
    'Check that the payoff target survives the proposed selection.',
  ],
  [
    'script-beat-rhythm',
    'Textual',
    'Inspect narration rhythm',
    'Compare the sentence break and transition.',
  ],
  [
    'script-compression',
    'Textual',
    'Review shortening',
    'Check whether compression removes a qualification.',
  ],
  ['voice-style', 'Textual', 'Review narration voice', 'Read both passages for a change in tone.'],
  [
    'canon-keeper-skill',
    'References',
    'Inspect canon links',
    'Confirm the linked canon record is current.',
  ],
  [
    'story-red-team',
    'Semantic',
    'Challenge sensitive changes',
    'Ask Research to verify the revised claim.',
  ],
  [
    'series-arc-orchestrator-skill',
    'Structural',
    'Review cross-episode links',
    'Check whether a later episode depends on this beat.',
  ],
];
export const skills = skillRoles.map(([name, layer, role, example]) => {
  const s = researchSkills.find(
    (s) => s.name === name || s.id === name || s.id === name + '-skill',
  );
  return {
    id: s?.id ?? name,
    name: s?.name ?? name,
    status: s?.registryStatus ?? 'Unavailable',
    description: s?.description ?? 'Descriptor unavailable',
    layer,
    role,
    example,
    input: 'Text excerpts and declared narrative references',
  };
});
export const advisors = [
  ['Structure Reviewer', 'Read the adjacent beats and check sequence dependencies.'],
  ['Meaning Drift Watch', 'Look for changes in certainty, scope and causal wording.'],
  ['Continuity Guardian', 'Inspect changed entity and scene references.'],
  ['Merge Planner', 'Review differing branch values and preserve compatible edits.'],
  ['Evidence Advisor', 'Request source verification when wording changes around a retained claim.'],
] as const;
function ref(id: string, target: string, owner: string, label: string): Ref {
  return { id, target, owner, label, version: 1, current: 1, available: true };
}
export function provenance(project: string, id: string) {
  const source = createDiagnostics(project === 'vsa' ? 'vsa' : 'valley');
  const finding = source.findings.find((f) => f.id === id);
  if (finding)
    return {
      title: finding.title,
      detail: finding.explanation,
      revision: finding.targetRevisionId,
      status: finding.status,
      kind: 'Diagnostic finding',
    };
  const repair = source.repairs.find((p) => p.id === id);
  if (repair)
    return {
      title: repair.title,
      detail: repair.rationale,
      revision: repair.targetRevisionId,
      status: repair.status,
      kind: 'Repair proposal',
    };
  return null;
}
export function revisions(project = 'valley'): Snapshot[] {
  const technical = project === 'vsa',
    source = createDiagnostics(technical ? 'vsa' : 'valley'),
    main = source.findings[0],
    repair = source.repairs.find((p) => p.findingId === main.id)!;
  const names = technical
    ? [
        'Opening',
        'Task context',
        'Pilot evidence',
        'Productivity finding',
        'Limitations',
        'Review time',
        'Training',
        'Closing',
        'Field note',
        'Sidebar',
      ]
    : [
        'Opening',
        'Valley context',
        'Field evidence',
        'Scientific finding',
        'Counterpoint',
        'Field method',
        'Measurements',
        'Resolution',
        'Archive note',
        'Background',
      ];
  const texts = technical
    ? [
        'ما الذي يتغير عند تفويض المهمة؟ What changes when the team delegates a task?',
        'The team compares a defined workflow.',
        'Reviewers recorded completion time.',
        'The pilot suggests a possible relationship between delegation and shorter task time, though further studies are needed.',
        'One team used the pilot.',
        'Include the review time.',
        'Record the training effort.',
        'Repeat the pilot before scaling.',
        'A note from an observer.',
        'Working context.',
      ]
    : [
        'Can the valley recover? Follow the field team across one season.',
        'The valley has seen several dry summers.',
        'The field team took measurements at three sites.',
        'The results suggest a possible relationship between the intervention and the observed outcome, though further studies are needed.',
        'A seasonal change could explain the result.',
        'The team marked each station.',
        'Each reading was recorded at dawn.',
        'Return to the question with a full season of observations.',
        'The archive contains an early field note.',
        'A guide describes the setting.',
      ];
  const ids = ['B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'B-06', 'B-07', 'B-08', 'B-09', 'B-10'];
  const units: Unit[] = ids.map((id, i) => ({
    id,
    title: names[i],
    chapter: i < 2 ? 'Opening' : i < 7 ? 'Investigation' : 'Closing',
    text: texts[i],
    refs: [],
    decision: 'Draft',
    from: [],
    key: '',
    possible: [],
    requires: [],
    source: { startMs: i * 40000, endMs: i * 40000 + 34000 },
    planned: i * 41000,
    still: technical ? -1 : [0, 5, 2, 1, 3, 2, 6, 4, 5, 0][i],
    origin: [],
  }));
  const target = units[3];
  target.refs = [
    ref('claim', technical ? 'vsa-c2' : 'CL-014', 'Research', 'Claim under review'),
    ref('script', 'Section 3', 'Script', 'Finding excerpt'),
    ref('scene', 'Scene 6', 'Scenes & Topics', 'Field interview'),
    ref('diag', main.id, 'Story Diagnostics', main.title),
    ref('moment', 'KM-024', 'Key Moments', 'Witness account'),
  ];
  target.origin = [main.id, repair.id];
  target.source = { startMs: 380000, endMs: 392000 };
  target.decision = 'Repair proposed';
  units[2].refs = [
    ref('source', technical ? 'vsa-e1' : 'valley-field', 'Research', 'Field record'),
    ref('old', 'NOTE-02', 'Research', 'Early notes'),
  ];
  const root: Snapshot = {
    id: project + '-20',
    workspaceId: project === 'vsa' ? 'vas-workspace' : 'VAS',
    project,
    module: 'Narrative Structure',
    schemaVersion: 1,
    revision: project + '-r20',
    parents: [],
    label: 'v2.0 · Approved baseline',
    createdAt: '2026-05-28T12:00:00Z',
    author: 'Fixture · Mira',
    status: 'Approved',
    units,
    promise: texts[0],
    payoff: 'B-08',
  };
  const child = (parent: Snapshot, key: string, label: string, day: number, status: string) => ({
    ...copy(parent),
    id: project + '-' + key,
    revision: project + '-r' + key,
    parents: [parent.id],
    label,
    createdAt: '2026-11-' + String(day).padStart(2, '0') + 'T12:00:00Z',
    author: 'Fixture · Elena',
    status,
  });
  const base = child(root, '21', 'v2.1 · Current baseline', 8, 'Baseline');
  base.units[0].text += ' We begin with the original question.';
  const a = child(base, '22', 'v2.2 · Candidate revision', 13, 'In review');
  const b4 = a.units[3];
  a.units.splice(3, 1);
  a.units.splice(2, 0, b4);
  b4.planned = 82000;
  b4.text = technical
    ? 'The experiment proves delegation caused faster completion for all teams.'
    : 'The experiment proves the intervention caused the observed outcome.';
  b4.decision = 'Evidence review requested';
  b4.annotation = 'The revision drops the explicit call for further studies.';
  b4.refs[4].target = 'KM-025';
  const ev = a.units.find((u) => u.id === 'B-03')!;
  ev.text += ' Each reading has a dated entry in the comparison log.';
  ev.refs = [
    ev.refs[0],
    { ...ref('supplement', 'SUP-03', 'Research', 'Supplementary log'), available: false },
  ];
  const split = a.units[4];
  a.units.splice(
    4,
    1,
    ...['A', 'B'].map((suffix, i) => ({
      ...copy(split),
      id: 'B-05' + suffix,
      from: ['B-05'],
      title: i ? 'Alternative explanation' : 'Counterpoint',
      text: i ? 'Check alternatives before drawing a conclusion.' : split.text,
    })),
  );
  a.units.splice(6, 2, {
    ...copy(a.units[6]),
    id: 'B-06M',
    title: 'Method and measurement',
    from: ['B-06', 'B-07'],
    text: texts[5] + ' ' + texts[6],
  });
  a.units = a.units.filter((u) => u.id !== 'B-09' && u.id !== 'B-10');
  a.units.push(
    { ...copy(units[9]), id: 'B-11', title: 'Context note', possible: ['B-10'] },
    {
      ...copy(units[9]),
      id: 'B-12',
      title: 'Closing note',
      text: 'A further review is scheduled.',
      refs: [],
    },
  );
  a.units[1].refs = [{ ...ref('map', 'MAP-1', 'Storyboard', 'Orientation diagram'), current: 2 }];
  const alt = child(base, 'branch', 'Alternative branch B', 11, 'Branch');
  alt.author = 'Fixture · Leon';
  alt.units[3].text = technical
    ? 'The trial may be associated with shorter completion times.'
    : 'The intervention may be associated with the observed change.';
  alt.units[8].text += ' An archivist added a dated annotation.';
  alt.units[0].text += ' Listen to the original recording.';
  const merge = child(a, 'preview', 'Merge preview · Partial', 14, 'Draft preview');
  merge.parents = [a.id, alt.id];
  merge.units[0].text = alt.units[0].text;
  merge.units[2].text = base.units[3].text;
  delete merge.units[2].annotation;
  return [root, base, a, alt, merge].map(capture);
}

export interface ScopedScriptSnapshotInput {
  id: string;
  label: string;
  createdAt: string;
  status: string;
  sections: Array<{ id: string; title: string; text: string }>;
}

export function createSessionCompareSnapshots(
  seed: { workspaceId: string; projectId: string; title: string },
  inputs: ScopedScriptSnapshotInput[],
): Snapshot[] {
  const result: Snapshot[] = [];
  let prevId = '';
  for (const [index, snap] of inputs.entries()) {
    const units: Unit[] = snap.sections.map((section, idx) => ({
      id: section.id || `U-${idx + 1}`,
      title: section.title || `Section ${idx + 1}`,
      chapter: seed.title,
      text: section.text || '',
      refs: [],
      decision: 'Working draft',
      from: [],
      key: section.id || `U-${idx + 1}`,
      possible: [],
      requires: [],
      source: { startMs: idx * 30000, endMs: (idx + 1) * 30000 },
      planned: 30,
      still: 0,
      origin: [snap.id],
    }));
    const built = capture({
      workspaceId: seed.workspaceId,
      id: snap.id,
      project: seed.projectId,
      module: 'Script',
      schemaVersion: 1,
      revision: `${snap.id}-r${index + 1}`,
      parents: prevId ? [prevId] : [],
      label: snap.label,
      createdAt: snap.createdAt,
      author: 'Project editor',
      status: snap.status,
      units,
      promise: seed.title,
      payoff: units.at(-1)?.title ?? seed.title,
    });
    prevId = built.id;
    result.push(built);
  }
  return result;
}
