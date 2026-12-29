<script lang="ts">
  import '../app.css';
  import { fly, fade } from 'svelte/transition';
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import { writable } from 'svelte/store';
  import { beforeNavigate, onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import {
    applyDocumentLocale,
    initLocale,
    LOCALE_KEY,
    locale,
    setLocale,
    tKey,
    watchLocaleStorage,
  } from '$lib/data/navigation';
  import { calendarDayInZone, resolveDeviceTimezone } from '$lib/calendar/time';
  import {
    DEFAULT_HOME_PREFS,
    HOME_PREFS_KEY,
    formatHomeDate,
    loadHomePresentationPrefs,
    saveHomePresentationPrefs,
    type HomeCalendarSystem,
    type HomeTextScale,
  } from '$lib/workspaces/home-preferences';
  import {
    applyEffectivePolicy,
    applyMotionStudio,
    enterFly,
    exitFade,
    installAdaptiveDisplay,
    installAmbientLight,
    installAnticipation,
    installCelebration,
    installContextualTransitions,
    installDataPalette,
    installEmptyStates,
    installGenerativeMotion,
    installLightStudio,
    installLivingGradients,
    installMotionHints,
    installMotionState,
    installNotifications,
    installStateFeedback,
    navigationMotion,
    PERSONALITY_PRESETS,
    resolveEffectivePolicy,
    detectRuntimeCapabilities,
    readAdaptiveSignals,
    sanitizeFlavor,
    sanitizeMotionSettings,
    springRegime,
    STYLE_SETS,
    watchAdaptivePolicy,
    watchMotionPreference,
    prefersReducedMotion,
    cancelMotionTransitions,
    defaultDisplaySettings,
    defaultDataPalette,
    defaultLight,
    defaultMotionSettings,
    defaultGen,
    defaultCtx,
    defaultCelebrate,
    defaultHints,
    DATA_NAMES,
    KELVIN_PRESETS,
    kelvinToPaper,
    MOTION_EVENTS,
    MOTION_NODES,
    MOTION_EDGES,
    staggerDelays,
    CTX_DIRS,
    CELEBRATE_PRESETS,
    HINT_TOURS,
    type DisplaySettings,
    type DisplayReadout,
    type DataPaletteSettings,
    type EffectiveAdaptivePolicy,
    type FlavorId,
    type LightSettings,
    type MotionSettings,
    type MotionStateName,
    type MotionEventName,
    type MotionTrace,
    type GenSettings,
    type GenSnapshot,
    type CtxSettings,
    type CtxDir,
    type CtxTrace,
    type CelebrateSettings,
    type CelebrateTrace,
    type HintSettings,
    type HintTrace,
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
  import {
    workspaceTones,
    themeForWorkspace,
    secondaryThemeForWorkspace,
  } from '$lib/workspaces/catalog';
  import {
    loadMemory,
    rememberHref,
    resumableHref,
    setVisualMemory,
    workspaceForAddress,
  } from '$lib/workspaces/visual-memory';

  type StudioId =
    | 'none'
    | 'light'
    | 'display'
    | 'data'
    | 'motion'
    | 'generative'
    | 'context'
    | 'celebrate'
    | 'hints';
  const STUDIO_KEY = 'vas-studio-v1';
  const STUDIO_IDS: readonly StudioId[] = [
    'none',
    'light',
    'display',
    'data',
    'motion',
    'generative',
    'context',
    'celebrate',
    'hints',
  ];
  let studio = $state<StudioId>('none');
  let inSettings = $derived(page.url.pathname.replace(/\/$/, '') === '/settings');
  let a11yContrast = $state(DEFAULT_HOME_PREFS.a11y.contrast);
  let a11yTextScale = $state<HomeTextScale>(DEFAULT_HOME_PREFS.a11y.textScale);
  let a11yCalendar = $state<HomeCalendarSystem>(DEFAULT_HOME_PREFS.a11y.calendar);
  let settingsDate = $state<string | null>(null);

  $effect(() => {
    if (!inSettings && studio !== 'none') studio = 'none';
  });

  function toggleStudio(next: Exclude<StudioId, 'none'>): void {
    studio = studio === next ? 'none' : next;
  }

  let shellMounted = false;
  const layoutTimers = new Set<ReturnType<typeof setTimeout>>();
  const pendingBlobUrls = new Set<string>();

  function scheduleTimer(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(() => {
      layoutTimers.delete(id);
      if (shellMounted) fn();
    }, ms);
    layoutTimers.add(id);
    return id;
  }

  function clearLayoutTimers(): void {
    for (const id of layoutTimers) clearTimeout(id);
    layoutTimers.clear();
    for (const url of pendingBlobUrls) URL.revokeObjectURL(url);
    pendingBlobUrls.clear();
  }

  function downloadBlob(blob: Blob, filename: string): void {
    if (!browser) return;
    const url = URL.createObjectURL(blob);
    pendingBlobUrls.add(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    scheduleTimer(() => {
      URL.revokeObjectURL(url);
      pendingBlobUrls.delete(url);
    }, 2000);
  }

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
  let geoMsg = $state('');
  let geoPending = $state(false);
  let copied = $state(false);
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
        if (!shellMounted) return;
        geoPending = false;
        display.lat = Number(pos.coords.latitude.toFixed(3));
        display.lng = Number(pos.coords.longitude.toFixed(3));
        geoMsg = `${display.lat}°, ${display.lng}°`;
        refreshDisplay();
      },
      () => {
        if (!shellMounted) return;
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
      if (!shellMounted) return;
      copied = true;
      scheduleTimer(() => (copied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }

  /* ---------- Perceptual Light & Warm Reading Studio ---------- */
  let light = $state<LightSettings>({ ...defaultLight, mode: 'dark', textL: 0.95 });
  let ldCopied = $state(false);
  let lightHandle: ReturnType<typeof installLightStudio> | null = null;
  const ldPaper = $derived(kelvinToPaper(light.kelvin));

  function ldRefresh(): void {
    lightHandle?.refresh();
    refreshDisplay();
    dvHandle?.refresh();
    dvColors = dvHandle?.colors() ?? dvColors;
  }
  const FLAVOR_KEY = 'vas-flavor-v1';
  let flavor = $state<FlavorId>('');

  function applyFlavor(next: FlavorId): void {
    flavor = next;
    if (!browser) return;
    if (next) {
      document.documentElement.dataset.flavor = next;
      const paired: Theme = next === 'vas-light' || next === 'latte' ? 'light' : 'dark';
      applyTheme(paired);
    } else {
      delete document.documentElement.dataset.flavor;
    }
    try {
      if (next) localStorage.setItem(FLAVOR_KEY, next);
      else localStorage.removeItem(FLAVOR_KEY);
    } catch {
      /* Optional preference. */
    }
  }

  function ldSetMode(m: LightSettings['mode']): void {
    themeOverride = m;
    if (flavor) applyFlavor('');
    applyTheme(m);
    try {
      localStorage.setItem(themeKey, m);
    } catch {
      /* Optional preference. */
    }
  }
  function ldKelvin(k: number): void {
    light.kelvin = k;
    ldRefresh();
  }
  function ldRandomize(): void {
    light.kelvin = Math.round(3200 + Math.random() * 4200);
    light.tint = Number((0.5 + Math.random() * 1.1).toFixed(2));
    light.separation = Number((0.3 + Math.random() * 0.6).toFixed(2));
    light.contrast = Number((Math.random() * 0.22).toFixed(2));
    light.textL = Number((0.17 + Math.random() * 0.09).toFixed(3));
    ldRefresh();
  }
  function ldReset(): void {
    light = { ...defaultLight, mode: light.mode };
    light.textL = light.mode === 'dark' ? 0.95 : light.mode === 'warm' ? 0.22 : 0.2;
    light.kelvin = light.mode === 'warm' ? 5000 : 7500;
    ldRefresh();
  }
  async function ldCopyCss(): Promise<void> {
    try {
      await navigator.clipboard.writeText(lightHandle?.css() ?? '');
      if (!shellMounted) return;
      ldCopied = true;
      scheduleTimer(() => (ldCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function ldDownloadCss(): void {
    downloadBlob(
      new Blob([lightHandle?.css() ?? ''], { type: 'text/css' }),
      `vas-${light.mode}-tokens.css`,
    );
  }

  /* ---------- Data Visualization Palette Studio ---------- */
  let dv = $state<DataPaletteSettings>({ ...defaultDataPalette });
  let dvColors = $state<string[]>([]);
  let dvGhosts = $state(0);
  let dvCopied = $state(false);
  let dvHandle: ReturnType<typeof installDataPalette> | null = null;
  let dvPreview = $state<SVGSVGElement | null>(null);

  function dvRand(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeSeries(seed: number): number[][] {
    const r = dvRand(seed);
    return Array.from({ length: 4 }, (_, s) => {
      let v = 30 + r() * 45;
      return Array.from({ length: 12 }, () => {
        v = Math.max(8, Math.min(96, v + (r() - 0.45) * 26 + s * 1.2));
        return Math.round(v);
      });
    });
  }
  function makeBars(seed: number): number[] {
    const r = dvRand(seed + 991);
    return Array.from({ length: 8 }, () => Math.round(24 + r() * 72));
  }

  let dvSeed = $state(20260416);
  let dvSeries = $state<number[][]>(makeSeries(20260416));
  let dvBars = $state<number[]>(makeBars(20260416));

  const dvPoints = (vals: number[]): string =>
    vals
      .map((v, i) => `${(12 + i * (296 / 11)).toFixed(1)},${(108 - v * 0.92).toFixed(1)}`)
      .join(' ');

  function dvRandomize(): void {
    dvSeed = Math.floor(Math.random() * 1e9);
    dvSeries = makeSeries(dvSeed);
    dvBars = makeBars(dvSeed);
  }
  function dvRefresh(): void {
    dvHandle?.refresh();
    dvColors = dvHandle?.colors() ?? [];
  }
  function dvSetScheme(s: DataPaletteSettings['scheme']): void {
    dv.scheme = s;
    dvRefresh();
  }
  function dvCycleCorner(): void {
    const order: DataPaletteSettings['corner'][] = ['br', 'bl', 'tl', 'tr'];
    dv.corner = order[(order.indexOf(dv.corner) + 1) % 4];
  }
  function dvReset(): void {
    dv = { ...defaultDataPalette };
    dvSeed = 20260416;
    dvSeries = makeSeries(dvSeed);
    dvBars = makeBars(dvSeed);
    dvRefresh();
  }
  async function dvExportJson(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ settings: dv, colors: dvColors, names: DATA_NAMES }, null, 2),
      );
      if (!shellMounted) return;
      dvCopied = true;
      scheduleTimer(() => (dvCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function dvDownloadSvg(): void {
    if (!dvPreview) return;
    const clone = dvPreview.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const origEls = Array.from(
      dvPreview.querySelectorAll<SVGGraphicsElement>(
        '.dv-series, .dv-marker, .dv-label, .dv-gridline',
      ),
    );
    const cloneEls = Array.from(
      clone.querySelectorAll<SVGGraphicsElement>('.dv-series, .dv-marker, .dv-label, .dv-gridline'),
    );
    cloneEls.forEach((el, idx) => {
      const cs = getComputedStyle(origEls[idx] ?? el);
      if (cs.stroke && cs.stroke !== 'none') el.setAttribute('stroke', cs.stroke);
      if (cs.fill && cs.fill !== 'none') el.setAttribute('fill', cs.fill);
      if (cs.strokeWidth) el.setAttribute('stroke-width', cs.strokeWidth);
      if (cs.strokeDasharray && cs.strokeDasharray !== 'none')
        el.setAttribute('stroke-dasharray', cs.strokeDasharray);
      el.removeAttribute('style');
      el.removeAttribute('class');
    });
    clone.querySelectorAll('.dv-ghost').forEach((n) => n.remove());
    downloadBlob(
      new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }),
      `vas-data-palette-${dvSeed}.svg`,
    );
  }

  /* ---------- Motion as State (FSM) Studio ---------- */
  let ms = $state<MotionSettings>({ ...defaultMotionSettings });
  let msState = $state<MotionStateName>('idle');
  let msPrev = $state<MotionStateName>('idle');
  let msStats = $state({ active: 0, queued: 0, moves: 0, blocked: 0 });
  let msTrace = $state<MotionTrace[]>([]);
  let msCopied = $state(false);
  let msStage = $state<HTMLElement | null>(null);
  let msGraph = $state<SVGSVGElement | null>(null);
  let msHandle: ReturnType<typeof installMotionState> | null = null;

  const msEdgeId = $derived(
    msPrev === 'idle' || msState === 'idle'
      ? `idle:${msPrev === 'idle' ? msState : msPrev}`
      : `${msPrev}:${msState}`,
  );
  const msAllowed = $derived.by(() => {
    const map: Record<string, MotionEventName[]> = {
      idle: ['ENTER', 'EXIT', 'MOVE', 'PRESS', 'LOAD', 'FOCUS', 'EMPTY', 'SWITCH', 'RESET'],
      entering: ['LOAD', 'PRESS', 'SWITCH', 'SETTLE', 'RESET'],
      exiting: ['SETTLE', 'SWITCH', 'RESET'],
      moving: ['LOAD', 'SETTLE', 'SWITCH', 'RESET'],
      feedback: ['SETTLE', 'SWITCH', 'RESET'],
      loading: ['RESOLVE', 'FAIL', 'SWITCH', 'RESET'],
      success: ['ENTER', 'SETTLE', 'SWITCH', 'RESET'],
      error: ['LOAD', 'SETTLE', 'SWITCH', 'RESET'],
      focus: ['BLUR', 'LOAD', 'PRESS', 'SETTLE', 'SWITCH', 'RESET'],
      empty: ['POPULATE', 'ENTER', 'SETTLE', 'SWITCH', 'RESET'],
      switching: ['SETTLE', 'SWITCH', 'RESET'],
    };
    return new Set(map[msState] ?? []);
  });

  let effectivePolicy = $state<EffectiveAdaptivePolicy>(
    resolveEffectivePolicy(
      {
        reducedMotion: defaultMotionSettings.reduced,
        materialQuality: defaultMotionSettings.materialQuality,
        perfMode: defaultMotionSettings.perfMode,
        scrollFx: defaultMotionSettings.scrollFx,
        focusMode: defaultMotionSettings.focusMode,
        layeredBorders: defaultMotionSettings.layeredBorders,
      },
      readAdaptiveSignals(),
      detectRuntimeCapabilities(),
    ),
  );
  let msPreviewKey = $state(0);
  let msPreviewAnim = $state<'open' | 'close' | 'tab'>('open');
  let msSpringOn = $state(false);
  const msSpringRegime = $derived(springRegime(ms.stiffness, ms.damping, 1));

  function msPersonality(p: 'fast' | 'calm' | 'playful'): void {
    Object.assign(ms, PERSONALITY_PRESETS[p]);
    ms.personality = p;
    msRefresh();
  }
  function msPreview(kind: 'open' | 'close' | 'tab'): void {
    msPreviewAnim = kind;
    msPreviewKey++;
  }

  function msSend(e: MotionEventName): void {
    msHandle?.send(e, msStage);
  }
  function msRefresh(): void {
    msHandle?.refresh();
  }
  function msReset(): void {
    ms = { ...defaultMotionSettings };
    msTrace = [];
    msHandle?.refresh();
    msHandle?.send('RESET', msStage);
  }
  function msRandomize(): void {
    ms.speed = Number((0.5 + Math.random() * 1.8).toFixed(2));
    ms.durationScale = Number((0.6 + Math.random() * 1.2).toFixed(2));
    ms.stagger = Math.round(Math.random() * 90);
    ms.intensity = Number((0.5 + Math.random()).toFixed(2));
    const pool: MotionSettings['easing'][] = [
      'auto',
      'standard',
      'decelerate',
      'spring',
      'emphasized',
    ];
    ms.easing = pool[Math.floor(Math.random() * pool.length)];
    msHandle?.refresh();
    const ev = MOTION_EVENTS[Math.floor(Math.random() * MOTION_EVENTS.length)];
    msSend(ev.id);
  }
  async function msExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          { settings: ms, state: msState, stats: msStats, trace: msTrace.slice(0, 40) },
          null,
          2,
        ),
      );
      if (!shellMounted) return;
      msCopied = true;
      scheduleTimer(() => (msCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function msDownloadGraph(): void {
    if (!msGraph) return;
    const clone = msGraph.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const cs = getComputedStyle(document.documentElement);
    const origEls = Array.from(
      msGraph.querySelectorAll<SVGElement>('.ms-edge, .ms-node circle, .ms-node text'),
    );
    const cloneEls = Array.from(
      clone.querySelectorAll<SVGElement>('.ms-edge, .ms-node circle, .ms-node text'),
    );
    cloneEls.forEach((el, idx) => {
      const s = getComputedStyle(origEls[idx] ?? el);
      if (s.stroke && s.stroke !== 'none') el.setAttribute('stroke', s.stroke);
      if (s.fill && s.fill !== 'none') el.setAttribute('fill', s.fill);
      el.removeAttribute('class');
      el.removeAttribute('style');
    });
    clone.querySelectorAll('.ms-node').forEach((n) => n.removeAttribute('class'));
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '340');
    bg.setAttribute('height', '236');
    bg.setAttribute('fill', cs.getPropertyValue('--bg-inset').trim() || '#0e1d26');
    clone.insertBefore(bg, clone.firstChild);
    downloadBlob(
      new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }),
      `vas-motion-state-${msState}.svg`,
    );
  }

  /* ---------- Generative Motion & Data Pulse Studio ---------- */
  let gen = $state<GenSettings>({ ...defaultGen });
  let gm = $state<GenSnapshot>({
    now: 0,
    metrics: [],
    events: {},
    timing: { count: 0, first: 0, last: 0, total: 0 },
    ups: 0,
    running: 0,
  });
  let gmCopied = $state(false);
  let gmChart = $state<SVGSVGElement | null>(null);
  let gmHandle: ReturnType<typeof installGenerativeMotion> | null = null;

  const gmDelays = $derived(staggerDelays(gen.count, gen.budget, gen.curve));
  const gmCells = $derived(Array.from({ length: gen.count }, (_, i) => i));
  const gmWindow = 12000;

  function gmRefresh(): void {
    gmHandle?.refresh();
  }
  function gmReplay(): void {
    gmHandle?.replay();
  }
  function gmSpark(vals: number[]): string {
    if (!vals.length) return '';
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    return vals
      .map(
        (v, i) =>
          `${((i / Math.max(1, vals.length - 1)) * 100).toFixed(1)},${(18 - ((v - min) / span) * 16).toFixed(1)}`,
      )
      .join(' ');
  }
  function gmReset(): void {
    gen = { ...defaultGen };
    gmHandle?.refresh();
    gmHandle?.reseed(20260416);
    gmHandle?.replay();
  }
  function gmRandomize(): void {
    const curves: GenSettings['curve'][] = [
      'linear',
      'compress',
      'ease',
      'harmonic',
      'fibonacci',
      'golden',
    ];
    const waves: GenSettings['waveform'][] = ['sine', 'breath', 'heartbeat', 'spike'];
    gen.count = 6 + Math.floor(Math.random() * 40);
    gen.budget = Math.round(300 + Math.random() * 1800);
    gen.curve = curves[Math.floor(Math.random() * curves.length)];
    gen.waveform = waves[Math.floor(Math.random() * waves.length)];
    gen.rateScale = Number((0.4 + Math.random() * 2.6).toFixed(2));
    gen.amplitude = Number((0.4 + Math.random()).toFixed(2));
    gen.turbulence = Number((Math.random() * 0.8).toFixed(2));
    gen.halfLife = Number((1 + Math.random() * 9).toFixed(1));
    gmHandle?.refresh();
    gmHandle?.reseed();
  }
  async function gmExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            settings: gen,
            timing: gm.timing,
            delays: gmDelays.map((d) => Math.round(d)),
            metrics: gm.metrics,
          },
          null,
          2,
        ),
      );
      if (!shellMounted) return;
      gmCopied = true;
      scheduleTimer(() => (gmCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function gmDownloadSvg(): void {
    if (!gmChart) return;
    const clone = gmChart.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '340');
    bg.setAttribute('height', '152');
    bg.setAttribute(
      'fill',
      getComputedStyle(document.documentElement).getPropertyValue('--bg-inset').trim() || '#0e1d26',
    );
    clone.insertBefore(bg, clone.firstChild);
    const origEls = Array.from(gmChart.querySelectorAll<SVGElement>('text, line, circle'));
    const cloneEls = Array.from(clone.querySelectorAll<SVGElement>('text, line, circle'));
    cloneEls.forEach((el, idx) => {
      const cs = getComputedStyle(origEls[idx] ?? el);
      if (cs.fill && cs.fill !== 'none') el.setAttribute('fill', cs.fill);
      if (cs.stroke && cs.stroke !== 'none') el.setAttribute('stroke', cs.stroke);
      el.removeAttribute('class');
      el.removeAttribute('style');
    });
    downloadBlob(
      new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }),
      `vas-data-pulse-${Math.round(gm.ups)}ups.svg`,
    );
  }

  /* ---------- Contextual / Directional Motion Studio ---------- */
  let cx = $state<CtxSettings>({ ...defaultCtx });
  let cxDir = $state<CtxDir>('right');
  let cxStats = $state({ active: 0, moves: 0, dir: 'center' as CtxDir, dx: 0, dy: 0 });
  let cxTrace = $state<CtxTrace[]>([]);
  let cxCopied = $state(false);
  let cxHandle: ReturnType<typeof installContextualTransitions> | null = null;
  let cxStage = $state<HTMLElement | null>(null);
  let cxOld = $state<HTMLElement | null>(null);

  const cxGlyph = $derived(CTX_DIRS.find((d) => d.id === cxStats.dir)?.glyph ?? '◎');
  const cxLabel = $derived(CTX_DIRS.find((d) => d.id === cxStats.dir)?.label ?? 'من المركز');

  function cxDemo(dir: CtxDir): void {
    cxDir = dir;
    cxHandle?.demo(dir);
  }
  function cxReplay(): void {
    cxHandle?.demo(cxDir);
  }
  function cxFromOld(): void {
    cxHandle?.openFrom(cxOld, cxStage);
  }
  function cxReset(): void {
    cx = { ...defaultCtx };
    cxTrace = [];
    cxDir = 'right';
    cxHandle?.demo('right');
  }
  function cxRandomize(): void {
    cx.distance = Math.round(10 + Math.random() * 70);
    cx.duration = Math.round(160 + Math.random() * 520);
    cx.scaleFrom = Number((0.86 + Math.random() * 0.13).toFixed(3));
    cx.tilt = Number((Math.random() * 6).toFixed(2));
    cx.stagger = Math.round(Math.random() * 90);
    cx.overshoot = Number(Math.random().toFixed(2));
    cx.depth = Math.round(4 + Math.random() * 28);
    const pool: CtxSettings['easing'][] = [
      'auto',
      'standard',
      'decelerate',
      'spring',
      'emphasized',
    ];
    cx.easing = pool[Math.floor(Math.random() * pool.length)];
    cxDemo(CTX_DIRS[Math.floor(Math.random() * CTX_DIRS.length)].id);
  }
  async function cxExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          { settings: cx, direction: cxStats.dir, stats: cxStats, trace: cxTrace.slice(0, 30) },
          null,
          2,
        ),
      );
      if (!shellMounted) return;
      cxCopied = true;
      scheduleTimer(() => (cxCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function cxDownloadSvg(): void {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('xmlns', NS);
    svg.setAttribute('viewBox', '0 0 320 320');
    svg.setAttribute('width', '320');
    svg.setAttribute('height', '320');
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue('--bg-inset').trim() || '#0e1d26';
    const ink = cs.getPropertyValue('--text-muted').trim() || '#8196a3';
    const acc = cs.getPropertyValue('--accent').trim() || '#66d6c4';
    const rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('width', '320');
    rect.setAttribute('height', '320');
    rect.setAttribute('fill', bg);
    svg.appendChild(rect);
    const grid = [
      [-1, -1],
      [0, -1],
      [1, -1],
      [-1, 0],
      [0, 0],
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ];
    const ids: CtxDir[] = [
      'up-left',
      'up',
      'up-right',
      'left',
      'center',
      'right',
      'down-left',
      'down',
      'down-right',
    ];
    grid.forEach(([gx, gy], i) => {
      const x = 160 + gx * 92;
      const y = 160 + gy * 92;
      const active = ids[i] === cxStats.dir;
      if (gx || gy) {
        const ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', '160');
        ln.setAttribute('y1', '160');
        ln.setAttribute('x2', String(x));
        ln.setAttribute('y2', String(y));
        ln.setAttribute('stroke', active ? acc : ink);
        ln.setAttribute('stroke-width', active ? '3' : '1');
        ln.setAttribute('opacity', active ? '1' : '0.28');
        svg.appendChild(ln);
      }
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', String(x));
      c.setAttribute('cy', String(y));
      c.setAttribute('r', active ? '20' : '14');
      c.setAttribute('fill', active ? acc : bg);
      c.setAttribute('stroke', active ? acc : ink);
      c.setAttribute('stroke-width', '1.4');
      svg.appendChild(c);
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', String(x));
      t.setAttribute('y', String(y + 5));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('font-size', '15');
      t.setAttribute('fill', active ? bg : ink);
      t.textContent = CTX_DIRS.find((d) => d.id === ids[i])?.glyph ?? '◎';
      svg.appendChild(t);
    });
    downloadBlob(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
      `vas-directional-motion-${cxStats.dir}.svg`,
    );
  }

  /* ---------- Celebratory Motion / Visual Reward Studio ---------- */
  interface Lesson {
    id: string;
    title: string;
    minutes: number;
    base: number;
    progress: number;
    done: boolean;
    xp: number;
  }

  let cl = $state<CelebrateSettings>({ ...defaultCelebrate });
  let clStats = $state({ particles: 0, waves: 0, fps: 0, bursts: 0 });
  let clTrace = $state<CelebrateTrace[]>([]);
  let clCopied = $state(false);
  let clHandle: ReturnType<typeof installCelebration> | null = null;
  let clStage = $state<HTMLElement | null>(null);

  let lessons = $state<Lesson[]>([
    {
      id: 'l1',
      title: 'كيف تتذكر الوكلاء السياق',
      minutes: 12,
      base: 62,
      progress: 62,
      done: false,
      xp: 40,
    },
    {
      id: 'l2',
      title: 'حدود التفويض الآمن',
      minutes: 9,
      base: 34,
      progress: 34,
      done: false,
      xp: 30,
    },
    {
      id: 'l3',
      title: 'تقييم المخرجات بالأدلة',
      minutes: 15,
      base: 18,
      progress: 18,
      done: false,
      xp: 55,
    },
    {
      id: 'l4',
      title: 'حلقة التعلم والتجارب',
      minutes: 11,
      base: 0,
      progress: 0,
      done: false,
      xp: 45,
    },
  ]);

  const clDone = $derived(lessons.filter((l) => l.done).length);
  const clXp = $derived(lessons.filter((l) => l.done).reduce((a, l) => a + l.xp, 0));
  const clPct = $derived(Math.round(lessons.reduce((a, l) => a + l.progress, 0) / lessons.length));

  function clRefresh(): void {
    clHandle?.refresh();
  }
  function clPreset(id: CelebrateSettings['intensity']): void {
    const p = CELEBRATE_PRESETS.find((v) => v.id === id);
    if (!p) return;
    cl.intensity = id;
    cl.count = p.count;
    cl.rings = p.rings;
    cl.bloom = p.bloom;
    clRefresh();
    clHandle?.from(clStage, { label: p.label });
  }
  function clComplete(l: Lesson, ev: MouseEvent): void {
    if (l.done) return;
    l.progress = 100;
    l.done = true;
    const row = (ev.currentTarget as HTMLElement).closest<HTMLElement>('.cl-lesson');
    clHandle?.from(row, { label: l.title });
    if (lessons.every((v) => v.done)) {
      scheduleTimer(
        () => clHandle?.from(clStage, { label: 'اكتمل المسار بالكامل', scale: 2.1 }),
        520,
      );
    }
  }
  function clUndo(l: Lesson): void {
    l.done = false;
    l.progress = l.base;
  }
  function clResetLessons(): void {
    lessons = lessons.map((l) => ({ ...l, done: false, progress: l.base }));
  }
  function clFire(): void {
    clHandle?.from(clStage, { label: 'مكافأة بصرية' });
  }
  function clRandomize(): void {
    cl.count = Math.round(20 + Math.random() * 180);
    cl.speed = Math.round(180 + Math.random() * 460);
    cl.gravity = Math.round(180 + Math.random() * 900);
    cl.drag = Number((0.74 + Math.random() * 0.22).toFixed(2));
    cl.life = Math.round(600 + Math.random() * 1600);
    cl.size = Number((3 + Math.random() * 8).toFixed(1));
    cl.spin = Number((Math.random() * 12).toFixed(1));
    cl.turbulence = Number(Math.random().toFixed(2));
    cl.rings = 1 + Math.floor(Math.random() * 5);
    cl.ringSpeed = Math.round(320 + Math.random() * 700);
    cl.ringWidth = Number((1 + Math.random() * 5).toFixed(1));
    cl.bloom = Number(Math.random().toFixed(2));
    const pal: CelebrateSettings['palette'][] = [
      'workspace',
      'success',
      'spectrum',
      'gold',
      'mono',
    ];
    const shp: CelebrateSettings['shapes'][] = ['mixed', 'confetti', 'sparks', 'stars', 'rings'];
    cl.palette = pal[Math.floor(Math.random() * pal.length)];
    cl.shapes = shp[Math.floor(Math.random() * shp.length)];
    clRefresh();
    clFire();
  }
  function clReset(): void {
    cl = { ...defaultCelebrate };
    clTrace = [];
    clRefresh();
    clFire();
  }
  async function clExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          { settings: cl, stats: clStats, progress: clPct, xp: clXp, trace: clTrace.slice(0, 20) },
          null,
          2,
        ),
      );
      if (!shellMounted) return;
      clCopied = true;
      scheduleTimer(() => (clCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function clDownloadFrame(): void {
    const url = clHandle?.framePng();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `vas-celebration-${Date.now()}.png`;
    a.click();
  }

  /* ---------- Motion as Hint / Guiding Gesture Studio ---------- */
  let hn = $state<HintSettings>({ ...defaultHints });
  let hnTour = $state('preview');
  let hnStats = $state({ step: 0, total: 0, fired: 0, seen: 0, active: '', done: false });
  let hnTrace = $state<HintTrace[]>([]);
  let hnCopied = $state(false);
  let hnHandle: ReturnType<typeof installMotionHints> | null = null;

  let pvTab = $state<'board' | 'list'>('board');
  let pvQuery = $state('');
  let pvPanel = $state(true);
  let pvSelected = $state<string | null>(null);
  let pvSeq = $state(5);
  let pvCards = $state([
    { id: 'c1', title: 'خرائط دجلة الرقمية', tag: 'أرشيف' },
    { id: 'c2', title: 'نافذة الرئة في CT', tag: 'طبي' },
    { id: 'c3', title: 'ذاكرة الوكلاء السياقية', tag: 'ذكاء' },
    { id: 'c4', title: 'حلقة التجارب والتعلم', tag: 'تحليل' },
  ]);

  const pvVisible = $derived(
    pvCards.filter((c) => (c.title + c.tag).toLowerCase().includes(pvQuery.trim().toLowerCase())),
  );
  const pvCurrent = $derived(pvCards.find((c) => c.id === pvSelected) ?? null);
  const hnPct = $derived(
    hnStats.total ? Math.round((Math.min(hnStats.step, hnStats.total) / hnStats.total) * 100) : 0,
  );
  const hnStep = $derived(
    HINT_TOURS[hnTour]?.steps[Math.min(hnStats.step, (HINT_TOURS[hnTour]?.steps.length ?? 1) - 1)],
  );

  function hnRefresh(): void {
    hnHandle?.refresh();
  }
  function hnStart(): void {
    hnHandle?.start(hnTour);
  }
  function hnNext(): void {
    hnHandle?.next();
  }
  function hnPrev(): void {
    hnHandle?.prev();
  }
  function hnSkip(): void {
    hnHandle?.skip();
  }
  function hnReplay(): void {
    hnHandle?.resetSeen();
    hnHandle?.start(hnTour);
  }
  function hnRealTour(): void {
    hnTour = 'workspace';
    hnHandle?.start('workspace');
  }
  function hnPoint(): void {
    const el = document.querySelector<HTMLElement>('[data-hint="pv-add"]');
    hnHandle?.gesture(el, 'الإجراء التالي');
  }
  function pvAdd(): void {
    const id = `c${pvSeq++}`;
    pvCards = [...pvCards, { id, title: `فكرة جديدة ${pvSeq - 1}`, tag: 'مسودة' }];
    pvSelected = id;
  }
  function pvRemove(id: string): void {
    pvCards = pvCards.filter((c) => c.id !== id);
    if (pvSelected === id) pvSelected = null;
  }
  function hnRandomize(): void {
    hn.arrowSize = Math.round(18 + Math.random() * 34);
    hn.arrowGap = Math.round(6 + Math.random() * 30);
    hn.pulseIntensity = Number((0.3 + Math.random() * 0.7).toFixed(2));
    hn.pulseDuration = Math.round(700 + Math.random() * 1600);
    hn.gestureLife = Math.round(500 + Math.random() * 1600);
    hn.dim = Number((0.15 + Math.random() * 0.5).toFixed(2));
    hn.pad = Math.round(2 + Math.random() * 18);
    hn.bounce = Math.round(2 + Math.random() * 16);
    hn.wiggle = Number((Math.random() * 10).toFixed(1));
    hn.glow = Number(Math.random().toFixed(2));
    hnRefresh();
    hnPoint();
  }
  function hnReset(): void {
    hn = { ...defaultHints };
    hnTrace = [];
    hnRefresh();
    hnHandle?.start(hnTour);
  }
  async function hnExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          { settings: hn, tour: hnTour, stats: hnStats, trace: hnTrace.slice(0, 20) },
          null,
          2,
        ),
      );
      if (!shellMounted) return;
      hnCopied = true;
      scheduleTimer(() => (hnCopied = false), 1400);
    } catch {
      /* Clipboard optional. */
    }
  }
  function hnDownloadArrow(): void {
    const svg = hnHandle?.arrowSvg();
    if (!svg) return;
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'vas-guiding-gesture.svg');
  }

  $effect(() => {
    const l = $locale;
    if (!hydrated || !browser) return;
    applyDocumentLocale(l);
  });

  $effect(() => {
    const preferences = {
      contrast: a11yContrast,
      textScale: a11yTextScale,
      rtl: $locale === 'ar',
      calendar: a11yCalendar,
    };
    if (!hydrated || !browser) return;
    document.documentElement.dataset.textScale = preferences.textScale;
    try {
      const saved = loadHomePresentationPrefs(localStorage);
      if (
        saved.a11y.contrast !== preferences.contrast ||
        saved.a11y.textScale !== preferences.textScale ||
        saved.a11y.rtl !== preferences.rtl ||
        saved.a11y.calendar !== preferences.calendar
      ) {
        saveHomePresentationPrefs(localStorage, { ...saved, a11y: preferences });
      }
    } catch {
      /* Presentation preferences still work in memory. */
    }
    untrack(refreshDisplay);
  });

  $effect(() => {
    if (!hydrated || !browser) return;
    document.documentElement.dataset.studio = studio;
    try {
      localStorage.setItem(STUDIO_KEY, studio);
      localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
      localStorage.setItem('vas-light-v1', JSON.stringify(light));
      localStorage.setItem('vas-data-palette-v1', JSON.stringify(dv));
      localStorage.setItem('vas-motion-state-v1', JSON.stringify(ms));
      localStorage.setItem('vas-generative-v1', JSON.stringify(gen));
      localStorage.setItem('vas-contextual-v1', JSON.stringify(cx));
      localStorage.setItem('vas-celebrate-v1', JSON.stringify(cl));
      localStorage.setItem('vas-hints-settings-v1', JSON.stringify(hn));
    } catch {
      /* Optional preference. */
    }
  });

  let studioLastWs = '';
  let studioLastRoute = '';
  $effect(() => {
    if (!hydrated) return;
    const ws = page.url.searchParams.get('workspace') ?? 'global';
    const route = page.url.pathname + (page.url.searchParams.get('view') ?? '');
    if (ws !== studioLastWs) {
      studioLastWs = ws;
      msHandle?.send('SWITCH');
      hnHandle?.scanNew();
    } else if (route !== studioLastRoute) {
      msHandle?.send('MOVE');
      const main = document.getElementById('main-content');
      if (main && cxHandle) cxHandle.enter(main, 'forward');
      if (studio === 'generative') scheduleTimer(() => gmHandle?.replay(), 160);
    }
    studioLastRoute = route;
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
  type Theme = 'dark' | 'light' | 'warm';
  const themeKey = 'vas-theme-v1';
  let theme = $state<Theme>('dark');
  let topbarTheme = $derived<'dark' | 'light'>(theme === 'dark' ? 'dark' : 'light');
  let themeOverride: Theme | null = null;
  function applyTheme(next: Theme) {
    if (!browser) return;
    theme = next;
    light.mode = next;
    light.textL = next === 'dark' ? 0.95 : next === 'warm' ? 0.22 : 0.2;
    light.kelvin = next === 'warm' ? 5000 : 7500;
    document.documentElement.dataset.theme = next;
    lightHandle?.refresh();
    displayHandle?.refresh();
    dvHandle?.refresh();
    dvColors = dvHandle?.colors() ?? dvColors;
  }
  function toggleTheme() {
    if (!browser) return;
    themeOverride = theme === 'dark' ? 'light' : theme === 'light' ? 'warm' : 'dark';
    if (flavor) applyFlavor('');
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
  let restoreStudioTokens: (() => void) | null = null;
  let restorePolicyAttrs: (() => void) | null = null;
  let lastPolicySig = '';
  let lastTokensSig = '';

  $effect(() => {
    if (!hydrated || !browser) return;
    const req = {
      reducedMotion: ms.reduced,
      materialQuality: ms.materialQuality,
      perfMode: ms.perfMode,
      scrollFx: ms.scrollFx,
      focusMode: ms.focusMode,
      layeredBorders: ms.layeredBorders,
      lensRequested: false,
    };
    const tokenInputs = {
      speed: ms.speed,
      durationScale: ms.durationScale,
      intensity: ms.intensity,
      stiffness: ms.stiffness,
      damping: ms.damping,
      styleSet: ms.styleSet,
      personality: ms.personality,
    };
    const nextPolicy = resolveEffectivePolicy(
      req,
      readAdaptiveSignals(),
      detectRuntimeCapabilities(),
    );
    const pSig = JSON.stringify(nextPolicy);
    if (pSig !== lastPolicySig) {
      lastPolicySig = pSig;
      effectivePolicy = nextPolicy;
      const undoPolicy = applyEffectivePolicy(document.documentElement, nextPolicy);
      if (!restorePolicyAttrs) restorePolicyAttrs = undoPolicy;
    }
    const tSig = `${pSig}|${JSON.stringify(tokenInputs)}`;
    if (tSig !== lastTokensSig) {
      lastTokensSig = tSig;
      const undoTokens = applyMotionStudio(document.documentElement, ms, nextPolicy);
      if (!restoreStudioTokens) restoreStudioTokens = undoTokens;
    }
  });

  $effect(() => {
    if (!hydrated || !browser) return;
    void studio;
    void effectivePolicy.perfBudget;
    void effectivePolicy.reducedMotion;
    gmHandle?.refresh();
  });

  $effect(() => {
    if (!hydrated || !browser || studio === 'none' || !pVisible) return;
    if (studio === 'display' && displayHandle) readout = displayHandle.readout();
    let pollStep = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      pollStep++;
      if (studio === 'display' && pollStep % 5 === 0 && displayHandle) {
        readout = displayHandle.readout();
      } else if (studio === 'data') {
        dvGhosts = dvHandle?.ghosts() ?? 0;
        if (dv.autoTick && pollStep % 16 === 0) dvRandomize();
      } else if (studio === 'motion' && msHandle) {
        msState = msHandle.current();
        msStats = msHandle.stats();
      } else if (studio === 'generative' && gmHandle) {
        gm = gmHandle.snapshot();
      } else if (studio === 'context' && cxHandle) {
        cxStats = cxHandle.stats();
      } else if (studio === 'celebrate' && clHandle) {
        clStats = clHandle.stats();
      } else if (studio === 'hints' && hnHandle) {
        hnStats = hnHandle.stats();
      }
    }, 200);
    return () => window.clearInterval(timer);
  });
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
  let secondaryPalette = $derived(
    activeWorkspace ? secondaryThemeForWorkspace(activeWorkspace) : null,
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
    shellMounted = true;
    const root = document.documentElement;
    const previousTheme = root.getAttribute('data-theme');
    const previousTone = root.getAttribute('data-tone');
    const previousStudio = root.getAttribute('data-studio');
    const previousFlavor = root.getAttribute('data-flavor');
    const previousTextScale = root.getAttribute('data-text-scale');
    const previousHue = root.style.getPropertyValue('--accent-h');
    const previousChroma = root.style.getPropertyValue('--accent-c');
    const previousHue2 = root.style.getPropertyValue('--accent-2-h');
    const previousChroma2 = root.style.getPropertyValue('--accent-2-c');
    const systemTheme = window.matchMedia('(prefers-color-scheme: light)');

    const readStoredJson = (key: string): unknown => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    };
    let storedFlavor: FlavorId = '';
    try {
      const storedTheme = localStorage.getItem(themeKey);
      if (storedTheme === 'dark' || storedTheme === 'light' || storedTheme === 'warm')
        themeOverride = storedTheme;
      storedFlavor = sanitizeFlavor(localStorage.getItem(FLAVOR_KEY));
      const storedStudio = localStorage.getItem(STUDIO_KEY);
      if (inSettings && STUDIO_IDS.includes(storedStudio as StudioId))
        studio = storedStudio as StudioId;
    } catch {
      /* Optional browser storage. */
    }
    const storedLight = readStoredJson('vas-light-v1');
    if (storedLight && typeof storedLight === 'object' && !Array.isArray(storedLight))
      light = { ...defaultLight, ...(storedLight as Partial<LightSettings>) };
    const storedDisplay = readStoredJson(DISPLAY_KEY);
    if (storedDisplay) display = sanitizeDisplaySettings(storedDisplay);
    const storedDv = readStoredJson('vas-data-palette-v1');
    if (storedDv && typeof storedDv === 'object' && !Array.isArray(storedDv))
      dv = { ...defaultDataPalette, ...(storedDv as Partial<DataPaletteSettings>) };
    const storedMs = readStoredJson('vas-motion-state-v1');
    if (storedMs) ms = sanitizeMotionSettings(storedMs);
    const storedGen = readStoredJson('vas-generative-v1');
    if (storedGen && typeof storedGen === 'object' && !Array.isArray(storedGen))
      gen = { ...defaultGen, ...(storedGen as Partial<GenSettings>) };
    const storedCx = readStoredJson('vas-contextual-v1');
    if (storedCx && typeof storedCx === 'object' && !Array.isArray(storedCx))
      cx = { ...defaultCtx, ...(storedCx as Partial<CtxSettings>) };
    const storedCl = readStoredJson('vas-celebrate-v1');
    if (storedCl && typeof storedCl === 'object' && !Array.isArray(storedCl))
      cl = { ...defaultCelebrate, ...(storedCl as Partial<CelebrateSettings>) };
    const storedHn = readStoredJson('vas-hints-settings-v1');
    if (storedHn && typeof storedHn === 'object' && !Array.isArray(storedHn))
      hn = { ...defaultHints, ...(storedHn as Partial<HintSettings>) };
    initLocale();
    try {
      const prefs = loadHomePresentationPrefs(localStorage);
      a11yContrast = prefs.a11y.contrast;
      a11yTextScale = prefs.a11y.textScale;
      a11yCalendar = prefs.a11y.calendar;
      // Honor the older RTL preference when no canonical language choice exists.
      if (prefs.a11y.rtl && !localStorage.getItem(LOCALE_KEY)) setLocale('ar');
    } catch {
      /* Browser storage is optional. */
    }
    settingsDate = calendarDayInZone(new Date().toISOString(), resolveDeviceTimezone());
    const stopLocaleStorage = watchLocaleStorage();
    const syncAccessibility = (event: StorageEvent) => {
      if (event.key !== HOME_PREFS_KEY && event.key !== null) return;
      try {
        if (event.storageArea !== localStorage) return;
        const next = loadHomePresentationPrefs(localStorage).a11y;
        a11yContrast = next.contrast;
        a11yTextScale = next.textScale;
        a11yCalendar = next.calendar;
      } catch {
        /* Browser storage is optional. */
      }
    };
    window.addEventListener('storage', syncAccessibility);

    const stopAdaptivePolicy = watchAdaptivePolicy(
      () => ({
        reducedMotion: ms.reduced,
        materialQuality: ms.materialQuality,
        perfMode: ms.perfMode,
        scrollFx: ms.scrollFx,
        focusMode: ms.focusMode,
        layeredBorders: ms.layeredBorders,
        lensRequested: false,
      }),
      (policy) => {
        effectivePolicy = policy;
        const undoPolicy = applyEffectivePolicy(root, policy);
        if (!restorePolicyAttrs) restorePolicyAttrs = undoPolicy;
        const undoTokens = applyMotionStudio(root, ms, policy);
        if (!restoreStudioTokens) restoreStudioTokens = undoTokens;
      },
      root,
    );

    const refreshTheme = () =>
      applyTheme(themeOverride ?? (systemTheme.matches ? 'light' : 'dark'));
    const onThemeStorage = (event: StorageEvent) => {
      if (event.key !== themeKey) return;
      themeOverride =
        event.newValue === 'dark' || event.newValue === 'light' || event.newValue === 'warm'
          ? event.newValue
          : null;
      refreshTheme();
    };
    refreshTheme();
    if (storedFlavor) applyFlavor(storedFlavor);
    root.dataset.studio = studio;
    systemTheme.addEventListener('change', refreshTheme);
    window.addEventListener('storage', onThemeStorage);

    const shell = document.querySelector<HTMLElement>('.app-shell') ?? document.body;
    const stopAnticipation = installAnticipation(shell, { radius: 110 });
    const stopEmptyStates = installEmptyStates(shell, { maxScenes: 4, maxCompact: 12 });
    const stopNotifications = installNotifications({ top: 66, right: 18 });
    const stopGradients = installLivingGradients(shell, { radius: 280, baseAngle: 135 });
    const stopAmbient = installAmbientLight(shell, { size: 640 });
    const stopStateFeedback = installStateFeedback(shell);
    lightHandle = installLightStudio(() => light);
    displayHandle = installAdaptiveDisplay(
      () => display,
      () => a11yContrast,
    );
    readout = displayHandle.readout();
    dvHandle = installDataPalette(
      () => dv,
      () => paletteHue,
    );
    dvColors = dvHandle.colors();
    msHandle = installMotionState(() => ms, { stage: () => msStage, root: shell });
    const unMs = msHandle.subscribe((r) => {
      msPrev = r.from;
      msState = r.to;
      if (ms.trace) msTrace = [r, ...msTrace].slice(0, 26);
    });
    gmHandle = installGenerativeMotion(() => gen, {
      root: shell,
      active: () => studio === 'generative',
    });
    gm = gmHandle.snapshot();
    cxHandle = installContextualTransitions(() => cx, { root: shell });
    const unCx = cxHandle.subscribe((r) => {
      cxTrace = [r, ...cxTrace].slice(0, 22);
    });
    clHandle = installCelebration(() => cl, { root: shell });
    const unCl = clHandle.subscribe((r) => {
      clTrace = [r, ...clTrace].slice(0, 12);
    });
    hnHandle = installMotionHints(() => hn, {
      root: shell,
      scope: () => page.url.searchParams.get('workspace') ?? 'global',
    });
    const unHn = hnHandle.subscribe((r) => {
      hnTrace = [r, ...hnTrace].slice(0, 14);
    });

    const onStudioKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.hint-layer.is-on')) return;
      if (studio !== 'none') studio = 'none';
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
    };
    visibilityChanged();
    document.addEventListener('visibilitychange', visibilityChanged);
    document.addEventListener('keydown', onStudioKey);

    contextLifetimes.initialize();
    const sweepContexts = () => contextLifetimes.engine.sweep(new Date().toISOString());
    const endContexts = () => contextLifetimes.engine.endSession(new Date().toISOString());
    const ctxTimer = window.setInterval(sweepContexts, 1000);
    document.addEventListener('visibilitychange', sweepContexts);
    window.addEventListener('pagehide', endContexts);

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
    const registryTimer = window.setInterval(sweep, 60_000);
    document.addEventListener('visibilitychange', sweep);
    document.addEventListener('pointerdown', recordActivity);
    document.addEventListener('keydown', recordActivity);
    window.addEventListener('pagehide', saveContext);
    document.addEventListener('visibilitychange', saveHidden);

    return () => {
      pMounted = false;
      shellMounted = false;
      pStop();
      clearTimeout(pCopiedTimer);
      clearLayoutTimers();
      unMs();
      unCx();
      unCl();
      unHn();
      hnHandle?.stop();
      hnHandle = null;
      clHandle?.stop();
      clHandle = null;
      cxHandle?.stop();
      cxHandle = null;
      gmHandle?.stop();
      gmHandle = null;
      msHandle?.stop();
      msHandle = null;
      dvHandle?.stop();
      dvHandle = null;
      displayHandle?.stop();
      displayHandle = null;
      lightHandle?.stop();
      lightHandle = null;
      stopGradients();
      stopAmbient();
      stopStateFeedback();
      stopAnticipation();
      stopEmptyStates();
      stopNotifications();
      stopMotionPreference();
      stopAdaptivePolicy();
      restoreStudioTokens?.();
      restoreStudioTokens = null;
      restorePolicyAttrs?.();
      restorePolicyAttrs = null;
      cancelMotionTransitions();
      cancelRestore();
      document.removeEventListener('visibilitychange', visibilityChanged);
      document.removeEventListener('keydown', onStudioKey);
      stopLocaleStorage();
      window.removeEventListener('storage', syncAccessibility);
      document.removeEventListener('visibilitychange', sweepContexts);
      window.removeEventListener('pagehide', endContexts);
      window.clearInterval(ctxTimer);
      systemTheme.removeEventListener('change', refreshTheme);
      window.removeEventListener('storage', onThemeStorage);
      if (previousTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previousTheme);
      if (previousTone === null) root.removeAttribute('data-tone');
      else root.setAttribute('data-tone', previousTone);
      if (previousStudio === null) root.removeAttribute('data-studio');
      else root.setAttribute('data-studio', previousStudio);
      if (previousFlavor === null) root.removeAttribute('data-flavor');
      else root.setAttribute('data-flavor', previousFlavor);
      if (previousTextScale === null) root.removeAttribute('data-text-scale');
      else root.setAttribute('data-text-scale', previousTextScale);
      if (previousHue) root.style.setProperty('--accent-h', previousHue);
      else root.style.removeProperty('--accent-h');
      if (previousChroma) root.style.setProperty('--accent-c', previousChroma);
      else root.style.removeProperty('--accent-c');
      if (previousHue2) root.style.setProperty('--accent-2-h', previousHue2);
      else root.style.removeProperty('--accent-2-h');
      if (previousChroma2) root.style.setProperty('--accent-2-c', previousChroma2);
      else root.style.removeProperty('--accent-2-c');
      window.removeEventListener('pagehide', saveContext);
      document.removeEventListener('visibilitychange', saveHidden);
      window.clearInterval(registryTimer);
      document.removeEventListener('visibilitychange', sweep);
      document.removeEventListener('pointerdown', recordActivity);
      document.removeEventListener('keydown', recordActivity);
    };
  });
  onDestroy(() => {
    pStop();
    clearLayoutTimers();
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
      if (secondaryPalette) {
        root.style.setProperty('--accent-2-h', String(secondaryPalette.hue));
        root.style.setProperty('--accent-2-c', String(secondaryPalette.chroma));
      } else {
        root.style.removeProperty('--accent-2-h');
        root.style.removeProperty('--accent-2-c');
      }
    } else {
      root.style.removeProperty('--accent-h');
      root.style.removeProperty('--accent-c');
      root.style.removeProperty('--accent-2-h');
      root.style.removeProperty('--accent-2-c');
    }
  });

  onNavigate((nav) => {
    if (!nav.from || !nav.to) return;
    const from = workspaceForAddress(registry.data, nav.from.url.searchParams);
    const to = workspaceForAddress(registry.data, nav.to.url.searchParams);
    const workspaceChanged = from?.workspaceId !== to?.workspaceId;
    const projectChanged =
      (nav.from.url.searchParams.get('project') ?? '') !==
      (nav.to.url.searchParams.get('project') ?? '');
    const shell = document.querySelector('.app-shell');
    animateWorkspace = workspaceChanged && !prefersReducedMotion(shell);
    if (!workspaceChanged && !projectChanged && nav.from.url.pathname === nav.to.url.pathname)
      return;
    if (prefersReducedMotion(shell)) return;
    const root = document.documentElement;
    const navScope = workspaceChanged ? 'workspace' : projectChanged ? 'project' : 'module';
    root.dataset.navScope = navScope;
    const cleanup = () => {
      if (root.dataset.navScope === navScope) delete root.dataset.navScope;
    };
    void nav.complete.finally(cleanup);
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
          aria-label={tKey('shell.palette.aria', $locale)}
          title={paletteBase.name}
        >
          <span class="ws-swatch" aria-hidden="true"></span>
        </summary>
        <div class="ws-palette-pop">
          <strong>{paletteBase.name}</strong>
          <label for="ws-hue"
            >{tKey('shell.palette.hue', $locale)} <output>{paletteHue}°</output></label
          >
          <input
            id="ws-hue"
            type="range"
            min="0"
            max="360"
            step="1"
            value={paletteHue}
            oninput={(event) => updatePalette(event.currentTarget.valueAsNumber, paletteChroma)}
          />
          <label for="ws-chroma"
            >{tKey('shell.palette.chroma', $locale)}
            <output>{paletteChroma.toFixed(3)}</output></label
          >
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
            >{tKey('shell.palette.reset', $locale)}</button
          >
        </div>
      </details>
    {/key}
  {/if}
{/snippet}

<svelte:head>
  {#if inSettings}<title>Settings · VAS</title>{/if}
</svelte:head>

<div
  class="app-shell"
  data-tone={tone}
  data-theme={theme}
  style:--accent-h={activeWorkspace ? paletteHue : undefined}
  style:--accent-c={activeWorkspace ? paletteChroma : undefined}
  style:--accent-2-h={activeWorkspace && secondaryPalette ? secondaryPalette.hue : undefined}
  style:--accent-2-c={activeWorkspace && secondaryPalette ? secondaryPalette.chroma : undefined}
  class:workspace-motion={animateWorkspace}
  class:sidebar-collapsed={collapsed}
  class:editor-focus={portalScriptMode}
>
  {#if studio === 'light'}
    <section class="light-dock" dir="rtl" aria-label="ألوان الوضع الفاتح">
      <header>
        <strong>الوضع الفاتح الحديث</strong>
        <span class="ld-k">{Math.round(light.kelvin)}K</span>
      </header>

      <div class="ld-body">
        <article class="ld-preview read-surface">
          <span class="ld-eyebrow">معاينة قراءة حية</span>
          <h4>الرحلة — المشهد الرابع</h4>
          <p class="lead">
            الورق ليس أبيض نقيًا، والحبر ليس أسود نقيًا. هذا السطح مصبوغ بلطف عند
            {Math.round(light.kelvin)} كلفن، فيبقى التباين مريحًا لعين تقرأ طويلًا.
          </p>
          <p>
            النصوص الثانوية تحافظ على نسبة تباين قابلة للقراءة، والحدود تستعير صبغة الورق نفسها بدل
            الرمادي الافتراضي —
            <a href="/pre-production/script">افتح مسودة السيناريو</a>.
          </p>
          <div class="ld-badges">
            <span class="badge-success">معتمد</span>
            <span class="badge-warning">قيد المراجعة</span>
            <span class="badge-danger">محجوب</span>
            <span class="badge-info">معلومات</span>
          </div>
          <svg class="ld-spark" viewBox="0 0 300 34" data-chart aria-hidden="true">
            <polyline
              class="dv-series"
              data-dv="0"
              fill="none"
              points="4,26 40,20 76,24 112,12 148,17 184,8 220,14 256,6 296,11"
            />
            <polyline
              class="dv-series"
              data-dv="4"
              fill="none"
              points="4,30 40,27 76,29 112,22 148,25 184,19 220,23 256,17 296,21"
            />
          </svg>
        </article>

        <div class="ld-seg" role="group" aria-label="نمط السمة">
          <button
            type="button"
            aria-pressed={light.mode === 'dark'}
            onclick={() => ldSetMode('dark')}>داكن</button
          >
          <button
            type="button"
            aria-pressed={light.mode === 'light'}
            onclick={() => ldSetMode('light')}>فاتح بارد</button
          >
          <button
            type="button"
            aria-pressed={light.mode === 'warm'}
            onclick={() => ldSetMode('warm')}>فاتح دافئ</button
          >
        </div>

        <div class="ld-chips">
          {#each KELVIN_PRESETS as p (p.k)}
            <button type="button" onclick={() => ldKelvin(p.k)}>{p.label}</button>
          {/each}
        </div>

        <div class="ld-row">
          <label for="ld-k">حرارة اللون</label><output>{Math.round(light.kelvin)}K</output>
          <input
            id="ld-k"
            type="range"
            min="2700"
            max="7500"
            step="50"
            bind:value={light.kelvin}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-tint">صبغة الورق</label><output
            >{(ldPaper.chroma * light.tint).toFixed(4)}</output
          >
          <input
            id="ld-tint"
            type="range"
            min="0"
            max="2"
            step="0.02"
            bind:value={light.tint}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-text">سطوع الحبر</label><output>{light.textL.toFixed(3)}</output>
          <input
            id="ld-text"
            type="range"
            min="0.10"
            max="0.98"
            step="0.005"
            bind:value={light.textL}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-sep">فصل الأسطح</label><output
            >{Math.round(light.separation * 100)}%</output
          >
          <input
            id="ld-sep"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={light.separation}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-contrast">التباين</label><output>{light.contrast.toFixed(2)}</output>
          <input
            id="ld-contrast"
            type="range"
            min="-0.2"
            max="0.4"
            step="0.01"
            bind:value={light.contrast}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-line">ارتفاع السطر</label><output>{light.lineH.toFixed(2)}</output>
          <input
            id="ld-line"
            type="range"
            min="1.3"
            max="2.1"
            step="0.02"
            bind:value={light.lineH}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-track">تباعد الحروف</label><output>{light.tracking.toFixed(2)}px</output>
          <input
            id="ld-track"
            type="range"
            min="-0.3"
            max="0.8"
            step="0.02"
            bind:value={light.tracking}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-measure">طول السطر</label><output>{light.measure}ch</output>
          <input
            id="ld-measure"
            type="range"
            min="42"
            max="92"
            step="1"
            bind:value={light.measure}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-blue">خفض الأزرق</label><output>{Math.round(light.blueCut * 100)}%</output>
          <input
            id="ld-blue"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={light.blueCut}
            oninput={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-grain">حبيبات الورق</label>
          <input
            id="ld-grain"
            class="ld-switch"
            type="checkbox"
            bind:checked={light.grain}
            onchange={ldRefresh}
          />
        </div>
        <div class="ld-row">
          <label for="ld-auto">دفء تلقائي مساءً</label>
          <input
            id="ld-auto"
            class="ld-switch"
            type="checkbox"
            bind:checked={light.autoWarm}
            onchange={ldRefresh}
          />
        </div>

        <div class="ld-actions">
          <button type="button" class="button" onclick={ldRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={ldReset}>إعادة ضبط</button>
          <button type="button" class="button primary wide" onclick={ldCopyCss}>
            {ldCopied ? 'تم النسخ ✓' : 'نسخ رموز CSS الحالية'}
          </button>
          <button type="button" class="button wide" onclick={ldDownloadCss}
            >تنزيل ملف الرموز CSS</button
          >
        </div>

        <p class="ld-note">
          الخلفية oklch(0.98 {(ldPaper.chroma * light.tint).toFixed(4)}
          {ldPaper.hue.toFixed(0)}) والحبر oklch({light.textL.toFixed(2)} 0.02 {ldPaper.hue.toFixed(
            0,
          )}) — لا أبيض نقي ولا أسود نقي. الوضع الدافئ يضبط الحرارة قرب 5000K لقراءة طويلة، وهوية
          مساحة العمل اللونية تبقى كما هي.
        </p>
      </div>
    </section>
  {/if}

  {#if studio === 'display'}
    <section class="display-dock is-open" dir="rtl" aria-label="التباين الديناميكي والوضع الليلي">
      <header>
        <strong>العرض التكيفي</strong>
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
    </section>
  {/if}

  {#if studio === 'data'}
    <section class="dv-dock" data-corner={dv.corner} dir="rtl" aria-label="لوحة ألوان البيانات">
      <header>
        <strong>ألوان البيانات</strong>
        <span class="dv-live">تلاشٍ نشط: {dvGhosts}</span>
        <button
          type="button"
          class="icon-button dv-corner"
          aria-label="نقل اللوحة"
          title="نقل اللوحة"
          onclick={dvCycleCorner}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.4"
            aria-hidden="true"
          >
            <rect x="1.2" y="1.2" width="9.6" height="9.6" rx="2" /><path
              d="M6 1.2v9.6M1.2 6h9.6"
            />
          </svg>
        </button>
      </header>

      <div class="dv-body">
        <svg
          class="dv-preview"
          viewBox="0 0 320 172"
          data-chart
          data-dv-decorate
          bind:this={dvPreview}
        >
          {#each dvSeries as vals, si (si)}
            <polyline
              class="dv-series"
              data-series={DATA_NAMES[si]}
              data-dv={si}
              fill="none"
              points={dvPoints(vals)}
            />
          {/each}
          {#each dvBars as b, bi (bi)}
            <rect
              class="dv-series"
              data-series={DATA_NAMES[bi]}
              data-dv={bi}
              x={12 + bi * 37.6}
              y={164 - b * 0.34}
              width="30"
              height={b * 0.34}
              rx="3"
            />
          {/each}
        </svg>

        <div class="dv-swatches" aria-hidden="true">
          {#each dvColors as c, i (i)}
            <span style="background:{c}" title={DATA_NAMES[i]}>{i + 1}</span>
          {/each}
        </div>

        <div class="dv-seg" role="group" aria-label="مخطط الألوان">
          <button
            type="button"
            aria-pressed={dv.scheme === 'distinct'}
            onclick={() => dvSetScheme('distinct')}>متمايز</button
          >
          <button
            type="button"
            aria-pressed={dv.scheme === 'workspace'}
            onclick={() => dvSetScheme('workspace')}>المساحة</button
          >
          <button
            type="button"
            aria-pressed={dv.scheme === 'cvd'}
            onclick={() => dvSetScheme('cvd')}>عمى ألوان</button
          >
          <button
            type="button"
            aria-pressed={dv.scheme === 'mono'}
            onclick={() => dvSetScheme('mono')}>أحادي</button
          >
        </div>

        <div class="dv-row">
          <label for="dv-hue">دوران الصبغة</label><output>{dv.hueShift}°</output>
          <input
            id="dv-hue"
            type="range"
            min="0"
            max="360"
            step="1"
            bind:value={dv.hueShift}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-chroma">التشبّع</label><output>{dv.chroma.toFixed(3)}</output>
          <input
            id="dv-chroma"
            type="range"
            min="0.04"
            max="0.22"
            step="0.005"
            bind:value={dv.chroma}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-spread">فصل السطوع</label><output>{Math.round(dv.spread * 100)}%</output>
          <input
            id="dv-spread"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={dv.spread}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-stroke">سماكة الخط</label><output>{dv.stroke.toFixed(1)}px</output>
          <input
            id="dv-stroke"
            type="range"
            min="1"
            max="4"
            step="0.1"
            bind:value={dv.stroke}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-pattern">قوة النمط</label><output>{Math.round(dv.pattern * 100)}%</output>
          <input
            id="dv-pattern"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={dv.pattern}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-fade">مدة التلاشي</label><output>{dv.fade}ms</output>
          <input
            id="dv-fade"
            type="range"
            min="120"
            max="900"
            step="20"
            bind:value={dv.fade}
            oninput={dvRefresh}
          />
        </div>
        <div class="dv-row">
          <label for="dv-overlap">تداخل القديم/الجديد</label><output
            >{Math.round(dv.overlap * 100)}%</output
          >
          <input
            id="dv-overlap"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={dv.overlap}
            oninput={dvRefresh}
          />
        </div>

        <div class="dv-toggles">
          <div class="dv-row">
            <label for="dv-pat">أنماط الخط</label><input
              id="dv-pat"
              class="dv-switch"
              type="checkbox"
              bind:checked={dv.patterns}
              onchange={dvRefresh}
            />
          </div>
          <div class="dv-row">
            <label for="dv-lab">تسميات مباشرة</label><input
              id="dv-lab"
              class="dv-switch"
              type="checkbox"
              bind:checked={dv.labels}
              onchange={dvRefresh}
            />
          </div>
          <div class="dv-row">
            <label for="dv-mark">علامات مميزة</label><input
              id="dv-mark"
              class="dv-switch"
              type="checkbox"
              bind:checked={dv.markers}
              onchange={dvRefresh}
            />
          </div>
          <div class="dv-row">
            <label for="dv-grid">شبكة إرشادية</label><input
              id="dv-grid"
              class="dv-switch"
              type="checkbox"
              bind:checked={dv.grid}
              onchange={dvRefresh}
            />
          </div>
          <div class="dv-row">
            <label for="dv-auto">تحديث تلقائي</label><input
              id="dv-auto"
              class="dv-switch"
              type="checkbox"
              bind:checked={dv.autoTick}
            />
          </div>
        </div>

        <div class="dv-actions">
          <button type="button" class="button primary wide" onclick={dvRandomize}
            >تحديث البيانات الآن</button
          >
          <button type="button" class="button" onclick={dvReset}>إعادة ضبط</button>
          <button type="button" class="button" onclick={dvExportJson}
            >{dvCopied ? 'تم النسخ ✓' : 'نسخ JSON'}</button
          >
          <button type="button" class="button wide" onclick={dvDownloadSvg}
            >تنزيل المخطط SVG بالحالة الحالية</button
          >
        </div>

        <p class="dv-note">
          ثمانية ألوان OKLCH متمايزة إدراكيًا مع سلّم سطوع مستقل، وأنماط خط وعلامات وتسميات مباشرة
          لضمان التمييز دون الاعتماد على اللون وحده. عند تغيّر البيانات تتلاشى الهيئة القديمة
          بالتداخل مع الجديدة.
        </p>
      </div>
    </section>
  {/if}

  {#if studio === 'motion'}
    <section class="motion-dock" dir={$locale === 'ar' ? 'rtl' : 'ltr'} aria-label="الحركة كحالة">
      <header>
        <strong>الحركة كحالة</strong>
        <span class="ms-badge">{msState}</span>
      </header>

      <div class="ms-body">
        <div class="ms-policy-bar" aria-label={tKey('shell.motion.policySummary', $locale)}>
          <span class="ms-policy-pill">
            {effectivePolicy.effectiveMaterial} ({effectivePolicy.reasons.transparency})
          </span>
          <span class="ms-policy-pill">
            {effectivePolicy.reducedMotion ? 'reduced' : 'motion'} ({effectivePolicy.reasons
              .motion})
          </span>
          <span class="ms-policy-pill">
            {effectivePolicy.perfBudget ? 'budget' : 'normal'} ({effectivePolicy.reasons.budget})
          </span>
        </div>

        <div class="ms-seg-4" role="group" aria-label={tKey('shell.motion.personality', $locale)}>
          <button
            type="button"
            aria-pressed={ms.personality === 'fast'}
            onclick={() => msPersonality('fast')}>{tKey('shell.motion.presetFast', $locale)}</button
          >
          <button
            type="button"
            aria-pressed={ms.personality === 'calm'}
            onclick={() => msPersonality('calm')}>{tKey('shell.motion.presetCalm', $locale)}</button
          >
          <button
            type="button"
            aria-pressed={ms.personality === 'playful'}
            onclick={() => msPersonality('playful')}
            >{tKey('shell.motion.presetPlayful', $locale)}</button
          >
          <button
            type="button"
            aria-pressed={ms.personality === 'custom'}
            onclick={() => (ms.personality = 'custom')}
            >{tKey('shell.motion.presetCustom', $locale)}</button
          >
        </div>

        <div class="ms-preview">
          <div class="ms-preview-tabs">
            <button
              type="button"
              aria-pressed={msPreviewAnim === 'open'}
              onclick={() => msPreview('open')}>{tKey('shell.motion.previewOpen', $locale)}</button
            >
            <button
              type="button"
              aria-pressed={msPreviewAnim === 'close'}
              onclick={() => msPreview('close')}
              >{tKey('shell.motion.previewClose', $locale)}</button
            >
            <button
              type="button"
              aria-pressed={msPreviewAnim === 'tab'}
              onclick={() => msPreview('tab')}>{tKey('shell.motion.previewTab', $locale)}</button
            >
            <button
              type="button"
              class="ms-spring-dot"
              class:on={msSpringOn}
              aria-pressed={msSpringOn}
              aria-label={tKey('shell.motion.previewSpring', $locale)}
              onclick={() => (msSpringOn = !msSpringOn)}
            ></button>
          </div>
          {#key msPreviewKey}
            <div class="ms-preview-card anim-{msPreviewAnim}">
              {tKey('shell.motion.previewLive', $locale)} — {STYLE_SETS[ms.styleSet][msPreviewAnim]}
            </div>
          {/key}
        </div>

        <svg
          class="ms-graph"
          viewBox="0 0 340 236"
          bind:this={msGraph}
          role="img"
          aria-label="مخطط آلة الحالة"
        >
          {#each MOTION_EDGES as e (e.id)}
            <path class="ms-edge" class:is-active={e.id === msEdgeId} d={e.d} />
          {/each}
          {#each MOTION_NODES as n (n.id)}
            <g class="ms-node" class:is-active={msState === n.id} class:is-prev={msPrev === n.id}>
              <circle cx={n.x} cy={n.y} r={n.id === 'idle' ? 15 : 11} />
              <text x={n.x} y={n.y + 2.6}>{n.label}</text>
            </g>
          {/each}
        </svg>

        <div class="ms-stage" bind:this={msStage}>
          <span class="ms-orb"></span>
          <div>
            <strong>منصة الحركة الحية</strong>
            <small>كل حالة تنفّذ توقيعها الحركي، والانتقال نفسه حركة على الحافة المضيئة.</small>
          </div>
        </div>

        <div class="ms-events">
          {#each MOTION_EVENTS as ev (ev.id)}
            <button type="button" disabled={!msAllowed.has(ev.id)} onclick={() => msSend(ev.id)}
              >{ev.label}</button
            >
          {/each}
        </div>

        <div class="ms-stats">
          <div><b>{msStats.active}</b><span>نشطة</span></div>
          <div><b>{msStats.queued}</b><span>بالطابور</span></div>
          <div><b>{msStats.moves}</b><span>انتقالات</span></div>
          <div><b>{msStats.blocked}</b><span>مرفوضة</span></div>
        </div>

        <div class="ms-seg" role="group" aria-label="سياسة التضارب">
          <button
            type="button"
            aria-pressed={ms.policy === 'replace'}
            onclick={() => (ms.policy = 'replace')}>استبدال</button
          >
          <button
            type="button"
            aria-pressed={ms.policy === 'queue'}
            onclick={() => (ms.policy = 'queue')}>طابور</button
          >
          <button
            type="button"
            aria-pressed={ms.policy === 'coalesce'}
            onclick={() => (ms.policy = 'coalesce')}>دمج</button
          >
        </div>

        <div class="ms-row">
          <label for="ms-speed">السرعة</label><output>{ms.speed.toFixed(2)}×</output>
          <input
            id="ms-speed"
            type="range"
            min="0.25"
            max="2.5"
            step="0.05"
            bind:value={ms.speed}
            oninput={() => (ms.personality = 'custom')}
          />
        </div>
        <div class="ms-row">
          <label for="ms-dur">مقياس المدة</label><output>{ms.durationScale.toFixed(2)}×</output>
          <input
            id="ms-dur"
            type="range"
            min="0.4"
            max="2"
            step="0.05"
            bind:value={ms.durationScale}
            oninput={() => (ms.personality = 'custom')}
          />
        </div>
        <div class="ms-row">
          <label for="ms-stagger">التدرج بين العناصر</label><output>{ms.stagger}ms</output>
          <input id="ms-stagger" type="range" min="0" max="120" step="2" bind:value={ms.stagger} />
        </div>
        <div class="ms-row">
          <label for="ms-int">شدة الحركة</label><output>{ms.intensity.toFixed(2)}</output>
          <input
            id="ms-int"
            type="range"
            min="0"
            max="1.5"
            step="0.05"
            bind:value={ms.intensity}
            oninput={() => (ms.personality = 'custom')}
          />
        </div>
        <div class="ms-row">
          <label for="ms-stiff">{tKey('shell.motion.stiffness', $locale)}</label><output
            >{ms.stiffness}</output
          >
          <input
            id="ms-stiff"
            type="range"
            min="40"
            max="600"
            step="5"
            bind:value={ms.stiffness}
            oninput={() => (ms.personality = 'custom')}
          />
        </div>
        <div class="ms-row">
          <label for="ms-damp">{tKey('shell.motion.damping', $locale)}</label><output
            >{ms.damping}</output
          >
          <input
            id="ms-damp"
            type="range"
            min="4"
            max="80"
            step="1"
            bind:value={ms.damping}
            oninput={() => (ms.personality = 'custom')}
          />
        </div>
        <p class="ms-regime" dir="ltr">
          mass = 1 · ζ regime: {msSpringRegime}
        </p>
        <div class="ms-row">
          <label for="ms-style">{tKey('shell.motion.styleSet', $locale)}</label>
          <select id="ms-style" bind:value={ms.styleSet}>
            <option value="hyprforge">hyprforge — popin / slidefade-out / slide</option>
            <option value="soft">soft — fade / fade-out / slide</option>
            <option value="snappy">snappy — popin / popout / slide</option>
          </select>
        </div>
        <div class="ms-row">
          <label for="ms-material">{tKey('shell.motion.material', $locale)}</label>
          <select id="ms-material" bind:value={ms.materialQuality}>
            <option value="adaptive">{tKey('shell.motion.materialAdaptive', $locale)}</option>
            <option value="solid">{tKey('shell.motion.materialSolid', $locale)}</option>
          </select>
        </div>
        <div class="ms-row">
          <label for="ms-perf">{tKey('shell.motion.perfBudget', $locale)}</label>
          <select id="ms-perf" bind:value={ms.perfMode}>
            <option value="auto">{tKey('shell.motion.perfAuto', $locale)}</option>
            <option value="budget">{tKey('shell.motion.perfLow', $locale)}</option>
          </select>
        </div>
        <div class="ms-row">
          <label for="ms-focus">{tKey('shell.motion.focusMode', $locale)}</label>
          <select id="ms-focus" bind:value={ms.focusMode}>
            <option value="ring">{tKey('shell.motion.focusRing', $locale)}</option>
            <option value="bounce">{tKey('shell.motion.focusBounce', $locale)}</option>
            <option value="slide">{tKey('shell.motion.focusSlide', $locale)}</option>
          </select>
        </div>
        <div class="ms-row">
          <label for="ms-borders">{tKey('shell.motion.layeredBorders', $locale)}</label>
          <input
            id="ms-borders"
            class="ms-switch"
            type="checkbox"
            bind:checked={ms.layeredBorders}
          />
        </div>
        <div class="ms-row">
          <label for="ms-scrollfx">{tKey('shell.motion.scrollFx', $locale)}</label>
          <input id="ms-scrollfx" class="ms-switch" type="checkbox" bind:checked={ms.scrollFx} />
        </div>
        <div class="ms-row">
          <label for="ms-ease">منحنى التسهيل</label>
          <select id="ms-ease" bind:value={ms.easing}>
            <option value="auto">تلقائي حسب الحالة</option>
            <option value="standard">standard</option>
            <option value="decelerate">decelerate</option>
            <option value="accelerate">accelerate</option>
            <option value="spring">spring</option>
            <option value="emphasized">emphasized</option>
          </select>
        </div>
        <div class="ms-row">
          <label for="ms-reduced">تقليل الحركة</label>
          <input
            id="ms-reduced"
            class="ms-switch"
            type="checkbox"
            bind:checked={ms.reduced}
            onchange={msRefresh}
          />
        </div>
        <div class="ms-row">
          <label for="ms-auto">دورة تلقائية</label>
          <input
            id="ms-auto"
            class="ms-switch"
            type="checkbox"
            bind:checked={ms.autoCycle}
            onchange={msRefresh}
          />
        </div>
        <div class="ms-row">
          <label for="ms-trace">سجل الانتقالات</label>
          <input id="ms-trace" class="ms-switch" type="checkbox" bind:checked={ms.trace} />
        </div>

        {#if ms.trace}
          <div class="ms-trace">
            {#each msTrace as r, i (r.t + '-' + i)}
              <p class:rejected={!r.ok}>
                <span class="dot"></span>
                <b>{r.event}</b>
                <span>{r.from} ← {r.to}</span>
              </p>
            {/each}
            {#if !msTrace.length}<p><span class="dot"></span> بانتظار أول انتقال…</p>{/if}
          </div>
        {/if}

        <div class="ms-actions">
          <button type="button" class="button" onclick={msRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={msReset}>إعادة ضبط</button>
          <button type="button" class="button primary wide" onclick={msExport}>
            {msCopied ? 'تم النسخ ✓' : 'نسخ الحالة والإعدادات JSON'}
          </button>
          <button type="button" class="button wide" onclick={msDownloadGraph}
            >تنزيل مخطط الحالة SVG</button
          >
        </div>
      </div>
    </section>
  {/if}

  {#if studio === 'generative'}
    <section
      class="generative-dock"
      dir="rtl"
      data-density={gen.density}
      data-guides={gen.guides ? 'on' : 'off'}
      aria-label="الحركة التوليدية ونبض البيانات"
    >
      <header>
        <strong>نبض البيانات</strong>
        <span class="gm-badge">{gm.ups.toFixed(1)} تحديث/ث</span>
      </header>

      <div class="gm-body">
        <svg
          class="gm-rhythm"
          viewBox="0 0 340 152"
          data-guides={gen.guides ? 'on' : 'off'}
          bind:this={gmChart}
          role="img"
          aria-label="إيقاع تحديث المؤشرات"
        >
          {#each gm.metrics as m, i (m.id)}
            <text x="6" y={i * 18 + 12}>{m.short}</text>
            <line class="gm-lane" x1="60" x2="332" y1={i * 18 + 8} y2={i * 18 + 8} />
            {#each gm.events[m.id] ?? [] as t, j (t + '-' + j)}
              <circle
                class="gm-tick"
                cx={332 - Math.min(1, (gm.now - t) / gmWindow) * 272}
                cy={i * 18 + 8}
                r={2.3}
                fill={`var(--dv-${(i % 8) + 1})`}
                opacity={Math.max(0.12, 1 - (gm.now - t) / gmWindow)}
              />
            {/each}
          {/each}
          <line class="gm-playhead" x1="332" x2="332" y1="3" y2="149" />
        </svg>

        <div class="gm-grid">
          {#each gm.metrics as m, i (m.id)}
            <article
              class="gm-tile"
              data-pulse-id={m.id}
              style={`--gm-c: var(--dv-${(i % 8) + 1})`}
            >
              <span class="gm-label">{m.label}</span>
              <span class="gm-value"
                >{m.value.toFixed(m.decimals)}<span class="gm-unit">{m.unit}</span></span
              >
              <div class="gm-meta">
                <span class="gm-delta" class:up={m.delta >= 0} class:down={m.delta < 0}>
                  {m.delta >= 0 ? '▲' : '▼'}
                  {Math.abs(m.delta).toFixed(2)}%
                </span>
                <span class="gm-rate">{(m.rate * gen.rateScale).toFixed(0)}/د</span>
              </div>
              <svg
                class="gm-spark"
                viewBox="0 0 100 20"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline
                  points={gmSpark(m.series)}
                  fill="none"
                  stroke={`var(--dv-${(i % 8) + 1})`}
                  stroke-width="1.6"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                />
              </svg>
            </article>
          {/each}
        </div>

        <div class="gm-cascade" data-cascade>
          {#each gmCells as c (c)}
            <span class="gm-cell" style={`--gm-c: var(--dv-${(c % 8) + 1})`}>{c + 1}</span>
          {/each}
        </div>

        <div class="gm-timing">
          <div><b>{gm.timing.count}</b><span>عنصر</span></div>
          <div><b>{Math.round(gm.timing.last)}ms</b><span>آخر تأخير</span></div>
          <div><b>{Math.round(gm.timing.total)}ms</b><span>الدورة كاملة</span></div>
        </div>

        <div class="gm-seg" role="group" aria-label="الكثافة">
          <button
            type="button"
            aria-pressed={gen.density === 'compact'}
            onclick={() => (gen.density = 'compact')}>مضغوط</button
          >
          <button
            type="button"
            aria-pressed={gen.density === 'cozy'}
            onclick={() => (gen.density = 'cozy')}>مريح</button
          >
          <button
            type="button"
            aria-pressed={gen.density === 'roomy'}
            onclick={() => (gen.density = 'roomy')}>واسع</button
          >
        </div>

        <div class="gm-row">
          <label for="gm-count">عدد العناصر</label><output>{gen.count}</output>
          <input
            id="gm-count"
            type="range"
            min="4"
            max="48"
            step="1"
            bind:value={gen.count}
            oninput={gmReplay}
          />
        </div>
        <div class="gm-row">
          <label for="gm-budget">ميزانية الدخول</label><output>{gen.budget}ms</output>
          <input
            id="gm-budget"
            type="range"
            min="200"
            max="2400"
            step="20"
            bind:value={gen.budget}
            oninput={gmReplay}
          />
        </div>
        <div class="gm-row">
          <label for="gm-curve">منحنى التدرج</label>
          <select id="gm-curve" bind:value={gen.curve} onchange={gmReplay}>
            <option value="linear">خطي — خطوة ثابتة</option>
            <option value="compress">ضاغط — ميزانية ثابتة</option>
            <option value="ease">تباطؤي</option>
            <option value="harmonic">توافقي 1/n</option>
            <option value="fibonacci">فيبوناتشي</option>
            <option value="golden">زاوية ذهبية</option>
          </select>
        </div>
        <div class="gm-row">
          <label for="gm-rate">مضاعف معدل التحديث</label><output>{gen.rateScale.toFixed(2)}×</output
          >
          <input
            id="gm-rate"
            type="range"
            min="0.25"
            max="4"
            step="0.05"
            bind:value={gen.rateScale}
            oninput={gmRefresh}
          />
        </div>
        <div class="gm-row">
          <label for="gm-amp">سعة النبض</label><output>{gen.amplitude.toFixed(2)}</output>
          <input
            id="gm-amp"
            type="range"
            min="0"
            max="1.5"
            step="0.05"
            bind:value={gen.amplitude}
          />
        </div>
        <div class="gm-row">
          <label for="gm-turb">الاضطراب</label><output>{Math.round(gen.turbulence * 100)}%</output>
          <input
            id="gm-turb"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={gen.turbulence}
          />
        </div>
        <div class="gm-row">
          <label for="gm-half">عمر النصف</label><output>{gen.halfLife.toFixed(1)}s</output>
          <input
            id="gm-half"
            type="range"
            min="0.5"
            max="12"
            step="0.1"
            bind:value={gen.halfLife}
          />
        </div>
        <div class="gm-row">
          <label for="gm-wave">شكل الموجة</label>
          <select id="gm-wave" bind:value={gen.waveform}>
            <option value="sine">جيبي</option>
            <option value="breath">تنفّس</option>
            <option value="heartbeat">نبض قلب</option>
            <option value="spike">ومضة</option>
          </select>
        </div>
        <div class="gm-row">
          <label for="gm-glow">التوهج</label><output>{Math.round(gen.glow * 100)}%</output>
          <input
            id="gm-glow"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={gen.glow}
            oninput={gmRefresh}
          />
        </div>
        <div class="gm-row">
          <label for="gm-cap">حد الحركات المتزامنة</label><output>{gen.cap}</output>
          <input id="gm-cap" type="range" min="4" max="48" step="1" bind:value={gen.cap} />
        </div>

        <div class="gm-toggles">
          <div class="gm-row">
            <label for="gm-guides">أدلة إرشادية</label><input
              id="gm-guides"
              class="gm-switch"
              type="checkbox"
              bind:checked={gen.guides}
            />
          </div>
          <div class="gm-row">
            <label for="gm-pause">إيقاف مؤقت</label><input
              id="gm-pause"
              class="gm-switch"
              type="checkbox"
              bind:checked={gen.paused}
              onchange={gmRefresh}
            />
          </div>
          <div class="gm-row">
            <label for="gm-reduced">تقليل الحركة</label><input
              id="gm-reduced"
              class="gm-switch"
              type="checkbox"
              bind:checked={gen.reduced}
              onchange={gmRefresh}
            />
          </div>
          <div class="gm-row">
            <label for="gm-live">حركات نشطة</label><output id="gm-live">{gm.running}</output>
          </div>
        </div>

        <div class="gm-actions">
          <button type="button" class="button primary wide" onclick={gmReplay}
            >إعادة تشغيل الدخول المتدرج</button
          >
          <button type="button" class="button" onclick={gmRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={gmReset}>إعادة ضبط</button>
          <button type="button" class="button wide" onclick={gmExport}
            >{gmCopied ? 'تم النسخ ✓' : 'نسخ البيانات والتوقيت JSON'}</button
          >
          <button type="button" class="button wide" onclick={gmDownloadSvg}
            >تنزيل مخطط الإيقاع SVG</button
          >
        </div>

        <p class="gm-note">
          فترة تنفّس كل مؤشر = 60000 ÷ معدل تحديثه، والسعة من مقدار التغيّر، والاضمحلال من عمر
          القراءة. تأخير الدخول يُوزَّع على {gen.count} عنصرًا بمنحنى «{gen.curve}» ضمن ميزانية
          {gen.budget}ms.
        </p>
      </div>
    </section>
  {/if}

  {#if studio === 'context'}
    <section class="context-dock" dir="rtl" aria-label="الانتقالات السياقية الاتجاهية">
      <header>
        <strong>الحركة الاتجاهية</strong>
        <span class="cx-badge">{cxGlyph} {cxLabel}</span>
      </header>

      <div class="cx-body">
        <div class="cx-stage">
          <div class="cx-ghost" data-ctx-ghost bind:this={cxOld}></div>
          <article class="cx-card" data-ctx-stage bind:this={cxStage}>
            <strong>العنصر الجديد</strong>
            <small>
              يدخل من الاتجاه الذي يقع فيه بالنسبة للعنصر القديم — الحركة تحكي العلاقة المكانية بدل
              أن تكون زخرفة.
            </small>
            <span class="cx-chip">dx {Math.round(cxStats.dx)} · dy {Math.round(cxStats.dy)}</span>
          </article>
        </div>

        <div class="cx-rose" role="group" aria-label="وردة الاتجاهات">
          {#each CTX_DIRS.slice(0, 9) as d (d.id)}
            <button
              type="button"
              aria-pressed={cxDir === d.id}
              title={d.label}
              onclick={() => cxDemo(d.id)}>{d.glyph}</button
            >
          {/each}
        </div>
        <div class="cx-depth">
          {#each CTX_DIRS.slice(9) as d (d.id)}
            <button type="button" aria-pressed={cxDir === d.id} onclick={() => cxDemo(d.id)}
              >{d.glyph} {d.label}</button
            >
          {/each}
        </div>

        <div class="cx-strip" data-ctx-strip aria-hidden="true">
          {#each Array(8) as _, i (i)}
            <span style={`--cx-c: var(--dv-${(i % 8) + 1})`}>{cxGlyph}</span>
          {/each}
        </div>

        <div class="cx-stats">
          <div><b>{cxStats.active}</b><span>نشطة</span></div>
          <div><b>{cxStats.moves}</b><span>انتقالات</span></div>
          <div><b>{Math.round(cxStats.dx)}</b><span>dx</span></div>
          <div><b>{Math.round(cxStats.dy)}</b><span>dy</span></div>
        </div>

        <div class="cx-seg" role="group" aria-label="نطاق التطبيق">
          <button type="button" aria-pressed={cx.scope === 'all'} onclick={() => (cx.scope = 'all')}
            >الكل</button
          >
          <button
            type="button"
            aria-pressed={cx.scope === 'auto'}
            onclick={() => (cx.scope = 'auto')}>تلقائي</button
          >
          <button
            type="button"
            aria-pressed={cx.scope === 'rails'}
            onclick={() => (cx.scope = 'rails')}>الأشرطة</button
          >
          <button
            type="button"
            aria-pressed={cx.scope === 'tabs'}
            onclick={() => (cx.scope = 'tabs')}>التبويبات</button
          >
          <button
            type="button"
            aria-pressed={cx.scope === 'overlays'}
            onclick={() => (cx.scope = 'overlays')}>الطوافات</button
          >
        </div>

        <div class="cx-row">
          <label for="cx-dist">مسافة الانزلاق</label><output>{cx.distance}px</output>
          <input
            id="cx-dist"
            type="range"
            min="0"
            max="120"
            step="1"
            bind:value={cx.distance}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-dur">المدة</label><output>{cx.duration}ms</output>
          <input
            id="cx-dur"
            type="range"
            min="80"
            max="900"
            step="10"
            bind:value={cx.duration}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-scale">مقياس البداية</label><output>{cx.scaleFrom.toFixed(3)}</output>
          <input
            id="cx-scale"
            type="range"
            min="0.8"
            max="1"
            step="0.005"
            bind:value={cx.scaleFrom}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-tilt">ميلان الاتجاه</label><output>{cx.tilt.toFixed(2)}°</output>
          <input
            id="cx-tilt"
            type="range"
            min="0"
            max="8"
            step="0.1"
            bind:value={cx.tilt}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-stagger">التدرج</label><output>{cx.stagger}ms</output>
          <input
            id="cx-stagger"
            type="range"
            min="0"
            max="120"
            step="2"
            bind:value={cx.stagger}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-fade">شفافية البداية</label><output>{cx.fade.toFixed(2)}</output>
          <input
            id="cx-fade"
            type="range"
            min="0"
            max="0.8"
            step="0.02"
            bind:value={cx.fade}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-over">التجاوز الارتدادي</label><output>{cx.overshoot.toFixed(2)}</output>
          <input
            id="cx-over"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={cx.overshoot}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-depth">عمق التقدّم/الرجوع</label><output>{cx.depth}%</output>
          <input
            id="cx-depth"
            type="range"
            min="2"
            max="40"
            step="1"
            bind:value={cx.depth}
            oninput={cxReplay}
          />
        </div>
        <div class="cx-row">
          <label for="cx-ease">منحنى التسهيل</label>
          <select id="cx-ease" bind:value={cx.easing} onchange={cxReplay}>
            <option value="auto">تلقائي حسب الاتجاه</option>
            <option value="standard">standard</option>
            <option value="decelerate">decelerate</option>
            <option value="accelerate">accelerate</option>
            <option value="spring">spring</option>
            <option value="emphasized">emphasized</option>
          </select>
        </div>

        <div class="cx-toggles">
          <div class="cx-row">
            <label for="cx-origin">أصل من المُشغِّل</label><input
              id="cx-origin"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.originAware}
            />
          </div>
          <div class="cx-row">
            <label for="cx-flip">استمرارية FLIP</label><input
              id="cx-flip"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.flip}
            />
          </div>
          <div class="cx-row">
            <label for="cx-trails">أثر الاتجاه</label><input
              id="cx-trails"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.trails}
            />
          </div>
          <div class="cx-row">
            <label for="cx-guides">سهم إرشادي</label><input
              id="cx-guides"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.guides}
            />
          </div>
          <div class="cx-row">
            <label for="cx-reduced">تقليل الحركة</label><input
              id="cx-reduced"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.reduced}
            />
          </div>
          <div class="cx-row">
            <label for="cx-paused">إيقاف مؤقت</label><input
              id="cx-paused"
              class="cx-switch"
              type="checkbox"
              bind:checked={cx.paused}
            />
          </div>
        </div>

        <div class="cx-trace">
          {#each cxTrace as r, i (r.t + '-' + i)}
            <p>
              <b>{CTX_DIRS.find((d) => d.id === r.dir)?.glyph ?? '◎'}</b>
              <span>{r.mode}</span>
              <i>{Math.round(r.dx)} , {Math.round(r.dy)}</i>
            </p>
          {/each}
          {#if !cxTrace.length}<p><b>◎</b> بانتظار أول انتقال…</p>{/if}
        </div>

        <div class="cx-actions">
          <button type="button" class="button primary wide" onclick={cxReplay}
            >إعادة تشغيل الاتجاه الحالي</button
          >
          <button type="button" class="button wide" onclick={cxFromOld}
            >افتح من موضع العنصر القديم</button
          >
          <button type="button" class="button" onclick={cxRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={cxReset}>إعادة ضبط</button>
          <button type="button" class="button wide" onclick={cxExport}
            >{cxCopied ? 'تم النسخ ✓' : 'نسخ الإعدادات والأثر JSON'}</button
          >
          <button type="button" class="button wide" onclick={cxDownloadSvg}
            >تنزيل وردة الاتجاهات SVG</button
          >
        </div>

        <p class="cx-note">
          يُشتق الاتجاه تلقائيًا من هندسة المُشغِّل والهدف: لوحة يمين تنزلق من اليمين، شريط يسار من
          اليسار، قائمة منسدلة من أعلاها، وحوار من مركز مُشغِّله. التبويب التالي يدخل من جهته،
          والرجوع في المسار يعكس العمق.
        </p>
      </div>
    </section>
  {/if}

  {#if studio === 'celebrate'}
    <section class="celebrate-dock" dir="rtl" aria-label="الحركة الاحتفالية والمكافأة البصرية">
      <header>
        <strong>المكافأة البصرية</strong>
        <span class="cl-xp">{clXp} XP · {clDone}/{lessons.length}</span>
      </header>

      <div class="cl-body">
        <div class="cl-course" bind:this={clStage}>
          <header>
            <strong>مسار AI Learning</strong>
            <span>{clPct}%</span>
          </header>
          <div class="cl-track"><i style={`--p:${(clPct / 100).toFixed(4)}`}></i></div>

          {#each lessons as l (l.id)}
            <div class="cl-lesson" class:done={l.done}>
              <span class="cl-mark" aria-hidden="true">{l.done ? '✓' : ''}</span>
              <div>
                <strong>{l.title}</strong>
                <small>{l.minutes} د · +{l.xp} XP</small>
              </div>
              {#if l.done}
                <button type="button" class="button" onclick={() => clUndo(l)}>تراجع</button>
              {:else}
                <button type="button" class="button primary" onclick={(ev) => clComplete(l, ev)}
                  >إكمال</button
                >
              {/if}
            </div>
          {/each}
        </div>

        <div class="cl-stats">
          <div><b>{clStats.particles}</b><span>جسيم</span></div>
          <div><b>{clStats.waves}</b><span>موجة</span></div>
          <div><b>{clStats.fps}</b><span>FPS</span></div>
          <div><b>{clStats.bursts}</b><span>احتفاء</span></div>
        </div>

        <div class="cl-seg" role="group" aria-label="شدة الاحتفاء">
          {#each CELEBRATE_PRESETS as p (p.id)}
            <button
              type="button"
              aria-pressed={cl.intensity === p.id}
              onclick={() => clPreset(p.id)}>{p.label}</button
            >
          {/each}
        </div>

        <div class="cl-row">
          <label for="cl-count">عدد الجسيمات</label><output>{cl.count}</output>
          <input id="cl-count" type="range" min="10" max="220" step="2" bind:value={cl.count} />
        </div>
        <div class="cl-row">
          <label for="cl-speed">السرعة</label><output>{cl.speed}</output>
          <input id="cl-speed" type="range" min="120" max="700" step="10" bind:value={cl.speed} />
        </div>
        <div class="cl-row">
          <label for="cl-rings">حلقات الموجة</label><output>{cl.rings}</output>
          <input id="cl-rings" type="range" min="1" max="6" step="1" bind:value={cl.rings} />
        </div>
        <div class="cl-row">
          <label for="cl-bloom">التوهج اللوني</label><output>{Math.round(cl.bloom * 100)}%</output>
          <input id="cl-bloom" type="range" min="0" max="1" step="0.02" bind:value={cl.bloom} />
        </div>
        <div class="cl-row">
          <label for="cl-pal">لوحة الألوان</label>
          <select id="cl-pal" bind:value={cl.palette} onchange={clRefresh}>
            <option value="workspace">هوية المساحة</option>
            <option value="success">أخضر الإنجاز</option>
            <option value="spectrum">طيف البيانات</option>
            <option value="gold">ذهبي</option>
            <option value="mono">أحادي</option>
          </select>
        </div>
        <div class="cl-row">
          <label for="cl-shp">الأشكال</label>
          <select id="cl-shp" bind:value={cl.shapes}>
            <option value="mixed">متنوع</option>
            <option value="confetti">قصاصات</option>
            <option value="sparks">شرارات</option>
            <option value="stars">نجوم</option>
            <option value="rings">حلقات</option>
          </select>
        </div>

        <div class="cl-toggles">
          <div class="cl-row">
            <label for="cl-wave">موجة لونية</label><input
              id="cl-wave"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.wave}
            />
          </div>
          <div class="cl-row">
            <label for="cl-part">جسيمات</label><input
              id="cl-part"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.particles}
            />
          </div>
          <div class="cl-row">
            <label for="cl-shim">لمعان السطح</label><input
              id="cl-shim"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.shimmer}
            />
          </div>
          <div class="cl-row">
            <label for="cl-glint">بريق خفيف</label><input
              id="cl-glint"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.glints}
            />
          </div>
          <div class="cl-row">
            <label for="cl-trail">مسار خفيف</label><input
              id="cl-trail"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.trails}
            />
          </div>
          <div class="cl-row">
            <label for="cl-red">تقليل الحركة</label><input
              id="cl-red"
              class="cl-switch"
              type="checkbox"
              bind:checked={cl.reduced}
            />
          </div>
        </div>

        <div class="cl-actions">
          <button type="button" class="button primary wide" onclick={clFire}
            >إطلاق مكافأة بصرية</button
          >
          <button type="button" class="button" onclick={clResetLessons}>إعادة الدروس</button>
          <button type="button" class="button" onclick={clRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={clReset}>إعادة ضبط</button>
          <button type="button" class="button" onclick={clExport}
            >{clCopied ? 'تم النسخ ✓' : 'نسخ JSON'}</button
          >
          <button type="button" class="button wide" onclick={clDownloadFrame}>تنزيل لقطة PNG</button
          >
        </div>

        <p class="cl-note">
          مكافأة بصرية صامتة تمامًا بلا أصوات ولا حجب للتفاعل — جسيمات وموجة لونية مشتقة من هوية
          مساحة العمل تتوقف تلقائيًا عند السكون وتحترم تقليل الحركة.
        </p>
      </div>
    </section>
  {/if}

  {#if studio === 'hints'}
    <section class="hints-dock" dir="rtl" aria-label="الحركة كتلميح والإيماءة الإرشادية">
      <header>
        <strong>الإيماءة الإرشادية</strong>
        <span class="hn-badge"
          >{hnStats.done
            ? 'اكتملت ✓'
            : `${Math.min(hnStats.step + 1, hnStats.total || 1)}/${hnStats.total || 0}`}</span
        >
      </header>

      <div class="hn-body">
        <div class="hn-preview">
          <div class="hn-pv-bar">
            <div class="hn-pv-tabs" data-hint="pv-tabs" data-hint-id="pv-tabs">
              <button
                type="button"
                aria-pressed={pvTab === 'board'}
                onclick={() => (pvTab = 'board')}>لوحة</button
              >
              <button type="button" aria-pressed={pvTab === 'list'} onclick={() => (pvTab = 'list')}
                >قائمة</button
              >
            </div>
            <input
              class="hn-pv-search"
              data-hint="pv-search"
              data-hint-id="pv-search"
              placeholder="ابحث…"
              bind:value={pvQuery}
            />
            <button
              type="button"
              class="hn-pv-add"
              data-hint="pv-add"
              data-hint-id="pv-add"
              aria-label="أضف فكرة"
              title="أضف فكرة"
              onclick={pvAdd}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"><path d="M6 1.6v8.8M1.6 6h8.8" /></svg
              >
            </button>
          </div>

          <div class="hn-pv-main" class:no-panel={!pvPanel}>
            <div class={`hn-pv-cards ${pvTab}`}>
              {#each pvVisible as c, i (c.id)}
                <button
                  type="button"
                  class="hn-pv-card"
                  data-hint={i === 0 ? 'pv-card' : undefined}
                  data-hint-id={i === 0 ? 'pv-card' : undefined}
                  aria-pressed={pvSelected === c.id}
                  onclick={() => {
                    pvSelected = c.id;
                    pvPanel = true;
                  }}
                >
                  <strong>{c.title}</strong>
                  <small>{c.tag}</small>
                </button>
              {:else}
                <p class="hn-pv-empty">لا نتائج مطابقة — امسح البحث.</p>
              {/each}
            </div>

            {#if pvPanel}
              <aside class="hn-pv-panel" data-hint="pv-panel" data-hint-id="pv-panel">
                <strong>{pvCurrent ? pvCurrent.title : 'لم يُحدد عنصر'}</strong>
                <p>
                  {pvCurrent
                    ? `وسم: ${pvCurrent.tag} · معرّف ${pvCurrent.id}`
                    : 'اختر بطاقة لعرض تفاصيلها هنا.'}
                </p>
                {#if pvCurrent}
                  <button
                    type="button"
                    class="button"
                    style="min-height:22px;font-size:7.6px;margin-top:6px"
                    onclick={() => pvRemove(pvCurrent.id)}>حذف</button
                  >
                {/if}
              </aside>
            {/if}
          </div>
        </div>

        <div class="hn-progress"><i style={`--p:${(hnPct / 100).toFixed(4)}`}></i></div>
        <p class="hn-step">
          {hnStats.done ? 'انتهت الجولة — يمكنك إعادتها' : (hnStep?.title ?? 'جاهز')}
        </p>
        <p class="hn-stepbody">
          {hnStats.done
            ? 'حُفظ التقدّم لهذه المساحة. لن تتكرر تلقائيًا.'
            : (hnStep?.body ?? 'ابدأ الجولة لتظهر الإيماءة الإرشادية.')}
        </p>

        <div class="hn-nav">
          <button type="button" class="button" onclick={hnPrev} disabled={hnStats.step === 0}
            >السابق</button
          >
          <button type="button" class="button primary" onclick={hnNext}>التالي</button>
          <button type="button" class="button" onclick={hnSkip}>تخطي</button>
          <button type="button" class="button" onclick={hnReplay}>إعادة</button>
        </div>

        <div class="hn-stats">
          <div><b>{hnStats.fired}</b><span>تلميح</span></div>
          <div><b>{hnStats.seen}</b><span>شوهد</span></div>
          <div><b>{hnPct}%</b><span>تقدّم</span></div>
          <div><b>{pvCards.length}</b><span>سجل</span></div>
        </div>

        <div class="hn-row">
          <label for="hn-tour">الجولة</label>
          <select id="hn-tour" bind:value={hnTour} onchange={hnStart}>
            {#each Object.entries(HINT_TOURS) as [id, t] (id)}
              <option value={id}>{t.label}</option>
            {/each}
          </select>
        </div>

        <div class="hn-row">
          <label for="hn-size">حجم السهم</label><output>{hn.arrowSize}px</output>
          <input
            id="hn-size"
            type="range"
            min="16"
            max="56"
            step="1"
            bind:value={hn.arrowSize}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-gap">بُعد السهم</label><output>{hn.arrowGap}px</output>
          <input
            id="hn-gap"
            type="range"
            min="4"
            max="48"
            step="1"
            bind:value={hn.arrowGap}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-life">عمر الإيماءة</label><output>{hn.gestureLife}ms</output>
          <input
            id="hn-life"
            type="range"
            min="400"
            max="2600"
            step="50"
            bind:value={hn.gestureLife}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-bounce">سعة الارتداد</label><output>{hn.bounce}px</output>
          <input
            id="hn-bounce"
            type="range"
            min="0"
            max="24"
            step="1"
            bind:value={hn.bounce}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-wig">الميلان</label><output>{hn.wiggle.toFixed(1)}°</output>
          <input
            id="hn-wig"
            type="range"
            min="0"
            max="14"
            step="0.2"
            bind:value={hn.wiggle}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-pulse">شدة الوميض</label><output>{hn.pulseIntensity.toFixed(2)}</output>
          <input
            id="hn-pulse"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={hn.pulseIntensity}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-pdur">مدة الوميض</label><output>{hn.pulseDuration}ms</output>
          <input
            id="hn-pdur"
            type="range"
            min="500"
            max="3000"
            step="50"
            bind:value={hn.pulseDuration}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-dim">تعتيم الخلفية</label><output>{Math.round(hn.dim * 100)}%</output>
          <input
            id="hn-dim"
            type="range"
            min="0"
            max="0.8"
            step="0.02"
            bind:value={hn.dim}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-pad">هامش الإبراز</label><output>{hn.pad}px</output>
          <input
            id="hn-pad"
            type="range"
            min="0"
            max="26"
            step="1"
            bind:value={hn.pad}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-glow">التوهج</label><output>{Math.round(hn.glow * 100)}%</output>
          <input
            id="hn-glow"
            type="range"
            min="0"
            max="1"
            step="0.02"
            bind:value={hn.glow}
            oninput={hnRefresh}
          />
        </div>
        <div class="hn-row">
          <label for="hn-delay">مهلة التقدّم التلقائي</label><output>{hn.stepDelay}ms</output>
          <input
            id="hn-delay"
            type="range"
            min="0"
            max="1200"
            step="20"
            bind:value={hn.stepDelay}
          />
        </div>

        <div class="hn-toggles">
          <div class="hn-row">
            <label for="hn-spot">إبراز البؤرة</label><input
              id="hn-spot"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.spotlight}
              oninput={hnRefresh}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-arrow">السهم</label><input
              id="hn-arrow"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.arrow}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-labels">بطاقة الشرح</label><input
              id="hn-labels"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.labels}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-badges">شارات الجديد</label><input
              id="hn-badges"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.badges}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-auto">تقدّم بالنقر</label><input
              id="hn-auto"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.autoAdvance}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-red">تقليل الحركة</label><input
              id="hn-red"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.reduced}
              onchange={hnRefresh}
            />
          </div>
          <div class="hn-row">
            <label for="hn-pause">إيقاف مؤقت</label><input
              id="hn-pause"
              class="hn-switch"
              type="checkbox"
              bind:checked={hn.paused}
              onchange={hnRefresh}
            />
          </div>
        </div>

        <div class="hn-actions">
          <button type="button" class="button primary wide" onclick={hnStart}
            >ابدأ الجولة المحددة</button
          >
          <button type="button" class="button wide" onclick={hnRealTour}
            >جولة مساحة العمل الحقيقية</button
          >
          <button type="button" class="button" onclick={hnPoint}>أشر الآن</button>
          <button type="button" class="button" onclick={hnRandomize}>تنويع عشوائي</button>
          <button type="button" class="button" onclick={hnReset}>إعادة ضبط</button>
          <button type="button" class="button" onclick={() => hnHandle?.resetSeen()}
            >مسح المُشاهَد</button
          >
          <button type="button" class="button wide" onclick={hnExport}
            >{hnCopied ? 'تم النسخ ✓' : 'نسخ الإعدادات والتقدّم JSON'}</button
          >
          <button type="button" class="button wide" onclick={hnDownloadArrow}
            >تنزيل سهم الإيماءة SVG</button
          >
        </div>

        <p class="hn-note">
          صامتة تمامًا، لا تحجب النقر، وتُغلق بـ ESC. التقدّم محفوظ لكل مساحة عمل على حدة، والعناصر
          غير المُشاهَدة تحمل وميضًا خفيفًا ونقطة تنبيه حتى يتفاعل معها المستخدم.
        </p>
      </div>
    </section>
  {/if}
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
      theme={topbarTheme}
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
        {#if inSettings}
          <div class="settings-page">
            <h1>{$locale === 'ar' ? 'الإعدادات' : 'Settings'}</h1>
            <section class="panel settings-display" aria-labelledby="settings-display-title">
              <h2 id="settings-display-title">
                {$locale === 'ar' ? 'العرض والحركة' : 'Appearance & motion'}
              </h2>
              <p>
                {$locale === 'ar'
                  ? 'اضبط الألوان والحركة وتفضيلات العرض.'
                  : 'Manage color, motion and display preferences.'}
              </p>
              <div
                class="studio-rail settings-studio-controls"
                role="group"
                aria-label={$locale === 'ar' ? 'استوديوهات العرض' : 'Display studios'}
              >
                <select
                  class="flavor-picker"
                  aria-label={tKey('shell.flavor.aria', $locale)}
                  value={flavor}
                  onchange={(e) => applyFlavor(sanitizeFlavor(e.currentTarget.value))}
                >
                  <option value="">{tKey('shell.flavor.adaptive', $locale)}</option>
                  <option value="vas-dark">{tKey('shell.flavor.vasDark', $locale)}</option>
                  <option value="vas-light">{tKey('shell.flavor.vasLight', $locale)}</option>
                  <option value="mocha">{tKey('shell.flavor.mocha', $locale)}</option>
                  <option value="macchiato">{tKey('shell.flavor.macchiato', $locale)}</option>
                  <option value="frappe">{tKey('shell.flavor.frappe', $locale)}</option>
                  <option value="latte">{tKey('shell.flavor.latte', $locale)}</option>
                </select>
                <button
                  type="button"
                  aria-pressed={studio === 'hints'}
                  onclick={() => toggleStudio('hints')}
                  >{$locale === 'ar' ? 'تلميح' : 'Hints'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'celebrate'}
                  onclick={() => toggleStudio('celebrate')}
                  >{$locale === 'ar' ? 'احتفاء' : 'Celebration'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'context'}
                  onclick={() => toggleStudio('context')}
                  >{$locale === 'ar' ? 'اتجاهية' : 'Context & direction'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'generative'}
                  onclick={() => toggleStudio('generative')}
                  >{$locale === 'ar' ? 'توليدية' : 'Generative motion'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'motion'}
                  onclick={() => toggleStudio('motion')}
                  >{$locale === 'ar' ? 'الحالة' : 'Motion states'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'light'}
                  onclick={() => toggleStudio('light')}
                  >{$locale === 'ar' ? 'الوضع الفاتح' : 'Light appearance'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'display'}
                  onclick={() => toggleStudio('display')}
                  >{$locale === 'ar' ? 'العرض التكيفي' : 'Adaptive display'}</button
                >
                <button
                  type="button"
                  aria-pressed={studio === 'data'}
                  onclick={() => toggleStudio('data')}
                  >{$locale === 'ar' ? 'ألوان البيانات' : 'Data colors'}</button
                >
                {#if studio !== 'none'}
                  <button
                    type="button"
                    class="sr-close"
                    aria-label={$locale === 'ar' ? 'إغلاق الاستوديو' : 'Close studio'}
                    onclick={() => (studio = 'none')}>×</button
                  >
                {/if}
              </div>
            </section>
            <section
              class="panel settings-display settings-accessibility"
              aria-labelledby="settings-a11y-title"
            >
              <h2 id="settings-a11y-title">
                {$locale === 'ar' ? 'العرض وإمكانية الوصول' : 'Display & accessibility'}
              </h2>
              <p>
                {$locale === 'ar'
                  ? 'اضبط سهولة القراءة واللغة وتنسيق عرض التاريخ.'
                  : 'Adjust readability, language, and date presentation.'}
              </p>
              <div class="settings-preference-list">
                <label class="settings-preference">
                  <span>{$locale === 'ar' ? 'تباين عالٍ' : 'High contrast'}</span>
                  <input type="checkbox" bind:checked={a11yContrast} />
                </label>
                <label class="settings-preference">
                  <span>{$locale === 'ar' ? 'حجم النص' : 'Text size'}</span>
                  <select bind:value={a11yTextScale}>
                    <option value="normal">{$locale === 'ar' ? 'عادي' : 'Normal'}</option>
                    <option value="large">{$locale === 'ar' ? 'كبير' : 'Large'}</option>
                    <option value="xlarge">{$locale === 'ar' ? 'كبير جدًا' : 'X-Large'}</option>
                  </select>
                </label>
                <label class="settings-preference">
                  <span>{$locale === 'ar' ? 'العربية (من اليمين إلى اليسار)' : 'Arabic (RTL)'}</span
                  >
                  <input
                    type="checkbox"
                    checked={$locale === 'ar'}
                    onchange={(e) => setLocale(e.currentTarget.checked ? 'ar' : 'en')}
                  />
                </label>
                <label class="settings-preference">
                  <span>{$locale === 'ar' ? 'نظام عرض التاريخ' : 'Calendar display system'}</span>
                  <select bind:value={a11yCalendar}>
                    <option value="gregorian">{$locale === 'ar' ? 'ميلادي' : 'Gregorian'}</option>
                    <option value="hijri">{$locale === 'ar' ? 'هجري' : 'Hijri'}</option>
                  </select>
                </label>
              </div>
              {#if settingsDate}
                <p class="settings-date-preview">
                  {$locale === 'ar' ? 'معاينة التاريخ' : 'Date preview'}
                  <bdi>{formatHomeDate(settingsDate, a11yCalendar)}</bdi>
                </p>
              {/if}
            </section>
          </div>
        {:else}
          {@render children()}
        {/if}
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
  .settings-page {
    max-width: 980px;
    margin-inline: auto;
    padding: 24px;
  }
  .settings-page h1 {
    font-size: 28px;
    margin-bottom: 18px;
  }
  .settings-display {
    padding: 20px;
  }
  .settings-display h2 {
    font-size: 18px;
    margin-bottom: 6px;
  }
  .settings-display p {
    color: var(--text-muted);
    margin-bottom: 18px;
  }
  .settings-display :global(.settings-studio-controls) {
    padding: 0;
    background: transparent;
    border: 0;
    gap: 8px;
  }
  .settings-display :global(.settings-studio-controls button),
  .settings-display :global(.settings-studio-controls select) {
    min-height: 36px;
    font-size: 12px;
    border: 1px solid var(--border);
    padding: 6px 12px;
  }
  .settings-display :global(.settings-studio-controls button[aria-pressed='true']) {
    border-color: var(--accent);
  }
  .settings-accessibility {
    margin-top: 16px;
  }
  .settings-preference-list {
    display: grid;
    gap: 0;
  }
  .settings-preference {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 48px;
    padding: 10px 0;
    border-top: 1px solid var(--border-soft);
    font-size: 1em;
  }
  .settings-preference select {
    min-height: 34px;
    max-width: 100%;
    padding: 5px 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg-inset);
    color: var(--text-primary);
  }
  .settings-preference input {
    accent-color: var(--accent);
    inline-size: 18px;
    block-size: 18px;
  }
  .settings-display .settings-date-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
    margin-bottom: 0;
  }
  :global(:root[data-text-scale='large']) .settings-page {
    font-size: 16px;
  }
  :global(:root[data-text-scale='xlarge']) .settings-page {
    font-size: 19px;
  }
  @media (max-width: 760px) {
    .settings-page {
      padding: 16px;
    }
  }

  .catalog-persistence-notice {
    padding: 10px 24px;
    color: #e9bd82;
  }

  .app-shell.editor-focus {
    --sidebar-width: 0px;
  }
</style>
