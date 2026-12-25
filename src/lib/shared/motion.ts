import { tick } from 'svelte';
import type { FadeParams, FlyParams, ScaleParams, BlurParams } from 'svelte/transition';
import type { FlipParams } from 'svelte/animate';

export const motion = {
  duration: { instant: '80ms', fast: '150ms', normal: '250ms', slow: '400ms', deliberate: '600ms' },
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
    accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    emphasized: 'cubic-bezier(0.2, 0, 0, 1.2)',
  },
  distance: { micro: '4px', small: '8px', medium: '16px', large: '32px', huge: '64px' },
} as const;

type Duration = keyof typeof motion.duration;
type Distance = keyof typeof motion.distance;
type Easing = keyof typeof motion.easing;
export const motionMs = Object.fromEntries(
  Object.entries(motion.duration).map(([key, value]) => [key, Number.parseInt(value, 10)]),
) as Record<Duration, number>;
export const motionPx = Object.fromEntries(
  Object.entries(motion.distance).map(([key, value]) => [key, Number.parseInt(value, 10)]),
) as Record<Distance, number>;

// Use the exact same cubic-bezier curves for CSS and Svelte's numerical transitions.
function bezier(source: string) {
  const [x1, y1, x2, y2] = source.slice(13, -1).split(',').map(Number);
  const sample = (t: number, a: number, b: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  return (progress: number) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (sample(mid, x1, x2) < progress) lo = mid;
      else hi = mid;
    }
    return sample((lo + hi) / 2, y1, y2);
  };
}
export const svelteEasing = Object.fromEntries(
  Object.entries(motion.easing).map(([key, curve]) => [key, bezier(curve)]),
) as Record<Easing, (t: number) => number>;
export const Intent = {
  ENTER: 'enter',
  EXIT: 'exit',
  MOVE: 'move',
  FEEDBACK: 'feedback',
  CELEBRATE: 'celebrate',
} as const;
export type MotionIntent = (typeof Intent)[keyof typeof Intent];
export interface MotionRecipe {
  intent: MotionIntent;
  duration: number;
  easing: (t: number) => number;
  easingName: Easing;
  css: string;
}
function recipe(intent: MotionIntent, duration: Duration, easing: Easing): MotionRecipe {
  return {
    intent,
    duration: motionMs[duration],
    easing: svelteEasing[easing],
    easingName: easing,
    css: motion.duration[duration] + ' ' + motion.easing[easing],
  };
}
export const recipes: Readonly<Record<MotionIntent, MotionRecipe>> = {
  enter: recipe(Intent.ENTER, 'normal', 'decelerate'),
  exit: recipe(Intent.EXIT, 'fast', 'accelerate'),
  move: recipe(Intent.MOVE, 'normal', 'standard'),
  feedback: recipe(Intent.FEEDBACK, 'instant', 'standard'),
  celebrate: recipe(Intent.CELEBRATE, 'deliberate', 'spring'),
};
export const motionStyle = Object.fromEntries(
  Object.entries(recipes).map(([key, value]) => [key, value.css]),
) as Record<MotionIntent, string>;

const reducedSelector = '[data-motion="reduced"], [data-motion="calm"]';
const mediaQuery = '(prefers-reduced-motion: reduce)';
export function prefersReducedMotion(element?: Element | null): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  return (
    window.matchMedia(mediaQuery).matches ||
    Boolean(
      document.documentElement.matches(reducedSelector) ||
      document.body?.matches(reducedSelector) ||
      element?.closest(reducedSelector),
    )
  );
}
export function watchMotionPreference(
  callback: (reduced: boolean) => void,
  element?: Element | null,
): () => void {
  if (typeof document === 'undefined') return () => {};
  const query = window.matchMedia(mediaQuery);
  let previous: boolean | undefined;
  const refresh = () => {
    const reduced = prefersReducedMotion(element);
    if (previous !== reduced) {
      previous = reduced;
      callback(reduced);
    }
  };
  const observer = new MutationObserver(refresh);
  for (
    let node = element ?? document.body ?? document.documentElement;
    node;
    node = node.parentElement!
  ) {
    observer.observe(node, { attributes: true, attributeFilter: ['data-motion'] });
    if (!node.parentElement) break;
  }
  query.addEventListener('change', refresh);
  refresh();
  return () => {
    query.removeEventListener('change', refresh);
    observer.disconnect();
  };
}
export const dur = (ms: number, element?: Element | null): number =>
  prefersReducedMotion(element) ? 0 : ms;
export function assertGrammar(
  intent: MotionIntent,
  params: { duration?: number; easing?: (t: number) => number } = {},
): string[] {
  const issues: string[] = [];
  const expected = recipes[intent];
  const { duration, easing } = params;
  if (duration !== undefined && (!Number.isFinite(duration) || duration < 0))
    issues.push('Duration must be finite and non-negative.');
  if (intent === Intent.FEEDBACK && duration !== undefined && duration > motionMs.fast)
    issues.push('FEEDBACK must be at most 150ms.');
  if (
    duration !== undefined &&
    duration !== 0 &&
    (intent === Intent.ENTER || intent === Intent.MOVE) &&
    duration !== expected.duration
  )
    issues.push(intent.toUpperCase() + ' uses ' + expected.duration + 'ms.');
  if (easing && easing !== expected.easing)
    issues.push(intent.toUpperCase() + ' uses ' + expected.easingName + ' easing.');
  if (intent !== Intent.CELEBRATE && easing === svelteEasing.spring)
    issues.push('Spring is reserved for CELEBRATE.');
  for (const issue of issues) console.warn('[motion] ' + issue);
  return issues;
}
function timing(intent: MotionIntent, element?: Element | null) {
  const value = recipes[intent];
  return { duration: dur(value.duration, element), easing: value.easing };
}
export function enterFly(
  axis: 'x' | 'y' = 'y',
  distance: Distance = 'small',
  element?: Element,
): FlyParams {
  const px = motionPx[distance];
  return { ...timing(Intent.ENTER, element), x: axis === 'x' ? -px : 0, y: axis === 'y' ? px : 0 };
}
export function enterScale(from = 0.96, element?: Element): ScaleParams {
  return { start: from, ...timing(Intent.ENTER, element) };
}
export function enterFade(element?: Element): FadeParams {
  return timing(Intent.ENTER, element);
}
export function enterBlur(amount = 4): BlurParams {
  return { amount, ...timing(Intent.ENTER) };
}
export function exitFly(
  axis: 'x' | 'y' = 'y',
  distance: Distance = 'micro',
  element?: Element,
): FlyParams {
  const px = motionPx[distance];
  return { ...timing(Intent.EXIT, element), x: axis === 'x' ? px : 0, y: axis === 'y' ? -px : 0 };
}
export function exitFade(element?: Element): FadeParams {
  return timing(Intent.EXIT, element);
}
export function exitScale(to = 0.96, element?: Element): ScaleParams {
  return { start: to, ...timing(Intent.EXIT, element) };
}
export function moveFlip(element?: Element): FlipParams {
  return timing(Intent.MOVE, element);
}
export function feedbackPress(): ScaleParams {
  return { start: 0.97, ...timing(Intent.FEEDBACK) };
}
export function celebratePop(): ScaleParams {
  return { start: 0.92, ...timing(Intent.CELEBRATE) };
}
export function celebrateAttention(): ScaleParams {
  return { start: 0.99, ...timing(Intent.CELEBRATE) };
}

export interface MorphOpts {
  name?: string;
  duration?: number;
  targetSelector?: string;
  targetEl?: HTMLElement | null;
  target?: () => HTMLElement | null;
  signal?: AbortSignal;
}
interface SharedTransition {
  name: string;
  transition: ViewTransition | null;
  claimed: HTMLElement | null;
  completion: Promise<void>;
}
let activeShared: SharedTransition | null = null;
let activeNavigation: ViewTransition | null = null;

const canTransition = (element?: Element | null) =>
  typeof document !== 'undefined' &&
  typeof document.startViewTransition === 'function' &&
  document.visibilityState === 'visible' &&
  !prefersReducedMotion(element);
export function isSharedMorphActive() {
  return activeShared !== null;
}
export function cancelMotionTransitions() {
  activeNavigation?.skipTransition();
  activeShared?.transition?.skipTransition();
  if (activeShared) activeShared.claimed = null;
}

