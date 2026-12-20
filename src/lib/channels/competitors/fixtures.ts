import {
  defaults,
  defaultFilters,
  hour,
  topics,
  formats,
  profiles,
  type Desk,
  type Data,
  type Observation,
  type Role,
  type ProfileShift,
  type Pattern,
  type Policy,
} from './domain.ts';
import { demoWorkspace, utc } from '../publishing/contract.ts';
import { makeProfile, lock, fields } from './registry.ts';
import { freezeCohort } from './benchmark.ts';
const people: [string, Role, string, string, number, number, number][] = [
  ['FrameTheory Systems', 'Direct', 'AI systems', 'System diagrams', 4, 4, 2],
  ['StoryWorkbench Lab', 'Format', 'Developer education', 'Case-led teaching', 3, 5, 4],
  ['AgenticPulse Shorts', 'Emerging', 'AI systems', 'Rapid summaries', 1, 3, 5],
  ['Signal Orchard', 'Adjacent', 'Visual education', 'Visual metaphors', 2, 2, 4],
  ['Circuit Lantern', 'Direct', 'AI systems', 'Build and debug', 5, 2, 2],
  ['Mosaic Methods', 'Aspirational', 'Visual education', 'Animated guides', 3, 3, 5],
  ['Prompt Harbor', 'Adjacent', 'Developer education', 'Practical tool tests', 2, 4, 3],
  ['Notebook Forge', 'Substitute', 'Developer education', 'Hands-on labs', 4, 1, 3],
];
const titles = [
  'When an agent forgets',
  'A broken search loop',
  'Tools in sixty seconds',
  'A map of an agent',
  'The retry that never ends',
  'Every action on one canvas',
  'A test for tool calls',
  'Before the notebook runs',
];
// Profile snapshots capture reviewer observations about the channel, never performance.
const shifts: [ProfileShift, string, string, string][] = [
  [
    'Format adoption',
    'Explainers only',
    'Explainers and live demos',
    'A new demonstration format appeared.',
  ],
  [
    'Format withdrawal',
    'Monthly workshop',
    'No workshops observed in the latest window',
    'Check for a seasonal break before treating the change as permanent.',
  ],
  [
    'Cadence shift',
    'Two posts per week',
    'Three posts per week',
    'Review whether the sample includes a launch week.',
  ],
  [
    'Topic expansion',
    'Interface diagrams',
    'Interface and workflow diagrams',
    'Inspect the new workflow examples.',
  ],
  [
    'Topic contraction',
    'AI systems and hardware',
    'AI systems only in this window',
    'Missing topics may return later.',
  ],
  [
    'Series launch',
    'Standalone lessons',
    'Numbered lessons with a series introduction',
    'The release may be a limited run.',
  ],
  [
    'Positioning change',
    'Tool roundups',
    'Tool tests for developers',
    'The audience description has narrowed.',
  ],
  [
    'Bio change',
    'Weekly notebooks',
    'Guided labs and notebooks',
    'Check whether recent posts reflect this description.',
  ],
  [
    'Content unavailable',
    'Public companion overview',
    'Companion overview inaccessible',
    'Access may vary by location, time or account. Deletion is unconfirmed.',
  ],
  [
    'Cross-platform expansion',
    'YouTube observed',
    'LinkedIn also observed',
    'First detection does not establish a launch date.',
  ],
];
const mechanisms: [string, string, string, string, string][] = [
  [
    'PAT-014',
    'Failure-first explanation',
    'Teaching',
    'Open on a concrete breakdown, then work backwards to the missing condition.',
    'Needs a reproducible incident and a clear recovery.',
  ],
  [
    'PAT-021',
    'Proof-led hook',
    'Hook',
    'Show an observable result before revealing the method.',
    'Show a fair comparison and disclose the setup.',
  ],
  [
    'PAT-033',
    'Comparison ladder',
    'Visual',
    'Build a visual model in steps with a shared reference point.',
    'Use equivalent scales and accessible labels.',
  ],
  [
    'PAT-041',
    'Prediction pause',
    'Participation',
    'Ask the viewer to predict the next choice before revealing it.',
    'Allow time to reason without losing context.',
  ],
  [
    'PAT-047',
    'Stepwise teardown',
    'Narrative',
    'Deconstruct one system from outcome to components.',
    'Avoid implying a single root cause.',
  ],
  [
    'PAT-052',
    'Question framing',
    'Title',
    'Use an unresolved question as the title.',
    'Answer the question directly.',
  ],
  [
    'PAT-063',
    'Single visual anchor',
    'Thumbnail',
    'Build the thumbnail around a single object.',
    'Develop distinct artwork and composition.',
  ],
  [
    'PAT-071',
    'One-minute test',
    'Format',
    'Show one short repeatable test.',
    'Allow enough time for the result.',
  ],
  [
    'PAT-085',
    'Progressive series',
    'Series',
    'Return to the same learning goal across chapters.',
    'Make each installment independently useful.',
  ],
  [
    'PAT-091',
    'Companion reference',
    'Distribution',
    'Pair an explanation with a reference sheet.',
    'Make each item accessible on its own.',
  ],
];
function policies(ws: string): Policy[] {
  const base: Policy = {
    ws,
    id: 'PUBLIC-DEMO',
    terms: 'Synthetic public metadata · session only',
    expires: null,
    permissions: {
      acquire: 'permitted',
      display: 'permitted',
      compute: 'permitted',
      retain: 'permitted',
      share: 'permitted',
      export: 'restricted',
      assist: 'unknown',
    },
  };
  return [
    base,
    {
      ...base,
      id: 'DISPLAY-ONLY',
      terms: 'Display only · no derived measures or sharing',
      permissions: { ...base.permissions, compute: 'restricted', share: 'restricted' },
    },
    {
      ...base,
      id: 'LOCAL-ONLY',
      terms: 'Local analysis only',
      permissions: { ...base.permissions, share: 'restricted' },
    },
    {
      ...base,
      id: 'EXPIRED',
      expires: '2026-12-10T00:00:00Z',
      terms: 'Expired · suppress payload',
    },
  ];
}
export function createDesk(d: Data, ws: string): Desk {
  const now = d.evaluationClockIso;
  const c: Desk = {
    ws,
    now,
    mode: 'Observatory',
    shareableOnly: false,
    filters: defaultFilters(),
    selected: '',
    subject: '',
    selection: [],
    pattern: 'PAT-014',
    cell: 'AI agents|Demo',
    change: '',
    policies: policies(ws),
    observations: [],
    positions: [],
    changes: [],
    reviewed: [],
    profiles: [],
    patterns: [],
    patternHistory: [],
    runs: [],
    run: '',
    draft: null,
    undo: [],
    redo: [],
    packets: [],
    packet: '',
    notice: '',
  };
  const main = ws === demoWorkspace;
  if (!main && ws !== 'ws-medical-media') return c;
  const at = (hours: number) => new Date(utc(now) - hours * hour).toISOString();
  const original = d.competitors.filter((x) => x.workspaceId === ws);
  const seed = people.slice(0, main ? 8 : 3).map(([name, primary, niche, position], j) => {
    const prev = original[j],
      local = main ? name : ['Case Atlas', 'Focus Clinic', 'Rounds Studio'][j];
    const f = fields();
    f.name = local;
    f.primary = primary;
    f.roles = j === 1 ? ['Aspirational'] : [];
    f.locale = j === 7 ? 'AR · Gulf' : 'EN · US';
    f.channel =
      prev?.publicPlatformRefs.join(',') ??
      'youtube:@' +
        local.replaceAll(' ', '').toLowerCase() +
        (j % 2 ? ', instagram:@demo' + j : '');
    f.niche = main ? niche : 'Medical education';
    f.position = prev?.editorialPositioning ?? position;
    f.formats = prev?.observedFormats.join(',') ?? 'Explainer, Short';
    f.cadence = prev?.observedCadenceLabel ?? 1 + (j % 4) + ' / week · fixture';
    const p = makeProfile(
      ws,
      prev?.id ?? 'COMP-' + (main ? 'AI-' : 'MED-') + (j + 1),
      f,
      now,
      prev,
    );
    if (j < 3) p.tracking.lists = ['Core'];
    return p;
  });
  d.competitors = [...d.competitors.filter((x) => x.workspaceId !== ws), ...seed];
  const add = (o: Observation) => c.observations.push(lock(o));

  for (const [j, p] of profiles(d, ws).entries()) {
    const channel = p.publicPlatformRefs.find((x) => x.startsWith('youtube:'))!;
    const index = j + 1,
      base = 10000 + 1000 * j,
      id = (main ? 'OBS-' : 'MED-') + String(index).padStart(2, '0');
    const assigned = [
      ['PAT-014', 'PAT-041'],
      ['PAT-014', 'PAT-033'],
      ['PAT-021'],
      ['PAT-033', 'PAT-021'],
      ['PAT-014', 'PAT-047'],
      ['PAT-047'],
      ['PAT-041'],
      ['PAT-047'],
    ][j];
    assigned.push(
      ['PAT-052', 'PAT-063', 'PAT-071', 'PAT-085', 'PAT-091', 'PAT-052', 'PAT-063', 'PAT-085'][j],
    );
    const hours = 2 + j * 9;
    const subject: Observation = {
      id,
      ws,
      owner: p.id,
      ref: channel + '/video/' + id,
      channel,
      platform: 'youtube',
      format: 'Explainer',
      topic: main ? 'AI agents' : 'Visual design',
      locale: p.tracking.locale,
      title: main ? titles[j] : 'Reading a diagram · ' + index,
      description: 'Summary with references',
      thumbnail: 'Grid ' + index,
      hook: mechanisms.find((x) => x[0] === assigned[0])![1],
      mechanisms: assigned,
      promotion: 'Organic',
      metric: 'YT.views.v1',
      views: Math.round([3.1, 0.5, 1.1, 2.4, 1.92, 0.65, 1.2, 1.4][j] * base),
      published: at(hours + 48),
      observed: at(hours),
      retrieved: at(hours - 1),
      age: 48,
      window: 'Since publication',
      purpose: 'Subject',
      source: 'SNAP-' + id,
      policy: 'PUBLIC-DEMO',
      availability: 'Available',
      classification: 'Observed',
      expires: null,
      simulated: true,
    };
    add(subject);
    function baseline(o: Observation, n = 5, zero = false) {
      for (let k = 0; k < n; k++) {
        const key = o.id + '-B' + (k + 1),
          h = 85 + 50 * k + j;
        add({
          ...o,
          id: key,
          ref: o.channel + '/video/' + key,
          purpose: 'Baseline',
          title: 'Reference ' + key,
          mechanisms: [],
          hook: 'Unclassified',
          views: zero ? 0 : base + (k - 2) * 800,
          published: at(h + 48),
          age: 48,
          observed: at(h),
          retrieved: at(h - 1),
          source: 'SNAP-' + key,
        });
      }
    }
    baseline(subject);
    const extra = (key: string, patch: Partial<Observation>) => {
      const x = {
        ...subject,
        mechanisms: [],
        hook: 'Unclassified',
        id: key,
        ref: channel + '/video/' + key,
        title: key + ' · ' + subject.title,
        source: 'SNAP-' + key,
        ...patch,
      };
      add(x);
      return x;
    };
    if (main) {
      if (j === 0) {
        extra('AGE-12', { age: 12, published: at(hours + 12) });
        extra('STALE', {
          availability: 'Stale',
          observed: at(550),
          retrieved: at(549),
          published: at(598),
        });
        extra('POLICY', { policy: 'DISPLAY-ONLY' });
        extra('EXPIRED', { policy: 'EXPIRED' });
        extra('PAID-UNKNOWN', { promotion: 'Unknown' });
        extra('NO-COUNT', { views: null, availability: 'Unknown' });
        extra('ALT-METRIC', { metric: 'YT.plays.v2' });
        baseline(extra('THIN', { format: 'Case study', topic: 'Workflows' }), 1);
        baseline(extra('ZERO', { format: 'Series', topic: 'Memory' }), 4, true);
      }
      if (j === 2)
        extra('TT-01', {
          channel: p.publicPlatformRefs[0],
          ref: p.publicPlatformRefs[0] + '/clip/1',
          platform: 'tiktok',
          metric: 'TT.plays.v1',
          format: 'Short',
        });
      if (j === 4) extra('LOCAL', { policy: 'LOCAL-ONLY', views: 24000 });
      // Additional classified subjects describe supply. They have no matched reference set.
      const coverage = [
        [4, 1, 1, 3, 0],
        [3, 1, 3, 0, 0],
        [2, 3, 1, 4, 1],
        [5, 2, 0, 0, 0],
      ];
      coverage.forEach((counts, t) =>
        counts.forEach((n, f) => {
          for (let k = 0; k < n; k++) {
            if (j !== 1 + ((k + t + f) % 6)) continue;
            const topic = topics[1 + t],
              format = formats[f],
              h = 72 + 36 * t + 12 * f + k;
            extra('MIX-' + t + '-' + f + '-' + k, {
              topic,
              format,
              title: topic + ' · ' + format + ' study ' + (k + 1),
              views: 5500 + j * 900 + h,
              published: at(h + 48),
              observed: at(h),
              retrieved: at(h - 1),
            });
          }
        }),
      );
    }
    if (j < 5) {
      const before = id + '-PRE',
        type = ['Title', 'Thumbnail', 'Hook', 'Metadata', 'Thumbnail'][j];
      add({
        ...subject,
        id: before,
        source: 'SNAP-' + before,
        purpose: 'Earlier',
        observed: at(hours + 18),
        retrieved: at(hours + 17),
        age: 30,
        views: null,
        description: type === 'Metadata' ? 'Brief summary' : subject.description,
        title: j === 0 ? 'An introduction to agent context' : subject.title,
        thumbnail: type === 'Thumbnail' ? 'Stack ' + index : subject.thumbnail,
        hook: type === 'Hook' ? 'Open question' : subject.hook,
      });
      c.changes.push({
        id: 'CHANGE-' + index,
        type,
        before,
        after: id,
        detected: at(hours - 1),
        implication:
          type === 'Metadata'
            ? 'Description expanded with references.'
            : 'Packaging or framing may have shifted.',
        alternative:
          'A routine edit or rollout could explain the difference. Performance attribution unresolved.',
      });
    }
    if (main)
      shifts.forEach(([type, before, after, implication], k) => {
        if (k % 8 !== j) return;
        const key = 'PROFILE-' + (k + 1),
          h = 72 + 16 * k;
        for (const [suffix, value, offset] of [
          ['-PRE', before, 24],
          ['', after, 0],
        ] as const) {
          const observed = at(h + offset);
          extra(key + suffix, {
            purpose: 'Profile',
            ref: channel + '/metadata/' + k,
            context: { type, value },
            title: type,
            views: null,
            metric: 'Channel metadata',
            observed,
            retrieved: at(h + offset - 1),
            age: 0,
            published: observed,
          });
        }
        c.changes.push({
          id: 'SHIFT-' + (k + 1),
          type,
          before: key + '-PRE',
          after: key,
          detected: at(h - 1),
          implication,
          alternative:
            'Visibility, incomplete sampling or a temporary campaign could explain this observation.',
        });
      });
    const [, , , , depth, breadth, access] = people[j];
    c.positions.push({
      owner: p.id,
      observations: [id],
      depth,
      breadth,
      access,
      diversity: Math.min(5, p.observedFormats.length),
      version: 'Atlas 1.1',
      basis: p.editorialPositioning,
    });
    if (j === 0)
      c.positions.push({
        owner: p.id,
        observations: [id + '-PRE'],
        depth: 3,
        breadth: 4,
        access: 2,
        diversity: 1,
        version: 'Atlas 1.0',
        basis: 'Earlier overview framing',
      });
  }
  c.patterns = mechanisms.map(([id, name, category, mechanism, constraint], j): Pattern => ({
    id,
    name,
    category,
    mechanism,
    constraint,
    alternative: 'Topic timing, audience familiarity and distribution can also explain variation.',
    revision: 1,
    at: now,
    experiments: [],
    status: j === 0 ? 'Reviewed' : j === 2 ? 'Under review' : 'Candidate',
    evidence: c.observations
      .filter((o) => o.purpose === 'Subject' && o.mechanisms.includes(id))
      .map((o) => o.id),
  }));
  c.selected = seed[0].id;
  c.change = c.changes[0].id;
  freezeCohort(d, c, { ...defaults(), topic: main ? 'AI agents' : 'Visual design' });
  return c;
}
