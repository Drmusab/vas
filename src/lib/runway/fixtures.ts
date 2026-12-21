import { newNode, type Plan as Blueprint } from '../blueprint/models.ts';
import { compile, serialize } from '../blueprint/compiler.ts';
import { intake } from './contracts.ts';
import {
  type Context,
  type Plan,
  type Task,
  type Lane,
  type Calendar,
  type Contract,
  clone,
} from './models.ts';
export const workday: Calendar = {
  id: 'Office',
  zone: 'UTC',
  weekdays: [1, 2, 3, 4, 5],
  windows: [[540, 1020]],
  exceptions: {},
};
const start = '2026-11-09T09:00:00Z';
const scope = {
  workspace: 'VAS',
  project: 'Scientific explainer · scheduling study',
  series: 'Production studies',
  episode: 'Correlation and causation',
};
function packageFixture(
  pkg: string,
  title: string,
  req: string,
  del: string,
  requirement: string,
  output: string,
) {
  const p: Blueprint = {
    ...scope,
    revision: 'BP-RUNWAY-SAMPLE-1',
    number: 1,
    parent: '',
    nodes: [],
    links: [],
    sources: [],
    assumptions: [],
    decisions: [],
    criteria: [],
  };
  const w = newNode('Work package', pkg, title, p.revision, scope),
    r = newNode('Requirement', req, requirement, p.revision, scope),
    d = newNode('Deliverable', del, output, p.revision, scope);
  if (w.kind !== 'Work package' || r.kind !== 'Requirement' || d.kind !== 'Deliverable')
    throw Error('Invalid fixture.');
  for (const n of [w, r, d]) {
    n.review = 'Approved';
    n.purpose = n.title;
  }
  w.scope = title;
  r.life = 'Active';
  r.origins = [
    { kind: 'manual', author: 'Fixture producer', rationale: 'Scheduling demonstration scope.' },
  ];
  d.spec = output;
  d.format = 'Master and editable sources';
  p.nodes = [w, r, d];
  p.links = [
    { kind: 'Assignment', from: req, to: pkg, reason: 'Package responsibility' },
    { kind: 'Ownership', from: pkg, to: del, reason: 'Output owner' },
    { kind: 'Satisfaction', from: req, to: del, reason: 'Specified output' },
  ];
  p.criteria = [
    {
      id: 'AC-' + del,
      deliverable: del,
      description: 'Conforms to the approved brief.',
      required: true,
      method: 'Manual review',
      status: 'Not tested',
      evidence: '',
      note: '',
    },
  ];
  return intake(JSON.parse(serialize(compile(p, pkg, true), 'Runway', 'JSON')));
}
const definitions = [
  [
    'WP-004',
    'Scientific Explainer Package',
    'REQ-002',
    'DEL-001',
    'Explain correlation versus causation visually',
    'Animation package',
  ],
  [
    'WP-005',
    'Archive Integration',
    'REQ-AR',
    'DEL-AR',
    'Prepare cleared archive inputs',
    'Archive reference pack',
  ],
  [
    'WP-006',
    'Voiceover & Localization',
    'REQ-VO',
    'DEL-VO',
    'Provide aligned narration',
    'Voice master',
  ],
  [
    'WP-007',
    'Final Edit & Delivery',
    'REQ-FX',
    'DEL-FX',
    'Assemble and review the final edit',
    'Delivery package',
  ],
] as const;
export const resourceNames = ['Design', 'Archive', 'Voice', 'Editorial', 'Review'];
export function newTask(id: string, lane: Lane, resource: string, minutes = 480): Task {
  return {
    id,
    lane,
    minutes,
    effort: minutes,
    calendar: 'Office',
    provenance: 'Initial assumption',
    estimateNote: 'Initial duration for producer review.',
    demand: [{ resource, capability: resource, units: 1 }],
  };
}
export function fromContracts(contracts: Contract[], fixture = false) {
  const ctx: Context = {
    project: contracts[0]?.project ?? scope.project,
    contracts,
    items: [],
    calendars: [clone(workday), { ...clone(workday), id: 'Early shift', windows: [[420, 900]] }],
    resources: {
      revision: fixture ? 'CAP-SAMPLE-1' : 'Unavailable',
      stale: false,
      rows: fixture
        ? resourceNames.map((id) => ({
            id,
            title: id + ' team',
            capacity: 1,
            calendar: 'Office',
            capabilities: [id],
            bookings: [],
          }))
        : [],
    },
    actuals: [],
    fixture,
  };
  const p: Plan = {
    project: ctx.project,
    revision: 'SCHED-OPEN',
    baseline: '',
    capacityPin: ctx.resources.revision,
    start,
    calendar: 'Office',
    tasks: [],
    edges: [],
    milestones: [],
    pins: Object.fromEntries(contracts.map((c) => [c.package.id, c.id])),
    assumptions: [],
    conditions: [],
    capacityOverrides: {},
  };
  if (!fixture)
    for (const c of contracts)
      for (const r of c.requirements) {
        const id = c.package.id + '/' + r.id;
        const trace = c.references.find((ref) => ref.requirement === r.id)!;
        ctx.items.push({
          id,
          title: r.label,
          package: c.package.id,
          refs: [r.id, ...trace.outputs, ...trace.sources],
        });
        p.tasks.push(newTask(id, 'Editorial assembly', 'Editorial'));
      }
  return { ctx, p };
}
export function fixture(mode = 'Documentary') {
  const contracts = definitions.map((d) => packageFixture(d[0], d[1], d[2], d[3], d[4], d[5]));
  const { ctx, p } = fromContracts(mode === 'Empty' ? [] : contracts, true);
  if (mode === 'Empty') return { ctx, p };
  function task(id: string, title: string, index: number, lane: Lane, days: number, res: string) {
    const c = contracts[index];
    ctx.items.push({
      id,
      title,
      package: c.package.id,
      refs: [c.requirements[0].id, c.outputs[0].id],
    });
    const t = newTask(id, lane, res, days * 480);
    t.provenance = 'Expert estimate';
    t.estimateNote = 'Fixture production estimate, one assigned unit.';
    t.min = Math.max(60, t.minutes - 120);
    t.max = t.minutes + 480;
    p.tasks.push(t);
    return t;
  }
  task('WI-01', 'Verify Source Data', 0, 'Archive acquisition', 2, 'Review');
  task('WI-02', 'Visual Design Draft', 0, 'Motion graphics', 2, 'Design');
  task('WI-03', 'Motion Graphics Build', 0, 'Motion graphics', 5, 'Design');
  task('WI-04', 'Prepare Archive Assets', 1, 'Archive acquisition', 3, 'Archive').calendar =
    'Early shift';
  ctx.resources.rows.find((r) => r.id === 'Archive')!.calendar = 'Early shift';
  task('WI-05', 'Narration Sync', 2, 'Voiceover', 2, 'Voice');
  task('WI-06', 'Editorial Assembly', 3, 'Editorial assembly', 3, 'Editorial');
  task('WI-07', 'Review Gate', 3, 'Quality control', 1, 'Review');
  task('WI-08', 'Final Editorial Handoff', 3, 'Editorial assembly', 1, 'Editorial');
  for (const [a, b] of [
    ['01', '02'],
    ['02', '03'],
    ['01', '04'],
    ['01', '05'],
    ['03', '06'],
    ['04', '06'],
    ['05', '06'],
    ['06', '07'],
    ['07', '08'],
  ])
    p.edges.push({
      id: 'DEP-' + a + '-' + b,
      from: 'WI-' + a,
      to: 'WI-' + b,
      type: 'FS',
      lag: 0,
      calendar: 'Office',
      allowLead: false,
    });
  p.milestones = [
    {
      id: 'MS-LOCK',
      title: 'Editorial lock',
      items: ['WI-06'],
      protected: true,
      target: '2026-11-24T17:00Z',
    },
    {
      id: 'MS-DEL',
      title: 'Delivery target',
      items: ['WI-08'],
      protected: true,
      target: '2026-11-27T17:00Z',
    },
  ];
  ctx.actuals = [
    { id: 'WI-01', started: start, asOf: '2026-11-10T17:00Z', worked: 960, remaining: 960 },
  ];
  if (mode === 'Missing capacity') ctx.resources.rows = [];
  if (mode === 'Stale source') p.pins['WP-004'] = 'CONTRACT/previous/WP-004';
  if (mode === 'Cycle')
    p.edges.push({
      id: 'DEP-LOOP',
      from: 'WI-08',
      to: 'WI-01',
      lag: 0,
      allowLead: false,
      type: 'FS',
      calendar: 'Office',
    });
  return { ctx, p };
}

export function createSessionRunway(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}) {
  const built = fromContracts([], false);
  built.ctx.project = seed.projectId;
  built.p.project = seed.projectId;
  built.p.revision = `RW-${seed.projectId}-OPEN`;
  return built;
}