export async function morphShared(
  source: HTMLElement | null,
  update: () => void | Promise<void>,
  opts: MorphOpts = {},
): Promise<void> {
  if (opts.signal?.aborted) return;
  while (activeShared) {
    activeShared.transition?.skipTransition();
    await activeShared.completion.catch(() => {});
    if (opts.signal?.aborted) return;
  }
  if (!source?.isConnected || !canTransition(source)) {
    await update();
    await tick();
    return;
  }
  activeNavigation?.skipTransition();
  const name = /^[a-zA-Z_][\w-]*$/.test(opts.name ?? '') ? opts.name! : 'shared-hero';
  const root = document.documentElement;
  const previousMarker = root.getAttribute('data-shared-morph');
  const previousDuration = root.style.getPropertyValue('--vt-shared-duration');
  const names = new Map<HTMLElement, string>();
  function assign(element: HTMLElement | null, value: string) {
    if (!element) return;
    if (!names.has(element)) names.set(element, element.style.viewTransitionName);
    element.style.viewTransitionName = value;
  }
  function restoreNames() {
    for (const [element, previous] of names) element.style.viewTransitionName = previous;
    names.clear();
  }
  function mark(element: HTMLElement | null) {
    if (!element?.isConnected) return;
    assign(element, name);
    assign(element.querySelector<HTMLElement>('[data-shared-title]'), name + '-title');
  }
  let settle!: () => void;
  const state: SharedTransition = {
    name,
    transition: null,
    claimed: null,
    completion: new Promise<void>((resolve) => {
      settle = resolve;
    }),
  };
  activeShared = state;
  root.setAttribute('data-shared-morph', name);
  const duration = Number.isFinite(opts.duration) ? opts.duration! : motionMs.slow;
  root.style.setProperty(
    '--vt-shared-duration',
    Math.max(0, Math.min(duration, motionMs.deliberate)) + 'ms',
  );
  mark(source);
  let updatePromise: Promise<void> | undefined;
  const invokeUpdate = () =>
    (updatePromise ??= Promise.resolve().then(async () => {
      if (opts.signal?.aborted) return;
      await update();
      await tick();
      restoreNames();
      if (!opts.signal?.aborted)
        mark(
          state.claimed ??
            opts.target?.() ??
            opts.targetEl ??
            document.querySelector<HTMLElement>(opts.targetSelector ?? '[data-shared-target]'),
        );
    }));
  const skip = () => state.transition?.skipTransition();
  const stopWatch = watchMotionPreference((reduced) => {
    if (reduced) skip();
  }, source);
  const visibility = () => {
    if (document.visibilityState === 'hidden') skip();
  };
  document.addEventListener('visibilitychange', visibility);
  opts.signal?.addEventListener('abort', skip, { once: true });
  try {
    try {
      state.transition = document.startViewTransition(invokeUpdate);
    } catch {
      await invokeUpdate();
      return;
    }
    void state.transition.ready.catch(() => {});
    try {
      await state.transition.updateCallbackDone;
    } catch (error) {
      if (updatePromise) throw error;
      await invokeUpdate();
    }
    await state.transition.finished.catch(() => {});
  } finally {
    stopWatch();
    document.removeEventListener('visibilitychange', visibility);
    opts.signal?.removeEventListener('abort', skip);
    restoreNames();
    if (previousMarker === null) root.removeAttribute('data-shared-morph');
    else root.setAttribute('data-shared-morph', previousMarker);
    if (previousDuration) root.style.setProperty('--vt-shared-duration', previousDuration);
    else root.style.removeProperty('--vt-shared-duration');
    if (activeShared === state) activeShared = null;
    settle();
  }
}

// A controller scopes both source and destination to the workbench. Call it from the
// original interaction handler; do not intercept or replay user click events.
export function sharedMorph(node: HTMLElement, opts: MorphOpts = {}) {
  const controller = new AbortController();
  return {
    run(
      source: HTMLElement | null,
      update: () => void | Promise<void>,
      target?: () => HTMLElement | null,
    ) {
      return morphShared(source && node.contains(source) ? source : null, update, {
        ...opts,
        signal: controller.signal,
        target:
          target ??
          (() => node.querySelector<HTMLElement>(opts.targetSelector ?? '[data-shared-target]')),
      });
    },
    destroy() {
      controller.abort();
    },
  };
}
export async function gotoShared(
  href: string,
  source: HTMLElement | null,
  name = 'shared-hero',
): Promise<void> {
  const { goto } = await import('$app/navigation');
  await morphShared(source, () => goto(href), { name });
}
// A destination can register during navigation; the owning transition clears its name in finally.
export function claimShared(element: HTMLElement | null, name = 'shared-hero'): () => void {
  const state = activeShared;
  if (!element || !state || state.name !== name) return () => {};
  state.claimed = element;
  return () => {
    if (state.claimed === element) state.claimed = null;
  };
}

// SvelteKit waits for this promise before updating the DOM. Release it from the view-transition
// update callback, including skip/failure paths, so navigation can never deadlock.
export function navigationMotion(complete: Promise<void>): Promise<void> | undefined {
  if (isSharedMorphActive() || !canTransition()) return;
  activeNavigation?.skipTransition();
  return new Promise<void>((resolve) => {
    let transition: ViewTransition;
    try {
      transition = document.startViewTransition(async () => {
        resolve();
        await complete;
      });
    } catch {
      resolve();
      return;
    }
    activeNavigation = transition;
    const stopWatch = watchMotionPreference((reduced) => {
      if (reduced) transition.skipTransition();
    });
    const visibility = () => {
      if (document.visibilityState === 'hidden') transition.skipTransition();
    };
    document.addEventListener('visibilitychange', visibility);
    void transition.ready.catch(() => {});
    void transition.updateCallbackDone.catch(resolve);
    void transition.finished.catch(resolve).finally(() => {
      resolve();
      stopWatch();
      document.removeEventListener('visibilitychange', visibility);
      if (activeNavigation === transition) activeNavigation = null;
    });
  });
}

export interface AnticipateOpts {
  radius?: number;
  selector?: string;
  breathSelector?: string;
}
const ANT_SELECTOR =
  '.button, .icon-button, .text-button, .idea-card, .source-card, .save-button, .source-add, .nav-item, .view-tabs a, .cluster-explore, .send-research, .column-add, .add-idea-button';
const BREATH_SELECTOR =
  '.button.primary, .send-research, .add-idea-button, .source-add, .cluster-explore, .column-add';
interface AntTarget {
  element: HTMLElement;
  rect: DOMRect;
  value: number;
  breath: boolean;
  previousProx: string;
}
const disabledSelector =
  ':disabled, [aria-disabled="true"], [inert], [hidden], [data-motion="reduced"], [data-motion="calm"]';
