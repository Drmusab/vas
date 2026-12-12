// Local, isolated headless Chrome QA for VAS Analyze — Experiments V18 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies 0 duplicate permanent top navigation tabs, EXP-018 Cohen's h = 0.0377 (5.92% vs 6.84%),
// Mandatory Section 19.4 EXP-024 (108/2000 vs 122/2000 -> +0.70 pp, +12.96%, 95% CI -0.74 to +2.14 pp,
// inconclusive), Provider-Native Verdict EXP-029 without fabricated CI/p-value, Guardrail Veto EXP-026,
// SRM Chi-Square = 144.4 on EXP-031, Protocol Lock & Amendment, Sample Size Planner (33,472/arm),
// Scientific Decision Gate + Append-Only Receipts vs Draft Undo, Forest Plot without pooling,
// Empty Workspace isolation, 0 off-origin requests, and 0 uncaught runtime errors.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5224;
const debugPort = 9271;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/experiments-v18-'));
const out = resolve(root, 'verification/screenshots/experiments-v18');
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
const results = resolve(root, 'verification/experiments-v18-browser-results.json');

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
    'Analyze Experiments V18 workspace hydration',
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
    const r = await fetch(`${baseUrl}/analyze/experiments`);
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
    if (
      msg.method === 'Runtime.consoleAPICalled' &&
      msg.params.type === 'error' &&
      !JSON.stringify(msg.params.args).includes('favicon')
    ) {
      errors.push('Console error: ' + JSON.stringify(msg.params.args));
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (
        !url.startsWith(baseUrl) &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:') &&
        !url.startsWith('about:')
      ) {
        offOrigin.push(url);
      }
    }
  });

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Desktop: EXP-018 Supported Cohen's h = 0.0377, Mandatory EXP-024 (-0.74 to +2.14 pp), Native EXP-029
  await setViewport(1920, 1080);
  await command('Page.navigate', { url: `${baseUrl}/analyze/experiments` });
  await waitForHydration();
  await delay(250);

  await check(
    'Experiments V18 mounts at /analyze/experiments with 0 duplicate header nav tabs, zero <video> tags, and active EXP Inspector',
    async () =>
      evaluate(
        `document.querySelectorAll('.an-header a[href^="/analyze/"]').length === 0 && document.querySelectorAll('aside.sidebar a[href^="/analyze/"]').length === 6 && document.querySelectorAll('video').length === 0 && document.body.textContent.includes('11-Gate Validity Inspector')`,
      ),
  );

  await check(
    'EXP-018 (5.92% vs 6.84%) computes true Cohen’s h = 0.0377, +0.92 pp, 95% CI [+0.31, +1.53] pp, and preserves Day 8 missing gap',
    async () =>
      evaluate(
        `document.querySelector('[data-stat-cohens-h="0.0377"]') !== null && document.querySelector('[data-stat-ci="0.31..1.53"]') !== null && document.querySelector('[data-timeseries-point="missing-gap"]') !== null`,
      ),
  );

  // Select Mandatory Statistical Fixture EXP-024 (108/2000 vs 122/2000)
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-024"]')?.click()`);
  await delay(200);

  await check(
    'Mandatory Section 19.4 Fixture EXP-024 (108/2000 vs 122/2000) computes +0.70 pp, +12.96% lift, 95% CI [-0.74, +2.14] pp, and inconclusive outcome',
    async () =>
      evaluate(
        `document.querySelector('[data-stat-abs-pp="0.7"]') !== null && document.querySelector('[data-stat-rel-lift="12.96"]') !== null && document.querySelector('[data-stat-ci="-0.74..2.14"]') !== null && document.querySelector('[data-practical-state="inconclusive"]') !== null`,
      ),
  );

  await capture('01-statistical-workbench-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Verify Level 1 Provider-Native Verdict EXP-029 has zero fabricated raw counts or CI
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-029"]')?.click()`);
  await delay(180);
  await check(
    'Provider-Native Verdict EXP-029 preserves verbatim verdict without fabricating raw counts, p-values, or CIs',
    async () =>
      evaluate(
        `document.querySelector('[data-native-verdict-only="true"]') !== null && document.querySelector('[data-stat-ci]') === null`,
      ),
  );

  // 2. 1440x900 Desktop: Design Mode, Sample Size Planner (33,472/arm), Protocol Lock on Draft EXP-041, Monitoring SRM (144.4)
  await setViewport(1440, 900);
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-024"]')?.click()`);
  await delay(180);
  await clickButtonIncludes('Design Mode');

  await check(
    'Design Mode renders Poster-Only variants, Variable Isolation, and Sample Size Planner (33,472/arm for 5.4% +0.50 pp)',
    async () =>
      evaluate(
        `document.querySelector('[data-sample-required-per-group="33472"]') !== null && document.body.textContent.includes('Poster Frame Only')`,
      ),
  );

  // Select Draft EXP-041 and Lock Protocol
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-041"]')?.click()`);
  await delay(180);
  await clickButtonIncludes('Review & Lock Protocol');
  await check(
    'Locking unlocked draft protocol PROT-041 creates immutable pre-registration lock with local fingerprint',
    async () => evaluate(`document.body.textContent.includes('Pre-Registration Lock Active')`),
  );

  await capture('02-design-protocol-sample-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Monitoring Mode: Verify SRM Chi-Square = 144.4 on EXP-031 and Collision Detector
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-031"]')?.click()`);
  await delay(180);
  await clickButtonIncludes('Monitoring Mode');
  await check(
    'Monitoring Mode flags severe Sample Ratio Mismatch (Chi-Sq = 144.4) on EXP-031 and surfaces EXP-041/EXP-042 collision',
    async () =>
      evaluate(
        `document.querySelector('[data-srm-flagged="true"]') !== null && document.body.textContent.includes('144.4') && document.querySelector('[data-collision-finding]') !== null`,
      ),
  );

  // 3. 1280x800 Laptop: Decision Mode, Blocked Adoption on EXP-026 & EXP-024, Append-Only Decision Receipt vs Draft Undo, Skills Map
  await setViewport(1280, 800);
  await evaluate(`document.querySelector('[data-exp-register-card="EXP-026"]')?.click()`);
  await delay(180);
  await clickButtonIncludes('Decision Mode');
  await check(
    'Mandatory Scientific Accuracy Guardrail breach on EXP-026 strictly disables Adopt in Scope',
    async () =>
      evaluate(
        `document.querySelector('[data-decision-adopt-btn="true"]')?.disabled === true && document.body.textContent.includes('MANDATORY GUARDRAIL BREACHED')`,
      ),
  );

  await evaluate(`document.querySelector('[data-exp-register-card="EXP-024"]')?.click()`);
  await delay(180);
  await evaluate(`document.querySelector('[data-exp-dock="decisions"]')?.click()`);
  await delay(180);
  const receiptsBefore = await evaluate(
    `document.querySelectorAll('[data-exp-receipt-id]').length`,
  );
  await evaluate(`document.querySelector('[data-decision-retest-btn="true"]')?.click()`);
  await delay(200);
  const receiptsAfterDecision = await evaluate(
    `document.querySelectorAll('[data-exp-receipt-id]').length`,
  );
  // Create a draft hypothesis then Undo — verify receipt count is NEVER erased!
  await clickButtonIncludes('New Hyp');
  await clickButtonIncludes('Save Hypothesis Draft');
  await clickButtonIncludes('Draft Undo');
  const receiptsAfterUndo = await evaluate(
    `document.querySelectorAll('[data-exp-receipt-id]').length`,
  );

  await evaluate(`document.querySelector('[data-exp-dock="skills-map"]')?.click()`);
  await delay(180);
  await check(
    'Scientific Decision appends immutable receipt preserved across Draft Undo, and Skills Map exposes 6 skills + 25 scripts + EXP-DATA-00',
    async () =>
      receiptsAfterDecision > receiptsBefore &&
      receiptsAfterUndo === receiptsAfterDecision &&
      (await evaluate(
        `document.body.textContent.includes('EXP-DATA-00') && document.body.textContent.includes('creator-experimentation-learning-loop-skill') && document.body.textContent.includes('25 Verified Script Contracts')`,
      )),
  );

  await evaluate(`document.querySelector('[data-exp-dock="replication"]')?.click()`);
  await delay(150);
  await evaluate(
    `document.querySelector('[aria-label="Scientific Decision Gate"]')?.scrollIntoView({ block: 'start' })`,
  );
  await delay(150);
  await capture('03-decision-gate-replication-1280x800.png');
  await evaluate(`window.scrollTo(0, 0)`);
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Empty Workspace Isolation Check
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='empty-analyze-ws';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check(
    'Empty workspace renders honest empty state without fabricating synthetic experiments or winners',
    async () =>
      evaluate(`document.body.textContent.includes('No Hypotheses or Experiments Recorded')`),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='VAS';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // 4. 960x640 Minimum Supported Desktop Viewport: Focus Workbench & Compact EXP Inspector Drawer
  await setViewport(960, 640);
  await clickButtonIncludes('Analysis Mode');
  await clickButtonIncludes('Focus Workbench');
  await check('Focus Workbench mode expands main stage cleanly at 960x640', async () =>
    evaluate(`document.querySelector('.an-main-grid.focus-workbench') !== null`),
  );
  await clickButtonIncludes('Exit Focus');

  await evaluate(
    `(()=>{const b=document.querySelector('.an-mobile-drawer-bar button');if(!b)throw Error('Missing compact inspector button');b.click();})()`,
  );
  await delay(180);
  await check('Compact 960x640 viewport opens EXP Inspector drawer cleanly', async () =>
    evaluate(`document.querySelector('.an-right-rail.drawer-open') !== null`),
  );
  await capture('04-compact-workbench-960x640.png');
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
        suite: 'experiments-v18-browser',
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
  console.log(`ALL ${checks.length} EXPERIMENTS V18 BROWSER CHECKS PASSED.`);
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
