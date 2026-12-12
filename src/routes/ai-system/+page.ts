import { redirect } from '@sveltejs/kit';
import { AI_SYSTEM_DEFAULT_HREF } from '$lib/ai-system/navigation';

export function load() {
  redirect(307, AI_SYSTEM_DEFAULT_HREF);
}
