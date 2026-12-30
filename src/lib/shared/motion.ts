import { tick } from 'svelte';
import type {
  FadeParams,
  FlyParams,
  ScaleParams,
  BlurParams,
  TransitionConfig,
} from 'svelte/transition';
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
export function isRtlDocument(element?: Element | null): boolean {
  if (typeof document === 'undefined') return false;
  const scopedDir = element?.closest?.('[dir]')?.getAttribute('dir');
  if (scopedDir === 'rtl' || scopedDir === 'ltr') return scopedDir === 'rtl';
  return document.documentElement.dir === 'rtl';
}

export function enterFly(
  axis: 'x' | 'y' = 'y',
  distance: Distance = 'small',
  element?: Element,
): FlyParams {
  const px = motionPx[distance];
  const sign = isRtlDocument(element) ? -1 : 1;
  return {
    ...timing(Intent.ENTER, element),
    x: axis === 'x' ? -px * sign : 0,
    y: axis === 'y' ? px : 0,
  };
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
  const sign = isRtlDocument(element) ? -1 : 1;
  return {
    ...timing(Intent.EXIT, element),
    x: axis === 'x' ? px * sign : 0,
    y: axis === 'y' ? -px : 0,
  };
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
  const activeNames = new Set<string>();
  function assign(element: HTMLElement | null, value: string) {
    if (!element || activeNames.has(value)) return;
    if (!names.has(element)) names.set(element, element.style.viewTransitionName);
    element.style.viewTransitionName = value;
    activeNames.add(value);
  }
  function restoreNames() {
    for (const [element, previous] of names) element.style.viewTransitionName = previous;
    names.clear();
    activeNames.clear();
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
  let hasActiveValues = false;
  let moTimer: ReturnType<typeof setTimeout> | undefined;
  const enabled = () =>
    !disposed &&
    document.visibilityState === 'visible' &&
    pointerPreference.matches &&
    !prefersReducedMotion(root) &&
    document.documentElement.dataset.perf !== 'budget' &&
    !window.matchMedia('(forced-colors: active)').matches;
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
    hasActiveValues = false;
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
    let anyActive = false;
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
      if (target.value > 0.001) anyActive = true;
      element.classList.toggle('is-anticipated', value > 0.03 && !unavailable);
      if (Math.abs(wanted - value) > 0.025) moving = true;
    }
    hasActiveValues = anyActive;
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
    if (pointer !== null || hasActiveValues) kick();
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
  let tickTimer: ReturnType<typeof setInterval> | undefined;

  function stopTicking(): void {
    if (tickTimer !== undefined) {
      clearInterval(tickTimer);
      tickTimer = undefined;
    }
  }

  function ensureTicking(): void {
    if (
      tickTimer !== undefined ||
      expanded ||
      document.visibilityState !== 'visible' ||
      !rendered.some((r) => !r.sticky && !r.leaving)
    ) {
      return;
    }
    tickTimer = setInterval(tick, 120);
  }

  function pauseAll(): void {
    const paused = expanded || document.visibilityState === 'hidden';
    host.classList.toggle('is-paused', paused);
    if (paused) stopTicking();
    else ensureTicking();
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
    if (!rendered.some((r) => !r.sticky && !r.leaving)) stopTicking();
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
    if (expanded || document.visibilityState === 'hidden') {
      stopTicking();
      return;
    }
    let hasLive = false;
    for (const r of [...rendered]) {
      if (r.sticky || r.leaving) continue;
      hasLive = true;
      r.remaining -= 120;
      if (r.remaining <= 0) dismiss(r);
    }
    if (!hasLive || !rendered.some((r) => !r.sticky && !r.leaving)) stopTicking();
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
    ensureTicking();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && expanded && rendered.length) dismiss(rendered[rendered.length - 1]);
  };
  const onVis = (): void => {
    pauseAll();
    if (document.visibilityState === 'visible') ensureTicking();
  };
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
  ensureTicking();

  return () => {
    notifyPush = null;
    stopTicking();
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
  '.ambient-light, .presence-layer, .toast-stack, .night-veil, .empty-scene, .empty-wave, ' +
  '.studio-rail, .display-dock, .light-dock, .dv-dock, .motion-dock, .generative-dock, ' +
  '.context-dock, .celebrate-dock, .hints-dock, .hint-layer, .hint-gesture, ' +
  '.ctx-guide, .ctx-trail, .celebrate-canvas, .paper-grain, .blue-cut';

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
      nodes.every(
        (node) => node instanceof Element && Boolean(node.closest(OVERLAY_MUTATION_SELECTOR)),
      )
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
    !prefersReducedMotion(root) &&
    document.documentElement.dataset.perf !== 'budget' &&
    document.documentElement.dataset.transparency !== 'reduced' &&
    !window.matchMedia('(forced-colors: active)').matches;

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
    if (lastMove > 0) {
      kick();
      return;
    }
    for (const t of targets.values()) {
      if (t.prox > 0.001) {
        kick();
        return;
      }
    }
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
    !prefersReducedMotion(root) &&
    document.documentElement.dataset.perf !== 'budget' &&
    document.documentElement.dataset.transparency !== 'reduced' &&
    !window.matchMedia('(forced-colors: active)').matches;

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
    const target =
      e.target instanceof HTMLElement ? e.target.closest<HTMLElement>(interactive) : null;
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

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export function solarTimes(
  now: Date,
  lat: number,
  lng: number,
): { rise: number; set: number } | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  )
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

export function installAdaptiveDisplay(
  get: () => DisplaySettings,
  forceHighContrast: () => boolean = () => false,
): {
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
  const written = new Map<string, string>();
  let lastContrast = '';
  let lastPhase = '';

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
    const themeName = root.dataset.theme ?? 'dark';
    const dark = themeName === 'dark';
    const b = lightBaseFor(themeName);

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
    const highContrast = s.mode === 'contrast' || forceHighContrast();
    if (highContrast) k = Math.max(k, 0.85);
    contrast = clamp(k, -0.35, 1);

    const dir = dark ? 1 : -1;
    const setRaw = (name: string, val: string): void => {
      if (written.get(name) === val) return;
      written.set(name, val);
      root.style.setProperty(name, val);
    };
    const set = (name: string, v: number): void => setRaw(name, v.toFixed(4));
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
    setRaw('--temp', temp.toFixed(3));
    setRaw('--dim-veil', (temp * clamp(s.veil, 0, 0.25)).toFixed(3));
    const nextContrast = highContrast || contrast > 0.5 ? 'high' : 'normal';
    if (nextContrast !== lastContrast) {
      lastContrast = nextContrast;
      root.dataset.contrast = nextContrast;
    }
    if (phase !== lastPhase) {
      lastPhase = phase;
      root.dataset.phase = phase;
    }
    if (s.mode === 'auto') startLoop();
    else stopLoop();
  }

  const probe = (): void => {
    if (disposed || document.visibilityState === 'hidden' || !get().contentAware) return;
    contentDirty = true;
    clearTimeout(probeTimer);
    probeTimer = setTimeout(() => apply(true), 260);
  };

  function startLoop(): void {
    if (
      tickTimer !== undefined ||
      disposed ||
      document.visibilityState === 'hidden' ||
      get().mode !== 'auto'
    ) {
      return;
    }
    tickTimer = setInterval(() => apply(false), 30_000);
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

/* ═══════════════════════════════════════════════════════════════════════
   DATA VISUALIZATION PALETTE — ألوان البيانات
   • 8 ألوان متمايزة إدراكيًا (OKLCH) تعمل في الفاتح والداكن
   • تدرّج سطوع + أنماط خط + علامات + تسميات مباشرة = تمييز بلا اعتماد على اللون وحده
   • Cross-fade: النسخة القديمة تتلاشى بينما الجديدة تظهر بالتداخل
   ═══════════════════════════════════════════════════════════════════════ */

export interface DataPaletteSettings {
  scheme: 'distinct' | 'workspace' | 'cvd' | 'mono';
  hueShift: number;
  chroma: number;
  spread: number;
  stroke: number;
  pattern: number;
  fade: number;
  overlap: number;
  patterns: boolean;
  labels: boolean;
  markers: boolean;
  grid: boolean;
  autoTick: boolean;
  corner: 'br' | 'bl' | 'tr' | 'tl';
}

export const defaultDataPalette: DataPaletteSettings = {
  scheme: 'distinct',
  hueShift: 0,
  chroma: 0.15,
  spread: 0.55,
  stroke: 2.2,
  pattern: 0.8,
  fade: 420,
  overlap: 0.7,
  patterns: true,
  labels: true,
  markers: true,
  grid: true,
  autoTick: true,
  corner: 'br',
};

export const DATA_HUES = [250, 200, 150, 105, 75, 40, 12, 320];
export const DATA_NAMES = [
  'Indigo',
  'Cyan',
  'Green',
  'Lime',
  'Amber',
  'Orange',
  'Crimson',
  'Magenta',
];
const CVD_HUES = [255, 215, 190, 95, 70, 45, 20, 300];
const DARK_L = [0.7, 0.79, 0.74, 0.85, 0.8, 0.72, 0.66, 0.77];
const LIGHT_L = [0.5, 0.58, 0.49, 0.63, 0.55, 0.47, 0.42, 0.53];
const DASHES = ['', '7 3', '2 3', '11 4 2 4', '1 4', '14 5', '4 2 1 2', '9 3 2 3'];
const MARKS = [
  'M0 -3.4A3.4 3.4 0 1 0 0 3.4A3.4 3.4 0 1 0 0 -3.4Z',
  'M-3 -3H3V3H-3Z',
  'M0 -3.6L3.3 2.6H-3.3Z',
  'M0 -3.6L3.4 0L0 3.6L-3.4 0Z',
  'M-3.2 -1H-1V-3.2H1V-1H3.2V1H1V3.2H-1V1H-3.2Z',
  'M0 -3.8L1.1 -1.1L3.8 0L1.1 1.1L0 3.8L-1.1 1.1L-3.8 0L-1.1 -1.1Z',
  'M-1.7 -3L1.7 -3L3.4 0L1.7 3L-1.7 3L-3.4 0Z',
  'M0 3.6L3.3 -2.6H-3.3Z',
];

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function dataColors(
  s: DataPaletteSettings,
  theme: 'dark' | 'light',
  wsHue: number,
): string[] {
  const baseL = theme === 'light' ? LIGHT_L : DARK_L;
  const out: string[] = [];
  for (let i = 0; i < 8; i++) {
    let h: number;
    let c = s.chroma;
    let l = baseL[i];
    if (s.scheme === 'cvd') h = CVD_HUES[i];
    else if (s.scheme === 'mono') {
      h = wsHue;
      c = s.chroma * (0.35 + (i % 4) * 0.22);
    } else if (s.scheme === 'workspace') h = wsHue + i * 41;
    else h = DATA_HUES[i];
    h = (h + s.hueShift + 360) % 360;
    const mid = (baseL[0] + baseL[7]) / 2;
    l = mid + (l - mid) * (0.35 + s.spread * 1.3);
    out.push(`oklch(${clamp01(l).toFixed(3)} ${Math.max(0.02, c).toFixed(3)} ${h.toFixed(1)})`);
  }
  return out;
}

interface GhostRec {
  ghost: SVGElement;
  timer: ReturnType<typeof setTimeout>;
}

export function installDataPalette(
  get: () => DataPaletteSettings,
  getWsHue: () => number = () => 200,
): { stop(): void; refresh(): void; colors(): string[]; ghosts(): number } {
  if (typeof document === 'undefined' || typeof window === 'undefined')
    return { stop: () => {}, refresh: () => {}, colors: () => [], ghosts: () => 0 };

  const root = document.documentElement;
  const ghostMap = new Map<SVGElement, GhostRec>();
  const charts = new Set<SVGSVGElement>();
  const observers = new Map<SVGSVGElement, MutationObserver>();
  let current: string[] = [];
  let applying = false;
  let disposed = false;
  let scanTimer: ReturnType<typeof setTimeout> | undefined;

  const theme = (): 'dark' | 'light' =>
    root.dataset.theme === 'light' || root.dataset.theme === 'warm' ? 'light' : 'dark';

  function seriesOf(svg: SVGSVGElement): SVGGraphicsElement[] {
    const all = svg.querySelectorAll<SVGGraphicsElement>('path, polyline, line, rect, circle');
    return Array.from(all).filter((el) => {
      if (el.classList.contains('dv-ghost') || el.classList.contains('flow-dot')) return false;
      if (el.closest('.dv-deco')) return false;
      if (el.tagName === 'rect' || el.tagName === 'circle') return el.hasAttribute('data-series');
      return true;
    });
  }

  function indexOf(el: SVGGraphicsElement, order: number): number {
    const explicit = el.getAttribute('data-dv');
    if (explicit !== null) {
      const n = Number(explicit);
      if (Number.isFinite(n)) return ((n % 8) + 8) % 8;
    }
    return order % 8;
  }

  function paint(svg: SVGSVGElement): void {
    const s = get();
    const list = seriesOf(svg);
    applying = true;
    list.forEach((el, i) => {
      const idx = indexOf(el, i);
      const color = current[idx];
      el.classList.add('dv-series');
      el.style.setProperty('--dv-c', color);
      const filled = el.tagName === 'rect' || el.tagName === 'circle';
      if (filled) {
        el.setAttribute('fill', color);
        el.setAttribute('stroke', 'none');
      } else {
        el.setAttribute('stroke', color);
        if (!el.hasAttribute('fill')) el.setAttribute('fill', 'none');
        el.style.strokeWidth = String(s.stroke);
        const dash = DASHES[idx];
        if (s.patterns && dash && s.pattern > 0.02) {
          const scaled = dash
            .split(' ')
            .map((n) => (Number(n) * (0.5 + s.pattern * 1.1)).toFixed(2))
            .join(' ');
          el.style.strokeDasharray = scaled;
        } else {
          el.style.strokeDasharray = '';
        }
      }
    });
    queueMicrotask(() => {
      applying = false;
    });
  }

  function decorate(svg: SVGSVGElement): void {
    svg.querySelector('.dv-deco')?.remove();
    const s = get();
    if (!svg.hasAttribute('data-dv-decorate')) return;
    if (!s.labels && !s.markers && !s.grid) return;
    const vb = (svg.getAttribute('viewBox') ?? '0 0 320 170').split(/\s+/).map(Number);
    const [vx, vy, vw, vh] = vb.length === 4 ? vb : [0, 0, 320, 170];
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'dv-deco');
    g.setAttribute('aria-hidden', 'true');

    if (s.grid) {
      for (let i = 1; i <= 4; i++) {
        const y = vy + (vh * i) / 5;
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        ln.setAttribute('x1', String(vx + 6));
        ln.setAttribute('x2', String(vx + vw - 6));
        ln.setAttribute('y1', y.toFixed(1));
        ln.setAttribute('y2', y.toFixed(1));
        ln.setAttribute('class', 'dv-gridline');
        g.appendChild(ln);
      }
    }

    const list = seriesOf(svg).filter((el) => el.tagName === 'polyline' || el.tagName === 'path');
    list.forEach((el, i) => {
      const idx = indexOf(el, i);
      const color = current[idx];
      let pts: { x: number; y: number }[] = [];
      if (el.tagName === 'polyline') {
        const raw = (el.getAttribute('points') ?? '').trim().split(/\s+/);
        pts = raw
          .map((p) => {
            const [x, y] = p.split(',').map(Number);
            return { x, y };
          })
          .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      } else {
        const path = el as SVGPathElement;
        try {
          const L = path.getTotalLength();
          for (let k = 0; k <= 11; k++) {
            const p = path.getPointAtLength((L * k) / 11);
            pts.push({ x: p.x, y: p.y });
          }
        } catch {
          pts = [];
        }
      }
      if (!pts.length) return;

      if (s.markers) {
        for (const k of [
          0,
          Math.floor(pts.length / 3),
          Math.floor((2 * pts.length) / 3),
          pts.length - 1,
        ]) {
          const p = pts[k];
          const m = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          m.setAttribute('d', MARKS[idx]);
          m.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
          m.setAttribute('fill', color);
          m.setAttribute('class', 'dv-marker');
          g.appendChild(m);
        }
      }
      if (s.labels) {
        const last = pts[pts.length - 1];
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', (last.x + 6).toFixed(1));
        t.setAttribute('y', (last.y + 3).toFixed(1));
        t.setAttribute('fill', color);
        t.setAttribute('class', 'dv-label');
        t.textContent = el.getAttribute('data-series') ?? DATA_NAMES[idx];
        g.appendChild(t);
      }
    });
    svg.appendChild(g);
  }

  function crossFade(el: SVGGraphicsElement, name: string, oldValue: string | null): void {
    const s = get();
    if (prefersReducedMotion() || !oldValue || s.fade < 40) return;
    if (ghostMap.size > 26) return;
    const prev = ghostMap.get(el);
    if (prev) {
      clearTimeout(prev.timer);
      prev.ghost.remove();
      ghostMap.delete(el);
    }

    const ghost = el.cloneNode(false) as SVGGraphicsElement;
    ghost.removeAttribute('id');
    ghost.removeAttribute('data-series');
    ghost.removeAttribute('data-dv');
    ghost.setAttribute(name, oldValue);
    ghost.setAttribute('class', 'dv-ghost');
    ghost.style.strokeDasharray = el.style.strokeDasharray;
    ghost.style.strokeWidth = el.style.strokeWidth;
    ghost.style.opacity = '1';
    el.parentNode?.insertBefore(ghost, el);

    const startOp = Math.max(0.05, 1 - s.overlap * 0.9);
    el.style.transition = 'none';
    el.style.opacity = String(startOp);
    ghost.style.transition = `opacity ${s.fade}ms cubic-bezier(0.4,0,1,1)`;
    requestAnimationFrame(() => {
      el.style.transition = `opacity ${s.fade}ms cubic-bezier(0,0,0.2,1), stroke ${s.fade}ms linear, fill ${s.fade}ms linear`;
      el.style.opacity = '1';
      ghost.style.opacity = '0';
    });
    const timer = setTimeout(() => {
      ghost.remove();
      ghostMap.delete(el);
    }, s.fade + 90);
    ghostMap.set(el, { ghost, timer });
  }

  function attach(svg: SVGSVGElement): void {
    if (charts.has(svg)) return;
    charts.add(svg);
    paint(svg);
    decorate(svg);
    const mo = new MutationObserver((recs) => {
      if (applying || disposed) return;
      let structural = false;
      for (const r of recs) {
        const t = r.target as SVGGraphicsElement;
        if (r.type === 'childList') {
          structural = true;
          continue;
        }
        if (t.classList?.contains('dv-ghost') || t.closest?.('.dv-deco')) continue;
        const a = r.attributeName ?? '';
        if (['d', 'points', 'height', 'y', 'width', 'x', 'cx', 'cy', 'r'].includes(a)) {
          crossFade(t, a, r.oldValue);
          structural = true;
        }
      }
      if (structural) {
        paint(svg);
        decorate(svg);
      }
    });
    mo.observe(svg, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['d', 'points', 'height', 'y', 'width', 'x', 'cx', 'cy', 'r'],
      childList: true,
      subtree: true,
    });
    observers.set(svg, mo);
  }

  function apply(): void {
    if (disposed) return;
    const s = get();
    current = dataColors(s, theme(), getWsHue());
    current.forEach((c, i) => root.style.setProperty(`--dv-${i + 1}`, c));
    root.style.setProperty('--dv-stroke', String(s.stroke));
    root.style.setProperty('--dv-fade', `${s.fade}ms`);
    root.style.setProperty(
      '--dv-ink',
      theme() === 'light' ? 'oklch(0.30 0.02 250)' : 'oklch(0.92 0.01 250)',
    );
    for (const svg of charts) {
      paint(svg);
      decorate(svg);
    }
  }

  function scan(): void {
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('svg[data-chart]')))
      attach(svg);
    apply();
  }

  const bodyMo = new MutationObserver((records) => {
    if (disposed || document.visibilityState === 'hidden' || isOverlayOnlyMutation(records)) return;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      if (!disposed && document.visibilityState === 'visible') scan();
    }, 220);
  });
  bodyMo.observe(document.body, { childList: true, subtree: true });
  const themeMo = new MutationObserver(apply);
  themeMo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  const onVis = (): void => {
    if (document.visibilityState === 'visible') scan();
  };
  document.addEventListener('visibilitychange', onVis);
  scan();

  return {
    stop() {
      disposed = true;
      clearTimeout(scanTimer);
      bodyMo.disconnect();
      themeMo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      for (const [, mo] of observers) mo.disconnect();
      observers.clear();
      for (const [, rec] of ghostMap) {
        clearTimeout(rec.timer);
        rec.ghost.remove();
      }
      ghostMap.clear();
      for (const svg of charts) svg.querySelector('.dv-deco')?.remove();
      charts.clear();
      for (let i = 1; i <= 8; i++) root.style.removeProperty(`--dv-${i}`);
      root.style.removeProperty('--dv-stroke');
      root.style.removeProperty('--dv-fade');
      root.style.removeProperty('--dv-ink');
    },
    refresh: apply,
    colors: () => current.slice(),
    ghosts: () => ghostMap.size,
  };
}
/* ═══════════════════════════════════════════════════════════════════════
   MODERN LIGHT MODE — وضع فاتح حديث + وضع فاتح دافئ (~5000K)
   لا أبيض نقي ولا أسود نقي: ورق مصبوغ بلطف ونص بحبر مزرق
   ═══════════════════════════════════════════════════════════════════════ */

export interface LightTokens {
  base: number;
  elev: number;
  overlay: number;
  inset: number;
  border: number;
  borderSoft: number;
  text: number;
  muted: number;
  dim: number;
  accent: number;
  accentStrong: number;
  cSurface: number;
}

export const lightPresets: Record<'dark' | 'light' | 'warm', LightTokens> = {
  dark: {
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
  },
  light: {
    base: 0.98,
    elev: 0.995,
    overlay: 0.965,
    inset: 0.955,
    border: 0.86,
    borderSoft: 0.91,
    text: 0.2,
    muted: 0.44,
    dim: 0.56,
    accent: 0.42,
    accentStrong: 0.36,
    cSurface: 0.005,
  },
  warm: {
    base: 0.975,
    elev: 0.99,
    overlay: 0.955,
    inset: 0.945,
    border: 0.85,
    borderSoft: 0.9,
    text: 0.22,
    muted: 0.45,
    dim: 0.58,
    accent: 0.42,
    accentStrong: 0.36,
    cSurface: 0.022,
  },
};

const LIGHT_DEFAULTS: Record<'dark' | 'light' | 'warm', LightTokens> = JSON.parse(
  JSON.stringify(lightPresets),
);

export function lightBaseFor(theme: string): LightTokens {
  return lightPresets[theme as 'dark' | 'light' | 'warm'] ?? lightPresets.dark;
}

export interface LightSettings {
  mode: 'dark' | 'light' | 'warm';
  kelvin: number;
  tint: number;
  textL: number;
  separation: number;
  contrast: number;
  lineH: number;
  tracking: number;
  measure: number;
  grain: boolean;
  blueCut: number;
  autoWarm: boolean;
}

export const defaultLight: LightSettings = {
  mode: 'light',
  kelvin: 7500,
  tint: 1,
  textL: 0.2,
  separation: 0.55,
  contrast: 0.06,
  lineH: 1.72,
  tracking: 0,
  measure: 66,
  grain: true,
  blueCut: 0,
  autoWarm: false,
};

export const KELVIN_PRESETS = [
  { k: 2700, label: '2700K شمعة' },
  { k: 4000, label: '4000K دافئ' },
  { k: 5000, label: '5000K قراءة' },
  { k: 6500, label: '6500K نهار' },
  { k: 7500, label: '7500K بارد' },
];

