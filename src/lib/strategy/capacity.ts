import { ref, result, type Desk } from './domain.ts';
import {
  cycleScope,
  inCycle,
  type AllocationDraft,
  type AllocationSlice,
  type StrategicAllocationPlan,
  type StrategicCapacityEnvelope,
} from './allocation.ts';

export const validMinutes = (n: number) => Number.isSafeInteger(n) && n >= 0;
export const hours = (n: number) => (Number.isFinite(n) ? Number((n / 60).toFixed(3)) : 0);
export const duration = (n: number) =>
  Number.isFinite(n)
    ? n % 60 === 0
      ? n / 60 + 'h'
      : (n < 0 ? '−' : '') + Math.floor(Math.abs(n) / 60) + 'h ' + (Math.abs(n) % 60) + 'm'
    : 'Unknown';
export const percent = (v: number | null) =>
  v === null ? '—' : Number((v * 100).toFixed(1)) + '%';
export const hoursToMinutes = (n: number) =>
  Number.isFinite(n) && n >= 0 && validMinutes(Math.round(n * 60)) ? Math.round(n * 60) : null;
export const currentPlan = (s: Desk) => s.allocation.approved.at(-1);
export const revision = (s: Desk, pin: string) =>
  s.allocation.revisions.find((r) => ref(r.plan) === pin);
export const used = (a: AllocationSlice) => a.children.reduce((sum, c) => sum + c.minutes, 0);
export const findSlice = (plan: StrategicAllocationPlan, id: string) =>
  plan.slices.find((x) => x.id === id);
export const sliceFor = (plan: StrategicAllocationPlan, thesis: string) =>
  plan.slices.find((x) => x.thesis === thesis);
export const findChild = (p: StrategicAllocationPlan | undefined, key: string) =>
  p?.slices.flatMap((x) => x.children).find((c) => c.opportunity === key);
