import { SeriesStore } from '../series/series.state.svelte';
import type { SeriesWorkspaceId } from '../series/context';
import type { ProductionSession } from './session';

class MedicalSeriesStore extends SeriesStore {
  constructor() {
    super('medical-media');
  }
}

class SeriesScope {
  active = $state<SeriesWorkspaceId>('vas-workspace');
  appliedQuery = '';
}

export function seriesSpaces(session: ProductionSession) {
  const scope = session.owner(SeriesScope);
  function find(id: string): SeriesStore {
    if (id === 'medical-media') return session.owner(MedicalSeriesStore);
    if (id === 'vas-workspace') return session.owner(SeriesStore);
    throw Error('Unknown Series workspace.');
  }
  return {
    get activeId(): SeriesWorkspaceId {
      return scope.active;
    },
    get current(): SeriesStore {
      return find(scope.active);
    },
    get appliedQuery(): string {
      return scope.appliedQuery;
    },
    set appliedQuery(value: string) {
      scope.appliedQuery = value;
    },
    find,
    open(id: SeriesWorkspaceId) {
      const store = find(id);
      scope.active = id;
      store.hydrate();
      return store;
    },
  };
}
