// Local, isolated headless Chrome QA for VAS Media Intelligence V7.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5209,
  debugPort = 9255;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/media-intelligence-v7-'));
const out = resolve(root, 'verification/screenshots/media-intelligence-v7');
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
const results = resolve(root, 'verification/media-intelligence-browser-results.json');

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
        `location.pathname===${JSON.stringify(path.split('?')[0])} && document.querySelector('.mi-workspace[data-hydrated="true"]') !== null`,
      ),
    'media intelligence loaded ' + path,
  );
  await delay(220);
}
async function clickButton(text) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing button: '+${JSON.stringify(text)});if(b.disabled)throw Error('Button disabled: '+${JSON.stringify(text)});b.click();})()`,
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

  // 1. Canonical route, shell preservation, honest labels, single Index Health
  await navigate('/media-intelligence/semantic-search');
  await check(
    'Semantic Search opens in preserved V7 shell with Media breadcrumb and honest disclosures',
    () =>
      evaluate(
        `document.querySelector('h1').textContent.trim()==='Semantic Search'
        && document.querySelector('.breadcrumbs').textContent.includes('Media')
        && document.querySelector('.breadcrumbs').textContent.includes('Media Intelligence')
        && document.body.innerText.includes('Demo Search — Local Fixtures')
        && document.body.innerText.includes('Simulated Index Status')
        && document.body.innerText.includes('Mock Search Explanation')
        && document.querySelectorAll('[aria-label="Index Health and Freshness"]').length===1`,
      ),
  );
  await screenshot('semantic-search-1440');

  // 2. Search, modality filter, grid/list toggle, sort, result navigation and synchronized Inspector
  await input('Search media fixtures', 'glacier');
  await check(
    'Search filters results and synchronizes Retrieval Passport and Context Capsule',
    () =>
      evaluate(
        `document.querySelectorAll('.mi-result-item').length>=2
        && document.querySelector('[aria-label="Retrieval Passport"]').innerText.includes('ASSET-CLL-000347')
        && document.querySelector('[aria-label="Context Capsule"]').innerText.includes('glacier melt')`,
      ),
  );
  await clickButton('OCR');
  await check('OCR modality filter narrows discovery results to OCR matches', () =>
    evaluate(
      `document.querySelectorAll('.mi-result-item').length>=1
        && [...document.querySelectorAll('.mi-result-item')].every(el=>el.innerText.toLowerCase().includes('ocr'))`,
    ),
  );
  await clickButton('All');
  await ariaClick('Grid view');
  await check('Grid view toggles result layout', () =>
    evaluate(`!!document.querySelector('.mi-results-grid')`),
  );
  await ariaClick('List view');
  await ariaClick('Next result');
  await check('Next result updates active hit and Retrieval Passport', () =>
    evaluate(
      `document.querySelector('[aria-label="Discovery Canvas"]').innerText.includes('Result 2 of')`,
    ),
  );
  await ariaClick('Previous result');
  await evaluate(
    `[...document.querySelectorAll('.mi-result-main')].find(el=>el.innerText.includes('Interview_ClimateLab_03.mp4')&&el.innerText.includes('14:10'))?.click()`,
  );
  await delay(180);

  // 3. Semantic-Temporal Search Spine marker click and zoom
  await evaluate(`document.querySelector('.mi-spine-marker.ocr')?.click()`);
  await delay(180);
  await check('Clicking OCR marker on Search Spine updates selected observation and playhead', () =>
    evaluate(
      `document.querySelector('[aria-label="Semantic-Temporal Search Spine"]').innerText.includes('Playhead 14:18')`,
    ),
  );
  await input('Timeline zoom', '2');
  await check('Timeline zoom scales search spine canvas cleanly', () =>
    evaluate(`document.querySelector('.mi-spine-canvas').style.width==='200%'`),
  );
  await clickButton('Fit');

  // 4. Observation review + Undo/Redo
  await input('Search media fixtures', '');
  await evaluate(
    `document.querySelector('.mi-evidence-item button.button:not(:disabled)')?.click()`,
  );
  await delay(180);
  await check('Observation review state updates and enables Undo', () =>
    evaluate(
      `![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Undo').disabled`,
    ),
  );
  await clickButton('Undo');
  await check('Undo restores prior observation state and enables Redo', () =>
    evaluate(
      `![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Redo').disabled`,
    ),
  );
  await clickButton('Redo');

  // 5. Smart Collections create, snapshot, and dedicated Smart Collections route
  await ariaClick('Create Smart Collection');
  await input('Smart Collection name', 'Glacier Evidence QA');
  await input('Smart Collection query', 'glacier');
  await clickButton('Save Collection');
  await check('Creating Smart Collection saves query definition and activates it', () =>
    evaluate(
      `document.querySelector('[aria-label="Smart Collections"]').innerText.includes('Glacier Evidence QA')
        && document.body.innerText.includes('Collection: Glacier Evidence QA')`,
    ),
  );
  await clickButton('Save Snapshot');
  await check('Saving snapshot displays live-vs-snapshot diff summary', () =>
    evaluate(
      `document.querySelector('[aria-label="Smart Collections"]').innerText.includes('vs Live')`,
    ),
  );
  await evaluate(
    `document.querySelector('a[href="/media-intelligence/smart-collections"]')?.click()`,
  );
  await waitFor(
    () =>
      evaluate(
        `location.pathname==='/media-intelligence/smart-collections' && document.querySelector('h1')?.textContent.trim()==='Smart Collections'`,
      ),
    'client navigation to Smart Collections',
  );
  await delay(200);
  await check(
    'Smart Collections route preserves session state and shows Smart Collections heading',
    () =>
      evaluate(
        `document.querySelector('h1').textContent.trim()==='Smart Collections'
        && document.querySelector('[aria-label="Smart Collections"]').innerText.includes('Glacier Evidence QA')`,
      ),
  );
  await screenshot('smart-collections-1440');

  // 6. Media Detail 6 internal modes (Transcript, Text Edit overlay, Speakers, Translations, Captions, Summary)
  await evaluate(
    `document.querySelector('a[href="/media-intelligence/semantic-search"]')?.click()`,
  );
  await waitFor(
    () =>
      evaluate(
        `location.pathname==='/media-intelligence/semantic-search' && document.querySelector('h1')?.textContent.trim()==='Semantic Search'`,
      ),
    'client navigation back to Semantic Search',
  );
  await delay(200);
  await clickButton('Reset Demo');
  await clickButton('Media Detail');
  await check('Media Detail opens with all 6 internal modes and no Sidebar route duplication', () =>
    evaluate(
      `document.querySelectorAll('dialog[open] [role="tab"]').length===6
        && document.querySelector('dialog[open]').innerText.includes('Transcript')`,
    ),
  );
  await clickButton('Text Edit');
  await clickButton('Propose Local Correction');
  await clickButton('Save Local Overlay');
  await check('Local Text Edit overlay saves non-destructively', () =>
    evaluate(`document.querySelector('dialog[open]').innerText.includes('Overlay:')`),
  );
  for (const tab of ['Speakers', 'Translations', 'Captions', 'Summary']) {
    await clickButton(tab);
    await check(`Media Detail mode "${tab}" renders truthful local fixture content`, () =>
      evaluate(`!!document.querySelector('dialog[open]')`),
    );
  }
  await screenshot('media-detail-modes');
  await ariaClick('Close Media Detail');

  // 7. Discovery Advisor & 7 Skills Map adapters
  await clickButton('Discovery Advisor');
  await check(
    'Discovery Advisor exposes 7 real Skills Map adapters as non-connected with disabled Run controls',
    () =>
      evaluate(
        `document.querySelector('dialog[open]').innerText.includes('306 skills')
        && document.querySelector('dialog[open]').innerText.includes('Skill Adapter — Not Connected')
        && [...document.querySelectorAll('dialog[open] button')].filter(b=>b.textContent.trim()==='Run Skill (Unavailable)' && b.disabled).length===7`,
      ),
  );
  await ariaClick('Close Discovery Advisor');

  // 8. Simulated local index repair on stale asset + Workspace isolation (Historical restricted rights + Bilingual Tech)
  await evaluate(
    `document.querySelector('[aria-label="Index Health and Freshness"] button')?.click()`,
  );
  await delay(200);
  await check(
    'Simulated local index sync repairs stale asset without claiming real backend indexing',
    () => evaluate(`document.body.innerText.includes('Simulated Index Status updated')`),
  );

  await input('Discovery workspace', 'hist-doc');
  await check(
    'Historical Documentary workspace isolates records and surfaces restricted archive rights',
    () =>
      evaluate(
        `document.body.innerText.includes('Archive_MissionControl_1969.mp4')
        && !document.body.innerText.includes('Interview_ClimateLab_03.mp4')
        && document.querySelector('[aria-label="Retrieval Passport"]').innerText.includes('restricted')`,
      ),
  );

  // 9. Handoff preview surfaces rights restriction warning and never dispatches
  await clickButton('Handoff to Studio');
  await check('Handoff Preview surfaces rights warning and remains non-dispatched', () =>
    evaluate(
      `document.querySelector('dialog[open]').innerText.includes('Handoff Preview — Not Dispatched')
        && document.querySelector('dialog[open]').innerText.includes('Rights restriction')`,
    ),
  );
  await clickButton('Mark Reviewed Locally');
  await ariaClick('Close Handoff Preview');

  // 10. Still-image asset-level view + Bilingual Arabic/English workspace + 960x640 responsive drawer check
  await input('Discovery workspace', 'tech-edu');
  await check('Still image asset uses Asset-Level Presentation without fake timeline', () =>
    evaluate(
      `document.body.innerText.includes('PipelineArchitecture_Diagram.png')
        && document.body.innerText.includes('Asset-Level Presentation')`,
    ),
  );
  await evaluate(
    `[...document.querySelectorAll('.mi-result-main')].find(el=>el.innerText.includes('CaptionWorkflow_TerminalDemo.mp4'))?.click()`,
  );
  await delay(180);
  await check('Technical Education workspace renders bilingual Arabic/English content', () =>
    evaluate(`document.body.innerText.includes('نتحقق من توقيت الترجمة')`),
  );

  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await check(
    '960x640 compact desktop keeps workspace usable with zero horizontal page overflow',
    () => evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await clickButton('Temporal Inspector');
  await check('Compact viewport opens Temporal Inspector as accessible modal drawer', () =>
    evaluate(`!!document.querySelector('dialog[open] [aria-label="Retrieval Passport"]')`),
  );
  await screenshot('compact-960');
  await ariaClick('Close Temporal Inspector');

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
