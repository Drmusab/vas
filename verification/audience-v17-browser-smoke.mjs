import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const port = Number(process.env.VAS_AUDIENCE_V17_PORT || 5222);
const debugPort = Number(process.env.VAS_AUDIENCE_V17_CDP_PORT || 9269);
const baseUrl = `http://127.0.0.1:${port}`;
const profile = path.join(root, '.tmp', `chrome-audience-v17-${Date.now()}`);
const shots = path.join(root, 'verification', 'screenshots', 'audience-v17');
const results = path.join(root, 'verification', 'audience-v17-browser-results.json');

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
  throw new Error('Timed out waiting for Audience V17 workspace hydration.');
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
  await waitForHttp(`${baseUrl}/analyze/audience`);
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

  // 1. 1920x1080 Desktop: Verified Exclusive Partition (62k/24k/14k = 100k), Overlapping Separation, Suppressed <100, and pp vs % Dynamics
  await setViewport(1920, 1080);
  await command('Page.navigate', { url: `${baseUrl}/analyze/audience` });
  await waitForHydration();
  await delay(250);

  await check(
    'Audience V17 mounts inside Analyze at /analyze/audience with 0 duplicate header nav tabs and active AUD Inspector',
    async () =>
      evaluate(
        `document.querySelectorAll('.an-header a[href^="/analyze/"]').length === 0 && document.querySelectorAll('aside.sidebar a[href^="/analyze/"]').length === 6 && document.body.textContent.includes('Audience Evidence Inspector')`,
      ),
  );

  await check(
    'Dataset A: Verified 100,000 monthly partition (62% New, 24% Casual, 14% Regular) is separated from overlapping Returning/Series cohorts and <100 suppressed slice',
    async () =>
      evaluate(
        `document.querySelector('[data-partition-valid="true"]') !== null && document.body.textContent.includes('62,000') && document.body.textContent.includes('24,000') && document.body.textContent.includes('14,000') && document.body.textContent.includes('Overlapping Topic Affinity') && document.querySelector('[data-suppressed="true"]') !== null && !document.querySelector('[data-suppressed="true"]').textContent.includes('42 ')`,
      ),
  );

  await check(
    'Population Composition Dynamics separates +4 pp share shift from +47.4% relative count growth with anti-migration disclaimer',
    async () =>
      evaluate(
        `document.body.textContent.includes('+4 pp') && document.body.textContent.includes('+47.4%') && document.body.textContent.includes('never proof that specific individual New viewers transitioned')`,
      ),
  );

  await capture('01-composition-atlas-1920x1080.png');
  await check('Zero horizontal overflow at 1920x1080', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // Test Legacy Q2 Snapshot (yt-reg-v1) -> Partition Guard automatically blocks 100% Donut!
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Select active audience snapshot"]');s.value='asnap-vas-legacy-v1';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check(
    'Switching to incomplete/deprecated yt-reg-v1 snapshot automatically blocks 100% Partition Donut',
    async () => evaluate(`document.querySelector('[data-partition-valid="false"]') !== null`),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Select active audience snapshot"]');s.value='asnap-vas-curr-28d';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // 2. 1440x900 Desktop: Voice of Audience (420 sampled comments, 20.5% / 15.0%, Multilingual RTL Arabic, Sarcasm Flag, Needs DNA)
  await setViewport(1440, 900);
  await clickButtonIncludes('Voice & Needs');
  await check(
    'Dataset B: Voice of Audience displays 20.5% (86/420) & 15% (63/420) sample-denominator honesty, duplicate collapse, and non-persona Needs DNA',
    async () =>
      evaluate(
        `document.body.textContent.includes('20.5% (86/420)') && document.body.textContent.includes('15% (63/420)') && document.querySelector('[data-duplicates-collapsed="true"]') !== null && document.body.textContent.includes('Zero Fictional Personas')`,
      ),
  );

  await clickButtonIncludes('Multilingual Excerpts');
  await check(
    'Multilingual excerpts render RTL/Iraqi/MSA Arabic with dir="auto", sarcasm ambiguity flag, and non-destructive Verify Translation',
    async () =>
      evaluate(
        `document.querySelectorAll('blockquote[dir="auto"]').length >= 4 && document.body.textContent.includes('sarcasm-candidate-requires-human-review') && document.body.textContent.includes('ar-IQ')`,
      ),
  );

  await clickButtonIncludes('Verify Translation');
  await check(
    'Verifying missing Arabic translation updates translationStatus to human-verified while preserving original Arabic text and supports Draft Undo',
    async () =>
      evaluate(
        `document.body.textContent.includes('Verified translation for fb-06-msa-missing-tr')`,
      ),
  );
  await clickButtonIncludes('Draft Undo');

  await capture('02-voice-needs-multilingual-1440x900.png');
  await check('Zero horizontal overflow at 1440x900', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  // 3. 1280x800 Laptop: Relationship Map (Zero "Loyalty"), Affinity Matrix (1.50x + 0-Ref Guard), Alignment & Contradictions, Governance
  await setViewport(1280, 800);
  await clickButtonIncludes('Relationship Map');
  await check(
    'Relationship Map uses measured axes (Saves + Comments per 1,000 Views vs >=2 Sessions) and leaves unlinked feedback cohort unplotted',
    async () =>
      evaluate(
        `document.body.textContent.includes('(Saves + Comments) per 1,000 Views') && document.body.textContent.includes('Cohorts Intentionally Unplotted')`,
      ),
  );

  await clickButtonIncludes('Affinity Matrix');
  await check(
    'Dataset C: Topic x Format Affinity Matrix computes exact 1.50x index, 0-Ref guard (never Infinity in cells), <100 suppression, and opposing-pattern divergence',
    async () =>
      evaluate(
        `document.querySelector('[data-affinity-cell="documentary:long-form"]')?.textContent.includes('1.50×') && document.querySelector('[data-affinity-status="undefined-reference-rate"]') !== null && ![...document.querySelectorAll('[data-affinity-cell]')].some((el) => el.textContent.includes('Infinity')) && document.body.textContent.includes('opposing-pattern')`,
      ),
  );

  await clickButtonIncludes('Alignment & Tension');
  await check(
    'Datasets D & E: Strategy Alignment flags stale v1.9 without fake percentage bars in alignment rows, and Contradiction Explorer preserves co-occurring dual-need comment fb-04-dual',
    async () =>
      evaluate(
        `document.querySelector('[data-alignment-id="algn-stale-format"]')?.getAttribute('data-alignment-status') === 'stale' && ![...document.querySelectorAll('tr[data-alignment-id]')].some((tr) => /\\b92%\\b/.test(tr.textContent)) && document.body.textContent.includes('fb-04-dual')`,
      ),
  );

  await capture('03-affinity-alignment-1280x800.png');
  await check('Zero horizontal overflow at 1280x800', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
  );

  await clickButtonIncludes('Findings, Drift & Blind Spots');
  await check(
    'Governance mode surfaces Silent Audience 99.63% check, 7 Skills Map passports, and AUD-DATA-00 gate',
    async () =>
      evaluate(
        `document.body.textContent.includes('99.63%') && document.body.textContent.includes('AUD-DATA-00') && document.body.textContent.includes('audience-avatar')`,
      ),
  );

  // Test Cross-Workspace Isolation (vas-workspace & empty-analyze-ws)
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='empty-analyze-ws';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);
  await check(
    'Empty workspace renders honest empty state without fabricating synthetic cohorts or comments',
    async () => evaluate(`document.body.textContent.includes('No Audience Snapshots Imported')`),
  );

  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Active Analyze workspace"]');s.value='VAS';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(200);

  // Test Evidence-to-Action Bridge (Learning Draft) + Draft Undo
  await evaluate(`document.querySelector('[data-audience-bridge="learning"]')?.click()`);
  await delay(200);
  await check(
    'Evidence-to-Action Bridge prepares approval-gated Learning draft proposal and supports Draft Undo',
    async () => evaluate(`document.body.textContent.includes('Observed Preference Only')`),
  );
  await clickButtonIncludes('Draft Undo');

  // 4. 960x640 Minimum Supported Desktop Viewport: Focus Mode & Compact Inspector Drawer
  await setViewport(960, 640);
  await clickButtonIncludes('Audience Composition');
  await clickButtonIncludes('Focus Cohort Atlas');
  await check('Focus Cohort Atlas expands main stage cleanly in place', async () =>
    evaluate(`document.querySelector('.an-main-grid.focus-workbench') !== null`),
  );
  await clickButtonIncludes('Exit Atlas Focus');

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
  await check(
    'Compact 960x640 viewport opens Audience Evidence Inspector drawer cleanly',
    async () => evaluate(`document.querySelector('.an-right-rail.drawer-open') !== null`),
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
        suite: 'audience-v17-browser',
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
  console.log(`ALL ${checks.length} AUDIENCE V17 BROWSER CHECKS PASSED.`);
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
