import { pathToFileURL } from 'node:url';
import { storyPages } from '../src/lib/data/story-navigation.ts';

// Run against npm run dev, or use npm run test:routes for a temporary server.
// These checks inspect HTTP route shells, not browser interactions.
const paths = [
  '/home',
  '/series-studio',
  '/series-studio/builder',
  '/series-studio/bible',
  '/series-studio/episodes',
  '/series-studio/arc-timeline',
  '/pre-production/ideas?view=board',
  '/pre-production/ideas?view=timeline',
  '/pre-production/ideas?view=clusters',
  '/pre-production/ideas?view=mutation',
  '/pre-production/ideas?view=vault',
  '/pre-production/research',
  '/pre-production/research/discovery',
  '/pre-production/research/news-desk',
  '/pre-production/research/sources-evidence',
  '/pre-production/research/skills',
  '/pre-production/research/runs',
  '/pre-production/research/synthesis',
  '/pre-production/research/vaults',
  '/pre-production/series-studio',
  '/pre-production/series-studio/builder',
  '/pre-production/series-studio/bible',
  '/pre-production/series-studio/episodes',
  '/pre-production/series-studio/arc-timeline',
  '/pre-production/transcript',
  '/pre-production/script',
  '/pre-production/storyboard',
  '/pre-production/shot-list',
  '/pre-production/production-plan/blueprint',
  '/pre-production/production-plan/runway',
  '/pre-production/production-plan/resources',
  '/pre-production/production-plan/readiness',
  '/pre-production/creative-workflows',
  '/pre-production/creative-workflows/library',
  '/pre-production/creative-workflows/editor',
  '/pre-production/creative-workflows/history',
  '/library',
  '/templates',
  '/media-intelligence',
  '/media-intelligence/semantic-search',
  '/media-intelligence/smart-collections',
  ...storyPages.map((view) => view.href),
  ...storyPages.flatMap((view) => view.legacyPaths),
  '/studio',
  '/studio/execution-hub',
  '/studio/creative-applications',
  '/studio/review-compare',
  '/studio/operations',
  '/analyze',
  '/analyze/overview',
  '/analyze/content-retention',
  '/analyze/audience',
  '/analyze/opportunities',
  '/analyze/experiments',
  '/analyze/learning',
  '/ai-system',
  '/ai-system/command-center',
  '/ai-system/agents',
  '/ai-system/skills-tools',
  '/ai-system/models',
  '/ai-system/providers',
  '/ai-system/context-memory',
  '/ai-system/governance',
  '/ai-system/runs-observability',
  '/ai-system/evolution-lab',
  '/calendar',
  '/channels',
  '/channels/overview',
  '/channels/connected-channels',
  '/channels/distribution',
  '/channels/publishing',
  '/channels/audience',
  '/channels/competitors',
  '/channels/operations',
  '/strategy',
  '/strategy/doctrine-positioning',
  '/strategy/growth-monetization',
  '/settings',
];

export async function runRoutesSmoke(port = Number(process.env.VAS_SMOKE_PORT ?? '5173')) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('VAS_SMOKE_PORT must be an integer from 1 to 65535.');
  }
  const results = await Promise.all(
    paths.map(async (path) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        signal: AbortSignal.timeout(30_000),
      }).catch((error) => {
        throw new Error(`${path}: HTTP request failed (${error.cause?.code ?? error.message}).`, {
          cause: error,
        });
      });
      const html = await response.text();
      const title = html.match(/<title>(.*?)<\/title>/)?.[1];
      if (
        response.status !== 200 ||
        !response.headers.get('content-type')?.includes('text/html') ||
        !title ||
        title.includes('Page not found') ||
        html.includes('Internal Error')
      ) {
        throw new Error(`${path}: ${response.status} ${title ?? 'Missing title'}`);
      }
      return { path, status: response.status, title };
    }),
  );
  console.log(
    JSON.stringify({ check: 'HTTP route shells', passed: results.length, results }, null, 2),
  );
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runRoutesSmoke();
}
