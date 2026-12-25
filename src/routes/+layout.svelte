<script lang="ts">
  import '../app.css';
  import { fly, fade } from 'svelte/transition';
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import { writable } from 'svelte/store';
  import { beforeNavigate, onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import {
    enterFly,
    exitFade,
    installAdaptiveDisplay,
    installAmbientLight,
    installAnticipation,
    installEmptyStates,
    installLivingGradients,
    installNotifications,
    installStateFeedback,
    navigationMotion,
    watchMotionPreference,
    prefersReducedMotion,
    cancelMotionTransitions,
    defaultDisplaySettings,
    type DisplaySettings,
    type DisplayReadout,
  } from '$lib/shared/motion';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import ScopeSupportBanner from '$lib/components/shell/ScopeSupportBanner.svelte';
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  import { ideasSpaces } from '$lib/integration/ideas-spaces.svelte';
  import { ephemeralContexts } from '$lib/ai-system/workspace.svelte';
  import { provideSession } from '$lib/integration/session';
  import { evaluateScopedModuleAccess, resolvePortalLocation } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { workspaceTones, themeForWorkspace } from '$lib/workspaces/catalog';
  import {
    loadMemory,
    rememberHref,
    resumableHref,
    setVisualMemory,
    workspaceForAddress,
  } from '$lib/workspaces/visual-memory';

  const DISPLAY_KEY = 'vas-display-v1';
  const DISPLAY_MODES: readonly DisplaySettings['mode'][] = ['auto', 'day', 'night', 'contrast'];

  function clampNum(value: unknown, min: number, max: number, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : fallback;
  }

  function sanitizeDisplaySettings(raw: unknown): DisplaySettings {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...defaultDisplaySettings };
    const rec = raw as Record<string, unknown>;
    const mode = DISPLAY_MODES.includes(rec.mode as DisplaySettings['mode'])
      ? (rec.mode as DisplaySettings['mode'])
      : defaultDisplaySettings.mode;
    const lat =
      typeof rec.lat === 'number' && Number.isFinite(rec.lat) && rec.lat >= -90 && rec.lat <= 90
        ? rec.lat
        : null;
    const lng =
      typeof rec.lng === 'number' && Number.isFinite(rec.lng) && rec.lng >= -180 && rec.lng <= 180
        ? rec.lng
        : null;
    return {
      mode,
      contrastBias: clampNum(rec.contrastBias, -0.3, 0.3, defaultDisplaySettings.contrastBias),
      warmthBias: clampNum(rec.warmthBias, 0, 1, defaultDisplaySettings.warmthBias),
      nightStart: clampNum(rec.nightStart, 16, 22, defaultDisplaySettings.nightStart),
      nightEnd: clampNum(rec.nightEnd, 4, 9, defaultDisplaySettings.nightEnd),
      veil: clampNum(rec.veil, 0, 0.25, defaultDisplaySettings.veil),
      sensor: typeof rec.sensor === 'boolean' ? rec.sensor : defaultDisplaySettings.sensor,
      contentAware:
        typeof rec.contentAware === 'boolean'
          ? rec.contentAware
          : defaultDisplaySettings.contentAware,
      lat: lat !== null && lng !== null ? lat : null,
      lng: lat !== null && lng !== null ? lng : null,
    };
  }

  let display = $state<DisplaySettings>({ ...defaultDisplaySettings });
  let readout = $state<DisplayReadout>({
    lux: null,
    sensorState: 'off',
    phase: 'day',
    temp: 0,
    contrast: 0,
    content: 0,
    sunrise: null,
    sunset: null,
  });
  let displayDockOpen = $state(false);
  let geoMsg = $state('');
  let geoPending = $state(false);
  let copied = $state(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let displayMounted = false;
  let displayHandle: ReturnType<typeof installAdaptiveDisplay> | null = null;

  function refreshDisplay(): void {
    if (!displayHandle) return;
    displayHandle.refresh();
    readout = displayHandle.readout();
  }

  function setMode(m: DisplaySettings['mode']): void {
    display.mode = m;
    if (m === 'night' && display.warmthBias === 0) display.warmthBias = 0.85;
    refreshDisplay();
  }

  function useMyLocation(): void {
    if (!browser || geoPending) return;
    if (!navigator.geolocation) {
      geoMsg = 'الموقع غير مدعوم — يُستخدم الجدول اليدوي';
      return;
    }
    geoPending = true;
    geoMsg = 'جارٍ تحديد الموقع…';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!displayMounted) return;
        geoPending = false;
        display.lat = Number(pos.coords.latitude.toFixed(3));
        display.lng = Number(pos.coords.longitude.toFixed(3));
        geoMsg = `${display.lat}°, ${display.lng}°`;
        refreshDisplay();
      },
      () => {
        if (!displayMounted) return;
        geoPending = false;
        geoMsg = 'تعذّر الوصول للموقع — يُستخدم الجدول اليدوي';
      },
      { timeout: 8000, maximumAge: 600000 },
    );
  }

  function resetDisplay(): void {
    display = { ...defaultDisplaySettings };
    geoMsg = '';
    geoPending = false;
    refreshDisplay();
  }

  async function exportDisplay(): Promise<void> {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ settings: display, readout }, null, 2));
      if (!displayMounted) return;
      copied = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => (copied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }

  $effect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
    } catch {
      /* Optional preference. */
    }
  });

  const production = provideSession();
  const registry = workspaceRegistry(production);
  const ideas = ideasSpaces(production);
  const contextLifetimes = ephemeralContexts(production);
  const visualMemory = setVisualMemory(writable<ReadonlyMap<string, string>>(new Map()));
  onDestroy(() => production.dispose());
  const monitors = production.monitors;
  $effect(() => {
    for (const observe of $monitors) observe();
  });

  let { children } = $props();
  let collapsed = $state(false);
  let mobileOpen = $state(false);
  let hydrated = $state(false);
  let animateWorkspace = $state(false);
  type Theme = 'dark' | 'light';
  const themeKey = 'vas-theme-v1';
  let theme = $state<Theme>('dark');
  let themeOverride: Theme | null = null;
  function applyTheme(next: Theme) {
    if (!browser) return;
    theme = next;
    document.documentElement.dataset.theme = next;
  }
  function toggleTheme() {
    if (!browser) return;
    themeOverride = theme === 'dark' ? 'light' : 'dark';
    applyTheme(themeOverride);
    try {
      localStorage.setItem(themeKey, themeOverride);
    } catch {
      /* The in-tab theme still works. */
    }
  }

  const CTX_KEY = 'vas-workspace-context-v1';
  const CTX_LIMIT = 12;
  const scrollSelectors = [
    '#main-content',
    '.app-main',
    '.board-scroll',
    '.timeline-scroll',
    '.source-grid',
    '.agent-body',
    '.dependency-flow',
  ];
  type Context = {
    href: string;
    savedAt: number;
    windowScroll: number;
    scrolls: Record<string, [number, number]>;
    selectedId: string | null;
  };
  const contexts = new Map<string, Context>();
  let resuming = false;
  let lastRestored = '';
  let generation = 0;
  let glowTarget: HTMLElement | null = null;
  let glowTimer: ReturnType<typeof setTimeout> | undefined;
  const validOffset = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

  function loadContexts() {
    try {
      const stored = JSON.parse(localStorage.getItem(CTX_KEY) ?? '{}') as Record<string, Context>;
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return;
      for (const [id, context] of Object.entries(stored)) {
        if (
          !context ||
          typeof context.href !== 'string' ||
          !validOffset(context.savedAt) ||
          !validOffset(context.windowScroll)
        )
          continue;
        const href = resumableHref(registry.data, id, context.href);
        if (!href) continue;
        const scrolls: Context['scrolls'] = {};
        for (const selector of scrollSelectors) {
          const position = context.scrolls?.[selector];
          if (Array.isArray(position) && validOffset(position[0]) && validOffset(position[1]))
            scrolls[selector] = [position[0], position[1]];
        }
        contexts.set(id, {
          href,
          savedAt: context.savedAt,
          windowScroll: context.windowScroll,
          scrolls,
          selectedId: typeof context.selectedId === 'string' ? context.selectedId : null,
        });
      }
      trimContexts();
    } catch {
      // Browser storage is optional.
    }
  }

  function trimContexts() {
    const oldest = [...contexts].sort((a, b) => a[1].savedAt - b[1].savedAt);
    for (const [id] of oldest.slice(0, Math.max(0, oldest.length - CTX_LIMIT))) contexts.delete(id);
  }

  function snapshotContext(url: URL) {
    if (!hydrated || resuming) return;
    const workspace = workspaceForAddress(registry.data, url.searchParams);
    if (!workspace) return;
    const id = workspace.workspaceId;
    const href = resumableHref(registry.data, id, url.pathname + url.search);
    if (!href) return;
    const scrolls: Context['scrolls'] = {};
    for (const selector of scrollSelectors) {
      const element = document.querySelector<HTMLElement>(selector);
      if (element)
        scrolls[selector] = [Math.max(0, element.scrollTop), Math.max(0, element.scrollLeft)];
    }
    const selectedId =
      url.pathname === '/pre-production/ideas' ? ideas.forWorkspace(id).selectedId : null;
    contexts.set(id, {
      href,
      savedAt: Date.now(),
      windowScroll: Math.max(0, window.scrollY),
      scrolls,
      selectedId,
    });
    trimContexts();
    try {
      localStorage.setItem(CTX_KEY, JSON.stringify(Object.fromEntries(contexts)));
    } catch {
      // Retain the in-memory snapshot.
    }
  }

  function clearGlow() {
    clearTimeout(glowTimer);
    glowTarget?.classList.remove('restore-glow', 'restore-glow-static');
    glowTarget = null;
  }
  function updateGlow() {
    if (!glowTarget) return;
    const reduced = prefersReducedMotion(glowTarget);
    glowTarget.classList.toggle('restore-glow', !reduced);
    glowTarget.classList.toggle('restore-glow-static', reduced);
  }
  function cancelRestore() {
    generation++;
    resuming = false;
    clearGlow();
  }
  async function restoreContext(id: string, href: string, context: Context) {
    const current = ++generation;
    resuming = true;
    try {
      await tick();
      if (generation !== current) return;
      if (href.startsWith('/pre-production/ideas?') && context.selectedId) {
        const store = ideas.forWorkspace(id);
        if (store.ideas.some((idea) => idea.id === context.selectedId))
          store.selectedId = context.selectedId;
      }
      await tick();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      if (
        generation !== current ||
        resumableHref(registry.data, id, page.url.pathname + page.url.search) !== href
      )
        return;
      window.scrollTo({ top: context.windowScroll, behavior: 'instant' });
      for (const [selector, [top, left]] of Object.entries(context.scrolls)) {
        const element = document.querySelector<HTMLElement>(selector);
        if (element) element.scrollTo({ top, left, behavior: 'instant' });
      }
      glowTarget = context.selectedId
        ? ([...document.querySelectorAll<HTMLElement>('[data-ctx-id]')].find(
            (element) => element.dataset.ctxId === context.selectedId,
          ) ?? null)
        : null;
      glowTarget ??= document.querySelector<HTMLElement>('.idea-view-content');
      if (glowTarget) {
        updateGlow();
        glowTimer = setTimeout(clearGlow, 1000);
      }
    } finally {
      if (generation === current) resuming = false;
    }
  }

  beforeNavigate((nav) => {
    if (nav.from) snapshotContext(nav.from.url);
    cancelRestore();
    lastRestored = '';
  });

  $effect(() => {
    if (!hydrated) return;
    const url = page.url;
    const search = urlSearch;
    untrack(() => {
      const workspace = workspaceForAddress(registry.data, new URLSearchParams(search));
      if (!workspace) return;
      const id = workspace.workspaceId;
      const href = resumableHref(registry.data, id, url.pathname + search);
      const context = contexts.get(id);
      const key = id + ':' + href;
      if (!href || context?.href !== href || lastRestored === key) return;
      lastRestored = key;
      void restoreContext(id, href, context);
    });
  });

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let activeWorkspace = $derived(
    workspaceForAddress(registry.data, new URLSearchParams(urlSearch)),
  );
  let tone = $derived(
    activeWorkspace && workspaceTones.includes(activeWorkspace.tone)
      ? activeWorkspace.tone
      : 'teal',
  );
  let paletteOverride = $state<{ workspaceId: string; hue: number; chroma: number } | null>(null);
  let paletteBase = $derived(themeForWorkspace(activeWorkspace));
  let paletteHue = $derived(
    paletteOverride?.workspaceId === activeWorkspace?.workspaceId && paletteOverride
      ? paletteOverride.hue
      : paletteBase.hue,
  );
  let paletteChroma = $derived(
    paletteOverride?.workspaceId === activeWorkspace?.workspaceId && paletteOverride
      ? paletteOverride.chroma
      : paletteBase.chroma,
  );

  $effect(() => {
    const id = activeWorkspace?.workspaceId;
    if (!browser || !hydrated || !id) {
      paletteOverride = null;
      return;
    }
    try {
      const stored: unknown = JSON.parse(localStorage.getItem('vas-palette-v1:' + id) ?? 'null');
      if (
        typeof stored === 'object' &&
        stored !== null &&
        'hue' in stored &&
        'chroma' in stored &&
        typeof stored.hue === 'number' &&
        Number.isFinite(stored.hue) &&
        typeof stored.chroma === 'number' &&
        Number.isFinite(stored.chroma)
      ) {
        paletteOverride = {
          workspaceId: id,
          hue: Math.min(360, Math.max(0, stored.hue)),
          chroma: Math.min(0.16, Math.max(0, stored.chroma)),
        };
      } else {
        paletteOverride = null;
      }
    } catch {
      paletteOverride = null;
    }
  });

  function updatePalette(hue: number, chroma: number) {
    const id = activeWorkspace?.workspaceId;
    if (!browser || !id) return;
    paletteOverride = { workspaceId: id, hue, chroma };
    try {
      localStorage.setItem('vas-palette-v1:' + id, JSON.stringify({ hue, chroma }));
    } catch {
      /* Optional preference. */
    }
  }

  function resetPalette() {
    const id = activeWorkspace?.workspaceId;
    if (!browser || !id) return;
    paletteOverride = null;
    try {
      localStorage.removeItem('vas-palette-v1:' + id);
    } catch {
      /* Optional preference. */
    }
  }

  let portalScriptMode = $derived(
    page.url.pathname === '/home' &&
      resolvePortalLocation(registry.data, urlSearch).kind === 'script',
  );
  let scopeAccess = $derived(
    evaluateScopedModuleAccess(registry.data, page.url.pathname, urlSearch),
  );
  /* ---------- Live Collaborative Workspaces (محاكاة محلية حتمية) ---------- */
  interface CollabMeta {
    id: string;
    name: string;
    role: string;
    initials: string;
    color: string;
  }
  interface Motion {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tx: number;
    ty: number;
    pause: number;
    trail: { x: number; y: number; at: number }[];
    el: HTMLDivElement;
    paths: SVGPathElement[];
    group: SVGGElement;
  }

  const P_COLORS = ['#6ea8ff', '#f0b45f', '#b9a3ff', '#6fd39a', '#f08a8a', '#62d0d8'];
  const P_PEOPLE: [string, string][] = [
    ['ليلى حسن', 'مونتاج'],
    ['Omar Farouk', 'Research'],
    ['د. سمير عادل', 'مراجعة طبية'],
    ['نور الدين', 'Storyboard'],
    ['Maya Chen', 'Motion'],
    ['سارة مهدي', 'Rights & Clearances'],
    ['Yusuf Ali', 'Sound'],
    ['هند كاظم', 'Script'],
  ];
  const P_DEFAULTS = {
    playing: true,
    speed: 1,
    trailLen: 26,
    trailOpacity: 0.55,
    count: 3,
    glow: true,
    labels: true,
    trails: true,
  };

  let presenceRoot = $state<HTMLDivElement | null>(null);
  let roster = $state<CollabMeta[]>([]);
  let pSettings = $state({ ...P_DEFAULTS });
  let pCopied = $state(false);
  let pDockOpen = $state(false);
  let pReduced = $state(false);
  let pVisible = $state(true);
  let pCopiedTimer: ReturnType<typeof setTimeout> | undefined;
  let pMounted = false;
  let pSeedOffset = $state(0);

  let pWs = $derived(activeWorkspace?.workspaceId ?? '');
  let presenceActive = $derived(browser && hydrated && !!pWs && scopeAccess.kind === 'pass');
  let pRunning = $derived(pSettings.playing && !pReduced && pVisible && presenceActive);

  const motions = new Map<string, Motion>();
  let pRaf = 0;
  let pLast = 0;
  let pRect = { x: 0, y: 0, w: 0, h: 0 };
  let pResize: ResizeObserver | null = null;
  let pSeed = 1;
  let pRandom = pRng(1);

  function pHash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function pRng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pMeasure(): void {
    const main = document.getElementById('main-content');
    if (!main) return;
    const r = main.getBoundingClientRect();
    const left = Math.min(window.innerWidth, Math.max(0, r.left));
    const top = Math.min(window.innerHeight, Math.max(0, r.top));
    const right = Math.min(window.innerWidth, Math.max(left, r.right));
    const bottom = Math.min(window.innerHeight, Math.max(top, r.bottom));
    pRect = {
      x: Math.min(right, left + 12),
      y: Math.min(bottom, top + 12),
      w: Math.max(0, right - left - 170),
      h: Math.max(0, bottom - top - 42),
    };
    for (const m of motions.values()) {
      m.x = Math.min(Math.max(m.x, pRect.x), pRect.x + pRect.w);
      m.y = Math.min(Math.max(m.y, pRect.y), pRect.y + pRect.h);
      m.tx = Math.max(pRect.x, Math.min(pRect.x + pRect.w, m.tx));
      m.ty = Math.max(pRect.y, Math.min(pRect.y + pRect.h, m.ty));
      m.trail = [];
    }
    pRenderOnce();
  }

  function pBuild(): void {
    if (!presenceRoot) return;
    pStop();
    motions.clear();
    presenceRoot.replaceChildren();
    pSeed = pHash(pWs) + pSeedOffset * 7919;
    pRandom = pRng(pSeed);
    const rand = pRandom;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'presence-trails');
    presenceRoot.appendChild(svg);

    const next: CollabMeta[] = [];
    const used = new Set<number>();
    for (let i = 0; i < pSettings.count; i++) {
      let pi = Math.floor(rand() * P_PEOPLE.length);
      while (used.has(pi)) pi = (pi + 1) % P_PEOPLE.length;
      used.add(pi);
      const [name, role] = P_PEOPLE[pi];
      const color = P_COLORS[i % P_COLORS.length];
      const id = `${pWs}-c${i}`;
      next.push({ id, name, role, initials: name.trim()[0] ?? '•', color });

      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      svg.appendChild(group);
      const paths: SVGPathElement[] = [];
      for (let b = 0; b < 4; b++) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        group.appendChild(path);
        paths.push(path);
      }

      const el = document.createElement('div');
      el.className = 'presence-cursor';
      el.style.setProperty('--p-color', color);
      const pointer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      pointer.setAttribute('class', 'p-pointer');
      pointer.setAttribute('viewBox', '0 0 16 16');
      pointer.setAttribute('fill', color);
      const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      shape.setAttribute('d', 'M1 1l5.5 13 2-5.5L14 6.5z');
      shape.setAttribute('stroke', '#08131a');
      pointer.append(shape);
      const avatar = document.createElement('span');
      avatar.className = 'p-avatar';
      avatar.textContent = next[i].initials;
      const label = document.createElement('span');
      label.className = 'p-name';
      label.dir = 'auto';
      label.textContent = name;
      const roleLabel = document.createElement('small');
      roleLabel.textContent = role;
      label.append(roleLabel);
      el.append(pointer, avatar, label);
      presenceRoot.appendChild(el);

      const x = pRect.x + rand() * pRect.w;
      const y = pRect.y + rand() * pRect.h;
      motions.set(id, {
        x,
        y,
        vx: 0,
        vy: 0,
        tx: pRect.x + rand() * pRect.w,
        ty: pRect.y + rand() * pRect.h,
        pause: rand() * 1.2,
        trail: [],
        el,
        paths,
        group,
      });
    }
    roster = next;
    pApplyVisuals();
    pRenderOnce();
    pStart();
  }

  function pApplyVisuals(): void {
    presenceRoot?.classList.toggle('is-playing', pRunning);
    presenceRoot?.classList.toggle('has-glow', pSettings.glow);
    for (const m of motions.values()) {
      const name = m.el.querySelector<HTMLElement>('.p-name');
      if (name) name.style.display = pSettings.labels ? '' : 'none';
      if (!pSettings.trails || pReduced || !pVisible) {
        m.trail = [];
        for (const p of m.paths) p.removeAttribute('d');
      }
    }
  }

  function pRenderOnce(): void {
    for (const m of motions.values()) {
      m.el.style.transform = `translate3d(${m.x}px, ${m.y}px, 0)`;
    }
  }

  function pTick(now: number): void {
    pRaf = 0;
    if (!pRunning || document.visibilityState === 'hidden') return;
    const dt = Math.min(0.033, (now - pLast) / 1000 || 0.016);
    pLast = now;
    const step = dt * pSettings.speed;
    const rand = pRandom;

    for (const m of motions.values()) {
      if (m.pause > 0) {
        m.pause -= step;
      } else {
        const ax = (m.tx - m.x) * 6.5;
        const ay = (m.ty - m.y) * 6.5;
        const damp = Math.pow(0.82, step * 60);
        m.vx = (m.vx + ax * step) * damp;
        m.vy = (m.vy + ay * step) * damp;
        m.x += m.vx * step;
        m.y += m.vy * step;
        if (Math.hypot(m.tx - m.x, m.ty - m.y) < 7) {
          m.pause = 0.4 + rand() * 1.6;
          m.tx = pRect.x + rand() * pRect.w;
          m.ty = pRect.y + rand() * pRect.h;
        }
      }

      m.x = Math.max(pRect.x, Math.min(pRect.x + pRect.w, m.x));
      m.y = Math.max(pRect.y, Math.min(pRect.y + pRect.h, m.y));
      const lastP = m.trail[m.trail.length - 1];
      if (pSettings.trails && (!lastP || Math.hypot(m.x - lastP.x, m.y - lastP.y) > 1.6)) {
        m.trail.push({ x: m.x, y: m.y, at: now });
      }
      const maxLen = Math.max(2, Math.round(pSettings.trailLen));
      m.trail = m.trail.filter((point) => now - point.at < 1800);
      while (m.trail.length > maxLen) m.trail.shift();

      m.el.style.transform = `translate3d(${m.x}px, ${m.y}px, 0)`;

      if (pSettings.trails && m.trail.length > 2) {
        const n = m.trail.length;
        for (let b = 0; b < m.paths.length; b++) {
          const from = Math.floor((b * (n - 1)) / m.paths.length);
          const to = Math.floor(((b + 1) * (n - 1)) / m.paths.length) + 1;
          let d = '';
          for (let i = from; i < to && i < n; i++) {
            d += (i === from ? 'M' : 'L') + m.trail[i].x.toFixed(1) + ' ' + m.trail[i].y.toFixed(1);
          }
          const t = (b + 1) / m.paths.length;
          m.paths[b].setAttribute('d', d);
          m.paths[b].setAttribute(
            'stroke-opacity',
            (
              Math.pow(t, 1.7) *
              pSettings.trailOpacity *
              Math.max(0, 1 - (now - m.trail[to - 1].at) / 1800)
            ).toFixed(3),
          );
          m.paths[b].setAttribute('stroke-width', (0.8 + 2.2 * t).toFixed(2));
        }
      } else for (const path of m.paths) path.removeAttribute('d');
    }
    pRaf = requestAnimationFrame(pTick);
  }

  function pStart(): void {
    if (pRaf || !pRunning || !presenceRoot || document.visibilityState === 'hidden') return;
    pLast = performance.now();
    pRaf = requestAnimationFrame(pTick);
  }
  function pStop(): void {
    if (pRaf) cancelAnimationFrame(pRaf);
    pRaf = 0;
  }

  function pRebuild(): void {
    untrack(() => {
      pMeasure();
      pBuild();
    });
  }

  $effect(() => {
    if (!presenceActive || !presenceRoot) return;
    void pWs;
    void pSettings.count;
    void pSeedOffset;
    untrack(() => {
      pMeasure();
      pBuild();
    });
    const main = document.getElementById('main-content');
    pResize = new ResizeObserver(() => pMeasure());
    if (main) pResize.observe(main);
    window.addEventListener('resize', pMeasure);
    window.addEventListener('scroll', pMeasure, { passive: true });
    return () => {
      pStop();
      pResize?.disconnect();
      pResize = null;
      window.removeEventListener('resize', pMeasure);
      window.removeEventListener('scroll', pMeasure);
      motions.clear();
    };
  });

  $effect(() => {
    if (!presenceActive) return;
    void pRunning;
    void pSettings.glow;
    void pSettings.labels;
    void pSettings.trails;
    untrack(() => {
      pApplyVisuals();
      if (pRunning) pStart();
      else pStop();
    });
  });

  function pReset(): void {
    pSettings = { ...P_DEFAULTS };
    pSeedOffset = 0;
    pRebuild();
  }
  function pRandomize(): void {
    pSeedOffset += 1;
  }
  async function pExport(): Promise<void> {
    const workspaceId = pWs;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          { simulation: 'local-only', workspace: pWs, settings: pSettings, collaborators: roster },
          null,
          2,
        ),
      );
      if (!pMounted || workspaceId !== pWs) return;
      pCopied = true;
      clearTimeout(pCopiedTimer);
      pCopiedTimer = setTimeout(() => (pCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }

  onMount(() => {
    pMounted = true;
    displayMounted = true;
    try {
      const raw = localStorage.getItem(DISPLAY_KEY);
      if (raw) display = sanitizeDisplaySettings(JSON.parse(raw));
    } catch {
      /* Optional preference. */
    }
    const shell = document.querySelector<HTMLElement>('.app-shell') ?? document.body;
    const stopAnticipation = installAnticipation(shell, { radius: 110 });
    const stopEmptyStates = installEmptyStates(shell, { maxScenes: 4, maxCompact: 12 });
    const stopNotifications = installNotifications({ top: 66, right: 18 });
    const stopGradients = installLivingGradients(shell, { radius: 280, baseAngle: 135 });
    const stopAmbient = installAmbientLight(shell, { size: 640 });
    const stopStateFeedback = installStateFeedback(shell);
    displayHandle = installAdaptiveDisplay(() => display);
    readout = displayHandle.readout();
    let displayPoll: ReturnType<typeof setInterval> | undefined;
    const syncDisplayPoll = () => {
      if (document.visibilityState === 'hidden') {
        if (displayPoll !== undefined) {
          clearInterval(displayPoll);
          displayPoll = undefined;
        }
        return;
      }
      if (displayHandle) readout = displayHandle.readout();
      if (displayPoll === undefined) {
        displayPoll = setInterval(() => {
          if (displayHandle && document.visibilityState === 'visible') {
            readout = displayHandle.readout();
          }
        }, 1000);
      }
    };
    const stopMotionPreference = watchMotionPreference((reduced) => {
      pReduced = reduced;
      if (reduced) {
        pStop();
        cancelMotionTransitions();
      }
      updateGlow();
    }, shell);
    const visibilityChanged = () => {
      pVisible = document.visibilityState === 'visible';
      if (!pVisible) pStop();
      syncDisplayPoll();
    };
    visibilityChanged();
    document.addEventListener('visibilitychange', visibilityChanged);
    contextLifetimes.initialize();
    const sweepContexts = () => contextLifetimes.engine.sweep(new Date().toISOString());
    const endContexts = () => contextLifetimes.engine.endSession(new Date().toISOString());
    const timer = window.setInterval(sweepContexts, 1000);
    document.addEventListener('visibilitychange', sweepContexts);
    window.addEventListener('pagehide', endContexts);
    return () => {
      pMounted = false;
      displayMounted = false;
      pStop();
      clearTimeout(pCopiedTimer);
      clearTimeout(copiedTimer);
      if (displayPoll !== undefined) {
        clearInterval(displayPoll);
        displayPoll = undefined;
      }
      displayHandle?.stop();
      displayHandle = null;
      stopGradients();
      stopAmbient();
      stopStateFeedback();
      stopAnticipation();
      stopEmptyStates();
      stopNotifications();
      stopMotionPreference();
      cancelMotionTransitions();
      document.removeEventListener('visibilitychange', visibilityChanged);
      document.removeEventListener('visibilitychange', sweepContexts);
      window.removeEventListener('pagehide', endContexts);
      window.clearInterval(timer);
    };
  });
  onDestroy(() => pStop());

  onMount(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute('data-theme');
    const previousTone = root.getAttribute('data-tone');
    const previousHue = root.style.getPropertyValue('--accent-h');
    const previousChroma = root.style.getPropertyValue('--accent-c');
    const systemTheme = window.matchMedia('(prefers-color-scheme: light)');
    try {
      const stored = localStorage.getItem(themeKey);
      if (stored === 'dark' || stored === 'light') themeOverride = stored;
    } catch {
      /* Browser storage is optional. */
    }
    const refreshTheme = () =>
      applyTheme(themeOverride ?? (systemTheme.matches ? 'light' : 'dark'));
    const onThemeStorage = (event: StorageEvent) => {
      if (event.key !== themeKey) return;
      themeOverride =
        event.newValue === 'dark' || event.newValue === 'light' ? event.newValue : null;
      refreshTheme();
    };
    refreshTheme();
    systemTheme.addEventListener('change', refreshTheme);
    window.addEventListener('storage', onThemeStorage);
    try {
      registry.hydrate(localStorage);
    } catch {
      registry.persistenceIssue = 'Browser storage is unavailable. Changes will stay in this tab.';
    }
    try {
      collapsed = localStorage.getItem('vas-sidebar-collapsed-v1') === 'true';
    } catch {
      /* Optional preference. */
    }
    loadContexts();
    visualMemory.set(
      new Map([
        ...loadMemory(),
        ...[...contexts].map(([id, context]) => [id, context.href] as const),
      ]),
    );
    hydrated = true;
    const sweep = () => {
      if (document.visibilityState === 'visible') registry.sweep();
    };
    const recordActivity = () => touchCurrentWorkspace(page.url.pathname, page.url.search);
    const saveContext = () => snapshotContext(page.url);
    const saveHidden = () => {
      if (document.visibilityState === 'hidden') saveContext();
    };
    const timer = window.setInterval(sweep, 60_000);
    document.addEventListener('visibilitychange', sweep);
    document.addEventListener('pointerdown', recordActivity);
    document.addEventListener('keydown', recordActivity);
    window.addEventListener('pagehide', saveContext);
    document.addEventListener('visibilitychange', saveHidden);
    return () => {
      cancelRestore();
      systemTheme.removeEventListener('change', refreshTheme);
      window.removeEventListener('storage', onThemeStorage);
      if (previousTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previousTheme);
      if (previousTone === null) root.removeAttribute('data-tone');
      else root.setAttribute('data-tone', previousTone);
      if (previousHue) root.style.setProperty('--accent-h', previousHue);
      else root.style.removeProperty('--accent-h');
      if (previousChroma) root.style.setProperty('--accent-c', previousChroma);
      else root.style.removeProperty('--accent-c');
      window.removeEventListener('pagehide', saveContext);
      document.removeEventListener('visibilitychange', saveHidden);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sweep);
      document.removeEventListener('pointerdown', recordActivity);
      document.removeEventListener('keydown', recordActivity);
    };
  });

  function touchCurrentWorkspace(pathname: string, search: string, now = new Date().toISOString()) {
    const workspace = workspaceForAddress(registry.data, new URLSearchParams(search));
    if (
      document.visibilityState === 'visible' &&
      workspace?.status === 'disposable' &&
      resumableHref(registry.data, workspace.workspaceId, pathname + search)
    ) {
      registry.touch(workspace.workspaceId, now);
    }
  }

  $effect(() => {
    if (!hydrated) return;
    const pathname = page.url.pathname;
    const search = urlSearch;
    untrack(() => {
      const now = new Date().toISOString();
      registry.sweep(now);
      touchCurrentWorkspace(pathname, search, now);
    });
  });

  $effect(() => {
    if (hydrated) registry.persist(registry.data);
  });
  $effect(() => {
    if (!browser || !hydrated) return;
    const root = document.documentElement;
    root.dataset.tone = tone;
    if (activeWorkspace) {
      root.style.setProperty('--accent-h', String(paletteHue));
      root.style.setProperty('--accent-c', String(paletteChroma));
    } else {
      root.style.removeProperty('--accent-h');
      root.style.removeProperty('--accent-c');
    }
  });

  onNavigate((nav) => {
    if (!nav.from || !nav.to) return;
    const from = workspaceForAddress(registry.data, nav.from.url.searchParams);
    const to = workspaceForAddress(registry.data, nav.to.url.searchParams);
    const workspaceChanged = from?.workspaceId !== to?.workspaceId;
    const shell = document.querySelector('.app-shell');
    animateWorkspace = workspaceChanged && !prefersReducedMotion(shell);
    if (!workspaceChanged && nav.from.url.pathname === nav.to.url.pathname) return;
    if (prefersReducedMotion(shell)) return;
    return navigationMotion(nav.complete);
  });

  $effect(() => {
    if (hydrated && activeWorkspace) {
      rememberHref(
        visualMemory,
        registry.data,
        activeWorkspace.workspaceId,
        page.url.pathname + urlSearch,
      );
    }
  });

  $effect(() => {
    if (hydrated) {
      try {
        localStorage.setItem('vas-sidebar-collapsed-v1', String(collapsed));
      } catch {
        /* Optional preference. */
      }
    }
  });
