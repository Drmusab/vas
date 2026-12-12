import { getContext, setContext } from 'svelte';
import { ReviewQueue } from './review.ts';
import { writable } from 'svelte/store';
import { retainedOwner } from './lifetime.svelte';
const key = Symbol('production-session');
export class ProductionSession {
  readonly reviews = new ReviewQueue();
  readonly workspaceLabel = writable('');
  readonly monitors = writable<(() => void)[]>([]);
  private owners = new Map<object, object>();
  private cleanups: (() => void)[] = [];
  owner<T extends object>(Owner: new () => T): T {
    return this.retain(() => new Owner(), Owner);
  }
  retain<T extends object>(create: () => T, key: object = create): T {
    let value = this.owners.get(key) as T | undefined;
    if (!value) {
      const owner = retainedOwner(create);
      value = owner.value;
      this.owners.set(key, value);
      this.cleanups.push(owner.dispose);
    }
    return value;
  }
  dispose() {
    for (const owner of this.owners.values())
      if ('destroy' in owner && typeof owner.destroy === 'function') owner.destroy();
    for (const cleanup of this.cleanups) cleanup();
  }
}
export function provideSession() {
  return setContext(key, new ProductionSession());
}
export function productionSession() {
  return getContext<ProductionSession>(key);
}
