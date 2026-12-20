import {
  currentRun,
  byId,
  formats,
  topics,
  type Desk,
  type Data,
  type Observation,
  type Pattern,
  type Result,
  type Topic,
  type Format,
  type Mode,
} from './domain.ts';
import {
  filterProfiles,
  can,
  inWindow,
  validateObservationScope,
  evaluateSourcePolicy,
} from './registry.ts';
import { stale } from './benchmark.ts';
import { utc } from '../publishing/contract.ts';

export function inspectPatternEvidence(c: Desk, p: Pattern, results: readonly Result[]) {
  const valid = results.filter(
    (r) =>
      r.status === 'eligible' &&
      r.refs.concat(r.subject).every((id) => {
        const o = byId(c, id);
        return o && can(c, o, 'display') && can(c, o, 'compute') && !stale(c, o);
      }),
  );
  const withPattern = valid.filter((r) => p.evidence.includes(r.subject));
  const support = withPattern.filter((r) => r.classification === 'Positive');
  const counter = withPattern.filter((r) => r.classification === 'Negative');
  const alternatives = valid.filter(
    (r) => r.classification === 'Positive' && !p.evidence.includes(r.subject),
  );
  return {
    p,
    support,
    counter,
    alternatives,
    neutral: withPattern.filter((r) => r.classification === 'Baseline range'),
    missing: p.evidence.filter((id) => !withPattern.some((r) => r.subject === id)),
  };
}
export function detectObservationChanges(c: Desk, subjects: Observation[]) {
  return c.changes
    .flatMap((x) => {
      const a = byId(c, x.before),
        b = subjects.find((o) => o.id === x.after);
      if (
        !a ||
        !b ||
        !can(c, a, 'display') ||
        !can(c, b, 'display') ||
        !can(c, a, 'compute') ||
        !can(c, b, 'compute') ||
        a.ref !== b.ref ||
        a.owner !== b.owner ||
        !(
          utc(a.observed) < utc(b.observed) &&
          utc(b.observed) <= utc(x.detected) &&
          utc(x.detected) <= utc(c.now)
        )
      )
        return [];
      const changed =
        a.context &&
        b.context &&
        a.context.type === b.context.type &&
        a.context.value !== b.context.value
          ? [b.context.type]
          : [
              a.title !== b.title ? 'Title' : '',
              a.thumbnail !== b.thumbnail ? 'Thumbnail' : '',
              a.hook !== b.hook ? 'Hook' : '',
              a.format !== b.format ? 'Format' : '',
              a.description !== b.description ? 'Metadata' : '',
            ].filter(Boolean);
      return changed.length ? [{ ...x, a, b, changed }] : [];
    })
    .sort((a, b) => utc(b.detected) - utc(a.detected));
}
// The fixture manifest explicitly lacks coverage of interactive automation demos.
function classifiedPosts(c: Desk, rows: Observation[]) {
  const eligible = rows.filter(
    (o) =>
      o.purpose === 'Subject' &&
      (!c.shareableOnly || can(c, o, 'share')) &&
      can(c, o, 'compute') &&
      can(c, o, 'display') &&
      validateObservationScope(c, o) &&
      !stale(c, o) &&
      o.availability === 'Available',
  );
  return [...new Map(eligible.map((x) => [x.ref, x])).values()];
}
export function calculateTopicFormatCoverage(
  c: Desk,
  rows: Observation[],
  topic: Topic,
  format: Format,
) {
  return coverageCell(classifiedPosts(c, rows), topic, format);
}
function coverageCell(sample: Observation[], topic: Topic, format: Format) {
  const classified = sample.filter((x) => x.topic === topic && x.format === format);
  const owners = new Set(classified.map((x) => x.owner)).size;
  const unknown = !sample.length || (topic === 'Automation' && format === 'Demo');
  const count = unknown ? null : classified.length;
  const status =
    count === null
      ? 'Unknown'
      : sample.length < 4
        ? 'Insufficient'
        : count === 0
          ? 'Zero observed'
          : count === 1
            ? 'Low'
            : count < 4
              ? 'Moderate'
              : 'High';
  return {
    key: topic + '|' + format,
    topic,
    format,
    count,
    owners,
    sample: sample.length,
    refs: classified.map((x) => x.id),
    status,
  };
}
// Preserve the revision while suppressing derived results if evidence access changes.
function permittedResult(c: Desk, r: Result): Result {
  if (r.status !== 'eligible') return r;
  for (const id of [r.subject, ...r.refs]) {
    const o = byId(c, id);
    if (o && can(c, o, 'compute') && can(c, o, 'display') && !stale(c, o)) continue;
    return {
      ...r,
      permission: o ? evaluateSourcePolicy(c, o, 'compute') : 'unknown',
      status: 'ineligible',
      median: null,
      ratio: null,
      range: null,
      classification: 'Blocked',
      reasons: [
        {
          code: 'ACCESS',
          severity: 'ineligible',
          explanation: id + ' is no longer available, current or permitted.',
        },
      ],
    };
  }
  return r;
}
export function summary(d: Data, c: Desk) {
  const people = filterProfiles(d, c),
    tracked = people.filter((x) => x.tracking.state === 'Tracked');
  const subjects = c.observations.filter(
    (o) =>
      o.purpose === 'Subject' && people.some((p) => p.id === o.owner) && inWindow(c, o, c.filters),
  );
  const visible = subjects.filter((o) => can(c, o, 'display'));
  const run = currentRun(c);
  const results = (run?.results ?? [])
    .filter((r) => subjects.some((o) => o.id === r.subject))
    .map((r) => permittedResult(c, r));
  const eligible = results.filter((r) => r.status === 'eligible');
  const outliers = eligible
    .filter((r) => r.classification !== 'Baseline range')
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0));
  const patterns = c.patterns.map((p) => inspectPatternEvidence(c, p, results));
  const emerging = patterns.filter(
    (x) => x.support.length && ['Candidate', 'Under review'].includes(x.p.status),
  );
  const history = c.observations.filter(
    (o) =>
      o.purpose === 'Profile' &&
      people.some((p) => p.id === o.owner) &&
      inWindow(c, o, c.filters) &&
      can(c, o, 'display'),
  );
  const changes = detectObservationChanges(c, [...visible, ...history]);
  const sample = classifiedPosts(c, subjects);
  const cells = topics.flatMap((t) => formats.map((f) => coverageCell(sample, t, f)));
  const gaps = cells.filter((x) => x.status === 'Low' || x.status === 'Zero observed');
  const expired = subjects.filter((o) => !can(c, o, 'display'));
  const fresh = visible.filter((o) => !stale(c, o));
  const positions = c.positions.filter(
    (p) =>
      p.version === 'Atlas 1.1' &&
      people.some((x) => x.id === p.owner) &&
      visible.some((o) => p.observations.includes(o.id) && can(c, o, 'compute')),
  );
  const row = results.find((r) => r.subject === c.subject) ?? results[0];
  const owner = people.find((p) => p.id === c.selected) ?? people[0];
  const ownerPosts = visible.filter((o) => o.owner === owner?.id);
  const ownerTopics = [
    ...new Set(ownerPosts.filter((o) => can(c, o, 'compute')).map((o) => o.topic)),
  ];
  const lastObserved = ownerPosts
    .map((o) => o.observed)
    .sort()
    .at(-1);
  const ownerOutliers = outliers.filter((r) => ownerPosts.some((o) => o.id === r.subject));
  const pattern = patterns.find((p) => p.p.id === c.pattern) ?? patterns[0];
  const cell = cells.find((x) => x.key === c.cell) ?? cells[0];
  const change = changes.find((x) => x.id === c.change) ?? changes[0];
  const kpis: [string, number | null, Mode, string][] = [
    [
      'Tracked competitors',
      tracked.length,
      'Registry',
      'Distinct tracked identities among ' + people.length + ' matching profiles',
    ],
    [
      'Direct',
      tracked.filter((x) => x.tracking.roles.includes('Direct')).length,
      'Registry',
      'Direct relationships among ' + tracked.length + ' tracked profiles',
    ],
    [
      'Adjacent',
      tracked.filter((x) => x.tracking.roles.includes('Adjacent')).length,
      'Registry',
      'Adjacent relationships among ' + tracked.length + ' tracked profiles',
    ],
    [
      'Outlier posts',
      eligible.length ? outliers.length : null,
      'Outliers',
      'Outside the thresholds among ' + eligible.length + ' eligible comparisons',
    ],
    [
      'Packaging changes',
      visible.length
        ? changes.filter((x) => x.changed.some((k) => k === 'Title' || k === 'Thumbnail')).length
        : null,
      'Changes',
      'Title or thumbnail changes among ' + changes.length + ' observed changes',
    ],
    [
      'Emerging patterns',
      eligible.length ? emerging.length : null,
      'Patterns',
      'Candidate or in-review mechanisms with positive examples among ' +
        patterns.length +
        ' patterns',
    ],
    [
      'Supply gaps',
      cells.some(
        (x) =>
          x.status === 'Low' ||
          x.status === 'High' ||
          x.status === 'Moderate' ||
          x.status === 'Zero observed',
      )
        ? gaps.length
        : null,
      'Whitespace',
      'Low or zero observed supply among ' +
        cells.filter((x) => !['Unknown', 'Insufficient'].includes(x.status)).length +
        ' measured cells',
    ],
  ];
  return {
    people,
    ownerTopics,
    ownerOutliers,
    lastObserved,
    availableCounts: visible.filter((o) => o.views !== null && o.availability === 'Available')
      .length,
    tracked,
    subjects,
    history,
    sample,
    visible,
    results,
    eligible,
    outliers,
    patterns,
    changes,
    cells,
    gaps,
    expired,
    fresh,
    positions,
    run,
    row,
    owner,
    pattern,
    cell,
    change,
    kpis,
    emerging,
  };
}
export type Model = ReturnType<typeof summary>;
export type Props = { d: Data; c: Desk; m: Model; small?: boolean };
export function go(c: Desk, mode: Mode) {
  c.mode = mode;
  c.notice = '';
}
export function inspect(c: Desk, id: string, mode: Mode = 'Benchmarks') {
  const o = byId(c, id);
  if (!o) return;
  c.subject = id;
  c.selected = o.owner;
  go(c, mode);
}
export function recommendations(m: Model) {
  const fail = m.results.find((x) => x.status !== 'eligible');
  const out = m.outliers[0];
  const p = m.patterns.find((x) => x.support.length && x.counter.length);
  const missing = m.patterns.find((row) => row.support.length && !row.counter.length);
  const gap = m.gaps.find((x) => x.status === 'Low') ?? m.gaps[0];
  const suggestions: { name: string; body: string; mode: Mode; ref: string; target: string }[] = [];
  if (p)
    suggestions.push({
      name: 'Test ' + p.p.name,
      body:
        p.support.map((x) => x.subject).join(', ') +
        ' support a hypothesis. ' +
        p.counter.map((x) => x.subject).join(', ') +
        ' challenge it. ' +
        p.p.alternative,
      mode: 'Patterns',
      ref: p.p.id,
      target: 'Experiments',
    });
  if (m.change)
    suggestions.push({
      name: 'Review the ' + m.change.type.toLowerCase() + ' shift',
      body: m.change.before + ' → ' + m.change.after + '. ' + m.change.alternative,
      mode: 'Changes',
      ref: m.change.id,
      target: 'Strategy',
    });
  if (gap)
    suggestions.push({
      name: 'Inspect ' + gap.topic + ' · ' + gap.format,
      body:
        gap.count +
        ' of ' +
        gap.sample +
        ' in this sample. ' +
        (gap.refs.join(', ') || 'No matched observations') +
        '. Demand remains unknown.',
      mode: 'Whitespace',
      ref: gap.key,
      target: 'Opportunities',
    });
  if (fail)
    suggestions.push({
      name: 'Check a blocked comparison',
      body: fail.subject + ' · ' + fail.reasons.map((x) => x.explanation).join(' '),
      mode: 'Benchmarks',
      ref: fail.subject,
      target: 'Research Lab',
    });
  if (out)
    suggestions.push({
      name: 'Inspect ' + out.subject,
      body:
        'Outside the range of ' +
        out.refs.length +
        ' matched publications. Compare against weaker examples before adapting.',
      mode: 'Outliers',
      ref: out.subject,
      target: 'Idea Lab',
    });
  if (missing)
    suggestions.push({
      name: 'Seek a counterexample',
      body:
        missing.p.name +
        ' is present in ' +
        missing.support.map((r) => r.subject).join(', ') +
        '. No comparable failure is recorded. The sample may favor successes.',
      mode: 'Patterns',
      ref: missing.p.id,
      target: 'Research Lab',
    });
  return suggestions;
}
