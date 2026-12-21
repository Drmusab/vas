import test from 'node:test';
import assert from 'node:assert/strict';
import {
  navigation,
  flattenNavigation,
  defaultExpandedGroups,
  detectRouteScope,
  navigationForScope,
  isNavItemActive,
  isNavBranchActive,
  breadcrumbsForLocation,
  commandPaletteLinks,
  searchCommandDestinations,
  resolveCanonicalPathname,
} from '../src/lib/data/navigation.ts';
import {
  seriesPages,
  seriesPageForPath,
  legacySeriesPath,
  legacySeriesDestination,
  SERIES_CANONICAL_ROOT,
  SERIES_LEGACY_ROOT,
  SERIES_DEFAULT_HREF,
} from '../src/lib/data/series-navigation.ts';
import { createSeriesFixtures } from '../src/lib/series/fixtures.ts';
import { isStoredSeriesState } from '../src/lib/series/domain.ts';
import {
  resolveEpisodeProjectContext,
  standaloneProjectContext,
  buildEpisodeScriptHref,
  buildSeriesReturnHref,
  parseScriptSeriesContext,
} from '../src/lib/series/context.ts';
import { owners } from '../src/lib/types/production.ts';

test('3-scope navigation aligns Studio Hub, Analytics, Workspace Ideas Lab, and preserves Series Studio and Media', () => {
  assert.deepEqual(
    navigation.map((item) => item.label),
    [
      'Home',
      'Ideas Lab',
      'Series Studio',
      'Pre-Production',
      'Media',
      'Studio Hub',
      'Analytics',
      'AI System',
      'Calendar',
      'Channels',
      'Strategy',
      'Settings',
    ],
  );
  const ideas = navigation.find((item) => item.id === 'ideas')!;
  assert.equal(ideas.kind, 'group');
  assert.equal(ideas.scope, 'workspace');
  assert.equal(ideas.children!.length, 5);
  const series = navigation.find((item) => item.id === 'series')!;
  assert.equal(series.kind, 'group');
  assert.equal(series.scope, 'workspace');
  assert.deepEqual(
    series.children!.map((item) => [item.label, item.href]),
    [
      ['Series Builder', '/series-studio/builder'],
      ['Series Bible', '/series-studio/bible'],
      ['Episode Planner', '/series-studio/episodes'],
      ['Arc Timeline', '/series-studio/arc-timeline'],
    ],
  );
  const pre = navigation.find((item) => item.id === 'pre')!;
  assert.equal(pre.scope, 'project');
  assert.ok(!pre.children!.some((item) => item.id === 'series' || item.label === 'Series Studio'));
  assert.ok(!pre.children!.some((item) => item.id === 'ideas' || item.label === 'Ideas Lab'));
  const studio = navigation.find((item) => item.id === 'studio')!;
  assert.equal(studio.kind, 'group');
  assert.equal(studio.scope, 'project');
  assert.deepEqual(studio.aliases, ['Studio', 'Execution Hub']);
  assert.deepEqual(
    studio.children!.map((item) => [item.label, item.href]),
    [
      ['Scene Execution', '/studio/execution-hub'],
      ['Creative Applications', '/studio/creative-applications'],
      ['Review & Compare', '/studio/review-compare'],
      ['Operations', '/studio/operations'],
    ],
  );
  const analyze = navigation.find((item) => item.id === 'analyze')!;
  assert.equal(analyze.kind, 'group');
  assert.equal(analyze.scope, 'workspace');
  assert.deepEqual(analyze.aliases, ['Analyze', 'Performance']);
  assert.deepEqual(
    analyze.children!.map((item) => [item.label, item.href]),
    [
      ['Overview', '/analyze/overview'],
      ['Content & Retention', '/analyze/content-retention'],
      ['Audience', '/analyze/audience'],
      ['Opportunities', '/analyze/opportunities'],
      ['Experiments', '/analyze/experiments'],
      ['Learning', '/analyze/learning'],
    ],
  );
  const aiSystem = navigation.find((item) => item.id === 'ai-system')!;
  assert.equal(aiSystem.kind, 'group');
  assert.deepEqual(
    aiSystem.children!.map((item) => [item.label, item.href]),
    [
      ['Command Center', '/ai-system/command-center'],
      ['Agents', '/ai-system/agents'],
      ['Skills & Tools', '/ai-system/skills-tools'],
      ['Models', '/ai-system/models'],
      ['Providers', '/ai-system/providers'],
      ['Context & Memory', '/ai-system/context-memory'],
      ['Governance', '/ai-system/governance'],
      ['Runs & Observability', '/ai-system/runs-observability'],
      ['Evolution Lab', '/ai-system/evolution-lab'],
    ],
  );
  const channels = navigation.find((item) => item.id === 'channels')!;
  assert.equal(channels.kind, 'group');
  assert.deepEqual(
    channels.children!.map((item) => [item.label, item.href]),
    [
      ['Overview', '/channels/overview'],
      ['Connected Channels', '/channels/connected-channels'],
      ['Distribution', '/channels/distribution'],
      ['Publishing', '/channels/publishing'],
      ['Audience', '/channels/audience'],
      ['Competitors', '/channels/competitors'],
      ['Operations', '/channels/operations'],
    ],
  );
});

