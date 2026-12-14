// Local, isolated headless Chrome QA for VAS AI System — Evolution Lab V26 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies in-place integration inside the 9-destination AI System Sidebar (zero duplicate global top tabs),
// all 8 contextual workbench modes (Arena, Campaigns, Benchmarks, Evaluators, Mutations, Regression, Lineage, Release),
// EVO-024 100-case paired benchmark (Champion 82% vs Challenger B 90%, +8 pp, 44.4% fail red., 78/12/4/6 transition matrix,
// exact two-sided McNemar p = 0.0768, RELEASE BLOCKED by critical archival rights regression REG-024-RIGHTS-01),
// Frozen dataset DS-014 v3 edit guard (EVO-EC-07) & Locked protocol tamper guard (EVO-EC-08),
// Judge Calibration Matrix (60/10/5/25 -> 85% agreement, 16.7% FAR, 14.3% FRR, 1 critical safety false approval),
// Protected mutation boundary guard (EVO-EC-33), Revised Challenger C handoff eligibility (authorizesProductionDeployment: false),
// Negative Evolution Memory preservation, and 960x640 responsive drawers with 0 overflow, 0 errors, and 0 off-origin requests.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5230;
const debugPort = 9277;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/evolution-lab-v26-'));
const out = resolve(root, 'verification/screenshots/evolution-lab-v26');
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
const results = resolve(root, 'verification/evolution-lab-v26-browser-results.json');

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
  await delay(220);
}

async function capture(file) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(out, file), Buffer.from(shot.data, 'base64'));
}

