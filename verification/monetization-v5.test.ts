import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { createDesk } from '../src/lib/strategy/fixtures.ts';
import { clone, ref } from '../src/lib/strategy/domain.ts';
import * as m from '../src/lib/shared/economics/money.ts';
import * as v from '../src/lib/shared/economics/validation.ts';
import * as r from '../src/lib/strategy/commercial-revisions.ts';
import * as g from '../src/lib/strategy/commercial-review.ts';
import {
  statement,
  units,
  investment,
  selected,
  focused,
} from '../src/lib/strategy/commercial-selectors.ts';

function sample() {
  const d = createChannelsFixtureDataset(),
    s = createDesk(d, 'ws-ai-learning-demo', 'CHN-YT-MAIN');
  const f = selected(s)!,
    p = r.proposalDraft(s)!;
  return { q: { s, d }, s, p, f, x: statement(s, f) };
}
test('Monthly assumptions reproduce all six streams, costs, surplus and unpaid effort', () => {
  const { x, p } = sample();
  assert.deepEqual(
    x.income.map((z) => m.major(z.amount)),
    [16200, 9800, 5400, 6300, 2100, 2500],
  );
  assert.deepEqual(
    [
      x.modeledRevenue,
      x.specifiedCashCosts,
      x.surplusAfterSpecifiedCosts,
      x.creatorTimeCost,
      x.economicSurplus,
    ].map(m.major),
    [42300, 18600, 23700, 3600, 20100],
  );
  assert.equal(m.major(investment(p).total), 7400);
  assert.equal(investment(p).hours, 42);
});
test('Exact money, incompatible scope and unsupported precision', () => {
  assert.equal(m.fromMajor('1.001', 'USD'), null);
  assert.equal(m.fromMajor('1.1', 'JPY'), null);
  assert.equal(m.fromMajor('49.007', 'KWD')?.minorUnits, 49007);
  assert.equal(m.addMoney(m.money(Number.MAX_SAFE_INTEGER), m.money(1)), null);
  assert.equal(m.addMoney(m.money(0), m.money(0, 'EUR')), null);
  assert.equal(m.multiply(m.money(-1), 1, 2)?.minorUnits, -1);
  assert.equal(m.calculateBreakEvenUnits(m.money(300), m.money(25), m.money(25)), null);
  assert.equal(m.calculateBreakEvenUnits(m.money(301), m.money(25), m.money(5)), 16);
  assert.equal(m.calculateBreakEvenViews(m.money(100), m.money(0), m.money(3)), 33334);
  assert.equal(m.calculateSurplusPerHour(m.money(100), 0), null);
  assert.equal(m.validDate('2026-02-30'), false);
  const { f } = sample();
  assert.equal(m.disjointPeriods([f.period, f.period]), false);
});
test('Unpaid time, fees, AI, and coverage collisions cannot be double counted', () => {
  const { f, x } = sample();
  for (const key of ['PACK-FEE', 'PACK-REFUND', 'AI', 'LABOR']) {
    const c = clone(x.costs);
    c[0].coverageKeys = [key];
    if (key === 'LABOR') c.at(-1)!.coverageKeys = [key];
    assert.ok(v.validateCostInclusions(f, c, x.income).length);
  }
  for (const patch of [
    { coverageKeys: ['YT-MEMBERS'] },
    { amount: m.money(500, 'EUR') },
    { workspaceId: 'another' },
    { period: { ...f.period, start: '2026-12-02' } },
    { recognitionState: 'cash-received' as const },
  ]) {
    assert.equal(
      v.calculateEconomicSurplus(f, [x.income[0], { ...x.income[1], ...patch }], x.costs)
        .modeledRevenue,
      null,
    );
  }
});
test('Allocated sources preserve residuals, losses and zero revenue', () => {
  const { s, f, x } = sample(),
    u = units(s, f);
  assert.ok(u.valid);
  assert.equal(m.major(u.residual), 630);
  assert.ok(u.rows.some((z) => z.surplus!.minorUnits < 0));
  assert.equal(u.rows.at(-1)!.income!.minorUnits, 0);
  const a = clone(u.allocations[0].split);
  a[0].amount = x.income[0].amount;
  assert.equal(v.validateAttributionAllocation(x.income[0], a).ok, false);
});
test('Missing cost stays unknown. Invalid edits retain the prior scoped revision', () => {
  const { s, f } = sample(),
    d = clone(f);
  d.inputs[0].value = -1;
  assert.equal(r.saveScenario(s, d, 'negative').ok, false);
  assert.equal(selected(s), f);
  const bad = clone(f);
  bad.inputs.find((z) => z.id === 'AI')!.availability = 'missing';
  const out = statement(s, bad);
  assert.equal(out.specifiedCashCosts, null);
  assert.equal(out.economicSurplus, null);
});
test('Investigate first, require a real human review event, deny duplicate and stale requests', () => {
  const { q, s, p, f } = sample();
  assert.ok(r.saveProposal(s, p).ok);
  assert.equal(g.decideCommercial(q, p, 'Approved', 'premature').ok, false);
  assert.ok(g.submitCommercial(q, p).ok);
  assert.ok(g.decideCommercial(q, p, 'Approved', 'Demand evidence only').ok);
  const h = g.prepareCommercialRequest(s, p, 'Research Lab')!;
  assert.ok(h);
  assert.equal(g.prepareCommercialRequest(s, p, 'Production Plan'), null);
  assert.ok(g.handoffCommercial(s, p, h).ok);
  assert.equal(g.handoffCommercial(s, p, h).ok, false);
  const draft = clone(f);
  draft.inputs[0].value = 3100000;
  assert.ok(r.saveScenario(s, draft, 'Change eligible views').ok);
  assert.equal(g.prepareCommercialRequest(s, p, 'Research Lab'), null);
  assert.ok(Object.isFrozen(f.inputs[0]));
  assert.equal(f.inputs[0].value, 3375000);
  assert.ok(r.saveProposal(s, r.proposalDraft(s, p)!).ok);
  assert.equal(g.statusFor(s, p), 'Superseded');
  assert.equal(g.statusFor(s, focused(s)!), 'Draft');
  assert.equal(s.decisions.length, 1);
});
test('Missing eligibility blocks launch. Denied governance or rights blocks even an evidence request', () => {
  const { q, s, p } = sample();
  assert.equal(g.evaluateMonetizationReadiness(s, { ...p, intent: 'Commercial pilot' }).ok, false);
  assert.ok(r.saveProposal(s, p).ok);
  assert.ok(g.submitCommercial(q, p).ok);
  s.permission = 'Unknown';
  assert.equal(g.decideCommercial(q, p, 'Approved', 'Test').ok, false);
  s.permission = 'Allowed';
  s.allocation.rights = 'Denied';
  assert.equal(g.decideCommercial(q, p, 'Approved', 'Test').ok, false);
  assert.equal(s.decisions.length, 0);
});
test('A second channel cannot select the first portfolio', () => {
  const { q, f } = sample(),
    s = createDesk(q.d, 'ws-ai-learning-demo', 'CHN-YT-SHORTS');
  r.selectScenario(s, ref(f));
  assert.equal(selected(s), undefined);
});

