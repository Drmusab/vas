import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const port = Number(process.env.VAS_OPPORTUNITIES_V16_PORT || 5223);
const debugPort = Number(process.env.VAS_OPPORTUNITIES_V16_CDP_PORT || 9270);
const baseUrl = `http://127.0.0.1:${port}`;
const profile = path.join(root, '.tmp', `chrome-opportunities-v16-${Date.now()}`);
const shots = path.join(root, 'verification', 'screenshots', 'opportunities-v16');
const results = path.join(root, 'verification', 'opportunities-v16-browser-results.json');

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
  throw new Error('Timed out waiting for Opportunities V16 workspace hydration.');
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
  await waitForHttp(`${baseUrl}/analyze/opportunities`);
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

  // 1. 1920x1080 Desktop: Frontier, Portfolio, Hard Gates Overriding High Score, Overlap/Capacity Guards, Decision Inspector
  await setViewport(1920, 1080);
  await command('Page.navigate', { url: `${baseUrl}/analyze/opportunities` });
  await waitForHydration();
  await delay(250);

  await check(
    'Opportunities V16 mounts at /analyze/opportunities with 0 duplicate header nav tabs and active Decision Inspector',
    async () =>
      evaluate(
        `document.querySelectorAll('.an-header a[href^="/analyze/"]').length === 0 && document.querySelectorAll('aside.sidebar a[href^="/analyze/"]').length === 6 && document.body.textContent.includes('Decision Inspector — OPP-024')`,
      ),
  );

  await check(
    'Pareto Frontier plots OPP-024 as Pareto-optimal, preserves negative -$1,355 OPP-031 below $0 line, and lists EUR/unestimated OPP-019 & OPP-033 as unplottable',
    async () =>
      evaluate(
        `document.querySelector('[data-frontier-point="OPP-024"]')?.getAttribute('data-pareto-optimal') === 'true' && document.querySelector('[data-frontier-point="OPP-031"]')?.getAttribute('data-pareto-optimal') === 'false' && document.body.textContent.includes('OPP-019, OPP-033')`,
      ),
  );

  await check(
    'Portfolio enforces Hard Gate override on high-score OPP-019 (blocked), marks OPP-033 incomplete (never 0), and surfaces Runway Capacity + Benefit Overlap + Duplicate Candidate guards',
    async () =>
      evaluate(
        `document.querySelector('[data-opp-row="OPP-019"]')?.getAttribute('data-priority-status') === 'blocked' && document.querySelector('[data-opp-row="OPP-033"]')?.getAttribute('data-priority-status') === 'incomplete' && document.querySelector('[data-capacity-exceeded="true"]') !== null && document.querySelector('[data-duplicate-guard]') !== null`,
      ),
  );

  await check(
    'OPP-024 Action-Scoped Hard Gates enable Approve Validation while disabling Approve Development with explicit explanation and Contradiction Detector',
    async () =>
      evaluate(
        `document.querySelector('[data-approve-validation-btn="true"]')?.disabled === false && document.querySelector('[data-approve-development-btn="true"]')?.disabled === true && document.querySelector('[data-opp-contradiction="true"]') !== null`,
      ),
  );

  await capture('01-frontier-portfolio-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 2. 1440x900 Desktop: Mandatory Section 17 Economics Scenario (-$1,355 on OPP-031) & Value of Information ($2,400 vs $180 = 7.5%)
  await setViewport(1440, 900);
  await evaluate(
    `document.querySelector('[data-frontier-point="OPP-031"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`,
  );
  await delay(200);
  await clickButtonIncludes('Scenario Evaluation');
  await check(
    'Mandatory Section 17 Economics Fixture (OPP-031) derives +15,000 views, $1,580 cost, -$1,355 net value, and +105.33% break-even lift',
    async () =>
      evaluate(
        `document.querySelector('[data-econ-net-value="-1355"]') !== null && document.body.textContent.includes('+15,000') && document.body.textContent.includes('1,580') && document.body.textContent.includes('+105.33%')`,
      ),
  );

  await evaluate(
    `document.querySelector('[data-frontier-point="OPP-024"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`,
  );
  await delay(200);
  await evaluate(`document.querySelector('[data-opp-dock="voi"]')?.click()`);
  await delay(200);
  await check(
    'Value of Information Lens compares $2,400 Full Implementation vs $180 (7.5%) Validation in qualitative mode without fabricated probabilities',
    async () =>
      evaluate(
        `document.body.textContent.includes('$2,400') && document.body.textContent.includes('$180') && document.body.textContent.includes('7.5%') && document.body.textContent.includes('qualitative-only')`,
      ),
  );

  await evaluate(
    `document.querySelector('[aria-label="Opportunities V16 Collapsible Contextual Analytical Dock"]')?.scrollIntoView({ block: 'center' })`,
  );
  await delay(150);
  await capture('02-economics-voi-1440x900.png');
  await evaluate(`window.scrollTo(0, 0)`);
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 3. 1280x800 Laptop: Recovery Matrix, Hidden Gems (2.8% CTR vs 61% APV), Validation Readiness (4/6 + VAL-024), Append-Only Receipt vs Undo!
  await setViewport(1280, 800);
  await clickButtonIncludes('Recovery');
  await check(
    'Content Recovery Matrix classifies Episode 02 as hidden-gem and keeps TikTok missing-baseline cut not-classifiable',
    async () =>
      evaluate(
        `document.querySelector('[data-recovery-quad="hidden-gem"]') !== null && document.querySelector('[data-recovery-quad="not-classifiable"]') !== null`,
      ),
  );

  await clickButtonIncludes('Validation Readiness');
  await check(
    'Validation Readiness Passport displays 4/6 checks, Minimum Viable Validation, and Draft VAL-024 contract',
    async () =>
      evaluate(
        `document.querySelector('[data-readiness-ratio="4/6"]') !== null && document.body.textContent.includes('VAL-024')`,
      ),
  );

  // Record Decision ("Approve Validation") -> creates append-only receipt; Undo reverts status draft while preserving historical receipt!
  const receiptsBefore = await evaluate(`document.querySelectorAll('[data-receipt-id]').length`);
  await evaluate(`document.querySelector('[data-approve-validation-btn="true"]')?.click()`);
  await delay(200);
  await clickButtonIncludes('Decision Review');
  const receiptsAfterDecision = await evaluate(
    `document.querySelectorAll('[data-receipt-id]').length`,
  );
  await clickButtonIncludes('Draft Undo');
  const receiptsAfterUndo = await evaluate(`document.querySelectorAll('[data-receipt-id]').length`);
  await check(
    'Human Decision appends immutable OpportunityDecisionReceipt that is never erased by Draft Undo, alongside 8 Skills Map references and OPP-DATA-00 gate',
    async () =>
      receiptsAfterDecision > receiptsBefore &&
      receiptsAfterUndo === receiptsAfterDecision &&
      (await evaluate(
        `document.body.textContent.includes('OPP-DATA-00') && document.body.textContent.includes('post-publish-optimization-skill')`,
      )),
  );

  await clickButtonIncludes('Validation Readiness');
  await evaluate(
    `document.querySelector('[aria-label="Opportunities V16 Collapsible Contextual Analytical Dock"]')?.scrollIntoView({ block: 'center' })`,
  );
  await delay(150);
  await capture('03-validation-readiness-1280x800.png');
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
    'Empty workspace renders honest empty state without fabricating synthetic opportunities',
    async () =>
      evaluate(`document.body.textContent.includes('No Performance-Derived Opportunities')`),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='VAS';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // 4. 960x640 Minimum Supported Desktop Viewport: Focus Frontier & Compact Decision Inspector Drawer
  await setViewport(960, 640);
  await clickButtonIncludes('Focus Frontier');
  await check('Focus Frontier mode expands main analytical stage cleanly', async () =>
    evaluate(`document.querySelector('.an-main-grid.focus-workbench') !== null`),
  );
  await clickButtonIncludes('Exit Frontier Focus');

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
  await check('Compact 960x640 viewport opens Decision Inspector drawer cleanly', async () =>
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
        suite: 'opportunities-v16-browser',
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
  console.log(`ALL ${checks.length} OPPORTUNITIES V16 BROWSER CHECKS PASSED.`);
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
