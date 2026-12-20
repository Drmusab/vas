import { ref, same, day, type Desk } from './domain.ts';
import {
  calculatePlatformRevenue,
  calculateProductRevenue,
  calculateCreatorTimeCost,
  addMoney,
  subtractMoney,
  multiply,
  money,
  validateMoney,
  validatePeriodCompatibility,
  calculateSurplusPerHour,
  calculateContributionMargin,
  calculateBreakEvenViews,
  calculateBreakEvenUnits,
  ratio,
} from '../shared/economics/money.ts';
import {
  calculateEconomicSurplus,
  validateAttributionAllocation,
  type Allocation,
  type EconomicLine,
} from '../shared/economics/validation.ts';
import type {
  Portfolio,
  FinancialScenario,
  CommercialProposal,
  EconomicAssumption,
} from './commercial.ts';

export const selected = (s: Desk) =>
  s.economy.snapshots.find((z) => same(s, z) && ref(z) === s.economy.selected);
export const focused = (s: Desk) =>
  s.economy.proposals.find((z) => same(s, z) && ref(z) === s.economy.focus);
export const currentModel = (s: Desk) => selected(s)?.models.find((z) => z.id === s.economy.model);
export function evidenceState(a: EconomicAssumption, today: string) {
  return today >= a.validUntil ? 'stale' : today < a.observedAt ? 'unverified' : a.availability;
}
export function components(f: FinancialScenario, today: string) {
  const out: Portfolio = { income: [], costs: [], warnings: [] };
  for (const a of f.inputs) {
    const m = f.models.find((x) => x.id === a.model);
    if (m && (!m.included || m.lifecycle === 'Retired')) continue;
    const valid =
      same(a, f) &&
      (a.model === null || (!!m && same(m, f))) &&
      validatePeriodCompatibility(f.period, a.period) &&
      a.currency === f.currency &&
      !!a.source &&
      !!a.limitations &&
      evidenceState(a, today) === 'available' &&
      validateMoney(a.price) &&
      a.price.currency === f.currency &&
      a.value !== null &&
      Number.isSafeInteger(a.value) &&
      a.value >= 0;
    const amount =
      valid && a.value !== null
        ? m?.type === 'Platform'
          ? calculatePlatformRevenue(a.value, a.price)
          : a.kind === 'Imputed'
            ? calculateCreatorTimeCost(a.value * 60, a.price)
            : calculateProductRevenue(a.value, a.price)
        : null;
    if (a.origin === 'user-assumption')
      out.warnings.push(a.title + ' · unverified user assumption');
    if (!amount)
      out.warnings.push(
        a.title +
          ' · ' +
          (valid
            ? 'unsafe total'
            : evidenceState(a, today) === 'available'
              ? 'incompatible or unknown'
              : evidenceState(a, today)),
      );
    const line = {
      id: a.id,
      workspaceId: a.workspaceId,
      channelRef: a.channelRef,
      currency: a.currency,
      period: a.period,
      sourceRef: a.source,
      coverageKeys: m?.coverage ?? a.coverage,
      amount,
    };
    if (a.model && !m) out.warnings.push(a.title + ' · missing model reference');
    if (m)
      out.income.push({
        ...line,
        recognitionState: 'estimated-revenue',
        classification: a.classification,
        amountBasis: m.type === 'Services' ? 'gross' : 'net',
        includedDeductionKeys: m.deductions,
      });
    else
      out.costs.push({
        ...line,
        basis: a.kind === 'Imputed' ? 'imputed' : 'specified',
        kind: a.kind,
      });
  }
  return out;
}
export function statement(s: Desk, f: FinancialScenario) {
  const rows = components(f, day(s));
  const totals = calculateEconomicSurplus(f, rows.income, rows.costs);
  return { ...rows, ...totals };
}
export function breakEven(s: Desk, f: FinancialScenario) {
  const x = statement(s, f),
    rpm = f.inputs.find((a) => a.model === 'RM-01'),
    product = f.inputs.find((a) => a.model === 'RM-04');
  const other = (id: string) =>
    addMoney(money(0), ...x.income.filter((z) => z.id !== 'INC-' + id).map((z) => z.amount));
  const support = x.costs.find((a) => a.id === 'DELIVERY')?.amount ?? null;
  const perPack = product?.value ? multiply(support, 1, product.value) : null;
  const eligible = (id: string) => x.isComplete && x.income.some((z) => z.id === 'INC-' + id);
  return {
    perPack,
    variableUnits:
      eligible('RM-04') && product
        ? calculateBreakEvenUnits(
            subtractMoney(x.specifiedCashCosts, support),
            product.price,
            perPack,
          )
        : null,
    views:
      eligible('RM-01') && rpm
        ? calculateBreakEvenViews(x.specifiedCashCosts, other('RM-01'), rpm.price)
        : null,
    units:
      eligible('RM-04') && product
        ? calculateBreakEvenUnits(x.specifiedCashCosts, product.price, money(0))
        : null,
  };
}
export function investment(p: CommercialProposal) {
  return {
    total: addMoney(p.setup, multiply(p.monthly, p.months)),
    hours: p.hours + p.ongoing * p.months,
  };
}
// One disjoint partition of the monthly sources. A share left out stays unattributed.
const initiatives = [
  ['Video', 'Free tutorial', 'Awareness', 16, 12, 12],
  ['Format', 'Short guides', 'Discovery', 12, 10, 10],
  ['Episode', 'Expert interview', 'Authority', 8, 12, 18],
  ['Series', 'Deep dives', 'Retention', 25, 22, 25],
  ['Campaign', 'Sponsor series', 'Funding', 15, 13, 10],
  ['Knowledge product', 'Practice pack', 'Learning', 24, 21, 15],
  ['Production initiative', 'Research archive', 'Long-term reuse', 0, 10, 0],
] as const;
export function units(s: Desk, f: FinancialScenario) {
  const x = statement(s, f);
  const parts = (line: EconomicLine, cost: boolean) => {
    let cumulative = 0;
    return initiatives.map(([kind, title, , rev, expense]): Allocation => {
      const before = multiply(line.amount, cumulative, 100);
      cumulative +=
        line.id === 'INC-RM-04' && kind === 'Knowledge product' ? 14 : cost ? expense : rev;
      return {
        ...line,
        target: kind + ' · ' + title,
        rule: 'Monthly editorial allocation v1',
        status: 'allocated-by-rule',
        amount: subtractMoney(multiply(line.amount, cumulative, 100), before),
      };
    });
  };
  const project = (line: EconomicLine, cost: boolean) => {
    const split = parts(line, cost),
      validation = validateAttributionAllocation(line, split);
    return { split, validation, id: line.id };
  };
  const revenue = x.income.map((z) => project(z, false)),
    costs = x.costs.filter((z) => z.basis === 'specified').map((z) => project(z, true));
  const valid = x.isComplete && revenue.concat(costs).every((row) => row.validation.ok);
  const hours = f.inputs.find((a) => a.id === 'UNPAID')?.value;
  const rows = initiatives.map(([kind, title, role, , , time], i) => {
    const total = (list: typeof costs) =>
      valid ? addMoney(...list.map((z) => z.split[i].amount)) : null;
    const income = total(revenue),
      cost = total(costs),
      surplus = subtractMoney(income, cost);
    const minutes = hours == null ? null : ratio(hours * 60, time, 100);
    return {
      kind,
      title,
      role,
      income,
      cost,
      surplus,
      minutes,
      rate: minutes === null ? null : calculateSurplusPerHour(surplus, minutes),
      ai: total(costs.filter((z) => z.id === 'AI')),
      contribution: calculateContributionMargin(
        income,
        total(costs.filter((z) => f.inputs.find((a) => a.id === z.id)?.variable)),
      ),
    };
  });
  return {
    rows,
    valid,
    allocations: [...revenue, ...costs],
    residual: valid ? addMoney(...revenue.map((z) => z.validation.residual)) : null,
  };
}
