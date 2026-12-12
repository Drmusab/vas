import { redirect } from '@sveltejs/kit';
export function load() {
  redirect(307, '/pre-production/production-plan/runway');
}
