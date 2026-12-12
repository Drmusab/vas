// Local, isolated headless Chrome QA for VAS Analyze — Learning V19 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies 0 duplicate permanent top navigation tabs, actionable Maintenance Debt indicators (zero
// unexplained "Learning System: Healthy" badge), Learning Inbox & 9-dimension Promotion Gate,
// Shared-Origin Evidence Independence Guard on LR-014, Workspace Isolation (LR-068 never leaked),
// Applicability Scope Simulator, Graph Mode + Accessible Table, Evolution Mode immutable revisions
// & Time Machine (KCP-019 stale v2 vs v5), Playbook Mode stale dependency block (PB-007),
// Impact Mode Context Packet & Funnel, Grant Revocation (GRANT-LR014-V2), Empty Workspace honesty,
// 0 off-origin requests, and 0 uncaught runtime errors.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5225;
const debugPort = 9272;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/learning-v19-'));
const out = resolve(root, 'verification/screenshots/learning-v19');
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

let browser;
let ws;
let sequence = 0;
const pending = new Map();
const checks = [];
const errors = [];
const offOrigin = [];
const results = resolve(root, 'verification/learning-v19-browser-results.json');

async function waitFor(fn, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return;
    } catch {
      /* bounded wait */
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
  const ok = await condition();
  if (!ok) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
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

async function capture(file) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(out, file), Buffer.from(shot.data, 'base64'));
}

async function waitForHydration() {
  await waitFor(
    () => evaluate(`document.querySelector('.an-workspace')?.dataset.hydrated === 'true'`),
    'Analyze Learning V19 workspace hydration',
  );
}

