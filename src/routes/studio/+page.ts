import { redirect } from '@sveltejs/kit';
import { STUDIO_DEFAULT_HREF } from '$lib/studio/navigation';

export function load() {
  redirect(307, STUDIO_DEFAULT_HREF);
}
