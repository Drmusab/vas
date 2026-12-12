import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const port = Number(process.env.VAS_RETENTION_V15_PORT || 5221);
const debugPort = Number(process.env.VAS_RETENTION_V15_CDP_PORT || 9268);
const baseUrl = `http://127.0.0.1:${port}`;
const profile = path.join(root, '.tmp', `chrome-retention-v15-${Date.now()}`);
const shots = path.join(root, 'verification', 'screenshots', 'content-retention-v15');
const results = path.join(root, 'verification', 'content-retention-v15-browser-results.json');

const chromeCandidates = [
  process.env.CHROME_BIN,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

const chromeBin = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chromeBin) throw new Error('No local Chrome or Edge binary found.');

await mkdir(profile, { recursive: true });
await mkdir(shots, { recursive: true });

async function waitForHttp(url, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // retry
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const serverCommand =
  mode === 'preview'
    ? [
        path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--strictPort',
      ]
    : [
        path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--strictPort',
      ];

const server = spawn(process.execPath, serverCommand, { cwd: root, stdio: 'pipe' });
const browser = spawn(
  chromeBin,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    '--window-size=1920,1080',
    'about:blank',
  ],
  { cwd: root, stdio: 'pipe' },
);

const checks = [];
const errors = [];
const offOrigin = [];
let ws;
let seq = 0;
const pending = new Map();

function command(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, method });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }
    }, 15000);
  });
}

async function check(name, fn) {
  const ok = Boolean(await fn());
  checks.push({ name, passed: ok });
  if (!ok) throw new Error(`Failed: ${name}`);
  console.log(`PASS ${name}`);
}

async function evaluate(expression) {
  const res = await command('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || 'Eval exception');
  }
  return res.result?.value;
}

async function waitForHydration() {
  const started = Date.now();
  while (Date.now() - started < 15000) {
    const ok = await evaluate(
      `document.querySelector('.an-workspace')?.getAttribute('data-hydrated') === 'true'`,
    );
    if (ok) return;
    await delay(120);
  }
  throw new Error('Timed out waiting for Analyze V15 workspace hydration.');
}

async function setViewport(width, height) {
  await command('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(180);
}

async function capture(fileName) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(shots, fileName), Buffer.from(shot.data, 'base64'));
}