export function installAnticipation(root: HTMLElement, opts: AnticipateOpts = {}): () => void {
  if (typeof document === 'undefined') return () => {};
  const pointerPreference = window.matchMedia('(hover: hover) and (pointer: fine)');
  const radius = Math.max(24, Math.min(Number.isFinite(opts.radius) ? opts.radius! : 110, 300));
  const selector = opts.selector ?? ANT_SELECTOR;
  const breathSelector = opts.breathSelector ?? BREATH_SELECTOR;
  const targets = new Map<HTMLElement, AntTarget>();
  let pointer: { x: number; y: number } | null = null;
  let raf = 0;
  let dirty = true;
  let disposed = false;
  let moTimer: ReturnType<typeof setTimeout> | undefined;
  const enabled = () =>
    !disposed &&
    document.visibilityState === 'visible' &&
    pointerPreference.matches &&
    !prefersReducedMotion(root);
  const resize = new ResizeObserver(() => {
    dirty = true;
    kick();
  });

  function restore(target: AntTarget) {
    target.element.classList.remove('anticipates', 'breathes', 'is-anticipated');
    if (target.previousProx) target.element.style.setProperty('--prox', target.previousProx);
    else target.element.style.removeProperty('--prox');
    target.value = 0;
  }
  function collect() {
    const elements = new Set(root.querySelectorAll<HTMLElement>(selector + ', ' + breathSelector));
    for (const [element, target] of targets) {
      if (!elements.has(element)) {
        restore(target);
        resize.unobserve(element);
        targets.delete(element);
      }
    }
    for (const element of elements) {
      let target = targets.get(element);
      if (!target) {
        target = {
          element,
          rect: element.getBoundingClientRect(),
          value: 0,
          breath: element.matches(breathSelector),
          previousProx: element.style.getPropertyValue('--prox'),
        };
        targets.set(element, target);
        resize.observe(element);
      }
      target.breath = element.matches(breathSelector);
      const allowed = enabled() && !element.closest(disabledSelector);
      element.classList.toggle('anticipates', allowed && element.matches(selector));
      element.classList.toggle('breathes', allowed && target.breath);
      if (!allowed) restore(target);
    }
    dirty = true;
    kick();
  }
  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(moTimer);
    pointer = null;
    for (const target of targets.values()) restore(target);
  }
  function kick() {
    if (!raf && enabled()) raf = requestAnimationFrame(frame);
  }
  function frame() {
    raf = 0;
    if (!enabled()) return;
    if (dirty) {
      for (const target of targets.values()) target.rect = target.element.getBoundingClientRect();
      dirty = false;
    }
    let moving = false;
    for (const target of targets.values()) {
      const { element, rect } = target;
      const inViewport =
        element.isConnected &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < innerHeight &&
        rect.right > 0 &&
        rect.left < innerWidth;
      element.classList.toggle(
        'breathes',
        target.breath && inViewport && !element.closest(disabledSelector),
      );
      const unavailable =
        !inViewport ||
        Boolean(element.closest(disabledSelector)) ||
        element.matches(':hover, :active, :focus-visible') ||
        element.contains(document.activeElement);
      const dx = pointer ? Math.max(rect.left - pointer.x, pointer.x - rect.right, 0) : Infinity;
      const dy = pointer ? Math.max(rect.top - pointer.y, pointer.y - rect.bottom, 0) : Infinity;
      const wanted =
        !unavailable && element.classList.contains('anticipates')
          ? Math.max(0, 1 - Math.hypot(dx, dy) / radius)
          : 0;
      const delta = wanted - target.value;
      const value = Math.abs(delta) < 0.025 ? wanted : target.value + delta * 0.3;
      if (Math.abs(value - target.value) > 0.001) {
        element.style.setProperty('--prox', value.toFixed(3));
        target.value = value;
      }
      element.classList.toggle('is-anticipated', value > 0.03 && !unavailable);
      if (Math.abs(wanted - value) > 0.025) moving = true;
    }
    if (moving) kick();
  }
  function onMove(event: PointerEvent) {
    if (!enabled() || event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    kick();
  }
  function onLeave() {
    pointer = null;
    kick();
  }
  function invalidate() {
    dirty = true;
    kick();
  }
  function refresh() {
    if (enabled()) collect();
    else pause();
  }
  function scheduleCollect() {
    dirty = true;
    clearTimeout(moTimer);
    moTimer = setTimeout(() => {
      if (!disposed && enabled()) collect();
    }, 60);
  }
  const ownClasses = new Set(['anticipates', 'breathes', 'is-anticipated']);
  const externalClasses = (value: string) =>
    value
      .split(/\s+/)
      .filter((item) => item && !ownClasses.has(item))
      .sort()
      .join(' ');
  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          record.attributeName !== 'class' ||
          externalClasses(record.oldValue ?? '') !==
            externalClasses((record.target as Element).getAttribute('class') ?? ''),
      )
    )
      scheduleCollect();
  });
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      'class',
      'data-motion',
      'disabled',
      'aria-disabled',
      'hidden',
      'inert',
      'open',
    ],
  });
  resize.observe(root);
  const stopPreference = watchMotionPreference(refresh, root);
  pointerPreference.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('scroll', invalidate, { capture: true, passive: true });
  window.addEventListener('resize', invalidate);
  document.addEventListener('focusin', invalidate);
  document.addEventListener('focusout', invalidate);
  refresh();
  return () => {
    disposed = true;
    pause();
    stopPreference();
    observer.disconnect();
    resize.disconnect();
    pointerPreference.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', invalidate, true);
    window.removeEventListener('resize', invalidate);
    document.removeEventListener('focusin', invalidate);
    document.removeEventListener('focusout', invalidate);
    targets.clear();
  };
}
// Explicit empty-state decoration. Decorative nodes never own the host's content or actions.
export interface EmptyStateOpts {
  maxScenes?: number;
  maxCompact?: number;
}
interface EmptyRecord {
  host: HTMLElement;
  scene: SVGSVGElement;
  compact: boolean;
  cta: HTMLElement | null;
  waves: HTMLElement[];
  hadHostClass: boolean;
  hadCtaClass: boolean;
}
const emptySelector = '[data-empty-scene]';
const emptyCtaSelector = '[data-empty-cta]';
const emptyRecords = new WeakMap<HTMLElement, EmptyRecord>();
const svgNamespace = 'http://www.w3.org/2000/svg';

function emptySvg(compact: boolean): SVGSVGElement {
  function shape<K extends keyof SVGElementTagNameMap>(
    tag: K,
    attributes: Record<string, string | number> = {},
  ): SVGElementTagNameMap[K] {
    const element = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes))
      element.setAttribute(name, String(value));
    return element;
  }
  const svg = shape('svg', {
    class: 'empty-scene' + (compact ? ' compact' : ''),
    viewBox: compact ? '0 0 48 32' : '0 0 180 110',
    width: compact ? 48 : 180,
    height: compact ? 32 : 110,
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const star = (d: string, index: number) => shape('path', { class: 'es-star s' + index, d });
  if (compact) {
    svg.append(
      star('M24 5 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z', 1),
      shape('circle', { class: 'es-star s2', cx: 10, cy: 23, r: 1.7 }),
      shape('circle', { class: 'es-star s3', cx: 38, cy: 20, r: 1.5 }),
    );
    return svg;
  }
  const cloud = shape('g', { class: 'es-cloud' });
  cloud.append(
    shape('circle', { cx: 72, cy: 56, r: 16 }),
    shape('circle', { cx: 92, cy: 47, r: 21 }),
    shape('circle', { cx: 112, cy: 56, r: 14 }),
    shape('rect', { x: 60, y: 55, width: 64, height: 17, rx: 8.5 }),
  );
  svg.append(
    shape('ellipse', { class: 'es-ground', cx: 90, cy: 94, rx: 46, ry: 7 }),
    shape('path', { class: 'es-orbit', d: 'M18 86 Q90 70 162 86' }),
    cloud,
    star('M30 24 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z', 1),
    star('M151 18 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z', 2),
    shape('circle', { class: 'es-star s3', cx: 131, cy: 42, r: 2.1 }),
    shape('circle', { class: 'es-star s4', cx: 45, cy: 47, r: 1.7 }),
  );
  return svg;
}
function clearEmptyCta(record: EmptyRecord) {
  for (const wave of record.waves) wave.remove();
  record.waves = [];
  if (record.cta && !record.hadCtaClass) record.cta.classList.remove('empty-cta');
  record.cta = null;
}
function syncEmptyCta(record: EmptyRecord) {
  const next =
    [...record.host.querySelectorAll<HTMLElement>(emptyCtaSelector)].find(
      (element) =>
        element.matches('button, a[href]') &&
        (!element.closest(emptySelector) || element.closest(emptySelector) === record.host),
    ) ?? null;
  if (next === record.cta) return;
  clearEmptyCta(record);
  if (!next) return;
  record.cta = next;
  record.hadCtaClass = next.classList.contains('empty-cta');
  next.classList.add('empty-cta');
  for (let index = 0; index < 2; index++) {
    const wave = document.createElement('span');
    wave.className = index ? 'empty-wave w2' : 'empty-wave';
    wave.setAttribute('aria-hidden', 'true');
    next.append(wave);
    record.waves.push(wave);
  }
}
function mountEmptyRecord(host: HTMLElement, compact: boolean): EmptyRecord {
  const scene = emptySvg(compact);
  const record: EmptyRecord = {
    host,
    scene,
    compact,
    cta: null,
    waves: [],
    hadHostClass: host.classList.contains('has-empty-scene'),
    hadCtaClass: false,
  };
  host.prepend(scene);
  host.classList.add('has-empty-scene');
  emptyRecords.set(host, record);
  syncEmptyCta(record);
  return record;
}
function removeEmptyRecord(record: EmptyRecord) {
  clearEmptyCta(record);
  record.scene.remove();
  if (!record.hadHostClass) record.host.classList.remove('has-empty-scene');
  if (emptyRecords.get(record.host) === record) emptyRecords.delete(record.host);
}
function sceneLimit(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(32, Math.floor(value)))
    : fallback;
}
function decorationMutation(record: MutationRecord) {
  return (
    record.type === 'childList' &&
    [...record.addedNodes, ...record.removedNodes].every(
      (node) => node instanceof Element && node.matches('.empty-scene, .empty-wave'),
    )
  );
}
function trackEmptyVisibility(root: HTMLElement): () => void {
  const original = root.getAttribute('data-empty-paused');
  const update = () =>
    root.toggleAttribute('data-empty-paused', document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', update);
  update();
  return () => {
    document.removeEventListener('visibilitychange', update);
    if (original === null) root.removeAttribute('data-empty-paused');
    else root.setAttribute('data-empty-paused', original);
  };
}

export function installEmptyStates(root: HTMLElement, opts: EmptyStateOpts = {}): () => void {
  if (typeof document === 'undefined') return () => {};
  const maxScenes = sceneLimit(opts.maxScenes, 4);
  const maxCompact = sceneLimit(opts.maxCompact, 12);
  const records = new Map<HTMLElement, EmptyRecord>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  function reconcile() {
    if (disposed) return;
    const desired = new Map<HTMLElement, boolean>();
    let full = 0;
    let compactCount = 0;
    const hosts = [...root.querySelectorAll<HTMLElement>(emptySelector)];
    if (root.matches(emptySelector)) hosts.unshift(root);
    for (const host of hosts) {
      const compact = host.dataset.emptyScene === 'compact';
      if (host.closest('[hidden], [aria-hidden="true"]')) continue;
      if (compact ? compactCount >= maxCompact : full >= maxScenes) continue;
      if (compact) compactCount++;
      else full++;
      desired.set(host, compact);
    }
    for (const [host, record] of records) {
      if (desired.get(host) !== record.compact || !host.contains(record.scene)) {
        removeEmptyRecord(record);
        records.delete(host);
      }
    }
    for (const [host, compact] of desired) {
      let record = records.get(host);
      if (!record) {
        // A separately mounted action owns its own decoration.
        if (emptyRecords.has(host)) continue;
        record = mountEmptyRecord(host, compact);
        records.set(host, record);
      }
      syncEmptyCta(record);
    }
  }
  const observer = new MutationObserver((mutations) => {
    if (disposed || mutations.every(decorationMutation)) return;
    clearTimeout(timer);
    timer = setTimeout(reconcile, 60);
  });
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-empty-scene', 'data-empty-cta', 'hidden', 'aria-hidden'],
  });
  const stopVisibility = trackEmptyVisibility(root);
  reconcile();
  return () => {
    disposed = true;
    clearTimeout(timer);
    observer.disconnect();
    stopVisibility();
    for (const record of records.values()) removeEmptyRecord(record);
    records.clear();
  };
}