test('V7 Media group organizes Library and Media Intelligence without merging routes or ownership', () => {
  const media = navigation.find((item) => item.id === 'media')!;
  assert.equal(media.kind, 'group');
  assert.equal(media.href, undefined);
  assert.deepEqual(
    media.children!.map((item) => item.label),
    ['Library', 'Media Intelligence', 'Templates'],
  );
  const library = media.children![0];
  assert.equal(library.kind, 'route');
  assert.equal(library.href, '/library');

  const mediaIntelligence = media.children![1];
  assert.equal(mediaIntelligence.kind, 'group');
  assert.equal(mediaIntelligence.id, 'media-intelligence');
  assert.deepEqual(
    mediaIntelligence.children!.map((item) => [item.label, item.href]),
    [
      ['Semantic Search', '/media-intelligence/semantic-search'],
      ['Smart Collections', '/media-intelligence/smart-collections'],
    ],
  );
  const templates = media.children![2];
  assert.equal(templates.kind, 'route');
  assert.equal(templates.href, '/templates');
  assert.ok(
    !flattenNavigation([media]).some(
      (item) => item.label === 'Story Intelligence' || item.href?.includes('/story/'),
    ),
  );
  assert.equal(owners.asset, 'Library');
  assert.equal(owners.episode, 'Series Studio');
});

test('Project Pre-Production preserves Research Lab, Transcript, 6 Story views, Script, Storyboard, Shot List, 3 Production Plan views and 3 Creative Workflows views', () => {
  const pre = navigation.find((item) => item.id === 'pre')!.children!;
  assert.deepEqual(
    pre.map((item) => item.label),
    [
      'Research Lab',
      'Transcript',
      'Story Intelligence',
      'Script',
      'Storyboard',
      'Shot List',
      'Production Plan',
      'Creative Workflows',
    ],
  );
  const research = pre.find((item) => item.id === 'research')!;
  assert.equal(research.children!.length, 7);
  const story = pre.find((item) => item.id === 'story')!;
  assert.equal(story.children!.length, 6);
  const production = pre.find((item) => item.id === 'production')!;
  assert.deepEqual(
    production.children!.map((item) => item.label),
    ['Blueprint', 'Runway', 'Readiness'],
  );
  const creativeWorkflows = pre.find((item) => item.id === 'creative-workflows')!;
  assert.deepEqual(
    creativeWorkflows.children!.map((item) => [item.label, item.href]),
    [
      ['Workflow Library', '/pre-production/creative-workflows/library'],
      ['Graph Editor', '/pre-production/creative-workflows/editor'],
      ['Execution History', '/pre-production/creative-workflows/history'],
    ],
  );
  assert.ok(!flattenNavigation(navigation).some((item) => item.label === 'Resources'));
  assert.deepEqual(defaultExpandedGroups(), { pre: true, ideas: true });
});

