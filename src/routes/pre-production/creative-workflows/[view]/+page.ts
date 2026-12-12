import { error } from '@sveltejs/kit';
import { creativeWorkflowPages } from '$lib/creative-workflows/navigation';

export function entries() {
  return creativeWorkflowPages.map((p) => ({ view: p.id }));
}

export function load({ params }: { params: { view: string } }) {
  const match = creativeWorkflowPages.find((p) => p.id === params.view);
  if (!match) {
    error(404, 'Creative Workflows view not found');
  }
  return {
    viewId: match.id,
    viewLabel: match.label,
  };
}
