import {
  validatePair,
  type Snapshot,
  type Unit,
  type Conflict,
  type Resolution,
} from './models.ts';
export function ancestors(all: Snapshot[], s: Snapshot) {
  const seen = new Set<string>(),
    path = new Set<string>();
  function visit(v: Snapshot) {
    if (path.has(v.id)) throw Error('Revision ancestry contains a cycle.');
    if (seen.has(v.id)) return;
    path.add(v.id);
    for (const parent of v.parents) {
      const p = all.find(
        (x) => x.id === parent && x.project === s.project && x.workspaceId === s.workspaceId,
      );
      if (!p) throw Error('A declared parent is unavailable.');
      visit(p);
      seen.add(p.id);
    }
    path.delete(v.id);
  }
  visit(s);
  return seen;
}
export interface MergePatch {
  unit: string;
  field: string;
  base: string;
  a: string;
  b: string;
  value: string;
  origin: string;
}
export function mergeReview(
  all: Snapshot[],
  base: Snapshot,
  a: Snapshot,
  b: Snapshot,
  resolutions: Record<string, Resolution> = {},
) {
  validatePair(a, b);
  if (!ancestors(all, a).has(base.id) || !ancestors(all, b).has(base.id))
    throw Error('The selected base must be a declared ancestor of both branches.');
  const conflicts: Conflict[] = [],
    patches: MergePatch[] = [];
  function field(
    unit: string,
    key: string,
    old: string,
    first: string,
    second: string,
    type: string,
    force = false,
  ) {
    if (old === first && old === second && !force) return;
    const conflict = force || (first !== second && first !== old && second !== old);
    let value = first !== old ? first : second,
      origin = first === second ? 'Both branches' : first !== old ? 'Branch A' : 'Branch B';
    if (conflict) {
      const id = [base.id, a.id, b.id, unit, key].join('/'),
        c = { id, unit, field: key, base: old, a: first, b: second, type };
      conflicts.push(c);
      const r = resolutions[id];
      origin = r?.choice ?? 'Unresolved';
      value =
        r?.choice === 'Use A'
          ? first
          : r?.choice === 'Use B'
            ? second
            : r?.choice === 'Keep base'
              ? old
              : r?.choice === 'Manual draft'
                ? r.draft
                : '';
    }
    patches.push({ unit, field: key, base: old, a: first, b: second, value, origin });
  }
  const ids = (s: Snapshot) => new Set(s.units.map((u) => u.id));
  const oldIds = ids(base),
    aIds = ids(a),
    bIds = ids(b);
  const ranks = (s: Snapshot, include: (id: string) => boolean) =>
    new Map(s.units.filter((u) => include(u.id)).map((u, i) => [u.id, i + 1]));
  const shared = (id: string) => oldIds.has(id) && aIds.has(id) && bIds.has(id);
  const baseOrder = ranks(base, shared),
    aOrder = ranks(a, shared),
    bOrder = ranks(b, shared);
  // If one branch drops a unit, compare its surviving peers on the other branch.
  const oldA = ranks(base, (id) => aIds.has(id)),
    newA = ranks(a, (id) => oldIds.has(id));
  const oldB = ranks(base, (id) => bIds.has(id)),
    newB = ranks(b, (id) => oldIds.has(id));
  const payload = (u?: Unit) => (u ? JSON.stringify(u) : 'Absent');
  for (const id of new Set([...base.units, ...a.units, ...b.units].map((u) => u.id))) {
    const x = base.units.find((u) => u.id === id),
      y = a.units.find((u) => u.id === id),
      z = b.units.find((u) => u.id === id);
    if (!x || !y || !z) {
      const successors = (s: Snapshot) =>
          s.units
            .filter((u) => u.from.includes(id))
            .map((u) => u.id)
            .sort()
            .join(', '),
        sa = successors(a),
        sb = successors(b);
      if (x && sa && sb && sa !== sb) {
        field(id, 'successors', id, sa, sb, 'split-merge', true);
        continue;
      }
      field(
        id,
        'membership',
        payload(x),
        payload(y),
        payload(z),
        x ? 'delete-edit' : 'edit-edit',
        !!x &&
          ((!y && !!z && oldB.get(id) !== newB.get(id)) ||
            (!z && !!y && oldA.get(id) !== newA.get(id))),
      );
      continue;
    }
    for (const k of ['text', 'title', 'chapter', 'decision', 'requires', 'planned'] as const)
      field(id, k, String(x[k]), String(y[k]), String(z[k]), 'edit-edit');
    field(
      id,
      'order',
      String(baseOrder.get(id)),
      String(aOrder.get(id)),
      String(bOrder.get(id)),
      'move-move',
    );
    for (const slot of new Set([...x.refs, ...y.refs, ...z.refs].map((r) => r.id))) {
      const val = (u: Unit) => JSON.stringify(u.refs.find((r) => r.id === slot) ?? null);
      field(id, 'reference/' + slot, val(x), val(y), val(z), 'reference-conflict');
    }
  }
  for (const [branch, other] of [
    [a, b],
    [b, a],
  ])
    for (const u of branch.units)
      for (const ref of u.requires)
        if (
          base.units.some((v) => v.id === ref) &&
          !other.units.some((v) => v.id === ref) &&
          !base.units.find((v) => v.id === u.id)?.requires.includes(ref)
        )
          field(
            u.id,
            'dependency/' + ref,
            'Unlinked',
            branch === a ? 'Requires ' + ref : 'Target removed',
            branch === b ? 'Requires ' + ref : 'Target removed',
            'dependency-conflict',
            true,
          );
  field('Story', 'promise', base.promise, a.promise, b.promise, 'edit-edit');
  field('Story', 'payoff', base.payoff, a.payoff, b.payoff, 'reference-conflict');
  return { conflicts, patches };
}
