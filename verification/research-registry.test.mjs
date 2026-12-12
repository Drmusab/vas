import test from 'node:test';
import assert from 'node:assert/strict';
import { registrySnapshot, researchSkills } from '../src/lib/research/registry.generated.ts';
import { registrySnapshot as aiCatalog } from '../src/lib/ai-system/registry.generated.ts';
import { parseSkillsMap } from './import-skills-map.mjs';

test('the imported Skills Map preserves all 306 unique identifiers and 12 lifecycle stages', () => {
  assert.equal(registrySnapshot, aiCatalog);
  assert.equal(registrySnapshot.totalSkills, 306);
  assert.equal(researchSkills.length, 306);
  assert.equal(new Set(researchSkills.map((skill) => skill.id)).size, 306);
  assert.equal(registrySnapshot.stages.length, 12);
  assert.equal(registrySnapshot.generated, '2026-09-07');
  assert.equal(
    registrySnapshot.sha256,
    'efcde1634b7e644f0f522c54619617b0e4bf896d02dec3569da1182b46373b62',
  );
  assert.equal(
    researchSkills.reduce((sum, skill) => sum + skill.scriptReferences.length, 0),
    1932,
  );
  assert.equal(
    researchSkills.reduce((sum, skill) => sum + skill.findingCount, 0),
    274,
  );
});

test('Discovery Research metrics and needs-repair identity derive from the actual snapshot', () => {
  const discovery = researchSkills.filter((skill) => skill.lifecycleStage === 'Discovery Research');
  assert.equal(discovery.length, 91);
  assert.equal(
    discovery.reduce((sum, skill) => sum + skill.scriptCount, 0),
    658,
  );
  assert.equal(
    discovery.reduce((sum, skill) => sum + skill.findingCount, 0),
    103,
  );
  assert.equal(discovery.filter((skill) => skill.registryStatus === 'prototype').length, 90);
  assert.deepEqual(
    discovery.filter((skill) => skill.registryStatus === 'needs-repair').map((skill) => skill.id),
    ['funnel-builder-skill'],
  );
});

test('display aliases never replace canonical skill IDs, including IDs without the skill suffix', () => {
  const sourcePack = researchSkills.find((skill) => skill.id === 'source-pack-builder-skill');
  assert.equal(sourcePack?.name, 'source-pack-builder');
  assert.ok(researchSkills.some((skill) => skill.id === 'audience-avatar'));
  assert.equal(
    researchSkills.find((skill) => skill.id === 'historical-visual-evidence-finder-skill')
      ?.scriptCount,
    14,
  );
});

test('registry quality and script paths do not imply verified manifests or executable skills', () => {
  for (const skill of researchSkills) {
    assert.equal(skill.scriptReferences.length, skill.scriptCount, skill.id);
    assert.equal(skill.manifest.skillId, skill.id);
    assert.equal(skill.manifest.version, null);
    assert.equal(skill.manifest.runtime, null);
    assert.equal(skill.manifest.inputSchema, null);
    assert.equal(skill.manifest.outputSchema, null);
    assert.equal(skill.manifest.dependencies, null);
    assert.equal(skill.manifest.requiredCapabilities, null);
    assert.equal(skill.manifest.timeoutMs, null);
    assert.equal(
      skill.manifest.executableStatus,
      skill.registryStatus === 'needs-repair' ? 'blocked' : 'unverified',
    );
  }
  assert.deepEqual(
    new Set(researchSkills.flatMap((skill) => skill.phases)),
    new Set(['Plan', 'Discover', 'Evaluate', 'Verify', 'Synthesize', 'Handoff']),
  );
});

const smallMap = `---
generated: 2026-09-07
skill-count: 1
script-file-count: 1
finding-count: 0
---
| Stage | Skills | Share | Avg. quality | Scripts | Findings |
| Discovery Research | 1 | 100.0% | 100.0 | 1 | 0 |
### Discovery Research (1)
- [[example-skill/example-skill/SKILL|display-alias]] — \`prototype\` · quality \`100\` · scripts \`1\` · findings \`0\`
  > A supplied description, preserved as metadata.
  - [[example-skill/example-skill/scripts/example.py|example.py]]
`;

test('metadata importer preserves nested references and aliases without evaluating scripts', () => {
  const snapshot = parseSkillsMap(smallMap, 'fixture.md', 'fixture-hash');
  assert.equal(snapshot.skills[0].id, 'example-skill');
  assert.equal(snapshot.skills[0].name, 'display-alias');
  assert.deepEqual(snapshot.skills[0].scriptReferences, [
    'example-skill/example-skill/scripts/example.py',
  ]);
  assert.equal(snapshot.skills[0].manifest.runtime, null);
  assert.deepEqual(snapshot.skills[0].phases, []);
});

test('metadata importer rejects incomplete snapshots instead of inventing missing entries', () => {
  assert.throws(
    () =>
      parseSkillsMap(smallMap.replace('skill-count: 1', 'skill-count: 2'), 'fixture.md', 'hash'),
    /skill count/,
  );
  assert.throws(
    () =>
      parseSkillsMap(
        smallMap.replace('  - [[example-skill/example-skill/scripts/example.py|example.py]]', ''),
        'fixture.md',
        'hash',
      ),
    /Incomplete registry/,
  );
  assert.throws(
    () => parseSkillsMap(smallMap.replace('generated: 2026-09-07', ''), 'fixture.md', 'hash'),
    /generated date/,
  );
});
