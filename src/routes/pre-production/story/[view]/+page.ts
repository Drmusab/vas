import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// The six canonical views have concrete routes. Unknown child URLs still return 404.
export const prerender = false;
export const load: PageLoad = () => error(404, 'Unknown Story Intelligence page');