const lc = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export function kelvinToPaper(k: number): { hue: number; chroma: number } {
  const kk = lc(k, 2700, 7500);
  if (kk <= 5000) {
    const t = (kk - 2700) / 2300;
    return { hue: 60 + t * 20, chroma: 0.055 - t * 0.033 };
  }
  const t = (kk - 5000) / 2500;
  return { hue: 80 + t * 170, chroma: 0.022 - t * 0.017 };
}

export function installLightStudio(get: () => LightSettings): {
  stop(): void;
  refresh(): void;
  css(): string;
} {
  if (typeof document === 'undefined' || typeof window === 'undefined')
    return { stop: () => {}, refresh: () => {}, css: () => '' };
  const root = document.documentElement;
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined;

  const grain = document.createElement('div');
  grain.className = 'paper-grain';
  grain.setAttribute('aria-hidden', 'true');
  const blue = document.createElement('div');
  blue.className = 'blue-cut';
  blue.setAttribute('aria-hidden', 'true');
  document.body.append(grain, blue);

  let last: Record<string, string> = {};

  function apply(): void {
    const s = get();
    const d = LIGHT_DEFAULTS[s.mode];
    const dark = s.mode === 'dark';
    const dir = dark ? 1 : -1;
    const sep = 0.35 + s.separation * 1.3;

    let kelvin = s.kelvin;
    if (s.autoWarm && !dark) {
      const h = new Date().getHours() + new Date().getMinutes() / 60;
      const evening = h >= 17 ? Math.min(1, (h - 17) / 3) : h < 7 ? 1 : 0;
      kelvin = kelvin + (4200 - kelvin) * evening;
    }
    const paper = kelvinToPaper(kelvin);

    const t: LightTokens = {
      base: d.base,
      elev: lc(d.base + (d.elev - d.base) * sep, 0.03, 0.998),
      overlay: lc(d.base + (d.overlay - d.base) * sep, 0.03, 0.998),
      inset: lc(d.base + (d.inset - d.base) * sep, 0.03, 0.998),
      border: lc(d.border - dir * s.contrast * 0.2, 0.1, 0.96),
      borderSoft: lc(d.borderSoft - dir * s.contrast * 0.14, 0.08, 0.97),
      text: lc(s.textL + dir * s.contrast * 0.08, 0.08, 0.98),
      muted: lc(s.textL + dir * (0.24 - s.contrast * 0.2), 0.12, 0.94),
      dim: lc(s.textL + dir * (0.38 - s.contrast * 0.18), 0.14, 0.92),
      accent: lc(d.accent + dir * s.contrast * 0.05, 0.2, 0.95),
      accentStrong: lc(d.accentStrong + dir * s.contrast * 0.05, 0.18, 0.97),
      cSurface: dark ? d.cSurface : paper.chroma * s.tint,
    };
    Object.assign(lightPresets[s.mode], t);

    const vars: Record<string, string> = {
      '--l-base': t.base.toFixed(4),
      '--l-elev': t.elev.toFixed(4),
      '--l-overlay': t.overlay.toFixed(4),
      '--l-inset': t.inset.toFixed(4),
      '--l-border': t.border.toFixed(4),
      '--l-border-soft': t.borderSoft.toFixed(4),
      '--l-text': t.text.toFixed(4),
      '--l-muted': t.muted.toFixed(4),
      '--l-dim': t.dim.toFixed(4),
      '--l-accent': t.accent.toFixed(4),
      '--l-accent-strong': t.accentStrong.toFixed(4),
      '--c-surface': t.cSurface.toFixed(4),
      '--paper-h': (dark ? 250 : paper.hue).toFixed(1),
      '--paper-c': (dark ? 0.02 : paper.chroma * s.tint).toFixed(4),
      '--read-line': s.lineH.toFixed(2),
      '--read-track': `${s.tracking.toFixed(2)}px`,
      '--read-measure': `${Math.round(s.measure)}ch`,
      '--grain-op': s.grain && !dark ? '0.055' : '0',
      '--blue-cut': (s.blueCut * 0.17).toFixed(3),
      '--shadow-1': dark
        ? '0 2px 10px #0007'
        : `0 2px 10px oklch(${t.text} 0.02 ${paper.hue} / 0.09)`,
      '--shadow-2': dark
        ? '0 18px 50px #000a'
        : `0 18px 46px oklch(${t.text} 0.02 ${paper.hue} / 0.14)`,
      '--shadow-3': dark
        ? '0 25px 100px #0008'
        : `0 26px 80px oklch(${t.text} 0.02 ${paper.hue} / 0.18)`,
    };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    last = vars;
    root.dataset.theme = s.mode;
    root.dataset.paper = s.mode === 'warm' ? 'warm' : s.mode === 'light' ? 'cool' : 'dark';
    root.dataset.reading = s.lineH >= 1.6 ? 'on' : 'off';
  }

  const syncTimer = (): void => {
    if (disposed || document.visibilityState === 'hidden') {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
      return;
    }
    if (get().autoWarm) apply();
    if (timer === undefined) {
      timer = setInterval(() => {
        if (!disposed && document.visibilityState === 'visible' && get().autoWarm) apply();
      }, 60000);
    }
  };
  document.addEventListener('visibilitychange', syncTimer);
  apply();
  syncTimer();

  return {
    stop() {
      disposed = true;
      if (timer !== undefined) clearInterval(timer);
      document.removeEventListener('visibilitychange', syncTimer);
      grain.remove();
      blue.remove();
      for (const k of Object.keys(last)) root.style.removeProperty(k);
      delete root.dataset.paper;
      delete root.dataset.reading;
    },
    refresh: apply,
    css() {
      const s = get();
      const p = lightPresets[s.mode];
      const paper = kelvinToPaper(s.kelvin);
      const h = s.mode === 'dark' ? 250 : paper.hue;
      const c = s.mode === 'dark' ? 0.02 : paper.chroma * s.tint;
      return [
        `:root[data-theme='${s.mode}'] {`,
        `  --bg-base:      oklch(${p.base.toFixed(3)} ${c.toFixed(4)} ${h.toFixed(1)});`,
        `  --bg-elevated:  oklch(${p.elev.toFixed(3)} ${(c * 0.7).toFixed(4)} ${h.toFixed(1)});`,
        `  --bg-overlay:   oklch(${p.overlay.toFixed(3)} ${(c * 1.2).toFixed(4)} ${h.toFixed(1)});`,
        `  --bg-inset:     oklch(${p.inset.toFixed(3)} ${c.toFixed(4)} ${h.toFixed(1)});`,
        `  --border:       oklch(${p.border.toFixed(3)} ${(c * 1.6).toFixed(4)} ${h.toFixed(1)});`,
        `  --text-primary: oklch(${p.text.toFixed(3)} 0.02 ${h.toFixed(1)});`,
        `  --text-muted:   oklch(${p.muted.toFixed(3)} 0.022 ${h.toFixed(1)});`,
        `  --accent:       oklch(${p.accent.toFixed(3)} var(--ws-c) var(--ws-h));`,
        `}`,
      ].join('\n');
    },
  };
}
/* ═══════════════════════════════════════════════════════════════════════
   MOTION AS STATE — آلة حالة حركة: كل حالة حركة مميزة، والانتقال حركة
   الانتقالات محكومة بحراس + قنوات، فلا تتضارب حركتان على نفس الهدف
   ═══════════════════════════════════════════════════════════════════════ */

export type MotionStateName =
  | 'idle'
  | 'entering'
  | 'exiting'
  | 'moving'
  | 'feedback'
  | 'loading'
  | 'success'
  | 'error'
  | 'focus'
  | 'empty'
  | 'switching';

export type MotionEventName =
  | 'ENTER'
  | 'EXIT'
  | 'MOVE'
  | 'PRESS'
  | 'LOAD'
  | 'RESOLVE'
  | 'FAIL'
  | 'FOCUS'
  | 'BLUR'
  | 'EMPTY'
  | 'POPULATE'
  | 'SWITCH'
  | 'SETTLE'
  | 'RESET';

export type MaterialQuality = 'adaptive' | 'solid';
export type PerfBudgetMode = 'auto' | 'budget';
export type FocusMode = 'ring' | 'bounce' | 'slide';
export type MotionPersonality = 'custom' | 'fast' | 'calm' | 'playful';
export type MotionStyleSet = 'hyprforge' | 'soft' | 'snappy';
export type FlavorId = '' | 'vas-dark' | 'vas-light' | 'mocha' | 'macchiato' | 'frappe' | 'latte';

export const FLAVOR_IDS: readonly FlavorId[] = [
  '',
  'vas-dark',
  'vas-light',
  'mocha',
  'macchiato',
  'frappe',
  'latte',
] as const;

export function sanitizeFlavor(value: unknown): FlavorId {
  return typeof value === 'string' && (FLAVOR_IDS as readonly string[]).includes(value)
    ? (value as FlavorId)
    : '';
}

export interface MotionSettings {
  speed: number;
  durationScale: number;
  easing: 'auto' | 'standard' | 'decelerate' | 'accelerate' | 'spring' | 'emphasized';
  stagger: number;
  intensity: number;
  policy: 'replace' | 'queue' | 'coalesce';
  reduced: boolean;
  autoCycle: boolean;
  trace: boolean;
  personality: MotionPersonality;
  stiffness: number;
  damping: number;
  styleSet: MotionStyleSet;
  materialQuality: MaterialQuality;
  perfMode: PerfBudgetMode;
  scrollFx: boolean;
  focusMode: FocusMode;
  layeredBorders: boolean;
}

export const defaultMotionSettings: MotionSettings = {
  speed: 1,
  durationScale: 1,
  easing: 'auto',
  stagger: 34,
  intensity: 1,
  policy: 'replace',
  reduced: false,
  autoCycle: false,
  trace: true,
  personality: 'custom',
  stiffness: 100,
  damping: 20,
  styleSet: 'hyprforge',
  materialQuality: 'adaptive',
  perfMode: 'auto',
  scrollFx: true,
  focusMode: 'ring',
  layeredBorders: true,
};

export const PERSONALITY_PRESETS = {
  fast: { speed: 1.5, durationScale: 0.8, intensity: 0.9, stiffness: 320, damping: 28 },
  calm: { speed: 0.85, durationScale: 1.1, intensity: 0.55, stiffness: 110, damping: 24 },
  playful: { speed: 1.05, durationScale: 1.0, intensity: 1.15, stiffness: 360, damping: 16 },
} as const;

export const STYLE_SETS = {
  hyprforge: { open: 'ms-popin', close: 'ms-slidefade-out', tab: 'ms-slide' },
  soft: { open: 'ms-fade', close: 'ms-fade-out', tab: 'ms-slide' },
  snappy: { open: 'ms-popin', close: 'ms-popout', tab: 'ms-slide' },
} as const;

const MOTION_EASINGS: readonly MotionSettings['easing'][] = [
  'auto',
  'standard',
  'decelerate',
  'accelerate',
  'spring',
  'emphasized',
];
const MOTION_POLICIES: readonly MotionSettings['policy'][] = ['replace', 'queue', 'coalesce'];
const MOTION_PERSONALITIES: readonly MotionPersonality[] = ['custom', 'fast', 'calm', 'playful'];
const MOTION_STYLE_SETS: readonly MotionStyleSet[] = ['hyprforge', 'soft', 'snappy'];
const MATERIAL_QUALITIES: readonly MaterialQuality[] = ['adaptive', 'solid'];
const PERF_MODES: readonly PerfBudgetMode[] = ['auto', 'budget'];
const FOCUS_MODES: readonly FocusMode[] = ['ring', 'bounce', 'slide'];

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

export function sanitizeMotionSettings(raw: unknown): MotionSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...defaultMotionSettings };
  }
  const r = raw as Record<string, unknown>;
  return {
    speed: clampFinite(r.speed, 0.25, 2.5, defaultMotionSettings.speed),
    durationScale: clampFinite(r.durationScale, 0.4, 2.0, defaultMotionSettings.durationScale),
    easing: MOTION_EASINGS.includes(r.easing as MotionSettings['easing'])
      ? (r.easing as MotionSettings['easing'])
      : defaultMotionSettings.easing,
    stagger: Math.round(clampFinite(r.stagger, 0, 120, defaultMotionSettings.stagger)),
    intensity: clampFinite(r.intensity, 0, 1.5, defaultMotionSettings.intensity),
    policy: MOTION_POLICIES.includes(r.policy as MotionSettings['policy'])
      ? (r.policy as MotionSettings['policy'])
      : defaultMotionSettings.policy,
    reduced: typeof r.reduced === 'boolean' ? r.reduced : defaultMotionSettings.reduced,
    autoCycle: typeof r.autoCycle === 'boolean' ? r.autoCycle : defaultMotionSettings.autoCycle,
    trace: typeof r.trace === 'boolean' ? r.trace : defaultMotionSettings.trace,
    personality: MOTION_PERSONALITIES.includes(r.personality as MotionPersonality)
      ? (r.personality as MotionPersonality)
      : defaultMotionSettings.personality,
    stiffness: Math.round(clampFinite(r.stiffness, 40, 600, defaultMotionSettings.stiffness)),
    damping: Math.round(clampFinite(r.damping, 4, 80, defaultMotionSettings.damping)),
    styleSet: MOTION_STYLE_SETS.includes(r.styleSet as MotionStyleSet)
      ? (r.styleSet as MotionStyleSet)
      : defaultMotionSettings.styleSet,
    materialQuality: MATERIAL_QUALITIES.includes(r.materialQuality as MaterialQuality)
      ? (r.materialQuality as MaterialQuality)
      : defaultMotionSettings.materialQuality,
    perfMode: PERF_MODES.includes(r.perfMode as PerfBudgetMode)
      ? (r.perfMode as PerfBudgetMode)
      : defaultMotionSettings.perfMode,
    scrollFx: typeof r.scrollFx === 'boolean' ? r.scrollFx : defaultMotionSettings.scrollFx,
    focusMode: FOCUS_MODES.includes(r.focusMode as FocusMode)
      ? (r.focusMode as FocusMode)
      : defaultMotionSettings.focusMode,
    layeredBorders:
      typeof r.layeredBorders === 'boolean'
        ? r.layeredBorders
        : defaultMotionSettings.layeredBorders,
  };
}

export const MOTION_EVENTS: { id: MotionEventName; label: string }[] = [
  { id: 'ENTER', label: 'دخول' },
  { id: 'EXIT', label: 'خروج' },
  { id: 'MOVE', label: 'إزاحة' },
  { id: 'PRESS', label: 'ضغط' },
  { id: 'LOAD', label: 'تحميل' },
  { id: 'RESOLVE', label: 'نجاح' },
  { id: 'FAIL', label: 'خطأ' },
  { id: 'FOCUS', label: 'تركيز' },
  { id: 'BLUR', label: 'إلغاء تركيز' },
  { id: 'EMPTY', label: 'فراغ' },
  { id: 'POPULATE', label: 'امتلاء' },
  { id: 'SWITCH', label: 'تبديل مساحة' },
  { id: 'SETTLE', label: 'استقرار' },
  { id: 'RESET', label: 'تصفير' },
];

interface StateDef {
  label: string;
  duration: number;
  easing: keyof typeof motion.easing;
  channel: string;
  settle?: number;
}

const STATES: Record<MotionStateName, StateDef> = {
  idle: { label: 'سكون', duration: 200, easing: 'standard', channel: 'surface' },
  entering: { label: 'دخول', duration: 250, easing: 'decelerate', channel: 'surface', settle: 320 },
  exiting: { label: 'خروج', duration: 150, easing: 'accelerate', channel: 'surface', settle: 220 },
  moving: { label: 'إزاحة', duration: 250, easing: 'standard', channel: 'layout', settle: 320 },
  feedback: { label: 'تغذية', duration: 80, easing: 'standard', channel: 'item', settle: 150 },
  loading: { label: 'تحميل', duration: 400, easing: 'standard', channel: 'surface' },
  success: { label: 'نجاح', duration: 600, easing: 'spring', channel: 'surface', settle: 760 },
  error: { label: 'خطأ', duration: 200, easing: 'standard', channel: 'surface', settle: 420 },
  focus: { label: 'تركيز', duration: 250, easing: 'decelerate', channel: 'item' },
  empty: { label: 'فراغ', duration: 400, easing: 'decelerate', channel: 'surface' },
  switching: { label: 'تبديل', duration: 400, easing: 'emphasized', channel: 'shell', settle: 520 },
};

interface Edge {
  from: MotionStateName | '*';
  event: MotionEventName;
  to: MotionStateName;
}

const TRANSITIONS: Edge[] = [
  { from: '*', event: 'RESET', to: 'idle' },
  { from: '*', event: 'SWITCH', to: 'switching' },
  { from: 'idle', event: 'ENTER', to: 'entering' },
  { from: 'idle', event: 'EXIT', to: 'exiting' },
  { from: 'idle', event: 'MOVE', to: 'moving' },
  { from: 'idle', event: 'PRESS', to: 'feedback' },
  { from: 'idle', event: 'LOAD', to: 'loading' },
  { from: 'idle', event: 'FOCUS', to: 'focus' },
  { from: 'idle', event: 'EMPTY', to: 'empty' },
  { from: 'entering', event: 'LOAD', to: 'loading' },
  { from: 'entering', event: 'PRESS', to: 'feedback' },
  { from: 'moving', event: 'LOAD', to: 'loading' },
  { from: 'focus', event: 'LOAD', to: 'loading' },
  { from: 'focus', event: 'BLUR', to: 'idle' },
  { from: 'focus', event: 'PRESS', to: 'feedback' },
  { from: 'empty', event: 'POPULATE', to: 'entering' },
  { from: 'empty', event: 'ENTER', to: 'entering' },
  { from: 'loading', event: 'RESOLVE', to: 'success' },
  { from: 'loading', event: 'FAIL', to: 'error' },
  { from: 'success', event: 'ENTER', to: 'entering' },
  { from: 'error', event: 'LOAD', to: 'loading' },
  { from: '*', event: 'SETTLE', to: 'idle' },
];

const RING: MotionStateName[] = [
  'entering',
  'feedback',
  'exiting',
  'loading',
  'success',
  'error',
  'focus',
  'empty',
  'switching',
  'moving',
];

export const MOTION_NODES: { id: MotionStateName; label: string; x: number; y: number }[] = [
  { id: 'idle', label: STATES.idle.label, x: 170, y: 118 },
  ...RING.map((id, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / RING.length;
    return { id, label: STATES[id].label, x: 170 + Math.cos(a) * 96, y: 118 + Math.sin(a) * 86 };
  }),
];

export const MOTION_EDGES: { id: string; a: MotionStateName; b: MotionStateName; d: string }[] =
  RING.map((id) => {
    const n = MOTION_NODES.find((v) => v.id === id)!;
    const c = MOTION_NODES[0];
    const mx = (n.x + c.x) / 2;
    const my = (n.y + c.y) / 2;
    const dx = n.x - c.x;
    const dy = n.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const cx = mx - (dy / len) * 13;
    const cy = my + (dx / len) * 13;
    return {
      id: `idle:${id}`,
      a: 'idle' as MotionStateName,
      b: id,
      d: `M${c.x} ${c.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${n.x} ${n.y}`,
    };
  }).concat([
    { id: 'loading:success', a: 'loading', b: 'success', d: 'M266 118 Q290 100 314 118' },
    { id: 'loading:error', a: 'loading', b: 'error', d: 'M266 118 Q170 210 74 118' },
  ]);

export interface MotionTrace {
  t: number;
  from: MotionStateName;
  event: MotionEventName;
  to: MotionStateName;
  ok: boolean;
  target: string;
}

function framesFor(name: MotionStateName, k: number): Keyframe[] {
  const s = (v: number): number => v * k;
  switch (name) {
    case 'entering':
      return [
        { opacity: 0, transform: `translateY(${s(9)}px) scale(.985)` },
        { opacity: 1, transform: 'none' },
      ];
    case 'exiting':
      return [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: `translateY(${s(-5)}px) scale(.99)` },
      ];
    case 'moving':
      return [
        { opacity: 0.86, transform: `translateX(${s(-7)}px)` },
        { opacity: 1, transform: 'none' },
      ];
    case 'feedback':
      return [
        { transform: 'scale(1)' },
        { transform: `scale(${1 - 0.03 * k})`, offset: 0.45 },
        { transform: 'scale(1)' },
      ];
    case 'loading':
      return [{ opacity: 0.72 }, { opacity: 1, offset: 0.5 }, { opacity: 0.72 }];
    case 'success':
      return [
        { transform: `scale(${1 - 0.06 * k})` },
        { transform: `scale(${1 + 0.035 * k})`, offset: 0.55 },
        { transform: 'scale(1)' },
      ];
    case 'error':
      return [
        { transform: 'translateX(0)' },
        { transform: `translateX(${s(-5)}px)`, offset: 0.2 },
        { transform: `translateX(${s(5)}px)`, offset: 0.4 },
        { transform: `translateX(${s(-3)}px)`, offset: 0.65 },
        { transform: `translateX(${s(3)}px)`, offset: 0.85 },
        { transform: 'translateX(0)' },
      ];
    case 'focus':
      return [
        { transform: 'scale(1)' },
        { transform: `scale(${1 + 0.012 * k})`, offset: 0.5 },
        { transform: 'scale(1)' },
      ];
    case 'empty':
      return [
        { opacity: 0.55, transform: `translateY(${s(7)}px)` },
        { opacity: 1, transform: 'none' },
      ];
    case 'switching':
      return [{ opacity: Math.max(0.84, 1 - 0.14 * k) }, { opacity: 1 }];
    default:
      return [{ opacity: 1, transform: 'none' }];
  }
}

function isRootShellContainer(
  el: HTMLElement | null | undefined,
  root: HTMLElement,
  shell?: HTMLElement | null,
): boolean {
  if (!el) return false;
  return (
    el === shell ||
    el === root ||
    el === document.body ||
    el.id === 'main-content' ||
    el.classList.contains('app-shell')
  );
}

function shellOpacityFrames(name: MotionStateName, k: number): Keyframe[] | null {
  switch (name) {
    case 'switching':
    case 'moving':
    case 'entering':
    case 'empty':
      return [{ opacity: Math.max(0.88, 1 - 0.1 * k) }, { opacity: 1 }];
    case 'exiting':
      return [{ opacity: 1 }, { opacity: Math.max(0.9, 1 - 0.08 * k) }];
    case 'loading':
      return [{ opacity: 0.9 }, { opacity: 1, offset: 0.5 }, { opacity: 0.9 }];
    default:
      return null;
  }
}

interface Slot {
  anim: Animation | null;
  gen: number;
  queue: (() => void)[];
}

