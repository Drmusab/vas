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
  resolveEffectivePolicy,
  sanitizeMotionSettings,
  sanitizeFlavor,
  defaultMotionSettings,
  springToLinear,
  springFallbackBezier,
  springRegime,
  applyMotionStudio,
  ctxFrames,
  defaultCtx,
  installContextualTransitions,
  materializeIn,
  bubbleIn,
  bubbleOut,
  smokeOut,
  paperIn,
  paperOut,
  WSC_DIALOG_MOTION,
  burnOut,
  construct,
  constructStagger,
  contrastRatioHex,
  ensureContrastLightness,
  hexToOklch,
  inheritedScaleFrom,
  oklchToHex,
  resolveWscMotionTiming,
  resolveWscSurfaceEffect,
  sampleSpringDecay,
  wcagAccentReport,
  wscLogicalWipeFrames,
} from '../src/lib/shared/motion.ts';
import { toneThemes } from '../src/lib/workspaces/catalog.ts';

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

test('UIF-02 Slice 1: unified effective adaptive policy precedence, independent dimensions, and flavor/settings sanitization', () => {
  const fullCaps = {
    backdropFilter: true,
    backdropFilterUrl: true,
    linearEasing: true,
    contrastColor: true,
    scrollState: true,
    viewTransition: true,
    finePointer: true,
  };
  const baseReq = {
    reducedMotion: false,
    materialQuality: 'adaptive' as const,
    perfMode: 'auto' as const,
    scrollFx: true,
    focusMode: 'bounce' as const,
    layeredBorders: true,
    lensRequested: false,
  };
  const clearSignals = {
    osReducedMotion: false,
    osReducedTransparency: false,
    forcedColors: false,
    hidden: false,
    lowPowerHint: false,
  };

  // Default: adaptive glass active, experimental lens OFF by default
  const normal = resolveEffectivePolicy(baseReq, clearSignals, fullCaps);
  assert.equal(normal.reducedMotion, false);
  assert.equal(normal.reducedTransparency, false);
  assert.equal(normal.effectiveMaterial, 'adaptive');
  assert.equal(normal.allowBlur, true);
  assert.equal(normal.allowLens, false);
  assert.equal(normal.reasons.lens, 'off-by-default');
  assert.equal(normal.allowScrollFx, true);
  assert.equal(normal.focusMode, 'bounce');

  // Independent dimensions: OS reduced transparency does NOT force reduced motion
  const osOpaque = resolveEffectivePolicy(
    baseReq,
    { ...clearSignals, osReducedTransparency: true },
    fullCaps,
  );
  assert.equal(osOpaque.reducedTransparency, true);
  assert.equal(osOpaque.effectiveMaterial, 'solid');
  assert.equal(osOpaque.allowBlur, false);
  assert.equal(osOpaque.reducedMotion, false);
  assert.equal(osOpaque.reasons.transparency, 'os');

  // Independent dimensions: OS reduced motion does NOT force opaque surfaces
  const osReducedMotion = resolveEffectivePolicy(
    baseReq,
    { ...clearSignals, osReducedMotion: true },
    fullCaps,
  );
  assert.equal(osReducedMotion.reducedMotion, true);
  assert.equal(osReducedMotion.reducedTransparency, false);
  assert.equal(osReducedMotion.effectiveMaterial, 'adaptive');
  assert.equal(osReducedMotion.focusMode, 'ring');
  assert.equal(osReducedMotion.allowScrollFx, false);

  // Forced colors overrides transparency, blur, pointer effects, layered borders, focus animation
  const forced = resolveEffectivePolicy(baseReq, { ...clearSignals, forcedColors: true }, fullCaps);
  assert.equal(forced.forcedColors, true);
  assert.equal(forced.effectiveMaterial, 'solid');
  assert.equal(forced.allowBlur, false);
  assert.equal(forced.layeredBorders, false);
  assert.equal(forced.focusMode, 'ring');

  // Budget degrades runtime blur/scroll/pointer WITHOUT mutating caller request object
  const frozenReq = Object.freeze({ ...baseReq, perfMode: 'budget' as const });
  const budgeted = resolveEffectivePolicy(frozenReq, clearSignals, fullCaps);
  assert.equal(budgeted.perfBudget, true);
  assert.equal(budgeted.effectiveMaterial, 'solid');
  assert.equal(budgeted.allowBlur, false);
  assert.equal(budgeted.allowScrollFx, false);
  assert.equal(frozenReq.materialQuality, 'adaptive');

  // Unsupported backdrop-filter degrades cleanly to solid
  const noBlur = resolveEffectivePolicy(baseReq, clearSignals, {
    ...fullCaps,
    backdropFilter: false,
  });
  assert.equal(noBlur.effectiveMaterial, 'solid');
  assert.equal(noBlur.reasons.transparency, 'unsupported');

  // Flavor & MotionSettings schema sanitization rejects malformed inputs safely
  assert.equal(sanitizeFlavor('mocha'), 'mocha');
  assert.equal(sanitizeFlavor('evil-xss'), '');
  assert.equal(sanitizeFlavor(null), '');
  const sanitized = sanitizeMotionSettings({
    speed: Number.NaN,
    durationScale: 99,
    stiffness: -50,
    damping: 999,
    easing: 'bogus',
    personality: 'unknown',
    styleSet: 'invalid',
    materialQuality: 'glass-everywhere',
    focusMode: 'flash',
    scrollFx: 'yes',
  });
  assert.equal(sanitized.speed, defaultMotionSettings.speed);
  assert.equal(sanitized.durationScale, 2.0);
  assert.equal(sanitized.stiffness, 40);
  assert.equal(sanitized.damping, 80);
  assert.equal(sanitized.easing, 'auto');
  assert.equal(sanitized.personality, 'custom');
  assert.equal(sanitized.styleSet, 'hyprforge');
  assert.equal(sanitized.materialQuality, 'adaptive');
  assert.equal(sanitized.focusMode, 'ring');
  assert.equal(sanitized.scrollFx, true);
  assert.deepEqual(sanitizeMotionSettings(null), defaultMotionSettings);
  assert.deepEqual(sanitizeMotionSettings([]), defaultMotionSettings);
});

