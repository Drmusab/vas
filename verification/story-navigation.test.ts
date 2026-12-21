import test from 'node:test';
import assert from 'node:assert/strict';
import { navigation, type NavItem } from '../src/lib/data/navigation.ts';
import {
  storyPages,
  storyPageForPath,
  legacyStoryDestination,
} from '../src/lib/data/story-navigation.ts';

const flatten = (items: NavItem[]): NavItem[] =>
  items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
const labels = [
  'Narrative Structure',
  'Key Moments',
  'Scenes & Topics',
  'Teaching Flow',
  'Story Diagnostics',
  'Compare Versions',
];

test('one Story Intelligence branch follows Transcript and precedes Script within Pre-Production', () => {
  const pre = navigation.find((item) => item.id === 'pre')!.children!;
  const branch = pre.find((item) => item.id === 'story')!;
  assert.equal(flatten(navigation).filter((item) => item.id === 'story').length, 1);
  assert.deepEqual(
    branch.children!.map((item) => item.label),
    labels,
  );
  assert.equal(pre[pre.indexOf(branch) - 1].label, 'Transcript');
  assert.equal(pre[pre.indexOf(branch) + 1].label, 'Script');
  assert.ok(labels.every((label) => !pre.some((item) => item.label === label)));
});

test('each relocated destination appears once and retains the stable story preference ID', () => {
  const all = flatten(navigation);
  for (const label of labels) {
    const matches = all.filter((item) => item.label === label);
    assert.equal(matches.length, 1);
    assert.ok(matches[0].href?.startsWith('/pre-production/story/'));
  }
  const hrefs = all.flatMap((item) => (item.href ? [item.href] : []));
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.equal(all.find((item) => item.label === 'Story Intelligence')!.id, 'story');
});

test('Media group, Series Studio root and all unrelated roots remain intact', () => {
  const media = navigation.find((item) => item.id === 'media')!;
  assert.deepEqual(
    media.children!.map((item) => item.label),
    ['Library', 'Media Intelligence', 'Templates'],
  );
  const mediaIntelligence = media.children!.find((item) => item.id === 'media-intelligence')!;
  assert.deepEqual(
    mediaIntelligence.children!.map((item) => item.href),
    ['/media-intelligence/semantic-search', '/media-intelligence/smart-collections'],
  );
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
  const all = flatten(navigation);
  for (const href of [
    '/pre-production/transcript',
    '/pre-production/research/sources-evidence',
    '/series-studio/bible',
    '/library',
    '/pre-production/script',
    '/pre-production/storyboard',
    '/pre-production/shot-list',
    '/pre-production/production-plan/readiness',
  ])
    assert.ok(all.some((item) => item.href === href));
});

test('all nine old routes preserve repeated query values, encoded text and anchors', () => {
  assert.equal(storyPages.flatMap((view) => view.legacyPaths).length, 9);
  for (const view of storyPages) {
    for (const path of view.legacyPaths) {
      const url = new URL(
        `${path}?project=ct&tag=one&tag=two&q=%D8%B9%D8%B1%D8%A8%D9%8A+text#scene-inspector`,
        'http://localhost',
      );
      assert.equal(legacyStoryDestination(url), `${view.href}${url.search}${url.hash}`);
      assert.equal(storyPageForPath(path), view);
    }
  }
});

test('canonical routes are terminal and redirects cannot form chains or cycles', () => {
  for (const view of storyPages) {
    assert.equal(storyPageForPath(view.href)?.label, view.label);
    for (const suffix of ['', '/'])
      assert.equal(
        legacyStoryDestination(
          new URL(`${view.href}${suffix}?view=queue#review`, 'http://localhost'),
        ),
        undefined,
      );
    for (const path of view.legacyPaths) {
      const target = legacyStoryDestination(new URL(path, 'http://localhost'))!;
      assert.equal(legacyStoryDestination(new URL(target, 'http://localhost')), undefined);
    }
  }
});

test('unknown paths and similarly named modules never redirect or become Story pages', () => {
  for (const path of [
    '/pre-production/story/diagnosis-queue',
    '/media-intelligence/semantic-search',
    '/pre-production/series-studio/builder',
    '/media-intelligence/story/not-a-page',
    '/pre-production/scenes-topics-extra',
    '//example.com/scenes-topics',
  ]) {
    assert.equal(storyPageForPath(path), undefined);
    assert.equal(
      legacyStoryDestination({ pathname: path, search: '?next=https://example.com', hash: '' }),
      undefined,
    );
  }
});

test('legacy trailing slashes resolve without altering canonical navigation URLs', () => {
  const view = storyPages.find((view) => view.id === 'scenes-topics')!;
  for (const path of view.legacyPaths)
    assert.equal(
      legacyStoryDestination({ pathname: `${path}/`, search: '?scene=4', hash: '#source' }),
      `${view.href}?scene=4#source`,
    );
  assert.ok(storyPages.every((view) => !view.href.endsWith('/')));
});
