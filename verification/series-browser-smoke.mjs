// Local, isolated headless Chrome QA. No user browser profile, providers or network sites are used.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
const root = resolve(import.meta.dirname, '..'),
  port = 5191,
  debugPort = 9237;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/series-browser-'));
const out = resolve(root, 'verification/screenshots/series-v3.1');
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
const results = resolve(root, 'verification/series-browser-results.json');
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
async function navigate(path) {
  const title = {
    builder: 'Series Builder',
    bible: 'Series Bible',
    episodes: 'Episode Planner',
    'arc-timeline': 'Arc Timeline',
  }[path.split('/').at(-1).split('?')[0]];
  await command('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(path.split('?')[0])}&&document.readyState==='complete'&&document.querySelector('.series-studio[data-hydrated="true"]')&&document.querySelector('h1')?.textContent===${JSON.stringify(title)}`,
      ),
    'series page loaded',
  );
  await delay(450);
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
async function field(label, value) {
  await evaluate(
    `(()=>{const l=[...document.querySelectorAll('label')].find(e=>e.firstChild?.textContent.trim()===${JSON.stringify(label)}||e.textContent.trim()===${JSON.stringify(label)});const e=l?.querySelector('input,textarea,select');if(!e)throw Error('Missing field: '+${JSON.stringify(label)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`,
  );
  await delay(100);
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
  for (const [path, title] of [
    ['builder', 'Series Builder'],
    ['bible', 'Series Bible'],
    ['episodes', 'Episode Planner'],
    ['arc-timeline', 'Arc Timeline'],
  ]) {
    await navigate('/series-studio/' + path);
    await check(`${title} renders shared context`, () =>
      evaluate(
        `document.querySelector('h1')?.textContent===${JSON.stringify(title)}&&document.body.innerText.includes('VSA — Intelligent Delegation Systems')`,
      ),
    );
    await screenshot(path + '-desktop');
  }
  await navigate('/series-studio/builder');
  await navigate('/series-studio/episodes');
  await click('Preview Script handoff');
  await check('Handoff preview preserves context and never applies downstream', () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('Applied to downstream production: no.')`,
    ),
  );
  await click('Approve local handoff');
  await ariaClick('Close Series handoff');
  await click('vsa-s1-e01-research');
  await check('Research inspector resolves canonical evidence with read-only disclosure', () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('vsa-s1-v1')&&document.querySelector('dialog[open]')?.innerText.includes('Authoritative source, claim and evidence')`,
    ),
  );
  await ariaClick('Close research reference');
  await evaluate(`document.querySelectorAll('.episode-selector button')[5].click()`);
  await delay(180);
  await check('Locked episode disables direct plan edits', () =>
    evaluate(
      `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Propose plan edit')?.disabled===true`,
    ),
  );
  await navigate('/series-studio/builder');
  await click('Edit blueprint');
  await check('Blueprint editor opens as native modal', () =>
    evaluate(`document.querySelector('dialog[open]')?.innerText.includes('Edit series blueprint')`),
  );
  await field('Premise', 'A reviewed local Series blueprint for browser verification.');
  await click('Review proposed changes');
  await check('Proposal preview contains exact changed text', () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('A reviewed local Series blueprint for browser verification.')`,
    ),
  );
  await click('Approve proposal');
  await check('Approval remains separate from apply', () =>
    evaluate(
      `document.querySelector('.foundations')?.innerText.includes('A bounded investigation')&&!document.querySelector('.foundations')?.innerText.includes('A reviewed local Series blueprint')`,
    ),
  );
  await click('Apply approved change');
  await ariaClick('Close Series proposal');
  await check('Apply synchronizes canonical Builder content', () =>
    evaluate(
      `document.querySelector('.foundations')?.innerText.includes('A reviewed local Series blueprint')`,
    ),
  );
  await navigate('/series-studio/bible');
  await check('Bible reflects Builder edit after reload', () =>
    evaluate(
      `document.querySelector('.bible-foundation')?.innerText.includes('A reviewed local Series blueprint')&&!document.body.innerText.includes('could not be validated')`,
    ),
  );
  await click('Editorial standards');
  await click('Propose rule edit');
  await check('Editorial rules use the shared reviewed editor', () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('Edit editorial standard')`,
    ),
  );
  await click('Discard draft');
  await click('Visual conventions');
  await click('Propose visual edit');
  await check('Visual conventions use the shared reviewed editor', () =>
    evaluate(
      `document.querySelector('dialog[open]')?.innerText.includes('Edit visual convention')`,
    ),
  );
  await click('Discard draft');
  await click('Canon explorer');
  await click('Add draft entry');
  await field('Title', 'Local QA canon');
  await field(
    'Canonical definition',
    'An illustrative canonical entry for the local interface check.',
  );
  await click('Save draft entry');
  await check('New canon entry remains an explicit editorial draft', () =>
    evaluate(
      `document.querySelector('[aria-label="Canon entry inspector"]')?.innerText.includes('Local QA canon')&&document.querySelector('[aria-label="Canon entry inspector"]')?.innerText.toLowerCase().includes('draft')`,
    ),
  );
  await navigate('/series-studio/arc-timeline');
  await click('Add thread');
  await field('Thread title', 'Local QA narrative thread');
  await field('Editorial purpose', 'Track a bounded narrative question.');
  await click('Create draft thread');
  await check('Custom narrative thread appears in shared matrix', () =>
    evaluate(
      `document.querySelector('[aria-label="Scrollable season arc matrix"]')?.innerText.includes('Local QA narrative thread')`,
    ),
  );
  await click('Add draft beat');
  await field('Episode', 'vsa-s1-e01');
  await field('Beat title', 'Local QA opening beat');
  await click('Create draft beat');
  await check('Draft beat is inspectable with a stable episode association', () =>
    evaluate(`document.body.innerText.includes('Local QA opening beat')`),
  );
  await click('Continuity');
  await check('Continuity view explains actionable issues', () =>
    evaluate(
      `document.body.innerText.includes('Research reference requires review')||document.body.innerText.includes('Episode has an unresolved change impact')`,
    ),
  );
  await navigate('/series-studio/episodes');
  for (const name of [
    'Planning Board',
    'Episode List',
    'Dependencies',
    'Evidence Coverage',
    'Release Plan',
    'Episode Plan',
  ]) {
    await click(name);
    await check(`Episode contextual view: ${name}`, () =>
      evaluate(
        `!![...document.querySelectorAll('button[aria-pressed="true"]')].find(e=>e.textContent.trim()===${JSON.stringify(name)})`,
      ),
    );
  }
  await click('New episode');
  await field('New episode title', 'Local QA episode');
  await click('Create draft episode');
  await check('New episode is visible with a stable shared record', () =>
    evaluate(
      `document.querySelector('.episode-plan-detail')?.innerText.includes('Local QA episode')`,
    ),
  );
  await select('Active season', 'vsa-season2');
  await check('Season switching isolates episodes', () =>
    evaluate(
      `document.querySelector('.episode-selector')?.innerText.includes('Delegation in Practice')&&!document.querySelector('.episode-selector')?.innerText.includes('Local QA episode')`,
    ),
  );
  await navigate('/series-studio/arc-timeline');
  await check('Active season persists across routes and reload', () =>
    evaluate(`document.querySelector('[aria-label="Active season"]').value==='vsa-season2'`),
  );
  await select('Active series', 'apollo');
  await check('Secondary historical domain renders', () =>
    evaluate(`document.body.innerText.includes('Apollo — Decisions Under Uncertainty')`),
  );
  await navigate('/series-studio/builder');
  await check('Secondary context persists across primary views', () =>
    evaluate(`document.querySelector('[aria-label="Active series"]').value==='apollo'`),
  );
  await click('Series Council');
  await check('Council exposes real registry metadata and mock disclosure', () =>
    evaluate(
      `document.querySelector('[aria-label="AI Series Council"]')?.innerText.includes('skill scripts are not executed')`,
    ),
  );
  await click('Run local editorial review');
  await check('Local Council review creates recommendations', () =>
    evaluate(
      `document.querySelector('[aria-label="AI Series Council"]')?.innerText.includes('Reviewable recommendations')`,
    ),
  );
  await ariaClick('Close Series Council');
  await check('Council close returns keyboard focus to its opener', () =>
    evaluate(`document.activeElement?.textContent.trim()==='Series Council'`),
  );
  await select('Active series', 'vsa');
  await select('Active season', 'vsa-season1');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  for (const path of ['builder', 'bible', 'episodes', 'arc-timeline']) {
    await navigate('/series-studio/' + path);
    await check(`${path} fits a 960px viewport without page overflow`, () =>
      evaluate(`document.documentElement.scrollWidth<=innerWidth`),
    );
    await screenshot(path + '-960');
  }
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
