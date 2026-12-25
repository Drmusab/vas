import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  Intent,
  motion,
  motionMs,
  motionPx,
  recipes,
  svelteEasing,
  assertGrammar,
  enterFly,
  enterScale,
  enterFade,
  exitFly,
  exitFade,
  exitScale,
  moveFlip,
  feedbackPress,
  celebratePop,
  prefersReducedMotion,
  dur,
  morphShared,
  claimShared,
  installAnticipation,
} from '../src/lib/shared/motion.ts';

test('intent recipes and transition helpers follow one semantic grammar', () => {
  assert.equal(recipes[Intent.ENTER].easing, svelteEasing.decelerate);
  assert.equal(recipes[Intent.EXIT].easing, svelteEasing.accelerate);
  assert.equal(recipes[Intent.MOVE].easing, svelteEasing.standard);
  assert.ok(recipes[Intent.FEEDBACK].duration <= 150);
  assert.equal(recipes[Intent.CELEBRATE].easing, svelteEasing.spring);
  assert.equal(recipes.enter.duration, motionMs.normal);
  assert.equal(recipes.move.duration, motionMs.normal);
  assert.equal(enterFly().y, motionPx.small);
  assert.equal(exitFly().y, -motionPx.micro);
  for (const params of [enterFly(), enterScale(), enterFade()])
    assert.equal(params.easing, recipes.enter.easing);
  for (const params of [exitFly(), exitFade(), exitScale()])
    assert.equal(params.easing, recipes.exit.easing);
  assert.equal(moveFlip().easing, recipes.move.easing);
  assert.equal(feedbackPress().easing, recipes.feedback.easing);
  assert.equal(celebratePop().easing, recipes.celebrate.easing);
  for (const recipe of Object.values(recipes))
    assert.deepEqual(assertGrammar(recipe.intent, recipe), []);
});

test('grammar warns on invalid intent easing, feedback duration and spring use', () => {
  const messages: string[] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => {
    messages.push(args.join(' '));
  };
  try {
    assert.ok(assertGrammar(Intent.ENTER, { easing: svelteEasing.accelerate }).length);
    assert.ok(assertGrammar(Intent.EXIT, { easing: svelteEasing.decelerate }).length);
    assert.ok(assertGrammar(Intent.FEEDBACK, { duration: 151 }).length);
    assert.ok(
      assertGrammar(Intent.MOVE, { easing: svelteEasing.spring }).some((issue) =>
        issue.includes('Spring'),
      ),
    );
    assert.ok(assertGrammar(Intent.ENTER, { duration: NaN }).length);
    assert.deepEqual(
      assertGrammar(Intent.ENTER, { duration: 0, easing: svelteEasing.decelerate }),
      [],
    );
    assert.ok(messages.every((message) => message.startsWith('[motion] ')));
    assert.ok(messages.length >= 5);
  } finally {
    console.warn = original;
  }
});

test('numerical Svelte easings preserve CSS endpoints and celebration overshoot', () => {
  for (const curve of Object.values(svelteEasing)) {
    assert.equal(curve(0), 0);
    assert.equal(curve(1), 1);
    assert.ok(Number.isFinite(curve(0.5)));
  }
  assert.ok(svelteEasing.spring(0.6) > 1);
  assert.ok(svelteEasing.decelerate(0.5) > svelteEasing.accelerate(0.5));
});

test('CSS mirrors canonical tokens and intent shorthands', () => {
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
  for (const [prefix, values] of [
    ['dur', motion.duration],
    ['ease', motion.easing],
    ['dist', motion.distance],
  ] as const) {
    for (const [name, value] of Object.entries(values))
      assert.ok(css.includes('--' + prefix + '-' + name + ': ' + value + ';'));
  }
  for (const [intent, recipe] of Object.entries(recipes)) {
    const durationName = Object.keys(motionMs).find(
      (name) => motionMs[name as keyof typeof motionMs] === recipe.duration,
    );
    assert.ok(
      css.includes(
        '--m-' +
          intent +
          ': var(--dur-' +
          durationName +
          ') var(--ease-' +
          recipe.easingName +
          ');',
      ),
    );
  }
  assert.ok(
    css.indexOf('@media (prefers-reduced-motion: reduce)') > css.indexOf('@keyframes breathe'),
  );
  assert.ok(css.includes("[data-motion='calm']"));
  assert.ok(css.includes(':root[data-shared-morph]::view-transition-old(root)'));
});

test('reduced and calm modes zero durations; OS and scoped preferences are checked at call time', () => {
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let os = false;
  let mode = '';
  const matches = () => mode === 'calm' || mode === 'reduced';
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { documentElement: { matches }, body: { matches: () => false } },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { matchMedia: () => ({ matches: os }) },
  });
  try {
    assert.equal(prefersReducedMotion(), false);
    assert.equal(dur(250), 250);
    os = true;
    assert.equal(enterFly().duration, 0);
    os = false;
    mode = 'reduced';
    assert.equal(moveFlip().duration, 0);
    mode = 'calm';
    assert.equal(celebratePop().duration, 0);
    mode = '';
    assert.equal(exitFade().duration, 150);
    assert.equal(prefersReducedMotion({ closest: () => ({}) } as unknown as Element), true);
  } finally {
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument);
    else Reflect.deleteProperty(globalThis, 'document');
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('shared-morph fallback updates once and canceled or SSR actions require no browser', async () => {
  let count = 0;
  await morphShared(null, () => {
    count++;
  });
  assert.equal(count, 1);
  const abort = new AbortController();
  abort.abort();
  await morphShared(
    null,
    () => {
      count++;
    },
    { signal: abort.signal },
  );
  assert.equal(count, 1);
  claimShared(null)();
  installAnticipation({} as HTMLElement)();
});
