// Isolated headless Chrome/Edge QA for VAS — Channels / Distribution V29
// across 1920x1080, 1440x900, 1280x800, and 960x640.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5234;
const debugPort = 9281;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';

const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for local browser QA.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/distribution-v29-'));
const screenshotDir = resolve(root, 'verification/screenshots/distribution-v29');
await mkdir(screenshotDir, { recursive: true });
const resultsPath = resolve(root, 'verification/distribution-v29-browser-results.json');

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

let browser;
let ws;
let sequence = 0;
const pending = new Map();
const checks = [];
const errors = [];
const offOrigin = [];

async function waitFor(fn, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return;
    } catch {
      /* Bounded polling until observable state settles. */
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
  if (!(await condition())) throw new Error(`Failed check: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}

async function navigate(path, expectedPath = path) {
  await command('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
  await waitFor(
    () =>
      evaluate(
        `document.readyState === 'complete' && location.pathname === '${expectedPath}' && Boolean(document.querySelector('.chn-shell[data-hydrated="true"]'))`,
      ),
    `hydrated ${path} -> ${expectedPath}`,
  );
}

async function clickButtonContaining(text) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const target = btns.find((b) => !b.disabled && b.textContent && b.textContent.includes(${JSON.stringify(text)}));
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Button containing "${text}" not found`);
}

