import { clone, lock, ref, same, version, type Scope } from './domain.ts';
import { aiTotal } from './commercial-costs.ts';
import { registryVersion } from './assessment.ts';
import { money } from '../shared/economics/money.ts';
import {
  controls,
  type Kind,
  type Economy,
  type FinancialScenario,
  type EconomicAssumption,
  type RevenueModel,
  type CommercialProposal,
} from './commercial.ts';
export const month = { start: '2026-12-01', endExclusive: '2027-01-01' };
const asOf = '2026-12-12';
export function modelFor(
  scope: Scope,
  id: string,
  type: Kind,
  title: string,
  value: string,
  time: string,
): RevenueModel {
  return {
    ...version(scope, id, time),
    title,
    type,
    need: 'Apply a lesson independently',
    free: 'Full tutorial',
    gap: 'Guided practice',
    fulfillment: 'Deliver examples and answer questions',
    constraint: 'Preserve free access and disclose incentives',
    alternative: 'Open worksheet',
    lifecycle: 'Candidate',
    value,
    coverage:
      type === 'Platform'
        ? ['YT-ADS', 'YT-MEMBERS']
        : type === 'Memberships'
          ? ['EXTERNAL-MEMBERS']
          : [id],
    deductions: [],
    recurrence: 'Conditional',
    audience: 'DOC v1 · learning audience',
    objective: 'OBJ-6 v1',
    policy: 'DOC v1',
    eligibility: 'Channels / EL-' + id + ' v1',
    evidence: 'Analyze / EV-' + id + ' v1',
    included: false,
  };
}
export function assumption(
  scope: Scope,
  id: string,
  title: string,
  value: number | null,
  unit: string,
  cents: number | null,
  owner: string,
  kind: string,
  model: string | null = null,
  variable = false,
): EconomicAssumption {
  return {
    ...version(scope, id, asOf),
    period: month,
    currency: 'USD',
    title,
    source: owner + ' / ' + id + ' v1',
    origin: 'model-estimate',
    classification: 'modeled',
    observedAt: asOf,
    validUntil: '2027-01-01',
    availability: cents === null ? 'missing' : 'available',
    limitations: 'Synthetic monthly input. No settlement or realized demand evidence.',
    unit,
    value,
    price: cents === null ? null : money(cents),
    model,
    kind,
    coverage: [id],
    variable,
  };
}
export function baseScenario(scope: Scope, time: string): FinancialScenario {
  const entries: [
    Kind,
    string,
    string,
    number,
    number,
    string,
    RevenueModel['lifecycle'],
    string,
  ][] = [
    [
      'Platform',
      'Platform revenue',
      'eligible views',
      3375000,
      480,
      'Free lessons supported by platform ads.',
      'Operating',
      'Variable',
    ],
    [
      'Memberships',
      'External memberships',
      'members',
      700,
      1400,
      'Optional group feedback outside the video platform.',
      'Operating',
      'Recurring',
    ],
    [
      'Sponsorships',
      'Sponsorships',
      'placements',
      3,
      180000,
      'Disclosed funding for free tutorials.',
      'Validating',
      'Conditional',
    ],
    [
      'Digital products',
      'Digital products',
      'packs',
      180,
      3500,
      'A downloadable practice workbook and worked solutions.',
      'Candidate',
      'One-time',
    ],
    [
      'Affiliate',
      'Affiliate',
      'conversions',
      150,
      1400,
      'Disclosed links to optional equipment.',
      'Candidate',
      'Conditional',
    ],
    [
      'Services',
      'Services',
      'sessions',
      5,
      50000,
      'Individual feedback on a practical project.',
      'Approved',
      'One-time',
    ],
  ];
  const models: RevenueModel[] = [],
    inputs: EconomicAssumption[] = [];
  entries.forEach(([type, title, unit, count, price, value, lifecycle, recurrence], i) => {
    const id = 'RM-0' + (i + 1),
      m = modelFor(scope, id, type, title, value, time);
    m.gap = [
      'Production funding',
      'Peer review',
      'Series funding',
      'Worked exercises',
      'Tool selection',
      'Personal feedback',
    ][i];
    m.fulfillment = [
      'Publish the lesson openly',
      'Moderate peer feedback',
      'Publish disclosure and review terms',
      'License the examples and support learners',
      'Verify recommendations and link disclosures',
      'Reserve individual sessions',
    ][i];
    m.included = true;
    m.lifecycle = lifecycle;
    m.recurrence = recurrence;
    m.coverage = i === 0 ? ['YT-ADS', 'YT-MEMBERS'] : i === 1 ? ['EXTERNAL-MEMBERS'] : [id];
    m.deductions = i === 3 ? ['PACK-FEE', 'PACK-REFUND'] : [];
    models.push(m);
    inputs.push(assumption(scope, 'INC-' + id, title, count, unit, price, 'Analyze', 'Income', id));
  });
  const expenses: [string, string, number, boolean][] = [
    ['LABOR', 'Paid editing team', 820000, false],
    ['STUDIO', 'Fixed studio costs', 260000, false],
    ['ASSET', 'Asset licensing', 145000, false],
    ['AI', 'AI production', aiTotal.minorUnits, true],
    ['DELIVERY', 'Fulfillment & support', 173000, true],
    ['OVERHEAD', 'Allocated overhead', 265000, false],
    ['FEES', 'Service processing fees', 38000, true],
    ['REFUNDS', 'Service refunds', 27000, true],
  ];
  for (const [id, title, cents, variable] of expenses)
    inputs.push(
      assumption(
        scope,
        id,
        title,
        1,
        'month',
        cents,
        id === 'AI' ? 'AI System' : 'Production Plan',
        'Expense',
        null,
        variable,
      ),
    );
  inputs.push(
    assumption(scope, 'UNPAID', 'Unpaid creator time', 90, 'hours', 4000, 'Strategy', 'Imputed'),
  );
  return {
    ...version(scope, 'FIN-01', time),
    period: month,
    currency: 'USD',
    models,
    inputs,
    kind: 'Base',
    title: 'Base',
    isForecast: false,
    parent: null,
    summary: 'Synthetic monthly portfolio',
  };
}
function variant(f: FinancialScenario, expansion: boolean) {
  const z = clone(f);
  z.id = expansion ? 'FIN-03' : 'FIN-02';
  z.title = z.kind = expansion ? 'Expansion' : 'Conservative';
  z.parent = ref(f);
  z.summary = expansion
    ? 'More placements and orders with extra support hours. Fixed unit prices.'
    : 'Lower reach and demand with unchanged monthly expenses.';
  const volume = expansion ? [4500000, 875, 5, 270, 200, 7] : [2500000, 540, 2, 120, 100, 3];
  z.inputs.forEach((a, i) => {
    if (i < volume.length) a.value = volume[i];
    else if (expansion && a.id === 'DELIVERY') a.price = money(242000);
    else if (expansion && a.id === 'UNPAID') a.value = 116;
    else return;
    a.revision = expansion ? 3 : 2;
    a.source = 'Strategy / ' + z.id + ' · ' + ref(a);
  });
  return lock(z);
}
export function newEconomy(scope: Scope, time: string): Economy {
  const base = baseScenario(scope, time);
  return {
    snapshots: same(scope, controls) ? [lock(base), variant(base, false), variant(base, true)] : [],
    selected: ref(base),
    model: 'RM-04',
    focus: '',
    query: '',
    filter: 'All',
    sort: 'Initiative',
    episode: false,
    collapsed: false,
    proposals: [],
    submissions: [],
    requests: [],
    superseded: [],
    undo: [],
    redo: [],
    proof: 'Open gaps',
    review: '',
  };
}
export function pilot(
  f: FinancialScenario,
  m: RevenueModel,
  time: string,
  id: string,
  proofRef: string,
): CommercialProposal {
  return {
    ...version(f, id, time),
    proofRef,
    registryRef: registryVersion,
    capacityRef: 'Growth Opportunities / PILOT-CAP v1',
    scenario: ref(f),
    assumptions: f.inputs.map(ref),
    model: ref(m),
    objective: m.objective,
    policy: m.policy,
    previous: null,
    title: m.id === 'RM-04' ? 'Premium Learning Pack Pilot' : m.title + ' pilot',
    offer: m.value,
    rationale: 'Fund deeper practice while keeping the core lesson free.',
    intent: 'Investigation',
    setup: money(380000)!,
    monthly: money(120000)!,
    months: 3,
    hours: 24,
    ongoing: 6,
    days: 90,
    cap: money(750000)!,
    loss: money(200000)!,
    criteria: 'Review five scoped requests and confirm learners can finish the exercises.',
    stop: 'Pause at the loss limit, weak demand or a rights dispute.',
    trust: 'Keep the demonstration free. Disclose commercial links and protect editorial control.',
    risk: 'Demand, workload and price sensitivity remain unverified.',
    alternative: 'Release a free worksheet or validate with a smaller pack.',
    capabilities: [
      'monetization-angle-skill',
      'story-to-monetization-skill',
      'monthly-monetization-review-skill',
      'social-platform-business-model-skill',
      'ip-asset-minter-skill',
      'youtube-lead-capture-architect-skill',
    ],
  };
}
