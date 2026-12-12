import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

// These are Gate A UI mappings, not capability declarations from a skill manifest.
const workflowMappings = {
  'story-search-query-generator-skill': { phases: ['Plan'], capabilityTags: ['Query planning'] },
  'story-research-sprint-skill': { phases: ['Discover'], capabilityTags: ['Research sprint'] },
  'source-reliability-ranking-skill': {
    phases: ['Evaluate'],
    capabilityTags: ['Source reliability'],
  },
  'source-pack-builder-skill': { phases: ['Handoff'], capabilityTags: ['Evidence packaging'] },
  'deep-story-dossier-skill': { phases: ['Synthesize'], capabilityTags: ['Deep investigation'] },
  'contradiction-story-finder-skill': { phases: ['Verify'], capabilityTags: ['Claim challenge'] },
  'technical-timeline-investigator-skill': {
    phases: ['Discover'],
    capabilityTags: ['Chronological research'],
  },
  'historical-visual-evidence-finder-skill': {
    phases: ['Discover'],
    capabilityTags: ['Visual evidence'],
  },
  'research-to-script-skill': { phases: ['Handoff'], capabilityTags: ['Script bridge'] },
};

export function parseSkillsMap(markdown, sourcePath, sha256) {
  const total = (key) => {
    const value = markdown.match(new RegExp(`^${key}: (\\d+)$`, 'm'))?.[1];
    if (!value) throw new Error(`Missing registry frontmatter: ${key}`);
    return Number(value);
  };
  const generated = markdown.match(/^generated: (\d{4}-\d{2}-\d{2})\s*$/m)?.[1];
  if (!generated) throw new Error('The registry snapshot has no generated date.');
  const stages = [];
  const skills = [];
  let stage = '';
  let current;
  for (const line of markdown.split(/\r?\n/)) {
    const summary = line.match(/^\| ([^|]+) \| (\d+) \| [\d.]+% \| [\d.]+ \| (\d+) \| (\d+) \|$/);
    if (summary)
      stages.push({
        name: summary[1].trim(),
        skills: Number(summary[2]),
        scripts: Number(summary[3]),
        findings: Number(summary[4]),
      });
    const heading = line.match(/^### (.+) \((\d+)\)$/);
    if (heading) {
      stage = heading[1];
      current = undefined;
    }
    const row = line.match(
      /^- \[\[([^|]+)\|([^\]]+)\]\] — `([^`]+)` · quality `(\d+)` · scripts `(\d+)` · findings `(\d+)`$/,
    );
    if (row) {
      if (!stage) throw new Error('Skill row is missing its lifecycle stage.');
      const id = row[1].split('/').at(-2);
      if (!id || !row[1].endsWith('/SKILL')) throw new Error(`Invalid skill reference: ${row[1]}`);
      const mapping = workflowMappings[id] ?? { phases: [], capabilityTags: [] };
      current = {
        id,
        name: row[2],
        description: '',
        lifecycleStage: stage,
        registryStatus: row[3],
        quality: Number(row[4]),
        scriptCount: Number(row[5]),
        findingCount: Number(row[6]),
        scriptReferences: [],
        phases: mapping.phases,
        capabilityTags: mapping.capabilityTags,
        manifest: {
          skillId: id,
          version: null,
          runtime: null,
          inputSchema: null,
          outputSchema: null,
          requiredCapabilities: null,
          dependencies: null,
          timeoutMs: null,
          auditStatus: `${row[3]}; ${row[6]} historical registry findings (details not supplied)`,
          executableStatus: row[3] === 'needs-repair' ? 'blocked' : 'unverified',
        },
      };
      skills.push(current);
    }
    const description = line.match(/^ {2}> (.+)$/);
    if (current && description) current.description = description[1];
    const script = line.match(/^ {2}- \[\[([^|]+)\|[^\]]+\]\]$/);
    if (current && script) current.scriptReferences.push(script[1]);
  }
  const snapshot = {
    generated,
    sourcePath,
    sha256,
    totalSkills: total('skill-count'),
    totalScripts: total('script-file-count'),
    totalFindings: total('finding-count'),
    stages,
    skills,
  };
  if (
    skills.length !== snapshot.totalSkills ||
    new Set(skills.map((skill) => skill.id)).size !== skills.length
  ) {
    throw new Error('Registry skill count or unique identifiers do not match the snapshot.');
  }
  for (const skill of skills) {
    if (!skill.description || skill.scriptReferences.length !== skill.scriptCount)
      throw new Error(`Incomplete registry metadata: ${skill.id}`);
  }
  for (const entry of stages) {
    const members = skills.filter((skill) => skill.lifecycleStage === entry.name);
    if (
      members.length !== entry.skills ||
      members.reduce((sum, skill) => sum + skill.scriptCount, 0) !== entry.scripts ||
      members.reduce((sum, skill) => sum + skill.findingCount, 0) !== entry.findings
    ) {
      throw new Error(`Registry lifecycle totals do not match: ${entry.name}`);
    }
  }
  if (
    !stages.length ||
    skills.some((skill) => !stages.some((entry) => entry.name === skill.lifecycleStage)) ||
    skills.reduce((sum, skill) => sum + skill.scriptCount, 0) !== snapshot.totalScripts ||
    skills.reduce((sum, skill) => sum + skill.findingCount, 0) !== snapshot.totalFindings
  ) {
    throw new Error('Registry library totals do not match the parsed entries.');
  }
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sourcePath =
    process.argv[2] ?? 'C:/Users/Pro/Documents/the optmaztion/sicosial/Skills Map.md';
  const bytes = await readFile(sourcePath);
  const snapshot = parseSkillsMap(
    bytes.toString('utf8'),
    sourcePath,
    createHash('sha256').update(bytes).digest('hex'),
  );
  const output = fileURLToPath(
    new URL('../src/lib/ai-system/registry.generated.ts', import.meta.url),
  );
  await writeFile(
    output,
    `// Generated from the supplied Skills Map.md by verification/import-skills-map.mjs.\n// Historical metadata only. No listed scripts are imported or executed.\n// Workflow phase/capability tags are explicit Gate A UI mappings, not manifest claims.\nimport type { RegistrySnapshot, ResearchSkill } from '../research/models';\n\nexport const registrySnapshot: RegistrySnapshot = ${JSON.stringify(snapshot, null, 2)};\n\nexport const researchSkills: ResearchSkill[] = registrySnapshot.skills;\n`,
    'utf8',
  );
  console.log(
    JSON.stringify(
      {
        output,
        skills: snapshot.totalSkills,
        stages: snapshot.stages.length,
        scripts: snapshot.totalScripts,
        sha256: snapshot.sha256,
      },
      null,
      2,
    ),
  );
}
