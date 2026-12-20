import { multiply, percent, subtractMoney, validatePeriodCompatibility } from './money.ts';
import {
  calculateEconomicSurplus,
  type Boundary,
  type RevenueComponent,
  type CostComponent,
} from './validation.ts';
export type ScenarioLines = { scope: Boundary; income: RevenueComponent[]; costs: CostComponent[] };
export type Shock = { component: string; changePct: number };
const totals = (a: ScenarioLines) => calculateEconomicSurplus(a.scope, a.income, a.costs);
export function compareFinancialScenarios(a: ScenarioLines, b: ScenarioLines) {
  const before = totals(a),
    after = totals(b),
    x = a.scope,
    y = b.scope;
  const compatible =
    before.isComplete &&
    after.isComplete &&
    x.currency === y.currency &&
    x.workspaceId === y.workspaceId &&
    x.channelRef === y.channelRef &&
    validatePeriodCompatibility(x.period, y.period);
  return {
    compatible,
    before,
    after,
    delta: compatible
      ? subtractMoney(after.surplusAfterSpecifiedCosts, before.surplusAfterSpecifiedCosts)
      : null,
  };
}
export function calculateRevenueConcentration(a: ScenarioLines) {
  const total = totals(a).modeledRevenue;
  return a.income.map((r) => ({ id: r.id, amount: r.amount, share: percent(r.amount, total) }));
}
// Apply each shock once to an independent line. Never change a saved assumption.
export function simulateRevenueShock(a: ScenarioLines, changes: Shock[]) {
  const ids = [...a.income, ...a.costs.filter((c) => c.basis === 'specified')].map((z) => z.id);
  if (
    !changes.length ||
    new Set(changes.map((z) => z.component)).size !== changes.length ||
    changes.some(
      (z) =>
        ids.filter((id) => id === z.component).length !== 1 ||
        !Number.isSafeInteger(z.changePct) ||
        z.changePct < -100,
    )
  )
    return null;
  const apply = <T extends RevenueComponent | CostComponent>(r: T) => {
    const change = changes.find((z) => z.component === r.id);
    return change ? { ...r, amount: multiply(r.amount, 100 + change.changePct, 100) } : r;
  };
  const result = compareFinancialScenarios(a, {
    scope: a.scope,
    income: a.income.map(apply),
    costs: a.costs.map(apply),
  });
  return result.compatible ? result : null;
}
