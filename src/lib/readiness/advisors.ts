import { researchSkills, registrySnapshot } from '../research/registry.generated';
import type { Row } from './models';
const mappings: Record<string, string> = {
  'video-editor-handoff-skill': 'handoff',
  'nle-project-setup-skill': 'setup',
  'story-asset-manifest': 'blueprint',
  'audio-watch-skill': 'audio',
  'story-audio-accessibility': 'access',
  'anxiety-safe-mode-skill': 'safety',
  'controversy-safe-skill': 'claim',
  'video-preflight-checklist-skill': 'qc',
  'export-qc-delivery-skill': 'qc',
};
export function advisors(rows: Row[]) {
  return Object.entries(mappings).flatMap(([id, rule]) => {
    const entry = researchSkills.find((s) =>
      [s.id, s.name].some((n) => n === id || n === id + '-skill'),
    );
    const row = rows.find((r) => r.rule.id === rule);
    if (!entry || !row) return [];
    return [
      {
        id: entry.id,
        name: entry.name,
        description: entry.description,
        entity: row.rule.entity,
        rule: row.rule.id,
        receipts: row.receiptIds,
        result:
          row.status === 'Passed'
            ? 'Inspect the linked ' + row.rule.module + ' reference.'
            : row.rule.fix,
      },
    ];
  });
}
export { registrySnapshot };
