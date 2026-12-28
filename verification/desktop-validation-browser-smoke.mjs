// Desktop WebView Validation & Rendering Optimization Suite (VAS).
// Exercises the static production bundle (`build/` via `vite preview` by default, or `VAS_BROWSER_MODE=dev`)
// using Headless Chromium CDP. Note: no `src-tauri/` native WebView2 binary exists in this checkout, so
// native IPC is intentionally not exercised or claimed.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const mode = process.env.VAS_BROWSER_MODE === 'dev' ? 'dev' : 'preview';
const port = Number(process.env.VAS_DESKTOP_PORT || 5297);
const debugPort = Number(process.env.VAS_DESKTOP_DEBUG_PORT || 9397);
const baseUrl = `http://127.0.0.1:${port}`;
const outPath = path.join(root, 'verification', 'desktop-validation-browser-results.json');

const chromePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

if (!chromePath) {
  throw new Error('Chromium/Chrome executable not found for desktop validation suite.');
}

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vas-desktop-validation-'));
const serverArgs = [
  path.join(root, 'node_modules/vite/bin/vite.js'),
  mode,
  '--host',
  '127.0.0.1',
  '--port',
  String(port),
  '--strictPort',
];
const server = spawn(process.execPath, serverArgs, { cwd: root, stdio: 'ignore' });
const browser = spawn(
  chromePath,
  [
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function waitForHttp(url, timeoutMs = 20_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      /* waiting for server/browser */
    }
    await delay(120);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const checks = [];
const errors = [];
const offOriginRequests = [];
let ws;

function recordCheck(name, passed, detail = null) {
  checks.push({ name, passed: Boolean(passed), detail });
  if (!passed) {
    console.error(`FAIL: ${name}`, detail ? JSON.stringify(detail) : '');
  }
}

try {
  await waitForHttp(`${baseUrl}/home`);
  const targets = await (await waitForHttp(`http://127.0.0.1:${debugPort}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page?.webSocketDebuggerUrl) throw new Error('No debuggable browser page target found.');

  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let nextId = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) entry.reject(new Error(msg.error.message));
      else entry.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(
        msg.params?.exceptionDetails?.exception?.description ||
          msg.params?.exceptionDetails?.text ||
          'runtime exception',
      );
    } else if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params?.request?.url || '';
      if (url.startsWith('http') && !url.startsWith(baseUrl)) {
        offOriginRequests.push(url);
      }
    }
  };

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJson = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'evaluation error',
      );
    }
    return res.result?.value;
  };

  const goto = async (route, waitMs = 450) => {
    await send('Page.navigate', { url: `${baseUrl}${route}` });
    await delay(waitMs);
    await evalJson(`(async () => {
      const end = Date.now() + 4000;
      while (Date.now() < end) {
        if (document.readyState === 'complete' && document.documentElement && document.querySelector('.app-shell')) return true;
        await new Promise((r) => setTimeout(r, 40));
      }
      return Boolean(document.documentElement);
    })()`);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  // 1. Zero idle RAF drain & lazy studio dock mounts
  const idleStats = {};
  for (const route of ['/home', '/calendar', '/pre-production/ideas']) {
    await goto(route, 800);
    idleStats[route] = await evalJson(`(async () => {
      const origRaf = window.requestAnimationFrame;
      let rafs = 0;
      const stacks = [];
      window.requestAnimationFrame = (cb) => {
        rafs++;
        if (stacks.length < 3) stacks.push(new Error().stack?.split('\\n').slice(1, 4).join(' | ') || '');
        return origRaf(cb);
      };
      await new Promise((r) => setTimeout(r, 1000));
      window.requestAnimationFrame = origRaf;
      const mountedDocks = document.querySelectorAll(
        '.light-dock, .display-dock, .dv-dock, .motion-dock, .generative-dock, .context-dock, .celebrate-dock, .hints-dock'
      ).length;
      return {
        idleRafPerSec: rafs,
        mountedHiddenDocks: mountedDocks,
        totalNodes: document.querySelectorAll('*').length,
        stacks,
      };
    })()`);
    recordCheck(
      `Idle RAF is 0 and hidden studio docks are unmounted on ${route}`,
      idleStats[route].idleRafPerSec === 0 && idleStats[route].mountedHiddenDocks === 0,
      idleStats[route],
    );
  }

  // 2. Lazy mount/unmount Motion Studio (LTR + RTL) & Generative Studio RAF lifecycle
  await goto('/settings', 450);
  const studioLifecycle = await evalJson(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const railButtons = [...document.querySelectorAll('.studio-rail button')];
    const motionBtn = railButtons.find((b) => /الحالة|motion|state/i.test((b.getAttribute('aria-label') || '') + ' ' + b.textContent));
    const genBtn = railButtons.find((b) => /pulse|توليد|نبض|data pulse|generative/i.test((b.getAttribute('aria-label') || '') + ' ' + b.textContent));

    let motionMounted = false;
    let motionUnmounted = false;
    if (motionBtn) {
      motionBtn.click();
      await wait(150);
      motionMounted = Boolean(document.querySelector('.motion-dock'));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(150);
      motionUnmounted = !document.querySelector('.motion-dock');
    }

    let genRafOpen = 0;
    let genRafClosed = -1;
    if (genBtn) {
      genBtn.click();
      await wait(250);
      const orig = window.requestAnimationFrame;
      let c1 = 0;
      window.requestAnimationFrame = (cb) => { c1++; return orig(cb); };
      await wait(400);
      window.requestAnimationFrame = orig;
      genRafOpen = c1;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(250);
      let c2 = 0;
      window.requestAnimationFrame = (cb) => { c2++; return orig(cb); };
      await wait(600);
      window.requestAnimationFrame = orig;
      genRafClosed = c2;
    }

    return { motionFound: Boolean(motionBtn), motionMounted, motionUnmounted, genFound: Boolean(genBtn), genRafOpen, genRafClosed };
  })()`);
  recordCheck(
    'Motion Studio lazy-mounts on open and unmounts cleanly on Escape',
    studioLifecycle.motionFound && studioLifecycle.motionMounted && studioLifecycle.motionUnmounted,
    studioLifecycle,
  );
  recordCheck(
    'Generative Studio starts RAF on open and returns to 0 RAF on Escape',
    studioLifecycle.genFound &&
      studioLifecycle.genRafOpen > 0 &&
      studioLifecycle.genRafClosed === 0,
    studioLifecycle,
  );

  // 3. Flavor & Theme synchronization across reload and topbar toggle
  await goto('/home', 400);
  const flavorSelected = await evalJson(`(async () => {
    const sel = document.querySelector('.flavor-picker');
    if (!sel) return { missing: true };
    sel.value = 'latte';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      rootTheme: document.documentElement.dataset.theme,
      shellTheme: document.querySelector('.app-shell')?.dataset.theme,
      flavor: document.documentElement.dataset.flavor,
      storedFlavor: localStorage.getItem('vas-flavor-v1'),
    };
  })()`);
  await goto('/home', 450);
  const flavorReloaded = await evalJson(`(() => {
    const before = {
      rootTheme: document.documentElement.dataset.theme,
      shellTheme: document.querySelector('.app-shell')?.dataset.theme,
      flavor: document.documentElement.dataset.flavor,
    };
    const btns = [...document.querySelectorAll('.topbar button')];
    const themeBtn = btns.find((b) =>
      /theme|dark|light|warm|سمة|الوضع/i.test(
        (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || ''),
      ),
    );
    if (themeBtn) themeBtn.click();
    const after = {
      themeBtnFound: Boolean(themeBtn),
      flavor: document.documentElement.dataset.flavor ?? null,
      rootTheme: document.documentElement.dataset.theme,
      shellTheme: document.querySelector('.app-shell')?.dataset.theme,
    };
    localStorage.removeItem('vas-flavor-v1');
    localStorage.removeItem('vas-theme-v1');
    return { before, after };
  })()`);
  recordCheck(
    'Flavor picker syncs root and shell theme attributes to light for Latte',
    flavorSelected.flavor === 'latte' &&
      flavorSelected.rootTheme === 'light' &&
      flavorSelected.shellTheme === 'light',
    flavorSelected,
  );
  recordCheck(
    'Persisted Latte light flavor survives reload without reverting to dark',
    flavorReloaded.before.flavor === 'latte' &&
      flavorReloaded.before.rootTheme === 'light' &&
      flavorReloaded.before.shellTheme === 'light',
    flavorReloaded.before,
  );
  recordCheck(
    'Topbar theme toggle clears active flavor and updates theme cleanly',
    flavorReloaded.after.themeBtnFound && flavorReloaded.after.flavor === null,
    flavorReloaded.after,
  );

  // 4. CSS scroll-state(scrollable: top) elevation & smooth scroll frame timing
  await goto('/pre-production/ideas', 450);
  const scrollCheck = await evalJson(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const topbar = document.querySelector('.topbar.glass-liquid');
    const beforeShadow = topbar ? getComputedStyle(topbar).boxShadow : '';
    window.scrollTo(0, 400);
    await wait(120);
    const afterShadowAdaptive = topbar ? getComputedStyle(topbar).boxShadow : '';

    const el = document.querySelector('.board-scroll') || document.scrollingElement;
    const measure = async () => {
      const times = [];
      let prev = performance.now();
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => requestAnimationFrame((t) => {
          times.push(t - prev);
          prev = t;
          window.scrollTo(0, (i % 10) * 80);
          if (el && el !== document.scrollingElement) el.scrollTop = (i % 10) * 60;
          r();
        }));
      }
      times.sort((a, b) => a - b);
      return {
        p50: Number(times[Math.floor(times.length * 0.5)].toFixed(2)),
        p95: Number(times[Math.floor(times.length * 0.95)].toFixed(2)),
        max: Number(times[times.length - 1].toFixed(2)),
      };
    };

    const adaptiveScroll = await measure();
    document.documentElement.dataset.perf = 'budget';
    document.documentElement.dataset.transparency = 'reduced';
    window.scrollTo(0, 400);
    await wait(120);
    const afterShadowBudget = topbar ? getComputedStyle(topbar).boxShadow : '';
    const budgetScroll = await measure();
    delete document.documentElement.dataset.perf;
    delete document.documentElement.dataset.transparency;
    window.scrollTo(0, 0);
    return {
      elevatedOnScrollAdaptive: beforeShadow !== afterShadowAdaptive,
      beforeShadow,
      afterShadowAdaptive,
      afterShadowBudget,
      adaptiveScroll,
      budgetScroll,
    };
  })()`);
  recordCheck(
    'Topbar scroll-state(scrollable: top) elevates on scroll in adaptive mode',
    scrollCheck.elevatedOnScrollAdaptive,
    scrollCheck,
  );

  // 5. OS Desktop Accessibility Emulation (non-destructive)
  await goto('/home', 400);
  const beforeStoredMs = await evalJson(`localStorage.getItem('vas-motion-state-v1')`);
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await delay(200);
  const a11yMotion = await evalJson(`({
    dataMotion: document.documentElement.dataset.motion,
    storedMs: localStorage.getItem('vas-motion-state-v1'),
  })`);
  const storedMsReduced = a11yMotion.storedMs ? JSON.parse(a11yMotion.storedMs).reduced : false;
  recordCheck(
    'OS prefers-reduced-motion activates data-motion=reduced without mutating storage',
    a11yMotion.dataMotion === 'reduced' &&
      a11yMotion.storedMs === beforeStoredMs &&
      storedMsReduced === false,
    { ...a11yMotion, beforeStoredMs },
  );

  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await delay(200);
  const a11yTrans = await evalJson(`({
    dataTransparency: document.documentElement.dataset.transparency,
    topbarBackdrop: getComputedStyle(document.querySelector('.topbar')).backdropFilter,
  })`);
  recordCheck(
    'OS prefers-reduced-transparency disables topbar backdrop blur independently',
    a11yTrans.dataTransparency === 'reduced' &&
      (!a11yTrans.topbarBackdrop || a11yTrans.topbarBackdrop === 'none'),
    a11yTrans,
  );

  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'forced-colors', value: 'active' }],
  });
  await delay(200);
  const a11yForced = await evalJson(`({
    dataTransparency: document.documentElement.dataset.transparency,
    topbarBackdrop: getComputedStyle(document.querySelector('.topbar')).backdropFilter,
    sidebarBackdrop: getComputedStyle(document.querySelector('.sidebar')).backdropFilter,
  })`);
  recordCheck(
    'OS forced-colors enforces solid chrome surfaces without backdrop blur',
    a11yForced.dataTransparency === 'reduced' &&
      (!a11yForced.topbarBackdrop || a11yForced.topbarBackdrop === 'none') &&
      (!a11yForced.sidebarBackdrop || a11yForced.sidebarBackdrop === 'none'),
    a11yForced,
  );
  await send('Emulation.setEmulatedMedia', { features: [] });

  // 6. Multi-viewport & HiDPI desktop geometry matrix
  const viewports = [
    { width: 1920, height: 1080, dpr: 1 },
    { width: 1440, height: 900, dpr: 1 },
    { width: 1440, height: 900, dpr: 2 },
    { width: 1280, height: 800, dpr: 1 },
    { width: 960, height: 640, dpr: 1 },
    { width: 748, height: 900, dpr: 1 },
    { width: 480, height: 844, dpr: 1 },
  ];
  const routes = [
    '/home',
    '/calendar',
    '/pre-production/ideas',
    '/pre-production/production-plan/runway',
    '/channels/distribution',
    '/channels/publishing',
  ];
  const viewportFailures = [];
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.dpr,
      mobile: false,
    });
    for (const route of routes) {
      await goto(route, 280);
      const res = await evalJson(`(() => {
        const overflowX = document.documentElement.scrollWidth - window.innerWidth;
        const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
        const rail = document.querySelector('.studio-rail')?.getBoundingClientRect();
        const overlap = Boolean(
          topbar &&
            rail &&
            rail.top < topbar.bottom - 1 &&
            rail.bottom > topbar.top + 1 &&
            rail.left < topbar.right - 1 &&
            rail.right > topbar.left + 1,
        );
        return { overflowX, overlap };
      })()`);
      if (res.overflowX > 0 || res.overlap) {
        viewportFailures.push({ ...vp, route, ...res });
      }
    }
  }
  recordCheck(
    'Zero horizontal overflow and zero topbar/studio-rail overlap across 7 desktop/HiDPI viewports × 6 routes',
    viewportFailures.length === 0,
    viewportFailures,
  );

  recordCheck('Zero uncaught runtime exceptions', errors.length === 0, errors);
  recordCheck('Zero off-origin network requests (offline bundle)', offOriginRequests.length === 0, {
    count: offOriginRequests.length,
    sample: offOriginRequests.slice(0, 5),
  });

  const passed = checks.filter((c) => c.passed).length;
  const failed = checks.length - passed;
  const report = {
    suite: 'desktop-validation',
    mode,
    nativeTauriPresent: false,
    note: 'No src-tauri/ runtime exists in this checkout; validated static production bundle via Headless Chromium CDP.',
    passed,
    failed,
    total: checks.length,
    idleStats,
    scrollStats: {
      adaptive: scrollCheck.adaptiveScroll,
      budget: scrollCheck.budgetScroll,
    },
    checks,
  };
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ passed, failed, total: checks.length, idleStats }, null, 2));
  if (failed > 0) process.exitCode = 1;
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  try {
    browser.kill();
  } catch {
    /* ignore */
  }
  try {
    server.kill();
  } catch {
    /* ignore */
  }
  await delay(200);
  try {
    fs.rmSync(profileDir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}
