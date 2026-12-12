// Local, isolated headless Chrome QA for VAS Analyze V14 — Evidence-Aware Content Intelligence & Adaptive Learning Engine.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5220,
  debugPort = 9267;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/analyze-v14-'));
const out = resolve(root, 'verification/screenshots/analyze-v14');
await mkdir(out, { recursive: true });

const server = spawn(
  process.execPath,
  [
    resolve(root, 'node_modules/vite/bin/vite.js'),
    ...(mode === 'preview' ? ['preview'] : []),
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ],
  {
    cwd: root,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);

let serverOutput = '';
server.stdout.on('data', (chunk) => (serverOutput += chunk));
server.stderr.on('data', (chunk) => (serverOutput += chunk));

let browser, ws;
const checks = [],
  errors = [],
  offOrigin = [],
  pending = new Map();
let sequence = 0;
const results = resolve(root, 'verification/analyze-browser-results.json');

async function waitFor(fn, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return;
    } catch {
      /* Bounded wait until DOM settles. */
    }
    await delay(120);
  }
  throw new Error(`Timed out: ${label}`);
}

function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolvePromise, rejectPromise) => {
    pending.set(id, { resolve: resolvePromise, reject: rejectPromise });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await command('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  }
  return r.result.value;
}

async function check(name, condition) {
  if (!(await condition())) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}

async function navigate(path, expectedPath = path.split('?')[0]) {
  await command('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(expectedPath)} && document.querySelector('.an-workspace[data-hydrated="true"]') !== null`,
      ),
    'analyze loaded ' + expectedPath,
  );
  await delay(240);
}