export function installMotionState(
  get: () => MotionSettings,
  opts: { stage?: HTMLElement | null | (() => HTMLElement | null); root?: HTMLElement } = {},
): {
  stop(): void;
  refresh(): void;
  send(e: MotionEventName, target?: HTMLElement | null): boolean;
  current(): MotionStateName;
  stats(): { active: number; queued: number; moves: number; blocked: number };
  subscribe(fn: (r: MotionTrace) => void): () => void;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    send: () => false,
    current: () => 'idle' as MotionStateName,
    stats: () => ({ active: 0, queued: 0, moves: 0, blocked: 0 }),
    subscribe: () => () => {},
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = opts.root ?? document.body;
  const resolveStage = (): HTMLElement | null =>
    (typeof opts.stage === 'function' ? opts.stage() : opts.stage) ??
    document.getElementById('main-content');
  const shell = document.querySelector<HTMLElement>('.app-shell');
  const slots = new Map<HTMLElement, Map<string, Slot>>();
  const subs = new Set<(r: MotionTrace) => void>();
  let state: MotionStateName = 'idle';
  let moves = 0;
  let blocked = 0;
  let disposed = false;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  let coalesceTimer: ReturnType<typeof setTimeout> | undefined;
  let pending: { e: MotionEventName; t: HTMLElement | null } | null = null;
  let cycleTimer: ReturnType<typeof setInterval> | undefined;
  let obsTimer: ReturnType<typeof setTimeout> | undefined;
  let selfWrite = false;

  const slotFor = (el: HTMLElement, ch: string): Slot => {
    let m = slots.get(el);
    if (!m) {
      m = new Map();
      slots.set(el, m);
    }
    let s = m.get(ch);
    if (!s) {
      s = { anim: null, gen: 0, queue: [] };
      m.set(ch, s);
    }
    return s;
  };

  const activeCount = (): number => {
    let n = 0;
    for (const [, m] of slots) for (const [, s] of m) if (s.anim?.playState === 'running') n++;
    return n;
  };
  const queuedCount = (): number => {
    let n = 0;
    for (const [, m] of slots) for (const [, s] of m) n += s.queue.length;
    return n;
  };

  function run(el: HTMLElement, name: MotionStateName, delay = 0): void {
    const s = get();
    const def = STATES[name];
    const slot = slotFor(el, def.channel);
    const reduce = s.reduced || prefersReducedMotion(root);
    const dur = reduce
      ? 0
      : Math.max(16, (def.duration * s.durationScale) / Math.max(0.15, s.speed));
    const easeKey = s.easing === 'auto' ? def.easing : s.easing;
    const easing = motion.easing[easeKey];

    const start = (): void => {
      const gen = ++slot.gen;
      slot.anim?.cancel();
      selfWrite = true;
      el.setAttribute('data-motion-state', name);
      queueMicrotask(() => {
        selfWrite = false;
      });
      if (reduce || typeof el.animate !== 'function') {
        if (slot.gen === gen) {
          slot.anim = null;
          drain(slot);
        }
        return;
      }
      const frames = isRootShellContainer(el, root, shell)
        ? shellOpacityFrames(name, s.intensity)
        : framesFor(name, s.intensity);
      if (!frames) {
        if (slot.gen === gen) {
          slot.anim = null;
          drain(slot);
        }
        return;
      }
      const anim = el.animate(frames, {
        duration: dur,
        easing,
        delay,
        fill: 'both',
      });
      slot.anim = anim;
      const settle = () => {
        if (slot.gen !== gen) return;
        if (slot.anim === anim) slot.anim = null;
        try {
          anim.cancel();
        } catch {
          /* finished */
        }
        drain(slot);
      };
      anim.finished.then(settle).catch(settle);
    };

    if (s.policy === 'queue' && slot.anim?.playState === 'running') {
      if (slot.queue.length < 6) slot.queue.push(start);
      return;
    }
    start();
  }

  function drain(slot: Slot): void {
    const next = slot.queue.shift();
    if (next) next();
  }

  function broadcast(name: MotionStateName, selector: string, cap = 14): void {
    const s = get();
    const list = Array.from(root.querySelectorAll<HTMLElement>(selector)).slice(0, cap);
    list.forEach((el, i) => run(el, name, s.reduced ? 0 : i * s.stagger));
  }

  function emit(rec: MotionTrace): void {
    for (const fn of subs) fn(rec);
  }

  function dispatch(
    e: MotionEventName,
    target?: HTMLElement | null,
    bypassCoalesce = false,
  ): boolean {
    if (disposed) return false;
    const s = get();
    if (!bypassCoalesce && s.policy === 'coalesce' && e !== 'RESET' && e !== 'SETTLE') {
      pending = { e, t: target ?? null };
      clearTimeout(coalesceTimer);
      coalesceTimer = setTimeout(() => {
        const p = pending;
        pending = null;
        if (p && !disposed) dispatch(p.e, p.t, true);
      }, 90);
      return true;
    }

    const edge =
      TRANSITIONS.find((t) => t.from === state && t.event === e) ??
      TRANSITIONS.find((t) => t.from === '*' && t.event === e);

    const stage = resolveStage();
    const el = target ?? stage ?? root;
    if (!edge) {
      blocked++;
      if (s.trace)
        emit({
          t: Date.now(),
          from: state,
          event: e,
          to: state,
          ok: false,
          target: el.className || el.tagName,
        });
      return false;
    }

    const from = state;
    state = edge.to;
    moves++;
    clearTimeout(settleTimer);

    const def = STATES[state];
    const host = def.channel === 'shell' ? (shell ?? el) : el;
    run(host, state);
    if (stage && host !== stage) run(stage, state);

    if (state === 'entering')
      broadcast('entering', '.idea-card, .source-card, .cluster-card, .vault-source');
    if (state === 'switching') broadcast('entering', '.nav-item.active, .sidebar-workspace', 6);
    if (state === 'moving') broadcast('moving', '.view-tabs a, .column-heading', 8);
    if (state === 'empty') broadcast('empty', '.empty-state, .column-empty', 6);

    if (def.settle) {
      settleTimer = setTimeout(
        () => dispatch('SETTLE', null, true),
        def.settle / Math.max(0.2, s.speed),
      );
    }
    if (s.trace)
      emit({
        t: Date.now(),
        from,
        event: e,
        to: state,
        ok: true,
        target: host.className || host.tagName,
      });
    return true;
  }

  const send = (e: MotionEventName, target?: HTMLElement | null): boolean =>
    dispatch(e, target, false);

  function refresh(): void {
    const s = get();
    clearInterval(cycleTimer);
    cycleTimer = undefined;
    if (
      s.autoCycle &&
      !disposed &&
      document.visibilityState === 'visible' &&
      !s.reduced &&
      !prefersReducedMotion(root)
    ) {
      const script: MotionEventName[] = [
        'ENTER',
        'PRESS',
        'LOAD',
        'RESOLVE',
        'MOVE',
        'FOCUS',
        'BLUR',
        'EMPTY',
        'POPULATE',
        'SWITCH',
      ];
      let i = 0;
      cycleTimer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          send(script[i % script.length]);
          i++;
        }
      }, 1500);
    }
  }

  const onClick = (ev: MouseEvent): void => {
    const t = (ev.target as HTMLElement | null)?.closest<HTMLElement>(
      '.button, .icon-button, .nav-item, .view-tabs a, .idea-card, .source-card',
    );
    if (t && !t.closest('.studio-rail, .motion-dock')) send('PRESS', t);
  };
  const onFocus = (ev: FocusEvent): void => {
    const t = ev.target as HTMLElement | null;
    if (
      t &&
      t.matches('button, a, input, select, textarea, [tabindex]') &&
      !t.closest('.studio-rail, .motion-dock')
    )
      send('FOCUS', t);
  };
  const onInvalid = (ev: Event): void => {
    const t = ev.target as HTMLElement | null;
    if (t) send('FAIL', t);
  };

  const mo = new MutationObserver((recs) => {
    if (
      selfWrite ||
      disposed ||
      document.visibilityState === 'hidden' ||
      isOverlayOnlyMutation(recs)
    )
      return;
    clearTimeout(obsTimer);
    obsTimer = setTimeout(() => {
      if (disposed || document.visibilityState === 'hidden') return;
      for (const r of recs) {
        const el = r.target as HTMLElement;
        if (!el || !el.getAttribute) continue;
        if (r.attributeName === 'data-motion-state') continue;
        if (el.getAttribute('aria-busy') === 'true' || el.classList.contains('is-loading')) {
          send('LOAD', el);
          return;
        }
        if (el.classList.contains('is-error')) {
          send('FAIL', el);
          return;
        }
        if (el.classList.contains('is-success')) {
          send('RESOLVE');
          return;
        }
      }
      const empty = root.querySelector('.empty-state, .column-empty');
      if (empty && state === 'idle') send('EMPTY');
      if (!empty && state === 'empty') send('POPULATE');
    }, 130);
  });

  const stopMotionPref = watchMotionPreference(refresh, root);
  document.addEventListener('visibilitychange', refresh);
  root.addEventListener('click', onClick, true);
  root.addEventListener('focusin', onFocus);
  root.addEventListener('invalid', onInvalid, true);
  mo.observe(root, {
    attributes: true,
    attributeFilter: ['class', 'aria-busy'],
    subtree: true,
    childList: true,
  });
  refresh();

  return {
    stop() {
      disposed = true;
      clearTimeout(settleTimer);
      clearTimeout(coalesceTimer);
      clearTimeout(obsTimer);
      clearInterval(cycleTimer);
      stopMotionPref();
      document.removeEventListener('visibilitychange', refresh);
      mo.disconnect();
      root.removeEventListener('click', onClick, true);
      root.removeEventListener('focusin', onFocus);
      root.removeEventListener('invalid', onInvalid, true);
      for (const [, m] of slots)
        for (const [, s] of m) {
          s.anim?.cancel();
          s.queue.length = 0;
        }
      slots.clear();
      subs.clear();
    },
    refresh,
    send,
    current: () => state,
    stats: () => ({ active: activeCount(), queued: queuedCount(), moves, blocked }),
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   GENERATIVE MOTION — حركة توليدية مبنية على البيانات
   • عدد العناصر يحدد إيقاع الدخول المتدرج (6 منحنيات توزيع)
   • نبض البيانات: كل مؤشر يتنفس بفترة = مقلوب معدل تحديثه الفعلي
   • السعة من مقدار التغيّر، والاضمحلال من عمر القراءة، والاضطراب من التقلب
   ═══════════════════════════════════════════════════════════════════════ */

export interface GenSettings {
  count: number;
  budget: number;
  curve: 'linear' | 'compress' | 'ease' | 'harmonic' | 'fibonacci' | 'golden';
  rateScale: number;
  amplitude: number;
  turbulence: number;
  halfLife: number;
  waveform: 'sine' | 'breath' | 'heartbeat' | 'spike';
  glow: number;
  density: 'compact' | 'cozy' | 'roomy';
  guides: boolean;
  paused: boolean;
  reduced: boolean;
  cap: number;
}

export const defaultGen: GenSettings = {
  count: 18,
  budget: 900,
  curve: 'harmonic',
  rateScale: 1,
  amplitude: 0.85,
  turbulence: 0.28,
  halfLife: 4.5,
  waveform: 'breath',
  glow: 0.6,
  density: 'cozy',
  guides: true,
  paused: false,
  reduced: false,
  cap: 28,
};

export interface PulseMetric {
  id: string;
  label: string;
  short: string;
  unit: string;
  value: number;
  decimals: number;
  rate: number;
  delta: number;
  volatility: number;
  series: number[];
  lastAt: number;
  nextAt: number;
  impulse: number;
  pulse: number;
  updates: number;
}

const METRIC_SEED: Omit<
  PulseMetric,
  'series' | 'lastAt' | 'nextAt' | 'impulse' | 'pulse' | 'updates'
>[] = [
  {
    id: 'ideas',
    label: 'الأفكار النشطة',
    short: 'أفكار',
    unit: 'فكرة',
    value: 128,
    decimals: 0,
    rate: 42,
    delta: 3.4,
    volatility: 0.35,
  },
  {
    id: 'gates',
    label: 'بوابات معتمدة',
    short: 'بوابات',
    unit: 'بوابة',
    value: 37,
    decimals: 0,
    rate: 18,
    delta: 1.2,
    volatility: 0.18,
  },
  {
    id: 'reviews',
    label: 'مراجعات معلّقة',
    short: 'مراجعة',
    unit: 'مراجعة',
    value: 9,
    decimals: 0,
    rate: 9,
    delta: -2.1,
    volatility: 0.42,
  },
  {
    id: 'assets',
    label: 'أصول المكتبة',
    short: 'أصول',
    unit: 'أصل',
    value: 1932,
    decimals: 0,
    rate: 60,
    delta: 5.8,
    volatility: 0.22,
  },
  {
    id: 'coverage',
    label: 'تغطية التوزيع',
    short: 'تغطية',
    unit: '%',
    value: 78.4,
    decimals: 1,
    rate: 6,
    delta: 0.9,
    volatility: 0.12,
  },
  {
    id: 'accuracy',
    label: 'دقة المراجعة',
    short: 'دقة',
    unit: '%',
    value: 94.0,
    decimals: 1,
    rate: 24,
    delta: 2.6,
    volatility: 0.16,
  },
  {
    id: 'latency',
    label: 'زمن الاستجابة',
    short: 'زمن',
    unit: 'ms',
    value: 240,
    decimals: 0,
    rate: 120,
    delta: -4.7,
    volatility: 0.66,
  },
  {
    id: 'handoffs',
    label: 'حزم الانتقال',
    short: 'حزم',
    unit: 'حزمة',
    value: 15,
    decimals: 0,
    rate: 3,
    delta: 0.4,
    volatility: 0.08,
  },
];

const CASCADE_SEL = '[data-cascade], .board-columns, .source-grid, .cluster-grid, .vault-grid';
const INDICATOR_SEL =
  '.vault-stats strong, .cluster-metrics strong, .column-count, .pipeline-summary strong, .score-ring > span';

function genRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function staggerDelays(
  count: number,
  budget: number,
  curve: GenSettings['curve'],
): number[] {
  const n = Math.max(1, Math.floor(count));
  if (curve === 'linear') {
    const step = budget / Math.max(6, n);
    return Array.from({ length: n }, (_, i) => i * step);
  }
  if (curve === 'compress') return Array.from({ length: n }, (_, i) => (i * budget) / n);
  if (curve === 'golden')
    return Array.from({ length: n }, (_, i) => ((i * 0.6180339887) % 1) * budget);

  const w: number[] = [];
  let fa = 1,
    fb = 1;
  for (let i = 0; i < n; i++) {
    if (curve === 'ease') w.push(Math.pow(i + 1, -0.65));
    else if (curve === 'harmonic') w.push(1 / (i + 1));
    else {
      w.push(fa);
      const t = fa + fb;
      fa = fb;
      fb = t;
    }
  }
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  return w.map((v) => {
    const d = acc;
    acc += (v / sum) * budget;
    return d;
  });
}

function wave(p: number, kind: GenSettings['waveform']): number {
  const x = p - Math.floor(p);
  switch (kind) {
    case 'sine':
      return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
    case 'breath':
      return Math.pow(Math.sin(Math.PI * x), 1.6);
    case 'heartbeat': {
      const g = (c: number, w: number): number => Math.exp(-((x - c) ** 2) / (2 * w * w));
      return Math.min(1, g(0.12, 0.045) + 0.62 * g(0.31, 0.055));
    }
    case 'spike':
      return Math.exp(-((x - 0.07) ** 2) / 0.0022);
    default:
      return 0;
  }
}

export interface GenSnapshot {
  now: number;
  metrics: PulseMetric[];
  events: Record<string, number[]>;
  timing: { count: number; first: number; last: number; total: number };
  ups: number;
  running: number;
}

export function installGenerativeMotion(
  get: () => GenSettings,
  opts: { root?: HTMLElement; active?: () => boolean } = {},
): {
  stop(): void;
  refresh(): void;
  replay(): void;
  reseed(seed?: number): void;
  snapshot(): GenSnapshot;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    replay: () => {},
    reseed: () => {},
    snapshot: (): GenSnapshot => ({
      now: 0,
      metrics: [],
      events: {},
      timing: { count: 0, first: 0, last: 0, total: 0 },
      ups: 0,
      running: 0,
    }),
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = opts.root ?? document.body;
  let seed = 20260416;
  let rnd = genRng(seed);
  let metrics: PulseMetric[] = [];
  const events: Record<string, number[]> = {};
  const anims = new Set<Animation>();
  const counts = new WeakMap<HTMLElement, number>();
  let raf = 0,
    last = 0,
    disposed = false;
  let obsTimer: ReturnType<typeof setTimeout> | undefined;
  let visible = true;

  function build(): void {
    rnd = genRng(seed);
    const now = performance.now();
    metrics = METRIC_SEED.map((m) => {
      const period = 60000 / Math.max(0.5, m.rate);
      const series = Array.from({ length: 14 }, (_, i) =>
        Math.max(0, m.value * (0.86 + rnd() * 0.26) + Math.sin(i / 2) * m.value * 0.03),
      );
      events[m.id] = [];
      return {
        ...m,
        series,
        lastAt: now - rnd() * period,
        nextAt: now + rnd() * period,
        impulse: 0,
        pulse: 0,
        updates: 0,
      };
    });
  }

  const periodOf = (m: PulseMetric): number =>
    Math.min(9000, Math.max(220, 60000 / Math.max(0.4, m.rate * get().rateScale)));

  function targets(): Map<string, HTMLElement[]> {
    const map = new Map<string, HTMLElement[]>();
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-pulse-id]'))) {
      const id = el.getAttribute('data-pulse-id') ?? '';
      const list = map.get(id) ?? [];
      list.push(el);
      map.set(id, list);
    }
    const real = Array.from(root.querySelectorAll<HTMLElement>(INDICATOR_SEL));
    real.forEach((el, i) => {
      const id = metrics[i % metrics.length]?.id;
      if (!id) return;
      const list = map.get(id) ?? [];
      list.push(el);
      map.set(id, list);
    });
    return map;
  }

  let cache: Map<string, HTMLElement[]> = new Map();
  let cacheAt = 0;
  let lastGlow = '';

  const isStudioActive = (): boolean => (opts.active ? opts.active() : true);
  const shouldAnimate = (): boolean => {
    const s = get();
    return (
      !disposed &&
      visible &&
      isStudioActive() &&
      !s.paused &&
      !s.reduced &&
      !prefersReducedMotion(root) &&
      document.documentElement.dataset.perf !== 'budget'
    );
  };

  function clearPulseVars(): void {
    for (const [, list] of cache) {
      for (const el of list) {
        el.style.setProperty('--pulse', '0');
        el.style.setProperty('--impulse', '0');
      }
    }
  }

  function frame(now: number): void {
    raf = 0;
    if (!shouldAnimate()) {
      clearPulseVars();
      return;
    }
    const s = get();
    const dt = Math.min(80, now - last || 16);
    last = now;

    if (cacheAt === 0 || now - cacheAt > 900) {
      cache = targets();
      cacheAt = now;
    }
    if (cache.size === 0 && !opts.active) return;

    for (const m of metrics) {
      const period = periodOf(m);
      if (now >= m.nextAt) {
        const drift = (rnd() - 0.48) * m.volatility * m.value * 0.06;
        const next = Math.max(0, m.value + drift);
        m.delta = m.value === 0 ? 0 : ((next - m.value) / m.value) * 100;
        m.value = next;
        m.series = [...m.series.slice(-13), next];
        m.lastAt = now;
        m.impulse = 1;
        m.updates++;
        const jitter = 1 + (rnd() - 0.5) * s.turbulence * 0.8;
        m.nextAt = now + period * jitter;
        const list = events[m.id] ?? [];
        list.push(now);
        events[m.id] = list.slice(-34);
      }
      const age = now - m.lastAt;
      const decay = Math.exp(-age / Math.max(300, s.halfLife * 1000));
      const strength = Math.min(1, Math.abs(m.delta) / 6) * 0.65 + 0.35;
      const turb = 1 + Math.sin(now / 340 + m.rate) * s.turbulence * 0.22;
      m.pulse = wave((now - m.lastAt) / period, s.waveform) * s.amplitude * strength * decay * turb;
      m.impulse *= Math.exp(-dt / 230);
    }

    for (const m of metrics) {
      for (const el of cache.get(m.id) ?? []) {
        el.style.setProperty('--pulse', m.pulse.toFixed(3));
        el.style.setProperty('--impulse', m.impulse.toFixed(3));
      }
    }
    const glowStr = s.glow.toFixed(2);
    if (glowStr !== lastGlow) {
      lastGlow = glowStr;
      root.style.setProperty('--gen-glow', glowStr);
    }

    if (shouldAnimate()) raf = requestAnimationFrame(frame);
  }

  function kick(): void {
    if (!shouldAnimate()) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearPulseVars();
      return;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function replay(): void {
    const s = get();
    if (s.reduced || prefersReducedMotion()) return;
    const containers = Array.from(root.querySelectorAll<HTMLElement>(CASCADE_SEL));
    let items: HTMLElement[] = [];
    for (const c of containers) {
      counts.set(c, c.children.length);
      for (const child of Array.from(c.children)) {
        if (child instanceof HTMLElement) items.push(child);
      }
    }
    items = items.slice(0, Math.max(1, s.cap));
    const delays = staggerDelays(items.length, s.budget, s.curve);
    const dur = Math.max(150, 280 / Math.max(0.25, s.rateScale));
    items.forEach((el, i) => {
      if (typeof el.animate !== 'function') return;
      const a = el.animate(
        [
          {
            opacity: 0,
            transform: `translateY(${(7 + 7 * s.amplitude).toFixed(1)}px) scale(.972)`,
          },
          { opacity: 1, transform: 'none' },
        ],
        { duration: dur, delay: delays[i], easing: motion.easing.decelerate, fill: 'both' },
      );
      anims.add(a);
      const done = (): void => {
        anims.delete(a);
        try {
          a.cancel();
        } catch {
          /* done */
        }
      };
      a.finished.then(done).catch(done);
    });
  }

  const mo = new MutationObserver((recs) => {
    let dirty = false;
    for (const r of recs) {
      const t = r.target as HTMLElement;
      if (!t || !(t instanceof HTMLElement)) continue;
      const host = t.matches(CASCADE_SEL) ? t : t.closest<HTMLElement>(CASCADE_SEL);
      if (host) {
        dirty = true;
        break;
      }
    }
    if (!dirty) return;
    clearTimeout(obsTimer);
    obsTimer = setTimeout(() => {
      let changed = false;
      for (const c of Array.from(root.querySelectorAll<HTMLElement>(CASCADE_SEL))) {
        const prev = counts.get(c);
        if (prev !== c.children.length) {
          counts.set(c, c.children.length);
          changed = true;
        }
      }
      if (changed) replay();
    }, 170);
  });

  const onVis = (): void => {
    visible = document.visibilityState === 'visible';
    if (!shouldAnimate()) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearPulseVars();
    } else {
      kick();
    }
  };

  build();
  cache = targets();
  const stopMotionPref = watchMotionPreference(onVis, root);
  mo.observe(root, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', onVis);
  onVis();

  return {
    stop() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(obsTimer);
      stopMotionPref();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      for (const a of anims) {
        try {
          a.cancel();
        } catch {
          /* done */
        }
      }
      anims.clear();
      for (const [, list] of cache)
        for (const el of list) {
          el.style.removeProperty('--pulse');
          el.style.removeProperty('--impulse');
        }
      root.style.removeProperty('--gen-glow');
    },
    refresh() {
      cacheAt = 0;
      kick();
    },
    replay,
    reseed(next?: number) {
      seed = next ?? Math.floor(Math.random() * 1e9);
      build();
      cacheAt = 0;
      replay();
    },
    snapshot() {
      const s = get();
      const d = staggerDelays(s.count, s.budget, s.curve);
      const ups = metrics.reduce((a, m) => a + (m.rate * s.rateScale) / 60, 0);
      return {
        now: performance.now(),
        metrics: metrics.map((m) => ({ ...m, series: m.series.slice() })),
        events: Object.fromEntries(Object.entries(events).map(([k, v]) => [k, v.slice()])),
        timing: {
          count: d.length,
          first: d[0] ?? 0,
          last: d[d.length - 1] ?? 0,
          total: (d[d.length - 1] ?? 0) + 280,
        },
        ups,
        running: anims.size,
      };
    },
  };
}
/* ═══════════════════════════════════════════════════════════════════════
   CONTEXTUAL / DIRECTIONAL MOTION — الانتقالات السياقية
   الهندسة تحكم الحركة: موضع العنصر الجديد بالنسبة للقديم يحدد اتجاه الدخول
   ═══════════════════════════════════════════════════════════════════════ */

export type CtxDir =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right'
  | 'center'
  | 'forward'
  | 'back';

