import { canonical } from '../channels/publishing/contract.ts';
import { ref, lock, same, clone, addEvent, yes, deny, type Desk } from './domain.ts';
import { selected, statement, focused } from './commercial-selectors.ts';
import { evidenceFor } from './commercial-evidence.ts';
import { pilot, modelFor, assumption } from './commercial-seed.ts';
import {
  validateMoney,
  validatePeriodCompatibility,
  validDate,
} from '../shared/economics/money.ts';
import type { Kind, FinancialScenario, CommercialProposal } from './commercial.ts';

export function saveScenario(s: Desk, d: FinancialScenario, summary: string, copy = false) {
  const e = s.economy,
    prior = selected(s);
  if (
    !prior ||
    !same(s, d) ||
    ref(prior) !== ref(d) ||
    !d.title.trim() ||
    !summary.trim() ||
    !validatePeriodCompatibility(prior.period, d.period) ||
    prior.currency !== d.currency
  )
    return deny('Select a current scenario, title and change note.');
  const z = clone(d);
  if (
    z.models.some(
      (m) =>
        !same(s, m) ||
        [m.value, m.title, m.free, m.gap, m.need, m.fulfillment, m.constraint, m.alternative].some(
          (v) => !v.trim(),
        ) ||
        !z.inputs.some((a) => a.model === m.id),
    ) ||
    z.inputs.some(
      (a) =>
        !same(s, a) ||
        !validDate(a.observedAt) ||
        !validDate(a.validUntil) ||
        a.observedAt >= a.validUntil ||
        !a.source.trim() ||
        !a.limitations.trim() ||
        a.currency !== z.currency ||
        !validatePeriodCompatibility(a.period, z.period) ||
        (a.model && !z.models.some((m) => m.id === a.model)) ||
        (a.value !== null && (!Number.isSafeInteger(a.value) || a.value < 0)) ||
        (a.price !== null &&
          (!validateMoney(a.price) || a.price.minorUnits < 0 || a.price.currency !== z.currency)),
    )
  )
    return deny('Use scoped sources, valid dates, non-negative quantities and compatible prices.');
  if (
    prior.models.some((a) => !z.models.some((b) => b.id === a.id)) ||
    new Set(z.models.map((a) => a.id)).size !== z.models.length
  )
    return deny('Preserve model identities.');
  if (
    prior.inputs.some((a) => !z.inputs.some((b) => b.id === a.id)) ||
    new Set(z.inputs.map((a) => a.id)).size !== z.inputs.length
  )
    return deny('Preserve source identities.');
  const preview = statement(s, z);
  if (
    preview.blockingIssues.some((v) =>
      /duplicate|repeated|ambiguous|deductions|no components|unsafe total/i.test(v),
    )
  )
    return deny(preview.blockingIssues.join(' · '));
  if (
    preview.warnings.some((w) => w.includes('unsafe total')) ||
    (!preview.isComplete && !preview.warnings.length)
  )
    return deny('Review empty streams or unsafe arithmetic.');
  z.parent = ref(prior);
  if (copy) {
    z.id = 'CUSTOM-' + (e.snapshots.length + 1);
    z.kind = 'Custom';
  }
  z.revision = 1 + Math.max(0, ...e.snapshots.filter((x) => x.id === z.id).map((x) => x.revision));
  z.createdAt = s.now;
  z.summary = summary;
  const changes: string[] = [];
  for (const a of [...z.inputs, ...z.models]) {
    const source = a.id;
    const prev = [...prior.inputs, ...prior.models].find((x) => x.id === source);
    if (canonical(prev ?? null) !== canonical(a)) {
      a.revision =
        1 +
        Math.max(
          0,
          ...e.snapshots
            .flatMap((x) => [...x.inputs, ...x.models])
            .filter((x) => x.id === source)
            .map((x) => x.revision),
        );
      a.createdAt = s.now;
      changes.push(ref(a));
    }
  }
  e.snapshots.push(lock(z));
  e.undo.push(e.selected);
  e.redo = [];
  e.selected = ref(z);
  addEvent(s, 'Scenario revision', ref(z), summary, [ref(prior), ...changes]);
  return yes('Saved ' + ref(z) + ' · previous proposals retain their reviewed assumptions.');
}
export function createModel(s: Desk, type: Kind, title: string, value: string) {
  const prior = selected(s);
  if (!prior) return deny('No current portfolio.');
  const z = clone(prior),
    id = 'DRAFT-' + (s.economy.snapshots.length + 1);
  z.models.push(modelFor(s, id, type, title, value, s.now));
  z.inputs.push(
    assumption(
      s,
      'INC-' + id,
      title,
      null,
      type === 'Platform' ? 'eligible views' : 'units',
      null,
      'Strategy',
      'Income',
      id,
    ),
  );
  const r = saveScenario(s, z, 'Candidate · ' + title);
  if (r.ok) s.economy.model = id;
  return r;
}
export function selectScenario(s: Desk, pin: string) {
  const x = s.economy.snapshots.find((z) => ref(z) === pin && same(s, z));
  if (!x) return;
  s.economy.selected = pin;
  if (!x.models.some((m) => m.id === s.economy.model)) s.economy.model = x.models[0].id;
  s.notice = '';
}
export function undoEconomics(s: Desk, redo = false) {
  const e = s.economy,
    prior = (redo ? e.redo : e.undo).pop();
  if (!prior) return;
  (redo ? e.undo : e.redo).push(e.selected);
  selectScenario(s, prior);
  addEvent(s, redo ? 'Redo scenario' : 'Undo scenario', prior, 'Viewed saved revision');
}
export function proposalDraft(s: Desk, previous?: CommercialProposal) {
  const f = selected(s);
  if (!f) return null;
  const m = f.models.find((z) =>
    previous ? ref(z).split(' ')[0] === previous.model.split(' ')[0] : z.id === s.economy.model,
  );
  if (!m) return null;
  const p = pilot(
    f,
    m,
    s.now,
    'MNE-' + String(14 + s.economy.proposals.length).padStart(3, '0'),
    evidenceFor(s).id,
  );
  if (!previous) return p;
  return {
    ...clone(previous),
    previous: ref(previous),
    proofRef: p.proofRef,
    capacityRef: p.capacityRef,
    registryRef: p.registryRef,
    capabilities: p.capabilities,
    scenario: p.scenario,
    assumptions: p.assumptions,
    policy: p.policy,
    model: p.model,
    objective: p.objective,
  };
}
export function saveProposal(s: Desk, d: CommercialProposal) {
  const f = selected(s),
    e = s.economy,
    prev = focused(s);
  if (
    !f ||
    !same(s, d) ||
    d.proofRef !== evidenceFor(s).id ||
    d.scenario !== ref(f) ||
    !f.models.some(
      (m) => ref(m) === d.model && m.objective === d.objective && m.policy === d.policy,
    ) ||
    canonical(d.assumptions) !== canonical(f.inputs.map(ref)) ||
    (d.previous &&
      (!prev ||
        d.previous !== ref(prev) ||
        prev.id !== d.id ||
        e.superseded.includes(ref(prev)))) ||
    (!d.previous && e.proposals.some((p) => p.id === d.id))
  )
    return deny('Select the current scoped proposal and scenario.');
  if (
    [d.offer, d.rationale, d.title, d.criteria, d.stop, d.trust, d.risk, d.alternative].some(
      (t) => !t.trim(),
    ) ||
    [d.setup, d.monthly, d.loss, d.cap].some(
      (x) => !validateMoney(x) || x.currency !== f.currency || x.minorUnits < 0,
    ) ||
    [d.months, d.hours, d.ongoing, d.days].some((n) => !Number.isSafeInteger(n) || n < 0) ||
    !d.days ||
    !d.months
  )
    return deny('Complete the offer, limits, period, review criteria and alternatives.');
  const reviewedModel = f.models.find((m) => ref(m) === d.model)!;
  const reference = pilot(f, reviewedModel, s.now, d.id, evidenceFor(s).id);
  if (
    canonical(reference.capabilities) !== canonical(d.capabilities) ||
    reference.registryRef !== d.registryRef ||
    reference.capacityRef !== d.capacityRef ||
    !['Investigation', 'Commercial pilot'].includes(d.intent)
  )
    return deny('Refresh the scope and required capabilities before saving.');
  const p = lock({ ...d, createdAt: s.now, revision: d.previous && prev ? prev.revision + 1 : 1 });
  if (p.previous) e.superseded.push(p.previous);
  e.proposals.push(p);
  e.focus = ref(p);
  addEvent(s, 'Economic proposal', ref(p), p.intent, [p.model, p.scenario, ...p.assumptions]);
  return yes('Draft saved · ' + ref(p));
}
