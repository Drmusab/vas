import {
  byId,
  clone,
  saveSnapshot,
  uid,
  makeShot,
  blankSpec,
  baseRequirements,
  priority,
  executions,
  methods,
  type Plan,
  type Shot,
  type Method,
  type Source,
  type Snapshot,
  type Option,
} from './models.ts';
import { validateDependencies } from './validation.ts';

export function record(p: Plan, s: Shot, before: string, after: string, reason: string) {
  if (!reason.trim()) throw Error('Enter a decision rationale.');
  p.decisions.push({
    id: uid('DEC'),
    shot: s.id,
    revision: p.revision,
    shotRevision: s.revision,
    before,
    after,
    reason: reason.trim(),
    time: new Date().toISOString(),
    reviewer: 'Local editor',
  });
}
export function touch(p: Plan, s: Shot) {
  s.revision = p.revision;
  if (s.review !== 'Draft') s.review = 'Needs review';
}
export function nextNumber(p: Plan, scene: string) {
  const used = new Set(p.shots.filter((s) => s.scene === scene).map((s) => Number(s.number)));
  let i = 1;
  while (used.has(i)) i++;
  return String(i).padStart(2, '0');
}
export function create(p: Plan, scene: string, description: string, method: Method) {
  if (!p.scenes.some((s) => s.id === scene)) throw Error('Select a valid scene.');
  if (!description.trim() || !methods.includes(method))
    throw Error('Enter a description and choose an execution method.');
  const s = makeShot(uid('SH'), scene, nextNumber(p, scene), description, method, p.revision);
  p.shots.push(s);
  p.order.push(s.id);
  return s;
}
export function duplicate(p: Plan, id: string) {
  const original = byId(p, id),
    s = clone(original);
  s.id = uid('SH');
  s.number = nextNumber(p, s.scene);
  s.description += ' (copy)';
  s.revision = p.revision;
  s.review = 'Draft';
  s.execution = 'Not started';
  s.critical = false;
  s.why = '';
  p.shots.splice(p.shots.indexOf(original) + 1, 0, s);
  p.order.splice(p.order.indexOf(id) + 1, 0, s.id);
  return s;
}
export type Permit = { reason: string; confirmed: boolean };
export function guard(p: Plan, s: Shot, action: string, permit?: Permit) {
  if (!s.critical) return;
  if (!permit?.confirmed || !permit.reason.trim())
    throw Error('Review critical coverage impact and confirm with a rationale.');
  record(p, s, 'Critical protection', action, permit.reason);
}
export function remove(p: Plan, id: string, permit?: Permit) {
  const s = byId(p, id);
  guard(p, s, 'Removed critical shot', permit);
  p.shots = p.shots.filter((x) => x.id !== id);
  p.order = p.order.filter((x) => x !== id);
  for (const req of p.coverage) req.eligible = req.eligible.filter((x) => x !== id);
  for (const other of p.shots)
    if (other.depends.includes(id)) {
      other.depends = other.depends.filter((x) => x !== id);
      other.requirements.push({
        id: uid('REQ'),
        kind: 'Resource',
        label: 'Replace prerequisite ' + id,
        state: 'Missing',
      });
      touch(p, other);
    }
}
export function moveStory(p: Plan, id: string, before: string) {
  const s = byId(p, id),
    t = byId(p, before);
  if (s.id === t.id) return;
  if (s.scene !== t.scene) throw Error('Reorder within the same editorial scene.');
  const shots = p.shots.filter((x) => x.id !== id);
  shots.splice(shots.indexOf(t), 0, s);
  p.shots = shots;
}
export function nudge(p: Plan, id: string, delta: number) {
  const seq = p.shots.filter((s) => s.scene === byId(p, id).scene);
  const i = seq.findIndex((s) => s.id === id),
    target = seq[i + delta];
  if (!target) throw Error('Already at the boundary of this scene.');
  if (delta < 0) moveStory(p, id, target.id);
  else moveStory(p, target.id, id);
}
export function switchMethod(p: Plan, s: Shot, kind: Method, option?: Option) {
  if (!methods.includes(kind)) throw Error('Choose a supported method.');
  if (s.spec.kind === kind && !option) return;
  const saved: Option = {
    id: uid('ROUTE'),
    label: 'Previous ' + s.spec.kind + ' specification',
    effortMinutes: s.effortMinutes,
    spec: clone(s.spec),
    setup: s.setup,
    requirements: clone(s.requirements),
    assumption: 'Previously used on ' + s.revision,
    tradeoff: 'Recheck dependencies before restoring this route.',
  };
  s.options.push(saved);
  s.spec = option ? clone(option.spec) : blankSpec(kind);
  s.setup = option?.setup ?? '';
  s.effortMinutes = option?.effortMinutes ?? null;
  s.requirements = option ? clone(option.requirements) : baseRequirements(kind);
  s.preferred = option?.id ?? '';
  touch(p, s);
}
export type Bulk = {
  priority?: Shot['priority'];
  method?: Method;
  setup?: string;
  review?: boolean;
  tag?: string;
  removeTag?: boolean;
};
export function bulk(p: Plan, ids: string[], patch: Bulk, permit?: Permit) {
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('Select distinct shots.');
  const shots = ids.map((id) => byId(p, id));
  for (const s of shots) {
    if (patch.priority && priority.indexOf(patch.priority) > priority.indexOf(s.priority))
      guard(p, s, 'Lower priority to ' + patch.priority, permit);
    if (patch.method) switchMethod(p, s, patch.method);
    if (patch.priority) s.priority = patch.priority;
    if (patch.setup !== undefined) s.setup = patch.setup.trim();
    if (patch.tag?.trim()) {
      const tag = patch.tag.trim();
      s.tags = patch.removeTag ? s.tags.filter((v) => v !== tag) : [...new Set([...s.tags, tag])];
    }
    touch(p, s);
    if (patch.review) {
      record(p, s, s.review, 'In review', permit?.reason.trim() || 'Bulk review request');
      s.review = 'In review';
    }
  }
}
export function validateShot(p: Plan, s: Shot) {
  if (!s.description.trim() || !s.intent.trim())
    throw Error('A description and visual intent are required.');
  if (!Number.isFinite(s.ms) || s.ms < 250 || s.ms > 3600000)
    throw Error('Enter a screen duration from 0.25 to 3,600 seconds.');
  if (s.effortMinutes !== null && (!Number.isFinite(s.effortMinutes) || s.effortMinutes <= 0))
    throw Error('Enter a positive effort estimate or leave it empty.');
  if (
    !s.number.trim() ||
    p.shots.some((v) => v.id !== s.id && v.scene === s.scene && v.number === s.number)
  )
    throw Error('Use a unique shot number within this scene.');
}
export function executionReceipt(
  p: Plan,
  s: Shot,
  to: Shot['execution'],
  reason: string,
  permit?: Permit,
) {
  if (!executions.includes(to)) throw Error('Choose an execution state.');
  if (to === 'Cancelled') guard(p, s, 'Cancel critical shot', permit);
  record(p, s, s.execution, to, reason);
  s.execution = to;
}
export class Repository {
  plan: Plan;
  sources: Source[];
  past: Plan[] = [];
  future: Plan[] = [];
  snapshots: Snapshot[] = [];
  constructor(p: Plan, sources: Source[]) {
    this.plan = p;
    this.sources = sources;
  }
  commit(fn: (p: Plan) => void) {
    const old = this.plan,
      next = clone(old);
    next.revision = uid('SL');
    next.number++;
    next.parent = old.revision;
    fn(next);
    validateDependencies(next);
    const ids = next.shots.map((s) => s.id);
    if (
      new Set(ids).size !== ids.length ||
      next.order.length !== ids.length ||
      new Set(next.order).size !== ids.length ||
      next.order.some((id) => !ids.includes(id))
    )
      throw Error('Invalid shot identities or execution order.');
    const prior = new Map(old.shots.map((s) => [s.id, s]));
    next.shots = next.shots.map((s) => {
      const before = prior.get(s.id);
      return before && JSON.stringify(before) === JSON.stringify(s) ? before : s;
    });
    const oldReceipts = new Set(old.decisions.map((d) => d.id));
    const approvals = next.decisions.filter(
      (d) => !oldReceipts.has(d.id) && d.after === 'Approved' && d.revision === next.revision,
    );
    if (approvals.length)
      this.snapshots = [
        ...this.snapshots,
        saveSnapshot(next, this.sources, 'Approved ' + approvals.map((d) => d.shot).join(', ')),
      ];
    this.past = [...this.past.slice(-79), old];
    this.future = [];
    this.plan = next;
  }
  undo(redo = false) {
    const source = redo ? this.future : this.past;
    if (!source.length) return;
    const to = redo ? this.past : this.future;
    to.push(this.plan);
    this.plan = source.pop()!;
  }
}