export interface CtxSettings {
  distance: number;
  duration: number;
  easing: 'auto' | 'standard' | 'decelerate' | 'accelerate' | 'spring' | 'emphasized';
  scaleFrom: number;
  tilt: number;
  stagger: number;
  fade: number;
  /** @deprecated Removed interpolated blur keyframes in UIF-02 Slice 2; kept optional for storage compatibility. */
  blur?: number;
  overshoot: number;
  depth: number;
  originAware: boolean;
  flip: boolean;
  trails: boolean;
  guides: boolean;
  reduced: boolean;
  paused: boolean;
  scope: 'auto' | 'rails' | 'tabs' | 'overlays' | 'all';
}

export const defaultCtx: CtxSettings = {
  distance: 26,
  duration: 320,
  easing: 'auto',
  scaleFrom: 0.97,
  tilt: 1.6,
  stagger: 30,
  fade: 0.05,
  blur: 0,
  overshoot: 0.45,
  depth: 12,
  originAware: true,
  flip: true,
  trails: true,
  guides: true,
  reduced: false,
  paused: false,
  scope: 'all',
};

export const CTX_DIRS: { id: CtxDir; label: string; glyph: string; vx: number; vy: number }[] = [
  { id: 'up-left', label: 'أعلى يسار', glyph: '↖', vx: -0.72, vy: -0.72 },
  { id: 'up', label: 'من الأعلى', glyph: '↑', vx: 0, vy: -1 },
  { id: 'up-right', label: 'أعلى يمين', glyph: '↗', vx: 0.72, vy: -0.72 },
  { id: 'left', label: 'من اليسار', glyph: '←', vx: -1, vy: 0 },
  { id: 'center', label: 'من المركز', glyph: '◎', vx: 0, vy: 0 },
  { id: 'right', label: 'من اليمين', glyph: '→', vx: 1, vy: 0 },
  { id: 'down-left', label: 'أسفل يسار', glyph: '↙', vx: -0.72, vy: 0.72 },
  { id: 'down', label: 'من الأسفل', glyph: '↓', vx: 0, vy: 1 },
  { id: 'down-right', label: 'أسفل يمين', glyph: '↘', vx: 0.72, vy: 0.72 },
  { id: 'forward', label: 'تقدّم للعمق', glyph: '⊕', vx: 0, vy: 0 },
  { id: 'back', label: 'رجوع للخلف', glyph: '⊖', vx: 0, vy: 0 },
];

const CTX_VEC = new Map(CTX_DIRS.map((d) => [d.id, d]));

export function ctxVector(dir: CtxDir): { x: number; y: number } {
  const d = CTX_VEC.get(dir) ?? CTX_VEC.get('center')!;
  return { x: d.vx, y: d.vy };
}

export function ctxDirectionFrom(
  from: DOMRect | null,
  to: DOMRect | null,
): { dir: CtxDir; dx: number; dy: number; angle: number } {
  if (!from || !to) return { dir: 'center', dx: 0, dy: 0, angle: 0 };
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < 6 && ay < 6) return { dir: 'center', dx, dy, angle };
  if (ax > ay * 1.6) return { dir: dx > 0 ? 'right' : 'left', dx, dy, angle };
  if (ay > ax * 1.6) return { dir: dy > 0 ? 'down' : 'up', dx, dy, angle };
  const v = dx > 0 ? (dy > 0 ? 'down-right' : 'up-right') : dy > 0 ? 'down-left' : 'up-left';
  return { dir: v as CtxDir, dx, dy, angle };
}

const EDGE_MAP: Record<string, CtxDir> = {
  '.dropdown': 'up-right',
  '.command-results': 'up-right',
  '.notification-popover': 'up-right',
  '.idea-dialog': 'center',
  '.toast-item': 'right',
  '.toast-stack': 'right',
  '.nav-branch': 'left',
  '.sidebar': 'left',
  '.inbox-panel': 'left',
  '.agent-panel': 'right',
  '.inspector-content': 'right',
  '.inspector-hero': 'right',
  '.presence-dock': 'down',
  '.display-dock': 'down',
  '.dv-dock': 'down',
  '.light-dock': 'down',
  '.motion-dock': 'down',
  '.generative-dock': 'down',
  '.context-dock': 'down',
  '.ws-palette-pop': 'up',
  '.expanded-filters': 'up',
};
const CTX_WATCH = Object.keys(EDGE_MAP).join(', ');

const RAIL_SEL =
  '.nav-branch, .sidebar, .inbox-panel, .agent-panel, .inspector-content, .inspector-hero';
const TAB_SEL =
  '.view-tabs a, .agent-mode-tabs button, .agent-categories button, .segmented-control button';
const OVERLAY_SEL =
  '.dropdown, .command-results, .notification-popover, .idea-dialog, .toast-item, .ws-palette-pop';

export interface CtxTrace {
  t: number;
  dir: CtxDir;
  dx: number;
  dy: number;
  target: string;
  mode: 'enter' | 'exit' | 'flip' | 'auto';
}

/* Pure transform + opacity keyframes (zero interpolated filter/blur). */
export function ctxFrames(dir: CtxDir, s: CtxSettings, exit: boolean): Keyframe[] {
  const v = ctxVector(dir);
  const d = s.distance;
  const tx = v.x * d;
  const ty = v.y * d;
  const near: Keyframe = { translate: '0px 0px', scale: '1', rotate: '0deg', opacity: 1 };
  let far: Keyframe = {
    translate: `${tx.toFixed(1)}px ${ty.toFixed(1)}px`,
    scale: String(s.scaleFrom),
    rotate: `${(v.x * s.tilt).toFixed(2)}deg`,
    opacity: s.fade,
  };
  if (dir === 'center') far = { ...far, translate: '0px 0px', scale: String(s.scaleFrom) };
  if (dir === 'forward')
    far = { ...far, translate: '0px 0px', scale: String(1 + s.depth / 100), opacity: s.fade };
  if (dir === 'back')
    far = {
      ...far,
      translate: '0px 0px',
      scale: String(Math.max(0.5, 1 - s.depth / 100)),
      opacity: s.fade,
    };

  if (exit)
    return s.overshoot > 0.02
      ? [
          near,
          {
            ...far,
            translate: `${(tx * 0.18).toFixed(1)}px ${(ty * 0.18).toFixed(1)}px`,
            offset: 0.22,
          },
          far,
        ]
      : [near, far];

  return s.overshoot > 0.02
    ? [
        far,
        {
          ...near,
          translate: `${(-tx * s.overshoot * 0.14).toFixed(1)}px ${(-ty * s.overshoot * 0.14).toFixed(1)}px`,
          offset: 0.7,
        },
        near,
      ]
    : [far, near];
}

export function installContextualTransitions(
  get: () => CtxSettings,
  opts: { root?: HTMLElement } = {},
): {
  stop(): void;
  refresh(): void;
  enter(el: HTMLElement | null, dir?: CtxDir): void;
  exit(el: HTMLElement | null, dir?: CtxDir): void;
  demo(dir: CtxDir): void;
  flip(el: HTMLElement | null, mutate: () => void): void;
  openFrom(source: HTMLElement | null, target: HTMLElement | null): void;
  stats(): { active: number; moves: number; dir: CtxDir; dx: number; dy: number };
  subscribe(fn: (r: CtxTrace) => void): () => void;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    enter: () => {},
    exit: () => {},
    demo: () => {},
    flip: (_e: HTMLElement | null, m: () => void) => m(),
    openFrom: () => {},
    stats: () => ({ active: 0, moves: 0, dir: 'center' as CtxDir, dx: 0, dy: 0 }),
    subscribe: () => () => {},
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = opts.root ?? document.body;
  const running = new Map<HTMLElement, Animation>();
  const generations = new Map<HTMLElement, number>();
  const savedWillChange = new Map<HTMLElement, string>();
  const subs = new Set<(r: CtxTrace) => void>();
  const transient = new Set<HTMLElement>();
  const transientTimers = new Set<ReturnType<typeof setTimeout>>();
  let origin: DOMRect | null = null;
  let tabIndex = 0;
  let lastDir: CtxDir = 'center';
  let lastDx = 0,
    lastDy = 0,
    moves = 0;
  let disposed = false;
  let obsTimer: ReturnType<typeof setTimeout> | undefined;
  let selfWrite = false;

  const supportsTranslate =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('translate', '1px 1px');

  function emit(r: CtxTrace): void {
    for (const fn of subs) fn(r);
  }

  function releaseElement(el: HTMLElement, expectedGen?: number): void {
    if (expectedGen !== undefined && generations.get(el) !== expectedGen) return;
    running.delete(el);
    generations.delete(el);
    selfWrite = true;
    el.removeAttribute('data-ctx-dir');
    if (savedWillChange.has(el)) {
      const prev = savedWillChange.get(el)!;
      savedWillChange.delete(el);
      if (prev) el.style.willChange = prev;
      else el.style.removeProperty('will-change');
    }
    queueMicrotask(() => {
      selfWrite = false;
    });
  }

  function cancelAllActive(): void {
    for (const [el, a] of [...running.entries()]) {
      try {
        a.cancel();
      } catch {
        /* ok */
      }
      releaseElement(el);
    }
    for (const el of [...generations.keys()]) releaseElement(el);
  }

  function decorate(el: HTMLElement, dir: CtxDir, angle: number): void {
    const s = get();
    if (
      disposed ||
      document.visibilityState === 'hidden' ||
      s.reduced ||
      prefersReducedMotion(root)
    )
      return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (s.guides) {
      const g = document.createElement('div');
      g.className = 'ctx-guide';
      g.setAttribute('aria-hidden', 'true');
      g.style.left = `${r.left + r.width / 2}px`;
      g.style.top = `${r.top + r.height / 2}px`;
      g.style.setProperty('--ctx-a', `${angle.toFixed(1)}deg`);
      const arrowEl = document.createElement('span');
      arrowEl.className = 'ctx-arrow';
      g.appendChild(arrowEl);
      document.body.appendChild(g);
      transient.add(g);
      const t = setTimeout(() => {
        transientTimers.delete(t);
        g.remove();
        transient.delete(g);
      }, 620);
      transientTimers.add(t);
    }
    if (s.trails) {
      const v = ctxVector(dir);
      const trail = document.createElement('div');
      trail.className = 'ctx-trail';
      trail.setAttribute('aria-hidden', 'true');
      trail.style.left = `${r.left}px`;
      trail.style.top = `${r.top}px`;
      trail.style.width = `${r.width}px`;
      trail.style.height = `${r.height}px`;
      trail.style.setProperty('--ctx-tx', `${(-v.x * s.distance * 1.6).toFixed(1)}px`);
      trail.style.setProperty('--ctx-ty', `${(-v.y * s.distance * 1.6).toFixed(1)}px`);
      document.body.appendChild(trail);
      transient.add(trail);
      const t = setTimeout(() => {
        transientTimers.delete(t);
        trail.remove();
        transient.delete(trail);
      }, 520);
      transientTimers.add(t);
    }
  }

  function play(
    el: HTMLElement,
    dir: CtxDir,
    mode: 'enter' | 'exit',
    dx = 0,
    dy = 0,
    angle = 0,
    delay = 0,
  ): void {
    const s = get();
    if (s.paused || disposed || document.visibilityState === 'hidden') return;
    const reduce = s.reduced || prefersReducedMotion(root);
    const dur = reduce ? 0 : Math.max(60, s.duration);
    const easeKey =
      s.easing === 'auto'
        ? mode === 'exit'
          ? 'accelerate'
          : dir === 'center'
            ? 'spring'
            : 'decelerate'
        : s.easing;
    const easing = motion.easing[easeKey];

    const gen = (generations.get(el) ?? 0) + 1;
    generations.set(el, gen);
    const prevAnim = running.get(el);
    if (prevAnim) {
      running.delete(el);
      try {
        prevAnim.cancel();
      } catch {
        /* superseded */
      }
    }

    const shellLevel = isRootShellContainer(el, root);
    if (!shellLevel && s.originAware && origin && mode === 'enter') {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        el.style.transformOrigin = `${Math.min(100, Math.max(0, ((origin.left + origin.width / 2 - r.left) / r.width) * 100)).toFixed(1)}% ${Math.min(100, Math.max(0, ((origin.top + origin.height / 2 - r.top) / r.height) * 100)).toFixed(1)}%`;
      }
    }

    let frames: Keyframe[];
    if (shellLevel) {
      const dim = Math.max(0.88, Math.min(0.96, s.fade));
      frames =
        mode === 'exit' ? [{ opacity: 1 }, { opacity: dim }] : [{ opacity: dim }, { opacity: 1 }];
    } else {
      frames = ctxFrames(dir, s, mode === 'exit');
      if (!supportsTranslate) {
        frames = frames.map((f) => {
          const t = String((f as Record<string, string>).translate ?? '0px 0px').split(' ');
          const sc = String((f as Record<string, string>).scale ?? '1');
          const ro = String((f as Record<string, string>).rotate ?? '0deg');
          const out: Keyframe = {
            ...f,
            transform: `translate(${t[0]}, ${t[1] ?? '0px'}) scale(${sc}) rotate(${ro})`,
          };
          delete (out as Record<string, unknown>).translate;
          delete (out as Record<string, unknown>).scale;
          delete (out as Record<string, unknown>).rotate;
          return out;
        });
      }
    }

    if (typeof el.animate !== 'function' || dur === 0) {
      el.style.opacity = '1';
      releaseElement(el, gen);
      moves++;
      lastDir = dir;
      lastDx = dx;
      lastDy = dy;
      emit({ t: Date.now(), dir, dx, dy, target: el.className || el.tagName, mode });
      return;
    }

    selfWrite = true;
    el.setAttribute('data-ctx-dir', dir);
    if (!savedWillChange.has(el)) savedWillChange.set(el, el.style.willChange);
    el.style.willChange = shellLevel ? 'opacity' : 'transform, opacity';
    queueMicrotask(() => {
      selfWrite = false;
    });

    const anim = el.animate(frames, { duration: dur, easing, delay, fill: 'both' });
    running.set(el, anim);
    if (mode === 'enter' && !shellLevel) decorate(el, dir, angle);
    const done = (): void => {
      try {
        anim.cancel();
      } catch {
        /* settled */
      }
      releaseElement(el, gen);
    };
    anim.finished.then(done).catch(done);
    moves++;
    lastDir = dir;
    lastDx = dx;
    lastDy = dy;
    emit({ t: Date.now(), dir, dx, dy, target: el.className || el.tagName, mode });
  }

  function resolve(el: HTMLElement): { dir: CtxDir; dx: number; dy: number; angle: number } {
    for (const sel of Object.keys(EDGE_MAP)) {
      if (el.matches(sel)) {
        const dir = EDGE_MAP[sel];
        const v = ctxVector(dir);
        return { dir, dx: v.x * 100, dy: v.y * 100, angle: (Math.atan2(v.y, v.x) * 180) / Math.PI };
      }
    }
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed') {
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth - 48) return { dir: 'right', dx: 100, dy: 0, angle: 0 };
      if (r.left < 48) return { dir: 'left', dx: -100, dy: 0, angle: 180 };
      if (r.bottom > innerHeight - 48) return { dir: 'down', dx: 0, dy: 100, angle: 90 };
      if (r.top < 96) return { dir: 'up', dx: 0, dy: -100, angle: -90 };
    }
    return ctxDirectionFrom(origin, el.getBoundingClientRect());
  }

  function inScope(el: HTMLElement): boolean {
    const s = get();
    if (s.scope === 'all' || s.scope === 'auto') return true;
    if (s.scope === 'rails') return el.matches(RAIL_SEL);
    if (s.scope === 'tabs')
      return el.matches(
        '.ideas-workspace, .board-columns, .timeline-view, .clusters-view, .vault-view, .mutation-view',
      );
    if (s.scope === 'overlays') return el.matches(OVERLAY_SEL);
    return true;
  }

  function enter(el: HTMLElement | null, dir?: CtxDir): void {
    if (!el) return;
    const r = dir
      ? { dir, dx: ctxVector(dir).x * 100, dy: ctxVector(dir).y * 100, angle: 0 }
      : resolve(el);
    play(el, r.dir, 'enter', r.dx, r.dy, r.angle);
  }
  function exit(el: HTMLElement | null, dir?: CtxDir): void {
    if (!el) return;
    const r = dir ? { dir, dx: 0, dy: 0, angle: 0 } : resolve(el);
    play(el, r.dir, 'exit', r.dx, r.dy, r.angle);
  }

  function flip(el: HTMLElement | null, mutate: () => void): void {
    const s = get();
    if (!el || !s.flip || s.reduced || prefersReducedMotion() || typeof el.animate !== 'function') {
      mutate();
      return;
    }
    const first = el.getBoundingClientRect();
    mutate();
    const last = el.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = first.width / (last.width || 1);
    const sy = first.height / (last.height || 1);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01)
      return;
    running.get(el)?.cancel();
    const anim = el.animate(
      supportsTranslate
        ? [
            { translate: `${dx}px ${dy}px`, scale: `${sx} ${sy}` },
            { translate: '0px 0px', scale: '1 1' },
          ]
        : [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: 'none' }],
      { duration: Math.max(80, s.duration), easing: motion.easing.standard, fill: 'both' },
    );
    running.set(el, anim);
    const done = (): void => {
      if (running.get(el) === anim) running.delete(el);
      try {
        anim.cancel();
      } catch {
        /* ok */
      }
    };
    anim.finished.then(done).catch(done);
    moves++;
    emit({ t: Date.now(), dir: lastDir, dx, dy, target: el.className || el.tagName, mode: 'flip' });
  }

  function openFrom(source: HTMLElement | null, target: HTMLElement | null): void {
    if (source) origin = source.getBoundingClientRect();
    if (!target) return;
    const g = ctxDirectionFrom(origin, target.getBoundingClientRect());
    play(target, g.dir, 'enter', g.dx, g.dy, g.angle);
  }

  function demo(dir: CtxDir): void {
    const stage = root.querySelector<HTMLElement>('[data-ctx-stage]');
    const ghost = root.querySelector<HTMLElement>('[data-ctx-ghost]');
    const v = ctxVector(dir);
    if (ghost) play(ghost, dir, 'exit', v.x * 100, v.y * 100, 0);
    if (stage)
      play(stage, dir, 'enter', v.x * 100, v.y * 100, (Math.atan2(v.y, v.x) * 180) / Math.PI);
    const strip = root.querySelectorAll<HTMLElement>('[data-ctx-strip] > *');
    Array.from(strip)
      .slice(0, 8)
      .forEach((el, i) => play(el, dir, 'enter', 0, 0, 0, i * get().stagger));
  }

  const onPointer = (e: PointerEvent): void => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    const picked =
      t.closest<HTMLElement>('button, a, .idea-card, .source-card, [role="button"]') ?? t;
    origin = picked.getBoundingClientRect();
    const tab = t.closest<HTMLElement>(TAB_SEL);
    if (tab && tab.parentElement) tabIndex = Array.from(tab.parentElement.children).indexOf(tab);
  };
  const onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (e.key === 'Enter' || e.key === ' ')) origin = t.getBoundingClientRect();
  };

  const mo = new MutationObserver((recs) => {
    if (selfWrite || disposed || get().paused || document.visibilityState === 'hidden') return;
    const added: HTMLElement[] = [];
    for (const r of recs) {
      for (const n of Array.from(r.addedNodes)) {
        if (!(n instanceof HTMLElement)) continue;
        if (n.classList.contains('ctx-guide') || n.classList.contains('ctx-trail')) continue;
        if (n.matches(CTX_WATCH)) added.push(n);
        for (const c of Array.from(n.querySelectorAll<HTMLElement>(CTX_WATCH))) added.push(c);
        if (r.target instanceof HTMLElement && r.target.matches(TAB_SEL)) {
          const parent = r.target.parentElement;
          const idx = parent ? Array.from(parent.children).indexOf(r.target) : tabIndex;
          lastDir = idx >= tabIndex ? 'right' : 'left';
          tabIndex = idx;
        }
      }
    }
    if (!added.length) return;
    clearTimeout(obsTimer);
    obsTimer = setTimeout(() => {
      if (disposed || document.visibilityState === 'hidden') return;
      const s = get();
      added.slice(0, 16).forEach((el, i) => {
        if (!el.isConnected || !inScope(el)) return;
        const r = resolve(el);
        play(el, r.dir, 'enter', r.dx, r.dy, r.angle, i * s.stagger);
      });
    }, 24);
  });

  const stopMotionPref = watchMotionPreference((reduced) => {
    if (reduced) cancelAllActive();
  }, root);
  root.addEventListener('pointerdown', onPointer, true);
  root.addEventListener('keydown', onKey, true);
  mo.observe(root, { childList: true, subtree: true });

  return {
    stop() {
      disposed = true;
      clearTimeout(obsTimer);
      for (const t of transientTimers) clearTimeout(t);
      transientTimers.clear();
      stopMotionPref();
      mo.disconnect();
      root.removeEventListener('pointerdown', onPointer, true);
      root.removeEventListener('keydown', onKey, true);
      cancelAllActive();
      for (const t of transient) t.remove();
      transient.clear();
      subs.clear();
    },
    refresh() {
      /* settings read live */
    },
    enter,
    exit,
    demo,
    flip,
    openFrom,
    stats: () => ({ active: running.size, moves, dir: lastDir, dx: lastDx, dy: lastDy }),
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}
/* ═══════════════════════════════════════════════════════════════════════
   CELEBRATORY MOTION — الحركة الاحتفالية / المكافأة البصرية
   جسيمات تتناثر وتتلاشى + موجة لونية تنتشر من العنصر المكتمل
   صامتة تمامًا، لا تحجب التفاعل، وتتوقف تلقائيًا عند سكون المشهد
   ═══════════════════════════════════════════════════════════════════════ */

export interface CelebrateSettings {
  count: number;
  speed: number;
  gravity: number;
  drag: number;
  life: number;
  size: number;
  spin: number;
  turbulence: number;
  rings: number;
  ringSpeed: number;
  ringWidth: number;
  bloom: number;
  palette: 'workspace' | 'success' | 'spectrum' | 'gold' | 'mono';
  shapes: 'mixed' | 'confetti' | 'sparks' | 'stars' | 'rings';
  wave: boolean;
  particles: boolean;
  shimmer: boolean;
  glints: boolean;
  trails: boolean;
  reduced: boolean;
  paused: boolean;
  intensity: 'subtle' | 'balanced' | 'festive';
}

export const defaultCelebrate: CelebrateSettings = {
  count: 74,
  speed: 340,
  gravity: 620,
  drag: 0.86,
  life: 1250,
  size: 6.5,
  spin: 5.2,
  turbulence: 0.35,
  rings: 3,
  ringSpeed: 620,
  ringWidth: 3.2,
  bloom: 0.55,
  palette: 'workspace',
  shapes: 'mixed',
  wave: true,
  particles: true,
  shimmer: true,
  glints: true,
  trails: false,
  reduced: false,
  paused: false,
  intensity: 'balanced',
};

export const CELEBRATE_PRESETS: {
  id: CelebrateSettings['intensity'];
  label: string;
  count: number;
  rings: number;
  bloom: number;
}[] = [
  { id: 'subtle', label: 'خفيف', count: 26, rings: 1, bloom: 0.3 },
  { id: 'balanced', label: 'متوازن', count: 74, rings: 3, bloom: 0.55 },
  { id: 'festive', label: 'احتفالي', count: 168, rings: 5, bloom: 0.85 },
];

export interface CelebrateTrace {
  t: number;
  label: string;
  x: number;
  y: number;
  count: number;
}

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: number;
  seed: number;
  trail: number[];
}
interface Wave {
  x: number;
  y: number;
  r: number;
  max: number;
  speed: number;
  width: number;
  color: string;
  delay: number;
}
interface Shimmer {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  dur: number;
  color: string;
}

