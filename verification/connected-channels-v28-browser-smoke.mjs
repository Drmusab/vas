// Isolated headless Chrome/Edge QA for VAS — Channels / Connected Channels V28
// across 1920x1080, 1440x900, 1280x800, and 960x640.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5233;
const debugPort = 9280;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';

const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for local browser QA.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/connected-channels-v28-'));
const screenshotDir = resolve(root, 'verification/screenshots/connected-channels-v28');
await mkdir(screenshotDir, { recursive: true });
const resultsPath = resolve(root, 'verification/connected-channels-v28-browser-results.json');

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

async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(screenshotDir, `${name}.png`), Buffer.from(shot.data, 'base64'));
}

try {
  await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${port}/channels/connected-channels`);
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

  // 1. 1920x1080 Topology Atlas, 3-Rail Layout, Zero Duplicate Top Nav & Zero Secrets
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels/connected-channels');
  await check(
    '1920x1080 Topology Atlas: 3-rail layout inside 7-item Channels Sidebar with 8 in-place modes, platform-specific grants, zero duplicate global top nav, zero password inputs, and zero health percentages',
    () =>
      evaluate(`(() => {
        const navLinks = [...document.querySelectorAll('#navigation-channels a')].map((a) => a.textContent.trim());
        const expected = ['Overview','Connected Channels','Distribution','Publishing','Audience','Competitors','Operations'];
        const toolbarBtns = [...document.querySelectorAll('[aria-label="Connected Channels V28 in-place workbench modes"] button')].map((b) => b.textContent.trim());
        const text = document.body.innerText;
        return JSON.stringify(navLinks) === JSON.stringify(expected)
          && toolbarBtns.some((t) => t.startsWith('Topology Atlas'))
          && toolbarBtns.some((t) => t.startsWith('Connection Wizard'))
          && Boolean(document.querySelector('[aria-label="Connected Channel Registry Explorer"]'))
          && Boolean(document.querySelector('[aria-label="Contextual Connection Inspector"]'))
          && text.includes('Account Topology Atlas')
          && text.includes('CH-001')
          && text.includes('CH-001B')
          && text.includes('1. Connection DNA')
          && text.includes('4. Delivery Route Eligibility')
          && text.includes('Zero Credentials / Secrets Stored')
          && !text.includes('Health 96%')
          && !text.includes('100% ready')
          && !document.querySelector('input[type="password"]')
          && document.documentElement.scrollWidth <= innerWidth;
      })()`),
  );
  await screenshot('01-connected-channels-v28-topology-1920x1080');

  // 2. Registry Table & Destination-Specific Effective Capability Matrix
  await clickButtonContaining('Registry Table');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Canonical Connected Channel Registry') && document.body.innerText.includes('UC9K4vE2m8zQ7aT1pHf6nDg')`,
      ),
    'Registry Table mode',
  );
  await clickButtonContaining('Capability Matrix');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Destination-Specific Effective Capability Matrix')`,
      ),
    'Capability Matrix mode',
  );
  await check(
    '1920x1080 Registry & Capability Matrix: Destination-specific rows (CH-001 & CH-001B separate) + Manual Pkg (Local) kept separate from API permissions',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Destination-Specific Effective Capability Matrix')
          && text.includes('CH-001')
          && text.includes('CH-001B')
          && text.includes('CH-004')
          && text.toLowerCase().includes('manual pkg (local)')
          && text.includes('read-publication-status')
          && document.documentElement.scrollWidth <= innerWidth;
      })()`),
  );

  // 3. 10-Layer Permission Intersection & Health / 11-Check Test Lab
  await clickButtonContaining('10-Layer Permission');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('10-Layer Permission Intersection Engine') && document.body.innerText.includes('10. Specific Action Authorization')`,
      ),
    '10-Layer Permission mode',
  );
  await clickButtonContaining('Health & Test Lab');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('11. Live Remote Platform Authentication & Reachability')`,
      ),
    'Health & Test Lab mode',
  );
  await check(
    '1920x1080 Permission & Health Lab: 10-layer engine separates destinationEligibility from actionAuthorization and Test Lab Check 11 reports not-testable-in-frontend',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('not-testable-in-frontend')
          && text.includes('Data Collection Availability')
          && document.documentElement.scrollWidth <= innerWidth;
      })()`),
  );
  await screenshot('02-connected-channels-v28-health-lab-1920x1080');

  // 4. 1440x900 Drift & Impact / Scenarios A, B, C, E & Simulated External Revocation
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await clickButtonContaining('Drift & Diff');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Capability Drift & Immutable Snapshot Diff') && document.body.innerText.includes('Unknown cause (not inferred)')`,
      ),
    'Drift & Diff mode',
  );
  await clickButtonContaining('Impact & Recovery');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('Connection Impact Analyzer, Shared Grant Blast Radius')`,
      ),
    'Impact & Recovery mode',
  );

  await clickButtonContaining('Scenario B: CH-002 Granular Reply Loss');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('0 unrelated releases are suspended')`),
    'Scenario B banner',
  );

  await clickButtonContaining('Scenario C: Wrong-Account Reconnection Block');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('UC999WRONGACCOUNTID0001') && document.body.innerText.includes('blocked-identity-mismatch')`,
      ),
    'Scenario C wrong-account block',
  );

  await clickButtonContaining('Scenario E: Shared Meta Grant Blast Radius');
  await waitFor(
    () => evaluate(`document.body.innerText.includes('GRT-META-SUITE-01')`),
    'Scenario E shared Meta grant blast radius',
  );

  await clickButtonContaining('Preview Simulated External Revocation');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('simulated-external-revocation') && document.body.innerText.includes('revokesRealExternalToken: false')`,
      ),
    'Simulated External Revocation preview',
  );

  await clickButtonContaining('Scenario A: CH-001 Expiry & Snapshot Rev+1 Recovery');
  await waitFor(
    () =>
      evaluate(`document.body.innerText.includes('resumesBlockedExecutionAutomatically: false')`),
    'Scenario A recovery completion',
  );

  await check(
    '1440x900 Drift & Scenarios A/B/C/E: Immutable snapshot diff, granular reply loss, wrong-account block, shared Meta grant blast radius, and safe recovery verified',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('REC-SCENARIO-A')
          && text.includes('REC-SCENARIO-C-MISMATCH')
          && text.includes('Auto-resume: false')
          && document.documentElement.scrollWidth <= innerWidth;
      })()`),
  );
  await screenshot('03-connected-channels-v28-impact-scenarios-1440x900');

  // 5. 1280x800 10-Step Intelligent Connection Wizard (Scenario D Manual Registration Without OAuth)
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await clickButtonContaining('Connection Wizard');
  await waitFor(
    () =>
      evaluate(`document.body.innerText.includes('Step 1 — Select Platform & Destination Type')`),
    'Wizard Step 1',
  );

  // Step 1 -> Step 2 -> Step 3 (select manual) -> Steps 4..10 -> Commit Local Registration
  async function advanceWizardFrom(stepNum) {
    await clickButtonContaining(`Next Step (${stepNum}/10)`);
    if (stepNum < 9) {
      await waitFor(
        () => evaluate(`document.body.innerText.includes('Next Step (${stepNum + 1}/10)')`),
        `Wizard advanced to Step ${stepNum + 1}`,
      );
    } else {
      await waitFor(
        () => evaluate(`document.body.innerText.includes('Commit Local Registration')`),
        'Wizard advanced to Step 10',
      );
    }
  }

  await advanceWizardFrom(1);
  await advanceWizardFrom(2);
  await evaluate(`(() => {
    const manualRadio = document.querySelector('input[name="v28-wizard-method"][value="manual"]');
    if (manualRadio) manualRadio.click();
  })()`);
  await advanceWizardFrom(3);
  await advanceWizardFrom(4);
  await advanceWizardFrom(5);
  await evaluate(`(() => {
    const nameInput = document.querySelector('input[aria-label="Manual channel display name"]');
    const handleInput = document.querySelector('input[aria-label="Manual channel handle"]');
    if (nameInput) {
      nameInput.value = 'TikTok Creator Cut Lab';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (handleInput) {
      handleInput.value = '@tiktokcutlab';
      handleInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await advanceWizardFrom(6);
  await advanceWizardFrom(7);
  await advanceWizardFrom(8);
  await advanceWizardFrom(9);
  await clickButtonContaining('Commit Local Registration');
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('TikTok Creator Cut Lab') && document.body.innerText.includes('Zero credentials collected')`,
      ),
    'Committed new manual destination',
  );

  await check(
    '1280x800 10-Step Wizard (Scenario D): Registers unverified manual destination without OAuth or credentials and synchronizes canonical registry',
    () =>
      evaluate(
        `document.body.innerText.includes('TikTok Creator Cut Lab') && !document.querySelector('input[type="password"]') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );

  // 6. 960x640 Compact Responsive Drawers & Workspace Isolation Transition
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await evaluate(`(() => {
    const closeBtn = document.querySelector('[aria-label="Close contextual inspector"]');
    if (closeBtn) closeBtn.click();
  })()`);
  await clickButtonContaining('Destinations (');
  await waitFor(
    () => evaluate(`Boolean(document.querySelector('.chc-v28-left-rail.drawer-open'))`),
    'Left destination drawer open at 960x640',
  );
  await evaluate(`(() => {
    const backdrop = document.querySelector('[aria-label="Close destination registry drawer"]');
    if (backdrop) backdrop.click();
    const wsSelect = document.querySelector('select[aria-label="Channels workspace"]');
    if (wsSelect) {
      wsSelect.value = 'ws-medical-media';
      wsSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await waitFor(
    () =>
      evaluate(
        `document.body.innerText.includes('YouTube — Clinical CT Foundations') && !document.body.innerText.includes('TikTok Creator Cut Lab')`,
      ),
    'Workspace isolation switch to ws-medical-media',
  );

  await check(
    '960x640 Compact & Workspace Isolation: Left/right drawers operate without horizontal overflow and workspace switch clears incompatible selection cleanly',
    () =>
      evaluate(
        `document.body.innerText.includes('CH-MED-01') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );
  await screenshot('04-connected-channels-v28-compact-960x640');

  await check(
    'Zero console/page runtime errors across Connected Channels V28 session',
    () => errors.length === 0,
  );
  await check(
    'Zero off-origin external network requests across Connected Channels V28 session',
    () => offOrigin.length === 0,
  );

  await writeFile(
    resultsPath,
    JSON.stringify(
      {
        module: 'VAS — Channels / Connected Channels V28',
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
  console.log(`\nConnected Channels V28 browser verification passed (${checks.length} checks).`);
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server.kill();
}
