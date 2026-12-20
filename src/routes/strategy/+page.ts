import { redirect } from '@sveltejs/kit';
export function load() {
  redirect(307, '/strategy/doctrine-positioning');
}