const SHAPE_INDEX: Record<CelebrateSettings['shapes'], number[]> = {
  mixed: [0, 1, 2, 3, 4],
  confetti: [0],
  sparks: [4],
  stars: [2],
  rings: [3],
};

export function installCelebration(
  get: () => CelebrateSettings,
  opts: { root?: HTMLElement } = {},
): {
  stop(): void;
  refresh(): void;
  from(el: HTMLElement | null, o?: { label?: string; scale?: number }): void;
  at(x: number, y: number, o?: { label?: string; scale?: number; rect?: DOMRect }): void;
  stats(): { particles: number; waves: number; fps: number; bursts: number };
  subscribe(fn: (r: CelebrateTrace) => void): () => void;
  framePng(): string | null;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    from: () => {},
    at: () => {},
    stats: () => ({ particles: 0, waves: 0, fps: 0, bursts: 0 }),
    subscribe: () => () => {},
    framePng: () => null,
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = opts.root ?? document.body;
  const canvas = document.createElement('canvas');
  canvas.className = 'celebrate-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return noop;
  }

  const pool: Particle[] = [];
  const waves: Wave[] = [];
  const shimmers: Shimmer[] = [];
  const subs = new Set<(r: CelebrateTrace) => void>();
  const lastFire = new WeakMap<HTMLElement, number>();
  const ackTimers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  let colors: string[] = [];
  let dpr = 1,
    raf = 0,
    last = 0,
    disposed = false;
  let fps = 0,
    bursts = 0,
    visible = true;
  let obsTimer: ReturnType<typeof setTimeout> | undefined;
  let selfWrite = false;

  function resize(): void {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function readColors(): void {
    const cs = getComputedStyle(document.documentElement);
    const pick = (n: string): string => cs.getPropertyValue(n).trim();
    const dv = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => pick(`--dv-${i}`)).filter(Boolean);
    const accent = pick('--accent') || '#66d6c4';
    const success = pick('--success') || '#5fd39a';
    const warning = pick('--warning') || '#e8c268';
    const info = pick('--info') || '#6fb7e0';
    const s = get();
    if (s.palette === 'success') colors = [success, accent, info, success, warning];
    else if (s.palette === 'gold') colors = [warning, '#f2d08a', accent, warning, '#ffe6b0'];
    else if (s.palette === 'mono') colors = [accent, accent, success, accent];
    else if (s.palette === 'spectrum') colors = dv.length ? dv : [accent, success, warning, info];
    else colors = [accent, success, ...dv.slice(0, 4), warning];
    if (!colors.length) colors = [accent];
  }

  const presetMul = (): number => {
    const i = get().intensity;
    return i === 'subtle' ? 0.45 : i === 'festive' ? 1.9 : 1;
  };

  function obtain(): Particle {
    for (const p of pool) if (!p.alive) return p;
    const p: Particle = {
      alive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      spin: 0,
      life: 0,
      max: 1,
      size: 4,
      color: '#fff',
      shape: 0,
      seed: 0,
      trail: [],
    };
    pool.push(p);
    return p;
  }

  function at(x: number, y: number, o?: { label?: string; scale?: number; rect?: DOMRect }): void {
    const s = get();
    if (s.paused || disposed) return;
    const reduce = s.reduced || prefersReducedMotion();
    const scale = o?.scale ?? 1;
    const mul = presetMul() * scale;
    readColors();
    bursts++;

    if (s.wave && !reduce) {
      const rings = Math.max(1, Math.round(s.rings * (s.intensity === 'subtle' ? 0.6 : 1)));
      for (let i = 0; i < rings; i++) {
        waves.push({
          x,
          y,
          r: 6,
          max: 190 + i * 74 + 120 * mul,
          speed: s.ringSpeed * (1 - i * 0.09),
          width: s.ringWidth * (1 - i * 0.12),
          color: colors[i % colors.length],
          delay: i * 90,
        });
      }
    } else if (s.wave && reduce) {
      waves.push({
        x,
        y,
        r: 40,
        max: 96,
        speed: 0,
        width: s.ringWidth,
        color: colors[0],
        delay: 0,
      });
    }

    if (s.shimmer && o?.rect && !reduce) {
      shimmers.push({
        x: o.rect.left,
        y: o.rect.top,
        w: o.rect.width,
        h: o.rect.height,
        t: 0,
        dur: 620,
        color: colors[0],
      });
    }

    if (s.particles) {
      const n = reduce ? Math.min(10, Math.round(s.count * 0.12)) : Math.round(s.count * mul);
      const shapes = SHAPE_INDEX[s.shapes];
      for (let i = 0; i < n; i++) {
        const p = obtain();
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI * 1.25);
        const spd = s.speed * (0.42 + Math.random() * 0.9) * (reduce ? 0.18 : 1);
        p.alive = true;
        p.x = x + (Math.random() - 0.5) * 14;
        p.y = y + (Math.random() - 0.5) * 10;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.rot = Math.random() * Math.PI * 2;
        p.spin = (Math.random() - 0.5) * s.spin * 2;
        p.max = (s.life * (0.6 + Math.random() * 0.7)) / 1000;
        p.life = p.max;
        p.size = s.size * (0.55 + Math.random() * 0.9);
        p.color = colors[Math.floor(Math.random() * colors.length)];
        p.shape = shapes[Math.floor(Math.random() * shapes.length)];
        p.seed = Math.random() * 6.28;
        p.trail.length = 0;
      }
    }

    for (const fn of subs)
      fn({ t: Date.now(), label: o?.label ?? 'إنجاز', x, y, count: Math.round(s.count * mul) });
    kick();
  }

  function from(el: HTMLElement | null, o?: { label?: string; scale?: number }): void {
    if (!el) {
      at(innerWidth / 2, innerHeight / 2, o);
      return;
    }
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) {
      at(innerWidth / 2, innerHeight / 2, o);
      return;
    }
    selfWrite = true;
    el.classList.add('is-celebrated');
    const prevTimer = ackTimers.get(el);
    if (prevTimer !== undefined) clearTimeout(prevTimer);
    ackTimers.set(
      el,
      setTimeout(() => {
        ackTimers.delete(el);
        el.classList.remove('is-celebrated');
      }, 1100),
    );
    queueMicrotask(() => {
      selfWrite = false;
    });
    at(r.left + r.width / 2, r.top + r.height / 2, { ...o, rect: r });
  }

  function star(c: CanvasRenderingContext2D, r: number): void {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  }

  function draw(now: number): void {
    raf = 0;
    if (disposed) return;
    const s = get();
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
    last = now;
    fps = fps ? fps * 0.9 + (1 / Math.max(0.001, dt)) * 0.1 : 1 / Math.max(0.001, dt);

    const c = ctx!;
    c.clearRect(0, 0, innerWidth, innerHeight);
    const light =
      document.documentElement.dataset.theme === 'light' ||
      document.documentElement.dataset.theme === 'warm';
    const additive: GlobalCompositeOperation = light ? 'source-over' : 'lighter';

    if (s.bloom > 0.01) {
      for (const w of waves) {
        if (w.delay > 0 || w.r < 4) continue;
        const a = Math.max(0, 1 - w.r / w.max) * s.bloom * 0.5;
        if (a <= 0.004) continue;
        const g = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, Math.max(24, w.r * 0.9));
        g.addColorStop(0, w.color);
        g.addColorStop(1, 'transparent');
        c.save();
        c.globalCompositeOperation = additive;
        c.globalAlpha = a;
        c.fillStyle = g;
        c.beginPath();
        c.arc(w.x, w.y, Math.max(24, w.r * 0.9), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      if (w.delay > 0) {
        w.delay -= dt * 1000;
        continue;
      }
      w.r += w.speed * dt;
      const k = 1 - w.r / w.max;
      if (k <= 0) {
        waves.splice(i, 1);
        continue;
      }
      c.save();
      c.globalCompositeOperation = additive;
      c.globalAlpha = Math.pow(k, 1.35) * 0.9;
      c.strokeStyle = w.color;
      c.lineWidth = Math.max(0.4, w.width * k);
      c.beginPath();
      c.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = Math.pow(k, 2) * 0.28;
      c.lineWidth = Math.max(1, w.width * k * 4);
      c.stroke();
      c.restore();
    }

    for (let i = shimmers.length - 1; i >= 0; i--) {
      const sh = shimmers[i];
      sh.t += dt * 1000;
      const p = sh.t / sh.dur;
      if (p >= 1) {
        shimmers.splice(i, 1);
        continue;
      }
      const band = Math.max(40, sh.w * 0.35);
      const bx = sh.x - band + p * (sh.w + band * 2);
      const g = c.createLinearGradient(bx, 0, bx + band, 0);
      g.addColorStop(0, 'transparent');
      g.addColorStop(0.5, sh.color);
      g.addColorStop(1, 'transparent');
      c.save();
      c.beginPath();
      c.rect(sh.x, sh.y, sh.w, sh.h);
      c.clip();
      c.globalCompositeOperation = additive;
      c.globalAlpha = Math.sin(Math.PI * p) * 0.4;
      c.fillStyle = g;
      c.fillRect(sh.x, sh.y, sh.w, sh.h);
      c.restore();
    }

    let alive = 0;
    for (const p of pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0 || p.y > innerHeight + 80) {
        p.alive = false;
        continue;
      }
      alive++;
      const dragK = Math.pow(s.drag, dt * 60);
      p.vx *= dragK;
      p.vy = p.vy * dragK + s.gravity * dt;
      p.vx += Math.sin(now / 260 + p.seed) * s.turbulence * 34 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;

      if (s.trails) {
        p.trail.push(p.x, p.y);
        if (p.trail.length > 8) p.trail.splice(0, p.trail.length - 8);
      } else if (p.trail.length) p.trail.length = 0;

      const k = Math.max(0, p.life / p.max);
      const alpha = Math.pow(k, 0.75);

      if (s.trails && p.trail.length >= 4) {
        c.save();
        c.globalCompositeOperation = additive;
        c.strokeStyle = p.color;
        c.lineWidth = Math.max(0.6, p.size * 0.34);
        for (let t = 0; t < p.trail.length - 2; t += 2) {
          c.globalAlpha = alpha * 0.1 * (t / p.trail.length);
          c.beginPath();
          c.moveTo(p.trail[t], p.trail[t + 1]);
          c.lineTo(p.trail[t + 2], p.trail[t + 3]);
          c.stroke();
        }
        c.restore();
      }

      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = p.color;
      c.strokeStyle = p.color;
      if (p.shape === 4) c.globalCompositeOperation = additive;

      if (p.shape === 4) {
        c.lineWidth = Math.max(0.8, p.size * 0.32);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
        c.stroke();
      } else {
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        if (p.shape === 0) {
          const flip = Math.cos(now / 130 + p.seed);
          c.scale(1, Math.max(0.18, Math.abs(flip)));
          c.fillRect(-p.size / 2, -p.size * 0.34, p.size, p.size * 0.68);
        } else if (p.shape === 1) {
          c.beginPath();
          c.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          c.fill();
        } else if (p.shape === 2) {
          star(c, p.size * 0.72);
          c.fill();
        } else {
          c.lineWidth = Math.max(0.7, p.size * 0.22);
          c.beginPath();
          c.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          c.stroke();
        }
      }
      c.restore();

      if (s.glints && p.shape !== 4 && k > 0.55 && ((p.seed * 1000) | 0) % 3 === 0) {
        const gl = (Math.sin(now / 90 + p.seed) + 1) / 2;
        c.save();
        c.globalCompositeOperation = additive;
        c.globalAlpha = alpha * gl * 0.55;
        c.strokeStyle = p.color;
        c.lineWidth = 0.9;
        const r = p.size * 1.5;
        c.beginPath();
        c.moveTo(p.x - r, p.y);
        c.lineTo(p.x + r, p.y);
        c.moveTo(p.x, p.y - r);
        c.lineTo(p.x, p.y + r);
        c.stroke();
        c.restore();
      }
    }

    if ((alive > 0 || waves.length > 0 || shimmers.length > 0) && visible && !get().paused) {
      raf = requestAnimationFrame(draw);
    } else {
      c.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  function kick(): void {
    if (!raf && !disposed && visible) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  }

  const onResize = (): void => {
    resize();
    kick();
  };
  const onVis = (): void => {
    visible = document.visibilityState === 'visible';
    if (!visible) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else kick();
  };
  const onCustom = (e: Event): void => {
    const d =
      (e as CustomEvent<{ x?: number; y?: number; label?: string; scale?: number }>).detail ?? {};
    at(d.x ?? innerWidth / 2, d.y ?? innerHeight / 2, { label: d.label, scale: d.scale });
  };

  const mo = new MutationObserver((recs) => {
    if (selfWrite || disposed || document.visibilityState === 'hidden') return;
    clearTimeout(obsTimer);
    obsTimer = setTimeout(() => {
      if (disposed || document.visibilityState === 'hidden') return;
      for (const r of recs) {
        const el = r.target as HTMLElement;
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest(OVERLAY_MUTATION_SELECTOR)) continue;
        const hit =
          el.classList.contains('is-success') || el.getAttribute('data-complete') === 'true';
        if (!hit) continue;
        const prev = lastFire.get(el) ?? 0;
        if (Date.now() - prev < 1400) continue;
        lastFire.set(el, Date.now());
        from(el, { label: el.getAttribute('data-celebrate-label') ?? 'اكتمل' });
      }
    }, 90);
  });

  const stopMotionPref = watchMotionPreference((reduced) => {
    if (reduced) {
      pool.forEach((p) => {
        p.alive = false;
      });
      waves.length = 0;
      shimmers.length = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }, root);

  resize();
  readColors();
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('vas:celebrate', onCustom);
  mo.observe(root, {
    attributes: true,
    attributeFilter: ['class', 'data-complete'],
    subtree: true,
  });

  const themeMo = new MutationObserver(readColors);
  themeMo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-tone'],
  });

  return {
    stop() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(obsTimer);
      for (const [el, t] of ackTimers) {
        clearTimeout(t);
        el.classList.remove('is-celebrated');
      }
      ackTimers.clear();
      stopMotionPref();
      mo.disconnect();
      themeMo.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('vas:celebrate', onCustom);
      pool.length = 0;
      waves.length = 0;
      shimmers.length = 0;
      subs.clear();
      canvas.remove();
    },
    refresh() {
      readColors();
      kick();
    },
    from,
    at,
    stats() {
      let n = 0;
      for (const p of pool) if (p.alive) n++;
      return { particles: n, waves: waves.length, fps: Math.round(fps), bursts };
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    framePng() {
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      const o = out.getContext('2d');
      if (!o) return null;
      o.fillStyle =
        getComputedStyle(document.documentElement).getPropertyValue('--bg-base').trim() ||
        '#09151c';
      o.fillRect(0, 0, out.width, out.height);
      o.drawImage(canvas, 0, 0);
      return out.toDataURL('image/png');
    },
  };
}
/* ═══════════════════════════════════════════════════════════════════════
   MOTION AS HINT — الحركة كتلميح / الإيماءة الإرشادية
   وميض خفيف حول العناصر غير المُشاهَدة + سهم إرشادي يظهر لثانية يشير للإجراء التالي
   صامت، لا يحجب التفاعل، ويُغلق بـ ESC، ويحفظ تقدّم كل مساحة عمل على حدة
   ═══════════════════════════════════════════════════════════════════════ */

export interface HintSettings {
  arrowSize: number;
  arrowGap: number;
  pulseIntensity: number;
  pulseDuration: number;
  gestureLife: number;
  dim: number;
  pad: number;
  bounce: number;
  wiggle: number;
  glow: number;
  stepDelay: number;
  spotlight: boolean;
  arrow: boolean;
  labels: boolean;
  badges: boolean;
  autoAdvance: boolean;
  reduced: boolean;
  paused: boolean;
}

export const defaultHints: HintSettings = {
  arrowSize: 30,
  arrowGap: 16,
  pulseIntensity: 0.85,
  pulseDuration: 1400,
  gestureLife: 1000,
  dim: 0.42,
  pad: 8,
  bounce: 7,
  wiggle: 4,
  glow: 0.6,
  stepDelay: 260,
  spotlight: true,
  arrow: true,
  labels: true,
  badges: true,
  autoAdvance: true,
  reduced: false,
  paused: false,
};

export interface HintStep {
  id: string;
  target: string;
  title: string;
  body: string;
  placement: 'top' | 'right' | 'bottom' | 'left';
}

export const HINT_TOURS: Record<string, { label: string; steps: HintStep[] }> = {
  preview: {
    label: 'جولة المصغّر',
    steps: [
      {
        id: 'pv-tabs',
        target: '[data-hint="pv-tabs"]',
        title: 'بدّل طريقة العرض',
        body: 'لوحة أو قائمة — نفس البيانات، قراءة مختلفة. جرّب النقر هنا.',
        placement: 'bottom',
      },
      {
        id: 'pv-search',
        target: '[data-hint="pv-search"]',
        title: 'ابحث فورًا',
        body: 'البحث يصفّي البطاقات أثناء الكتابة بلا إعادة تحميل.',
        placement: 'bottom',
      },
      {
        id: 'pv-add',
        target: '[data-hint="pv-add"]',
        title: 'أضف فكرة',
        body: 'زر الإضافة ينشئ سجلًا حقيقيًا في اللوحة ويُدخله بحركة.',
        placement: 'left',
      },
      {
        id: 'pv-card',
        target: '[data-hint="pv-card"]',
        title: 'افتح التفاصيل',
        body: 'اختيار بطاقة يفتح اللوحة الجانبية المرتبطة بها.',
        placement: 'right',
      },
      {
        id: 'pv-panel',
        target: '[data-hint="pv-panel"]',
        title: 'اللوحة السياقية',
        body: 'هنا تظهر التفاصيل والإجراءات الخاصة بالعنصر المحدد.',
        placement: 'left',
      },
    ],
  },
  workspace: {
    label: 'أول زيارة لمساحة العمل',
    steps: [
      {
        id: 'ws-badge',
        target: '.sidebar-workspace',
        title: 'مساحة العمل النشطة',
        body: 'الهوية اللونية للواجهة كلها مشتقة من هذه المساحة.',
        placement: 'right',
      },
      {
        id: 'ws-rail',
        target: '.studio-rail',
        title: 'استوديوهات العرض',
        body: 'بدّل بين أنظمة الحركة واللون من هنا مباشرة.',
        placement: 'bottom',
      },
      {
        id: 'ws-search',
        target: '.command-search',
        title: 'بحث الأوامر',
        body: 'انتقل لأي وحدة أو مشروع دون مغادرة لوحة المفاتيح.',
        placement: 'bottom',
      },
      {
        id: 'ws-tabs',
        target: '.view-tabs',
        title: 'طرق العرض',
        body: 'Board · Timeline · Clusters · Mutation · Vault.',
        placement: 'bottom',
      },
      {
        id: 'ws-add',
        target: '.add-idea-button',
        title: 'ابدأ بفكرة',
        body: 'أنشئ أول سجل، ثم طوّره عبر مراحل الإنتاج.',
        placement: 'left',
      },
      {
        id: 'ws-agent',
        target: '.agent-panel',
        title: 'المساعد السياقي',
        body: 'اقتراحات محلية محاكاة — تتطلب مراجعتك قبل الاعتماد.',
        placement: 'left',
      },
    ],
  },
  ideas: {
    label: 'لوحة الأفكار',
    steps: [
      {
        id: 'id-search',
        target: '.workspace-search-row .search-field',
        title: 'صفِّ النتائج',
        body: 'اكتب جزءًا من العنوان أو الوسم.',
        placement: 'bottom',
      },
      {
        id: 'id-filter',
        target: '.filter-button',
        title: 'مرشّحات متقدمة',
        body: 'حسب الفئة، الأولوية، الحالة، أو الوسم.',
        placement: 'bottom',
      },
      {
        id: 'id-card',
        target: '.idea-card',
        title: 'بطاقة الفكرة',
        body: 'انقر لفتح المفتّش السياقي على اليمين.',
        placement: 'right',
      },
      {
        id: 'id-inbox',
        target: '.inbox-panel',
        title: 'صندوق المصادر',
        body: 'مراجع أولية قابلة للحفظ والترقية إلى مشروع.',
        placement: 'right',
      },
    ],
  },
};

export interface HintTrace {
  t: number;
  kind: 'step' | 'gesture' | 'new' | 'done' | 'skip';
  id: string;
  label: string;
}

const HINT_KEY = 'vas-hints-seen-v1';

function readSeen(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(HINT_KEY) ?? '{}') as Record<string, string[]>;
  } catch {
    return {};
  }
}
function writeSeen(v: Record<string, string[]>): void {
  try {
    localStorage.setItem(HINT_KEY, JSON.stringify(v));
  } catch {
    /* optional */
  }
}

function buildHintArrowSvg(size: number, dShaft: string, dHead: string): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  const shaft = document.createElementNS(svgNamespace, 'path');
  shaft.setAttribute('class', 'ha-shaft');
  shaft.setAttribute('d', dShaft);
  shaft.setAttribute('fill', 'none');
  shaft.setAttribute('stroke', 'currentColor');
  shaft.setAttribute('stroke-width', '3.2');
  shaft.setAttribute('stroke-linecap', 'round');
  const head = document.createElementNS(svgNamespace, 'path');
  head.setAttribute('class', 'ha-head');
  head.setAttribute('d', dHead);
  head.setAttribute('fill', 'none');
  head.setAttribute('stroke', 'currentColor');
  head.setAttribute('stroke-width', '3.2');
  head.setAttribute('stroke-linecap', 'round');
  head.setAttribute('stroke-linejoin', 'round');
  svg.append(shaft, head);
  return svg;
}

