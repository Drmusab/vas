import { error } from '@sveltejs/kit';
import { aiSystemPages } from '$lib/ai-system/navigation';

export function entries() {
  return aiSystemPages.map((p) => ({ view: p.id }));
}

export function load({ params }: { params: { view: string } }) {
  const match = aiSystemPages.find((p) => p.id === params.view);
  if (!match) {
    error(404, 'AI System view not found');
  }
  return {
    viewId: match.id,
    viewLabel: match.label,
  };
}
