import { redirect } from '@sveltejs/kit';
import { CHANNELS_DEFAULT_HREF } from '$lib/channels/navigation';

export function load() {
  redirect(307, CHANNELS_DEFAULT_HREF);
}
