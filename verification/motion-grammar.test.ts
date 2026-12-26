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
  isRtlDocument,
  springPresets,
  createSpring,
  createFpsMeter,
  magnetic,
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

test('UIF-01 Slice 3: consolidated physical spring presets, bounded solver, reduced-motion safety, and RTL fly signs', () => {
  assert.deepEqual(Object.keys(springPresets), ['SPRING', 'SPRING_POP', 'TIGHT', 'ALIVE']);
  assert.equal(springPresets.SPRING.stiffness, 100);
  assert.equal(springPresets.SPRING.damping, 20);
  assert.equal(springPresets.SPRING_POP.stiffness, 380);
  assert.equal(springPresets.TIGHT.stiffness, 300);
  assert.equal(springPresets.ALIVE.damping, 10);

  // SSR / no-RAF fallback snaps safely and ignores non-finite values
  const s = createSpring(0, springPresets.SPRING);
  const seen: number[] = [];
  const unsub = s.subscribe((v) => seen.push(v));
  s.set(10);
  assert.equal(s.current, 10);
  assert.equal(s.active, false);
  s.set(Number.NaN);
  assert.equal(s.current, 10);
  s.snap(4);
  assert.equal(s.current, 4);
  unsub();
  s.destroy();
  s.destroy(); // idempotent cleanup

  // Simulated RAF convergence + mid-flight reduced-motion snap & zero-subscriber idle stop
  const oldRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const oldCancel = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldMO = Object.getOwnPropertyDescriptor(globalThis, 'MutationObserver');

  let nextId = 1;
  const frames = new Map<number, FrameRequestCallback>();
  let osReduced = false;
  let dir = 'ltr';
  const mqListeners = new Set<() => void>();
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback) => {
      const id = nextId++;
      frames.set(id, cb);
      return id;
    },
  });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', {
    configurable: true,
    value: (id: number) => {
      frames.delete(id);
    },
  });
  Object.defineProperty(globalThis, 'MutationObserver', {
    configurable: true,
    value: class {
      observe() {}
      disconnect() {}
    },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      visibilityState: 'visible',
      documentElement: {
        get dir() {
          return dir;
        },
        matches: () => false,
        parentElement: null,
      },
      body: { matches: () => false, parentElement: null },
      addEventListener() {},
      removeEventListener() {},
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      matchMedia: () => ({
        get matches() {
          return osReduced;
        },
        addEventListener: (_: string, fn: () => void) => mqListeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => mqListeners.delete(fn),
      }),
    },
  });

  try {
    // RTL logical fly direction sign
    dir = 'ltr';
    assert.equal(isRtlDocument(), false);
    assert.equal(enterFly('x', 'small').x, -motionPx.small);
    assert.equal(exitFly('x', 'micro').x, motionPx.micro);
    dir = 'rtl';
    assert.equal(isRtlDocument(), true);
    assert.equal(enterFly('x', 'small').x, motionPx.small);
    assert.equal(exitFly('x', 'micro').x, -motionPx.micro);
    assert.equal(enterFly('y', 'small').y, motionPx.small);

    // Zero idle RAF when unsubscribed
    const sp = createSpring(0, springPresets.TIGHT);
    sp.set(100);
    assert.equal(frames.size, 0);
    assert.equal(sp.current, 100);

    // Active animation snaps immediately when reduced motion toggles mid-flight
    sp.snap(0);
    const values: number[] = [];
    const u = sp.subscribe((v) => values.push(v));
    sp.set(50);
    assert.equal(sp.active, true);
    assert.ok(frames.size > 0);
    // Step one frame
    const [firstId, firstCb] = [...frames.entries()][0];
    frames.delete(firstId);
    firstCb(performance.now() + 16);
    assert.ok(sp.current > 0 && sp.current < 50);
    // Toggle reduced-motion ON mid-flight -> snaps immediately & cancels RAF
    osReduced = true;
    for (const fn of [...mqListeners]) fn();
    assert.equal(sp.current, 50);
    assert.equal(sp.active, false);
    assert.equal(frames.size, 0);
    u();
    sp.destroy();

    // Opt-in FPS diagnostic cleans up cleanly
    const stopFps = createFpsMeter(() => {}, 500);
    stopFps();
    stopFps();
    assert.equal(frames.size, 0);
  } finally {
    if (oldRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', oldRaf);
    else Reflect.deleteProperty(globalThis, 'requestAnimationFrame');
    if (oldCancel) Object.defineProperty(globalThis, 'cancelAnimationFrame', oldCancel);
    else Reflect.deleteProperty(globalThis, 'cancelAnimationFrame');
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else Reflect.deleteProperty(globalThis, 'document');
    if (oldWin) Object.defineProperty(globalThis, 'window', oldWin);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldMO) Object.defineProperty(globalThis, 'MutationObserver', oldMO);
    else Reflect.deleteProperty(globalThis, 'MutationObserver');
  }

  // SSR safety for magnetic action
  assert.deepEqual(magnetic({} as HTMLElement), {});
});

test('UIF-01 Slice 3: CSS animation budget eliminates transition:all, width progress transitions, and box-shadow keyframes', () => {
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
  assert.ok(!/transition\s*:\s*all\b/.test(css));
  assert.ok(!/\.cl-track\s*>\s*i\s*\{[^}]*transition\s*:\s*width/.test(css));
  assert.ok(!/\.hn-progress\s*>\s*i\s*\{[^}]*transition\s*:\s*width/.test(css));
  assert.ok(css.includes('transform-origin: left center;'));
  assert.ok(css.includes('transform-origin: right center;'));
  for (const kf of css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)) {
    assert.ok(
      !/\bbox-shadow\b/.test(kf[2]),
      `Unexpected box-shadow animation inside @keyframes ${kf[1]}`,
    );
  }
});