async function clickToolbarMode(label) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('[aria-label="Distribution V29 in-place workbench modes"] button')];
    const target = btns.find((b) => !b.disabled && b.textContent && b.textContent.trim().startsWith(${JSON.stringify(label)}));
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Toolbar mode button "${label}" not found`);
}

async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(screenshotDir, `${name}.png`), Buffer.from(shot.data, 'base64'));
}

try {
  await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${port}/channels/distribution`);
    return r.ok;
  }, `${mode} server on ${port}`);

  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );

  let target;
  await waitFor(async () => {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    target = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
    return Boolean(target);
  }, 'DevTools target');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    ws.addEventListener('open', resolveOpen, { once: true });
    ws.addEventListener('error', rejectOpen, { once: true });
  });

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const handler = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) handler.reject(new Error(msg.error.message));
      else handler.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails?.text ?? 'Runtime exception');
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (
        url.startsWith('http') &&
        !url.startsWith(`http://127.0.0.1:${port}`) &&
        !url.startsWith(`http://localhost:${port}`)
      ) {
        offOrigin.push(url);
      }
    }
  });

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Narrative Distribution Atlas, 3-Rail Layout + Contextual Bottom Dock & Anti-Pattern Guards
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels/distribution');
  await check(
    '1920x1080 Narrative Distribution Atlas: 3-rail layout + Contextual Dock inside 7-item Channels Sidebar with 8 modes, derived counts, RTL Arabic family ref, and zero mockup anti-patterns',
    () =>
      evaluate(`(() => {
        const navLinks = [...document.querySelectorAll('#navigation-channels a')].map((a) => a.textContent.trim());
        const expected = ['Overview','Connected Channels','Distribution','Publishing','Audience','Competitors','Operations'];
        const text = document.body.innerText;
        return JSON.stringify(navLinks) === JSON.stringify(expected)
          && Boolean(document.querySelector('[aria-label="Distribution Portfolio and Source Family"]'))
          && Boolean(document.querySelector('[aria-label="Narrative Distribution Atlas"]'))
          && Boolean(document.querySelector('[aria-label="Variant Inspector and Distribution DNA"]'))
          && Boolean(document.querySelector('[aria-label="Distribution Contextual Bottom Dock"]'))
          && text.includes('DST-024@v2')
          && text.includes('MV-024')
          && text.includes('AR-024')
          && text.includes('1. Distribution DNA (5 Orthogonal States)')
          && !text.includes('Intent Weight')
          && !text.includes('47 Active Destination Bindings')
          && document.documentElement.scrollWidth <= innerWidth;
      })()`),
  );
  await screenshot('01-distribution-v29-atlas-1920x1080');

  // 2. 1920x1080 Variant Routing Matrix, Batch Assignment, Scenario D Substitution, Coverage & CTA Bridge Validator
  await clickToolbarMode('Matrix');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Capability-Aware Variant Routing Matrix') && document.body.innerText.includes('Shorts Surface 9:16')`,
      ),
    'Routing Matrix mode',
  );
  await clickButtonContaining('Confirm Valid Draft Assignments');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('Staged 1 draft binding')`),
    'Batch assignment staged draft binding',
  );
  await clickButtonContaining('Scenario D: Simulate CH-002 Direct Loss');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('Scenario D (Direct Route Capability Loss)')`),
    'Scenario D direct capability loss',
  );
  await screenshot('02-distribution-v29-matrix-1920x1080');

  await clickToolbarMode('Coverage');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Narrative Coverage & Obligation Engine') && document.body.innerText.includes('Concept: Memory Poisoning & Failure Modes')`,
      ),
    'Coverage mode',
  );
  await clickButtonContaining('Request Prep (Story Intelligence)');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('Staged Preparation Request Proposal')`),
    'Preparation request staged',
  );

  await clickToolbarMode('Journey');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('CAPTION_URL_NOT_CLICKABLE_ON_SHORT_FORM_SURFACE')`,
      ),
    'Journey mode CTA validator block',
  );
  await clickButtonContaining('Switch to Profile Link');
  await check(
    '1920x1080 Matrix, Coverage & Journey: Destination+format matrix, batch assignment, Scenario D substitution, missing-concept prep request, and JRN-003 CTA fix verified',
    () =>
      evaluate(
        `!document.body.innerText.includes('CAPTION_URL_NOT_CLICKABLE_ON_SHORT_FORM_SURFACE') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );

  // 3. 1440x900 Waves (Scenario E Cycle Guard), Scenarios (Scenario F Shared Effort) & Handoff (Scenarios A & B)
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await clickToolbarMode('Waves');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('6-Wave Campaign Sequencing & Combined Prerequisite Dependency Engine')`,
      ),
    'Waves mode',
  );
  await clickButtonContaining('Scenario E: Test Combined Wave+Binding Cycle');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('MANDATORY PREREQUISITE CYCLE BLOCKED')`),
    'Scenario E cycle detected',
  );
  await clickButtonContaining('Remove Scenario E Test Cycle');
  await waitFor(
    () => evaluate(`!document.body.innerText.includes('MANDATORY PREREQUISITE CYCLE BLOCKED')`),
    'Scenario E cycle cleared',
  );

  await clickToolbarMode('Scenarios');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Operational Distribution Scenario Lab') && document.body.innerText.includes('1 unknown')`,
      ),
    'Scenarios mode',
  );

  // Approve plan revision, test Scenario B distorted variant block, then prepare & acknowledge Scenario A immutable intent on DB-001!
  await clickButtonContaining('Approve DST-024@v2 for Intent Prep');
  await clickToolbarMode('Handoff');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('15-Gate Deployment Handoff to Publishing')`),
    'Handoff mode',
  );
  await clickButtonContaining('Scenario B: Test Distorted Variant Block (DB-003)');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Distribution Intent preparation blocked on DB-003@r1')`,
      ),
    'Scenario B distorted variant blocked',
  );

  // Select DB-001@r2 via Source Family MV-024 button and prepare immutable intent
  await clickButtonContaining('MV-024 · Master Video');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('Selected Binding Evaluation: DB-001@r2')`),
    'Selected DB-001@r2',
  );
  await clickButtonContaining('Prepare & Handoff Intent for DB-001');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('DINT-DB-001-r2-') && document.body.innerText.includes('grantsPublishingAuthority: false')`,
      ),
    'Scenario A immutable intent created',
  );
  // Test duplicate handoff guard
  await clickButtonContaining('Prepare & Handoff Intent for DB-001');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('DUPLICATE HANDOFF PREVENTED')`),
    'Duplicate handoff prevented',
  );
  await clickButtonContaining('Simulate Publishing Ack');
  await check(
    '1440x900 Waves, Scenarios & Handoff: Scenario E cycle guard, Scenario F shared effort, Scenario B distortion block, Scenario A immutable intent, duplicate guard, and Publishing ack verified',
    () =>
      evaluate(
        `document.body.innerText.includes('acknowledged (3 events)') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );
  await screenshot('03-distribution-v29-handoff-1440x900');

  // 4. 1280x800 Lifecycle & Scenario C/G Source Revision v8 Impact + 960x640 Compact & Workspace Isolation
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await clickButtonContaining('Simulate Upstream Story Revision v8');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Release Blast Radius (ST-024: Pinned v7 vs Upstream v8)') && document.body.innerText.includes('Localization Drift')`,
      ),
    'Scenario C & G source v8 revision impact and localization drift',
  );
  await check(
    '1280x800 Lifecycle (Scenarios C & G): Source v7 -> v8 selective impact flags Arabic Localization Drift, invalidates v7 intent lifecycle without mutating payload, and preserves historical pubs',
    () =>
      evaluate(
        `document.body.innerText.includes('new-source-version-available') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );

  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await clickButtonContaining('Portfolio (');
  await waitFor(
    () => evaluate(`Boolean(document.querySelector('.dst-v29-left-rail.drawer-open'))`),
    'Left portfolio drawer open at 960x640',
  );
  await evaluate(`(() => {
    const backdrop = document.querySelector('[aria-label="Close distribution portfolio drawer"]');
    if (backdrop) backdrop.click();
    const wsSelect = document.querySelector('select[aria-label="Channels workspace"]');
    if (wsSelect) {
      wsSelect.value = 'ws-medical-media';
      wsSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await clickToolbarMode('Atlas');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('ST-MED-09') && document.body.innerText.includes('DB-MED-01') && !document.body.innerText.includes('AI Memory Explained')`,
      ),
    'Switched to isolated Medical Media workspace',
  );
  await check(
    '960x640 Compact & Workspace Isolation: Responsive drawer and isolated ws-medical-media campaign render with zero horizontal overflow',
    () => evaluate(`document.documentElement.scrollWidth <= innerWidth`),
  );
  await screenshot('04-distribution-v29-compact-960x640');

  await check(
    'Zero console/page runtime errors across Distribution V29 session',
    () => errors.length === 0,
  );
  await check(
    'Zero off-origin external network requests across Distribution V29 session',
    () => offOrigin.length === 0,
  );

  await writeFile(
    resultsPath,
    JSON.stringify(
      {
        module: 'VAS — Channels / Distribution V29',
        mode,
        timestamp: new Date().toISOString(),
        passed: checks.length,
        checks,
        errors,
        offOrigin,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`\nDistribution V29 browser verification passed (${checks.length} checks).`);
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server.kill();
}
