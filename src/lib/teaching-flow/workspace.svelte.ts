import type { Draft, FlowData } from './models';
import { copy, restoreDraft } from './domain';
import { createTeachingFixture } from './fixtures';
export function createTeachingWorkspace() {
  let data = $state.raw(createTeachingFixture()),
    past = $state.raw<Draft[]>([]),
    future = $state.raw<Draft[]>([]);
  const sessions = new Map<string, { data: FlowData; past: Draft[]; future: Draft[] }>();
  return {
    get data() {
      return data;
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    run(fn: (d: FlowData) => void) {
      const next = copy(data);
      fn(next);
      if (JSON.stringify(next.draft) !== JSON.stringify(data.draft)) {
        past = [...past.slice(-19), copy(data.draft)];
        future = [];
      }
      data = next;
    },
    undo() {
      if (!past.length) return;
      future = [copy(data.draft), ...future];
      const next = copy(data);
      restoreDraft(next, past.at(-1)!);
      past = past.slice(0, -1);
      data = next;
    },
    redo() {
      if (!future.length) return;
      past = [...past, copy(data.draft)];
      const next = copy(data);
      restoreDraft(next, future[0]);
      future = future.slice(1);
      data = next;
    },
    switch(key: string) {
      sessions.set(data.id, { data, past, future });
      const saved = sessions.get(key);
      data = saved?.data ?? createTeachingFixture(key);
      past = saved?.past ?? [];
      future = saved?.future ?? [];
    },
  };
}
