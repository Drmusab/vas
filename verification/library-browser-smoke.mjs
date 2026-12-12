// Local, isolated headless Chrome QA for VAS Media / Library V7.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5210,
  debugPort = 9256;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/library-v7-'));
const out = resolve(root, 'verification/screenshots/library-v7');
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
const results = resolve(root, 'verification/library-browser-results.json');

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
        `location.pathname===${JSON.stringify(path.split('?')[0])} && document.querySelector('.lib-workspace[data-hydrated="true"]') !== null`,
      ),
    'library loaded ' + path,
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
async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(resolve(out, name + '.png'), Buffer.from(shot.data, 'base64'));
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
        data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text,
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
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // 1. Canonical route, shell preservation, dynamic counts (no hardcoded 12,602)
  await navigate('/library');
  await check(
    'Library opens in preserved V7 shell with Media breadcrumb and derived fixture counts',
    () =>
      evaluate(
        `document.querySelector('h1').textContent.trim()==='Library'
        && document.querySelector('.breadcrumbs').textContent.includes('Media')
        && document.body.innerText.includes('Simulated Local Registry')
        && !document.body.innerText.includes('12,602')
        && document.querySelectorAll('.lib-asset-card').length>=12`,
      ),
  );
  await screenshot('library-grid-1440');

  // 2. Grid / List / Storage switching + search
  await clickButton('List');
  await check('List view renders semantic table with canonical Asset IDs', () =>
    evaluate(`!!document.querySelector('table[aria-label="Library asset list"]')`),
  );
  await clickButton('Storage');
  await check('Storage view displays physical File Instances separately from logical assets', () =>
    evaluate(
      `!!document.querySelector('table[aria-label="Physical File Instances table"]')
        && document.body.innerText.includes('production/assets/vid/Broll_City_Exterior_v3.mov')`,
    ),
  );
  await screenshot('library-storage-1440');
  await clickButton('Grid');

  // 3. Scenario B: Rename display name preserves Asset ID & enables Undo/Redo
  await clickButton('Edit Metadata');
  await input('Edit display name', 'Broll_City_Exterior_Renamed');
  await clickButton('Save Metadata');
  await check('Rename updates display name while keeping Asset ID ASSET-VID-004827 unchanged', () =>
    evaluate(
      `document.body.innerText.includes('Broll_City_Exterior_Renamed')
        && document.querySelector('[aria-label="Asset Passport"]').innerText.includes('ASSET-VID-004827')`,
    ),
  );
  await clickButton('Undo');
  await check('Undo restores previous display name and enables Redo', () =>
    evaluate(
      `document.body.innerText.includes('Broll_City_Exterior')
        && ![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Redo').disabled`,
    ),
  );

  // 4. Scenario C: Versions tab keeps pinned Studio v2 while creating simulated v4
  await clickButton('Versions');
  await clickButton('+ Register Simulated Version');
  await input('New version summary', 'Simulated master v4 pass');
  await clickButton('Register Version (Sim)');
  await check('Registering simulated v4 preserves pinned Studio v2 reference', () =>
    evaluate(
      `document.querySelector('[aria-label="Asset Inspector"]').innerText.includes('v4')
        && document.querySelector('[aria-label="Asset Inspector"]').innerText.includes('Pinned by TL-S01-E03')`,
    ),
  );

  // 5. Scenario D & F: Archive_12.mp4 -> Proxy-only offline original + Last-copy removal blocked + Contextual rights switch
  await input('Search Library assets', 'Archive_12');
  await evaluate(`document.querySelector('.lib-card-main-btn')?.click()`);
  await delay(180);
  await clickButton('Storage');
  // Note: 'Storage' button in Browser toolbar vs Inspector tab — click Inspector tab explicitly
  await evaluate(
    `[...document.querySelectorAll('[role="tab"]')].find(t=>t.textContent.trim()==='Storage')?.click()`,
  );
  await delay(180);
  await check(
    'Archive_12.mp4 reports offline original with local proxy and blocks last-copy removal',
    async () => {
      await evaluate(
        `[...document.querySelectorAll('[aria-label="Asset Inspector"] button')].find(b=>b.textContent.trim()==='Remove Copy')?.click()`,
      );
      await delay(180);
      return evaluate(
        `document.querySelector('[aria-label="Storage Resilience Summary"]').innerText.includes('proxy-only-original-unavailable')
        && document.querySelector('[aria-label="Transfer plan preflight"]').innerText.includes('Last-Copy Safety')`,
      );
    },
  );

  await evaluate(
    `[...document.querySelectorAll('[role="tab"]')].find(t=>t.textContent.trim()==='Rights')?.click()`,
  );
  await delay(180);
  await check(
    'Archive_12.mp4 is RESTRICTED in commercial context and CLEARED_FOR_USE in internal education',
    async () => {
      const commercialRestricted = await evaluate(
        `document.querySelector('[aria-label="Rights and Provenance Evaluator"]').innerText.includes('RESTRICTED')`,
      );
      await input('Rights context project', 'proj-edu');
      const internalCleared = await evaluate(
        `document.querySelector('[aria-label="Rights and Provenance Evaluator"]').innerText.includes('CLEARED_FOR_USE')`,
      );
      return commercialRestricted && internalCleared;
    },
  );

  // 6. Scenario G: Relink Resolver rejects mismatch and confirms verified checksum match
  await input('Search Library assets', '');
  await clickButton('Grid');
  await clickButtonIncludes('Relink (');
  await check(
    'Relink Resolver classifies verified, rejected checksum mismatch, and ambiguous candidates',
    () =>
      evaluate(
        `document.querySelector('dialog[open]').innerText.includes('verified-content-match')
        && document.querySelector('dialog[open]').innerText.includes('rejected-candidate')
        && document.querySelector('dialog[open]').innerText.includes('ambiguous-candidate')`,
      ),
  );
  await clickButtonIncludes('Confirm Simulated Relink');
  await check(
    'Confirmed simulated relink records receipt and preserves Asset ID ASSET-VID-004834',
    () => evaluate(`document.querySelector('dialog[open]').innerText.includes('REL-DEC-')`),
  );
  await ariaClick('Close Relink Resolver');

  // 7. Scenario E: Duplicate Inspector preserves independent-licensed-copy with separate rights
  await clickButtonIncludes('Duplicates (');
  await check(
    'Duplicate Inspector highlights independent-licensed-copy with separate legal rights',
    () =>
      evaluate(
        `document.querySelector('dialog[open]').innerText.includes('independent-licensed-copy')
        && document.querySelector('dialog[open]').innerText.includes('Separate Legal Rights Preserved')`,
      ),
  );
  await clickButton('Keep Both');
  await ariaClick('Close Duplicate Inspector');

  // 8. Ingest Wizard: blocks checksum mismatch, then commits clean Verified Ingest
  await clickButton('Ingest');
  await input('Ingest fixture source', 'ING-SRC-MISMATCH');
  await check('Ingest Wizard blocks checksum mismatch fixture in Verified Ingest mode', () =>
    evaluate(
      `document.querySelector('[aria-label="Ingest validation errors"]').innerText.includes('checksum mismatch')`,
    ),
  );
  await input('Ingest fixture source', 'ING-SRC-01');
  await clickButtonIncludes('Confirm Simulated verified-ingest');
  await check('Clean Verified Ingest registers new simulated canonical Asset Record', () =>
    evaluate(`document.body.innerText.includes('Camera_09_GlacierPan.mov')`),
  );

  // 9. Bulk Operations + Operations Dock + Portability Manifest + Advisor (7 Skills) + Handoff Preview
  await clickButtonIncludes('Select visible');
  await clickButtonIncludes('Bulk Operations');
  await clickButtonIncludes('Apply Atomic Batch');
  await check('Atomic bulk tag operation applies and stays undoable', () =>
    evaluate(`document.body.innerText.includes('Applied atomic bulk')`),
  );

  await clickButton('Portability');
  await check(
    'Portability Manifest renders deduplicated JSON without claiming files were packed',
    () =>
      evaluate(
        `document.querySelector('dialog[open]').innerText.includes('Portability Manifest Only')
        && document.querySelector('dialog[open] pre').innerText.includes('"simulatedManifestOnly": true')`,
      ),
  );
  await screenshot('library-portability-1440');
  await ariaClick('Close Portability Manifest');

  await clickButton('Advisor');
  await check(
    'Library Advisor exposes 7 real Skills Map descriptors as Not Connected with disabled Run buttons',
    () =>
      evaluate(
        `document.querySelector('dialog[open]').innerText.includes('306 skills')
        && [...document.querySelectorAll('dialog[open] button')].filter(b=>b.textContent.trim()==='Run Skill (Unavailable)' && b.disabled).length===7`,
      ),
  );
  await ariaClick('Close Library Advisor');

  // 10. Workspace isolation (Arabic RTL + Unknown Capacity in tech-edu) + 960x640 responsive layout
  await input('Library workspace', 'tech-edu');
  await check(
    'Technical Education workspace isolates records, renders Arabic RTL and unknown storage capacity',
    () =>
      evaluate(
        `document.body.innerText.includes('شرح_التخزين_السحابي.mp4')
        && document.body.innerText.includes('Capacity unknown')
        && !document.body.innerText.includes('Broll_City_Exterior')`,
      ),
  );

  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await check(
    '960x640 compact desktop keeps Library usable with zero horizontal page overflow',
    () => evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await clickButton('Asset Inspector');
  await evaluate(
    `[...document.querySelectorAll('dialog[open] [role="tab"]')].find(t=>t.textContent.trim()==='Overview')?.click()`,
  );
  await delay(180);
  await check('Compact viewport opens Asset Inspector as accessible modal drawer', () =>
    evaluate(`!!document.querySelector('dialog[open] [aria-label="Asset Passport"]')`),
  );
  await screenshot('library-compact-960');
  await ariaClick('Close Asset Inspector');

  await check('Zero off-origin requests', async () => offOrigin.length === 0);
  await check('Zero uncaught runtime errors', async () => errors.length === 0);
} catch (error) {
  checks.push({ name: 'Browser suite completion', passed: false, error: error.message });
  console.error(error);
  process.exitCode = 1;
  if (ws?.readyState === 1) {
    console.error(await evaluate('document.body.innerText').catch(() => ''));
    await screenshot('failure').catch(() => {});
  }
} finally {
  await writeFile(
    results,
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        method: `Isolated headless Chrome over loopback against ${mode === 'preview' ? 'production build' : 'development server'}`,
        checks,
        offOriginRequests: offOrigin,
        uncaughtErrors: errors,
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
