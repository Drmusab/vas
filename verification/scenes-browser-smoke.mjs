// Local, isolated headless Chrome QA. No user browser profile, providers or network sites are used.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
const root = resolve(import.meta.dirname, '..'),
  port = 5193,
  debugPort = 9239;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/scenes-browser-'));
const out = resolve(root, 'verification/screenshots/scenes-v3.1');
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
const results = resolve(root, 'verification/scenes-browser-results.json');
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
async function navigate(path = '/pre-production/story/scenes-topics') {
  await command('Page.navigate', { url: 'http://127.0.0.1:' + port + path });
  await waitFor(
    () => evaluate('document.querySelector(\'.scenes-workspace[data-hydrated="true"]\')'),
    'Scenes hydration',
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
  async function cssClick(selector) {
    await evaluate(
      `(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});if(e.disabled)throw Error('Disabled '+${JSON.stringify(selector)});e.click()})()`,
    );
    await delay(160);
  }
  async function inCard(id, text) {
    await evaluate(
      `(()=>{const c=document.querySelector('[data-opportunity-id="'+${JSON.stringify(id)}+'"]');const b=[...c.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b||b.disabled)throw Error('Unavailable card action');b.click()})()`,
    );
    await delay(160);
  }
  async function viewport(width, height = 1000) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(180);
  }
  await navigate();
  await check('Canonical Story Intelligence route reuses global shell and opens scene 4', () =>
    evaluate(
      `document.querySelectorAll('nav[aria-label="Main navigation"]').length===1 && document.querySelector('h1').textContent.includes('Scenes & Topics') && document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-4'`,
    ),
  );
  await check('Counts derive from records and mock disclosure is visible', () =>
    evaluate(
      `[...document.querySelectorAll('.st-metrics strong')].map(e=>e.textContent).join('|')==='8|14|28|3|92.0%' && document.querySelector('.st-disclosure').textContent.includes('reset on reload')`,
    ),
  );
  await screenshot('ct-desktop');
  await viewport(1920, 1080);
  await screenshot('ct-wide');
  await check('Wide workspace keeps explorers, matrix and advisor within page', () =>
    evaluate(
      `document.documentElement.scrollWidth<=innerWidth && document.querySelector('.st-relationships').getBoundingClientRect().left>document.querySelector('.st-topic-explorer').getBoundingClientRect().left`,
    ),
  );
  await viewport(1440);
  await ariaClick('Select scene 5');
  await check('Scene selection synchronizes timeline, source preview, matrix and advisor', () =>
    evaluate(
      `document.querySelector('.st-scene-block.selected').getAttribute('aria-label').includes('scene 5:') && document.querySelector('[aria-label="Timeline position"]').value==='310000' && document.querySelector('.st-inspector h3').textContent.includes('Midline Shift') && document.querySelector('.st-advisor-body .st-kicker').textContent.includes('5') && document.querySelector('.st-matrix thead th.selected button').textContent==='05'`,
    ),
  );
  await ariaClick('Select topic Midline Shift');
  await check('Topic selection exposes separate occurrence and scene counts', () =>
    evaluate(
      `document.querySelector('.st-topic-row.selected').querySelector('small').textContent.trim().split(' ').filter(Boolean).join(' ').includes('3 scenes · 5 occurrences') && document.querySelectorAll('.st-topic-track').length===1 && document.querySelector('.st-inspector-body').textContent.includes('occurrences across')`,
    ),
  );
  await ariaClick('Occurrence ct-long-occ-cross');
  await check('Cross-boundary occurrence highlights both scenes and seeks exact source time', () =>
    evaluate(
      `document.querySelectorAll('.st-scene-block.related').length===2 && document.querySelector('[aria-label="Timeline position"]').value==='298000' && document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-4'`,
    ),
  );
  await cssClick('.st-matrix-cell[aria-label^="Inspect Midline Shift in scene 4:"]');
  await check('Matrix opens overlap, fixture strength, review and evidence separately', () =>
    evaluate(
      `document.querySelector('[aria-label="Scene inspector view"]').value==='relationship' && ['Temporal overlap','Semantic strength','Editorial review','Evidence'].every(t=>document.querySelector('.st-inspector-body').textContent.includes(t))`,
    ),
  );
  await evaluate(
    `const matrixButton=document.querySelector('.st-matrix-cell.active');matrixButton.focus();matrixButton.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));`,
  );
  await check('Matrix arrow keys move keyboard focus between scene columns', () =>
    evaluate(
      `document.activeElement.getAttribute('aria-label').startsWith('Inspect Midline Shift in scene 5:')`,
    ),
  );
  await evaluate(
    `document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));`,
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13,
  });
  await delay(150);
  await input(
    'Relationship review rationale',
    'Reviewed the current source mentions for this scene.',
  );
  await click('Approve relationship');
  await check('Relationship review updates shared matrix', () =>
    evaluate(
      `document.querySelector('.st-matrix-cell[aria-label^="Inspect Midline Shift in scene 4:"]').getAttribute('aria-label').endsWith('approved')`,
    ),
  );
  await click('Reject relationship');
  await check('Rejected relationship remains inspectable with a distinct mark', () =>
    evaluate(
      `document.querySelector('.st-matrix-cell[aria-label^="Inspect Midline Shift in scene 4:"]').textContent==='×'`,
    ),
  );
  await click('Undo');
  await input('Search topics and aliases', 'midline displacement');
  await check('Topic alias search filters explorer and matrix together', () =>
    evaluate(
      `document.querySelectorAll('.st-topic-row').length===1 && document.querySelectorAll('.st-matrix tbody tr').length===1`,
    ),
  );
  await input('Search topics and aliases', '');
  await input('Search scenes', 'CT Findings');
  await check('Scene search filters without losing selected source context', () =>
    evaluate(
      `document.querySelectorAll('.st-scene-row').length===1 && document.querySelector('.st-scene-row.selected')!==null`,
    ),
  );
  await input('Search scenes', '');
  await ariaClick('Bookmark scene 4');
  await checkbox('Saved only');
  await check('Bookmarks and saved-only filtering work', () =>
    evaluate(
      `document.querySelectorAll('.st-scene-row').length===1 && document.querySelector('[aria-label="Bookmark scene 4"]').getAttribute('aria-pressed')==='true'`,
    ),
  );
  await checkbox('Saved only');
  await select('Filter scenes by topic', 'ct-long-topic-4');
  await check('Topic filter shows all three containing scenes', () =>
    evaluate(`document.querySelectorAll('.st-scene-row').length===3`),
  );
  await select('Filter scenes by topic', 'all');
  await select('Sort scenes', 'title');
  await check('Scene ordering can change without changing chronology in timeline', () =>
    evaluate(
      `document.querySelector('.st-scene-row').dataset.sceneId!=='ct-long-scene-1' && document.querySelector('.st-scene-block').getAttribute('aria-label').includes('scene 1:')`,
    ),
  );
  await select('Sort scenes', 'time');
  await click('Topics');
  await check('Topics-only timeline hides scene track', () =>
    evaluate(
      `!document.querySelector('.st-scene-track') && !!document.querySelector('.st-topic-tracks')`,
    ),
  );
  await click('Scenes');
  await check('Scenes-only timeline hides occurrence tracks', () =>
    evaluate(
      `!!document.querySelector('.st-scene-track') && !document.querySelector('.st-topic-tracks')`,
    ),
  );
  await click('Both Layers');
  await ariaClick('Zoom in timeline');
  await check('Zoom creates internal timeline scrolling', () =>
    evaluate(
      `document.querySelector('.st-timeline-canvas').style.width==='150%' && document.querySelector('.st-timeline-scroll').scrollWidth>document.querySelector('.st-timeline-scroll').clientWidth`,
    ),
  );
  await click('Fit');
  await checkbox('Transitions');
  await check('Fit and transition visibility controls work', () =>
    evaluate(
      `document.querySelector('.st-timeline-canvas').style.width==='100%' && document.querySelectorAll('.st-transition').length===0`,
    ),
  );
  await checkbox('Transitions');
  await select('Scene inspector view', 'source');
  await cssClick('.st-inspector .st-reference');
  await check('Source inspection resolves canonical Transcript record read-only', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('ct-long-speech-4') && document.querySelector('dialog').textContent.includes('Read-only source fixture')`,
    ),
  );
  await ariaClick('Close Scenes dialog');
  await cssClick('.st-inspector .st-reference:nth-child(3)');
  await check('Research evidence reference resolves its existing canonical ID', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('ct-e1') && document.querySelector('dialog').textContent.includes('Research Lab')`,
    ),
  );
  await ariaClick('Close Scenes dialog');
  await cssClick('.st-inspector .st-reference:nth-child(4)');
  await check('OCR source reference resolves a distinct timed observation', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('ct-long-speech-4-ocr') && document.querySelector('dialog').textContent.includes('Simulated observation')`,
    ),
  );
  await ariaClick('Close Scenes dialog');
  await cssClick('.st-inspector .st-reference.unavailable');
  await check('Missing source target stays explicitly unavailable', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('Unavailable reference')`,
    ),
  );
  await ariaClick('Close Scenes dialog');
  await select('Scene inspector view', 'concepts');
  await cssClick('.st-inspector .st-tags button');
  await click('Flag ambiguity');
  await check('Concept selection provides embedded lineage and ambiguity review', () =>
    evaluate(
      `!!document.querySelector('.st-concept-chain') && document.querySelector('.st-inspector-body').textContent.includes('ambiguous')`,
    ),
  );
  await select('Scene inspector view', 'overview');
  await click('Edit boundaries / notes');
  await input('Scene boundary start seconds', '400');
  await check('Invalid interval disables boundary commit', () =>
    evaluate(
      `[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Save local boundary draft').disabled && document.querySelector('dialog').textContent.includes('Invalid interval')`,
    ),
  );
  await input('Scene boundary start seconds', '260');
  await input(
    'Scene boundary reason',
    'Trim the introduction while preserving the immutable source.',
  );
  await input('Scene draft notes', 'Local editorial timing review.');
  await check('Boundary impact preview precedes mutation', () =>
    evaluate(
      `document.querySelector('dialog').textContent.includes('changed occurrence overlaps') && document.querySelector('.st-inspector .st-badge').textContent.includes('r1')`,
    ),
  );
  await click('Save local boundary draft');
  await check('Boundary commit records before/after and flags dependent opportunities', () =>
    evaluate(
      `document.querySelector('.st-inspector-body').textContent.includes('00:04:20') && document.querySelector('.st-inspector .st-badge').textContent.includes('r2') && !!document.querySelector('.st-opportunity .st-warning')`,
    ),
  );
  await select('Scene inspector view', 'source');
  await cssClick('.st-inspector .st-reference');
  await check('Boundary draft leaves canonical transcript interval unchanged', () =>
    evaluate(`document.querySelector('dialog[open]').textContent.includes('00:04:06')`),
  );
  await ariaClick('Close Scenes dialog');
  await click('Undo');
  await check('Undo restores scene interval and clears dependent stale flag', () =>
    evaluate(
      `document.querySelector('.st-inspector .st-badge').textContent.includes('r1') && !document.querySelector('.st-opportunity .st-warning')`,
    ),
  );
  await click('Generate draft');
  const generatedId = await evaluate(
    `document.querySelector('dialog .st-related-scene').textContent && [...document.querySelectorAll('.st-opportunity')].at(-1).dataset.opportunityId`,
  );
  await input('Opportunity title', 'Source-linked teaching sequence');
  await input(
    'Opportunity rationale',
    'Explain the selected scene with a clear source-linked comparison and explicit limitations.',
  );
  await select('Opportunity destination', 'Storyboard');
  await click('Save opportunity draft');
  await check('Generated draft retains source lineage and editable destination', () =>
    evaluate(
      `document.querySelector('[data-opportunity-id="${generatedId}"]').textContent.includes('Source-linked teaching sequence') && document.querySelector('[data-opportunity-id="${generatedId}"]').textContent.includes('Storyboard')`,
    ),
  );
  await inCard(generatedId, 'Submit for review');
  await inCard(generatedId, 'Reject');
  await check('Opportunity rejection is a reversible review decision', () =>
    evaluate(
      `document.querySelector('[data-opportunity-id="${generatedId}"] [data-status="rejected"]')!==null`,
    ),
  );
  await inCard(generatedId, 'Return to draft');
  await inCard(generatedId, 'Submit for review');
  await inCard(generatedId, 'Approve');
  await inCard(generatedId, 'Prepare handoff');
  await check('Approved opportunity produces a lineage-preserving handoff preview only', () =>
    evaluate(
      `document.querySelector('dialog[open]').textContent.includes('ct-long-media') && document.querySelector('dialog').textContent.includes('Applied to downstream production: no.')`,
    ),
  );
  await click('Approve local handoff preview');
  await check('Handoff approval stays local and prevents duplicate approval', () =>
    evaluate(
      `[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Approve local handoff preview').disabled`,
    ),
  );
  await ariaClick('Close Scenes dialog');
  await click('Approve suggestion');
  await check('Advisor recommendation approval records an editorial decision', () =>
    evaluate(`!!document.querySelector('.st-recommendation [data-status="approved"]')`),
  );
  await click('Comparison Builder');
  await click('Dismiss');
  await check('Advisor roles expose distinct reviewable recommendations', () =>
    evaluate(`!!document.querySelector('.st-recommendation [data-status="dismissed"]')`),
  );
  await click('Quality Reviewer');
  await click('Reject suggestion');
  await select('Advisor view', 'activity');
  await check('Activity includes rationale for local review decisions', () =>
    evaluate(
      `document.querySelector('.st-advisor-body').textContent.includes('Recommendation rejected')`,
    ),
  );
  await select('Advisor view', 'skills');
  await check('Skill descriptors use registry IDs and do not expose execution controls', () =>
    evaluate(
      `[...document.querySelectorAll('.st-skill code')].some(e=>e.textContent==='story-red-team-skill') && !document.querySelector('.st-skill button')`,
    ),
  );
  await select('Advisor view', 'queue');
  await cssClick('.st-queue-item');
  await check('Review queue selects the same relationship inspector', () =>
    evaluate(
      `document.querySelector('[aria-label="Scene inspector view"]').value==='relationship'`,
    ),
  );
  await evaluate(
    `document.activeElement.blur();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true}))`,
  );
  await check('Slash keyboard shortcut focuses scene search', () =>
    evaluate(`document.activeElement.id==='scene-search'`),
  );
  const previousScene = await evaluate(
    `Number(document.querySelector('.st-scene-row.selected .st-number').textContent)`,
  );
  await evaluate(
    `document.activeElement.blur();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',altKey:true,bubbles:true}))`,
  );
  await delay(150);
  await check('Alt-arrow keyboard shortcut moves shared scene selection', () =>
    evaluate(
      `Number(document.querySelector('.st-scene-row.selected .st-number').textContent)===${previousScene + 1}`,
    ),
  );
  await checkbox('Compact');
  await check('Density toggle changes workspace and advisor collapse is reversible', () =>
    evaluate(`document.querySelector('.scenes-workspace').classList.contains('compact')`),
  );
  await ariaClick('Collapse Scenes Advisor');
  await check('Advisor can be collapsed', () => evaluate(`!document.querySelector('.st-advisor')`));
  await click('Advisor');
  await select('Scene analysis fixture', 'vsa-long');
  await ariaClick('Select scene 2');
  await check('Nonmedical Arabic scene uses automatic text direction', () =>
    evaluate(
      `/[\u0600-\u06ff]/.test(document.querySelector('.st-scene-row.selected strong').textContent) && document.querySelector('.st-scene-row.selected strong').getAttribute('dir')==='auto'`,
    ),
  );
  await ariaClick('Select scene 8');
  await check('Missing thumbnail, transcript coverage and links have explicit empty states', () =>
    evaluate(
      `document.querySelector('.st-inspector-body').textContent.includes('No thumbnail') && document.querySelector('.st-inspector-body').textContent.includes('0.0% transcript coverage') && document.querySelector('.st-inspector-body').textContent.includes('No active topic links')`,
    ),
  );
  await viewport(960, 640);
  await check('960px workspace fits without horizontal page overflow', () =>
    evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await screenshot('vsa-960');
  await viewport(390, 844);
  await check('390px workspace keeps page width bounded', () =>
    evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await screenshot('scenes-390');
  await viewport(1440);
  await select('Scene analysis fixture', 'vsa-50');
  await check('50-scene fixture renders every scene and matrix cell', () =>
    evaluate(
      `document.querySelectorAll('.st-scene-row').length===50 && document.querySelectorAll('.st-matrix-cell').length===700`,
    ),
  );
  await select('Scene analysis fixture', 'vsa-100');
  await ariaClick('Matrix scene 100');
  await check('100-scene fixture remains selectable with matrix overflow internal', () =>
    evaluate(
      `document.querySelectorAll('.st-matrix-cell').length===1400 && document.querySelector('.st-scene-row.selected').dataset.sceneId==='vsa-100-scene-100' && document.documentElement.scrollWidth<=innerWidth && document.querySelector('.st-matrix-scroll').scrollWidth>document.querySelector('.st-matrix-scroll').clientWidth`,
    ),
  );
  await screenshot('100-scenes');
  await select('Scene analysis fixture', 'empty');
  await check('Empty fixture avoids stale selections and fabricated counts', () =>
    evaluate(
      `document.querySelectorAll('.st-scene-row').length===0 && document.querySelector('.st-inspector-body').textContent.includes('No scene selected') && document.querySelector('.st-metrics strong').textContent==='0' && [...document.querySelectorAll('button')].find(b=>b.textContent==='Generate draft').disabled`,
    ),
  );
  await navigate();
  await check('Reload resets local scene decisions without storing module data', () =>
    evaluate(
      `document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-4' && document.querySelector('.st-inspector .st-badge').textContent.includes('r1') && [...document.querySelectorAll('.st-metrics strong')][3].textContent==='3' && Object.keys(localStorage).every(k=>!k.includes('scenes'))`,
    ),
  );
  await check('All requests stay on local frontend origin', async () =>
    requests.every(
      (url) =>
        url.startsWith('http://127.0.0.1:5193') ||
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