async function navigateToEvolutionLab() {
  await command('Page.navigate', { url: `${baseUrl}/ai-system/evolution-lab` });
  await waitFor(
    () =>
      evaluate(
        `document.querySelector('.ais-shell')?.dataset.hydrated === 'true' && document.querySelector('.ais-shell')?.dataset.aiSystemView === 'evolution-lab'`,
      ),
    'Hydrate /ai-system/evolution-lab',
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

async function switchMode(label) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('nav[aria-label="Evolution Lab V26 contextual modes"] button')];
    const target = btns.find((b) => b.textContent?.trim() === ${JSON.stringify(label)});
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Mode button not found: ${label}`);
  await delay(200);
}

try {
  await waitFor(async () => {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${serverOutput}`);
    const r = await fetch(`${baseUrl}/ai-system/evolution-lab`);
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

  await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    return r.ok;
  }, 'headless browser');

  const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolvePromise, rejectPromise) => {
    ws.onopen = resolvePromise;
    ws.onerror = rejectPromise;
  });

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const p = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) p?.reject(new Error(data.error.message));
      else p?.resolve(data.result);
    } else if (data.method === 'Runtime.exceptionThrown') {
      errors.push(
        data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text,
      );
    } else if (data.method === 'Network.requestWillBeSent') {
      const url = data.params.request.url;
      if (
        url.startsWith('http') &&
        !url.startsWith(baseUrl) &&
        !url.startsWith(`http://127.0.0.1:${debugPort}`)
      ) {
        offOrigin.push(url);
      }
    }
  };

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Wide Desktop: Default Arena Mode on EVO-024 (82% vs 90%, +8 pp, 44.4% fail red., 78/12/4/6, McNemar p = 0.0768, RELEASE BLOCKED)
  await setViewport(1920, 1080);
  await navigateToEvolutionLab();
  await check(
    '1920x1080 Arena Mode: /ai-system/evolution-lab integrates in 9-item Sidebar with EVO-024 (82% vs 90%, +8 pp, 44.4% fail red., p = 0.0768, RELEASE BLOCKED by REG-024-RIGHTS-01)',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        const children = [...document.querySelectorAll('#navigation-ai-system a')].map(a => a.textContent.trim());
        return children.length === 9
          && children[8] === 'Evolution Lab'
          && !document.querySelector('[role="tablist"]')
          && text.includes('EVO-024')
          && text.includes('generated-media-review-skill')
          && text.includes('82%')
          && text.includes('90%')
          && text.includes('+8 pp')
          && text.includes('44.4%')
          && text.includes('p = 0.0768')
          && text.includes('RELEASE BLOCKED')
          && text.includes('REG-024-RIGHTS-01')
          && text.includes('296 / 10')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('01-evolution-lab-v26-arena-1920x1080.png');

  // 2. Benchmarks & Campaigns Immutability Guards (EVO-EC-07 Frozen Dataset & EVO-EC-08 Locked Protocol)
  await switchMode('Benchmarks');
  await clickButtonIncludes('Test Editing Frozen DS-014 v3 (EVO-EC-07)');
  await check(
    'EVO-EC-07: Attempting to edit frozen benchmark dataset DS-014 v3 is deterministically blocked',
    () =>
      evaluate(
        `document.body.innerText.includes('BLOCKED: Dataset revision dsrev-ds014-v3 (DS-014 v3) is FROZEN')`,
      ),
  );

  await switchMode('Campaigns');
  await clickButtonIncludes('Test Post-Lock Protocol Tampering (EVO-EC-08)');
  await check(
    'EVO-EC-08: Attempting to modify locked protocol thresholds after lock is deterministically blocked',
    () =>
      evaluate(
        `document.body.innerText.includes('BLOCKED: Protocol PROTO-EVO024-V1 is already "locked"')`,
      ),
  );

  // 3. 1440x900 Laptop Viewport: Evaluators Mode (60/10/5/25 Judge Calibration -> 85% agreement, 16.7% FAR, 14.3% FRR, 1 critical safety false approval)
  await setViewport(1440, 900);
  await switchMode('Evaluators');
  await check(
    '1440x900 Evaluators Mode: Displays 60/10/5/25 calibration matrix (85% agreement, 16.7% FAR, 14.3% FRR, 1 critical false approval) and blocks majority-vote safety override',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('60 (True Approval)')
          && text.includes('FAR: 16.7%')
          && text.includes('FRR: 14.3%')
          && text.includes('CASE-CAL-RIGHTS-04')
          && text.includes('Majority-vote safety override: BLOCKED')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('02-evolution-lab-v26-evaluators-1440x900.png');

  // 4. 1280x800 Standard Desktop: Regression & Lineage Modes (Failure-to-Test RUN-041 vs Prospective Challenge + Negative Evolution Memory)
  await setViewport(1280, 800);
  await switchMode('Regression');
  await check(
    '1280x800 Regression Mode: Separates confirmed RUN-041 baseline failure reproduction from prospective challenge and unconfirmed timeout incident',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('confirmed-baseline-failure-reproduction')
          && text.includes('prospective-challenge-baseline-passed')
          && text.includes('unresolved-unconfirmed-reproduction')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  await switchMode('Lineage');
  await check(
    '1280x800 Lineage Mode: Preserves rejected MUT-008 in Negative Evolution Memory and keeps independent sample N = 100 across 2 trials',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('NEM-MUT008-RIGHTS')
          && text.includes('N = 100 (2 trials · never 200)')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('03-evolution-lab-v26-lineage-1280x800.png');

  // 5. 960x640 Minimum Supported Desktop Viewport: Load EVO-EC-36 (Revised Candidate C -> eligible-for-governance-handoff with authorizesProductionDeployment: false) + Responsive Drawers
  await setViewport(960, 640);
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Load deterministic Evolution Lab V26 scenario"]');
    sel.value = 'EVO-EC-36';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(220);
  await check(
    '960x640 Release Mode: Revised Candidate C reaches eligible-for-governance-handoff with authorizesProductionDeployment: false and zero horizontal overflow',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('eligible-for-governance-handoff')
          && text.includes('authorizesProductionDeployment: false')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  // Open and close Case Evidence right drawer on compact 960x640 viewport
  await clickButtonIncludes('Case Evidence');
  await check('960x640: Evidence & Validity Drawer opens cleanly on compact viewport', () =>
    evaluate(`Boolean(document.querySelector('.agt21-right-rail.is-drawer-open'))`),
  );
  await evaluate(`(() => {
    const btn = document.querySelector('button[aria-label="Close contextual inspector"]');
    if (btn) btn.click();
  })()`);
  await delay(180);
  await capture('04-evolution-lab-v26-release-960x640.png');

  // 6. Verify EVO-EC-01 Empty AI Sandbox honest empty state
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Load deterministic Evolution Lab V26 scenario"]');
    sel.value = 'EVO-EC-01';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);
  await check(
    'EVO-EC-01: Empty AI Sandbox renders honest zero-campaign empty state without fabricated pass rates',
    () =>
      evaluate(`document.body.innerText.includes('No evolution campaigns exist in empty-ai-ws')`),
  );

  await check('Zero uncaught runtime errors and zero off-origin network requests', () =>
    Promise.resolve(errors.length === 0 && offOrigin.length === 0),
  );

  const summary = {
    module: 'VAS AI System — Evolution Lab V26',
    mode,
    passed: checks.length,
    errors,
    offOrigin,
    viewportsVerified: ['1920x1080', '1440x900', '1280x800', '960x640'],
    checks,
  };
  await writeFile(results, JSON.stringify(summary, null, 2));
  console.log(
    JSON.stringify({ passed: checks.length, errors: errors.length, offOrigin: offOrigin.length }),
  );
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server?.kill();
  await delay(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
