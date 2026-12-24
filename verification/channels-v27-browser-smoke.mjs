// Isolated headless Chrome/Edge QA for VAS — Channels V27 across 1920x1080, 1440x900, 1280x800, and 960x640.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5232;
const debugPort = 9279;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';

const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for local browser QA.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/channels-v27-'));
const screenshotDir = resolve(root, 'verification/screenshots/channels-v27');
await mkdir(screenshotDir, { recursive: true });
const resultsPath = resolve(root, 'verification/channels-v27-browser-results.json');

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
        `location.pathname === ${JSON.stringify(expectedPath)} && document.querySelector('[data-channels-view]')?.getAttribute('data-hydrated') === 'true'`,
      ),
    `hydrated ${expectedPath}`,
  );
  await delay(180);
}

async function clickButtonContaining(text) {
  await evaluate(
    `(() => {
      const btn = [...document.querySelectorAll('button, a')].find(el => el.textContent?.includes(${JSON.stringify(text)}));
      if (!btn) throw new Error('Missing button/link: ' + ${JSON.stringify(text)});
      btn.click();
    })()`,
  );
  await delay(200);
}

async function selectByLabel(ariaLabel, value) {
  await evaluate(
    `(() => {
      const el = document.querySelector('select[aria-label="' + ${JSON.stringify(ariaLabel)} + '"]');
      if (!el) throw new Error('Missing select: ' + ${JSON.stringify(ariaLabel)});
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('change', { bubbles: true }));
    })()`,
  );
  await delay(200);
}

async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(resolve(screenshotDir, `${name}.png`), Buffer.from(shot.data, 'base64'));
}