</script>

{#snippet paletteControl()}
  {#if activeWorkspace}
    {#key activeWorkspace.workspaceId}
      <details class="ws-palette">
        <summary
          class="ws-palette-chip"
          aria-label="Workspace accent palette"
          title={paletteBase.name}
        >
          <span class="ws-swatch" aria-hidden="true"></span>
        </summary>
        <div class="ws-palette-pop">
          <strong>{paletteBase.name}</strong>
          <label for="ws-hue">Hue <output>{paletteHue}°</output></label>
          <input
            id="ws-hue"
            type="range"
            min="0"
            max="360"
            step="1"
            value={paletteHue}
            oninput={(event) => updatePalette(event.currentTarget.valueAsNumber, paletteChroma)}
          />
          <label for="ws-chroma">Chroma <output>{paletteChroma.toFixed(3)}</output></label>
          <input
            id="ws-chroma"
            type="range"
            min="0"
            max="0.16"
            step="0.005"
            value={paletteChroma}
            oninput={(event) => updatePalette(paletteHue, event.currentTarget.valueAsNumber)}
          />
          <button type="button" class="button" onclick={resetPalette}
            >Reset workspace palette</button
          >
        </div>
      </details>
    {/key}
  {/if}
{/snippet}

<div
  class="app-shell"
  data-tone={tone}
  data-theme={theme}
  style:--accent-h={activeWorkspace ? paletteHue : undefined}
  style:--accent-c={activeWorkspace ? paletteChroma : undefined}
  class:workspace-motion={animateWorkspace}
  class:sidebar-collapsed={collapsed}
  class:editor-focus={portalScriptMode}
>
  <section
    class="display-dock"
    class:is-open={displayDockOpen}
    dir="rtl"
    aria-label="التباين الديناميكي والوضع الليلي"
  >
    <header>
      <button
        type="button"
        class="dd-toggle"
        aria-expanded={displayDockOpen}
        onclick={() => (displayDockOpen = !displayDockOpen)}
      >
        العرض التكيفي
      </button>
      <span class="dd-phase">
        {readout.phase === 'night'
          ? 'ليل'
          : readout.phase === 'dusk'
            ? 'غروب'
            : readout.phase === 'dawn'
              ? 'فجر'
              : 'نهار'}
      </span>
    </header>

    {#if displayDockOpen}
      <div class="dd-body">
        <div class="dd-seg" role="group" aria-label="نمط العرض">
          <button
            type="button"
            aria-pressed={display.mode === 'auto'}
            onclick={() => setMode('auto')}>تلقائي</button
          >
          <button type="button" aria-pressed={display.mode === 'day'} onclick={() => setMode('day')}
            >نهار</button
          >
          <button
            type="button"
            aria-pressed={display.mode === 'night'}
            onclick={() => setMode('night')}>ليل</button
          >
          <button
            type="button"
            aria-pressed={display.mode === 'contrast'}
            onclick={() => setMode('contrast')}>تباين</button
          >
        </div>

        <div class="dd-row">
          <label for="dd-contrast">انحياز التباين</label>
          <output>{display.contrastBias.toFixed(2)}</output>
          <input
            id="dd-contrast"
            type="range"
            min="-0.3"
            max="0.3"
            step="0.01"
            bind:value={display.contrastBias}
            oninput={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-warm">دفء اللون</label>
          <output>{Math.round(display.warmthBias * 100)}%</output>
          <input
            id="dd-warm"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={display.warmthBias}
            oninput={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-start">بداية الليل</label>
          <output>{display.nightStart.toFixed(1)}س</output>
          <input
            id="dd-start"
            type="range"
            min="16"
            max="22"
            step="0.5"
            bind:value={display.nightStart}
            oninput={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-end">نهاية الليل</label>
          <output>{display.nightEnd.toFixed(1)}س</output>
          <input
            id="dd-end"
            type="range"
            min="4"
            max="9"
            step="0.5"
            bind:value={display.nightEnd}
            oninput={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-veil">ستارة الدفء</label>
          <output>{Math.round(display.veil * 100)}%</output>
          <input
            id="dd-veil"
            type="range"
            min="0"
            max="0.25"
            step="0.01"
            bind:value={display.veil}
            oninput={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-sensor">حسّاس إضاءة المحيط</label>
          <input
            id="dd-sensor"
            class="dd-switch"
            type="checkbox"
            bind:checked={display.sensor}
            onchange={refreshDisplay}
          />
        </div>

        <div class="dd-row">
          <label for="dd-content">تحليل محتوى الشاشة</label>
          <input
            id="dd-content"
            class="dd-switch"
            type="checkbox"
            bind:checked={display.contentAware}
            onchange={refreshDisplay}
          />
        </div>

        <div class="dd-actions">
          <button type="button" class="button" disabled={geoPending} onclick={useMyLocation}>
            {geoPending ? 'جارٍ التحديد…' : 'موقعي الحقيقي'}
          </button>
          <button type="button" class="button" onclick={resetDisplay}>إعادة ضبط</button>
          <button type="button" class="button primary" onclick={exportDisplay}>
            {copied ? 'تم النسخ ✓' : 'نسخ الإعدادات JSON'}
          </button>
        </div>

        <div class="dd-stats">
          <span
            >الإضاءة: <b
              >{readout.lux !== null
                ? `${Math.round(readout.lux)} lx`
                : readout.sensorState === 'unsupported'
                  ? 'غير مدعوم'
                  : readout.sensorState === 'denied'
                    ? 'مرفوض'
                    : readout.sensorState === 'error'
                      ? 'خطأ'
                      : readout.sensorState === 'off'
                        ? 'مطفأ'
                        : '—'}</b
            ></span
          >
          <span>الحرارة: <b>{Math.round(readout.temp * 100)}%</b></span>
          <span>التباين: <b>{readout.contrast.toFixed(2)}</b></span>
          <span>وسائط ساطعة: <b>{Math.round(readout.content * 100)}%</b></span>
          <span>الشروق: <b>{readout.sunrise ?? 'جدول يدوي'}</b></span>
          <span>الغروب: <b>{readout.sunset ?? 'جدول يدوي'}</b></span>
          {#if geoMsg}<span style="grid-column:1/-1">{geoMsg}</span>{/if}
        </div>
      </div>
    {/if}
  </section>
  {#if presenceActive}
    <div class="presence-layer" bind:this={presenceRoot} aria-hidden="true"></div>

    <aside class="presence-dock" dir="rtl" aria-label="التواجد الحي — محاكاة محلية">
      <header>
        <span class="p-live" class:paused={!pRunning}></span>
        <button
          type="button"
          class="p-dock-toggle"
          aria-expanded={pDockOpen}
          onclick={() => (pDockOpen = !pDockOpen)}>التواجد الحي</button
        >
        <span class="demo-badge">محاكاة محلية</span>
        <button
          class="icon-button"
          style="margin-inline-start:auto"
          aria-label={pSettings.playing ? 'إيقاف مؤقت' : 'تشغيل'}
          disabled={pReduced}
          onclick={() => (pSettings.playing = !pSettings.playing)}
        >
          {#if pSettings.playing}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"
              ><rect x="2" y="1" width="3" height="10" rx="1" /><rect
                x="7"
                y="1"
                width="3"
                height="10"
                rx="1"
              /></svg
            >
          {:else}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"
              ><path d="M2 1l9 5-9 5z" /></svg
            >
          {/if}
        </button>
      </header>

      {#if pDockOpen}
        <div class="p-body">
          <div class="p-avatars">
            {#each roster as c (c.id)}
              <span class="p-avatar" style="--p-color:{c.color}" title="{c.name} — {c.role}"
                >{c.initials}</span
              >
            {/each}
          </div>
          <p class="p-status">
            {pRunning
              ? 'يتحركون الآن داخل مساحة العمل'
              : pReduced
                ? 'حركة مخفّضة — مؤشر ثابت'
                : 'متوقف مؤقتًا — المواضع محفوظة'}
            · {roster.length} متعاونين
          </p>

          <div class="p-row">
            <label for="p-speed">السرعة</label>
            <output>{pSettings.speed.toFixed(1)}×</output>
            <input
              id="p-speed"
              type="range"
              min="0.2"
              max="2.5"
              step="0.1"
              bind:value={pSettings.speed}
            />
          </div>

          <div class="p-row">
            <label for="p-len">طول المسار</label>
            <output>{pSettings.trailLen}</output>
            <input
              id="p-len"
              type="range"
              min="4"
              max="48"
              step="1"
              bind:value={pSettings.trailLen}
            />
          </div>

          <div class="p-row">
            <label for="p-op">شفافية المسار</label>
            <output>{Math.round(pSettings.trailOpacity * 100)}%</output>
            <input
              id="p-op"
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              bind:value={pSettings.trailOpacity}
            />
          </div>

          <div class="p-row">
            <span>عدد المتعاونين</span>
            <span class="p-stepper">
              <button
                class="icon-button"
                aria-label="أقل"
                onclick={() => (pSettings.count = Math.max(1, pSettings.count - 1))}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  stroke="currentColor"
                  stroke-width="1.6"><path d="M1 5h8" /></svg
                >
              </button>
              <strong>{pSettings.count}</strong>
              <button
                class="icon-button"
                aria-label="أكثر"
                onclick={() => (pSettings.count = Math.min(6, pSettings.count + 1))}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  stroke="currentColor"
                  stroke-width="1.6"><path d="M1 5h8M5 1v8" /></svg
                >
              </button>
            </span>
          </div>

          <div class="p-row">
            <label for="p-trails">مسارات الحركة</label>
            <input id="p-trails" class="p-switch" type="checkbox" bind:checked={pSettings.trails} />
          </div>
          <div class="p-row">
            <label for="p-glow">توهج المؤشر</label>
            <input id="p-glow" class="p-switch" type="checkbox" bind:checked={pSettings.glow} />
          </div>
          <div class="p-row">
            <label for="p-labels">أسماء المتعاونين</label>
            <input id="p-labels" class="p-switch" type="checkbox" bind:checked={pSettings.labels} />
          </div>

          <div class="p-actions">
            <button class="button" onclick={pRandomize}>مسارات عشوائية</button>
            <button class="button" onclick={pReset}>إعادة ضبط</button>
            <button class="button primary" onclick={pExport}
              >{pCopied ? 'تم النسخ ✓' : 'نسخ JSON'}</button
            >
          </div>

          <div class="p-people">
            {#each roster as c (c.id)}
              <div class="p-person" style="--p-color:{c.color}">
                <span class="p-dot"></span>
                <span>{c.name}</span>
                <small>{c.role}</small>
              </div>
            {/each}
          </div>

          <p class="p-note">
            حضور محاكى محليًا لبذرة ثابتة لكل مساحة عمل — لا اتصال شبكي ولا بيانات حقيقية. يتوقف
            تلقائيًا عند إخفاء التبويب ويحترم تفضيل تقليل الحركة.
          </p>
        </div>
      {/if}
    </aside>
  {/if}
  {#if !portalScriptMode}
    <Sidebar bind:collapsed bind:mobileOpen />
  {/if}
  <div class="app-main">
    <Topbar
      {theme}
      ontoggletheme={toggleTheme}
      {paletteControl}
      onmenu={() => {
        if (!mobileOpen) collapsed = false;
        mobileOpen = !mobileOpen;
      }}
    />
    <main id="main-content">
      {#if registry.persistenceIssue}
        <p class="catalog-persistence-notice" role="status">{registry.persistenceIssue}</p>
      {/if}
      <ReferenceTarget />
      {#if scopeAccess.kind === 'pass'}
        {@render children()}
      {:else}
        <!-- يظهر فقط عند المنع: دخول decelerate / يغادر فقط عند السماح: خروج accelerate -->
        <div in:fly={enterFly('y', 'small')} out:fade={exitFade()}>
          <ScopeSupportBanner access={scopeAccess} />
        </div>
      {/if}
    </main>
  </div>
</div>

<style>
  .catalog-persistence-notice {
    padding: 10px 24px;
    color: #e9bd82;
  }

  .app-shell.editor-focus {
    --sidebar-width: 0px;
  }
</style>
