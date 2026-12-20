import { utc, canonical } from '../publishing/contract.ts';
import {
  hour,
  profiles,
  currentRun,
  type Data,
  type Desk,
  type Observation,
  type Method,
  type Reason,
  type Cohort,
  type Result,
} from './domain.ts';
import {
  filterProfiles,
  inWindow,
  lock,
  can,
  validateObservationScope,
  evaluateSourcePolicy,
} from './registry.ts';
export const validMethod = (m: Method) =>
  Number.isInteger(m.minimum) &&
  m.minimum >= 1 &&
  m.age > 0 &&
  m.tolerance >= 0 &&
  m.tolerance < m.age &&
  m.low >= 0 &&
  m.low < 1 &&
  m.high > 1 &&
  [m.minimum, m.age, m.tolerance, m.low, m.high].every(Number.isFinite);
export function classifyOutlier(n: number, m: Method) {
  return n >= m.high ? 'Positive' : n <= m.low ? 'Negative' : 'Baseline range';
}
export function calculateRelativePerformance(value: number, sample: number[]) {
  const s = [...sample].sort((a, b) => a - b),
    n = s.length;
  if (!n || [...s, value].some((x) => !Number.isSafeInteger(x) || x < 0)) return null;
  const median = (s[Math.floor((n - 1) / 2)] + s[Math.floor(n / 2)]) / 2;
  if (!Number.isFinite(median) || median <= 0) return null;
  return { median, ratio: value / median, range: [s[0], s[n - 1]] as [number, number] };
}
const matches = (a: string, b: string) => !a || a === b;
const ageMatches = (o: Observation, m: Method) => Math.abs(o.age - m.age) <= m.tolerance;
export const stale = (c: Desk, o: Observation) =>
  o.availability === 'Stale' || utc(c.now) - utc(o.observed) > 21 * 24 * hour;
const conflict = (a: Observation, b: Observation) =>
  a.ref === b.ref &&
  a.age === b.age &&
  a.metric === b.metric &&
  (a.views !== b.views ||
    a.owner !== b.owner ||
    a.published !== b.published ||
    a.channel !== b.channel);
