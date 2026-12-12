import { error } from '@sveltejs/kit';
import { analyzePages } from '$lib/analyze/navigation';

export function entries() {
  return analyzePages.map((p) => ({ view: p.id }));
}

export function load({ params }: { params: { view: string } }) {
  const match = analyzePages.find((p) => p.id === params.view);
  if (!match) {
    error(404, 'Analyze view not found');
  }
  return {
    viewId: match.id,
    viewLabel: match.label,
  };
}
