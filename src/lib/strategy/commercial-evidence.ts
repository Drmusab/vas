import type { Desk } from './domain.ts';
import { controls } from './commercial.ts';
// Local read-only summaries. None of these samples change permissions or channel state.
export const samples = ['Open gaps', 'Reviewed sample', 'Restricted', 'Stale'] as const;
export function evidenceFor(s: Desk) {
  const key = s.economy.proof;
  return {
    ...controls,
    id: 'PACK-EVIDENCE v' + (samples.indexOf(key) + 1),
    model: 'RM-04 v1',
    validUntil: key === 'Stale' ? '2026-12-01' : '2027-01-01',
    title: key,
    accessible: key !== 'Restricted',
    reviewed: key === 'Reviewed sample',
    capacity: 42,
    source:
      key === 'Reviewed sample'
        ? 'Synthetic review of the workbook pilot, account, rights and support. Planning scope only.'
        : 'Questions about worked examples. No reviewed purchase or payout evidence.',
  };
}
