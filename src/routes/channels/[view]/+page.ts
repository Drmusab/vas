import { error } from '@sveltejs/kit';
import { channelsPages } from '$lib/channels/navigation';

export function entries() {
  return channelsPages.map((p) => ({ view: p.id }));
}

export function load({ params }: { params: { view: string } }) {
  const match = channelsPages.find((p) => p.id === params.view);
  if (!match) {
    error(404, 'Channels view not found');
  }
  return {
    viewId: match.id,
    viewLabel: match.label,
  };
}
