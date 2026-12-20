export type Money = { currency: string; minorUnits: number };
export type Amount = Money | null;
export type EconomicPeriod = { start: string; endExclusive: string };
const digits = new Map([
  ['USD', 2],
  ['EUR', 2],
  ['GBP', 2],
  ['CAD', 2],
  ['AUD', 2],
  ['EGP', 2],
  ['AED', 2],
  ['SAR', 2],
  ['JPY', 0],
  ['KRW', 0],
  ['KWD', 3],
  ['BHD', 3],
]);
export const scale = (currency: string) => 10 ** (digits.get(currency) ?? NaN);
export function validateMoney(m: Amount): m is Money {
  return !!m && digits.has(m.currency) && Number.isSafeInteger(m.minorUnits);
}
export function money(minorUnits: number, currency = 'USD'): Amount {
  const m = { currency, minorUnits };
  return validateMoney(m) ? m : null;
}
export function fromMajor(value: string | number | null, currency = 'USD'): Amount {
  if (value === null || !digits.has(currency)) return null;
  const parts = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  const n = digits.get(currency)!;
  if (!parts || parts[2].length > 16 || (parts[3]?.length ?? 0) > n) return null;
  return money(Number(parts[1] + parts[2] + (parts[3] ?? '').padEnd(n, '0')), currency);
}
export function major(m: Amount) {
  return validateMoney(m) ? m.minorUnits / scale(m.currency) : null;
}
export function decimal(m: Money) {
  const n = digits.get(m.currency)!,
    s = String(Math.abs(m.minorUnits)).padStart(n + 1, '0');
  return (m.minorUnits < 0 ? '-' : '') + (n ? s.slice(0, -n) + '.' + s.slice(-n) : s);
}
export const usd = (m: Amount) =>
  !validateMoney(m)
    ? 'Unknown'
    : (m.minorUnits < 0 ? '−' : '') +
      (m.currency === 'USD' ? '$' : m.currency + ' ') +
      decimal(m)
        .replace('-', '')
        .replace(/\.0+$/, '')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function validateCurrencyCompatibility(items: Amount[]): items is Money[] {
  return (
    items.length > 0 && items.every((x) => validateMoney(x) && x.currency === items[0]?.currency)
  );
}
export function validDate(v: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export const validPeriod = (p: EconomicPeriod) =>
  validDate(p.start) && validDate(p.endExclusive) && p.start < p.endExclusive;
export const validatePeriodCompatibility = (a: EconomicPeriod, b: EconomicPeriod) =>
  validPeriod(a) && a.start === b.start && a.endExclusive === b.endExclusive;
export function disjointPeriods(periods: EconomicPeriod[]) {
  return periods
    .slice()
    .sort((a, b) => a.start.localeCompare(b.start))
    .every((p, i, all) => validPeriod(p) && (!i || all[i - 1].endExclusive <= p.start));
}
export function addMoney(...items: Amount[]) {
  if (!validateCurrencyCompatibility(items)) return null;
  return money(Number(items.reduce((sum, x) => sum + BigInt(x.minorUnits), 0n)), items[0].currency);
}
export function subtractMoney(a: Amount, b: Amount) {
  return validateMoney(b) ? addMoney(a, money(-b.minorUnits, b.currency)) : null;
}
// Round ties away from zero. Reject results beyond the exact integer range.
export function ratio(value: number, multiplier: number, divisor: number, ceil = false) {
  if (![value, multiplier, divisor].every(Number.isSafeInteger) || divisor <= 0) return null;
  const n = BigInt(value) * BigInt(multiplier),
    d = BigInt(divisor);
  const q = n < 0n ? -((-n + (ceil ? 0n : d / 2n)) / d) : (n + (ceil ? d - 1n : d / 2n)) / d;
  return Number.isSafeInteger(Number(q)) ? Number(q) : null;
}
export function multiply(m: Amount, count: number, denominator = 1) {
  if (!validateMoney(m)) return null;
  const x = ratio(m.minorUnits, count, denominator);
  return x === null ? null : money(x, m.currency);
}
export const percent = (a: Amount, b: Amount) => {
  if (!validateCurrencyCompatibility([a, b]) || !a || !b) return null;
  const bp = ratio(a.minorUnits, 10000, b.minorUnits);
  return bp === null ? null : bp / 100;
};
export function calculatePlatformRevenue(views: number, rpm: Amount) {
  return views >= 0 && rpm && rpm.minorUnits >= 0 ? multiply(rpm, views, 1000) : null;
}
export function calculateProductRevenue(units: number, net: Amount) {
  return units >= 0 && net && net.minorUnits >= 0 ? multiply(net, units) : null;
}
export const calculateMembershipRevenue = calculateProductRevenue;
export const calculateSponsorshipRevenue = calculateProductRevenue;
export const calculateAffiliateRevenue = calculateProductRevenue;
export const calculateServiceRevenue = calculateProductRevenue;
export const calculateCreatorTimeCost = (minutes: number, rate: Amount) =>
  minutes >= 0 && rate && rate.minorUnits >= 0 ? multiply(rate, minutes, 60) : null;
export const calculateSurplusPerHour = (a: Amount, minutes: number) => multiply(a, 60, minutes);
export const calculateContentUnitCost = (a: Amount, units: number) => multiply(a, 1, units);
export const calculateContributionMargin = subtractMoney;
export function calculateBreakEvenViews(
  costs: Amount,
  other: Amount,
  rpm: Amount,
  fixed = true,
  fractional = false,
) {
  const rest = subtractMoney(costs, other);
  if (
    !fixed ||
    !rest ||
    !rpm ||
    !costs ||
    !other ||
    costs.minorUnits < 0 ||
    other.minorUnits < 0 ||
    !validateCurrencyCompatibility([rest, rpm])
  )
    return null;
  const n = ratio(
    Math.max(0, rest.minorUnits),
    fractional ? 100000 : 1000,
    rpm.minorUnits,
    !fractional,
  );
  return n === null ? null : fractional ? n / 100 : n;
}
export function calculateBreakEvenUnits(fixed: Amount, price: Amount, variable: Amount) {
  const margin = subtractMoney(price, variable);
  return fixed &&
    variable &&
    variable.minorUnits >= 0 &&
    fixed.minorUnits >= 0 &&
    margin &&
    validateCurrencyCompatibility([fixed, margin])
    ? ratio(fixed.minorUnits, 1, margin.minorUnits, true)
    : null;
}