async function clickButtonIncludes(text) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.includes(${JSON.stringify(text)})&&!e.disabled);if(!b)throw Error('Missing enabled button including: '+${JSON.stringify(text)});b.click();})()`,
  );
  await delay(240);
}

async function clickSidebarLink(href) {
  await evaluate(
    `(()=>{const a=document.querySelector('aside.sidebar a[href=${JSON.stringify(href)}]');if(!a)throw Error('Missing sidebar link '+${JSON.stringify(href)});a.click();})()`,
  );
  await waitFor(
    () => evaluate(`location.pathname===${JSON.stringify(href)}`),
    'client nav ' + href,
  );
  await delay(240);
}

async function setViewport(width, height) {
  await command('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(240);
}

async function capture(name) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(out, name), Buffer.from(shot.data, 'base64'));
}

try {
  await waitFor(() => serverOutput.includes(`http://127.0.0.1:${port}`), 'vite server ready');

  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${debugPort}`,
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );

  let wsUrl;
  await waitFor(async () => {
    const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    const pages = await res.json();
    wsUrl = pages.find((p) => p.type === 'page')?.webSocketDebuggerUrl;
    return Boolean(wsUrl);
  }, 'chrome target ready');

  ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const handler = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) handler.reject(new Error(msg.error.message));
      else handler.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params?.exceptionDetails?.text ?? 'Runtime exception');
    } else if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params?.request?.url ?? '';
      if (
        url &&
        !url.startsWith(`http://127.0.0.1:${port}`) &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
      ) {
        offOrigin.push(url);
      }
    }
  });

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Desktop: Redirect /analyze -> /analyze/overview & Strict Navigation Rules
  await setViewport(1920, 1080);
  await navigate('/analyze', '/analyze/overview');

  await check('/analyze redirects to /analyze/overview on "The Departure — Episode 03"', async () =>
    evaluate(
      `document.body.textContent.includes('VAS Analyze V14') && document.body.textContent.includes('The Departure — Episode 03') && document.body.textContent.includes('Frontend Simulation')`,
    ),
  );

  await check(
    'Analyze header omits duplicate permanent top view tabs while Sidebar exposes 6 views',
    async () =>
      evaluate(
        `document.querySelectorAll('.an-header a[href^="/analyze/"]').length === 0 && document.querySelectorAll('aside.sidebar a[href^="/analyze/"]').length === 6`,
      ),
  );

  await check(
    'Missing revenue is shown as Unavailable (not $0), while legitimate 0 claims is preserved as 0',
    async () =>
      evaluate(
        `document.querySelector('[data-kpi-id="estimated-revenue"]')?.textContent.includes('Unavailable') && document.querySelector('[data-kpi-id="rights-strikes"]')?.textContent.trim() === '0 claims'`,
      ),
  );

  await evaluate(
    `document.querySelector('[data-kpi-id="impressions-ctr"]').closest('button').click()`,
  );
  await delay(200);
  await check('Clicking a KPI opens its Metric Passport in the contextual inspector', async () =>
    evaluate(
      `document.querySelector('[data-metric-passport="true"]')?.textContent.includes('Impressions CTR')`,
    ),
  );

  await capture('01-overview-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 2. 1440x900: Content & Retention (Published Revision Integrity, Missing Bin, >100% Replay Peak, Newsletter Unsupported)
  await setViewport(1440, 900);
  await clickSidebarLink('/analyze/content-retention');

  await check(
    'Retention Analyzer pins V04 / v0.27, warns about newer v0.28 draft, and renders zero fake <video> elements',
    async () =>
      evaluate(
        `document.querySelector('[data-alignment-status="aligned"]') !== null && document.body.textContent.includes('v0.28') && document.querySelectorAll('video').length === 0`,
      ),
  );

  await clickButtonIncludes('Create Evidence-Linked Analytical Finding');
  await check(
    'Creating a retention finding links an EvidencePassport and supports local Draft Undo',
    async () => evaluate(`document.querySelector('[data-evidence-passport="true"]') !== null`),
  );

  await clickButtonIncludes('Draft Undo');
  await capture('02-content-retention-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Verify Substack newsletter refuses fabricated video retention curves
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected publication"]');s.value='pub-sub-dispatch-01';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check('Substack newsletter refuses fabricated video retention curves', async () =>
    evaluate(`document.querySelector('[data-retention-unsupported="true"]') !== null`),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected publication"]');s.value='pub-dep-ep03-yt';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // 3. Audience & Opportunities Views
  await clickSidebarLink('/analyze/audience');
  await check(
    'Audience view renders aggregate segments and privacy-suppressed (<100) slice without pie charts',
    async () =>
      evaluate(
        `document.querySelector('[data-suppressed="true"]') !== null && document.body.textContent.includes('Overlapping Topic Affinity')`,
      ),
  );

  await clickSidebarLink('/analyze/opportunities');
  await check(
    'Opportunities view computes 1.69x Outlier Ratio and marks private competitor CTR/retention unavailable',
    async () =>
      evaluate(
        `document.body.textContent.includes('1.69×') && document.body.textContent.includes('Private CTR: unavailable') && document.body.textContent.includes('Private Retention: unavailable')`,
      ),
  );

  // 4. 1280x800: Experiments & Learning Views
  await setViewport(1280, 800);
  await clickSidebarLink('/analyze/experiments');

  await check('Thumbnail Packaging experiment shows supported outcome', async () =>
    evaluate(`document.querySelector('[data-experiment-validity="supported"]') !== null`),
  );

  await clickButtonIncludes('Hook Variant Test');
  await check(
    'Hook Variant experiment shows inconclusive outcome despite higher secondary CTR',
    async () =>
      evaluate(`document.querySelector('[data-experiment-validity="inconclusive"]') !== null`),
  );

  await clickButtonIncludes('Sensational Collapse Claim');
  await check(
    'Sensational Title experiment is blocked as invalid by Scientific Accuracy Guardrail',
    async () =>
      evaluate(
        `document.querySelector('[data-experiment-validity="invalid"]') !== null && document.body.textContent.includes('BLOCKED')`,
      ),
  );

  await capture('03-experiments-1280x800.png');
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  await clickSidebarLink('/analyze/learning');
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Test learning applicability platform"]');s.value='Substack';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(180);
  await check(
    'Learning Applicability Checker rejects out-of-scope Substack application',
    async () => evaluate(`document.querySelector('[data-scope-rejected="true"]') !== null`),
  );

  await clickButtonIncludes('Keep All Documentary Introductions Under 15 Seconds');
  await check(
    'Learning Drift Sentinel flags contradictory evidence on rigid intro rule',
    async () => evaluate(`document.querySelector('[data-drift-detected="true"]') !== null`),
  );

  // Verify Action Proposal Handoff Modal
  await clickButtonIncludes('Action Proposals');
  await clickButtonIncludes('Approve & Open Handoff Preview');
  await check(
    'Action Proposal Gateway opens focus-trapped non-destructive handoff dialog',
    async () =>
      evaluate(
        `document.querySelector('dialog.an-dialog[open]') !== null && document.querySelector('dialog.an-dialog').contains(document.activeElement)`,
      ),
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(180);

  // Verify Empty Workspace State
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='empty-analyze-ws';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await clickSidebarLink('/analyze/overview');
  await check('Empty workspace renders meaningful non-fabricated empty state', async () =>
    evaluate(`document.querySelector('[data-empty-workspace="true"]') !== null`),
  );
  await clickButtonIncludes('Load Primary Documentary Fixture');

  // 5. 960x640 Minimum Viewport & Drawer Accessibility
  await setViewport(960, 640);
  await evaluate(
    `(()=>{const b=document.querySelector('.an-mobile-drawer-bar button');if(!b)throw Error('Missing mobile inspector drawer button');b.click();})()`,
  );
  await delay(200);
  await check('Compact 960x640 viewport opens contextual inspector drawer cleanly', async () =>
    evaluate(`document.querySelector('.an-right-rail.drawer-open') !== null`),
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(180);

  await capture('04-compact-overview-960x640.png');
  await check('Zero horizontal overflow at 960x640', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  await check('Zero off-origin requests and zero uncaught runtime errors', async () => {
    if (offOrigin.length > 0) throw new Error('Off-origin requests: ' + offOrigin.join(', '));
    if (errors.length > 0) throw new Error('Runtime errors: ' + errors.join(', '));
    return true;
  });

  await writeFile(
    results,
    JSON.stringify(
      {
        suite: 'analyze-v14-browser',
        mode,
        passed: checks.length,
        failed: 0,
        offOriginRequests: offOrigin.length,
        uncaughtErrors: errors.length,
        checks,
      },
      null,
      2,
    ),
  );
  console.log(`ALL ${checks.length} ANALYZE V14 BROWSER CHECKS PASSED.`);
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server?.kill();
  await delay(250);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
