import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import {
  NODE_DEFINITIONS,
  PARAMETER_SCHEMAS,
  SUBGRAPH_MANIFESTS,
  createCreativeWorkflowsFixtures,
  generateBenchmarkGraph,
} from '../src/lib/creative-workflows/fixtures.ts';
import {
  resolveCreativeSkillDescriptors,
  RUNTIME_CAPABILITY_DESCRIPTORS,
} from '../src/lib/creative-workflows/skills-adapters.ts';
import { validateGraph } from '../src/lib/creative-workflows/graph-validation.ts';

const fixtures = createCreativeWorkflowsFixtures();
const context = {
  definitions: NODE_DEFINITIONS,
  parameterSchemas: PARAMETER_SCHEMAS,
  subgraphs: SUBGRAPH_MANIFESTS,
  runtimes: RUNTIME_CAPABILITY_DESCRIPTORS,
  skills: resolveCreativeSkillDescriptors(),
  entities: fixtures.entities,
  temporalBindings: fixtures.temporalBindings,
  approvals: fixtures.approvals,
  policy: fixtures.policy,
};
console.log(process.version, process.platform, cpus()[0]?.model);
for (const count of [25, 100, 300]) {
  const { revision } = generateBenchmarkGraph(count, 'VAS', 'valley');
  const observations = [];
  for (let i = 0; i < 40; i++) {
    const start = performance.now();
    const result = validateGraph(revision, context);
    const elapsed = performance.now() - start;
    if (!result.summary.localSimulationEligible) throw Error('Invalid benchmark fixture');
    if (i >= 10) observations.push(elapsed);
  }
  observations.sort((a, b) => a - b);
  console.log(
    count,
    'nodes',
    revision.edges.length,
    'edges, median ms',
    ((observations[14] + observations[15]) / 2).toFixed(3),
  );
}