// Explicit Svelte action for isolated components; it shares the same DOM ownership.
export function emptyScene(node: HTMLElement, opts: { compact?: boolean } = {}) {
  if (typeof document === 'undefined') return { destroy() {} };
  const previous = emptyRecords.get(node);
  if (previous) return { destroy() {} };
  let record = mountEmptyRecord(node, Boolean(opts.compact));
  let disposed = false;
  const observer = new MutationObserver((mutations) => {
    if (!disposed && !mutations.every(decorationMutation)) syncEmptyCta(record);
  });
  observer.observe(node, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-empty-cta'],
  });
  const stopVisibility = trackEmptyVisibility(node);
  return {
    update(next: { compact?: boolean } = {}) {
      if (disposed || record.compact === Boolean(next.compact)) return;
      removeEmptyRecord(record);
      record = mountEmptyRecord(node, Boolean(next.compact));
    },
    destroy() {
      disposed = true;
      observer.disconnect();
      stopVisibility();
      removeEmptyRecord(record);
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   NOTIFICATION MOTION — حركة الإشعارات + التكديس الذكي
   • انزلاق من أعلى اليمين مع ارتداد خفيف (spring)
   • تكديس: كل إشعار خلفي أصغر قليلاً وأكثر شفافية
   • عند التمرير/التركيز: تتوسع المجموعة لإظهار المحتوى الكامل
   • عدّاد عمر قابل للإيقاف + شريط تقدم + طابور عند تجاوز الحد
   ═══════════════════════════════════════════════════════════════════════ */

export type NotifyKind = 'success' | 'info' | 'warning' | 'error';

export interface NotifyOpts {
  title: string;
  body?: string;
  kind?: NotifyKind;
  duration?: number; // 0 = ثابت حتى الإغلاق اليدوي
  action?: { label: string; onClick: () => void };
}

interface ToastRec {
  id: number;
  el: HTMLElement | null;
  bar: HTMLElement | null;
  opts: NotifyOpts;
  duration: number;
  remaining: number;
  sticky: boolean;
  h: number;
  leaving: boolean;
}

const NOTIFY_MAX = 5;
const NOTIFY_ICONS: Record<NotifyKind, string> = {
  success:
    '<path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  info: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2v4M8 4.6v.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  warning:
    '<path d="M8 2.2l6 11H2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5v3M8 11.4v.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  error:
    '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
};

let notifyPush: ((o: NotifyOpts) => number) | null = null;
const notifyBuffer: NotifyOpts[] = [];

export function notify(opts: NotifyOpts): number {
  if (typeof document === 'undefined') return -1;
  if (notifyPush) return notifyPush(opts);
  notifyBuffer.push(opts);
  return -1;
}

export function installNotifications(opts: { top?: number; right?: number } = {}): () => void {
  if (typeof document === 'undefined') return () => {};

  const host = document.createElement('div');
  host.className = 'toast-stack';
  host.style.setProperty('--toast-top', `${opts.top ?? 66}px`);
  host.style.setProperty('--toast-right', `${opts.right ?? 18}px`);
  host.setAttribute('role', 'region');
  host.setAttribute('aria-label', 'الإشعارات');

  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('aria-live', 'polite');
  host.appendChild(live);

  const badge = document.createElement('div');
  badge.className = 'toast-more';
  badge.hidden = true;
  host.appendChild(badge);

  document.body.appendChild(host);

  const queue: ToastRec[] = [];
  const rendered: ToastRec[] = [];
  let expanded = false;
  let seq = 0;

  const dismissTimers = new Set<ReturnType<typeof setTimeout>>();

  function pauseAll(): void {
    host.classList.toggle('is-paused', expanded || document.visibilityState === 'hidden');
  }

  function layout(): void {
    let y = 0;
    let maxH = 0;
    rendered.forEach((r, i) => {
      if (!r.el) return;
      if (!r.h) r.h = r.el.offsetHeight || 64;
      maxH = Math.max(maxH, r.h);
      if (expanded) {
        r.el.style.setProperty('--ty', `${y}px`);
        r.el.style.setProperty('--sc', '1');
        r.el.style.setProperty('--op', '1');
        r.el.style.zIndex = String(100 + i);
        r.el.classList.add('is-full');
        y += r.h + 10;
      } else {
        const depth = Math.min(i, 3);
        r.el.style.setProperty('--ty', `${depth * 12}px`);
        r.el.style.setProperty('--sc', String(1 - depth * 0.045));
        r.el.style.setProperty('--op', String(Math.max(0.35, 1 - depth * 0.24)));
        r.el.style.zIndex = String(100 - i);
        r.el.classList.toggle('is-full', i === 0);
      }
    });
    const total = expanded ? Math.max(0, y - 10) : maxH + 36;
    host.style.height = `${total}px`;
    const avail = window.innerHeight - (opts.top ?? 66) - 24;
    host.classList.toggle('is-scrollable', expanded && total > avail);
    const extra = queue.length - rendered.length;
    badge.hidden = extra <= 0;
    badge.textContent = `+${extra} أخرى`;
    pauseAll();
  }

  function dismiss(rec: ToastRec): void {
    if (rec.leaving || !rec.el) return;
    rec.leaving = true;
    rec.el.classList.add('is-leaving');
    const timer = setTimeout(
      () => {
        dismissTimers.delete(timer);
        rec.el?.remove();
        const qi = queue.indexOf(rec);
        if (qi >= 0) queue.splice(qi, 1);
        const ri = rendered.indexOf(rec);
        if (ri >= 0) rendered.splice(ri, 1);
        promote();
        layout();
      },
      dur(motionMs.fast, rec.el),
    );
    dismissTimers.add(timer);
  }

  function build(rec: ToastRec, o: NotifyOpts): void {
    const el = document.createElement('article');
    el.className = `toast-item toast-${o.kind ?? 'info'}`;
    el.setAttribute('role', 'status');
    el.innerHTML =
      `<span class="toast-icon"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">${NOTIFY_ICONS[o.kind ?? 'info']}</svg></span>` +
      `<div class="toast-content"><strong class="toast-title"></strong><p class="toast-body"></p></div>` +
      `<button class="toast-close icon-button" type="button" aria-label="إغلاق"><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>` +
      `<span class="toast-progress"><span class="toast-bar"></span></span>`;
    el.querySelector<HTMLElement>('.toast-title')!.textContent = o.title;
    const bodyEl = el.querySelector<HTMLElement>('.toast-body')!;
    if (o.body) bodyEl.textContent = o.body;
    else bodyEl.remove();

    if (o.action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action button';
      btn.textContent = o.action.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        o.action!.onClick();
        dismiss(rec);
      });
      el.querySelector('.toast-content')!.appendChild(btn);
    }

    el.querySelector('.toast-close')!.addEventListener('click', (e) => {
      e.stopPropagation();
      dismiss(rec);
    });
    el.addEventListener('click', () => dismiss(rec));

    const bar = el.querySelector<HTMLElement>('.toast-bar')!;
    if (rec.sticky) bar.style.animation = 'none';
    else bar.style.animationDuration = `${rec.duration}ms`;

    rec.el = el;
    rec.bar = bar;
    host.appendChild(el);
    rec.h = el.offsetHeight || 64;
    live.textContent = `${o.title}${o.body ? ' — ' + o.body : ''}`;
  }

  function promote(): void {
    while (rendered.length < NOTIFY_MAX && queue.length > rendered.length) {
      const rec = queue[rendered.length];
      build(rec, rec.opts);
      rendered.push(rec);
    }
  }

  function push(o: NotifyOpts): number {
    const duration = o.duration ?? 5200;
    const rec: ToastRec = {
      id: ++seq,
      el: null,
      bar: null,
      duration,
      remaining: duration,
      sticky: duration <= 0,
      h: 0,
      leaving: false,
      opts: o,
    };
    queue.push(rec);
    if (rendered.length < NOTIFY_MAX) {
      build(rec, o);
      rendered.push(rec);
    }
    layout();
    return rec.id;
  }

  function tick(): void {
    if (expanded || document.visibilityState === 'hidden') return;
    for (const r of [...rendered]) {
      if (r.sticky || r.leaving) continue;
      r.remaining -= 120;
      if (r.remaining <= 0) dismiss(r);
    }
  }

  const expand = (): void => {
    expanded = true;
    host.classList.add('is-expanded');
    layout();
  };
  const collapse = (): void => {
    expanded = false;
    host.classList.remove('is-expanded');
    layout();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && expanded && rendered.length) dismiss(rendered[rendered.length - 1]);
  };
  const onVis = (): void => pauseAll();
  const onFocusOut = (event: FocusEvent) => {
    if (!(event.relatedTarget instanceof Node) || !host.contains(event.relatedTarget)) collapse();
  };

  host.addEventListener('pointerenter', expand);
  host.addEventListener('pointerleave', collapse);
  host.addEventListener('focusin', expand);
  host.addEventListener('focusout', onFocusOut);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);

  notifyPush = push;
  for (const o of notifyBuffer.splice(0)) push(o);
  layout();
  const tickTimer = setInterval(tick, 120);

  return () => {
    notifyPush = null;
    clearInterval(tickTimer);
    for (const timer of dismissTimers) clearTimeout(timer);
    dismissTimers.clear();
    host.removeEventListener('pointerenter', expand);
    host.removeEventListener('pointerleave', collapse);
    host.removeEventListener('focusin', expand);
    host.removeEventListener('focusout', onFocusOut);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    host.remove();
    queue.length = 0;
    rendered.length = 0;
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   LIVING GRADIENTS — التدرجات الحية والتدرج المتفاعل
   • تدرج محيطي بطيء (30s للدورة) على الشريط الجانبي والأسطح ([data-gradient])
   • تدرج متفاعل: زاوية التدرج وبؤرة الضوء تتبعان المؤشر مع احترام تقليل الحركة
   ═══════════════════════════════════════════════════════════════════════ */

export interface LivingGradOpts {
  selector?: string;
  radius?: number;
  baseAngle?: number;
}

const GRAD_SELECTOR = '[data-gradient], .sidebar, .project-header';
const OVERLAY_MUTATION_SELECTOR =
  '.ambient-light, .presence-layer, .toast-stack, .night-veil, .empty-scene, .empty-wave, .display-dock';

interface GradTarget {
  el: HTMLElement;
  r: DOMRect;
  baseAngle: number;
  hadClass: boolean;
  prevGx: string;
  prevGy: string;
  prevAngle: string;
  prevProx: string;
  gx: number;
  gy: number;
  ang: number;
  prox: number;
  tgx: number;
  tgy: number;
  tang: number;
  tprox: number;
}

function isOverlayOnlyMutation(records: MutationRecord[]): boolean {
  return records.every((record) => {
    const targetEl = record.target instanceof Element ? record.target : null;
    if (targetEl?.closest(OVERLAY_MUTATION_SELECTOR)) return true;
    if (record.type !== 'childList') return false;
    const nodes = [...record.addedNodes, ...record.removedNodes];
    return (
      nodes.length > 0 &&
      nodes.every((node) => node instanceof Element && Boolean(node.closest(OVERLAY_MUTATION_SELECTOR)))
    );
  });
}

function parseElementBaseAngle(el: HTMLElement, fallback: number): number {
  const fromAttr = el.dataset.gradientAngle;
  if (fromAttr !== undefined && fromAttr.trim() !== '') {
    const parsed = Number(fromAttr);
    if (Number.isFinite(parsed)) return parsed;
  }
  const inline = el.style.getPropertyValue('--gangle').trim();
  if (inline !== '') {
    const parsed = Number(inline);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function installLivingGradients(root: HTMLElement, opts: LivingGradOpts = {}): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};

  const sel = opts.selector ?? GRAD_SELECTOR;
  const radius = Math.max(40, Math.min(Number.isFinite(opts.radius) ? opts.radius! : 280, 960));
  const defaultBase = Number.isFinite(opts.baseAngle) ? opts.baseAngle! : 135;
  const pointerPreference = window.matchMedia('(hover: hover) and (pointer: fine)');

  const targets = new Map<HTMLElement, GradTarget>();
  let px = -9999;
  let py = -9999;
  let lastMove = 0;
  let raf = 0;
  let dirty = true;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const interactiveEnabled = (): boolean =>
    !disposed &&
    document.visibilityState === 'visible' &&
    pointerPreference.matches &&
    !prefersReducedMotion(root);

  function restoreTarget(t: GradTarget): void {
    if (!t.hadClass) t.el.classList.remove('living-grad');
    if (t.prevGx) t.el.style.setProperty('--gx', t.prevGx);
    else t.el.style.removeProperty('--gx');
    if (t.prevGy) t.el.style.setProperty('--gy', t.prevGy);
    else t.el.style.removeProperty('--gy');
    if (t.prevAngle) t.el.style.setProperty('--gangle', t.prevAngle);
    else t.el.style.removeProperty('--gangle');
    if (t.prevProx) t.el.style.setProperty('--gprox', t.prevProx);
    else t.el.style.removeProperty('--gprox');
  }

  function resetInteractive(t: GradTarget): void {
    t.gx = 50;
    t.gy = 30;
    t.ang = t.baseAngle;
    t.prox = 0;
    t.tgx = 50;
    t.tgy = 30;
    t.tang = t.baseAngle;
    t.tprox = 0;
    t.el.style.setProperty('--gangle', t.baseAngle.toFixed(2));
    t.el.style.setProperty('--gprox', '0');
  }

  function collect(): void {
    if (disposed) return;
    const matched = new Set(root.querySelectorAll<HTMLElement>(sel));
    if (root.matches(sel)) matched.add(root);

    for (const [el, target] of targets) {
      if (!matched.has(el) || !el.isConnected) {
        restoreTarget(target);
        targets.delete(el);
      }
    }

    for (const el of matched) {
      let target = targets.get(el);
      if (!target) {
        const baseAngle = parseElementBaseAngle(el, defaultBase);
        target = {
          el,
          r: el.getBoundingClientRect(),
          baseAngle,
          hadClass: el.classList.contains('living-grad'),
          prevGx: el.style.getPropertyValue('--gx'),
          prevGy: el.style.getPropertyValue('--gy'),
          prevAngle: el.style.getPropertyValue('--gangle'),
          prevProx: el.style.getPropertyValue('--gprox'),
          gx: 50,
          gy: 30,
          ang: baseAngle,
          prox: 0,
          tgx: 50,
          tgy: 30,
          tang: baseAngle,
          tprox: 0,
        };
        el.classList.add('living-grad');
        el.style.setProperty('--gangle', baseAngle.toFixed(2));
        el.style.setProperty('--gprox', '0');
        targets.set(el, target);
      } else {
        target.baseAngle = parseElementBaseAngle(el, target.baseAngle);
        el.classList.add('living-grad');
      }
    }
    dirty = true;
  }

  function pause(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(timer);
    lastMove = 0;
    for (const t of targets.values()) resetInteractive(t);
  }

  function kick(): void {
    if (!raf && interactiveEnabled()) raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    raf = 0;
    if (!interactiveEnabled()) return;
    if (dirty) {
      for (const t of targets.values()) t.r = t.el.getBoundingClientRect();
      dirty = false;
    }
    const live = lastMove > 0 && now - lastMove < 180;
    let moving = false;

    for (const t of targets.values()) {
      const r = t.r;
      if (r.width === 0 || r.height === 0) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = Math.max(r.left - px, 0, px - r.right);
      const dy = Math.max(r.top - py, 0, py - r.bottom);
      let k = live ? Math.max(0, 1 - Math.hypot(dx, dy) / radius) : 0;
      k = k * k * (3 - 2 * k);

      t.tprox = k;
      if (live) {
        t.tgx = Math.min(100, Math.max(0, ((px - r.left) / r.width) * 100));
        t.tgy = Math.min(100, Math.max(0, ((py - r.top) / r.height) * 100));
        const ox = (px - cx) / r.width;
        const oy = (py - cy) / r.height;
        t.tang = t.baseAngle + (ox * 42 + oy * 42) * k;
      } else {
        t.tang = t.baseAngle;
      }

      const ease = 0.12;
      t.gx += (t.tgx - t.gx) * ease;
      t.gy += (t.tgy - t.gy) * ease;
      t.ang += (t.tang - t.ang) * ease;
      t.prox += (t.tprox - t.prox) * ease;

      if (Math.abs(t.tprox - t.prox) > 0.003 || Math.abs(t.tang - t.ang) > 0.05 || live) {
        t.el.style.setProperty('--gx', t.gx.toFixed(2));
        t.el.style.setProperty('--gy', t.gy.toFixed(2));
        t.el.style.setProperty('--gangle', t.ang.toFixed(2));
        t.el.style.setProperty('--gprox', t.prox.toFixed(3));
        moving = true;
      } else if (t.prox !== 0 && t.tprox === 0) {
        t.prox = 0;
        t.ang = t.baseAngle;
        t.el.style.setProperty('--gangle', t.baseAngle.toFixed(2));
        t.el.style.setProperty('--gprox', '0');
      }
    }
    if (live || moving) kick();
  }

  const onMove = (e: PointerEvent): void => {
    if (!interactiveEnabled() || e.pointerType === 'touch') return;
    px = e.clientX;
    py = e.clientY;
    lastMove = performance.now();
    kick();
  };
  const onLeave = (): void => {
    lastMove = 0;
    kick();
  };
  const onScroll = (): void => {
    dirty = true;
    kick();
  };
  const refresh = (): void => {
    if (disposed) return;
    if (document.visibilityState === 'hidden') {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(timer);
      return;
    }
    collect();
    if (interactiveEnabled()) kick();
    else pause();
  };

  const mo = new MutationObserver((records) => {
    if (disposed || document.visibilityState === 'hidden' || isOverlayOnlyMutation(records)) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (disposed || document.visibilityState === 'hidden') return;
      collect();
      if (interactiveEnabled()) kick();
    }, 180);
  });

  collect();
  mo.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-gradient', 'data-gradient-angle'],
  });
  const stopPreference = watchMotionPreference(refresh, root);
  pointerPreference.addEventListener('change', refresh);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('resize', onScroll);
  document.addEventListener('visibilitychange', refresh);
  refresh();

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(timer);
    mo.disconnect();
    stopPreference();
    pointerPreference.removeEventListener('change', refresh);
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('visibilitychange', refresh);
    for (const t of targets.values()) restoreTarget(t);
    targets.clear();
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   AMBIENT LIGHT / LIGHT COMPASS — الإضاءة الحية والبوصلة الضوئية
   • توهج دائري ناعم يتبع المؤشر في الخلفية ويرث لون مساحة العمل الحي
   • يشتد ويثبت بلطف حول العناصر النشطة/المركَّز عليها، مع ذيل اتجاهي للسرعة
   ═══════════════════════════════════════════════════════════════════════ */

