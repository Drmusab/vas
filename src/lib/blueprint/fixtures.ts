import { fixture as shotFixture } from '../shot-list/fixtures.ts';
import {
  categories,
  currentScope,
  newNode,
  type Plan,
  type Module,
  type Requirement,
  type Deliverable,
  type Origin,
  type WorkPackage,
} from './models.ts';
export function fixture(mode = 'documentary'): Plan {
  const p: Plan = {
    ...currentScope,
    revision: 'BP-V6-001',
    number: 1,
    parent: '',
    nodes: [],
    links: [],
    criteria: [],
    sources: [],
    assumptions: [],
    decisions: [],
  };
  const shots = shotFixture();
  function addSource(
    module: Module,
    entity: string,
    revision: string,
    label: string,
    role: string,
  ) {
    p.sources.push({
      ...currentScope,
      id: module + '|' + entity,
      module,
      entity,
      revision,
      label,
      role,
    });
  }
  for (const r of shots.sources) {
    const names: Partial<Record<typeof r.kind, Module>> = {
      Script: 'Script',
      Storyboard: 'Storyboard',
      Claim: 'Research',
      Asset: 'Library',
      Beat: 'Narrative Structure',
      Moment: 'Key Moments',
    };
    const module = names[r.kind];
    if (module)
      addSource(
        module,
        r.id,
        r.version,
        r.label,
        r.kind === 'Storyboard' && r.id === 'PN-007' ? 'Data-driven animation' : r.kind,
      );
  }
  for (const id of ['SH-043', 'SH-045', 'SH-047', 'SH-048']) {
    const s = shots.plan.shots.find((n) => n.id === id)!;
    addSource('Shot List', id, s.revision, s.description, s.spec.kind);
  }
  if (mode === 'empty') return p;
  const ref = (id: string): Origin => {
    const r = p.sources.find((s) => s.entity === id);
    if (!r) throw Error('Missing fixture source ' + id);
    return { kind: 'external', source: r.id, revision: r.revision };
  };
  const manual = (rationale: string): Origin => ({
    kind: 'manual',
    author: 'Fixture editor',
    rationale,
  });
  function wp(id: string, title: string, scope: string) {
    const n = newNode('Work package', id, title, p.revision, p) as WorkPackage;
    Object.assign(n, { purpose: scope, scope, review: 'Approved' });
    p.nodes.push(n);
  }
  function out(
    id: string,
    title: string,
    output: Deliverable['output'],
    pkg: string,
    spec: string,
    criteria: string[],
  ) {
    const d = newNode('Deliverable', id, title, p.revision, p) as Deliverable;
    Object.assign(d, {
      purpose: title,
      output,
      format:
        output === 'Voiceover'
          ? 'WAV · 48 kHz, 24-bit'
          : output === 'Captions'
            ? 'WebVTT + SRT'
            : output === 'Archive'
              ? 'Source master + license record'
              : 'UHD master + editable project',
      spec,
      review: 'Approved',
    });
    p.nodes.push(d);
    p.links.push({ kind: 'Ownership', from: pkg, to: id, reason: 'Accountable package' });
    criteria.forEach((description, i) =>
      p.criteria.push({
        id: id + '-AC' + (i + 1),
        deliverable: id,
        description,
        required: true,
        method: 'Manual review',
        status: 'Not tested',
        evidence: '',
        note: '',
      }),
    );
    return d;
  }
  function req(
    id: string,
    title: string,
    cat: number,
    purpose: string,
    origins: Origin[],
    pkg: string,
    deliver: string[],
    policy: Requirement['policy'] = 'General',
  ) {
    const r = newNode('Requirement', id, title, p.revision, p) as Requirement;
    Object.assign(r, {
      category: categories[cat],
      purpose,
      origins,
      policy,
      review: 'Approved',
      life: 'Active',
    });
    p.nodes.push(r);
    if (pkg)
      p.links.push({
        kind: 'Assignment',
        from: id,
        to: pkg,
        reason: 'Owns this production obligation',
      });
    for (const to of deliver)
      p.links.push({
        kind: 'Satisfaction',
        from: id,
        to,
        reason: 'Output provides the specified material',
      });
    return r;
  }
  wp(
    'WP-004',
    'Scientific explainer package',
    'Visual comparison, evidence diagram and editable source package.',
  );
  wp('WP-007', 'Voiceover production', 'English narration master and pickup reference.');
  wp('WP-008', 'Caption & accessibility package', 'Accessible captions and timing references.');
  wp('WP-011', 'Archive acquisition', 'Historical reference, licensing and representation.');
  wp('WP-005', 'Field B-roll', 'Observational footage and contextual inserts.');
  const criteria = [
    'Use terminology from the approved Script revision.',
    'Distinguish association and causation visually.',
    'Identify the data source for each example.',
    'Match the approved Storyboard intent.',
    'Provide a master and editable project.',
  ];
  out(
    'DEL-001',
    'Animation package',
    'Animation',
    'WP-004',
    '3840 × 2160 master, labeled axes and an editable motion project.',
    criteria,
  );
  out(
    'DEL-002',
    'Comparison diagram',
    'Graphic',
    'WP-004',
    'Layered graphic with source labels and caption-safe margins.',
    [criteria[1]],
  );
  out(
    'DEL-003',
    'Motion source project',
    'Handoff',
    'WP-004',
    'Editable source, fonts and dependency manifest.',
    [],
  );
  out(
    'DEL-010',
    'Voiceover master',
    'Voiceover',
    'WP-007',
    'Mono narration, 48 kHz PCM and a pronunciation sheet.',
    ['Match the approved pronunciation and language sheet.'],
  );
  const cap = out(
    'DEL-014',
    'Subtitle package',
    'Captions',
    'WP-008',
    'Time-aligned captions with speaker identification.',
    ['Inspect speaker labels and reading order.'],
  );
  cap.accessible = true;
  const arc = out(
    'DEL-021',
    'Archive evidence pack',
    'Archive',
    'WP-011',
    'Preserve source dates, rights and representation.',
    ['Record clearance territory and permitted use.'],
  );
  arc.inputs.push({
    id: 'license',
    label: 'Permission for historical valley footage',
    resolved: false,
  });
  out(
    'DEL-020',
    'Illustrative reconstruction',
    'Synthetic reconstruction',
    'WP-011',
    'Illustrative reconstruction with source notes.',
    [],
  );
  out(
    'DEL-006',
    'Field insert selects',
    'Graphic',
    'WP-005',
    'Scene-linked selection with source IDs.',
    ['Identify observation location.'],
  );
  out('DEL-023', 'Source contact sheet', 'Handoff', 'WP-005', 'Indexed reference thumbnails.', []);
  const r = req(
    'REQ-002',
    'Explain correlation vs causation visually',
    0,
    'Communicate the distinction clearly without implying that correlation alone establishes causation.',
    [ref('SB-042'), ref('PN-007'), ref('SH-043')],
    'WP-004',
    ['DEL-001', 'DEL-002'],
  );
  r.review = 'Needs review';
  r.constraints = [
    { id: 'CON-01', kind: 'Max seconds', text: '18' },
    { id: 'CON-02', kind: 'Editorial', text: 'Retain the qualification from SB-042.' },
  ];
  req(
    'REQ-006',
    'Prepare motion graphics source package',
    1,
    'Keep source layers and labels editable.',
    [ref('SH-043')],
    'WP-004',
    ['DEL-003'],
  );
  req(
    'REQ-009',
    'Specify English narration and pronunciation',
    2,
    'Supply the agreed reading of scientific terms.',
    [manual('Editorial language plan for the documentary.')],
    'WP-007',
    ['DEL-010'],
    'Pronunciation',
  );
  req(
    'REQ-012',
    'Retain authentic historical imagery',
    4,
    'Use original evidence in the historical sequence.',
    [ref('CL-014')],
    'WP-011',
    ['DEL-021'],
    'Authentic archive',
  );
  req(
    'REQ-014',
    'Provide an on-screen comparison diagram',
    1,
    'Show both patterns at a consistent scale.',
    [ref('SB-042'), ref('PN-007')],
    'WP-004',
    ['DEL-002'],
  );
  const stale = req(
    'REQ-017',
    'Include real-world field examples',
    3,
    'Ground the explanation in a field observation.',
    [ref('SH-045'), ref('SB-042')],
    'WP-005',
    ['DEL-006'],
  );
  const old = stale.origins[1];
  if (old.kind === 'external') old.revision = 'Earlier captured draft';
  req(
    'REQ-020',
    'Caption scientific terms and speaker changes',
    5,
    'Make the narration accessible without audio.',
    [ref('SB-042')],
    'WP-008',
    ['DEL-014'],
    'Accessibility',
  );
  req(
    'REQ-021',
    'Allow illustrative reconstruction',
    4,
    'Consider a synthetic replacement for the historical evidence.',
    [ref('SH-047')],
    'WP-011',
    ['DEL-020', 'DEL-021'],
    'Synthetic reconstruction',
  );
  req(
    'REQ-023',
    'Identify the source for archive stills',
    3,
    'Retain publication and attribution details.',
    [manual('Producer requested a source manifest.')],
    'WP-011',
    [],
  );
  req(
    'REQ-025',
    'Provide an on-screen comparison diagram',
    1,
    'Second request for the same screen graphic.',
    [ref('PN-007')],
    'WP-004',
    ['DEL-002'],
  ).review = 'Draft';
  const x = req(
    'REQ-028',
    'Introduce next episode’s host',
    0,
    'Opening for a different episode.',
    [manual('Imported from the follow-up episode.')],
    '',
    [],
  );
  x.episode = 'Follow-up';
  req(
    'REQ-031',
    'Prepare a vertical teaser',
    5,
    'Platform cut outside this delivery.',
    [manual('Deferred per the agreed documentary scope.')],
    '',
    [],
  ).omission = 'The current commission covers the documentary master only.';
  p.links.push(
    {
      kind: 'Assignment',
      from: 'REQ-020',
      to: 'WP-004',
      reason: 'The animated label layout must reserve caption space.',
    },
    {
      kind: 'Dependency',
      from: 'WP-004',
      to: 'WP-008',
      reason: 'Captions use the approved on-screen wording.',
    },
  );
  p.assumptions.push({
    id: 'ASM-001',
    statement: 'Historical archive footage can be licensed for this release.',
    related: ['REQ-012', 'WP-011'],
    owner: 'Archive producer',
    date: '',
    evidence: '',
    state: 'Unverified',
    impact: 'The historical comparison would need another treatment.',
    resolution: 'Obtain the rights holder’s written terms.',
  });
  if (mode === 'cycle')
    p.links.push({
      kind: 'Dependency',
      from: 'WP-008',
      to: 'WP-004',
      reason: 'Imported circular dependency for review.',
    });
  return p;
}

export function createSessionBlueprint(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
  seriesId?: string | null;
  episodeId?: string | null;
}): Plan {
  return {
    workspace: seed.workspaceId,
    project: seed.projectId,
    series: seed.seriesId || seed.projectId,
    episode: seed.episodeId || 'standalone',
    revision: `BP-${seed.projectId}-001`,
    number: 1,
    parent: '',
    nodes: [],
    links: [],
    criteria: [],
    sources: [],
    assumptions: [],
    decisions: [],
  };
}
