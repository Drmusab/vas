import {
  addMoney,
  subtractMoney,
  money,
  validateMoney,
  validatePeriodCompatibility,
  validateCurrencyCompatibility,
  percent,
  type Amount,
  type EconomicPeriod,
} from './money.ts';
export type Boundary = {
  workspaceId: string;
  channelRef: string;
  period: EconomicPeriod;
  currency: string;
};
export type EconomicLine = Boundary & {
  id: string;
  sourceRef: string;
  coverageKeys: string[];
  amount: Amount;
};
export type RevenueComponent = EconomicLine & {
  recognitionState: 'estimated-revenue' | 'finalized-revenue' | 'receivable' | 'cash-received';
  classification: 'observed' | 'estimated' | 'modeled';
  amountBasis: 'gross' | 'net' | 'unknown';
  includedDeductionKeys: string[];
};
export type CostComponent = EconomicLine & { basis: 'specified' | 'imputed'; kind: string };
export type Attribution =
  'directly-attributed' | 'allocated-by-rule' | 'estimated-contribution' | 'unattributed';
export type Allocation = Boundary & {
  sourceRef: string;
  target: string;
  rule: string;
  status: Attribution;
  amount: Amount;
};
const compatible = (a: Boundary, b: Boundary) =>
  a.workspaceId === b.workspaceId &&
  a.channelRef === b.channelRef &&
  a.currency === b.currency &&
  validatePeriodCompatibility(a.period, b.period);
function issues(scope: Boundary, rows: EconomicLine[], covered: string[] = []) {
  const errors: string[] = [],
    seen = new Set(covered),
    sources = new Set<string>();
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    errors.push('Duplicate component identifiers.');
  if (!rows.length) errors.push('No components in this scope.');
  for (const row of rows) {
    if (
      !compatible(scope, row) ||
      !row.sourceRef ||
      !row.coverageKeys.length ||
      !validateMoney(row.amount) ||
      row.amount.currency !== scope.currency ||
      row.amount.minorUnits < 0
    )
      errors.push(row.id + ' · missing or incompatible scope, source or amount');
    if (sources.has(row.sourceRef)) errors.push(row.id + ' · repeated source event');
    sources.add(row.sourceRef);
    for (const key of row.coverageKeys) {
      if (!key.trim() || seen.has(key))
        errors.push(row.id + ' · ambiguous or duplicate coverage ' + key);
      seen.add(key);
    }
  }
  return errors;
}
export function validateRevenueInclusions(scope: Boundary, rows: RevenueComponent[]) {
  const errors = issues(scope, rows);
  const deductions = new Set<string>();
  for (const row of rows) {
    for (const key of row.includedDeductionKeys) {
      if (!key.trim() || deductions.has(key))
        errors.push(row.id + ' · ambiguous or duplicate deductions');
      deductions.add(key);
    }
    if (
      row.recognitionState !== 'estimated-revenue' ||
      row.amountBasis === 'unknown' ||
      (row.amountBasis === 'gross' && row.includedDeductionKeys.length)
    )
      errors.push(row.id + ' · incompatible recognition or deductions');
  }
  return errors;
}
export function validateCostInclusions(
  scope: Boundary,
  rows: CostComponent[],
  income: RevenueComponent[],
) {
  return issues(
    scope,
    rows,
    income.flatMap((z) => z.includedDeductionKeys),
  );
}
export function validateAttributionAllocation(source: EconomicLine, parts: Allocation[]) {
  const errors = issues(source, [source]);
  for (const row of parts) {
    if (
      !compatible(source, row) ||
      !row.rule.trim() ||
      !row.target.trim() ||
      row.sourceRef !== source.sourceRef ||
      !validateMoney(row.amount) ||
      row.amount.minorUnits < 0 ||
      row.status === 'unattributed'
    )
      errors.push('Allocation needs a compatible source, period, rule and target.');
  }
  const residual = subtractMoney(
    source.amount,
    addMoney(money(0, source.currency), ...parts.map((x) => x.amount)),
  );
  if (!residual || residual.minorUnits < 0)
    errors.push('Attribution exceeds the available source or cannot be reconciled.');
  return { ok: !errors.length, errors, residual: errors.length ? null : residual };
}
export function calculateSpecifiedCosts(
  scope: Boundary,
  costs: CostComponent[],
  revenue: RevenueComponent[],
) {
  const direct = costs.filter((c) => c.basis === 'specified');
  return validateCostInclusions(scope, direct, revenue).length
    ? null
    : addMoney(...direct.map((c) => c.amount));
}
export function calculateEconomicSurplus(
  scope: Boundary,
  rows: RevenueComponent[],
  costs: CostComponent[],
) {
  const revErrors = validateRevenueInclusions(scope, rows),
    costErrors = validateCostInclusions(scope, costs, rows);
  const modeledRevenue = revErrors.length ? null : addMoney(...rows.map((r) => r.amount));
  const specifiedCashCosts = calculateSpecifiedCosts(scope, costs, rows);
  const surplusAfterSpecifiedCosts = subtractMoney(modeledRevenue, specifiedCashCosts);
  const unpaid = costs.filter((z) => z.basis === 'imputed');
  const creatorTimeCost = costErrors.length ? null : addMoney(...unpaid.map((x) => x.amount));
  const economicSurplus = subtractMoney(surplusAfterSpecifiedCosts, creatorTimeCost);
  const blockingIssues = [...revErrors, ...costErrors];
  if (!economicSurplus && !blockingIssues.length)
    blockingIssues.push('Missing cost basis or unsafe total.');
  return {
    modeledRevenue,
    specifiedCashCosts,
    surplusAfterSpecifiedCosts,
    creatorTimeCost,
    economicSurplus,
    margin: percent(surplusAfterSpecifiedCosts, modeledRevenue),
    blockingIssues,
    isComplete: !!economicSurplus,
  };
}
export function validateInvestmentLimits(
  total: Amount,
  limit: Amount,
  minutes: number,
  hoursAvailable: number,
) {
  return (
    !!total &&
    !!limit &&
    validateCurrencyCompatibility([total, limit]) &&
    total.minorUnits >= 0 &&
    total.minorUnits <= limit.minorUnits &&
    Number.isSafeInteger(minutes) &&
    minutes >= 0 &&
    Number.isSafeInteger(hoursAvailable) &&
    Number.isSafeInteger(hoursAvailable * 60) &&
    minutes <= hoursAvailable * 60
  );
}
