import { redirect } from '@sveltejs/kit';
import { ANALYZE_DEFAULT_HREF } from '$lib/analyze/navigation';

export function load() {
  redirect(307, ANALYZE_DEFAULT_HREF);
}
