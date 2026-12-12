import type { Writable } from 'svelte/store';

/** A connected owner's derived selectors must outlive the view that first requested them. */
export function retainedOwner<T extends object>(create: () => T) {
  if (typeof window === 'undefined') return { value: create(), dispose: () => {} };
  let value: T;
  const dispose = $effect.root(() => {
    value = create();
  });
  return { value: value!, dispose };
}
export function showWorkspace(store: Writable<string>, current: () => string) {
  $effect(() => {
    store.set(current());
    return () => store.set('');
  });
}
