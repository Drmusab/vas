import { money, addMoney, multiply, percent, type Amount } from '../shared/economics/money.ts';
import type { FinancialScenario, Portfolio } from './commercial.ts';
import { same } from './domain.ts';
import { controls } from './commercial.ts';
import { validatePeriodCompatibility } from '../shared/economics/money.ts';

// AI System supplies no compatible metered statement. This is a cost reference fixture only.
const usage = [
  ['LLM inference', 2400, '1k tokens', 15],
  ['Image generation', 1200, 'images', 15],
  ['Voice synthesis', 120, 'minutes', 200],
  ['Video generation', 360, 'minutes', 100],
  ['Audio processing', 120, 'minutes', 50],
  ['Quality evaluation', 100, 'checks', 60],
  ['Review and retries', 100, 'runs', 60],
] as const;
export const aiReference = usage.map(([title, count, unit, cents], i) => ({
  ...controls,
  id: 'AI System / USAGE-0' + (i + 1) + ' v1',
  period: { start: '2026-12-01', endExclusive: '2027-01-01' },
  currency: 'USD',
  observedAt: '2026-12-12',
  validUntil: '2027-01-01',
  title,
  count,
  unit,
  price: money(cents),
  cost: multiply(money(cents), count),
}));
export const aiTotal = addMoney(...aiReference.map((z) => z.cost))!;
export function productionCosts(f: FinancialScenario, x: Portfolio, total: Amount) {
  const ai = x.costs.find((z) => z.id === 'AI'),
    input = f.inputs.find((z) => z.id === 'AI');
  const linked =
    !!ai?.amount &&
    input?.origin === 'model-estimate' &&
    ai.amount.minorUnits === aiTotal.minorUnits &&
    aiReference.every(
      (a) =>
        same(a, f) && a.currency === f.currency && validatePeriodCompatibility(a.period, f.period),
    );
  return {
    linked,
    amount: ai?.amount ?? null,
    source: input?.source,
    share: percent(ai?.amount ?? null, total),
    rows: linked ? aiReference.map((r) => ({ ...r, share: percent(r.cost, total) })) : [],
  };
}
export function leakage(f: FinancialScenario, x: Portfolio) {
  const units = f.inputs.find((a) => a.model === 'RM-04');
  const net = x.income.find((z) => z.id === 'INC-RM-04');
  const documented =
    net?.amount &&
    units?.origin === 'model-estimate' &&
    units.price?.minorUnits === 3500 &&
    units.value !== null;
  const fee = documented ? multiply(money(300), units.value!) : null,
    refund = documented ? multiply(money(200), units.value!) : null;
  return {
    gross: addMoney(net?.amount ?? null, fee, refund),
    fee,
    refund,
    net: net?.amount ?? null,
    expenses: x.costs.filter((z) => ['FEES', 'REFUNDS'].includes(z.id)),
  };
}