test('V7 breadcrumbs and active states reflect relocated Series Studio, Media group and Pre-Production', () => {
  const cases: [string, string, string[]][] = [
    ['/series-studio/builder', 'board', ['Workspace', 'Series Studio', 'Series Builder']],
    ['/series-studio/episodes', 'board', ['Workspace', 'Series Studio', 'Episode Planner']],
    [
      '/pre-production/series-studio/arc-timeline',
      'board',
      ['Workspace', 'Series Studio', 'Arc Timeline'],
    ],
    ['/library', 'board', ['Workspace', 'Media', 'Library']],
    ['/templates', 'board', ['Workspace', 'Media', 'Templates']],
    [
      '/media-intelligence/semantic-search',
      'board',
      ['Workspace', 'Media', 'Media Intelligence', 'Semantic Search'],
    ],
    [
      '/media-intelligence/smart-collections',
      'board',
      ['Workspace', 'Media', 'Media Intelligence', 'Smart Collections'],
    ],
    [
      '/pre-production/story/narrative-structure',
      'board',
      ['Workspace', 'Pre-Production', 'Story Intelligence', 'Narrative Structure'],
    ],
    [
      '/pre-production/production-plan/runway',
      'board',
      ['Workspace', 'Pre-Production', 'Production Plan', 'Runway'],
    ],
    [
      '/pre-production/creative-workflows/library',
      'board',
      ['Workspace', 'Pre-Production', 'Creative Workflows', 'Workflow Library'],
    ],
    [
      '/pre-production/creative-workflows/editor',
      'board',
      ['Workspace', 'Pre-Production', 'Creative Workflows', 'Graph Editor'],
    ],
    [
      '/pre-production/creative-workflows/history',
      'board',
      ['Workspace', 'Pre-Production', 'Creative Workflows', 'Execution History'],
    ],
    ['/pre-production/ideas', 'timeline', ['Workspace', 'Ideas Lab', 'Timeline']],
    ['/studio', 'board', ['Workspace', 'Studio Hub', 'Scene Execution']],
    ['/studio/execution-hub', 'board', ['Workspace', 'Studio Hub', 'Scene Execution']],
    [
      '/studio/creative-applications',
      'board',
      ['Workspace', 'Studio Hub', 'Creative Applications'],
    ],
    ['/studio/review-compare', 'board', ['Workspace', 'Studio Hub', 'Review & Compare']],
    ['/studio/operations', 'board', ['Workspace', 'Studio Hub', 'Operations']],
    ['/analyze', 'board', ['Workspace', 'Analytics', 'Overview']],
    ['/analyze/overview', 'board', ['Workspace', 'Analytics', 'Overview']],
    ['/analyze/content-retention', 'board', ['Workspace', 'Analytics', 'Content & Retention']],
    ['/analyze/audience', 'board', ['Workspace', 'Analytics', 'Audience']],
    ['/analyze/opportunities', 'board', ['Workspace', 'Analytics', 'Opportunities']],
    ['/analyze/experiments', 'board', ['Workspace', 'Analytics', 'Experiments']],
    ['/analyze/learning', 'board', ['Workspace', 'Analytics', 'Learning']],
    ['/ai-system', 'board', ['Workspace', 'AI System', 'Command Center']],
    ['/ai-system/command-center', 'board', ['Workspace', 'AI System', 'Command Center']],
    ['/ai-system/agents', 'board', ['Workspace', 'AI System', 'Agents']],
    ['/ai-system/skills-tools', 'board', ['Workspace', 'AI System', 'Skills & Tools']],
    ['/ai-system/models', 'board', ['Workspace', 'AI System', 'Models']],
    ['/ai-system/providers', 'board', ['Workspace', 'AI System', 'Providers']],
    ['/ai-system/context-memory', 'board', ['Workspace', 'AI System', 'Context & Memory']],
    ['/ai-system/governance', 'board', ['Workspace', 'AI System', 'Governance']],
    ['/ai-system/runs-observability', 'board', ['Workspace', 'AI System', 'Runs & Observability']],
    ['/ai-system/evolution-lab', 'board', ['Workspace', 'AI System', 'Evolution Lab']],
    ['/channels', 'board', ['Workspace', 'Channels', 'Overview']],
    ['/channels/overview', 'board', ['Workspace', 'Channels', 'Overview']],
    ['/channels/connected-channels', 'board', ['Workspace', 'Channels', 'Connected Channels']],
    ['/channels/distribution', 'board', ['Workspace', 'Channels', 'Distribution']],
    ['/channels/publishing', 'board', ['Workspace', 'Channels', 'Publishing']],
    ['/channels/audience', 'board', ['Workspace', 'Channels', 'Audience']],
    ['/channels/competitors', 'board', ['Workspace', 'Channels', 'Competitors']],
    ['/channels/operations', 'board', ['Workspace', 'Channels', 'Operations']],
  ];
  for (const [pathname, view, expected] of cases) {
    const crumbs = breadcrumbsForLocation(pathname, view);
    assert.deepEqual(
      crumbs.map((c) => c.label),
      expected,
    );
    assert.equal(crumbs.at(-1)!.current, true);
    assert.ok(crumbs.slice(0, -1).every((c) => !c.current));
  }

  const media = navigation.find((item) => item.id === 'media')!;
  const series = navigation.find((item) => item.id === 'series')!;
  const pre = navigation.find((item) => item.id === 'pre')!;
  assert.equal(isNavBranchActive(media, '/library'), true);
  assert.equal(isNavBranchActive(media, '/media-intelligence/semantic-search'), true);
  assert.equal(isNavBranchActive(series, '/series-studio/episodes'), true);
  assert.equal(isNavBranchActive(pre, '/series-studio/episodes'), false);
  assert.equal(
    isNavItemActive(
      series.children!.find((c) => c.label === 'Episode Planner')!,
      '/pre-production/series-studio/episodes',
    ),
    true,
  );
  assert.equal(
    resolveCanonicalPathname('/pre-production/research/news-desk'),
    '/pre-production/research/discovery',
  );
});