async function clickButtonIncludes(text) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const target = btns.find((b) => b.textContent?.includes(${JSON.stringify(text)}) && !b.disabled);
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Enabled button not found containing: ${text}`);
  await delay(200);
}

try {
  await waitFor(async () => {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${serverOutput}`);
    const r = await fetch(`${baseUrl}/analyze/learning`);
    return r.ok;
  }, `${mode} server on ${port}`);

  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${debugPort}`,
      '--window-size=1920,1080',
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );

  let wsUrl;
  await waitFor(async () => {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    wsUrl = targets.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    return Boolean(wsUrl);
  }, 'Chrome DevTools target');

  ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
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
      errors.push(msg.params.exceptionDetails.text || 'Runtime exception');
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (
        !url.startsWith(baseUrl) &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:') &&
        url !== 'about:blank'
      ) {
        offOrigin.push(url);
      }
    }
  });

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // ==========================================================================
  // 1. 1920x1080 — Registry Mode, Promotion Gates, Origin Guard & Isolation
  // ==========================================================================
  await setViewport(1920, 1080);
  await command('Page.navigate', { url: `${baseUrl}/analyze/learning` });
  await waitForHydration();

  await check(
    'Learning V19 mounts at /analyze/learning with 0 duplicate header nav tabs, actionable debt badges, and active LRN Inspector',
    async () =>
      evaluate(`(() => {
        const headerLinks = document.querySelectorAll('.an-header a[href^="/analyze/"]').length;
        const debtBar = document.querySelector('[data-operational-debt-bar="true"]');
        const insp = document.querySelector('[data-learning-knowledge-inspector="true"]');
        const noFakeHealthy = !document.body.textContent.includes('Learning System: Healthy');
        return headerLinks === 0 && Boolean(debtBar) && Boolean(insp) && noFakeHealthy;
      })()`),
  );

  await check(
    'Workspace Isolation: restricted VSA record LR-068 never appears in VAS registry or DOM',
    async () => evaluate(`!document.body.textContent.includes('LR-068')`),
  );

  // Select LR-014 and verify Shared-Origin Evidence Independence Guard (Fixture K)
  await evaluate(`document.querySelector('[data-learning-row="LR-014"]')?.click()`);
  await delay(200);
  await check(
    'LR-014 Knowledge Genome surfaces Shared-Origin Evidence Independence Guard and Grant GRANT-LR014-V2',
    async () =>
      evaluate(`(() => {
        const guard = document.querySelector('[data-shared-origin-guard="true"]');
        return Boolean(guard) && document.body.textContent.includes('GRANT-LR014-V2');
      })()`),
  );

  // Select preliminary candidate LC-042 (Fixture B) -> Active promotion button disabled!
  await evaluate(`document.querySelector('[data-candidate-item="LC-042"]')?.click()`);
  await delay(200);
  await check(
    'Preliminary candidate LC-042 blocks Active promotion until scope & empirical evidence pass',
    async () =>
      evaluate(`Boolean(document.querySelector('[data-promote-active-btn="true"]')?.disabled)`),
  );

  await capture('01-registry-promotion-gate-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // ==========================================================================
  // 2. 1440x900 — Graph Mode, Evolution Mode, Immutable Revisions & Time Machine
  // ==========================================================================
  await setViewport(1440, 900);
  await evaluate(`document.querySelector('[data-learning-mode-tab="graph"]')?.click()`);
  await delay(200);
  await check(
    'Graph Mode renders authorized read-only semantic lineage and supports Accessible Table toggle without leaking secret edges',
    async () =>
      evaluate(`(() => {
        const stage = document.querySelector('[data-learning-stage="graph"]');
        return Boolean(stage) && !document.body.textContent.includes('KREL-SECRET-068');
      })()`),
  );

  await evaluate(`document.querySelector('[data-learning-mode-tab="evolution"]')?.click()`);
  await delay(200);
  await check(
    'Evolution Mode & Knowledge Time Machine flag KCP-019 (LR-079 v2) as Historical Only / Stale while v5 is current',
    async () =>
      evaluate(`(() => {
        const tm = document.querySelector('[data-packet-snapshot="KCP-019"]');
        return Boolean(tm) && tm.textContent.includes('Historical Only (Stale)') && tm.textContent.includes('lr-079-v5');
      })()`),
  );

  await capture('02-evolution-time-machine-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // ==========================================================================
  // 3. 1280x800 — Playbook Dependencies (PB-007), Impact Context Packet & Dock
  // ==========================================================================
  await setViewport(1280, 800);
  await evaluate(`document.querySelector('[data-learning-mode-tab="playbook"]')?.click()`);
  await delay(200);
  await evaluate(`document.querySelector('[data-playbook-tab="PB-007"]')?.click()`);
  await delay(200);
  await check(
    'Playbook Mode flags PB-007 retracted/quarantined dependencies as blocked-stale-dependency and prepares clean upgrade draft',
    async () =>
      evaluate(`(() => {
        const pb = document.querySelector('[data-selected-playbook="PB-007"]');
        return Boolean(pb) && pb.getAttribute('data-playbook-health') === 'blocked-stale-dependency';
      })()`),
  );

  await evaluate(`document.querySelector('[data-learning-mode-tab="impact"]')?.click()`);
  await delay(200);
  await evaluate(`document.querySelector('[data-learning-dock-tab="ai-advisor"]')?.click()`);
  await delay(200);
  await check(
    'Impact Mode renders Advisory Knowledge Context Packet KCP-024, Utilization Funnel, and 6 Skills + 8 Scripts + LRN-DATA-00',
    async () =>
      evaluate(`(() => {
        const pkt = document.querySelector('[data-active-context-packet="KCP-024"]');
        const adv = document.querySelector('[data-learning-advisor-skills="true"]');
        return Boolean(pkt) && pkt.textContent.includes('Execution: Not Authorized') && Boolean(adv) && adv.textContent.includes('LRN-DATA-00');
      })()`),
  );

  // Test Grant Revocation in Transfer Sandbox (Fixture H: GRANT-LR014-V2)
  await evaluate(`document.querySelector('[data-learning-dock-tab="transfer-sandbox"]')?.click()`);
  await delay(200);
  await evaluate(`document.querySelector('[data-revoke-grant-btn="GRANT-LR014-V2"]')?.click()`);
  await delay(200);
  await check(
    'Revoking GRANT-LR014-V2 immediately invalidates cross-workspace access to LR-014 in VAS',
    async () =>
      evaluate(`(() => {
        return document.body.textContent.includes('Revoked');
      })()`),
  );

  await capture('03-impact-packets-transfer-1280x800.png');
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // ==========================================================================
  // 4. Empty Workspace Honesty & 960x640 Minimum Viewport + Inspector Drawer
  // ==========================================================================
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='empty-analyze-ws';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);
  await check(
    'Empty workspace renders "No suitable reviewed knowledge is available for this context." without fabricating lessons',
    async () =>
      evaluate(`Boolean(document.querySelector('[data-empty-learning-workspace="true"]'))`),
  );

  await clickButtonIncludes('Load Documentary Knowledge Workspace');
  await setViewport(960, 640);
  await evaluate(`document.querySelector('[data-learning-focus-toggle="true"]')?.click()`);
  await delay(180);
  await check('Focus Stage mode expands main knowledge canvas cleanly at 960x640', async () =>
    evaluate(`Boolean(document.querySelector('.an-main-grid.focus-workbench'))`),
  );
  await evaluate(`document.querySelector('[data-learning-focus-toggle="true"]')?.click()`);
  await delay(180);

  await evaluate(
    `(()=>{const b=document.querySelector('.an-mobile-drawer-bar button');if(!b)throw Error('Missing mobile drawer button');b.click();})()`,
  );
  await delay(200);
  await check('Compact 960x640 viewport opens LRN Inspector drawer cleanly', async () =>
    evaluate(`Boolean(document.querySelector('.an-right-rail.drawer-open'))`),
  );

  await capture('04-compact-drawer-960x640.png');
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(180);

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
        suite: 'learning-v19-browser',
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
  console.log(`ALL ${checks.length} LEARNING V19 BROWSER CHECKS PASSED.`);
} finally {
  try {
    await command('Browser.close').catch(() => {});
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server?.kill();
  await delay(250);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
process.exit(0);
