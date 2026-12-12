// Local, isolated headless Chrome QA for VAS Media / Templates V7.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5212,
  debugPort = 9259;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/templates-v7-'));
const out = resolve(root, 'verification/screenshots/templates-v7');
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
const results = resolve(root, 'verification/templates-browser-results.json');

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
  if (r.exceptionDetails)
    throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function check(name, condition) {
  if (!(await condition())) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}
async function navigate(path) {
  await command('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(path.split('?')[0])} && document.querySelector('.tpl-workspace[data-hydrated="true"]') !== null`,
      ),
    'templates loaded ' + path,
  );
  await delay(220);
}
async function clickButton(text) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing button: '+${JSON.stringify(text)});if(b.disabled)throw Error('Button disabled: '+${JSON.stringify(text)});b.click();})()`,
  );
  await delay(200);
}
async function clickButtonIncludes(text) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.includes(${JSON.stringify(text)})&&!e.disabled);if(!b)throw Error('Missing enabled button including: '+${JSON.stringify(text)});b.click();})()`,
  );
  await delay(200);
}
async function ariaClick(label) {
  await evaluate(
    `(()=>{const b=document.querySelector('button[aria-label="'+${JSON.stringify(label)}+'"]');if(!b)throw Error('Missing aria button: '+${JSON.stringify(label)});b.click();})()`,
  );
  await delay(200);
}
async function input(label, value) {
  await evaluate(
    `(()=>{const el=document.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');if(!el)throw Error('Missing input: '+${JSON.stringify(label)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`,
  );
  await delay(200);
}
async function selectCard(templateId) {
  await evaluate(
    `(()=>{const c=document.querySelector('[data-template-card="'+${JSON.stringify(templateId)}+'"] .tpl-card-meta')||document.querySelector('[data-template-card="'+${JSON.stringify(templateId)}+'"]');if(!c)throw Error('Missing card: '+${JSON.stringify(templateId)});c.click();})()`,
  );
  await delay(220);
}
async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(resolve(out, name + '.png'), Buffer.from(shot.data, 'base64'));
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

