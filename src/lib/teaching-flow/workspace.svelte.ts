import type { Draft, FlowData } from './models';
import { copy, restoreDraft } from './domain';
import { createTeachingFixture } from './fixtures';
export type TeachingWorkspaceInit = {
  data: FlowData;
  scoped: true;
  readOnly?: boolean;
};
export function createTeachingWorkspace(init?: TeachingWorkspaceInit) {
  let data = $state.raw(init?.scoped ? copy(init.data) : createTeachingFixture()),
    past = $state.raw<Draft[]>([]),
    future = $state.raw<Draft[]>([]),
    readOnly = $state(Boolean(init?.readOnly));
  const scoped = Boolean(init?.scoped);
  const sessions = new Map<string, { data: FlowData; past: Draft[]; future: Draft[] }>();
  return {
    get scoped() {
      return scoped;
    },
    get readOnly() {
      return readOnly;
    },
    setReadOnly(locked: boolean) {
      readOnly = locked;
    },
    get data() {
      return data;
    },
    get canUndo() {
      return !readOnly && past.length > 0;
    },
    get canRedo() {
      return !readOnly && future.length > 0;
    },
    run(fn: (d: FlowData) => void) {
      if (readOnly)
        throw new Error('This project is read-only. Resume it in Project Overview before editing.');
      const next = copy(data);
      fn(next);
      if (JSON.stringify(next.draft) !== JSON.stringify(data.draft)) {
        past = [...past.slice(-19), copy(data.draft)];
        future = [];
      }
      data = next;
    },
    undo() {
      if (readOnly || !past.length) return;
      future = [copy(data.draft), ...future];
      const next = copy(data);
      restoreDraft(next, past.at(-1)!);
      past = past.slice(0, -1);
      data = next;
    },
    redo() {
      if (readOnly || !future.length) return;
      past = [...past, copy(data.draft)];
      const next = copy(data);
      restoreDraft(next, future[0]);
      future = future.slice(1);
      data = next;
    },
    switch(key: string) {
      if (scoped) return;
      sessions.set(data.id, { data, past, future });
      const saved = sessions.get(key);
      data = saved?.data ?? createTeachingFixture(key);
      past = saved?.past ?? [];
      future = saved?.future ?? [];
    },
  };
}