export function validateSubAllocationTotals(a: AllocationSlice) {
  const issues: string[] = [];
  if (!validMinutes(a.minutes) || a.children.some((z) => !validMinutes(z.minutes)))
    issues.push(a.id + ' requires non-negative integer minutes.');
  if (used(a) > a.minutes)
    issues.push(a.id + ' children exceed the parent by ' + duration(used(a) - a.minutes) + '.');
  if (a.children.some((c) => c.requested === 'Defer' && c.minutes !== 0))
    issues.push('Deferred opportunities must have zero hours.');
  return result(issues);
}
export const calculateAllocatableHeadroom = (
  capacity: number,
  allocated: number,
  reserve: number,
) => capacity - allocated - reserve;
export function evaluateCapacityReserve(capacity: number, allocated: number, reserve: number) {
  const remaining = capacity - allocated,
    headroom = calculateAllocatableHeadroom(capacity, allocated, reserve);
  const deficit = Math.max(0, -headroom);
  return {
    remainingMinutes: remaining,
    allocatableHeadroomMinutes: headroom,
    reserveDeficitMinutes: deficit,
    protectedReserveMinutes: reserve,
    utilizationRatio:
      capacity > 0 && validMinutes(capacity) && validMinutes(allocated)
        ? allocated / capacity
        : null,
  };
}
export function calculateAllocationSummary(
  plan: StrategicAllocationPlan,
  env: StrategicCapacityEnvelope | null,
) {
  const issues = plan.slices.flatMap((s) => validateSubAllocationTotals(s).issues);
  const availableMinutes = env?.availableMinutes ?? 0,
    allocatedMinutes = plan.slices.reduce((a, b) => a + b.minutes, 0);
  if (!env?.sourceRef) issues.push('Production capacity reference unavailable.');
  if (env && (!inCycle(plan, env) || ref(env) !== plan.envelope || !inCycle(env, cycleScope)))
    issues.push('Capacity revision or dedicated pool does not match this cycle and channel.');
  if (
    ![
      availableMinutes,
      allocatedMinutes,
      plan.reserveMinutes,
      env?.minimumReserveMinutes ?? 0,
    ].every(validMinutes)
  )
    issues.push('Invalid capacity or reserve. Use whole non-negative minutes.');
  if (env && plan.reserveMinutes < env.minimumReserveMinutes)
    issues.push('Reserve below the protected minimum.');
  const reserve = evaluateCapacityReserve(availableMinutes, allocatedMinutes, plan.reserveMinutes);
  if (env && reserve.reserveDeficitMinutes)
    issues.push(
      'Protected reserve short by ' +
        duration(reserve.reserveDeficitMinutes) +
        '. Reduce an allocation or revise the proposal.',
    );
  const slices = plan.slices.flatMap((a) => [a.id, ...a.children.map((c) => c.id)]);
  if (
    new Set(slices).size !== slices.length ||
    new Set(plan.slices.map((a) => a.thesis)).size !== plan.slices.length
  )
    issues.push('Duplicate allocation identity.');
  const links = plan.slices.flatMap((a) => a.children.map((c) => c.opportunity));
  if (new Set(links).size !== links.length)
    issues.push('One opportunity appears under multiple theses.');
  const count =
    plan.slices.flatMap((a) => a.children).filter((c) => c.minutes > 0).length +
    (env?.existingRefs.length ?? 0);
  if (env && env.maximumConcurrent !== null && count > env.maximumConcurrent)
    issues.push('Concurrent commitment limit exceeded.');
  return {
    ...reserve,
    availableMinutes,
    allocatedMinutes,
    valid: !issues.length,
    ...result(issues),
    count,
    known: !!env?.sourceRef,
    allocationPlanRevisionRef: ref(plan),
  };
}
export function compareAllocationRevisions(
  before: StrategicAllocationPlan | undefined,
  after: StrategicAllocationPlan,
) {
  const ids = new Set([...(before?.slices ?? []), ...after.slices].map((a) => a.id));
  return [...ids].map((id) => {
    const old = before && findSlice(before, id),
      next = findSlice(after, id);
    const from = old?.minutes ?? 0,
      to = next?.minutes ?? 0;
    const children = [
      ...new Set([...(old?.children ?? []), ...(next?.children ?? [])].map((c) => c.opportunity)),
    ].map((key) => ({
      key,
      from: old?.children.find((c) => c.opportunity === key)?.minutes ?? 0,
      to: next?.children.find((c) => c.opportunity === key)?.minutes ?? 0,
    }));
    return { id, from, to, delta: to - from, children };
  });
}
export function validateAllocationPlan(s: Desk, d: AllocationDraft) {
  const { plan, envelope } = d,
    base = currentPlan(s);
  const summary = calculateAllocationSummary(plan, s.allocation.missingEnvelope ? null : envelope),
    issues = [...summary.issues];
  if (
    !inCycle(plan, cycleScope) ||
    plan.workspaceId !== s.workspaceId ||
    plan.channelRef !== s.channelRef
  )
    issues.push('Invalid plan scope.');
  if (
    envelope &&
    !(
      Date.parse(envelope.observedAt) <= Date.parse(s.now) &&
      Date.parse(s.now) < Date.parse(envelope.expiresAt)
    )
  )
    issues.push('Capacity envelope expired or unavailable.');
  if (plan.previous !== (base ? ref(base) : null))
    issues.push('Approved baseline changed. Rebase this draft.');
  if (base && plan.reserveMinutes < base.reserveMinutes)
    issues.push('A protected reserve reduction requires separate capacity review.');
  for (const t of d.theses) {
    const a = sliceFor(plan, ref(t));
    if (
      !a ||
      a.children.length !== t.opportunities.length ||
      t.opportunities.some((o) => !a.children.some((c) => c.opportunity === o)) ||
      (t.archived && a.minutes > 0)
    )
      issues.push(t.id + ' has stale or unassigned allocation links.');
  }
  if (plan.slices.length !== d.theses.length) issues.push('Orphaned allocation slice.');
  return result(issues);
}
