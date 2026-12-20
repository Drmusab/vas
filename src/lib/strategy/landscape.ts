import { activeObjectives, ref, type Context, type Desk } from './domain.ts';
import { levers, type GrowthThesis } from './allocation.ts';
import {
  authorized,
  catalog,
  detectOpportunityConflicts,
  evaluateCommitmentEligibility,
  evaluateSunsetConditions,
  source,
  validateGrowthThesis,
} from './allocation-rules.ts';
import { duration, percent, sliceFor, used } from './capacity.ts';
import { calculateFinancialScenario } from './economics.ts';
import { scenarioFor } from './allocation-workflow.ts';

const distinct = (values: string[]) => [...new Set(values)];
export function buildStrategicCoverageMatrix(q: Context) {
  const { s } = q,
    d = s.draft.allocation,
    goals = activeObjectives(s).filter((o) => o.status === 'Approved'),
    known = !!catalog(s).length;
  const approvals = authorized(s);
  const reassess = new Set(
    approvals.filter((p) => !evaluateSunsetConditions(s, p).ok).map((p) => p.decision),
  );
  const active = d.theses
    .filter((t) => !t.archived)
    .map((t) => {
      const slice = sliceFor(d.plan, ref(t)),
        valid = validateGrowthThesis(s, t);
      const checks = t.opportunities.map((k) => evaluateCommitmentEligibility(q, d, t, k));
      const gaps = t.opportunities.filter(
        (k, i) =>
          source(s, k)?.evidenceStatus !== 'supported' ||
          checks[i].gates.find((g) => g.name === 'Evidence')?.status !== 'pass',
      );
      return {
        t,
        slice,
        gaps,
        issues: distinct([...valid.issues, ...checks.flatMap((c) => (c.minutes ? c.issues : []))]),
        eligible: valid.ok && checks.some((c) => c.level !== 'Defer' && c.ok),
      };
    });
  function cell(rows: typeof active) {
    const keys = distinct(rows.flatMap((z) => z.t.opportunities)),
      eligible = rows.filter((z) => z.eligible).length;
    const minutes = rows.reduce((m, z) => m + (z.slice?.minutes ?? 0), 0),
      approved = approvals.filter((p) => keys.includes(p.opportunity)).map((p) => p.decision!);
    const stale = approved.filter((id) => reassess.has(id));
    const gaps = distinct(rows.flatMap((z) => z.gaps)),
      issues = distinct(rows.flatMap((z) => z.issues));
    const status = !known
      ? 'Unknown'
      : !keys.length
        ? 'No observed opportunity'
        : !minutes
          ? 'No allocation'
          : stale.length
            ? 'Needs review'
            : approved.length
              ? 'Approved'
              : !eligible
                ? 'No eligible request'
                : gaps.length
                  ? 'Incomplete evidence'
                  : 'Candidate';
    return { keys, eligible, minutes, approved, stale, gaps, issues, status };
  }
  const columns = goals.map((o) => ({
    ...cell(active.filter((z) => z.t.objectives.includes(ref(o)))),
    title: o.title,
  }));
  const rows = levers.map((lever) => ({
    lever,
    cells: goals.map((o) =>
      cell(
        active.filter(
          (z) =>
            z.t.objectives.includes(ref(o)) &&
            (z.t.primary === lever || z.t.secondary.includes(lever)),
        ),
      ),
    ),
  }));
  const warnings = columns.flatMap((c) =>
    !c.keys.length || !c.minutes || !c.eligible || c.stale.length
      ? [c.title + ' · ' + c.status]
      : c.keys.length === c.gaps.length
        ? [c.title + ' · only unvalidated opportunities']
        : !c.approved.length
          ? [c.title + ' · no reviewed commitment']
          : [],
  );
  const uncovered = approvals.filter((p) => !columns.some((c) => c.keys.includes(p.opportunity)));
  return {
    rows,
    columns,
    unique: cell(active).keys.length,
    warnings: [...warnings, ...uncovered.map((p) => p.opportunity + ' · uncovered commitment')],
  };
}
export function evaluateGrowthConcentration(s: Desk) {
  const { theses, plan } = s.draft.allocation,
    total = plan.slices.reduce((v, z) => v + z.minutes, 0);
  const map = new Map<string, number>();
  function add(group: string, label: string, n: number) {
    const key = group + ' · ' + label;
    map.set(key, (map.get(key) ?? 0) + n);
  }
  for (const t of theses) {
    const row = sliceFor(plan, ref(t));
    if (!row) continue;
    add('Thesis', t.title, row.minutes);
    add('Primary lever', t.primary, row.minutes);
    add('Audience', t.audience, row.minutes);
    for (const c of row.children) add('Request', c.requested, c.minutes);
    add('Request', 'Unassigned', Math.max(0, row.minutes - used(row)));
  }
  return [...map].map(([label, minutes]) => {
    const share = total ? minutes / total : null;
    return {
      label,
      minutes,
      share: percent(share),
      warning: share !== null && share * 100 > s.allocation.concentration,
    };
  });
}
export function compareStrategicAlternatives(q: Context, theses: GrowthThesis[]) {
  const { s } = q,
    d = s.draft.allocation,
    f = scenarioFor(s),
    economic = calculateFinancialScenario(f);
  return {
    scenario: f,
    contribution: economic.economicContribution,
    options: theses.map((t) => {
      const x = sliceFor(d.plan, ref(t)),
        key = t.opportunities[0],
        g = evaluateCommitmentEligibility(q, d, t, key);
      const evidence = t.opportunities.map((k) => source(s, k)?.evidenceStatus ?? 'Unknown');
      const conflict = distinct(
        t.opportunities.flatMap((k) => detectOpportunityConflicts(s, d, k).issues),
      );
      return {
        id: t.id,
        title: t.title,
        rows: [
          [
            'Alignment',
            activeObjectives(s)
              .filter((z) => t.objectives.includes(ref(z)))
              .map((z) => z.title)
              .join(', ') || 'No approved objective',
          ],
          ['Doctrine', g.gates.find((z) => z.name === 'Doctrine')!.reason],
          ['Evidence', evidence.join(' · ')],
          [
            'Capacity',
            x ? duration(x.minutes) + ' · ' + duration(used(x)) + ' assigned' : 'Unknown',
          ],
          ['Strategic role', t.rationale],
          ['Audience value', t.audience + ' · ' + t.value],
          ['Risk / trade-off', t.cost],
          [
            'Reversibility',
            x?.minutes
              ? 'Revise before review. Approved changes require a fresh decision.'
              : 'No hours to release.',
          ],
          ['Dependencies', conflict.join(' · ') || 'No conflict recorded'],
          ['Validation', t.criteria + ' · ' + t.reviewDue],
          ['Reconsider if', t.falsification],
          ['Incremental contribution', 'Unknown · no initiative-specific estimate'],
        ],
      };
    }),
  };
}
