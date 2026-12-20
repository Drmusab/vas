import {
  addEvent,
  clone,
  deny,
  doctrine,
  edit,
  lock,
  ref,
  same,
  yes,
  type Desk,
} from './domain.ts';
import {
  type AllocationDraft,
  type GrowthCommitmentProposal,
  type GrowthThesis,
  type GrowthCommitmentLevel,
} from './allocation.ts';
import {
  currentPlan,
  findChild,
  revision,
  sliceFor,
  used,
  validMinutes,
  validateAllocationPlan,
} from './capacity.ts';
import { authorized, source } from './allocation-rules.ts';

export function snapshot(s: Desk) {
  const d = s.draft.allocation;
  if (!revision(s, ref(d.plan))) s.allocation.revisions.push(lock(d));
  return ref(d.plan);
}
export function selectThesis(s: Desk, t: GrowthThesis, key = t.opportunities[0] ?? '') {
  const a = s.allocation;
  a.thesis = t.id;
  a.opportunity = key;
  a.inspector = true;
  if (a.alt === t.id) a.alt = s.draft.allocation.theses.find((x) => x.id !== t.id)?.id ?? '';
}
function revise(s: Desk, summary: string, update: (d: AllocationDraft, n: number) => void) {
  const before = snapshot(s),
    n = ++s.allocation.revision;
  edit(s, (d) => {
    update(d.allocation, n);
    Object.assign(d.allocation.plan, { revision: n, createdAt: s.now, summary });
  });
  const pin = snapshot(s);
  addEvent(s, 'Allocation draft', pin, summary, [before]);
  return validateAllocationPlan(s, s.draft.allocation);
}
export function setParent(s: Desk, id: string, minutes: number) {
  const row = s.draft.allocation.plan.slices.find((a) => a.id === id);
  if (!row || !validMinutes(minutes)) return deny('Use non-negative whole minutes.');
  if (minutes === row.minutes) return validateAllocationPlan(s, s.draft.allocation);
  return revise(s, 'Set ' + id + ' to ' + minutes + ' minutes', () => {
    row.minutes = minutes;
  });
}
export function setChild(s: Desk, key: string, minutes: number, level: GrowthCommitmentLevel) {
  const row = findChild(s.draft.allocation.plan, key);
  if (!row || !validMinutes(minutes) || (level === 'Defer' && minutes !== 0))
    return deny('Enter a non-negative allocation. Defer requires zero hours.');
  return revise(s, level + ' · ' + key + ' · ' + minutes + ' minutes', () => {
    row.minutes = minutes;
    row.requested = level;
  });
}
export function moveCapacity(
  s: Desk,
  from: string,
  to: string,
  minutes: number,
  confirmed: boolean,
) {
  const rows = s.draft.allocation.plan.slices,
    a = rows.find((x) => x.id === from),
    b = rows.find((x) => x.id === to);
  if (
    !a ||
    !b ||
    a === b ||
    !validMinutes(minutes) ||
    !minutes ||
    !confirmed ||
    a.minutes - used(a) < minutes
  )
    return deny('Confirm a transfer of unassigned hours between distinct theses.');
  return revise(s, 'Transfer ' + minutes + ' minutes from ' + from + ' to ' + to, () => {
    a.minutes -= minutes;
    b.minutes += minutes;
  });
}
export function configureCapacity(s: Desk, available: number, reserve: number) {
  const d = s.draft.allocation,
    e = d.envelope;
  if (
    !e ||
    !validMinutes(available) ||
    !validMinutes(reserve) ||
    reserve < Math.max(e.minimumReserveMinutes, currentPlan(s)?.reserveMinutes ?? 0)
  )
    return deny('Keep the protected reserve. Use non-negative capacity.');
  return revise(s, 'Scenario assumption · ' + available + ' minutes', (_, n) => {
    if (e.availableMinutes !== available) {
      e.availableMinutes = available;
      e.revision = n;
      e.createdAt = s.now;
      e.sourceKind = 'Scenario assumption';
      d.plan.envelope = ref(e);
    }
    d.plan.reserveMinutes = reserve;
  });
}
export function saveThesis(s: Desk, input: GrowthThesis, transfer: boolean) {
  const t = clone(input),
    d = s.draft.allocation,
    prior = d.theses.find((x) => x.id === t.id);
  if (
    !same(s, t) ||
    !t.title.trim() ||
    !t.opportunities.length ||
    new Set(t.opportunities).size !== t.opportunities.length ||
    t.opportunities.some((k) => !source(s, k))
  )
    return deny('Choose a title and distinct scoped opportunity references.');
  const old = prior && sliceFor(d.plan, ref(prior));
  if (t.archived && old?.minutes) return deny('Release all thesis hours before archiving.');
  if (old?.children.some((c) => c.minutes && !t.opportunities.includes(c.opportunity)))
    return deny('Reduce assigned child hours explicitly before removing a reference.');
  const others = d.theses.filter(
    (z) => z.id !== t.id && z.opportunities.some((k) => t.opportunities.includes(k)),
  );
  if (others.length && !transfer)
    return deny('Confirm moving overlapping references before saving.');
  if (
    others.some(
      (z) =>
        z.opportunities.every((k) => t.opportunities.includes(k)) ||
        sliceFor(d.plan, ref(z))!.children.some(
          (c) => c.minutes && t.opportunities.includes(c.opportunity),
        ),
    )
  )
    return deny('Keep one reference per thesis and clear transferred child hours first.');
  if (!prior) t.id = 'TH-' + String(++s.allocation.counter).padStart(3, '0');
  const save = revise(s, 'Thesis · ' + t.title, ({ plan, theses }, n) => {
    function update(next: GrowthThesis, original?: GrowthThesis) {
      const row = original && sliceFor(plan, ref(original));
      next.revision = n;
      next.createdAt = s.now;
      next.support = next.opportunities.flatMap((k) =>
        source(s, k)!.supportingEvidenceRefs.map((r) => r.entityId),
      );
      next.counter = next.opportunities.flatMap((k) =>
        source(s, k)!.counterEvidenceRefs.map((r) => r.entityId),
      );
      const children = next.opportunities.map(
        (opportunity) =>
          row?.children.find((c) => c.opportunity === opportunity) ?? {
            id: 'SUB-' + opportunity,
            opportunity,
            minutes: 0,
            requested: next.requested,
          },
      );
      if (original && row) {
        Object.assign(original, next);
        row.thesis = ref(next);
        row.children = children;
      } else {
        theses.push(next);
        plan.slices.push({ id: 'SL-' + next.id, minutes: 0, thesis: ref(next), children });
      }
    }
    for (const z of others)
      update(
        { ...z, opportunities: z.opportunities.filter((k) => !t.opportunities.includes(k)) },
        z,
      );
    plan.doctrine = t.doctrine = ref(doctrine(s));
    update(t, prior);
  });
  selectThesis(s, t);
  return save;
}
export const reassessmentActions = [
  'Continue',
  'Increase',
  'Reduce',
  'Revalidate',
  'Defer',
  'Release capacity',
  'Retire thesis',
] as const;
export function proposeReallocation(
  s: Desk,
  p: GrowthCommitmentProposal,
  action: (typeof reassessmentActions)[number],
  target: number,
) {
  const d = s.draft.allocation,
    t = d.theses.find((x) => x.opportunities.includes(p.opportunity));
  if (!t || !authorized(s).some((z) => ref(z) === ref(p)))
    return deny('No active approval for this reference.');
  const row = sliceFor(d.plan, ref(t))!,
    c = findChild(d.plan, p.opportunity)!;
  const retire = action === 'Retire thesis',
    release = action === 'Release capacity' || retire;
  if (retire && row.children.some((z) => z.id !== c.id && z.minutes))
    return deny('Release other child commitments before retiring the thesis.');
  const minutes =
    release || action === 'Defer' ? 0 : action === 'Continue' ? p.proposedTotalMinutes : target;
  if (
    !validMinutes(minutes) ||
    (action === 'Increase' && minutes <= p.proposedTotalMinutes) ||
    (action === 'Reduce' && (minutes >= p.proposedTotalMinutes || !minutes))
  )
    return deny('Enter a revised total consistent with the selected action.');
  selectThesis(s, t, p.opportunity);
  const v = revise(s, action + ' · ' + p.opportunity, (draft, n) => {
    if (retire) {
      row.minutes = 0;
      t.revision = n;
      t.archived = true;
      t.createdAt = s.now;
      row.thesis = ref(t);
    } else if (release) row.minutes -= c.minutes;
    c.minutes = minutes;
    c.requested = action === 'Revalidate' ? 'Validate' : minutes ? p.requested : 'Defer';
  });
  return v.ok ? yes('Draft only. Submit a new proposal to change approval.') : v;
}
export function saveBranch(s: Desk, title: string) {
  if (!title.trim()) return deny('Name this allocation revision.');
  return revise(s, title.trim(), () => {});
}
export function restoreBranch(s: Desk, pin: string) {
  const base = currentPlan(s),
    r = revision(s, pin);
  if (
    !r ||
    !same(s, r.plan) ||
    (r.plan.previous !== (base ? ref(base) : null) && pin !== (base && ref(base)))
  )
    return deny('Restore only from the current approved baseline or its drafts.');
  const out = revise(s, 'Branch from ' + pin, (d) => {
    Object.assign(d, clone(r));
    d.plan.previous = base ? ref(base) : null;
  });
  if (r.theses[0]) selectThesis(s, r.theses[0]);
  return out;
}
export function compareThesisRevisions(before: AllocationDraft, after: AllocationDraft) {
  return {
    theses: after.theses.filter((t) => !before.theses.some((o) => ref(o) === ref(t))).map(ref),
    envelope: before.plan.envelope !== after.plan.envelope,
    reserve: after.plan.reserveMinutes - before.plan.reserveMinutes,
  };
}
export function resetAllocation(s: Desk) {
  const base = currentPlan(s),
    r = base ? ref(base) : s.allocation.revisions[0] && ref(s.allocation.revisions[0].plan);
  return r ? restoreBranch(s, r) : yes('Already at the initial draft.');
}