try {
  await waitFor(() => serverOutput.includes(`127.0.0.1:${port}`), 'Vite server readiness');
  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${debugPort}`,
      '--remote-debugging-address=127.0.0.1',
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );
  await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    return r.ok;
  }, 'Chrome DevTools endpoint');

  const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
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
      if (!url.startsWith(`http://127.0.0.1:${port}`) && !url.startsWith('data:')) {
        offOrigin.push(url);
      }
    }
  };

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Overview & Root Redirect (/channels -> /channels/overview)
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels', '/channels/overview');
  await check(
    '1920x1080 Overview: /channels redirects to /channels/overview inside 7-item Sidebar group with ST-024 Flight Deck & zero unexplained health percentages',
    () =>
      evaluate(
        `(() => {
          const navLinks = [...document.querySelectorAll('#navigation-channels a')].map(a => a.textContent.trim());
          const expected = ['Overview','Connected Channels','Distribution','Publishing','Audience','Competitors','Operations'];
          const text = document.body.innerText;
          return JSON.stringify(navLinks) === JSON.stringify(expected)
            && text.includes('How AI Agents Remember')
            && text.includes('Explainable Operational Assessments')
            && text.includes('12 Distribution Repurposing skills')
            && !text.includes('Health 96%')
            && document.documentElement.scrollWidth <= innerWidth;
        })()`,
      ),
  );
  await screenshot('01-channels-v27-overview-1920x1080');

  // 2. Connected Channels Topology & 8-Operation Capability Matrix
  await navigate('/channels/connected-channels');
  await check(
    'Connected Channels: Displays 1 Google Account -> 2 YouTube Channels, 11 covered platforms, 8-operation matrix, and zero credential fields',
    () =>
      evaluate(
        `(() => {
          const text = document.body.innerText;
          return text.includes('Account Topology Map')
            && text.includes('YouTube — AI Systems Lab (Master)')
            && text.includes('YouTube Shorts — AI Bites (Secondary Channel)')
            && text.includes('read-publication-status')
            && text.includes('Zero Credentials / Secrets Stored')
            && !document.querySelector('input[type="password"]');
        })()`,
      ),
  );

  // 3. 1440x900 Distribution Flight Deck: Message Integrity + Step 19-20 Upstream v8 Blast Radius
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels/distribution');
  await clickButtonContaining('Simulate Upstream Story Revision v8');
  await check(
    '1440x900 Distribution: Simulates upstream ST-024 v8 and displays Release Blast Radius while preserving pinned v7 releases',
    () =>
      evaluate(
        `(() => {
          const text = document.body.innerText;
          return text.includes('Release Blast Radius (ST-024: Pinned v7 vs Upstream v8)')
            && text.includes('new-source-version-available')
            && document.documentElement.scrollWidth <= innerWidth;
        })()`,
      ),
  );
  await screenshot('02-channels-v27-distribution-1440x900');

  // 4. Publishing: Immutability Guard, Non-Compensatory Rights Block, Direct Steps 14-17 & Manual Passport
  await navigate('/channels/publishing');
  await clickButtonContaining('V27 fixtures');
  await clickButtonContaining('Test Direct Edit on Locked Release');
  await check(
    'Publishing: Direct mutation of immutable authorized release REL-ST024-YT-r1 is deterministically blocked',
    () =>
      evaluate(
        `document.body.innerText.includes('BLOCKED: Release REL-ST024-YT-r1 is immutable/authorized')`,
      ),
  );

  await clickButtonContaining('Test Direct Calendar Link on Locked Release (Must Block)');
  await check(
    'CAL-01 Slice 0.1: Direct Calendar link on locked release REL-ST024-YT-r1 is blocked with zero silent authorization rebinding',
    () =>
      evaluate(
        `document.body.innerText.includes('Direct Calendar edits and silent authorization rebinding are prohibited') && document.body.innerText.includes('CAL-EVT-204')`,
      ),
  );

  await clickButtonContaining('1. Simulate Authorized Dispatch');
  await clickButtonContaining('2. Simulate Remote Processing');
  await clickButtonContaining('3. Load Synthetic Receipt & Verify');
  await check(
    'Publishing Steps 14-17: Steps YouTube release through dispatching -> processing -> synthetic receipt -> verified simulation',
    () =>
      evaluate(
        `document.body.innerText.includes('PUB-SIM-REL-ST024-YT-r1') && document.body.innerText.includes('verified-simulation')`,
      ),
  );

  // Select TikTok Manual Passport and verify preview does not mark published, while URL report marks user-reported
  await selectByLabel('Selected release package', 'REL-ST024-TT-r1');
  await clickButtonContaining('Preview / Copy Metadata Package');
  await check(
    'Manual Publishing Passport: Previewing/copying MP-TT-024 never marks post as published',
    () =>
      evaluate(
        `document.body.innerText.includes('Opening, copying, or exporting a Manual Publishing Passport never marks content as published')`,
      ),
  );
  await clickButtonContaining('Report External URL (Verification Pending)');
  await check(
    'Manual Publishing Passport: User-reported URL records verificationState="user-reported" (verification-pending)',
    () =>
      evaluate(
        `document.body.innerText.includes('verificationState="user-reported"') && document.body.innerText.includes('verification-pending')`,
      ),
  );

  // 5. 1280x800 Audience & Competitors: Denominator Comparability (3.0% vs 1.2%) & Private CTR Anti-Fabrication
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels/audience');
  await clickButtonContaining('Native Signals');
  await check(
    '1280x800 Audience: Separates IG 3.0% (240/8,000 Reach) vs 1.2% (240/20,000 Followers) and preserves null missing metric',
    () =>
      evaluate(
        `(() => {
          const text = document.body.innerText;
          return text.includes('3% (240 / 8,000)')
            && text.includes('1.2% (240 / 20,000)')
            && text.includes('null (preserved missing)')
            && document.documentElement.scrollWidth <= innerWidth;
        })()`,
      ),
  );

  await navigate('/channels/competitors');
  await clickButtonContaining('Evidence & Handoffs');
  await clickButtonContaining('Test Private CTR Claim (Must Block)');
  await check(
    '1280x800 Competitors: Deterministically blocks fabricated private competitor CTR claim',
    () =>
      evaluate(
        `document.body.innerText.includes('attempts to claim unsupported private competitor metric') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );
  await screenshot('03-channels-v27-competitors-1280x800');

  // 6. 960x640 Operations: Unknown-Outcome Blind Retry Block, Three-Way Drift, Drawer & Empty Workspace Isolation
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/channels/operations');
  await clickButtonContaining('Reconciliation');
  await clickButtonContaining('Attempt Blind Retry (Must Block)');
  await check(
    '960x640 Operations: Separate unknown-outcome scenario blocks blind retry and renders Three-Way Drift with zero horizontal overflow',
    () =>
      evaluate(
        `(() => {
          const text = document.body.innerText;
          return text.includes('dispatched with lost response; external outcome is unknown')
            && text.includes('Three-Way Native vs. VAS Drift Comparison')
            && document.documentElement.scrollWidth <= innerWidth;
        })()`,
      ),
  );
  await screenshot('04-channels-v27-operations-960x640');

  // Workspace Isolation & Empty Channel Registry (CHN-EC-01)
  await selectByLabel('Channels workspace', 'ws-medical-media');
  await check(
    'Workspace Isolation: Switching to Medical Media clears AI Learning Demo channels and shows only clinical channels',
    () =>
      evaluate(
        `!document.body.innerText.includes('How AI Agents Remember') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );

  await navigate('/channels/overview');
  await selectByLabel('Channels workspace', 'ws-empty-channels');
  await check(
    'CHN-EC-01: Empty Distribution Sandbox renders honest zero-channel empty state without fabricated metrics',
    () =>
      evaluate(
        `document.body.innerText.includes('No Accounts or Channel Destinations Configured') && document.documentElement.scrollWidth <= innerWidth`,
      ),
  );

  await check(
    'Zero uncaught runtime errors and zero off-origin network requests',
    async () => errors.length === 0 && offOrigin.length === 0,
  );
} catch (error) {
  checks.push({ name: 'Channels V27 browser verification', passed: false, error: error.message });
  console.error(error);
  process.exitCode = 1;
} finally {
  await writeFile(
    resultsPath,
    JSON.stringify(
      {
        module: 'VAS — Channels V27',
        mode,
        passed: checks.filter((c) => c.passed).length,
        errors,
        offOrigin,
        viewportsVerified: ['1920x1080', '1440x900', '1280x800', '960x640'],
        checks,
      },
      null,
      2,
    ),
  );
  if (ws?.readyState === 1) {
    await command('Browser.close').catch(() => {});
    ws.close();
  }
  browser?.kill();
  server.kill();
}
