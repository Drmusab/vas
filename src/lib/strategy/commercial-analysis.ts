import { ref, day, same, type Desk } from './domain.ts';
import { components } from './commercial-selectors.ts';
import type { FinancialScenario } from './commercial.ts';
import {
  compareFinancialScenarios,
  calculateRevenueConcentration,
  simulateRevenueShock,
  type Shock,
} from '../shared/economics/scenarios.ts';
import { usd } from '../shared/economics/money.ts';
import { canonical } from '../channels/publishing/contract.ts';

export function compareRevisions(s: Desk, f: FinancialScenario, b: FinancialScenario) {
  const rows = (z: FinancialScenario) => ({ scope: z, ...components(z, day(s)) });
  const diff = compareFinancialScenarios(rows(b), rows(f));
  const changes = f.inputs.flatMap((a) => {
    const prev = b.inputs.find((v) => v.id === a.id);
    const model = f.models.find((v) => v.id === a.model),
      oldModel = b.models.find((v) => v.id === a.model);
    const format = (v: typeof prev, m: typeof model) =>
      v
        ? [
            ref(v),
            v.value ?? 'Unknown',
            v.unit,
            '×',
            usd(v.price),
            m?.included === false ? 'Excluded' : m ? ref(m) : '',
          ].join(' ')
        : 'Absent';
    return canonical([a, model ?? null]) === canonical([prev ?? null, oldModel ?? null])
      ? []
      : [{ title: a.title, old: format(prev, oldModel), next: format(a, model), source: a.source }];
  });
  return {
    ...diff,
    changes,
    removed: b.inputs.filter((z) => !f.inputs.some((v) => v.id === z.id)),
  };
}
export function comparisons(s: Desk, f: FinancialScenario) {
  const history = s.economy.snapshots.filter((z) => same(z, s));
  return history
    .filter(
      (z) =>
        z === f ||
        ref(z) === ref(f) ||
        (z.id !== f.id && z === history.findLast((a) => a.id === z.id)),
    )
    .map((z) => ({ scenario: z, ...compareRevisions(s, z, f) }));
}
export function resilience(s: Desk, f: FinancialScenario) {
  const rows = { scope: f, ...components(f, day(s)) };
  const decline = (n: number, changePct: number) => ({ component: 'INC-RM-0' + n, changePct });
  const shocks: [string, Shock[]][] = [
    ['Platform −30%', [decline(1, -30)]],
    ['Sponsor loss', [decline(3, -100)]],
    ['Combined', [decline(1, -30), decline(3, -100)]],
    ['Memberships −20%', [decline(2, -20)]],
    ['Pack demand −25%', [decline(4, -25)]],
    [
      'Production +15%',
      rows.costs
        .filter((c) => ['LABOR', 'STUDIO', 'ASSET', 'AI'].includes(c.id))
        .map((c) => ({ component: c.id, changePct: 15 })),
    ],
  ];
  return {
    rows,
    shares: calculateRevenueConcentration(rows),
    cases: shocks.map(([name, edits]) => ({
      name,
      edits,
      result: simulateRevenueShock(rows, edits),
    })),
  };
}