test('Command palette preserves all 67 canonical destinations and supports alias-aware search', () => {
  const hrefs = commandPaletteLinks.map((item) => item.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.equal(hrefs.length, 67);
  for (const expected of [
    '/home',
    '/series-studio/builder',
    '/series-studio/bible',
    '/series-studio/episodes',
    '/series-studio/arc-timeline',
    '/library',
    '/templates',
    '/media-intelligence/semantic-search',
    '/media-intelligence/smart-collections',
    '/pre-production/story/narrative-structure',
    '/pre-production/production-plan/blueprint',
    '/pre-production/production-plan/runway',
    '/pre-production/production-plan/readiness',
    '/pre-production/creative-workflows/library',
    '/pre-production/creative-workflows/editor',
    '/pre-production/creative-workflows/history',
    '/studio/execution-hub',
    '/studio/creative-applications',
    '/studio/review-compare',
    '/studio/operations',
    '/analyze/overview',
    '/analyze/content-retention',
    '/analyze/audience',
    '/analyze/opportunities',
    '/analyze/experiments',
    '/analyze/learning',
    '/ai-system/command-center',
    '/ai-system/agents',
    '/ai-system/skills-tools',
    '/ai-system/models',
    '/ai-system/providers',
    '/ai-system/context-memory',
    '/ai-system/governance',
    '/ai-system/runs-observability',
    '/ai-system/evolution-lab',
    '/channels/overview',
    '/channels/connected-channels',
    '/channels/distribution',
    '/channels/publishing',
    '/channels/audience',
    '/channels/competitors',
    '/channels/operations',
  ]) {
    assert.ok(hrefs.includes(expected), `Expected command palette route: ${expected}`);
  }
  assert.ok(!hrefs.some((href) => href.startsWith('/pre-production/series-studio')));

  assert.deepEqual(
    searchCommandDestinations('Library').map((item) => item.href),
    ['/library'],
  );
  assert.deepEqual(
    searchCommandDestinations('Episode Planner').map((item) => item.href),
    ['/series-studio/episodes'],
  );
  assert.equal(
    searchCommandDestinations('Analyze').filter((item) => item.href.startsWith('/analyze/')).length,
    6,
  );
  assert.equal(
    searchCommandDestinations('Analytics').filter((item) => item.href.startsWith('/analyze/'))
      .length,
    6,
  );
  assert.equal(
    searchCommandDestinations('Studio Hub').filter((item) => item.href.startsWith('/studio/'))
      .length,
    4,
  );
  assert.ok(
    searchCommandDestinations('Execution Hub').some(
      (item) => item.href === '/studio/execution-hub',
    ),
  );
  assert.ok(
    searchCommandDestinations('Studio').some((item) => item.href === '/studio/execution-hub'),
  );
});

test('3-scope projection derives Global, Workspace, and Project menus cleanly with preserved identity', () => {
  assert.equal(detectRouteScope('/home'), 'global');
  assert.equal(detectRouteScope('/calendar'), 'global');
  assert.equal(detectRouteScope('/ai-system/command-center'), 'global');
  assert.equal(detectRouteScope('/settings'), 'global');
  assert.equal(detectRouteScope('/home', '?workspace=history-atlas'), 'workspace');
  assert.equal(detectRouteScope('/series-studio/builder'), 'workspace');
  assert.equal(detectRouteScope('/pre-production/ideas'), 'workspace');
  assert.equal(detectRouteScope('/analyze/overview'), 'workspace');
  assert.equal(detectRouteScope('/channels/overview'), 'workspace');
  assert.equal(
    detectRouteScope('/home', '?workspace=history-atlas&project=medieval-trade-maps'),
    'project',
  );
  assert.equal(detectRouteScope('/studio/execution-hub'), 'project');
  assert.equal(detectRouteScope('/pre-production/production-plan/runway'), 'project');
  assert.equal(
    detectRouteScope(
      '/channels/publishing',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ),
    'project',
  );
  assert.equal(
    detectRouteScope('/analyze/overview', '?workspace=history-atlas&project=medieval-trade-maps'),
    'project',
  );

  const globalNav = navigationForScope('global', {
    workspaces: [{ workspaceId: 'history-atlas', name: 'History' }],
    archivedCount: 2,
  });
  assert.deepEqual(
    globalNav.map((item) => item.label),
    ['Home', 'Workspaces', 'News', 'Calendar', 'AI System', 'Settings'],
  );
  const wsGroup = globalNav.find((item) => item.id === 'workspaces')!;
  assert.ok(wsGroup.children!.some((item) => item.href === '/home?workspace=history-atlas'));
  assert.ok(wsGroup.children!.some((item) => item.href === '/home?view=archive'));

  const workspaceNav = navigationForScope('workspace', { activeWorkspaceId: 'history-atlas' });
  assert.deepEqual(
    workspaceNav.map((item) => item.label),
    [
      'Overview',
      'Projects',
      'Ideas Lab',
      'Series Studio',
      'Media',
      'Calendar',
      'Channels',
      'Analytics',
      'Strategy',
      'AI System',
      'Settings',
    ],
  );
  assert.equal(workspaceNav[0].href, '/home?workspace=history-atlas');
  assert.equal(workspaceNav[1].href, '/home?workspace=history-atlas&view=projects');
  assert.equal(
    workspaceNav.find((item) => item.label === 'Calendar')?.href,
    '/home?workspace=history-atlas&view=agenda',
  );

  const boundProjectNav = navigationForScope('project', {
    activeWorkspaceId: 'history-atlas',
    activeProjectId: 'medieval-trade-maps',
    currentPathname: '/home',
  });
  assert.deepEqual(
    boundProjectNav.map((item) => item.label),
    ['Project Overview', 'Pre-Production', 'Studio Hub', 'Review', 'Publishing', 'Performance'],
  );
  assert.equal(
    boundProjectNav[0].href,
    '/home?workspace=history-atlas&project=medieval-trade-maps',
  );
  const preGroup = boundProjectNav.find((item) => item.id === 'pre')!;
  assert.equal(
    preGroup.children!.find((item) => item.label === 'Script')?.href,
    '/home?workspace=history-atlas&project=medieval-trade-maps&view=script',
  );
  const studioGroup = boundProjectNav.find((item) => item.id === 'studio')!;
  assert.ok(
    studioGroup.children!.some((item) =>
      item.href?.startsWith('/pre-production/creative-workflows/library'),
    ),
  );
  assert.equal(
    boundProjectNav.find((item) => item.label === 'Review')?.href,
    '/studio/review-compare?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(
    boundProjectNav.find((item) => item.label === 'Publishing')?.href,
    '/channels/publishing?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(
    boundProjectNav.find((item) => item.label === 'Performance')?.href,
    '/analyze/overview?workspace=history-atlas&project=medieval-trade-maps',
  );

  // Unbound direct visit to /studio/execution-hub keeps strictly 4 /studio/* sidebar links
  const unboundStudioNav = navigationForScope('project', {
    currentPathname: '/studio/execution-hub',
  });
  const studioLinks = flattenNavigation(unboundStudioNav).filter((item) =>
    item.href?.startsWith('/studio/'),
  );
  assert.equal(studioLinks.length, 4);
});

test('Legacy Series Studio URLs redirect once with full query and hash preservation and no loops', () => {
  assert.equal(legacySeriesPath(SERIES_LEGACY_ROOT), SERIES_DEFAULT_HREF);
  assert.equal(legacySeriesPath(`${SERIES_LEGACY_ROOT}/`), SERIES_DEFAULT_HREF);
  assert.equal(
    legacySeriesDestination(
      new URL(
        `${SERIES_LEGACY_ROOT}?workspace=vas-workspace&series=apollo&tag=a&tag=b&q=%D8%B9%D8%B1%D8%A8%D9%8A#plan`,
        'http://localhost',
      ),
    ),
    `${SERIES_DEFAULT_HREF}?workspace=vas-workspace&series=apollo&tag=a&tag=b&q=%D8%B9%D8%B1%D8%A8%D9%8A#plan`,
  );
  for (const view of seriesPages) {
    assert.equal(seriesPageForPath(view.href)?.id, view.id);
    assert.equal(legacySeriesPath(view.href), undefined);
    assert.equal(legacySeriesPath(`${view.href}/`), undefined);
    for (const oldPath of view.legacyPaths) {
      const url = new URL(
        `${oldPath}?workspace=vas-workspace&series=vsa&episode=vsa-s1-e02#continuity`,
        'http://localhost',
      );
      const target = legacySeriesDestination(url)!;
      assert.equal(target, `${view.href}${url.search}${url.hash}`);
      assert.equal(legacySeriesDestination(new URL(target, 'http://localhost')), undefined);
      assert.equal(
        legacySeriesDestination({ pathname: `${oldPath}/`, search: '?new=1', hash: '#draft' }),
        `${view.href}?new=1#draft`,
      );
      assert.equal(
        legacySeriesDestination({
          pathname: oldPath,
          search: '?new&tag=alpha&tag=beta&label=hello%20world',
          hash: '#section-2',
        }),
        `${view.href}?new&tag=alpha&tag=beta&label=hello%20world#section-2`,
      );
    }
  }
  for (const unknown of [
    SERIES_CANONICAL_ROOT,
    '/pre-production/series-studio/not-a-view',
    '/series-studio/not-a-view',
    '/library',
    '//example.com/series-studio/builder',
  ]) {
    assert.equal(legacySeriesPath(unknown), undefined);
  }
});

test('Workspace context isolation separates Series Studio data across workspaces and preserves standalone projects', () => {
  const workspaceA = createSeriesFixtures('vas-workspace');
  const workspaceB = createSeriesFixtures('medical-media');
  assert.equal(isStoredSeriesState(workspaceA), true);
  assert.equal(isStoredSeriesState(workspaceB), true);
  assert.equal(workspaceA.workspace.id, 'vas-workspace');
  assert.equal(workspaceB.workspace.id, 'medical-media');

  const seriesIdsA = new Set(workspaceA.series.map((s) => s.id));
  const seriesIdsB = new Set(workspaceB.series.map((s) => s.id));
  assert.ok(seriesIdsA.has('vsa'));
  assert.ok(seriesIdsB.has('ct-series'));
  assert.ok([...seriesIdsA].every((id) => !seriesIdsB.has(id)));
  assert.ok(workspaceA.series.every((s) => s.workspaceId === 'vas-workspace'));
  assert.ok(workspaceB.series.every((s) => s.workspaceId === 'medical-media'));

  const linked = resolveEpisodeProjectContext(workspaceA, 'vsa-s1-e02')!;
  assert.deepEqual(linked, {
    projectId: 'vsa',
    workspaceId: 'vas-workspace',
    seriesId: 'vsa',
    seasonId: 'vsa-season1',
    episodeId: 'vsa-s1-e02',
  });
  const scriptUrl = new URL(buildEpisodeScriptHref(linked), 'http://localhost');
  assert.equal(scriptUrl.pathname, '/pre-production/script');
  const parsed = parseScriptSeriesContext(scriptUrl.searchParams);
  assert.equal(parsed.status, 'valid');
  assert.deepEqual(parsed.context, linked);

  const returnUrl = new URL(buildSeriesReturnHref(linked), 'http://localhost');
  assert.equal(returnUrl.pathname, '/series-studio/episodes');
  assert.equal(returnUrl.searchParams.get('workspace'), 'vas-workspace');
  assert.equal(returnUrl.searchParams.get('episode'), 'vsa-s1-e02');

  // Episodes without a linked Script project fixture do not silently resolve to another project
  assert.equal(resolveEpisodeProjectContext(workspaceA, 'apollo-s1-e01'), undefined);
  assert.equal(resolveEpisodeProjectContext(workspaceB, 'ct-series-s1-e01'), undefined);

  // Standalone projects remain supported with null series/season/episode references
  const standalone = standaloneProjectContext('valley')!;
  assert.deepEqual(standalone, {
    projectId: 'valley',
    workspaceId: 'VAS',
    seriesId: null,
    seasonId: null,
    episodeId: null,
  });

  // Missing workspace IDs or mismatched context are safely rejected
  assert.equal(parseScriptSeriesContext(new URLSearchParams('project=vsa')).status, 'invalid');
  assert.equal(
    parseScriptSeriesContext(new URLSearchParams('workspace=medical-media&project=vsa')).status,
    'invalid',
  );
  assert.equal(
    parseScriptSeriesContext(
      new URLSearchParams('workspace=vas-workspace&project=vsa&series=apollo'),
    ).status,
    'invalid',
  );
  assert.equal(parseScriptSeriesContext(new URLSearchParams('')).status, 'none');
});
