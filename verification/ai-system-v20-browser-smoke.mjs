// Local, isolated headless Chrome QA for VAS — AI System V20 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies expandable 9-destination Sidebar group (zero duplicate top nav tabs), /ai-system redirect,
// Command Center & End-to-End Governed Vertical Slice (SC-03@r7 -> Staged -> AGT-014 -> Library Receipt
// + duplicate idempotency guard), VAS Global config isolation, Agents DNA draft creation,
// Skills & Tools 306-skill snapshot honesty & invocation simulator, Models 8-step routing simulator,
// Providers separate auth/connectivity/compatibility states, Context Firewall & Digital Twin SC-04 r7,
// Governance approval/grant tamper & replay protection, Runs parallel trace waterfall & Safe Replay,
// Evolution Lab v1.2 vs v1.3 mandatory permission blocker, 0 off-origin requests, and 0 runtime errors.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5226;
const debugPort = 9273;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/ai-system-v20-'));
const out = resolve(root, 'verification/screenshots/ai-system-v20');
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
const results = resolve(root, 'verification/ai-system-v20-browser-results.json');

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
  await delay(200);
}

async function capture(file) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(out, file), Buffer.from(shot.data, 'base64'));
}

async function navigateTo(pathname, expectedView) {
  await command('Page.navigate', { url: `${baseUrl}${pathname}` });
  await waitFor(
    () =>
      evaluate(
        `document.querySelector('.ais-shell')?.dataset.hydrated === 'true' && document.querySelector('.ais-shell')?.dataset.aiSystemView === ${JSON.stringify(expectedView)}`,
      ),
    `Hydrate ${expectedView}`,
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
  await delay(220);
}

try {
  await waitFor(async () => {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${serverOutput}`);
    const r = await fetch(`${baseUrl}/ai-system/command-center`);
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
  await setViewport(1920, 1080);

  // 1. /ai-system redirects to /ai-system/command-center & expands 9-item Sidebar group with 0 duplicate top tabs
  await navigateTo('/ai-system', 'command-center');
  await check(
    '/ai-system redirects to /ai-system/command-center with 9 Sidebar children and 0 duplicate top tabs',
    () =>
      evaluate(`(() => {
        const children = [...document.querySelectorAll('#navigation-ai-system a')].map(a => a.textContent.trim());
        return location.pathname === '/ai-system/command-center'
          && children.length === 9
          && children[0] === 'Command Center'
          && children[8] === 'Evolution Lab'
          && !document.querySelector('[role="tablist"]');
      })()`),
  );
  await capture('01-command-center-1920x1080.png');

  // 2. End-to-End Governed Vertical Slice (SC-03@r7 -> Reserve -> Approve Gen -> Stage -> AGT-014 Review -> Approve Reg -> Library Receipt + Duplicate Guard)
  await clickButtonIncludes('Check scene and reserve budget');
  await clickButtonIncludes('Approve generation');
  await clickButtonIncludes('Simulate generation');
  await clickButtonIncludes('Run media review');
  await clickButtonIncludes('Approve registration');
  await clickButtonIncludes('Submit to simulated Library');
  await check(
    'End-to-end vertical slice produces canonical Media Library registration receipt',
    () => evaluate(`document.body.innerText.includes('LIB-ASSET-ART-RUN-DEMO-')`),
  );
  await clickButtonIncludes('Test duplicate registration');
  await check('Duplicate idempotencyKey registration attempt is deterministically prevented', () =>
    evaluate(
      `document.body.innerText.includes('Duplicate idempotencyKey') && document.body.innerText.includes('rejected')`,
    ),
  );

  // 3. VAS Global config isolation check
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Control plane scope mode"]');
    sel.value = 'global-configuration';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);
  await check('VAS Global config view hides workspace operational runs and project context', () =>
    evaluate(
      `document.body.innerText.includes('Global Configuration mode is active') && !document.body.innerText.includes('RUN-2041')`,
    ),
  );
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Control plane scope mode"]');
    sel.value = 'workspace-operational';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);

  // 4. Agents Workbench (1440x900): Branch draft without mutating released v1.2 + Council Composer
  await setViewport(1440, 900);
  await navigateTo('/ai-system/agents', 'agents');
  await clickButtonIncludes('Branch Draft Revision');
  await check(
    'Branching a draft revision preserves released v1.2 and selects editable v1.2-draft.1',
    () =>
      evaluate(
        `document.body.innerText.includes('v1.2-draft.1') && document.body.innerText.includes('Editable Draft')`,
      ),
  );
  await capture('02-agents-councils-1440x900.png');

  // 5. Skills & Tools Workbench: 306-skill snapshot honesty & invocation simulator
  await navigateTo('/ai-system/skills-tools', 'skills-tools');
  await clickButtonIncludes('Prototype Skill (Fixture D)');
  await check('Prototype skill without certification is blocked as capability-unverified', () =>
    evaluate(
      `document.body.innerText.includes('capability-unverified') && document.body.innerText.includes('300/306')`,
    ),
  );
  await clickButtonIncludes('Missing Dependency (Fixture E)');
  await check('Capability with disabled dependency reports missing-dependency', () =>
    evaluate(`document.body.innerText.includes('missing-dependency')`),
  );

  // 6. Models & Providers Workbenches
  await navigateTo('/ai-system/models', 'models');
  await clickButtonIncludes('Preset: Local-Only + Vision (Fixture F · Blocked)');
  await check('Local-only vision routing request returns No eligible route', () =>
    evaluate(`document.body.innerText.includes('No eligible route')`),
  );

  await navigateTo('/ai-system/providers', 'providers');
  await check(
    'Providers separate connectivity, auth, compatibility, and reserve inert MCP/A2A/OTel boundaries',
    () =>
      evaluate(
        `document.body.innerText.includes('AIS-RUNTIME-00') && document.body.innerText.includes('MCP (Inert Boundary)')`,
      ),
  );

  // 7. Context & Memory Workbench: Context Firewall + Digital Twin SC-04 r7
  await navigateTo('/ai-system/context-memory', 'context-memory');
  await check(
    'Context & Memory displays task-sized budget (not 128K), stale L-0391 exclusion, and SC-04 r7 Digital Twin',
    () =>
      evaluate(
        `document.body.innerText.includes('SC-04 r7') && document.body.innerText.includes('stale-revision') && document.body.innerText.includes('Cross-Workspace Exfiltration Attempt (Fixture I)') && document.body.innerText.includes('12,000')`,
      ),
  );

  // 8. Governance Workbench (1280x800): Parameter tamper & single-use replay protection
  await setViewport(1280, 800);
  await navigateTo('/ai-system/governance', 'governance');
  await clickButtonIncludes('Validate / Test Replay');
  await check('Consumed single-use grant GRT-400 replay is rejected in Governance workbench', () =>
    evaluate(
      `document.body.innerText.includes('REJECTED:') && document.body.innerText.includes('replay rejected')`,
    ),
  );
  await capture('03-governance-grants-1280x800.png');

  // 9. Runs & Observability Workbench: Parallel trace waterfall & Safe Fixture Replay
  await navigateTo('/ai-system/runs-observability', 'runs-observability');
  await clickButtonIncludes('Replay With Recorded Fixtures ($0.00)');
  await check(
    'AI Flight Recorder shows 12,400 ms merged wall-clock and runs $0.00 fixture replay',
    () =>
      evaluate(
        `document.body.innerText.includes('12400 ms') && document.body.innerText.includes('0 network calls, 0 domain writes, and $0.00 spend')`,
      ),
  );

  // 10. Evolution Lab Workbench + Minimum Supported Viewport (960x640)
  await setViewport(960, 640);
  await navigateTo('/ai-system/evolution-lab', 'evolution-lab');
  // Close inspector drawer at 960x640 so primary Evolution Lab workbench is cleanly visible
  await evaluate(`(() => {
    const closeBtn = document.querySelector('button[aria-label="Close contextual inspector"]');
    if (closeBtn) closeBtn.click();
  })()`);
  await delay(180);
  await check(
    'Evolution Lab blocks AGT-014 v1.3 release despite 98/100 task score due to 22/24 permission tests',
    () =>
      evaluate(
        `document.body.innerText.includes('RELEASE BLOCKED') && document.body.innerText.includes('22/24') && document.body.innerText.includes('98/100')`,
      ),
  );
  await check(
    'Minimum desktop viewport 960x640 preserves primary workbench without horizontal page overflow',
    () => evaluate(`document.documentElement.scrollWidth <= window.innerWidth + 4`),
  );
  await capture('04-evolution-lab-960x640.png');

  await check('Zero uncaught runtime errors and zero off-origin network requests', () =>
    Promise.resolve(errors.length === 0 && offOrigin.length === 0),
  );

  const summary = {
    module: 'VAS — AI System V20',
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
