import { ResearchStore } from '../research/research.state.svelte';
import { ideasResearchScope } from '../research/fixtures';
import type { ProductionSession } from './session';

class IdeasResearchStore extends ResearchStore {
  constructor() {
    super(ideasResearchScope.workspaceId);
  }
}
class ResearchScope {
  active = $state<'vas-workspace' | 'medical-media'>('vas-workspace');
}
export function researchSpaces(session: ProductionSession) {
  const scope = session.owner(ResearchScope);
  function find(id: string) {
    if (id === ideasResearchScope.workspaceId) return session.owner(IdeasResearchStore);
    if (id === 'vas-workspace') return session.owner(ResearchStore);
    throw Error('Unknown Research workspace.');
  }
  return {
    get current() {
      return find(scope.active);
    },
    find,
    open(id: string) {
      const store = find(id);
      scope.active =
        id === ideasResearchScope.workspaceId ? ideasResearchScope.workspaceId : 'vas-workspace';
      store.hydrate();
    },
  };
}
