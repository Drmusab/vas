import { redirect } from '@sveltejs/kit';
import { CREATIVE_WORKFLOWS_DEFAULT_HREF } from '$lib/creative-workflows/navigation';

export function load() {
  redirect(307, CREATIVE_WORKFLOWS_DEFAULT_HREF);
}