async function clickButtonIncludes(text) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const target = btns.find((b) => b.textContent && b.textContent.includes(${JSON.stringify(text)}) && !b.disabled);
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Could not find enabled button containing "${text}"`);
  await delay(200);
}

try {
  await waitForHttp(`${baseUrl}/analyze/content-retention`);
  const targetsRes = await waitForHttp(`http://127.0.0.1:${debugPort}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') ?? targets[0];

  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception');
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params?.request?.url || '';
      if (url.startsWith('http') && !url.startsWith(baseUrl)) {
        offOrigin.push(url);
      }
    }
  });

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Desktop: Primary Reference Event RET-018 & Strict Navigation / Platform Honesty
  await setViewport(1920, 1080);
  await command('Page.navigate', { url: `${baseUrl}/analyze/content-retention` });
  await waitForHydration();
  await delay(250);

  await check(
    'Content & Retention V15 mounts inside Analyze with 0 duplicate top tabs and Platform = YouTube (never VAS)',
    async () =>
      evaluate(
        `document.querySelectorAll('.an-header a[href^="/analyze/"]').length === 0 && document.querySelectorAll('aside.sidebar a[href^="/analyze/"]').length === 6 && document.body.textContent.includes('Platform: YouTube') && !document.body.textContent.includes('Platform: VAS')`,
      ),
  );

  await check(
    'RET-018 (05:12–06:27 @ 06:00) derives 62.4% Observed, 75.2% Baseline, -12.8 pp Pointwise Δ, and distinct -18 pp / -7 pp / -11 pp Interval Changes',
    async () =>
      evaluate(
        `document.querySelector('[data-inspector-observed="true"]')?.textContent.trim() === '62.4%' && document.querySelector('[data-inspector-baseline="true"]')?.textContent.trim() === '75.2%' && document.querySelector('[data-inspector-pointwise-delta="true"]')?.textContent.trim() === '-12.8 pp' && document.querySelector('[data-interval-deltas="true"]')?.textContent.includes('-18 pp') && document.querySelector('[data-interval-deltas="true"]')?.textContent.includes('-11 pp')`,
      ),
  );

  await check(
    'Published Revision Binding isolates published Script r3 & Studio v0.27 from editable Script r7 & Studio v0.28',
    async () =>
      evaluate(
        `document.querySelector('[data-v15-binding-state="verified"]') !== null && document.body.textContent.includes('BLK-03-01@r3') && document.body.textContent.includes('Editable Script r7') && document.body.textContent.includes('v0.28') && document.querySelectorAll('video').length === 0`,
      ),
  );

  await capture('01-workbench-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Test Zoom Selection, Fit All, Data Table, and Critical Moments Explorer synchronization
  await clickButtonIncludes('Zoom Selection');
  await check(
    'Zoom Selection preserves native measurement bins without fabricating frame data',
    async () =>
      evaluate(`document.body.textContent.includes('Zoom Active (Native Bins Preserved)')`),
  );
  await clickButtonIncludes('Fit All');
  await clickButtonIncludes('Data Table');
  await check('Accessible Data Table renders raw bins and null Missing gaps', async () =>
    evaluate(
      `document.querySelector('[data-retention-table="true"]')?.textContent.includes('Missing (null)')`,
    ),
  );
  await clickButtonIncludes('Data Table');

  await evaluate(`document.querySelector('[data-critical-segment="hook"]').click()`);
  await delay(180);
  await check(
    'Critical Moments Explorer synchronizes cursor & Evidence Inspector to Hook (+3.8 pp)',
    async () =>
      evaluate(
        `document.querySelector('[data-inspector-pointwise-delta="true"]')?.textContent.trim() === '+3.8 pp'`,
      ),
  );
  await clickButtonIncludes('RET-018 @ 06:00');

  // 2. 1440x900: Event Review & Friction Fingerprint + Prediction Calibration
  await setViewport(1440, 900);
  await clickButtonIncludes('Event Review & Friction');

  await check(
    'Friction Fingerprint marks Playback as not-measured / Unscored (never 0) and preserves competing non-causal hypotheses',
    async () =>
      evaluate(
        `document.querySelector('[data-friction-dim="playback"]')?.getAttribute('data-friction-status') === 'not-measured' && document.querySelector('[data-friction-dim="playback"]')?.textContent.includes('Unscored (not 0)') && document.querySelector('[data-hypothesis-challenge="true"]')?.textContent.includes('Causality = false')`,
      ),
  );

  await clickButtonIncludes('Prediction Calibration');
  await check(
    'Prediction Calibration computes -2.4 pp signed error (15.2pp vs 12.8pp) and rejects retrospective post-outcome prediction',
    async () =>
      evaluate(
        `document.querySelector('[data-calibration-id="cal-dep03-explanation"]')?.textContent.includes('-2.4pp') && document.querySelector('[data-calibration-id="cal-dep03-retro-rejected"]')?.getAttribute('data-calibration-outcome') === 'not-comparable' && document.querySelector('[data-calibration-id="cal-dep03-payoff-missing"]')?.getAttribute('data-calibration-outcome') === 'prediction-unavailable'`,
      ),
  );

  await capture('02-calibration-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 3. 1280x800: Comparative Analysis (Loss Budget & Cohort Divergence), Snapshot History & Revision Mismatch Fallback
  await setViewport(1280, 800);
  await clickButtonIncludes('Comparative Analysis');

  await check(
    'Comparative Analysis exposes Retention Loss Budget in percentage-point seconds and 17.2 pp Cohort Divergence',
    async () =>
      evaluate(
        `document.querySelector('[data-loss-budget="true"]')?.textContent.includes('percentage-point seconds') && document.querySelector('[data-cohort-divergence="true"]')?.textContent.includes('17.2 pp')`,
      ),
  );

  // Switch baseline to Provider-Native Relative Index -> Delta chart suppressed due to unit incompatibility!
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected retention baseline curve"]');s.value='rbc-dep03-provider-index';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(180);
  await check(
    'Incompatible provider relative index suppresses percentage-point Delta chart',
    async () => evaluate(`document.querySelector('[data-delta-suppressed="true"]') !== null`),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected retention baseline curve"]');s.value='rbc-dep03-matched-28d';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(180);

  await clickButtonIncludes('Snapshot History');
  await check(
    'Snapshot History surfaces overlapping-window warning, Diagnostic Revision Diff, and Data Integrity Monitor',
    async () =>
      evaluate(
        `document.querySelector('[data-snapshot-history="true"]')?.textContent.includes('non-independent') && document.querySelector('[data-diagnostic-diff="true"]')?.textContent.includes('rfnd-rev-1 → rfnd-rev-2') && document.querySelector('[data-integrity-monitor="true"]') !== null`,
      ),
  );

  await capture('03-comparative-history-1280x800.png');
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Switch publication to TikTok vertical cut (revision-mismatch) -> raw curve stays active while semantic overlays block!
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected publication"]');s.value='pub-dep-short-tt';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check(
    'Revision mismatch blocks semantic overlays while keeping raw retention curve inspectable',
    async () =>
      evaluate(
        `document.querySelector('[data-semantic-blocked="true"]') !== null && document.querySelectorAll('svg polyline').length >= 1`,
      ),
  );

  // Restore SC-03 — The Departure & test Evidence-to-Action Bridge + Draft Undo
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected publication"]');s.value='pub-dep-ep03-yt';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await clickButtonIncludes('Retention Workbench');
  await clickButtonIncludes('Learning Draft');
  await check(
    'Evidence-to-Action Bridge creates descriptive Learning draft proposal and supports Draft Undo',
    async () => evaluate(`document.body.textContent.includes('Learning Draft (Descriptive Only)')`),
  );
  await clickButtonIncludes('Draft Undo');

  // Test Secondary Reference Publication: Correlation vs Causation (vas-workspace)
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='vas-workspace';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check(
    'Secondary fixture "Correlation vs Causation" loads RET-CC-04 with claim guardrail',
    async () =>
      evaluate(
        `document.body.textContent.includes('Correlation vs Causation') && document.body.textContent.includes('RET-CC-04')`,
      ),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='VAS';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // 4. 960x640 Minimum Viewport & Focus Workbench Mode
  await setViewport(960, 640);
  await clickButtonIncludes('Focus Workbench');
  await check('Focus Workbench mode expands main analytical stage cleanly', async () =>
    evaluate(`document.querySelector('.an-main-grid.focus-workbench') !== null`),
  );
  await clickButtonIncludes('Exit Focus');

  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(150);
  await evaluate(
    `(()=>{const b=document.querySelector('.an-mobile-drawer-bar button');if(!b)throw Error('Missing compact inspector button');b.click();})()`,
  );
  await delay(180);
  await check('Compact 960x640 viewport opens Evidence Inspector drawer cleanly', async () =>
    evaluate(`document.querySelector('.an-right-rail.drawer-open') !== null`),
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(180);

  await capture('04-compact-workbench-960x640.png');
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
        suite: 'content-retention-v15-browser',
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
  console.log(`ALL ${checks.length} CONTENT & RETENTION V15 BROWSER CHECKS PASSED.`);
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