import {
  compareRevisions,
  comparisons,
  resilience,
} from '../src/lib/strategy/commercial-analysis.ts';
import { productionCosts, leakage } from '../src/lib/strategy/commercial-costs.ts';
import { simulateRevenueShock } from '../src/lib/shared/economics/scenarios.ts';
test('Six independent stress cases including the combined loss and fixed spending', () => {
  const { s, f, x } = sample(),
    { cases, rows, shares } = resilience(s, f);
  assert.deepEqual(
    cases.map((c) => m.major(c.result!.after.modeledRevenue)),
    [37440, 36900, 32040, 40340, 40725, 42300],
  );
  assert.equal(m.major(cases[2].result!.after.surplusAfterSpecifiedCosts), 13440);
  assert.equal(m.major(cases[5].result!.after.specifiedCashCosts), 20635.5);
  assert.equal(shares[0].share, 38.3);
  const shock = cases[0].edits[0];
  for (const edits of [
    [shock, shock],
    [{ ...shock, changePct: -101 }],
    [{ ...shock, component: 'missing' }],
  ])
    assert.equal(simulateRevenueShock(rows, edits), null);
  assert.equal(m.major(x.modeledRevenue), 42300);
});
test('Comparable snapshots, independent revisions, undo and residuals down to the cent', () => {
  const { s, f } = sample(),
    data = comparisons(s, f);
  assert.equal(data.length, 3);
  assert.ok(data.every((v) => v.compatible));
  assert.ok(data[1].delta!.minorUnits < 0 && data[2].delta!.minorUnits > 0);
  assert.equal(compareRevisions(s, { ...f, channelRef: 'other' }, f).compatible, false);
  const copy = clone(f);
  copy.inputs[1].value = 1;
  copy.inputs[1].price = m.money(1);
  assert.ok(r.saveScenario(s, copy, 'custom', true).ok);
  const next = selected(s)!;
  assert.equal(next.kind, 'Custom');
  assert.equal(compareRevisions(s, next, f).changes.length, 1);
  assert.ok(units(s, next).valid);
  r.undoEconomics(s);
  assert.equal(selected(s), f);
  r.undoEconomics(s, true);
  assert.equal(selected(s), next);
});
test('AI line items and pack net proceeds reconcile without duplicate deductions', () => {
  const { f, x, s } = sample(),
    ai = productionCosts(f, x, x.specifiedCashCosts),
    fees = leakage(f, x);
  assert.equal(ai.rows.length, 7);
  assert.equal(m.major(m.addMoney(...ai.rows.map((a) => a.cost))), 1320);
  assert.equal(m.major(ai.amount), 1320);
  assert.deepEqual(
    [fees.gross, fees.fee, fees.refund, fees.net].map(m.major),
    [7200, 540, 360, 6300],
  );
  const changed = clone(f);
  changed.inputs.find((a) => a.id === 'AI')!.price = m.money(1);
  assert.equal(productionCosts(changed, statement(s, changed), x.specifiedCashCosts).linked, false);
});
test('Commercial evidence cannot override prototype availability, trust, rights or capacity', () => {
  const { s, q } = sample();
  s.economy.proof = 'Reviewed sample';
  const p = r.proposalDraft(s)!;
  p.intent = 'Commercial pilot';
  assert.equal(g.evaluateMonetizationReadiness(s, p).ok, false);
  s.capacity = 42;
  s.budget = 7500;
  const gate = g.evaluateMonetizationReadiness(s, p);
  assert.ok(gate.ok);
  assert.equal(gate.skills.length, 6);
  assert.ok(gate.skills.every((z) => z.available && /prototype/i.test(z.lifecycle)));
  for (const patch of [
    { hours: 25 },
    { cap: m.money(1)! },
    { loss: m.money(1000000)! },
    { offer: 'hidden sponsor' },
    { policy: 'missing' },
    { registryRef: 'stale' },
    { workspaceId: 'another' },
    { assumptions: [] },
  ]) {
    assert.equal(g.evaluateMonetizationReadiness(s, { ...p, ...patch }).ok, false);
  }
  assert.ok(r.saveProposal(s, p).ok);
  assert.ok(g.submitCommercial(q, p).ok);
  for (const proof of ['Open gaps', 'Stale', 'Restricted'] as const) {
    s.economy.proof = proof;
    assert.equal(g.decideCommercial(q, p, 'Approved', 'check').ok, false);
  }
  s.economy.proof = 'Reviewed sample';
  s.skillState = 'Missing';
  assert.equal(g.decideCommercial(q, p, 'Approved', 'skills').ok, false);
  s.skillState = 'Ready';
  s.allocation.production = 'Denied';
  assert.equal(g.decideCommercial(q, p, 'Approved', 'capacity').ok, false);
  s.allocation.production = 'Allowed';
  assert.ok(g.decideCommercial(q, p, 'Approved', 'Planning only').ok);
  assert.ok(g.prepareCommercialRequest(s, p, 'Growth Playbooks'));
  s.allocation.rights = 'Unknown';
  assert.equal(g.prepareCommercialRequest(s, p, 'Growth Playbooks'), null);
});
test('Deferred and rejected proposals carry no handoff authority', () => {
  for (const decision of ['Rejected', 'Deferred'] as const) {
    const { q, s, p } = sample();
    r.saveProposal(s, p);
    g.submitCommercial(q, p);
    assert.ok(g.decideCommercial(q, p, decision, 'Incomplete evidence').ok);
    assert.equal(g.prepareCommercialRequest(s, p, 'Research Lab'), null);
    assert.equal(g.statusFor(s, p), decision);
  }
});
test('Candidate creation, overlap denial, unknown source and deliberate losses', () => {
  const { s, f } = sample();
  const duplicate = clone(f);
  duplicate.models[1].coverage = ['YT-MEMBERS'];
  assert.equal(r.saveScenario(s, duplicate, 'duplicate').ok, false);
  assert.equal(selected(s), f);
  assert.ok(r.createModel(s, 'Education', 'Course', 'Live tutorial').ok);
  assert.equal(m.major(statement(s, selected(s)!).modeledRevenue), 42300);
  const draft = clone(selected(s)!);
  draft.models.at(-1)!.included = true;
  assert.equal(statement(s, draft).modeledRevenue, null);
  const item = draft.inputs.find((a) => a.id === 'LABOR')!;
  item.price = m.fromMajor(90000);
  draft.models.at(-1)!.included = false;
  assert.ok(statement(s, draft).economicSurplus!.minorUnits < 0);
  item.validUntil = '2026-12-13';
  assert.equal(statement(s, draft).specifiedCashCosts, null);
});

test('Reject a second platform RPM, removed skills and a repeated net deduction', () => {
  const { s, x, p, f } = sample();
  assert.equal(x.income[5].amountBasis, 'gross');
  const lines = clone(x.income);
  lines[2].includedDeductionKeys = ['PACK-FEE'];
  assert.equal(v.calculateEconomicSurplus(f, lines, x.costs).modeledRevenue, null);
  assert.equal(r.saveProposal(s, { ...p, capabilities: [] }).ok, false);
  assert.ok(r.createModel(s, 'Platform', 'Second report', 'Supplementary ad report').ok);
  const z = clone(selected(s)!);
  z.models.at(-1)!.included = true;
  assert.equal(r.saveScenario(s, z, 'Import duplicate platform coverage').ok, false);
  assert.equal(statement(s, z).modeledRevenue, null);
});
