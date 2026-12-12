import type {
  Check,
  Dependency,
  Deferral,
  Draft,
  Lens,
  Misconception,
  Objective,
  Unit,
} from './models';
export type Editor =
  | { kind: 'unit'; value: Unit; sourceIds: string[] }
  | { kind: 'objective'; value: Objective; checkIds: string[] }
  | { kind: 'check'; value: Check }
  | { kind: 'misconception'; value: Misconception }
  | { kind: 'dependency'; value: Dependency; index: number }
  | { kind: 'deferral'; value: Deferral }
  | { kind: 'lens'; value: Lens };
export function editable(d: Draft, id: string) {
  const r = [...d.units, ...d.objectives, ...d.checks].find((r) => r.id === id);
  return !r || r.status === 'Draft' || r.status === 'Needs Review';
}