export function installMotionHints(
  get: () => HintSettings,
  opts: { root?: HTMLElement; scope?: () => string } = {},
): {
  stop(): void;
  refresh(): void;
  start(tour: string): void;
  next(): void;
  prev(): void;
  skip(): void;
  goto(i: number): void;
  gesture(el: HTMLElement | null, label?: string): void;
  scanNew(): void;
  resetSeen(): void;
  stats(): {
    step: number;
    total: number;
    fired: number;
    seen: number;
    active: string;
    done: boolean;
  };
  subscribe(fn: (r: HintTrace) => void): () => void;
  arrowSvg(): string | null;
} {
  const noop = {
    stop: () => {},
    refresh: () => {},
    start: () => {},
    next: () => {},
    prev: () => {},
    skip: () => {},
    goto: () => {},
    gesture: () => {},
    scanNew: () => {},
    resetSeen: () => {},
    stats: () => ({ step: 0, total: 0, fired: 0, seen: 0, active: '', done: false }),
    subscribe: () => () => {},
    arrowSvg: () => null,
  };
  if (typeof document === 'undefined' || typeof window === 'undefined') return noop;

  const root = opts.root ?? document.body;
  const scopeKey = opts.scope ?? ((): string => 'global');
  const subs = new Set<(r: HintTrace) => void>();
  const wiredUnseen = new WeakSet<HTMLElement>();
  const gestureNodes = new Set<HTMLElement>();
  const gestureTimers = new Set<ReturnType<typeof setTimeout>>();

  const layer = document.createElement('div');
  layer.className = 'hint-layer';
  layer.setAttribute('aria-hidden', 'true');
  const spot = document.createElement('div');
  spot.className = 'hint-spot';
  const arrow = document.createElement('div');
  arrow.className = 'hint-arrow';
  arrow.appendChild(buildHintArrowSvg(32, 'M4 16H22', 'M18 9l8 7-8 7'));

  const card = document.createElement('div');
  card.className = 'hint-card';
  card.setAttribute('role', 'status');
  const hcHead = document.createElement('div');
  hcHead.className = 'hc-head';
  const hcCount = document.createElement('span');
  hcCount.className = 'hc-count';
  const hcTitle = document.createElement('strong');
  hcTitle.className = 'hc-title';
  hcHead.append(hcCount, hcTitle);
  const hcBody = document.createElement('p');
  hcBody.className = 'hc-body';
  const hcActions = document.createElement('div');
  hcActions.className = 'hc-actions';
  const hcPrev = document.createElement('button');
  hcPrev.type = 'button';
  hcPrev.className = 'button hc-prev';
  hcPrev.textContent = 'السابق';
  const hcNext = document.createElement('button');
  hcNext.type = 'button';
  hcNext.className = 'button primary hc-next';
  hcNext.textContent = 'التالي';
  const hcSkip = document.createElement('button');
  hcSkip.type = 'button';
  hcSkip.className = 'hc-skip';
  hcSkip.setAttribute('aria-label', 'تخطي الجولة');
  hcSkip.textContent = 'تخطي';
  hcActions.append(hcPrev, hcNext, hcSkip);
  card.append(hcHead, hcBody, hcActions);

  layer.append(spot, arrow, card);
  document.body.appendChild(layer);

  let tourId = '';
  let steps: HintStep[] = [];
  let index = -1;
  let fired = 0;
  let disposed = false;
  let gestureTimer: ReturnType<typeof setTimeout> | undefined;
  let stepTimer: ReturnType<typeof setTimeout> | undefined;
  let raf = 0;
  let target: HTMLElement | null = null;
  let advanceHandler: (() => void) | null = null;

  const emit = (r: HintTrace): void => {
    for (const fn of subs) fn(r);
  };
  const seenList = (): string[] => readSeen()[scopeKey()] ?? [];
  function markSeen(id: string): void {
    const all = readSeen();
    const k = scopeKey();
    const list = new Set(all[k] ?? []);
    list.add(id);
    all[k] = Array.from(list);
    writeSeen(all);
  }

  function clearTarget(): void {
    if (target && advanceHandler) target.removeEventListener('click', advanceHandler);
    target?.classList.remove('hint-target');
    target = null;
    advanceHandler = null;
  }

  function hide(): void {
    clearTarget();
    clearTimeout(gestureTimer);
    clearTimeout(stepTimer);
    layer.classList.remove('is-on');
    arrow.classList.remove('is-on');
    card.classList.remove('is-on');
    spot.classList.remove('is-on');
  }

  function place(): void {
    const s = get();
    if (!target || !target.isConnected || index < 0) {
      hide();
      return;
    }
    const r = target.getBoundingClientRect();
    if (!r.width && !r.height) {
      hide();
      return;
    }
    const st = steps[index];
    const pad = s.pad;

    spot.style.left = `${r.left - pad}px`;
    spot.style.top = `${r.top - pad}px`;
    spot.style.width = `${r.width + pad * 2}px`;
    spot.style.height = `${r.height + pad * 2}px`;
    spot.style.setProperty('--hint-dim', String(s.dim));
    spot.style.setProperty('--hint-glow', String(s.glow));
    spot.classList.toggle('is-on', s.spotlight);

    const size = s.arrowSize;
    const gap = s.arrowGap;
    let ax: number;
    let ay: number;
    let rot: number;
    let bx: number;
    let by: number;
    if (st.placement === 'left') {
      ax = r.left - gap - size;
      ay = r.top + r.height / 2 - size / 2;
      rot = 0;
      bx = s.bounce;
      by = 0;
    } else if (st.placement === 'right') {
      ax = r.right + gap;
      ay = r.top + r.height / 2 - size / 2;
      rot = 180;
      bx = -s.bounce;
      by = 0;
    } else if (st.placement === 'top') {
      ax = r.left + r.width / 2 - size / 2;
      ay = r.top - gap - size;
      rot = 90;
      bx = 0;
      by = s.bounce;
    } else {
      ax = r.left + r.width / 2 - size / 2;
      ay = r.bottom + gap;
      rot = -90;
      bx = 0;
      by = -s.bounce;
    }
    ax = Math.min(innerWidth - size - 8, Math.max(8, ax));
    ay = Math.min(innerHeight - size - 8, Math.max(8, ay));

    arrow.style.left = `${ax}px`;
    arrow.style.top = `${ay}px`;
    arrow.style.width = `${size}px`;
    arrow.style.height = `${size}px`;
    arrow.style.setProperty('--ha-rot', `${rot}deg`);
    arrow.style.setProperty('--ha-bx', `${bx}px`);
    arrow.style.setProperty('--ha-by', `${by}px`);
    arrow.style.setProperty('--ha-wig', `${s.wiggle}deg`);
    arrow.style.setProperty('--ha-life', `${s.gestureLife}ms`);
    arrow.classList.toggle('is-on', s.arrow);

    const cw = 246;
    let cx = r.left + r.width / 2 - cw / 2;
    let cy = r.bottom + gap + size + 10;
    if (st.placement === 'top') cy = r.top - gap - size - 128;
    if (st.placement === 'left') {
      cx = r.left - gap - size - cw - 10;
      cy = r.top + r.height / 2 - 60;
    }
    if (st.placement === 'right') {
      cx = r.right + gap + size + 10;
      cy = r.top + r.height / 2 - 60;
    }
    cx = Math.min(innerWidth - cw - 12, Math.max(12, cx));
    cy = Math.min(innerHeight - 150, Math.max(12, cy));
    card.style.left = `${cx}px`;
    card.style.top = `${cy}px`;
    card.style.width = `${cw}px`;
    card.classList.toggle('is-on', s.labels);

    layer.classList.add('is-on');
  }

  function show(): void {
    const s = get();
    if (s.paused || disposed || document.visibilityState === 'hidden') return;
    clearTimeout(stepTimer);
    clearTarget();
    if (index < 0 || index >= steps.length) {
      finish();
      return;
    }
    const st = steps[index];
    const el =
      root.querySelector<HTMLElement>(st.target) ?? document.querySelector<HTMLElement>(st.target);
    if (!el) {
      index++;
      show();
      return;
    }
    target = el;
    el.classList.add('hint-target');
    el.style.setProperty('--hint-pulse', String(s.pulseIntensity));
    el.style.setProperty('--hint-pdur', `${s.pulseDuration}ms`);
    hcCount.textContent = `${index + 1}/${steps.length}`;
    hcTitle.textContent = st.title;
    hcBody.textContent = st.body;
    hcPrev.disabled = index === 0;
    hcNext.textContent = index === steps.length - 1 ? 'إنهاء' : 'التالي';
    place();
    fired++;
    markSeen(st.id);
    emit({ t: Date.now(), kind: 'step', id: st.id, label: st.title });

    if (s.autoAdvance) {
      advanceHandler = (): void => {
        stepTimer = setTimeout(() => {
          if (!disposed) next();
        }, s.stepDelay);
      };
      el.addEventListener('click', advanceHandler, { once: true });
    }
    if (!s.reduced && !prefersReducedMotion(root)) {
      clearTimeout(gestureTimer);
      gestureTimer = setTimeout(
        () => arrow.classList.remove('is-on'),
        Math.max(300, s.gestureLife),
      );
    }
  }

  function finish(): void {
    hide();
    const all = readSeen();
    const k = scopeKey();
    all[k] = Array.from(new Set([...(all[k] ?? []), `tour:${tourId}:done`]));
    writeSeen(all);
    emit({ t: Date.now(), kind: 'done', id: tourId, label: HINT_TOURS[tourId]?.label ?? tourId });
    index = steps.length;
  }

  function next(): void {
    if (index >= steps.length) return;
    index++;
    if (index >= steps.length) finish();
    else show();
  }
  function prev(): void {
    if (index <= 0) return;
    index--;
    show();
  }
  function skip(): void {
    emit({ t: Date.now(), kind: 'skip', id: tourId, label: 'تخطي' });
    index = steps.length;
    hide();
  }
  function goto(i: number): void {
    if (!steps.length) return;
    index = Math.min(steps.length - 1, Math.max(0, i));
    show();
  }
  function start(id: string): void {
    const t = HINT_TOURS[id];
    if (!t) return;
    tourId = id;
    steps = t.steps;
    index = 0;
    show();
    scanNew();
  }

  function gesture(el: HTMLElement | null, label?: string): void {
    const s = get();
    if (!el || s.paused || disposed || document.visibilityState === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const g = document.createElement('div');
    g.className = 'hint-gesture';
    g.setAttribute('aria-hidden', 'true');
    g.style.left = `${Math.min(innerWidth - 60, r.right + 10)}px`;
    g.style.top = `${Math.max(8, r.top + r.height / 2 - 16)}px`;
    g.style.setProperty('--ha-life', `${s.gestureLife}ms`);
    g.style.setProperty('--ha-bx', `${s.bounce}px`);
    g.appendChild(buildHintArrowSvg(26, 'M28 16H10', 'M14 9l-8 7 8 7'));
    if (label) {
      const span = document.createElement('span');
      span.textContent = label;
      g.appendChild(span);
    }
    document.body.appendChild(g);
    gestureNodes.add(g);
    const t = setTimeout(
      () => {
        gestureTimers.delete(t);
        g.remove();
        gestureNodes.delete(g);
      },
      Math.max(400, s.gestureLife) + 260,
    );
    gestureTimers.add(t);
    fired++;
    emit({ t: Date.now(), kind: 'gesture', id: label ?? 'gesture', label: label ?? 'إيماءة' });
  }

  function scanNew(): void {
    const s = get();
    if (!s.badges) {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('.hint-unseen'))) {
        el.classList.remove('hint-unseen');
        el.querySelector('.hint-dot')?.remove();
      }
      return;
    }
    const seen = new Set(seenList());
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-hint-id]'))) {
      const id = el.getAttribute('data-hint-id');
      if (!id) continue;
      if (seen.has(id)) {
        el.classList.remove('hint-unseen');
        el.querySelector('.hint-dot')?.remove();
        continue;
      }
      el.classList.add('hint-unseen');
      el.style.setProperty('--hint-pulse', String(s.pulseIntensity));
      el.style.setProperty('--hint-pdur', `${s.pulseDuration}ms`);
      if (!el.querySelector('.hint-dot')) {
        const dot = document.createElement('span');
        dot.className = 'hint-dot';
        dot.setAttribute('aria-hidden', 'true');
        el.appendChild(dot);
      }
      if (!wiredUnseen.has(el)) {
        wiredUnseen.add(el);
        const once = (): void => {
          wiredUnseen.delete(el);
          markSeen(id);
          el.classList.remove('hint-unseen');
          el.querySelector('.hint-dot')?.remove();
          emit({ t: Date.now(), kind: 'new', id, label: 'شوهد' });
        };
        el.addEventListener('click', once, { once: true });
      }
    }
  }

  function resetSeen(): void {
    const all = readSeen();
    delete all[scopeKey()];
    writeSeen(all);
    scanNew();
  }

  const onScroll = (): void => {
    if (raf || index < 0 || !layer.classList.contains('is-on')) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      place();
    });
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!layer.classList.contains('is-on')) return;
    if (e.key === 'Escape') skip();
    else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    }
  };
  const onVis = (): void => {
    if (document.visibilityState === 'hidden') hide();
  };

  hcNext.addEventListener('click', next);
  hcPrev.addEventListener('click', prev);
  hcSkip.addEventListener('click', skip);
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('resize', onScroll);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);

  const stopMotionPref = watchMotionPreference((reduced) => {
    if (reduced) clearTimeout(gestureTimer);
  }, root);

  const mo = new MutationObserver(() => {
    if (disposed || document.visibilityState === 'hidden') return;
    if (index >= 0 && target && !target.isConnected) next();
  });
  mo.observe(root, { childList: true, subtree: true });
  scanNew();

  return {
    stop() {
      disposed = true;
      clearTimeout(gestureTimer);
      clearTimeout(stepTimer);
      for (const t of gestureTimers) clearTimeout(t);
      gestureTimers.clear();
      if (raf) cancelAnimationFrame(raf);
      hide();
      stopMotionPref();
      mo.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      for (const g of gestureNodes) g.remove();
      gestureNodes.clear();
      document.querySelectorAll('.hint-dot').forEach((n) => n.remove());
      document.querySelectorAll('.hint-unseen').forEach((n) => n.classList.remove('hint-unseen'));
      layer.remove();
      subs.clear();
    },
    refresh() {
      if (index >= 0 && index < steps.length) place();
      scanNew();
    },
    start,
    next,
    prev,
    skip,
    goto,
    gesture,
    scanNew,
    resetSeen,
    stats() {
      const list = seenList();
      return {
        step: Math.max(0, index),
        total: steps.length,
        fired,
        seen: list.length,
        active: index >= 0 && index < steps.length ? steps[index].title : '',
        done: steps.length > 0 && index >= steps.length,
      };
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    arrowSvg() {
      const svg = arrow.querySelector('svg');
      if (!svg) return null;
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', svgNamespace);
      const col = getComputedStyle(arrow).color || '#66d6c4';
      clone.querySelectorAll('path').forEach((p) => {
        p.setAttribute('stroke', col);
        p.removeAttribute('class');
      });
      return new XMLSerializer().serializeToString(clone);
    },
  };
}

/* ================= Opt-in Interaction Physics & Performance Diagnostics =================
 * Distinct from semantic CSS/Svelte motion grammar recipes (which keep spring easing
 * reserved for CELEBRATE). This single consolidated physical solver is opt-in for
 * direct gesture/sensor interactions, respects reduced-motion mid-flight, bounds
 * sub-stepping and convergence timeout, and runs zero RAF when idle or unsubscribed. */

export interface SpringPreset {
  mass: number;
  stiffness: number;
  damping: number;
  precision?: number;
  maxVelocity?: number;
}

export const springPresets = {
  SPRING: { mass: 1, stiffness: 100, damping: 20 },
  SPRING_POP: { mass: 1, stiffness: 380, damping: 22 },
  TIGHT: { mass: 1, stiffness: 300, damping: 30 },
  ALIVE: { mass: 1, stiffness: 100, damping: 10 },
} as const satisfies Record<string, SpringPreset>;

export interface SpringOptions {
  element?: Element | null;
  maxDurationMs?: number;
}

export interface PhysicalSpring {
  subscribe(run: (value: number) => void): () => void;
  set(next: number): void;
  snap(next: number): void;
  kick(velocityDelta: number): void;
  readonly current: number;
  readonly active: boolean;
  destroy(): void;
}

function sanitizePositive(n: number, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : fallback;
}

export function createSpring(
  initial: number,
  preset: SpringPreset = springPresets.SPRING,
  opts: SpringOptions = {},
): PhysicalSpring {
  const safeInit = typeof initial === 'number' && Number.isFinite(initial) ? initial : 0;
  const mass = sanitizePositive(preset.mass, 1);
  const stiffness = sanitizePositive(preset.stiffness, 100);
  const damping =
    typeof preset.damping === 'number' && Number.isFinite(preset.damping) && preset.damping >= 0
      ? preset.damping
      : 20;
  const eps = sanitizePositive(preset.precision ?? 0.01, 0.01);
  const maxVel = sanitizePositive(preset.maxVelocity ?? 10_000, 10_000);
  const maxDurationMs = sanitizePositive(opts.maxDurationMs ?? 5000, 5000);
  const maxSubstep = 1 / 120;

  let value = safeInit;
  let target = safeInit;
  let velocity = 0;
  let raf = 0;
  let last = 0;
  let startedAt = 0;
  let destroyed = false;
  let stopMotionWatch: (() => void) | null = null;
  let listeningVis = false;
  const subs = new Set<(v: number) => void>();

  const emit = () => {
    for (const run of subs) run(value);
  };

  const stopLoop = () => {
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    raf = 0;
    if (stopMotionWatch) {
      stopMotionWatch();
      stopMotionWatch = null;
    }
    if (listeningVis && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
      listeningVis = false;
    }
  };

  const settleNow = () => {
    stopLoop();
    value = target;
    velocity = 0;
    emit();
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && raf) {
      settleNow();
    }
  };

  const isSettled = () => Math.abs(velocity) < eps && Math.abs(value - target) < eps;

  const frame = (now: number) => {
    raf = 0;
    if (destroyed) return;
    if (subs.size === 0) {
      stopLoop();
      return;
    }
    if (prefersReducedMotion(opts.element) || now - startedAt >= maxDurationMs) {
      settleNow();
      return;
    }
    const totalDt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
    last = now;
    let remaining = totalDt;
    while (remaining > 1e-6) {
      const dt = Math.min(remaining, maxSubstep);
      remaining -= dt;
      const accel = (-stiffness * (value - target) - damping * velocity) / mass;
      velocity = Math.max(-maxVel, Math.min(maxVel, velocity + accel * dt));
      value += velocity * dt;
    }
    if (isSettled()) {
      settleNow();
      return;
    }
    emit();
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (destroyed || raf || subs.size === 0) return;
    if (prefersReducedMotion(opts.element) || typeof requestAnimationFrame !== 'function') {
      settleNow();
      return;
    }
    if (!stopMotionWatch && typeof document !== 'undefined') {
      stopMotionWatch = watchMotionPreference((reduced) => {
        if (reduced && raf) settleNow();
      }, opts.element);
    }
    if (!listeningVis && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      listeningVis = true;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    last = now;
    startedAt = now;
    raf = requestAnimationFrame(frame);
  };

  return {
    subscribe(run: (v: number) => void) {
      if (destroyed) return () => {};
      subs.add(run);
      run(value);
      if (!isSettled()) start();
      return () => {
        subs.delete(run);
        if (subs.size === 0 && raf) stopLoop();
      };
    },
    set(next: number) {
      if (destroyed || typeof next !== 'number' || !Number.isFinite(next)) return;
      target = next;
      if (prefersReducedMotion(opts.element) || subs.size === 0) {
        value = next;
        velocity = 0;
        if (raf) stopLoop();
        if (subs.size > 0) emit();
        return;
      }
      start();
    },
    snap(next: number) {
      if (destroyed || typeof next !== 'number' || !Number.isFinite(next)) return;
      target = next;
      settleNow();
    },
    kick(velocityDelta: number) {
      if (destroyed || typeof velocityDelta !== 'number' || !Number.isFinite(velocityDelta)) return;
      if (prefersReducedMotion(opts.element) || subs.size === 0) return;
      velocity = Math.max(-maxVel, Math.min(maxVel, velocity + velocityDelta));
      start();
    },
    get current() {
      return value;
    },
    get active() {
      return raf !== 0;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      subs.clear();
    },
  };
}

export interface FpsSample {
  fps: number;
  medianFrameMs: number;
  p95FrameMs: number;
  longFrames: number;
}