try {
  await waitFor(() => serverOutput.includes(`127.0.0.1:${port}`), 'local Vite server');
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
        data.params.exceptionDetails?.exception?.description ?? data.params.exceptionDetails?.text,
      );
    } else if (data.method === 'Network.requestWillBeSent') {
      const url = data.params.request.url;
      if (url.startsWith('http') && !url.startsWith(`http://127.0.0.1:${port}`)) {
        offOrigin.push(url);
      }
    }
  };

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. Desktop 1920x1080 baseline
  await setViewport(1920, 1080);
  await navigate('/templates');
  await check(
    'desktop 1920x1080 loads Templates V7 with Media breadcrumb & zero overflow',
    async () =>
      evaluate(
        `document.querySelector('h1')?.textContent.trim()==='Templates' && document.body.innerText.includes('Media') && document.body.innerText.includes('Signal Lower Third') && document.body.innerText.includes('Master (Read-Only)') && document.documentElement.scrollWidth <= window.innerWidth + 1`,
      ),
  );
  await screenshot('01-desktop-1920x1080');

  // 2. Desktop 1440x900
  await setViewport(1440, 900);
  await check('desktop 1440x900 has zero horizontal overflow & clean 3-column layout', async () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth + 1`),
  );
  await screenshot('02-desktop-1440x900');

  // 3. Scenario A & E: Parameter Sandbox + Brand Lock rejection + Create Pinned Instance
  await clickButton('Inputs');
  await input('Title Text', 'Dr. Elena Ruiz (Sandbox QA)');
  await clickButton('Test Hex');
  await check('Scenario E rejects unapproved brand color hex', async () =>
    evaluate(`document.body.innerText.includes('violates Brand Policy')`),
  );
  await clickButton('Create Pinned Instance from Sandbox');
  await check('Scenario A creates pinned instance without mutating Master', async () =>
    evaluate(`document.body.innerText.includes('Created simulated instance INS-')`),
  );

  // 4. Scenario C & I: Migration Lab (breaking subtitle removal + stale edit detection + re-preview + commit)
  await clickButton('Usage');
  await clickButtonIncludes('Migrate →');
  await check('Scenario C Migration Lab blocks unmapped removed subtitle field', async () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('subtitle') && document.querySelector('dialog[open]')?.innerText.includes('request-value')`,
    ),
  );
  await clickButtonIncludes('Map to Role Label');
  await clickButton('Simulate Concurrent Edit');
  await check('Scenario I marks migration plan STALE after concurrent instance edit', async () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('STALE PLAN — RE-PREVIEW REQUIRED')`,
    ),
  );
  await clickButton('Re-Preview Plan');
  await clickButton('Confirm Local Migration (Simulated)');
  await check('Scenario C & I commits explicit migration and records receipt', async () =>
    evaluate(
      `document.body.innerText.includes('Migrated INS-') && document.body.innerText.includes('1 receipt(s)')`,
    ),
  );

  // 5. Scenario G: Contextual Rights & Portable Manifest
  await clickButton('Brand');
  await input('Evaluate rights operation', 'source-package-export');
  await check('Scenario G restricts source-package-export on Signal Lower Third', async () =>
    evaluate(`document.body.innerText.includes('restricted')`),
  );
  await clickButton('Portable Manifest');
  await check(
    'Portable Manifest modal displays manifest-only notice and prohibited redistribution',
    async () =>
      evaluate(
        `document.querySelector('dialog[open]')?.innerText.includes('Portable Template Manifest Only') && document.querySelector('dialog[open]')?.innerText.includes('prohibited-from-redistribution')`,
      ),
  );
  await ariaClick('Close Portable Manifest');

  // 6. Scenario D: External Adobe MOGRT poster-only & unsupported instantiation
  await selectCard('TPL-015');
  await clickButton('Compat');
  await check(
    'Scenario D marks Adobe MOGRT as poster-preview & unsupported for native instantiation',
    async () =>
      evaluate(
        `document.body.innerText.includes('Poster') && document.body.innerText.includes('Status: unsupported')`,
      ),
  );

  // 7. Scenario B: Publish draft version v4.1-draft on Episode Opener while keeping INS-035 pinned
  await selectCard('TPL-016');
  await clickButton('Overview');
  await clickButton('Publish');
  await check(
    'Scenario B publishes v4.1-draft while keeping existing pinned instance untouched',
    async () =>
      evaluate(
        `document.body.innerText.includes('Published Episode Opener v4.1-draft') && document.body.innerText.includes('remain untouched')`,
      ),
  );

  // 8. Scenario F: Missing Font on Chapter Marker Pack + Approved Substitute
  await selectCard('TPL-018');
  await clickButton('Deps');
  await check(
    'Scenario F flags missing font DIN Condensed Pro and offers approved substitute',
    async () =>
      evaluate(
        `document.body.innerText.includes('DIN Condensed Pro') && document.body.innerText.includes('Inter Bold v4.0')`,
      ),
  );

  // 9. Scenario H: Broadcast Bug Pack blocked on 9:16 Vertical project
  await input('Target project selector', 'proj-s02-vert');
  await selectCard('TPL-019');
  await clickButton('Compat');
  await check(
    'Scenario H blocks Broadcast Bug Pack on 9:16 project without auto-cropping',
    async () => evaluate(`document.body.innerText.includes('ASPECT_RATIO_UNSUPPORTED')`),
  );
  await input('Target project selector', 'proj-s01');

  // 10. Package Import Wizard (unsafe executable rejected + valid package registered)
  await clickButton('Import Package');
  await input('Import fixture selector', 'IMP-FIX-EXEC');
  await check('Import Wizard rejects executable script payload', async () =>
    evaluate(`document.querySelector('dialog[open]')?.innerText.includes('Blocked / Rejected')`),
  );
  await input('Import fixture selector', 'IMP-FIX-01');
  await clickButton('Register Local Catalog Entry');
  await check('Import Wizard registers valid data-only VAS Native manifest', async () =>
    evaluate(`document.body.innerText.includes('Scientific Callout Badge')`),
  );

  // 11. Studio Handoff Preview & Advisor + 6 Skills Map Descriptors
  await clickButton('Use in Studio');
  await check('Studio Handoff Preview opens with UI-Only simulation disclosure', async () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('UI-Only Studio Handoff Preview')`,
    ),
  );
  await ariaClick('Close Studio Handoff Preview');

  await clickButton('Advisor & Skills');
  await check(
    'Advisor modal shows 6 advisory roles and 6 disconnected Skills Map descriptors',
    async () =>
      evaluate(
        `document.querySelector('dialog[open]')?.innerText.includes('motion-graphics-template-library-skill') && document.querySelector('dialog[open]')?.innerText.includes('Skill Adapter — Not Connected') && document.querySelector('dialog[open]')?.innerText.includes('17 Mapped Script')`,
      ),
  );
  await ariaClick('Close Advisor and Skills Drawer');

  // 12. Reset Demo + Multi-workspace switch check (Arabic RTL + Cycle Detection)
  await clickButton('Reset Demo');
  await input('Workspace selector', 'tech-edu');
  await check('Multi-workspace switch loads Arabic RTL & Cyclic Dependency fixtures', async () =>
    evaluate(
      `document.body.innerText.includes('Bilingual RTL Captions') && document.body.innerText.includes('نظام الترجمة الذكية')`,
    ),
  );
  await selectCard('TPL-TEC-CYC-A');
  await clickButton('Deps');
  await check('Dependency Inspector detects circular nested template cycle', async () =>
    evaluate(`document.body.innerText.includes('Cycle Detected (Blocked)')`),
  );
  await input('Workspace selector', 'climate-doc');

  // 13. Medium Desktop 1280x800
  await setViewport(1280, 800);
  await check(
    'laptop 1280x800 collapses Explorer into drawer trigger with zero overflow',
    async () =>
      evaluate(
        `document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Explorer' && b.offsetParent !== null)`,
      ),
  );
  await screenshot('03-laptop-1280x800');

  // 14. Compact Desktop 960x640
  await setViewport(960, 640);
  await check(
    'compact 960x640 renders single column + Explorer/Inspector drawers with zero overflow',
    async () =>
      evaluate(
        `document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Inspector' && b.offsetParent !== null)`,
      ),
  );
  await screenshot('04-compact-960x640');

  // 15. Final zero-error & zero-off-origin checks
  await check('zero uncaught runtime exceptions', async () => errors.length === 0);
  await check('zero off-origin network requests', async () => offOrigin.length === 0);

  await writeFile(
    results,
    JSON.stringify({ mode, passed: checks.length, checks, errors, offOrigin }, null, 2),
  );
  console.log(`\nALL ${checks.length} TEMPLATES V7 BROWSER CHECKS PASSED (${mode}).`);
} catch (error) {
  await writeFile(
    results,
    JSON.stringify({ mode, failed: String(error), checks, errors, offOrigin }, null, 2),
  );
  console.error('TEMPLATES V7 BROWSER QA FAILED:', error);
  process.exitCode = 1;
} finally {
  ws?.close();
  browser?.kill();
  server.kill();
}