test('UIF-02 Slice 2: springToLinear regimes, exact endpoints, single-pass applyMotionStudio, and generation-safe contextual lifecycle', async () => {
  // Underdamped, critical, near-critical, overdamped, and zero/extreme inputs produce valid finite 0 -> 1 linear()
  const cases: [number, number, string][] = [
    [380, 14, 'underdamped'],
    [100, 20, 'critical'],
    [100, 20.001, 'critical'],
    [100, 45, 'overdamped'],
    [100, 0, 'underdamped'],
    [Number.NaN, Number.NaN, 'critical'],
  ];
  for (const [k, c, expectedRegime] of cases) {
    assert.equal(springRegime(k, c, 1), expectedRegime);
    const lin = springToLinear(k, c, 1);
    assert.ok(
      lin.startsWith('linear(0.0000 0.0%, '),
      `Expected 0 start for k=${k}, c=${c}: ${lin}`,
    );
    assert.ok(lin.endsWith('1.0000 100.0%)'), `Expected 1 end for k=${k}, c=${c}: ${lin}`);
    assert.ok(!lin.includes('NaN') && !lin.includes('Infinity'), `Non-finite stop in ${lin}`);
    const bez = springFallbackBezier(k, c, 1);
    assert.ok(bez.startsWith('cubic-bezier(') && bez.endsWith(')'));
  }

  // Single-pass applyMotionStudio does not double-multiply on repeated calls and restores owned props cleanly
  const props = new Map<string, string>([['--unrelated', 'keep']]);
  const fakeRoot = {
    style: {
      getPropertyValue: (k: string) => props.get(k) ?? '',
      setProperty: (k: string, v: string) => {
        props.set(k, v);
      },
      removeProperty: (k: string) => {
        props.delete(k);
      },
    },
    matches: () => false,
  } as unknown as HTMLElement;
  const oldDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      visibilityState: 'visible',
      documentElement: fakeRoot,
      body: fakeRoot,
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { matchMedia: () => ({ matches: false }) },
  });
  try {
    const fastSettings = { ...defaultMotionSettings, speed: 2, durationScale: 1 };
    const restore1 = applyMotionStudio(fakeRoot, fastSettings, {
      reducedMotion: false,
      perfBudget: false,
    });
    assert.equal(props.get('--dur-normal'), '125ms');
    // Re-applying must still derive 125ms from canonical 250ms, never 63ms
    const restore2 = applyMotionStudio(fakeRoot, fastSettings, {
      reducedMotion: false,
      perfBudget: false,
    });
    assert.equal(props.get('--dur-normal'), '125ms');
    restore2();
    restore1();
    assert.equal(props.get('--dur-normal'), undefined);
    assert.equal(props.get('--unrelated'), 'keep');
  } finally {
    if (oldDoc) Object.defineProperty(globalThis, 'document', oldDoc);
    else Reflect.deleteProperty(globalThis, 'document');
    if (oldWin) Object.defineProperty(globalThis, 'window', oldWin);
    else Reflect.deleteProperty(globalThis, 'window');
  }

  // Contextual frames contain ZERO interpolated filter/blur keyframes
  for (const exit of [false, true]) {
    const frames = ctxFrames('right', { ...defaultCtx, blur: 6 }, exit);
    for (const f of frames) {
      assert.equal('filter' in f, false, 'ctxFrames must not animate filter/blur');
    }
  }

  // Generation-safe cancellation: interrupted first animation must not clear second animation's data-ctx-dir/will-change
  const attrs = new Map<string, string>();
  const styleStore = new Map<string, string>();
  const animResolvers: (() => void)[] = [];
  const fakeEl = {
    tagName: 'DIV',
    className: 'agent-panel',
    id: '',
    classList: { contains: () => false },
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    removeAttribute: (k: string) => attrs.delete(k),
    matches: () => false,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
    style: {
      get willChange() {
        return styleStore.get('will-change') ?? '';
      },
      set willChange(v: string) {
        styleStore.set('will-change', v);
      },
      opacity: '',
      transformOrigin: '',
      removeProperty: (k: string) => styleStore.delete(k),
    },
    animate: () => {
      let resolve!: () => void;
      const finished = new Promise<void>((r) => {
        resolve = r;
      });
      animResolvers.push(resolve);
      return { finished, cancel: () => {} };
    },
  } as unknown as HTMLElement;

  const oldDoc2 = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWin2 = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldMO = Object.getOwnPropertyDescriptor(globalThis, 'MutationObserver');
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
      documentElement: { matches: () => false, parentElement: null },
      body: {
        matches: () => false,
        closest: () => null,
        parentElement: null,
        addEventListener() {},
        removeEventListener() {},
        querySelectorAll: () => [],
      },
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    },
  });
  try {
    const ctx = installContextualTransitions(() => ({
      ...defaultCtx,
      guides: false,
      trails: false,
    }));
    ctx.enter(fakeEl, 'left');
    assert.equal(attrs.get('data-ctx-dir'), 'left');
    assert.equal(styleStore.get('will-change'), 'transform, opacity');

    // Interrupt with newer animation in opposite direction
    ctx.enter(fakeEl, 'right');
    assert.equal(attrs.get('data-ctx-dir'), 'right');
    // Resolve OLD (first) animation -> must NOT clear newer animation's state!
    animResolvers[0]();
    await Promise.resolve();
    assert.equal(attrs.get('data-ctx-dir'), 'right');
    assert.equal(styleStore.get('will-change'), 'transform, opacity');

    // Resolve NEW (second) animation -> cleans up cleanly!
    animResolvers[1]();
    await Promise.resolve();
    assert.equal(attrs.has('data-ctx-dir'), false);
    assert.equal(styleStore.has('will-change'), false);
    ctx.stop();
  } finally {
    if (oldDoc2) Object.defineProperty(globalThis, 'document', oldDoc2);
    else Reflect.deleteProperty(globalThis, 'document');
    if (oldWin2) Object.defineProperty(globalThis, 'window', oldWin2);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldMO) Object.defineProperty(globalThis, 'MutationObserver', oldMO);
    else Reflect.deleteProperty(globalThis, 'MutationObserver');
  }
});

