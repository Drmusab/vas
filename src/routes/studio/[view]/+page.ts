import { error } from '@sveltejs/kit';
import { studioPages } from '$lib/studio/navigation';

export function entries() {
  return studioPages.map((p) => ({ view: p.id }));
}

export function load({ params }: { params: { view: string } }) {
  const match = studioPages.find((p) => p.id === params.view);
  if (!match) {
    error(404, 'Studio view not found');
  }
  return {
    viewId: match.id,
    viewLabel: match.label,
  };
}