export function evaluateBenchmarkComparability(c: Desk, cohort: Cohort, o: Observation): Result {
  const m = cohort.method;
  const reasons: Reason[] = [],
    excluded: string[] = [];
  const issue = (
    code: string,
    explanation: string,
    severity: Reason['severity'] = 'ineligible',
  ) => {
    if (!reasons.some((r) => r.code === code)) reasons.push({ code, explanation, severity });
  };
  const permission = evaluateSourcePolicy(c, o, 'compute');
  if (!validMethod(m)) issue('METHOD', 'Review thresholds, age, tolerance and minimum sample.');
  if (
    cohort.ws !== c.ws ||
    !cohort.owners.includes(o.owner) ||
    !c.observations.some((row) => row.id === o.id && row.ws === c.ws) ||
    !validateObservationScope(c, o) ||
    o.purpose !== 'Subject' ||
    !inWindow(c, o, cohort.filters)
  )
    issue('SCOPE', 'Observation lies outside this revision or has invalid timestamps.');
  if (permission !== 'permitted' || !can(c, o, 'display') || o.availability === 'Restricted')
    issue('POLICY', 'Source policy does not permit this comparison.');
  if (!matches(m.platform, o.platform)) issue('PLATFORM', 'Platform differs from the cohort.');
  if (o.metric !== m.metric) issue('METRIC', 'Different public view definition.');
  if (!matches(m.format, o.format)) issue('FORMAT', 'Format is outside the match set.');
  if (!ageMatches(o, m)) issue('AGE', 'Outside the defined publication age tolerance.');
  if (m.window !== o.window) issue('WINDOW', 'Metric accumulation windows differ.');
  if (!matches(m.locale, o.locale)) issue('MARKET', 'Language or market differs.');
  if (!matches(m.topic, o.topic)) issue('TOPIC', 'Topic differs from the match set.');
  if (o.promotion === 'Unknown')
    issue('PROMOTION_UNKNOWN', 'Promotion could not be established.', 'limited');
  else if (o.promotion !== m.promotion) issue('PROMOTION', 'Promotion conditions differ.');
  if (stale(c, o)) issue('STALE', 'Observation is stale under the 21-day fixture rule.', 'limited');
  if (o.views === null || o.availability === 'Unknown' || o.availability === 'Partial')
    issue('MISSING', 'Complete public count unavailable.', 'limited');
  else if (!Number.isSafeInteger(o.views) || o.views < 0)
    issue('COUNT', 'Invalid public view count.');
  const sample = new Map<string, Observation>();
  const rows = c.observations.filter((x) => x.ws === c.ws);
  if (
    rows.some((x) => (x !== o && x.id === o.id && canonical(x) !== canonical(o)) || conflict(o, x))
  )
    issue('CONFLICT', 'Conflicting subject observations.');
  if (
    rows.filter(
      (x) =>
        x.id === o.id ||
        (x.purpose === 'Subject' && x.ref === o.ref && x.age === o.age && o.metric === x.metric),
    ).length > 1
  )
    issue('DUPLICATE', 'Duplicate subject identity.', 'limited');
  for (const b of rows) {
    if (
      b.purpose !== 'Baseline' ||
      !cohort.owners.includes(b.owner) ||
      (m.baseline === 'Channel' && b.channel !== o.channel)
    )
      continue;
    if (
      b.ref === o.ref ||
      b.platform !== o.platform ||
      b.metric !== o.metric ||
      b.topic !== o.topic ||
      b.format !== o.format ||
      b.locale !== o.locale ||
      b.window !== o.window ||
      b.promotion !== o.promotion ||
      !ageMatches(b, m) ||
      Math.abs(b.age - o.age) > m.tolerance ||
      !inWindow(c, b, cohort.filters) ||
      !validateObservationScope(c, b) ||
      !can(c, b, 'compute') ||
      !can(c, b, 'display') ||
      b.availability !== 'Available' ||
      stale(c, b) ||
      b.views === null ||
      !Number.isSafeInteger(b.views) ||
      b.views < 0
    ) {
      excluded.push(b.id);
      continue;
    }
    const prev = sample.get(b.ref);
    if (
      rows.some(
        (x) => conflict(b, x) || (x !== b && x.id === b.id && canonical(x) !== canonical(b)),
      )
    ) {
      issue('BASELINE_CONFLICT', 'Baseline has conflicting observations.');
      excluded.push(b.id);
      continue;
    }
    if (prev) {
      excluded.push(b.id);
      continue;
    }
    sample.set(b.ref, b);
  }
  const included = [...sample.values()];
  if (included.length < m.minimum)
    issue(
      'SMALL_SAMPLE',
      'Fewer than ' + m.minimum + ' distinct eligible baseline publications.',
      'limited',
    );
  const computed =
    !reasons.length && o.views !== null
      ? calculateRelativePerformance(
          o.views,
          included.flatMap((x) => (x.views === null ? [] : [x.views])),
        )
      : null;
  if (!computed && !reasons.length) issue('MEDIAN', 'Baseline median must be positive and finite.');
  const status = reasons.some((x) => x.severity === 'ineligible')
    ? 'ineligible'
    : reasons.length
      ? 'limited'
      : 'eligible';
  return {
    subject: o.id,
    cohort: cohort.id,
    refs: included.map((x) => x.id),
    reasons,
    excluded,
    permission,
    status,
    median: computed?.median ?? null,
    ratio: computed?.ratio ?? null,
    range: computed?.range ?? null,
    classification: computed
      ? classifyOutlier(computed.ratio, m)
      : status === 'limited'
        ? 'Insufficient evidence'
        : 'Blocked',
  };
}
export function freezeCohort(d: Data, c: Desk, method: Method, subset = false) {
  if (!validMethod(method))
    return 'Use a positive age, smaller nonnegative tolerance, integer minimum and thresholds below and above 1.';
  const owners = filterProfiles(d, c)
    .filter((p) => p.tracking.state === 'Tracked' && (!subset || c.selection.includes(p.id)))
    .map((x) => x.id);
  if (!owners.length) return 'Select at least one tracked competitor in the current scope.';
  const revision = c.runs.length + 1;
  const cohort: Cohort = {
    ws: c.ws,
    revision,
    id: 'BEN-' + revision,
    owners,
    at: c.now,
    method,
    methodRef: 'Age-matched median v1',
    filters: c.filters,
  };
  const rows = c.observations.filter(
    (o) => o.purpose === 'Subject' && owners.includes(o.owner) && inWindow(c, o, c.filters),
  );
  if (!rows.length) return 'No observed publications for this sample.';
  const results = rows.map((x) => evaluateBenchmarkComparability(c, cohort, x));
  c.runs.push(lock({ cohort, results }));
  c.run = cohort.id;
  c.subject = results.find((x) => x.classification === 'Positive')?.subject ?? results[0].subject;
  return '';
}
export function resetRun(d: Data, c: Desk, id: string) {
  const r = c.runs.find((r) => r.cohort.id === id && r.cohort.ws === c.ws);
  if (!r) return;
  c.run = id;
  c.filters = { ...r.cohort.filters };
  c.selection = r.cohort.owners.filter((id) => profiles(d, c.ws).some((x) => x.id === id));
  c.subject = currentRun(c)?.results[0]?.subject ?? '';
}
