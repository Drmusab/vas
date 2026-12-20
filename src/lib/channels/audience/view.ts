import type { Community, Interaction, Scope } from './domain.ts';
export const modes = [
  'Community Focus',
  'Native Signals',
  'Conversation Review',
  'Content Context',
  'Response Review',
  'Moderation Review',
  'Feedback Bridge',
  'Coverage & Reliability',
] as const;
export type Mode = (typeof modes)[number];
export type Panel = {
  scope: Scope;
  c: Community;
  i: Interaction;
  go: (mode: Mode) => void;
  flash: (s: string) => void;
};
export const platforms: Record<string, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  substack: 'Substack',
  x: 'X',
};
export const clock = (s: string) => s.slice(11, 16) + ' UTC';
export const minutes = (s: number | null) =>
  s === null ? '—' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
export const age = (ms: number) =>
  ms < 60000
    ? 'Just now'
    : ms < 3600000
      ? Math.floor(ms / 60000) + 'm ago'
      : Math.floor(ms / 3600000) + 'h ago';
