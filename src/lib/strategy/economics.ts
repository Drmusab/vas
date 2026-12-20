import { cashKeys, incomeKeys, ref, same, type Amount, type FinancialScenario } from './domain.ts';
import {
  calculateBreakEvenViews as requiredViews,
  calculatePlatformRevenue,
  fromMajor,
  major,
  addMoney,
  subtractMoney,
  multiply,
} from '../shared/economics/money.ts';
export const validAmount = (n: Amount): n is number => n !== null && Number.isFinite(n) && n >= 0;

export function calculateBreakEvenViews(
  costs: Amount,
  other: Amount,
  rpm: Amount,
  fixed = true,
  currency = 'USD',
) {
  return requiredViews(
    fromMajor(costs, currency),
    fromMajor(other, currency),
    fromMajor(rpm, currency),
    fixed,
  );
}
export function calculateFinancialScenario(f: FinancialScenario) {
  const asMoney = (n: Amount) => fromMajor(n, f.currency);
  const sum = (items: Amount[]): Amount =>
    items.every(validAmount) ? major(addMoney(asMoney(0), ...items.map(asMoney))) : null;
  const per = (v: Amount, h: Amount) =>
    validAmount(h) && h > 0 ? major(multiply(asMoney(v), 10000, Math.round(h * 10000))) : null;
  const issues: string[] = [];
  const compatible =
    f.definition === 'Eligible views' &&
    f.rpmBasis === 'Eligible views' &&
    !!f.currency.trim() &&
    !!f.period.trim() &&
    !!f.platform.trim();
  if (!compatible)
    issues.push('Align eligible views, RPM denominator, platform, period and currency.');
  if (!f.provenance.trim() || !f.limitations.trim())
    issues.push('Document the assumption source and limitations.');
  const rpmRevenue =
    compatible && validAmount(f.views) && Number.isSafeInteger(f.views) && validAmount(f.rpm)
      ? major(calculatePlatformRevenue(f.views, asMoney(f.rpm)))
      : null;
  if (rpmRevenue === null) issues.push('Eligible views or RPM unavailable or invalid.');
  const other = sum(incomeKeys.filter((k) => !f.included.includes(k)).map((k) => f.income[k]));
  const direct = f.overlap ? null : sum(cashKeys.map((k) => f.costs[k]));
  if (f.overlap) issues.push('Resolve overlapping cash and overhead allocations.');
  const revenue = sum([rpmRevenue, other]);
  const cash =
    revenue !== null && direct !== null
      ? major(subtractMoney(asMoney(revenue), asMoney(direct)))
      : null;
  const time =
    validAmount(f.hours) && validAmount(f.timeValue)
      ? major(multiply(asMoney(f.timeValue), Math.round(f.hours * 10000), 10000))
      : null;
  const costs = sum([direct, time, f.overhead]);
  const economic =
    revenue !== null && costs !== null
      ? major(subtractMoney(asMoney(revenue), asMoney(costs)))
      : null;
  if (economic === null) issues.push('Economic contribution needs complete non-negative inputs.');
  if (!validAmount(f.hours) || f.hours === 0)
    issues.push('Per-hour measures require positive production hours.');
  const rpm = compatible ? f.rpm : null;
  return {
    scenarioRevisionRef: ref(f),
    rpmRevenue,
    other,
    direct,
    estimatedRevenue: revenue,
    cashContribution: cash,
    imputedTimeCost: time,
    economicContribution: economic,
    revenuePerProductionHour: per(revenue, f.hours),
    contributionPerProductionHour: per(economic, f.hours),
    cashMargin: cash !== null && revenue !== null && revenue > 0 ? cash / revenue : null,
    cashBreakEvenViews: calculateBreakEvenViews(direct, other, rpm, f.fixed, f.currency),
    economicBreakEvenViews: calculateBreakEvenViews(costs, other, rpm, f.fixed, f.currency),
    issues,
  };
}
export const compareFinancialScenarios = (rows: FinancialScenario[]) =>
  rows.map((f) => ({ f, r: calculateFinancialScenario(f) }));
export function compareStrategicAlternatives(rows: FinancialScenario[]) {
  const base = rows[0];
  const comparable =
    rows.length > 1 &&
    rows.every(
      (f) =>
        same(f, base) &&
        f.period === base.period &&
        f.platform === base.platform &&
        f.currency === base.currency &&
        !calculateFinancialScenario(f).issues.length,
    );
  return {
    comparable,
    reason: comparable
      ? 'Compare costs and conditional contributions. Loyalty and audience value remain qualitative. No dominance inferred.'
      : 'Different scopes, periods, units or incomplete assumptions prevent ranking.',
    rows: compareFinancialScenarios(rows),
  };
}
export const variables = ['Eligible views', 'RPM', 'Direct costs', 'Production hours'] as const;
export function calculateScenarioSensitivity(
  f: FinancialScenario,
  key: (typeof variables)[number],
  percent: number,
) {
  const before = calculateFinancialScenario(f),
    factor = 1 + percent / 100;
  const scale = (n: Amount) =>
    validAmount(n)
      ? major(multiply(fromMajor(n, f.currency), Math.round(factor * 10000), 10000))
      : null;
  const next = { ...f, costs: { ...f.costs } };
  if (key === 'Eligible views') {
    const v = scale(f.views);
    next.views = v === null ? null : Math.round(v);
  }
  if (key === 'RPM') next.rpm = scale(f.rpm);
  if (key === 'Direct costs') for (const k of cashKeys) next.costs[k] = scale(f.costs[k]);
  if (key === 'Production hours') next.hours = scale(f.hours);
  const after = calculateFinancialScenario(next);
  return {
    before,
    after,
    delta:
      after.economicContribution === null || before.economicContribution === null
        ? null
        : major(
            subtractMoney(
              fromMajor(after.economicContribution, f.currency),
              fromMajor(before.economicContribution, f.currency),
            ),
          ),
  };
}
export const display = (n: Amount) =>
  n === null ? 'Unknown' : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