/* Visibility-aware opt-in FPS diagnostic sampler. Never auto-started globally. */
export function createFpsMeter(onSample: (sample: FpsSample) => void, windowMs = 500): () => void {
  if (typeof requestAnimationFrame !== 'function' || typeof document === 'undefined') {
    return () => {};
  }
  const safeWindow = sanitizePositive(windowMs, 500);
  let raf = 0;
  let running = true;
  let windowStart = performance.now();
  let prevFrame = windowStart;
  let deltas: number[] = [];

  const resetWindow = (now: number) => {
    windowStart = now;
    prevFrame = now;
    deltas = [];
  };

  const loop = (now: number) => {
    raf = 0;
    if (!running || document.visibilityState === 'hidden') return;
    const dt = now - prevFrame;
    prevFrame = now;
    if (dt > 0 && dt < 1000) deltas.push(dt);
    const elapsed = now - windowStart;
    if (elapsed >= safeWindow && deltas.length > 0) {
      const sorted = [...deltas].sort((a, b) => a - b);
      const mid = sorted[Math.floor(sorted.length / 2)] ?? 16.7;
      const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? mid;
      const longFrames = sorted.filter((d) => d > 25).length;
      const fps = Math.round((deltas.length * 1000) / elapsed);
      onSample({
        fps,
        medianFrameMs: Number(mid.toFixed(2)),
        p95FrameMs: Number(p95.toFixed(2)),
        longFrames,
      });
      resetWindow(now);
    }
    raf = requestAnimationFrame(loop);
  };

  const onVisibility = () => {
    if (!running) return;
    if (document.visibilityState === 'hidden') {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else {
      resetWindow(performance.now());
      if (!raf) raf = requestAnimationFrame(loop);
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  if (document.visibilityState !== 'hidden') raf = requestAnimationFrame(loop);

  return () => {
    if (!running) return;
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

export interface MagneticOptions {
  preset?: SpringPreset;
  strength?: number;
  maxPull?: number;
}

/* Shared opt-in fine-pointer microinteraction. Moves only the inner visual layer via
 * CSS custom properties (--mag-x, --mag-y) without overwriting transforms or shifting
 * hit targets, with one coalesced write per frame and clean reset on blur/cancel/hide. */
export function magnetic(node: HTMLElement, opts: MagneticOptions = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return {};
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const preset = opts.preset ?? springPresets.ALIVE;
  const strength = Math.max(0.05, Math.min(0.4, opts.strength ?? 0.2));
  const maxPull = Math.max(2, Math.min(8, opts.maxPull ?? 5));
  const sx = createSpring(0, preset, { element: node });
  const sy = createSpring(0, preset, { element: node });

  const prevMagX = node.style.getPropertyValue('--mag-x');
  const prevMagY = node.style.getPropertyValue('--mag-y');
  const prevWillChange = node.style.willChange;
  let dirty = false;
  let flushRaf = 0;
  let cachedRect: DOMRect | null = null;
  let active = false;

  const clampPull = (v: number) => Math.max(-maxPull, Math.min(maxPull, v));

  const flush = () => {
    flushRaf = 0;
    if (!dirty) return;
    dirty = false;
    const x = sx.current;
    const y = sy.current;
    if (Math.abs(x) < 0.02 && Math.abs(y) < 0.02 && !sx.active && !sy.active) {
      node.style.removeProperty('--mag-x');
      node.style.removeProperty('--mag-y');
      if (active) {
        node.style.willChange = prevWillChange;
        active = false;
      }
      return;
    }
    node.style.setProperty('--mag-x', `${x.toFixed(2)}px`);
    node.style.setProperty('--mag-y', `${y.toFixed(2)}px`);
  };

  const scheduleFlush = () => {
    dirty = true;
    if (!flushRaf && typeof requestAnimationFrame === 'function') {
      flushRaf = requestAnimationFrame(flush);
    }
  };

  const ux = sx.subscribe(scheduleFlush);
  const uy = sy.subscribe(scheduleFlush);

  const reset = () => {
    cachedRect = null;
    sx.set(0);
    sy.set(0);
  };

  const onEnter = () => {
    if (!fine.matches || prefersReducedMotion(node)) return;
    cachedRect = node.getBoundingClientRect();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!fine.matches || prefersReducedMotion(node)) {
      reset();
      return;
    }
    const r = cachedRect ?? node.getBoundingClientRect();
    cachedRect = r;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (!active) {
      node.style.willChange = 'transform';
      active = true;
    }
    sx.set(clampPull((e.clientX - cx) * strength));
    sy.set(clampPull((e.clientY - cy) * strength));
  };

  const invalidateRect = () => {
    cachedRect = null;
  };
  const onVis = () => {
    if (document.visibilityState === 'hidden') reset();
  };

  const stopMotion = watchMotionPreference((reduced) => {
    if (reduced) {
      sx.snap(0);
      sy.snap(0);
      reset();
    }
  }, node);

  node.addEventListener('pointerenter', onEnter, { passive: true });
  node.addEventListener('pointermove', onMove, { passive: true });
  node.addEventListener('pointerleave', reset);
  node.addEventListener('pointerup', reset);
  node.addEventListener('pointercancel', reset);
  node.addEventListener('blur', reset);
  window.addEventListener('scroll', invalidateRect, { capture: true, passive: true });
  window.addEventListener('resize', invalidateRect);
  document.addEventListener('visibilitychange', onVis);

  return {
    destroy() {
      node.removeEventListener('pointerenter', onEnter);
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', reset);
      node.removeEventListener('pointerup', reset);
      node.removeEventListener('pointercancel', reset);
      node.removeEventListener('blur', reset);
      window.removeEventListener('scroll', invalidateRect, true);
      window.removeEventListener('resize', invalidateRect);
      document.removeEventListener('visibilitychange', onVis);
      stopMotion();
      if (flushRaf) cancelAnimationFrame(flushRaf);
      ux();
      uy();
      sx.destroy();
      sy.destroy();
      if (prevMagX) node.style.setProperty('--mag-x', prevMagX);
      else node.style.removeProperty('--mag-x');
      if (prevMagY) node.style.setProperty('--mag-y', prevMagY);
      else node.style.removeProperty('--mag-y');
      node.style.willChange = prevWillChange;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   UIF-02: UNIFIED EFFECTIVE ADAPTIVE POLICY (SLICE 1)
   Strict precedence:
     1. OS/app accessibility (reduced motion, reduced transparency, forced colors)
     2. Runtime capability, hidden state, and manual/optional budget
     3. User material, scroll, focus, and motion settings
     4. Input/viewport defaults
   Persisted user preferences are NEVER mutated during runtime degradation.
   ═══════════════════════════════════════════════════════════════════════ */

export interface AdaptivePolicyRequest {
  reducedMotion: boolean;
  materialQuality: MaterialQuality;
  perfMode: PerfBudgetMode;
  scrollFx: boolean;
  focusMode: FocusMode;
  layeredBorders: boolean;
  lensRequested?: boolean;
}

export interface AdaptivePolicyCapabilities {
  backdropFilter: boolean;
  backdropFilterUrl: boolean;
  linearEasing: boolean;
  contrastColor: boolean;
  scrollState: boolean;
  viewTransition: boolean;
  finePointer: boolean;
}

export interface AdaptivePolicySignals {
  osReducedMotion: boolean;
  osReducedTransparency: boolean;
  forcedColors: boolean;
  hidden: boolean;
  lowPowerHint: boolean;
}

export interface EffectiveAdaptivePolicy {
  reducedMotion: boolean;
  reducedTransparency: boolean;
  forcedColors: boolean;
  perfBudget: boolean;
  effectiveMaterial: MaterialQuality;
  allowBlur: boolean;
  allowLens: boolean;
  allowPointerEffects: boolean;
  allowScrollFx: boolean;
  focusMode: FocusMode;
  layeredBorders: boolean;
  reasons: {
    motion: 'os' | 'app' | 'active';
    transparency: 'forced-colors' | 'os' | 'user-solid' | 'budget' | 'unsupported' | 'adaptive';
    budget: 'hidden' | 'manual' | 'hint' | 'normal';
    lens: 'off-by-default' | 'unsupported' | 'gated' | 'active';
  };
}

let cachedStaticCaps: Omit<AdaptivePolicyCapabilities, 'finePointer'> | null = null;

export function detectRuntimeCapabilities(): AdaptivePolicyCapabilities {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      backdropFilter: false,
      backdropFilterUrl: false,
      linearEasing: false,
      contrastColor: false,
      scrollState: false,
      viewTransition: false,
      finePointer: false,
    };
  }
  if (!cachedStaticCaps) {
    const supports = (prop: string, val: string): boolean => {
      try {
        return (
          typeof CSS !== 'undefined' &&
          typeof CSS.supports === 'function' &&
          CSS.supports(prop, val)
        );
      } catch {
        return false;
      }
    };
    cachedStaticCaps = {
      backdropFilter:
        supports('backdrop-filter', 'blur(4px)') ||
        supports('-webkit-backdrop-filter', 'blur(4px)'),
      backdropFilterUrl:
        supports('backdrop-filter', 'url(#vas-edge-lens)') ||
        supports('-webkit-backdrop-filter', 'url(#vas-edge-lens)'),
      linearEasing: supports('animation-timing-function', 'linear(0, 1)'),
      contrastColor: supports('color', 'contrast-color(red)'),
      scrollState: supports('container-type', 'scroll-state'),
      viewTransition: typeof document.startViewTransition === 'function',
    };
  }
  let finePointer: boolean;
  try {
    finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  } catch {
    finePointer = false;
  }
  return { ...cachedStaticCaps, finePointer };
}

export function readAdaptiveSignals(): AdaptivePolicySignals {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      osReducedMotion: false,
      osReducedTransparency: false,
      forcedColors: false,
      hidden: false,
      lowPowerHint: false,
    };
  }
  const match = (q: string): boolean => {
    try {
      return typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return {
    osReducedMotion: match('(prefers-reduced-motion: reduce)'),
    osReducedTransparency: match('(prefers-reduced-transparency: reduce)'),
    forcedColors: match('(forced-colors: active)'),
    hidden: document.visibilityState === 'hidden',
    lowPowerHint: Boolean(conn?.saveData),
  };
}

export function resolveEffectivePolicy(
  req: AdaptivePolicyRequest,
  signals: AdaptivePolicySignals,
  caps: AdaptivePolicyCapabilities,
): EffectiveAdaptivePolicy {
  // Tier 1: Accessibility (independent dimensions: reducedTransparency does not force reducedMotion)
  const forcedColors = Boolean(signals.forcedColors);
  const reducedMotion = Boolean(signals.osReducedMotion || req.reducedMotion);
  const reducedTransparency = Boolean(
    forcedColors || signals.osReducedTransparency || req.materialQuality === 'solid',
  );

  // Tier 2: Runtime capability / visibility / performance budget
  const perfBudget = Boolean(signals.hidden || req.perfMode === 'budget' || signals.lowPowerHint);
  const allowBlur = Boolean(
    caps.backdropFilter && !reducedTransparency && !perfBudget && !forcedColors,
  );
  const effectiveMaterial: MaterialQuality = allowBlur ? 'adaptive' : 'solid';

  // Experimental static edge lens stays OFF by default unless explicitly opted in & supported
  const lensRequested = Boolean(req.lensRequested);
  const allowLens = Boolean(lensRequested && caps.backdropFilterUrl && allowBlur && !reducedMotion);

  // Tier 3 & 4: Interactive & scroll enhancements
  const allowPointerEffects = Boolean(
    caps.finePointer && !reducedMotion && !perfBudget && !signals.hidden && !forcedColors,
  );
  const allowScrollFx = Boolean(
    req.scrollFx && caps.scrollState && !reducedMotion && !perfBudget && !forcedColors,
  );
  const focusMode: FocusMode = reducedMotion || forcedColors ? 'ring' : req.focusMode;
  const layeredBorders = Boolean(req.layeredBorders && !forcedColors);

  const motionReason = signals.osReducedMotion ? 'os' : req.reducedMotion ? 'app' : 'active';
  const transparencyReason = forcedColors
    ? 'forced-colors'
    : signals.osReducedTransparency
      ? 'os'
      : req.materialQuality === 'solid'
        ? 'user-solid'
        : perfBudget
          ? 'budget'
          : !caps.backdropFilter
            ? 'unsupported'
            : 'adaptive';
  const budgetReason = signals.hidden
    ? 'hidden'
    : req.perfMode === 'budget'
      ? 'manual'
      : signals.lowPowerHint
        ? 'hint'
        : 'normal';
  const lensReason = !lensRequested
    ? 'off-by-default'
    : !caps.backdropFilterUrl
      ? 'unsupported'
      : !allowLens
        ? 'gated'
        : 'active';

  return {
    reducedMotion,
    reducedTransparency,
    forcedColors,
    perfBudget,
    effectiveMaterial,
    allowBlur,
    allowLens,
    allowPointerEffects,
    allowScrollFx,
    focusMode,
    layeredBorders,
    reasons: {
      motion: motionReason,
      transparency: transparencyReason,
      budget: budgetReason,
      lens: lensReason,
    },
  };
}

export function applyEffectivePolicy(
  root: HTMLElement,
  policy: EffectiveAdaptivePolicy,
): () => void {
  if (typeof document === 'undefined' || !root) return () => {};
  const attrs = [
    'data-motion',
    'data-transparency',
    'data-perf',
    'data-scrollfx',
    'data-focus',
    'data-borders',
    'data-lens',
  ] as const;
  const previous = new Map<string, string | null>();
  for (const attr of attrs) previous.set(attr, root.getAttribute(attr));

  const setIfChanged = (attr: string, val: string | null) => {
    const cur = root.getAttribute(attr);
    if (val === null) {
      if (cur !== null) root.removeAttribute(attr);
    } else if (cur !== val) {
      root.setAttribute(attr, val);
    }
  };

  if (policy.reducedMotion) setIfChanged('data-motion', 'reduced');
  else if (root.getAttribute('data-motion') === 'reduced') setIfChanged('data-motion', null);

  setIfChanged('data-transparency', policy.effectiveMaterial === 'solid' ? 'reduced' : 'adaptive');
  setIfChanged('data-perf', policy.perfBudget ? 'budget' : 'normal');
  setIfChanged('data-scrollfx', policy.allowScrollFx ? 'on' : 'off');
  setIfChanged('data-focus', policy.focusMode);
  setIfChanged('data-borders', policy.layeredBorders ? 'on' : 'off');
  setIfChanged('data-lens', policy.allowLens ? 'on' : 'off');

  return () => {
    for (const [attr, prev] of previous) {
      setIfChanged(attr, prev);
    }
  };
}

export function watchAdaptivePolicy(
  getRequest: () => AdaptivePolicyRequest,
  onChange: (
    policy: EffectiveAdaptivePolicy,
    caps: AdaptivePolicyCapabilities,
    signals: AdaptivePolicySignals,
  ) => void,
  root?: HTMLElement,
): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    const caps = detectRuntimeCapabilities();
    const signals = readAdaptiveSignals();
    onChange(resolveEffectivePolicy(getRequest(), signals, caps), caps, signals);
    return () => {};
  }
  const host = root ?? document.documentElement;
  const queries = [
    '(prefers-reduced-motion: reduce)',
    '(prefers-reduced-transparency: reduce)',
    '(forced-colors: active)',
    '(hover: hover) and (pointer: fine)',
  ];
  const mqls: MediaQueryList[] = [];
  for (const q of queries) {
    try {
      if (typeof window.matchMedia === 'function') mqls.push(window.matchMedia(q));
    } catch {
      /* Unsupported media query falls back cleanly. */
    }
  }
  let disposed = false;
  let selfWriting = false;
  let lastSig = '';
  const evaluate = (force = false) => {
    if (disposed || selfWriting) return;
    const caps = detectRuntimeCapabilities();
    const signals = readAdaptiveSignals();
    const policy = resolveEffectivePolicy(getRequest(), signals, caps);
    const sig = JSON.stringify(policy);
    if (!force && sig === lastSig) return;
    lastSig = sig;
    selfWriting = true;
    try {
      onChange(policy, caps, signals);
    } finally {
      queueMicrotask(() => {
        selfWriting = false;
      });
    }
  };
  const onEvent = () => evaluate(false);
  for (const mql of mqls) {
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', onEvent);
  }
  document.addEventListener('visibilitychange', onEvent);
  const mo = new MutationObserver(onEvent);
  mo.observe(host, { attributes: true, attributeFilter: ['data-motion'] });
  evaluate(true);

  return () => {
    disposed = true;
    for (const mql of mqls) {
      if (typeof mql.removeEventListener === 'function') mql.removeEventListener('change', onEvent);
    }
    document.removeEventListener('visibilitychange', onEvent);
    mo.disconnect();
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   GLASS POINTER HIGHLIGHT & OPTIONAL EXPERIMENTAL LENS (SLICE 1)
   Uses --glass-x / --glass-y / --glass-on (never collides with .living-grad --gx/--gy).
   Fine pointers only, physical coords (RTL-safe), cached rect, single RAF coalesce.
   ═══════════════════════════════════════════════════════════════════════ */

export interface GlassOptions {
  spot?: number;
}

export function glass(node: HTMLElement, opts: GlassOptions = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return {};
  const fine =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null;
  const prevSpot = node.style.getPropertyValue('--glass-spot');
  if (typeof opts.spot === 'number' && Number.isFinite(opts.spot)) {
    node.style.setProperty('--glass-spot', `${Math.max(80, Math.min(480, opts.spot))}px`);
  }
  let raf = 0;
  let px = 0;
  let py = 0;
  let cachedRect: DOMRect | null = null;

  const allowed = () =>
    Boolean(fine?.matches) &&
    document.visibilityState === 'visible' &&
    !prefersReducedMotion(node) &&
    document.documentElement.dataset.perf !== 'budget' &&
    document.documentElement.dataset.transparency !== 'reduced';

  const flush = () => {
    raf = 0;
    if (!allowed()) {
      node.style.removeProperty('--glass-on');
      return;
    }
    const r = cachedRect ?? node.getBoundingClientRect();
    cachedRect = r;
    if (r.width <= 0 || r.height <= 0) return;
    const xPct = Math.max(0, Math.min(100, ((px - r.left) / r.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((py - r.top) / r.height) * 100));
    node.style.setProperty('--glass-x', `${xPct.toFixed(2)}%`);
    node.style.setProperty('--glass-y', `${yPct.toFixed(2)}%`);
  };

  const onEnter = () => {
    if (!allowed()) return;
    cachedRect = node.getBoundingClientRect();
    node.style.setProperty('--glass-on', '1');
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!allowed()) {
      onLeave();
      return;
    }
    px = e.clientX;
    py = e.clientY;
    if (!raf && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(flush);
  };
  const onLeave = () => {
    cachedRect = null;
    node.style.removeProperty('--glass-on');
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    raf = 0;
  };
  const invalidateRect = () => {
    cachedRect = null;
  };
  const onVis = () => {
    if (document.visibilityState === 'hidden') onLeave();
  };

  const stopMotion = watchMotionPreference((reduced) => {
    if (reduced) onLeave();
  }, node);

  node.addEventListener('pointerenter', onEnter, { passive: true });
  node.addEventListener('pointermove', onMove, { passive: true });
  node.addEventListener('pointerleave', onLeave, { passive: true });
  node.addEventListener('pointercancel', onLeave, { passive: true });
  window.addEventListener('blur', onLeave);
  window.addEventListener('resize', invalidateRect);
  window.addEventListener('scroll', invalidateRect, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVis);

  return {
    destroy() {
      onLeave();
      stopMotion();
      node.removeEventListener('pointerenter', onEnter);
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', onLeave);
      node.removeEventListener('pointercancel', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', invalidateRect);
      window.removeEventListener('scroll', invalidateRect, true);
      document.removeEventListener('visibilitychange', onVis);
      node.style.removeProperty('--glass-x');
      node.style.removeProperty('--glass-y');
      if (prevSpot) node.style.setProperty('--glass-spot', prevSpot);
      else node.style.removeProperty('--glass-spot');
    },
  };
}

let lensDefs: SVGSVGElement | null = null;
let lensRefCount = 0;

/* Experimental static edge lens (OFF by default). Generates an independent X/Y channel
 * displacement map (R = horizontal, G = vertical, neutral 128 center, edge ring only)
 * so pixels bend radially at the outer rim rather than shifting diagonally. */
export function installLens(): () => void {
  if (typeof document === 'undefined') return () => {};
  lensRefCount++;
  if (!lensDefs) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-lens-defs', 'vas-edge-lens');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    const mapSvg =
      "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>" +
      '<defs>' +
      "<linearGradient id='vx' x1='0%25' y1='50%25' x2='100%25' y2='50%25'>" +
      "<stop offset='0%25' stop-color='rgb(220,128,128)'/><stop offset='22%25' stop-color='rgb(128,128,128)'/>" +
      "<stop offset='78%25' stop-color='rgb(128,128,128)'/><stop offset='100%25' stop-color='rgb(36,128,128)'/>" +
      '</linearGradient>' +
      "<linearGradient id='vy' x1='50%25' y1='0%25' x2='50%25' y2='100%25'>" +
      "<stop offset='0%25' stop-color='rgb(128,220,128)'/><stop offset='22%25' stop-color='rgb(128,128,128)'/>" +
      "<stop offset='78%25' stop-color='rgb(128,128,128)'/><stop offset='100%25' stop-color='rgb(128,36,128)'/>" +
      '</linearGradient>' +
      '</defs>' +
      "<rect width='120' height='120' fill='url(%23vx)'/>" +
      "<rect width='120' height='120' fill='url(%23vy)' opacity='0.5'/>" +
      '</svg>';
    const map = `data:image/svg+xml;utf8,${mapSvg}`;
    svg.innerHTML =
      `<defs><filter id="vas-edge-lens" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
      `<feImage href="${map}" preserveAspectRatio="none" result="map"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="8" xChannelSelector="R" yChannelSelector="G"/>` +
      `</filter></defs>`;
    document.body.appendChild(svg);
    lensDefs = svg;
  }
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    lensRefCount = Math.max(0, lensRefCount - 1);
    if (lensRefCount === 0 && lensDefs) {
      lensDefs.remove();
      lensDefs = null;
    }
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   MOTION STUDIO — SPRINGS, EASING SAMPLER & SINGLE-PASS TOKEN WRITER (SLICE 2)
   ═══════════════════════════════════════════════════════════════════════ */

export type SpringDampingRegime = 'underdamped' | 'critical' | 'overdamped';

export function springRegime(stiffness: number, damping: number, mass = 1): SpringDampingRegime {
  const k = clampFinite(stiffness, 20, 1000, 100);
  const c = clampFinite(damping, 0.5, 200, 20);
  const m = clampFinite(mass, 0.1, 10, 1);
  const zeta = c / (2 * Math.sqrt(k * m));
  if (Math.abs(zeta - 1) <= 0.03) return 'critical';
  return zeta < 1 ? 'underdamped' : 'overdamped';
}

/* Bounded cubic-bezier fallback when CSS linear() is unsupported. */
export function springFallbackBezier(stiffness: number, damping: number, mass = 1): string {
  const regime = springRegime(stiffness, damping, mass);
  if (regime === 'underdamped') {
    const k = clampFinite(stiffness, 20, 1000, 100);
    const c = clampFinite(damping, 0.5, 200, 20);
    const m = clampFinite(mass, 0.1, 10, 1);
    const zeta = c / (2 * Math.sqrt(k * m));
    const overshoot = Math.min(1.42, Math.max(1.06, 1 + (1 - zeta) * 0.52));
    return `cubic-bezier(0.28, ${overshoot.toFixed(3)}, 0.56, 1)`;
  }
  if (regime === 'critical') return 'cubic-bezier(0.2, 0, 0, 1)';
  return 'cubic-bezier(0.12, 0, 0.2, 1)';
}

/* Sample analytic mass=1 step response into CSS linear().
 * Handles underdamped, critical, near-critical, overdamped, and low/zero damping safely
 * with exact 0 -> 1 endpoints and finite bounded overshoot. */
export function springToLinear(stiffness: number, damping: number, mass = 1): string {
  const k = clampFinite(stiffness, 20, 1000, 100);
  const c = clampFinite(damping, 0.5, 200, 20);
  const m = clampFinite(mass, 0.1, 10, 1);
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  const pos = (t: number): number => {
    if (t <= 0) return 0;
    if (zeta < 0.9999) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      const val =
        1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
      return Math.max(-0.25, Math.min(1.45, val));
    }
    if (zeta <= 1.0001) {
      return Math.max(0, Math.min(1, 1 - Math.exp(-w0 * t) * (1 + w0 * t)));
    }
    const s = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - s);
    const r2 = -w0 * (zeta + s);
    const denom = r2 - r1;
    if (Math.abs(denom) < 1e-9) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const val = 1 - ((r2 / denom) * Math.exp(r1 * t) + (-r1 / denom) * Math.exp(r2 * t));
    return Math.max(0, Math.min(1, val));
  };

  const decayRate =
    zeta < 1
      ? Math.max(0.35, zeta * w0)
      : Math.max(0.35, w0 * (zeta - Math.sqrt(Math.max(0, zeta * zeta - 1))));
  const settle = Math.min(2.2, Math.max(0.22, 6 / decayRate));
  const samples = 40;
  const stops: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const raw = i === 0 ? 0 : i === samples ? 1 : pos(p * settle);
    const safe = Number.isFinite(raw) ? raw : p;
    stops.push(`${safe.toFixed(4)} ${(p * 100).toFixed(1)}%`);
  }
  return `linear(${stops.join(', ')})`;
}

const STUDIO_OWNED_PROPS = [
  '--dur-instant',
  '--dur-fast',
  '--dur-normal',
  '--dur-slow',
  '--dur-deliberate',
  '--motion-speed',
  '--motion-intensity',
  '--spring-stiffness',
  '--spring-damping',
  '--ease-spring-live',
  '--anim-open',
  '--anim-close',
  '--anim-tab',
] as const;

/* Single-pass token writer from canonical motionMs constants (never re-multiplies
 * computed styles). Returns a restore function for owned inline properties. */
export function applyMotionStudio(
  root: HTMLElement,
  ms: MotionSettings,
  policy?: Pick<EffectiveAdaptivePolicy, 'reducedMotion' | 'perfBudget'>,
): () => void {
  if (typeof document === 'undefined' || !root) return () => {};
  const previous = new Map<string, string>();
  for (const prop of STUDIO_OWNED_PROPS) previous.set(prop, root.style.getPropertyValue(prop));

  const safe = sanitizeMotionSettings(ms);
  const reduce = Boolean(policy?.reducedMotion ?? (safe.reduced || prefersReducedMotion(root)));
  const budgetScale = policy?.perfBudget ? 0.8 : 1;
  const speed = Math.max(0.25, safe.speed);
  const scale = Math.max(0.4, safe.durationScale);

  for (const [k, base] of Object.entries(motionMs)) {
    const computed = reduce
      ? 0
      : Math.max(16, Math.min(1200, Math.round(((base * scale) / speed) * budgetScale)));
    root.style.setProperty(`--dur-${k}`, `${computed}ms`);
  }

  root.style.setProperty('--motion-speed', speed.toFixed(2));
  root.style.setProperty('--motion-intensity', (reduce ? 0 : safe.intensity).toFixed(2));
  root.style.setProperty('--spring-stiffness', String(safe.stiffness));
  root.style.setProperty('--spring-damping', String(safe.damping));

  const supportsLinear =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timing-function', 'linear(0, 1)');
  const springEase = reduce
    ? 'linear'
    : supportsLinear
      ? springToLinear(safe.stiffness, safe.damping, 1)
      : springFallbackBezier(safe.stiffness, safe.damping, 1);
  root.style.setProperty('--ease-spring-live', springEase);

  const set = STYLE_SETS[safe.styleSet] ?? STYLE_SETS.hyprforge;
  const openEase = reduce
    ? 'linear'
    : safe.personality === 'calm'
      ? 'var(--ease-decelerate)'
      : 'var(--ease-spring-live)';
  root.style.setProperty('--anim-open', `${set.open} var(--dur-normal) ${openEase} both`);
  root.style.setProperty(
    '--anim-close',
    `${set.close} var(--dur-fast) var(--ease-accelerate) both`,
  );
  root.style.setProperty('--anim-tab', `${set.tab} var(--dur-fast) var(--ease-decelerate) both`);

  return () => {
    for (const [prop, prev] of previous) {
      if (prev) root.style.setProperty(prop, prev);
      else root.style.removeProperty(prop);
    }
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   CONSOLIDATED SEMANTIC INTERACTION & NARRATIVE VOCABULARY (SLICE 3)
   Transform + opacity only; zero animated filter/blur/box-shadow or forced reflow.
   ═══════════════════════════════════════════════════════════════════════ */

/* Reflow-free subtle focus emphasis via WAAPI (transform only, fine/keyboard safe). */
export function focusPulse(node: HTMLElement) {
  if (typeof window === 'undefined') return {};
  let activeAnim: Animation | null = null;
  const pulse = () => {
    if (
      prefersReducedMotion(node) ||
      document.documentElement.dataset.perf === 'budget' ||
      document.documentElement.dataset.focus === 'ring' ||
      typeof node.animate !== 'function'
    ) {
      return;
    }
    activeAnim?.cancel();
    activeAnim = node.animate([{ transform: 'scale(1.012)' }, { transform: 'scale(1)' }], {
      duration: dur(motionMs.fast, node),
      easing: motion.easing.decelerate,
    });
    activeAnim.finished.catch(() => {});
  };
  node.addEventListener('focusin', pulse);
  return {
    destroy() {
      activeAnim?.cancel();
      activeAnim = null;
      node.removeEventListener('focusin', pulse);
    },
  };
}

/* Snap strip helper with RTL-aware arrow scrolling (preserves existing tabIndex). */
export function scrolling(node: HTMLElement) {
  if (typeof window === 'undefined') return {};
  const hadTabIndex = node.hasAttribute('tabindex');
  const prevTabIndex = node.getAttribute('tabindex');
  node.classList.add('hypr-scroll');
  if (!hadTabIndex) node.tabIndex = 0;
  const rtl = () => getComputedStyle(node).direction === 'rtl';
  const step = (dir: number) => {
    const first = node.firstElementChild as HTMLElement | null;
    const w = first ? first.getBoundingClientRect().width + 16 : node.clientWidth * 0.8;
    const sign = rtl() ? -1 : 1;
    node.scrollBy({
      left: sign * dir * w,
      behavior: prefersReducedMotion(node) ? 'auto' : 'smooth',
    });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      step(1);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      step(-1);
      e.preventDefault();
    }
  };
  node.addEventListener('keydown', onKey);
  return {
    destroy() {
      node.classList.remove('hypr-scroll');
      node.removeEventListener('keydown', onKey);
      if (!hadTabIndex) node.removeAttribute('tabindex');
      else if (prevTabIndex !== null) node.setAttribute('tabindex', prevTabIndex);
    },
  };
}

/* Materialize: bounded subtle perspective/scale + opacity for hero panels/dialogs. */
export function materializeIn(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.ENTER, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) =>
      `opacity:${p.toFixed(3)}; transform:perspective(960px) rotateX(${(8 * (1 - p)).toFixed(2)}deg) scale(${(0.97 + 0.03 * p).toFixed(3)}); transform-origin:top center;`,
  };
}

/* Bubble: bounded scale + opacity for routine transient hints/toasts (function easing). */
export function bubbleIn(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.ENTER, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) => `opacity:${p.toFixed(3)}; transform:scale(${(0.93 + 0.07 * p).toFixed(3)});`,
  };
}

export function bubbleOut(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.EXIT, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) => `opacity:${p.toFixed(3)}; transform:scale(${(0.94 + 0.06 * p).toFixed(3)});`,
  };
}

/* Smoke: gentle dissolution for dismissed noncritical success toasts (zero blur). */
export function smokeOut(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.EXIT, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) =>
      `opacity:${p.toFixed(3)}; transform:translateY(${((1 - p) * -6).toFixed(1)}px) scale(${(1 + (1 - p) * 0.02).toFixed(3)});`,
  };
}

/* Paper: bounded unfold on reveal, distinct short fade/scale on close. */
export function paperIn(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.ENTER, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) =>
      `opacity:${p.toFixed(3)}; transform:scaleY(${(0.94 + 0.06 * p).toFixed(3)}) translateY(${((1 - p) * -6).toFixed(1)}px); transform-origin:top center;`,
  };
}

export function paperOut(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.EXIT, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) =>
      `opacity:${p.toFixed(3)}; transform:scale(${(0.96 + 0.04 * p).toFixed(3)}); transform-origin:center;`,
  };
}

/* BurnOut: stable short fade/scale after confirmed irreversible deletion (zero filter/blur). */
export function burnOut(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.EXIT, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) => `opacity:${p.toFixed(3)}; transform:scale(${(0.94 + 0.06 * p).toFixed(3)});`,
  };
}

/* Construct: bounded reveal for genuinely newly created elements (never hides at opacity 0). */
export function construct(node: Element, params?: { duration?: number }): TransitionConfig {
  const t = timing(Intent.ENTER, node);
  const duration = t.duration === 0 ? 0 : (params?.duration ?? t.duration);
  return {
    duration,
    easing: t.easing,
    css: (p) =>
      `opacity:${(0.35 + 0.65 * p).toFixed(3)}; transform:translateY(${((1 - p) * 6).toFixed(1)}px) scale(${(0.98 + 0.02 * p).toFixed(3)});`,
  };
}

export function constructStagger(count: number, budget = 220): number[] {
  return staggerDelays(
    Math.max(0, Math.min(12, count)),
    Math.max(0, Math.min(320, budget)),
    'linear',
  );
}

/* Swarm: bounded decorative acknowledgment for genuine batch notifications (capped at 6 dots). */
export function swarmTo(target: HTMLElement, count = 4): () => void {
  if (
    typeof document === 'undefined' ||
    !target ||
    !target.isConnected ||
    document.visibilityState === 'hidden' ||
    prefersReducedMotion(target) ||
    document.documentElement.dataset.perf === 'budget' ||
    typeof target.animate !== 'function'
  ) {
    return () => {};
  }
  const n = Math.max(2, Math.min(6, Math.round(count)));
  const tr = target.getBoundingClientRect();
  if (!tr.width && !tr.height) return () => {};
  const cx = tr.left + tr.width / 2;
  const cy = tr.top + tr.height / 2;
  const layer = document.createElement('div');
  layer.className = 'swarm-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:120';
  document.body.appendChild(layer);

  const anims: Animation[] = [];
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.removeEventListener('visibilitychange', onVis);
    for (const a of anims) {
      try {
        a.cancel();
      } catch {
        /* settled */
      }
    }
    layer.remove();
  };
  const onVis = () => {
    if (document.visibilityState === 'hidden') cleanup();
  };
  document.addEventListener('visibilitychange', onVis);

  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const sx = cx + Math.cos(ang) * 96;
    const sy = cy + Math.sin(ang) * 72;
    const d = document.createElement('div');
    d.className = 'swarm-dot';
    d.style.cssText = `position:absolute;left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px;width:6px;height:6px;border-radius:50%;background:var(--ws-accent, var(--accent))`;
    layer.appendChild(d);
    const anim = d.animate(
      [
        { transform: 'translate(0,0) scale(0.4)', opacity: 0 },
        {
          transform: `translate(${((cx - sx) * 0.45).toFixed(1)}px,${((cy - sy) * 0.45).toFixed(1)}px) scale(1)`,
          opacity: 0.9,
          offset: 0.4,
        },
        {
          transform: `translate(${(cx - sx).toFixed(1)}px,${(cy - sy).toFixed(1)}px) scale(0.3)`,
          opacity: 0,
        },
      ],
      { duration: 480, delay: i * 32, easing: motion.easing.decelerate, fill: 'both' },
    );
    anims.push(anim);
  }
  void Promise.all(anims.map((a) => a.finished))
    .then(cleanup)
    .catch(cleanup);
  return cleanup;
}

/* ═══════════════════════════════════════════════════════════════════════
   WSC-01 SLICE 3 — PERCEPTUAL OKLCH / sRGB / WCAG 2.1 CONTRAST ENGINE
   Single math owner for dynamic workspace palette & contrast reporting.
   ═══════════════════════════════════════════════════════════════════════ */

export type WscSurfaceTheme = 'dark' | 'light' | 'warm';

export const WSC_SURFACE_BG: Readonly<Record<WscSurfaceTheme, string>> = Object.freeze({
  dark: '#10212b',
  light: '#f5f7f9',
  warm: '#f4efe6',
});

export const WSC_THEME_ACCENT_L: Readonly<Record<WscSurfaceTheme, number>> = Object.freeze({
  dark: 0.78,
  light: 0.48,
  warm: 0.46,
});

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function oklchToLinearRgb(L: number, C: number, H: number): [number, number, number] {
  const lSafe = clampUnit(L);
  const cSafe = Number.isFinite(C) ? Math.max(0, Math.min(0.4, C)) : 0;
  const rad = ((Number.isFinite(H) ? H : 0) * Math.PI) / 180;
  const a = cSafe * Math.cos(rad);
  const b = cSafe * Math.sin(rad);

  const l_ = lSafe + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = lSafe - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = lSafe - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [clampUnit(r), clampUnit(g), clampUnit(bl)];
}

export function linearToSrgbChannel(c: number): number {
  const x = clampUnit(c);
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

export function srgbToLinearChannel(c: number): number {
  const x = clampUnit(c);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export function oklchToHex(L: number, C: number, H: number): string {
  const [lr, lg, lb] = oklchToLinearRgb(L, C, H);
  const toByte = (v: number) =>
    Math.round(clampUnit(linearToSrgbChannel(v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(lr)}${toByte(lg)}${toByte(lb)}`;
}

export function parseHexRgb(hex: string): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  return [
    Number.parseInt(clean.slice(0, 2), 16) / 255,
    Number.parseInt(clean.slice(2, 4), 16) / 255,
    Number.parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

export function hexToOklch(
  hex: string,
): { readonly lightness: number; readonly chroma: number; readonly hue: number } | null {
  const rgb = parseHexRgb(hex);
  if (!rgb) return null;
  const r = srgbToLinearChannel(rgb[0]);
  const g = srgbToLinearChannel(rgb[1]);
  const b = srgbToLinearChannel(rgb[2]);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.hypot(A, B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    lightness: Math.round(clampUnit(L) * 1000) / 1000,
    chroma: Math.round(Math.min(0.24, Math.max(0, C)) * 1000) / 1000,
    hue: Math.round((Number.isFinite(H) ? H % 360 : 0) * 10) / 10,
  };
}

export function hexRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0;
  const r = srgbToLinearChannel(rgb[0]);
  const g = srgbToLinearChannel(rgb[1]);
  const b = srgbToLinearChannel(rgb[2]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatioHex(hexA: string, hexB: string): number {
  const l1 = hexRelativeLuminance(hexA);
  const l2 = hexRelativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function ensureContrastLightness(
  chroma: number,
  hue: number,
  bgHex: string,
  minRatio = 4.5,
): { readonly lightness: number; readonly hex: string; readonly ratio: number } {
  const bgLum = hexRelativeLuminance(bgHex);
  const preferLighter = bgLum < 0.35;
  let bestHex = preferLighter ? '#f2f7fa' : '#0b1e28';
  let bestRatio = contrastRatioHex(bestHex, bgHex);
  let bestL = preferLighter ? 0.96 : 0.18;

  for (let step = 0; step <= 40; step++) {
    const L = preferLighter ? 0.55 + (step / 40) * 0.43 : 0.55 - (step / 40) * 0.43;
    const candidateHex = oklchToHex(L, chroma, hue);
    const ratio = contrastRatioHex(candidateHex, bgHex);
    if (ratio >= minRatio) {
      return { lightness: Math.round(L * 1000) / 1000, hex: candidateHex, ratio };
    }
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestHex = candidateHex;
      bestL = L;
    }
  }
  return { lightness: Math.round(bestL * 1000) / 1000, hex: bestHex, ratio: bestRatio };
}

export interface WcagAccentReport {
  readonly theme: WscSurfaceTheme;
  readonly surfaceHex: string;
  readonly accentHex: string;
  readonly accentOnSurfaceRatio: number;
  readonly textOnAccentRatio: number;
  readonly passesUi: boolean;
  readonly passesText: boolean;
  readonly passesButtonInk: boolean;
  readonly recommendedButtonInk: '#071a1c' | '#ffffff';
  readonly safeTextHex: string;
  readonly safeTextRatio: number;
}

/**
 * Evaluate rendered WCAG 2.1 contrast for a workspace accent against the actual
 * rendered VAS surface background in dark, light, or warm themes.
 */
export function wcagAccentReport(
  accent: { readonly hue: number; readonly chroma: number; readonly lightness?: number },
  theme: WscSurfaceTheme = 'dark',
): WcagAccentReport {
  const surfaceHex = WSC_SURFACE_BG[theme];
  const renderedL =
    typeof accent.lightness === 'number' && Number.isFinite(accent.lightness)
      ? clampUnit(accent.lightness)
      : WSC_THEME_ACCENT_L[theme];
  const accentHex = oklchToHex(renderedL, accent.chroma, accent.hue);
  const accentOnSurfaceRatio = contrastRatioHex(accentHex, surfaceHex);
  const darkInkRatio = contrastRatioHex('#071a1c', accentHex);
  const lightInkRatio = contrastRatioHex('#ffffff', accentHex);
  const recommendedButtonInk: '#071a1c' | '#ffffff' =
    darkInkRatio >= lightInkRatio ? '#071a1c' : '#ffffff';
  const textOnAccentRatio = Math.max(darkInkRatio, lightInkRatio);
  const passesUi = accentOnSurfaceRatio >= 3.0;
  const passesText = accentOnSurfaceRatio >= 4.5;
  const safeText = passesText
    ? { hex: accentHex, ratio: accentOnSurfaceRatio }
    : ensureContrastLightness(accent.chroma, accent.hue, surfaceHex, 4.5);

  return {
    theme,
    surfaceHex,
    accentHex,
    accentOnSurfaceRatio,
    textOnAccentRatio,
    passesUi,
    passesText,
    passesButtonInk: textOnAccentRatio >= 4.5,
    recommendedButtonInk,
    safeTextHex: safeText.hex,
    safeTextRatio: safeText.ratio,
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   WSC-01 SLICE 4 — INHERITED ANIMATION TREE & BOUNDED SPRING DECAY
   Single motion owner (never duplicated in catalog.ts). Composes ONCE
   with UIF-02 effective policy & --dur-normal.
   ═══════════════════════════════════════════════════════════════════════ */

export const WSC_DIALOG_MOTION = Object.freeze({
  parentScale: 0.85,
  childShare: 0.5,
  /** Local scale of the priority name branch: 1 - (1 - 0.85) * 0.5 = 0.925. */
  childLocalScale: 0.925,
  /** Composed world-space scale with parent: 0.85 * 0.925 = 0.78625. */
  composedWorldScale: 0.78625,
  baseDurationMs: 200,
  winIn: 'cubic-bezier(0.16, 1, 0.3, 1)',
  wind: 'cubic-bezier(0.05, 0.9, 0.1, 1.05)',
  groupStepMs: 55,
  maxStaggerMs: 220,
  errorShakeMs: 360,
  /* WSC-02 bounded micro-interaction timings (zero perpetual loops, zero fake dry-run waits) */
  selectSpringMs: 280,
  selectEdgeCueMs: 600,
  rejectShakeMs: 280,
  previewWipeMs: 260,
  categoryStaggerStepMs: 45,
  typingGlowIdleMs: 600,
  checkDrawMs: 150,
  checkBounceMs: 320,
  domainPopMs: 220,
  idleEscalationStepMs: 2000,
  idleEscalationMaxLevel: 4,
  stressCycleStepMs: 1600,
  stressCycleMaxSteps: 6,
  ambientMaxMs: 8000,
});

export type WscSurfaceEffectKind =
  | 'none'
  | 'pending'
  | 'reject'
  | 'selecting'
  | 'preview-wipe'
  | 'valid-bounce'
  | 'domain-pop'
  | 'typing'
  | 'clock-demo'
  | 'review-alarm'
  | 'recommended';

export interface WscSurfaceEffectInput {
  readonly reducedMotion?: boolean;
  readonly forcedColors?: boolean;
  readonly hidden?: boolean;
  readonly perfBudget?: boolean;
  readonly silentProfile?: boolean;
  readonly processing?: boolean;
  readonly rejected?: boolean;
  readonly selecting?: boolean;
  readonly previewWipe?: boolean;
  readonly validFirstTransition?: boolean;
  readonly domainChanged?: boolean;
  readonly typing?: boolean;
  readonly selected?: boolean;
  readonly clockDemo?: boolean;
  readonly reviewAlarm?: boolean;
  readonly recommended?: boolean;
}

export interface WscSurfaceEffectResult {
  readonly effect: WscSurfaceEffectKind;
  readonly durationMs: number;
  readonly maxIterations: number;
  readonly blockedByPolicy: boolean;
}

/**
 * Single motion state arbiter for WSC-02 New Workspace surfaces.
 * Enforces strict precedence: policy/accessibility gate > real processing >
 * reject > explicit one-shot user cue > bounded advisory cue (never perpetual,
 * and never colliding with selected state).
 */
export function resolveWscSurfaceEffect(input: WscSurfaceEffectInput): WscSurfaceEffectResult {
  if (
    input.reducedMotion ||
    input.forcedColors ||
    input.hidden ||
    input.perfBudget ||
    input.silentProfile
  ) {
    return { effect: 'none', durationMs: 0, maxIterations: 0, blockedByPolicy: true };
  }
  if (input.processing) {
    return { effect: 'pending', durationMs: 0, maxIterations: 0, blockedByPolicy: false };
  }
  if (input.rejected) {
    return {
      effect: 'reject',
      durationMs: WSC_DIALOG_MOTION.rejectShakeMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.selecting) {
    return {
      effect: 'selecting',
      durationMs: WSC_DIALOG_MOTION.selectSpringMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.previewWipe) {
    return {
      effect: 'preview-wipe',
      durationMs: WSC_DIALOG_MOTION.previewWipeMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.validFirstTransition) {
    return {
      effect: 'valid-bounce',
      durationMs: WSC_DIALOG_MOTION.checkBounceMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.domainChanged) {
    return {
      effect: 'domain-pop',
      durationMs: WSC_DIALOG_MOTION.domainPopMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.typing) {
    return {
      effect: 'typing',
      durationMs: WSC_DIALOG_MOTION.typingGlowIdleMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.clockDemo) {
    return {
      effect: 'clock-demo',
      durationMs: WSC_DIALOG_MOTION.ambientMaxMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.reviewAlarm) {
    return {
      effect: 'review-alarm',
      durationMs: WSC_DIALOG_MOTION.ambientMaxMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  if (input.recommended && !input.selected) {
    return {
      effect: 'recommended',
      durationMs: WSC_DIALOG_MOTION.ambientMaxMs,
      maxIterations: 1,
      blockedByPolicy: false,
    };
  }
  return { effect: 'none', durationMs: 0, maxIterations: 0, blockedByPolicy: false };
}

/**
 * Logical start-to-end wipe keyframes for WSC-02 preview context switches.
 * Uses transform + opacity only and flips inline direction cleanly for RTL.
 */
export function wscLogicalWipeFrames(
  rtl: boolean,
  distancePx = 12,
): Record<string, string | number>[] {
  const safePx = Number.isFinite(distancePx) ? Math.max(0, Math.min(24, distancePx)) : 12;
  const startX = (rtl ? -1 : 1) * safePx;
  return [
    { opacity: 0.72, transform: `translateX(${startX}px)` },
    { opacity: 1, transform: 'translateX(0px)' },
  ];
}

/**
 * Compute child local entrance scale inheriting a fraction of parent travel:
 * inheritedScaleFrom(0.85, 0.5) => 0.925 (composed world scale: 0.85 * 0.925 = 0.78625).
 */
export function inheritedScaleFrom(parentScale: number, share = 0.5): number {
  const safeParent = Number.isFinite(parentScale) ? Math.max(0, Math.min(1, parentScale)) : 1;
  const safeShare = Number.isFinite(share) ? Math.max(0, Math.min(1, share)) : 0.5;
  return Math.round((1 - (1 - safeParent) * safeShare) * 100000) / 100000;
}

/**
 * Sample a bounded decaying spring oscillation (impulse response) starting and ending at 0.
 * Used for restrained one-shot horizontal error cues on non-layout wrappers.
 */
export function sampleSpringDecay(
  opts: { mass?: number; stiffness?: number; damping?: number; amplitude?: number } = {},
  durationMs: number = WSC_DIALOG_MOTION.errorShakeMs,
  samples = 20,
): number[] {
  const m = clampFinite(opts.mass ?? 1, 0.1, 10, 1);
  const k = clampFinite(opts.stiffness ?? 70, 10, 1000, 70);
  const c = clampFinite(opts.damping ?? 10, 0.5, 200, 10);
  const amp = clampFinite(opts.amplitude ?? 5, 0, 16, 5);
  const durSec = clampFinite(durationMs, 80, 1200, 360) / 1000;
  const count = Math.max(4, Math.min(64, Math.round(Number.isFinite(samples) ? samples : 20)));

  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  const raw: number[] = [];
  let maxAbs = 0;
  for (let i = 0; i <= count; i++) {
    if (i === 0 || i === count) {
      raw.push(0);
      continue;
    }
    const p = i / count;
    const t = p * durSec * 4.5;
    let val: number;
    if (zeta < 0.999) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      val = Math.exp(-zeta * w0 * t) * Math.sin(wd * t);
    } else if (zeta <= 1.001) {
      val = w0 * t * Math.exp(-w0 * t);
    } else {
      const s = Math.sqrt(zeta * zeta - 1);
      val = Math.exp(-w0 * (zeta - s) * t) - Math.exp(-w0 * (zeta + s) * t);
    }
    // Smooth taper to exact 0 at final frame so WAAPI ends cleanly without snap
    const taper = Math.sin(Math.PI * (1 - p));
    const safe = Number.isFinite(val) ? val * Math.min(1, taper * 2.2) : 0;
    if (Math.abs(safe) > maxAbs) maxAbs = Math.abs(safe);
    raw.push(safe);
  }

  const norm = maxAbs > 1e-6 ? amp / maxAbs : 0;
  return raw.map((v, idx) =>
    idx === 0 || idx === raw.length - 1 ? 0 : Math.round(v * norm * 100) / 100,
  );
}

export interface WscMotionTiming {
  readonly reduced: boolean;
  readonly durationMs: number;
  readonly groupStepMs: number;
  readonly allowErrorCue: boolean;
}

/**
 * Resolve effective WSC-01 dialog motion timing composing ONCE with UIF-02 policy.
 * Never invents a second timing system or overrides reduced-motion / calm / silent / budget.
 */
export function resolveWscMotionTiming(root?: Element | null): WscMotionTiming {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      reduced: false,
      durationMs: WSC_DIALOG_MOTION.baseDurationMs,
      groupStepMs: WSC_DIALOG_MOTION.groupStepMs,
      allowErrorCue: true,
    };
  }
  const docEl = document.documentElement;
  const profile = docEl.dataset.motionProfile;
  const perfBudget = docEl.dataset.perf === 'budget';
  const forcedColors =
    typeof window.matchMedia === 'function' && window.matchMedia('(forced-colors: active)').matches;
  const reduced =
    prefersReducedMotion(root) ||
    profile === 'silent' ||
    forcedColors ||
    document.visibilityState === 'hidden';

  if (reduced) {
    return { reduced: true, durationMs: 0, groupStepMs: 0, allowErrorCue: false };
  }

  // Read UIF-02 effective --dur-normal ONCE and scale 200ms baseline proportionally
  const normalRaw = Number.parseFloat(
    getComputedStyle(docEl).getPropertyValue('--dur-normal') || '',
  );
  const ratio = Number.isFinite(normalRaw) && normalRaw > 0 ? normalRaw / motionMs.normal : 1;
  const durationMs = Math.max(
    80,
    Math.min(480, Math.round(WSC_DIALOG_MOTION.baseDurationMs * ratio)),
  );
  const groupStepMs = perfBudget
    ? 0
    : Math.max(0, Math.min(70, Math.round(WSC_DIALOG_MOTION.groupStepMs * ratio)));
  return {
    reduced: false,
    durationMs,
    groupStepMs,
    allowErrorCue: !perfBudget && profile !== 'calm',
  };
}