export interface AmbientOpts {
  size?: number;
  interactiveSelector?: string;
}

const AMBIENT_INTERACTIVE =
  'button, a, .idea-card, .source-card, .nav-item, .view-tabs a, .active, .selected, ' +
  'input, select, textarea, [role="button"]';

export function installAmbientLight(root: HTMLElement, opts: AmbientOpts = {}): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};

  const size = Math.max(180, Math.min(Number.isFinite(opts.size) ? opts.size! : 640, 1100));
  const interactive = opts.interactiveSelector ?? AMBIENT_INTERACTIVE;
  const pointerPreference = window.matchMedia('(hover: hover) and (pointer: fine)');

  const layer = document.createElement('div');
  layer.className = 'ambient-light';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.setProperty('--al-size', `${size}px`);
  const blob = document.createElement('div');
  blob.className = 'al-blob';
  const streak = document.createElement('div');
  streak.className = 'al-streak';
  const ring = document.createElement('div');
  ring.className = 'al-ring';
  layer.append(blob, streak, ring);
  root.appendChild(layer);

  let tx = -9999;
  let ty = -9999;
  let x = -9999;
  let y = -9999;
  let lx = -9999;
  let ly = -9999;
  let speed = 0;
  let tspeed = 0;
  let angle = 0;
  let boost = 0;
  let tboost = 0;
  let on = 0;
  let ton = 0;
  let lastMove = 0;
  let lastT = 0;
  let pointerInside = false;
  let hoveringInteractive = false;
  let focusAnchor = false;
  let raf = 0;
  let disposed = false;

  const enabled = (): boolean =>
    !disposed &&
    document.visibilityState === 'visible' &&
    pointerPreference.matches &&
    !prefersReducedMotion(root);

  function writeVars(): void {
    layer.style.setProperty('--mouse-x', `${x.toFixed(1)}px`);
    layer.style.setProperty('--mouse-y', `${y.toFixed(1)}px`);
    layer.style.setProperty('--mouse-angle', angle.toFixed(1));
    layer.style.setProperty('--mouse-speed', speed.toFixed(3));
    layer.style.setProperty('--ambient-boost', boost.toFixed(3));
    layer.style.setProperty('--ambient-on', on.toFixed(3));
  }

  function pause(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pointerInside = false;
    hoveringInteractive = false;
    focusAnchor = false;
    lastMove = 0;
    speed = 0;
    tspeed = 0;
    boost = 0;
    tboost = 0;
    on = 0;
    ton = 0;
    writeVars();
  }

  function kick(): void {
    if (!raf && enabled()) raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    raf = 0;
    if (!enabled()) return;
    const dt = Math.min(64, now - lastT || 16);
    lastT = now;
    const movingNow = lastMove > 0 && now - lastMove < 220;

    if (movingNow) {
      ton = 1;
    } else if (pointerInside && hoveringInteractive) {
      ton = 0.85;
    } else if (focusAnchor) {
      ton = 0.72;
    } else if (pointerInside) {
      ton = 0.35;
    } else {
      ton = 0;
    }

    if (lx > -9000 && movingNow) {
      const d = Math.hypot(tx - lx, ty - ly);
      tspeed = Math.min(1, d / (dt * 1.2));
      if (d > 0.5) angle = (Math.atan2(ty - ly, tx - lx) * 180) / Math.PI;
    } else {
      tspeed *= 0.82;
    }
    lx = tx;
    ly = ty;
    if (x < -9000 && tx > -9000) {
      x = tx;
      y = ty;
    }

    x += (tx - x) * 0.14;
    y += (ty - y) * 0.14;
    speed += (tspeed - speed) * 0.1;
    if (!movingNow && speed < 0.004) speed = 0;
    boost += (tboost - boost) * 0.12;
    on += (ton - on) * 0.1;
    if (ton === 0 && on < 0.004) on = 0;

    writeVars();

    const settling =
      Math.abs(tx - x) > 0.5 ||
      Math.abs(ty - y) > 0.5 ||
      speed > 0.003 ||
      Math.abs(ton - on) > 0.004 ||
      Math.abs(tboost - boost) > 0.004;
    if (movingNow || settling) kick();
  }

  const onMove = (e: PointerEvent): void => {
    if (!enabled() || e.pointerType === 'touch') return;
    pointerInside = true;
    focusAnchor = false;
    tx = e.clientX;
    ty = e.clientY;
    lastMove = performance.now();
    const target = e.target instanceof Element ? e.target : null;
    hoveringInteractive = Boolean(target?.closest(interactive));
    tboost = hoveringInteractive ? 1 : 0;
    kick();
  };
  const onOver = (e: PointerEvent): void => {
    if (!enabled() || e.pointerType === 'touch') return;
    const target = e.target instanceof Element ? e.target : null;
    hoveringInteractive = Boolean(target?.closest(interactive));
    tboost = hoveringInteractive ? 1 : 0;
    kick();
  };
  const onFocusIn = (e: FocusEvent): void => {
    if (!enabled()) return;
    const target = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>(interactive) : null;
    if (!target || !root.contains(target)) return;
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    focusAnchor = true;
    tx = rect.left + rect.width / 2;
    ty = rect.top + rect.height / 2;
    tboost = 1;
    tspeed = 0;
    kick();
  };
  const onFocusOut = (e: FocusEvent): void => {
    const next = e.relatedTarget instanceof Element ? e.relatedTarget.closest(interactive) : null;
    if (!next) {
      focusAnchor = false;
      if (!hoveringInteractive) tboost = 0;
      kick();
    }
  };
  const onLeave = (): void => {
    pointerInside = false;
    hoveringInteractive = false;
    lastMove = 0;
    if (!focusAnchor) tboost = 0;
    kick();
  };
  const refresh = (): void => {
    if (enabled()) kick();
    else pause();
  };

  const stopPreference = watchMotionPreference(refresh, root);
  pointerPreference.addEventListener('change', refresh);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerover', onOver, { passive: true });
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', refresh);
  refresh();

  return () => {
    disposed = true;
    pause();
    stopPreference();
    pointerPreference.removeEventListener('change', refresh);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerover', onOver);
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('focusout', onFocusOut);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    document.removeEventListener('visibilitychange', refresh);
    layer.remove();
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   STATE COLORS API — تشغيل حالات التحميل/الخطأ/النجاح/التعطيل
   ═══════════════════════════════════════════════════════════════════════ */

export type UiState = 'error' | 'success' | 'loading' | 'disabled';

type Disableable = HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const flashTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function isDisableable(el: HTMLElement): el is Disableable {
  return (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  );
}

export function setState(el: HTMLElement, state: UiState, on = true): void {
  el.classList.toggle(`is-${state}`, on);
  if (state === 'loading') {
    if (on) el.setAttribute('aria-busy', 'true');
    else el.removeAttribute('aria-busy');
  }
  if (state === 'error') {
    if (on) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  }
  if (state === 'disabled') {
    if (on) el.setAttribute('aria-disabled', 'true');
    else el.removeAttribute('aria-disabled');
    if (isDisableable(el)) el.disabled = on;
  }
}

export function flashState(el: HTMLElement, state: 'error' | 'success', ms = 900): void {
  const prev = flashTimers.get(el);
  if (prev !== undefined) clearTimeout(prev);
  const cls = `is-${state}`;
  el.classList.remove(cls);
  el.getBoundingClientRect(); // إعادة تشغيل الحركة عند التكرار
  el.classList.add(cls);
  if (state === 'error') el.setAttribute('aria-invalid', 'true');
  flashTimers.set(
    el,
    setTimeout(() => {
      flashTimers.delete(el);
      el.classList.remove(cls);
      if (state === 'error') el.removeAttribute('aria-invalid');
    }, ms),
  );
}

export function installStateFeedback(root: HTMLElement): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};
  const onInvalid = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (t) flashState(t, 'error', 1200);
  };
  const onInput = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    t.classList.remove('is-error');
    t.removeAttribute('aria-invalid');
  };
  root.addEventListener('invalid', onInvalid, true);
  root.addEventListener('input', onInput, true);
  return () => {
    root.removeEventListener('invalid', onInvalid, true);
    root.removeEventListener('input', onInput, true);
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   ADAPTIVE DISPLAY — التباين الديناميكي + الوضع الليلي التكيفي
   • AmbientLightSensor (lux) بمحاولة واحدة آمنة مع تدرّج بدائل صريح
   • تحليل محتوى الشاشة (تغطية الوسائط الساطعة) مُخفَّف التواتر ومتوقف بالخلفية
   • حساب الشروق/الغروب فعليًا (NOAA) وخفض حرارة اللون تدريجيًا بعد الغروب
   ═══════════════════════════════════════════════════════════════════════ */

export interface DisplaySettings {
  mode: 'auto' | 'day' | 'night' | 'contrast';
  contrastBias: number;
  warmthBias: number;
  nightStart: number;
  nightEnd: number;
  veil: number;
  sensor: boolean;
  contentAware: boolean;
  lat: number | null;
  lng: number | null;
}

export const defaultDisplaySettings: DisplaySettings = {
  mode: 'auto',
  contrastBias: 0,
  warmthBias: 0,
  nightStart: 18.5,
  nightEnd: 6.5,
  veil: 0.14,
  sensor: true,
  contentAware: true,
  lat: null,
  lng: null,
};

export interface DisplayReadout {
  lux: number | null;
  sensorState: 'off' | 'unsupported' | 'denied' | 'active' | 'error';
  phase: 'day' | 'dusk' | 'night' | 'dawn';
  temp: number;
  contrast: number;
  content: number;
  sunrise: string | null;
  sunset: string | null;
}

interface ALSInstance {
  illuminance: number;
  onreading: (() => void) | null;
  onerror: ((e: { error?: { name?: string } }) => void) | null;
  start(): void;
  stop(): void;
}
type ALSCtor = new (o?: { frequency?: number }) => ALSInstance;

const BASE_DARK = {
  base: 0.15,
  elev: 0.21,
  overlay: 0.25,
  inset: 0.12,
  border: 0.34,
  borderSoft: 0.25,
  text: 0.95,
  muted: 0.7,
  dim: 0.64,
  accent: 0.79,
  accentStrong: 0.85,
  cSurface: 0.02,
};
const BASE_LIGHT = {
  base: 0.968,
  elev: 0.994,
  overlay: 0.945,
  inset: 0.925,
  border: 0.72,
  borderSoft: 0.84,
  text: 0.23,
  muted: 0.43,
  dim: 0.47,
  accent: 0.46,
  accentStrong: 0.38,
  cSurface: 0.01,
};

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export function solarTimes(now: Date, lat: number, lng: number): { rise: number; set: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return null;
  const y = now.getFullYear();
  const jan0 = Date.UTC(y, 0, 0);
  const today = Date.UTC(y, now.getMonth(), now.getDate());
  const day = Math.floor((today - jan0) / 86400000);
  const g = ((2 * Math.PI) / 365) * (day - 1 + 0.5);
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const latR = (lat * Math.PI) / 180;
  const cosH =
    Math.cos((90.833 * Math.PI) / 180) / (Math.cos(latR) * Math.cos(decl)) -
    Math.tan(latR) * Math.tan(decl);
  if (!Number.isFinite(cosH) || cosH > 1 || cosH < -1) return null;
  const ha = (Math.acos(cosH) * 180) / Math.PI;
  return {
    rise: today + (720 - 4 * (lng + ha) - eq) * 60000,
    set: today + (720 - 4 * (lng - ha) - eq) * 60000,
  };
}

export function contentBrightness(): number {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 0;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const area = Math.max(1, vw * vh);
  let bright = 0;
  const nodes = document.querySelectorAll(
    'img, video, canvas, .source-image, .idea-card-image, .inspector-hero, .vault-source > img',
  );
  for (const el of Array.from(nodes)) {
    const r = el.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    bright += w * h;
  }
  return clamp(bright / area, 0, 1);
}

const DISPLAY_CSS_PROPS = [
  '--l-base',
  '--l-elev',
  '--l-overlay',
  '--l-inset',
  '--l-border',
  '--l-border-soft',
  '--l-text',
  '--l-muted',
  '--l-dim',
  '--l-accent',
  '--l-accent-strong',
  '--c-surface',
  '--temp',
  '--dim-veil',
] as const;

export function installAdaptiveDisplay(get: () => DisplaySettings): {
  stop(): void;
  refresh(): void;
  readout(): DisplayReadout;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    readout: () => ({
      lux: null,
      sensorState: 'off' as const,
      phase: 'day' as const,
      temp: 0,
      contrast: 0,
      content: 0,
      sunrise: null,
      sunset: null,
    }),
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = document.documentElement;
  let lux: number | null = null;
  let sensorState: DisplayReadout['sensorState'] = 'off';
  let sensor: ALSInstance | null = null;
  let sensorAttempted = false;
  let content = 0;
  let contentDirty = true;
  let lastContentProbe = 0;
  let temp = 0;
  let contrast = 0;
  let phase: DisplayReadout['phase'] = 'day';
  let sunriseStr: string | null = null;
  let sunsetStr: string | null = null;
  let disposed = false;
  let probeTimer: ReturnType<typeof setTimeout> | undefined;
  let tickTimer: ReturnType<typeof setInterval> | undefined;

  const veil = document.createElement('div');
  veil.className = 'night-veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(veil);

  const mqMore = window.matchMedia('(prefers-contrast: more)');
  const mqLess = window.matchMedia('(prefers-contrast: less)');

  function releaseSensor(): void {
    try {
      sensor?.stop();
    } catch {
      /* ignore */
    }
    sensor = null;
    lux = null;
  }

  function startSensor(): void {
    sensorAttempted = true;
    const Ctor = (window as unknown as { AmbientLightSensor?: ALSCtor }).AmbientLightSensor;
    if (!Ctor) {
      sensorState = 'unsupported';
      return;
    }
    try {
      const instance = new Ctor({ frequency: 1 });
      instance.onreading = () => {
        if (disposed || sensor !== instance) return;
        lux = Number.isFinite(instance.illuminance) ? instance.illuminance : null;
        sensorState = 'active';
        apply(false);
      };
      instance.onerror = (e) => {
        if (disposed || sensor !== instance) return;
        releaseSensor();
        sensorState = e?.error?.name === 'NotAllowedError' ? 'denied' : 'error';
        apply(false);
      };
      instance.start();
      sensor = instance;
      sensorState = 'active';
    } catch (error) {
      releaseSensor();
      const name = (error as { name?: string } | null)?.name;
      sensorState = name === 'NotAllowedError' ? 'denied' : 'unsupported';
    }
  }

  function stopSensor(): void {
    releaseSensor();
    sensorAttempted = false;
    sensorState = 'off';
  }

  function schedule(s: DisplaySettings, now: Date): void {
    const t = now.getTime();
    if (s.lat !== null && s.lng !== null) {
      const sun = solarTimes(now, s.lat, s.lng);
      if (sun) {
        sunriseStr = new Date(sun.rise).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        sunsetStr = new Date(sun.set).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        const duskStart = sun.set - 30 * 60000;
        const duskEnd = sun.set + 90 * 60000;
        const dawnStart = sun.rise - 30 * 60000;
        const dawnEnd = sun.rise + 60 * 60000;
        if (t >= duskStart && t <= duskEnd) {
          temp = (t - duskStart) / (duskEnd - duskStart);
          phase = 'dusk';
        } else if (t > duskEnd || t < dawnStart) {
          temp = 1;
          phase = 'night';
        } else if (t >= dawnStart && t <= dawnEnd) {
          temp = 1 - (t - dawnStart) / (dawnEnd - dawnStart);
          phase = 'dawn';
        } else {
          temp = 0;
          phase = 'day';
        }
        return;
      }
    }
    sunriseStr = null;
    sunsetStr = null;
    const h = now.getHours() + now.getMinutes() / 60;
    const start = s.nightStart;
    const end = s.nightEnd;
    if (h >= start - 0.5 && h <= start + 1.5) {
      temp = clamp((h - (start - 0.5)) / 2, 0, 1);
      phase = 'dusk';
    } else if (h > start + 1.5 || h < end - 0.5) {
      temp = 1;
      phase = 'night';
    } else if (h >= end - 0.5 && h <= end + 0.5) {
      temp = clamp(1 - (h - (end - 0.5)), 0, 1);
      phase = 'dawn';
    } else {
      temp = 0;
      phase = 'day';
    }
  }

  function apply(forceContentProbe = false): void {
    if (disposed || document.visibilityState === 'hidden') return;
    const s = get();
    const now = new Date();
    const nowMs = now.getTime();
    const dark = (root.dataset.theme ?? 'dark') !== 'light';
    const b = dark ? BASE_DARK : BASE_LIGHT;

    if (s.sensor) {
      if (!sensor && !sensorAttempted) startSensor();
    } else if (sensor || sensorAttempted || sensorState !== 'off') {
      stopSensor();
    }

    schedule(s, now);
    if (s.mode === 'day') {
      temp = 0;
      phase = 'day';
    } else if (s.mode === 'night') {
      temp = clamp(Number.isFinite(s.warmthBias) ? s.warmthBias : 0.85, 0, 1);
      phase = 'night';
    } else if (s.mode === 'auto') {
      temp = clamp(temp + s.warmthBias * 0.35, 0, 1);
    }

    if (!s.contentAware) {
      content = 0;
      contentDirty = false;
    } else if (forceContentProbe || contentDirty || nowMs - lastContentProbe >= 2500) {
      content = contentBrightness();
      lastContentProbe = nowMs;
      contentDirty = false;
    }

    let k = s.contrastBias;
    if (mqMore.matches) k += 0.28;
    if (mqLess.matches) k -= 0.18;
    if (lux !== null) {
      if (lux < 8) k -= 0.14;
      else if (lux < 60) k -= 0.04;
      else if (lux < 400) k += 0.06;
      else if (lux < 1500) k += 0.16;
      else k += 0.26;
    }
    k += content * 0.12;
    k -= temp * 0.05;
    if (s.mode === 'contrast') k = Math.max(k, 0.85);
    contrast = clamp(k, -0.35, 1);

    const dir = dark ? 1 : -1;
    const set = (name: string, v: number): void => root.style.setProperty(name, v.toFixed(4));
    set('--l-base', clamp(b.base - dir * 0.05 * contrast, 0.04, 0.99));
    set('--l-elev', clamp(b.elev - dir * 0.04 * contrast, 0.05, 1));
    set('--l-overlay', clamp(b.overlay - dir * 0.03 * contrast, 0.06, 1));
    set('--l-inset', clamp(b.inset - dir * 0.05 * contrast, 0.03, 0.98));
    set('--l-border', clamp(b.border + dir * 0.12 * contrast, 0.1, 0.95));
    set('--l-border-soft', clamp(b.borderSoft + dir * 0.1 * contrast, 0.08, 0.96));
    set('--l-text', clamp(b.text + dir * 0.06 * contrast, 0.1, 1));
    set('--l-muted', clamp(b.muted + dir * 0.17 * contrast, 0.15, 0.95));
    set('--l-dim', clamp(b.dim + dir * 0.16 * contrast, 0.12, 0.9));
    set('--l-accent', clamp(b.accent + dir * 0.04 * contrast, 0.2, 0.95));
    set('--l-accent-strong', clamp(b.accentStrong + dir * 0.04 * contrast, 0.2, 0.98));
    set('--c-surface', clamp(b.cSurface * (1 - temp * 0.35), 0.004, 0.05));
    root.style.setProperty('--temp', temp.toFixed(3));
    root.style.setProperty('--dim-veil', (temp * clamp(s.veil, 0, 0.25)).toFixed(3));
    root.dataset.contrast = s.mode === 'contrast' || contrast > 0.5 ? 'high' : 'normal';
    root.dataset.phase = phase;
  }

  const probe = (): void => {
    if (disposed || document.visibilityState === 'hidden') return;
    contentDirty = true;
    clearTimeout(probeTimer);
    probeTimer = setTimeout(() => apply(true), 260);
  };

  function startLoop(): void {
    if (tickTimer !== undefined || disposed || document.visibilityState === 'hidden') return;
    tickTimer = setInterval(() => apply(false), 1000);
  }

  function stopLoop(): void {
    if (tickTimer !== undefined) {
      clearInterval(tickTimer);
      tickTimer = undefined;
    }
    clearTimeout(probeTimer);
  }

  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      stopLoop();
    } else {
      contentDirty = true;
      apply(true);
      startLoop();
    }
  };
  const onContrastChange = (): void => apply(false);

  const mo = new MutationObserver((recs) => {
    if (disposed || document.visibilityState === 'hidden') return;
    for (const r of recs) {
      if (r.type === 'attributes' && r.attributeName === 'data-theme') {
        apply(false);
        return;
      }
    }
    if (!isOverlayOnlyMutation(recs)) probe();
  });
  mo.observe(document.body, { childList: true, subtree: true });
  mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('scroll', probe, { capture: true, passive: true });
  window.addEventListener('resize', probe);
  mqMore.addEventListener('change', onContrastChange);
  mqLess.addEventListener('change', onContrastChange);
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();

  return {
    stop() {
      disposed = true;
      stopLoop();
      mo.disconnect();
      stopSensor();
      window.removeEventListener('scroll', probe, true);
      window.removeEventListener('resize', probe);
      mqMore.removeEventListener('change', onContrastChange);
      mqLess.removeEventListener('change', onContrastChange);
      document.removeEventListener('visibilitychange', onVisibility);
      veil.remove();
      for (const n of DISPLAY_CSS_PROPS) root.style.removeProperty(n);
      delete root.dataset.contrast;
      delete root.dataset.phase;
    },
    refresh: () => {
      contentDirty = true;
      apply(true);
    },
    readout: () => ({
      lux,
      sensorState,
      phase,
      temp,
      contrast,
      content,
      sunrise: sunriseStr,
      sunset: sunsetStr,
    }),
  };
}