test('UIF-02 Slice 3 & 4: consolidated narrative transitions and CSS architectural invariants', () => {
  const fakeNode = {} as Element;
  for (const fn of [
    materializeIn,
    bubbleIn,
    bubbleOut,
    smokeOut,
    paperIn,
    paperOut,
    burnOut,
    construct,
  ]) {
    const cfg = fn(fakeNode);
    assert.equal(typeof cfg.easing, 'function', `${fn.name} must use a function easing`);
    assert.ok(typeof cfg.css === 'function');
    const mid = cfg.css!(0.5, 0.5);
    assert.ok(!/\bfilter\s*:/.test(mid), `${fn.name} must not emit filter/blur CSS`);
    assert.ok(!/\brotateX\(90/.test(mid), `${fn.name} must not emit a 90deg fold`);
  }
  const delays = constructStagger(6, 220);
  assert.equal(delays.length, 6);
  assert.ok(delays[delays.length - 1] <= 220);

  // CSS architectural invariants across Slices 1–4
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
  assert.ok(!/--bg-base:\s*var\(--bg-base\)/.test(css), 'Cyclic --bg-base declaration found');
  assert.ok(
    !/--text-muted:\s*var\(--text-muted\)/.test(css),
    'Cyclic --text-muted declaration found',
  );
  assert.ok(!/\.idea-dialog::backdrop\s*\{[^}]*blur\(/.test(css), 'Modal backdrop must not blur');
  assert.ok(!/\.sidebar-backdrop\s*\{[^}]*blur\(/.test(css), 'Drawer backdrop must not blur');
  assert.ok(
    !/\[data-ctx-dir\]\s*\{\s*will-change:\s*(?!auto\b)[a-z]/m.test(css),
    'No permanent GPU will-change on [data-ctx-dir]',
  );
  assert.ok(!/data-nav3d/.test(css), 'No forbidden root 3D view-transition transforms');
  assert.ok(!/animation-timeline:\s*view\(\)/.test(css), 'No blanket view() hiding dense cards');
  assert.ok(
    !/\.scroll-hint::after\s*\{[^}]*border-right/.test(css),
    'No physical border-right in scroll-hint',
  );
  assert.ok(css.includes(':root:has(dialog[open]) :is(.sidebar, .topbar'));
  assert.ok(css.includes("[data-motion-profile='silent']"));
  assert.ok(css.includes("[data-motion-profile='calm']"));
  assert.ok(css.includes("[data-motion-profile='expressive']"));
});

test('WSC-01 Slice 3: OKLCH/sRGB round-trip and WCAG 2.1 contrast report across built-in tones and low-contrast custom colors', () => {
  // Built-in tones pass WCAG AA non-text UI contrast (>= 3:1) in dark, light, and warm themes
  for (const [name, theme] of Object.entries(toneThemes)) {
    for (const surface of ['dark', 'light', 'warm'] as const) {
      const report = wcagAccentReport(theme, surface);
      assert.ok(
        report.passesUi,
        `Tone "${name}" failed UI contrast on ${surface}: ${report.accentOnSurfaceRatio}:1`,
      );
      assert.ok(
        report.safeTextRatio >= 4.5,
        `Tone "${name}" safe fallback failed 4.5:1 on ${surface}: ${report.safeTextRatio}:1`,
      );
    }
  }

  // Low-contrast custom accent honestly reports failure and computes a >= 4.5:1 safe fallback ink
  const lowDark = wcagAccentReport({ hue: 240, chroma: 0.04, lightness: 0.28 }, 'dark');
  assert.equal(lowDark.passesUi, false);
  assert.equal(lowDark.passesText, false);
  assert.ok(lowDark.safeTextRatio >= 4.5);

  // Hex <-> OKLCH round-trip preserves hue and produces valid hex
  const hex = oklchToHex(0.75, 0.12, 175);
  assert.match(hex, /^#[0-9a-f]{6}$/);
  const back = hexToOklch(hex);
  assert.ok(back !== null);
  assert.ok(Math.abs(back.hue - 175) < 5);

  // Extreme / invalid inputs stay finite and safe
  assert.equal(hexToOklch('not-a-color'), null);
  assert.equal(contrastRatioHex('#ffffff', '#000000'), 21);
  const safe = ensureContrastLightness(0.12, 80, '#f5f7f9', 4.5);
  assert.ok(safe.ratio >= 4.5);
});

test('WSC-01 Slice 4: inherited scale derivation, bounded spring decay, policy composition, and ownership invariants', () => {
  // Parent 0.85 -> child local 0.925 (composed world scale 0.85 * 0.925 = 0.78625)
  assert.equal(inheritedScaleFrom(0.85, 0.5), 0.925);
  assert.equal(inheritedScaleFrom(0.8, 0.5), 0.9);
  assert.equal(
    Math.round(WSC_DIALOG_MOTION.parentScale * WSC_DIALOG_MOTION.childLocalScale * 100000) / 100000,
    WSC_DIALOG_MOTION.composedWorldScale,
  );
  assert.equal(inheritedScaleFrom(1, 0.5), 1);
  assert.equal(inheritedScaleFrom(0, 0.5), 0.5);
  assert.equal(inheritedScaleFrom(Number.NaN, 0.5), 1);
  assert.equal(inheritedScaleFrom(-5, 2), 0);

  // Bounded spring decay starts and ends cleanly at exact 0 across all damping regimes
  for (const opts of [
    { mass: 1, stiffness: 70, damping: 10, amplitude: 5 },
    { mass: 1, stiffness: 100, damping: 20, amplitude: 5 },
    { mass: 1, stiffness: 60, damping: 40, amplitude: 5 },
  ]) {
    const samples = sampleSpringDecay(opts, 360, 20);
    assert.equal(samples.length, 21);
    assert.equal(samples[0], 0);
    assert.equal(samples[samples.length - 1], 0);
    assert.ok(samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 5.01));
  }

  // SSR default timing uses 200ms baseline
  const ssrTiming = resolveWscMotionTiming();
  assert.equal(ssrTiming.reduced, false);
  assert.equal(ssrTiming.durationMs, 200);
  assert.equal(ssrTiming.groupStepMs, 55);
  assert.equal(ssrTiming.allowErrorCue, true);

  // Architectural & CSS invariants: single motion owner, semantic groups, zero infinite/bypass loops
  const dialogSrc = readFileSync(
    new URL('../src/lib/components/workspaces/PortalDialog.svelte', import.meta.url),
    'utf8',
  );
  const catalogSrc = readFileSync(
    new URL('../src/lib/workspaces/catalog.ts', import.meta.url),
    'utf8',
  );
  assert.ok(
    !dialogSrc.includes(':nth-child('),
    'Must use semantic data-wsc-group, never :nth-child',
  );
  assert.ok(!dialogSrc.includes('vp-border-loop'), 'No forbidden infinite border loop');
  assert.ok(!dialogSrc.includes('vp-typing-glow'), 'No forbidden typing glow loop');
  assert.ok(!dialogSrc.includes('vp-stress-cycle'), 'No forbidden stress cycle loop');
  assert.ok(!/animation-iteration-count\s*:\s*infinite/.test(dialogSrc), 'No infinite animations');
  assert.ok(dialogSrc.includes("data-wsc-group='1'") || dialogSrc.includes('data-wsc-group="1"'));
  assert.ok(dialogSrc.includes('calc(1 - (1 - var(--wsc-parent-scale'));
  assert.ok(!catalogSrc.includes('sampleSpringDecay'), 'catalog.ts must not own motion math');
  assert.ok(!catalogSrc.includes('inheritedScaleFrom'), 'catalog.ts must not own motion math');
  assert.ok(!catalogSrc.includes('doublePulseFrames'), 'catalog.ts must not own motion math');
});

test('WSC-02D: unified surface effect arbiter precedence, RTL wipe sign flip, and zero anti-patterns', () => {
  // Policy/accessibility gate beats every interaction and advisory cue
  for (const gate of [
    { reducedMotion: true },
    { forcedColors: true },
    { hidden: true },
    { perfBudget: true },
    { silentProfile: true },
  ]) {
    const res = resolveWscSurfaceEffect({
      ...gate,
      processing: true,
      rejected: true,
      selecting: true,
      clockDemo: true,
      recommended: true,
    });
    assert.equal(res.effect, 'none');
    assert.equal(res.durationMs, 0);
    assert.equal(res.maxIterations, 0);
    assert.equal(res.blockedByPolicy, true);
  }

  // Real processing beats reject/user/advisory cues (with zero fake delay)
  const proc = resolveWscSurfaceEffect({ processing: true, rejected: true, selecting: true });
  assert.equal(proc.effect, 'pending');
  assert.equal(proc.durationMs, 0);

  // Reject beats selecting & advisory cues and stays strictly one-shot
  const rej = resolveWscSurfaceEffect({ rejected: true, selecting: true, recommended: true });
  assert.equal(rej.effect, 'reject');
  assert.equal(rej.durationMs, WSC_DIALOG_MOTION.rejectShakeMs);
  assert.equal(rej.maxIterations, 1);

  // Explicit user cues beat advisory cues and stay one-shot
  const sel = resolveWscSurfaceEffect({ selecting: true, clockDemo: true, recommended: true });
  assert.equal(sel.effect, 'selecting');
  assert.equal(sel.maxIterations, 1);

  const valid = resolveWscSurfaceEffect({ validFirstTransition: true, typing: true });
  assert.equal(valid.effect, 'valid-bounce');
  assert.equal(valid.durationMs, WSC_DIALOG_MOTION.checkBounceMs);

  const typing = resolveWscSurfaceEffect({ typing: true });
  assert.equal(typing.effect, 'typing');
  assert.equal(typing.durationMs, WSC_DIALOG_MOTION.typingGlowIdleMs);

  // Selected card NEVER also glows as recommended
  const selectedRec = resolveWscSurfaceEffect({ selected: true, recommended: true });
  assert.equal(selectedRec.effect, 'none');
  const unselectedRec = resolveWscSurfaceEffect({ selected: false, recommended: true });
  assert.equal(unselectedRec.effect, 'recommended');
  assert.equal(unselectedRec.maxIterations, 1);
  assert.ok(unselectedRec.durationMs <= WSC_DIALOG_MOTION.ambientMaxMs);

  // RTL-aware preview context wipe uses transform + opacity only and flips inline sign
  const ltrFrames = wscLogicalWipeFrames(false, 12);
  const rtlFrames = wscLogicalWipeFrames(true, 12);
  assert.equal(ltrFrames[0].transform, 'translateX(12px)');
  assert.equal(rtlFrames[0].transform, 'translateX(-12px)');
  assert.equal(ltrFrames[1].transform, 'translateX(0px)');
  assert.equal(rtlFrames[1].transform, 'translateX(0px)');

  // Static architectural invariants on PortalDialog.svelte & motion.ts (no fake 2200ms dry-run, no forced reflow, no infinite loops)
  const dialogSrc = readFileSync(
    new URL('../src/lib/components/workspaces/PortalDialog.svelte', import.meta.url),
    'utf8',
  );
  const motionSrc = readFileSync(new URL('../src/lib/shared/motion.ts', import.meta.url), 'utf8');
  assert.ok(!dialogSrc.includes('offsetWidth'), 'Zero forced synchronous layout reflows');
  assert.ok(!motionSrc.includes('activeBorderLoopMs'), 'Zero perpetual active border loops');
  assert.ok(!motionSrc.includes('dryRunMs'), 'Zero synthetic dry-run progress timers');
  assert.ok(dialogSrc.includes('resolveWscSurfaceEffect'));
  assert.ok(dialogSrc.includes('wscLogicalWipeFrames'));
});
