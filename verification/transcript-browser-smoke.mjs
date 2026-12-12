// Local, isolated headless Chrome QA. No user browser profile, providers or network sites are used.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
const root = resolve(import.meta.dirname, '..'),
  port = 5192,
  debugPort = 9238;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/transcript-browser-'));
const out = resolve(root, 'verification/screenshots/transcript-v3');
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
  { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
);
let serverOutput = '';
server.stdout.on('data', (chunk) => (serverOutput += chunk));
server.stderr.on('data', (chunk) => (serverOutput += chunk));
let browser, ws;
const checks = [],
  errors = [],
  pending = new Map();
let sequence = 0;
const results = resolve(root, 'verification/transcript-browser-results.json');
async function waitFor(fn, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return;
    } catch {
      /* Keep waiting for this bounded observable condition. */
    }
    await delay(120);
  }
  throw new Error(`Timed out: ${label}`);
}
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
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
async function navigate(path = '/pre-production/transcript') {
  await command('Page.navigate', { url: 'http://127.0.0.1:' + port + path });
  await waitFor(
    () => evaluate('document.querySelector(\'.transcript-workspace[data-hydrated="true"]\')'),
    'Transcript hydration',
  );
  await delay(350);
}
async function click(text) {
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!e)throw Error('Button missing: '+${JSON.stringify(text)});if(e.disabled)throw Error('Button disabled: '+${JSON.stringify(text)});e.click();})()`,
  );
  await delay(180);
}
async function ariaClick(label) {
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll('button')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)});if(!e)throw Error('Missing labeled button');e.click();})()`,
  );
  await delay(180);
}
async function select(label, value) {
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll('select')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)});if(!e)throw Error('Missing select');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(180);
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
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const p = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) p?.reject(new Error(data.error.message));
      else p?.resolve(data.result);
    } else if (data.method === 'Runtime.exceptionThrown')
      errors.push(
        data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text,
      );
  };
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  async function input(label, value) {
    await evaluate(
      `(()=>{const e=[...document.querySelectorAll('input,textarea')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)});if(!e)throw Error('Missing input '+${JSON.stringify(label)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await delay(150);
  }
  async function checkbox(text) {
    await evaluate(
      `(()=>{const l=[...document.querySelectorAll('label')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!l)throw Error('Missing checkbox');l.querySelector('input').click();})()`,
    );
    await delay(150);
  }
  await command('Network.enable');
  const requests = [];
  const onmessage = ws.onmessage;
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.method === 'Network.requestWillBeSent') requests.push(data.params.request.url);
    onmessage(event);
  };
  await navigate();
  await check('Explicit transcript route reuses one global navigation and renders CT project', () =>
    evaluate(
      `document.querySelectorAll('nav[aria-label="Main navigation"]').length===1&&document.querySelector('h1').textContent.includes('Transcript Intelligence')&&document.querySelector('select[aria-label="Active transcript project"]').value==='ct-transcript'`,
    ),
  );
  await check('Mock disclosure and unavailable playback are explicit', () =>
    evaluate(
      `document.querySelector('.tx-disclosure').textContent.includes('fixtures')&&document.querySelector('.tx-playback button').disabled&&document.querySelector('select[aria-label="Playback speed"]').disabled`,
    ),
  );
  await check('All five editorial roles and eight inspector views render', () =>
    evaluate(
      `document.querySelectorAll('.tx-recommendation').length===5&&document.querySelector('select[aria-label="Inspector view"]').options.length===8`,
    ),
  );
  await screenshot('ct-desktop');
  await check('Transcript and source viewer share the main desktop row', () =>
    evaluate(
      `Math.abs(document.querySelector('.tx-media').getBoundingClientRect().top-document.querySelector('.tx-editor').getBoundingClientRect().top)<2`,
    ),
  );
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(150);
  await screenshot('ct-wide');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await evaluate(
    `document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true}))`,
  );
  await check('Slash shortcut focuses transcript search', () =>
    evaluate(`document.activeElement.id==='transcript-search'`),
  );
  await evaluate(
    `document.activeElement.blur();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true}))`,
  );
  await delay(150);
  await check('Alt-arrow shortcut moves selection between segments', () =>
    evaluate(`document.querySelector('.tx-segment.selected').dataset.segmentId==='ct-s4'`),
  );
  await ariaClick('Select segment ct-s4');
  await check('Segment selection synchronizes preview position', () =>
    evaluate(
      `document.querySelector('.tx-segment.selected').dataset.segmentId==='ct-s4'&&document.querySelector('input[aria-label="Preview time"]').value==='46000'`,
    ),
  );
  await input('Search transcript and observations', 'midline shift');
  await check('Speech search filters segments and highlights matches', () =>
    evaluate(
      `document.querySelectorAll('.tx-segment').length===1&&document.querySelector('.tx-result mark').textContent.toLowerCase()==='midline shift'`,
    ),
  );
  await evaluate(`document.querySelector('.tx-result').click()`);
  await delay(150);
  await check('Phrase result selects exact fixture words and seeks their original time', () =>
    evaluate(
      `document.querySelector('.tx-selection-summary').textContent.includes('2 words selected')&&Number(document.querySelector('input[aria-label="Preview time"]').value)>28000`,
    ),
  );
  await click('Clear filters');
  await select('Speaker filter', 'ct-expert');
  await check('Speaker filter narrows to attributed source segments', () =>
    evaluate(
      `document.querySelectorAll('.tx-segment').length===2&&[...document.querySelectorAll('.tx-speaker')].every(e=>e.textContent==='Expert')`,
    ),
  );
  await click('Clear filters');
  await input('Search from seconds', '28');
  await input('Search to seconds', '46');
  await check('Time filter excludes adjacent segments at boundaries', () =>
    evaluate(
      `document.querySelectorAll('.tx-segment').length===1&&document.querySelector('.tx-segment').dataset.segmentId==='ct-s3'`,
    ),
  );
  await click('Clear filters');
  await checkbox('Word selection');
  await input('Search from seconds', '');
  await check('Invalid or empty time filters show an error and suppress results', () =>
    evaluate(
      `document.querySelector('.tx-search [role="alert"]').textContent.includes('valid time range')&&document.querySelectorAll('.tx-segment').length===0`,
    ),
  );
  await click('Clear filters');
  await ariaClick('Select word midline in ct-s3');
  await evaluate(
    `document.querySelector('button[aria-label="Select word shift in ct-s3"]').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}))`,
  );
  await delay(150);
  await check('Shift-click selects a contiguous word range', () =>
    evaluate(`document.querySelectorAll('.tx-word.chosen').length===2`),
  );
  await click('Save Quote');
  await check('Quote captures speaker, exact excerpt and media lineage', () =>
    evaluate(
      `document.querySelector('.tx-inspector-body').textContent.includes('midline shift')&&document.querySelector('.tx-inspector-body').textContent.includes('ct-media')&&document.querySelector('.tx-inspector-body').textContent.includes('ct-transcript · r1')`,
    ),
  );
  await click('Create Clip Proposal');
  await ariaClick('Select segment ct-s6');
  await click('Add selected excerpt');
  await ariaClick('Move excerpt 2 earlier');
  await check('Edit proposal supports reordered excerpts and excluded ranges', () =>
    evaluate(
      `document.querySelector('.tx-excerpts li').textContent.includes('ct-s6')&&document.querySelector('.tx-inspector-body summary').textContent.includes('Excluded source ranges')`,
    ),
  );
  await click('Approve proposal');
  await click('Preview Studio handoff');
  await check('Approved assembly opens a Studio preview without applying it', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('Applied to downstream production: no.')&&document.querySelector('dialog[open]').textContent.includes('ct-media')`,
    ),
  );
  await click('Approve local preview');
  await ariaClick('Close transcript dialog');
  await ariaClick('Select segment ct-s3');
  await click('Mark Key Moment');
  await check('Mark moment creates a linked record and derived count', () =>
    evaluate(
      `document.querySelector('.tx-segment.selected').textContent.includes('Key moment')&&document.querySelectorAll('.tx-metrics strong')[1].textContent==='1'`,
    ),
  );
  await click('Add Comment');
  await input('Comment text', 'Keep the measurement and source context together.');
  await click('Save comment');
  await check('Comment is stored in the contextual moment inspector', () =>
    evaluate(
      `document.querySelector('.tx-inspector-body').textContent.includes('Keep the measurement and source context together.')`,
    ),
  );
  await click('Add to Script');
  await check('Script handoff retains claim IDs and original segment reference', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('ct-claim-1')&&document.querySelector('dialog[open]').textContent.includes('ct-s3')`,
    ),
  );
  await ariaClick('Close transcript dialog');
  await click('Add to Storyboard');
  await check('Storyboard handoff is a separate structured preview', () =>
    evaluate(`document.querySelector('dialog[open] h2').textContent.includes('Storyboard')`),
  );
  await ariaClick('Close transcript dialog');
  await click('Correct Text');
  await input(
    'Corrected text',
    'The teaching example describes a midline shift; confirm the measurement against the original source.',
  );
  await input('Correction reason', 'Clarify the source limitation.');
  await click('Save correction');
  await check('Correction updates revision and reports affected downstream references', () =>
    evaluate(
      `document.querySelector('.tx-context-meta').textContent.includes('Revision 2')&&document.querySelector('.tx-inspector-body').textContent.includes('linked uses flagged for review')&&document.querySelector('.tx-segment.selected').textContent.includes('Corrected · segment timing')`,
    ),
  );
  await select('Inspector view', 'quotes');
  await check('Captured quote survives correction and is flagged for review', () =>
    evaluate(
      `document.querySelector('.tx-inspector-body blockquote').textContent==='midline shift'&&document.querySelector('.tx-inspector-body').textContent.includes('needs review')`,
    ),
  );
  await select('Inspector view', 'edit');
  await check('Stale approved proposal cannot be handed off after correction', () =>
    evaluate(
      `[...document.querySelectorAll('.tx-inspector button')].find(b=>b.textContent==='Preview Studio handoff').disabled`,
    ),
  );
  await click('Undo');
  await check('Undo restores source revision and removes correction impacts', () =>
    evaluate(
      `document.querySelector('.tx-context-meta').textContent.includes('Revision 1')&&!document.querySelector('.tx-segment.selected').textContent.includes('Corrected · segment timing')`,
    ),
  );
  await click('Inspect Evidence');
  await click('Create review request');
  await check('Research review creates a local unsent preview', () =>
    evaluate(
      `document.querySelector('.tx-inspector-body').textContent.includes('local preview, not sent')`,
    ),
  );
  await evaluate(`document.querySelector('.tx-reference-list button').click()`);
  await delay(150);
  await check('Evidence references open contextual details without network navigation', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('Mock source · not verified')&&document.querySelector('dialog[open]').textContent.includes('ct-ref-1')`,
    ),
  );
  await ariaClick('Close transcript dialog');
  await select('Inspector view', 'council');
  await evaluate(
    `document.querySelectorAll('.tx-recommendation')[0].querySelectorAll('.button')[0].click()`,
  );
  await delay(150);
  await check('Recommendation approval changes review state', () =>
    evaluate(`document.querySelector('.tx-recommendation .tx-status').textContent==='approved'`),
  );
  await evaluate(
    `document.querySelectorAll('.tx-recommendation')[1].querySelectorAll('.button')[1].click()`,
  );
  await delay(150);
  await check('Recommendation rejection is represented independently', () =>
    evaluate(
      `document.querySelectorAll('.tx-recommendation .tx-status')[1].textContent==='rejected'`,
    ),
  );
  await click('Use suggestion');
  await check('Approved suggestion creates a local moment', () =>
    evaluate(`document.querySelectorAll('.tx-metrics strong')[1].textContent==='2'`),
  );
  await select('Inspector view', 'concepts');
  await evaluate(`document.querySelectorAll('.tx-concept')[1].click()`);
  await delay(150);
  await check('Concept focus highlights related transcript context', () =>
    evaluate(
      `document.querySelectorAll('.tx-segment').length===2&&document.querySelector('.tx-concept.active').textContent.includes('Midline shift')`,
    ),
  );
  await click('Clear concept focus');
  await input('Inspector width', '390');
  await check('Inspector resizing changes desktop grid width', () =>
    evaluate(
      `Math.abs(document.querySelector('.tx-inspector').getBoundingClientRect().width-390)<2`,
    ),
  );
  await ariaClick('Collapse inspector');
  await check('Inspector collapses without removing the editor', () =>
    evaluate(`!document.querySelector('.tx-inspector')&&document.querySelector('.tx-editor')`),
  );
  await click('Inspector');
  await select('Transcript language', 'ar');
  await select('Inspector view', 'details');
  await check('Arabic transcript view renders RTL and exposes a separate translation editor', () =>
    evaluate(
      `document.querySelector('.tx-segment-text').dir==='rtl'&&document.querySelector('textarea[aria-label="Translation text"]').dir==='rtl'`,
    ),
  );
  await input('Translation text', 'هذه ترجمة تعليمية معدلة للمراجعة.');
  await click('Save translation revision');
  await check('Translation revision does not alter source transcript revision', () =>
    evaluate(
      `document.querySelector('.tx-translation').textContent.includes('Translation r2')&&document.querySelector('.tx-context-meta').textContent.includes('Revision 1')&&document.querySelector('.tx-segment.selected').textContent.includes('هذه ترجمة تعليمية')`,
    ),
  );
  await screenshot('ct-arabic');
  await select('Active transcript project', 'vsa-transcript');
  await check('Non-medical example includes Arabic, English and mixed original segments', () =>
    evaluate(
      `document.querySelector('.tx-project').textContent.includes('Bilingual workshop')&&document.querySelector('[data-segment-id="vsa-s2"] .tx-segment-text').dir==='rtl'&&document.querySelector('[data-segment-id="vsa-s3"]').textContent.includes('Before the handoff،')`,
    ),
  );
  await input('Search transcript and observations', 'nothing matches this query');
  await check('Empty search and editor states offer recovery', () =>
    evaluate(
      `document.querySelector('.tx-results').textContent.includes('No matching results')&&document.querySelector('.tx-editor').textContent.includes('No segments in this view')`,
    ),
  );
  await click('Reset search');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 700,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await check('960px desktop fits without horizontal page overflow', () =>
    evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await screenshot('vsa-960');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await check('390px layout fits without horizontal page overflow', () =>
    evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await screenshot('transcript-390');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate();
  await check('Reload resets transcript changes to fixtures without transcript storage', () =>
    evaluate(
      `document.querySelector('.tx-context-meta').textContent.includes('Revision 1')&&document.querySelectorAll('.tx-metrics strong')[1].textContent==='0'&&Object.keys(localStorage).every(k=>!k.includes('transcript'))`,
    ),
  );
  await check('Transcript requests stay on the local frontend origin', async () =>
    requests.every(
      (url) =>
        url.startsWith('http://127.0.0.1:5192') ||
        url.startsWith('data:') ||
        url.startsWith('blob:'),
    ),
  );
  await check('No uncaught browser runtime errors', async () => errors.length === 0);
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
        method: `Isolated headless Chrome over loopback; DOM-driven UI tests against ${mode === 'preview' ? 'production build' : 'development server'}`,
        checks,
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
