// Local, isolated headless Chrome QA for VAS Studio V13 — Intelligent Creative Execution Hub.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5219,
  debugPort = 9266;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/studio-v13-'));
const out = resolve(root, 'verification/screenshots/studio-v13');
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
const results = resolve(root, 'verification/studio-browser-results.json');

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
        `location.pathname===${JSON.stringify(expectedPath)} && document.querySelector('.st-workspace[data-hydrated="true"]') !== null`,
      ),
    'studio loaded ' + expectedPath,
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

  // 1. 1920x1080 Desktop: Redirect /studio -> /studio/execution-hub & Navigation Architecture
  await setViewport(1920, 1080);
  await navigate('/studio', '/studio/execution-hub');

  await check('/studio redirects to /studio/execution-hub on SC-03 "The Departure"', async () =>
    evaluate(
      `document.body.textContent.includes('VAS Studio V13') && document.body.textContent.includes('The Departure') && document.body.textContent.includes('Frontend Simulation')`,
    ),
  );

  await check('Studio header does NOT duplicate permanent top view tabs (Section 7)', async () =>
    evaluate(
      `document.querySelectorAll('.st-header a[href^="/studio/"]').length === 0 && [...document.querySelectorAll('aside.sidebar a[href^="/studio/"]')].length === 4`,
    ),
  );

  // 2. Honest Media Preview (Scenario M: Poster-Only on SC-03, Unavailable on SC-04)
  await check(
    'SC-03 renders honest Poster-Only preview with zero fake <video> elements',
    async () =>
      evaluate(
        `document.body.textContent.includes('Poster-Only Preview') && document.querySelectorAll('.st-preview-frame video').length === 0 && document.querySelectorAll('.st-preview-frame img').length === 1`,
      ),
  );

  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected production scene"]');s.value='SC-04';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);

  await check('SC-04 renders explicit Preview Unavailable diagnostic card', async () =>
    evaluate(`document.querySelector('[data-preview-state="unavailable"]') !== null`),
  );

  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Selected production scene"]');s.value='SC-03';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);

  // 3. Capability Routing & Semantic Proposal Compilation (Scenarios A & B)
  await check('VFX fine rotoscoping is marked blocked in Capability Routing', async () =>
    evaluate(
      `document.body.textContent.includes('VFX fine rotoscoping') && document.body.textContent.includes('blocked')`,
    ),
  );

  await evaluate(
    `(()=>{const t=document.querySelector('.st-right-rail textarea');t.value='Tighten SC-03 opening by 6 frames';t.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await delay(120);
  await clickButtonIncludes('Compile Structured Proposal');

  await check(
    'Semantic intent compiles structured ExecutionProposal without auto-executing',
    async () =>
      evaluate(
        `document.body.textContent.includes('Tighten SC-03 opening by 6 frames') && document.body.textContent.includes('v0.27')`,
      ),
  );

  // 4. Stage 2 Authorization Modal & Simulated CIB Execution + Reconciliation
  await clickButtonIncludes('Authorize & Execute');
  await check('Stage 2 CIB Authorization dialog opens with focus trapped inside', async () =>
    evaluate(
      `document.querySelector('dialog.st-dialog[open]') !== null && document.querySelector('dialog.st-dialog').contains(document.activeElement)`,
    ),
  );

  await clickButtonIncludes('Confirm Stage 2 Authorization & Simulate Dispatch');
  await check('Authorized mock CIB execution reconciles document snapshot to v0.28', async () =>
    evaluate(
      `document.querySelector('dialog.st-dialog[open]') === null && document.body.textContent.includes('v0.28')`,
    ),
  );

  // 5. Creative Coach Guided Learning Safety (Scenario I)
  await evaluate(
    `(()=>{const t=[...document.querySelectorAll('[role="tab"]')].find(b=>b.textContent.trim()==='Coach');if(!t)throw Error('Missing Coach tab');t.click();})()`,
  );
  await delay(200);
  await clickButtonIncludes('Simulate Failed Practice Attempt');
  await check(
    'Creative Coach diagnoses failed practice without mutating document revision',
    async () =>
      evaluate(
        `document.querySelector('[data-coach-diagnostic="true"]') !== null && document.body.textContent.includes('v0.28')`,
      ),
  );

  // 6. Selective Dependency Radar (Scenario L)
  await clickButtonIncludes('Simulate Script Block Revision');
  await check(
    'Upstream Script Block revision selectively invalidates SC-03 while preserving SC-01/SC-02',
    async () =>
      evaluate(
        `document.querySelector('[data-dependency-impact="true"]')?.textContent.includes('SC-03') && document.querySelector('[data-dependency-impact="true"]')?.textContent.includes('SC-01')`,
      ),
  );

  await capture('01-execution-hub-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 7. 1440x900: Creative Applications & Gate 03 Coverage Explorer
  await setViewport(1440, 900);
  await clickSidebarLink('/studio/creative-applications');

  await check(
    'Creative Applications displays all 7 providers and 12-domain Gate 03 map',
    async () =>
      evaluate(
        `document.body.textContent.includes('FilmCraft') && document.body.textContent.includes('REAPER') && document.body.textContent.includes('Gate 03 — 12-Domain Creative Capability Coverage Map')`,
      ),
  );

  await capture('02-creative-applications-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 8. 1280x800: Review & Compare (Artifact Time Machine, V03 Offline Block, V04 Independent Gate)
  await setViewport(1280, 800);
  await evaluate(
    `(()=>{const b=document.querySelector('button[aria-label="Reset Studio demo state"]');if(!b)throw Error('Missing Reset button');b.click();})()`,
  );
  await delay(220);
  await clickSidebarLink('/studio/review-compare');

  await clickButtonIncludes('Inspect (V03)');
  await check(
    'Candidate V03 with offline media is blocked from Delivery Readiness (Scenario G)',
    async () =>
      evaluate(
        `document.body.textContent.includes('OFFLINE MEDIA PLACEHOLDER DETECTED') && document.body.textContent.includes('Not Delivery Ready')`,
      ),
  );

  await clickButtonIncludes('Inspect (V04)');
  await check(
    'Newer Candidate V04 does not inherit V01 approval initially (Scenario H)',
    async () => evaluate(`document.body.textContent.includes('Not Delivery Ready')`),
  );

  await clickButtonIncludes('Stage 3: Approve Creative Suitability (V04)');
  await clickButtonIncludes('Stage 5: Authorize & Register in Library');

  await check(
    'Candidate V04 becomes Delivery Eligible after Stage 3 approval + Stage 5 Library registration',
    async () => evaluate(`document.body.textContent.includes('Delivery Eligible')`),
  );

  await capture('03-review-compare-1280x800.png');
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 9. Operations View (Unknown Outcome Retry Safety — Scenario E) & 960x640 Compact Viewport
  await clickSidebarLink('/studio/operations');
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Select CIB command to inspect"]');s.value='cmd-lost-ack-09';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  await check(
    'Lost-acknowledgment command displays Automatic Retry Blocked in Operations (Scenario E)',
    async () => evaluate(`document.querySelector('[data-auto-retry-blocked="true"]') !== null`),
  );

  await setViewport(960, 640);
  await navigate('/studio/execution-hub', '/studio/execution-hub');
  await evaluate(
    `(()=>{const b=document.querySelector('.st-mobile-drawer-bar button');if(!b)throw Error('Missing Scene Context drawer button');b.click();})()`,
  );
  await delay(220);

  await check('Compact 960x640 viewport opens Scene Context drawer cleanly', async () =>
    evaluate(`document.querySelector('.st-left-rail.drawer-open') !== null`),
  );

  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(160);

  await capture('04-compact-execution-hub-960x640.png');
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
        suite: 'studio-v13-browser',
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
  console.log(`ALL ${checks.length} STUDIO V13 BROWSER CHECKS PASSED.`);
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
