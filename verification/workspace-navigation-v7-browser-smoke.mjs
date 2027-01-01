// Local, isolated headless Chrome QA for Workspace Information Architecture Refactor V7.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5208,
  debugPort = 9254;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/workspace-nav-v7-'));
const out = resolve(root, 'verification/screenshots/workspace-navigation-v7');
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
  pending = new Map();
let sequence = 0;
const results = resolve(root, 'verification/workspace-navigation-v7-browser-results.json');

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
  if (r.exceptionDetails)
    throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function check(name, condition) {
  if (!(await condition())) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}
async function settled(path) {
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(path)} && [...document.querySelectorAll('nav[aria-label="Main navigation"] a[aria-current="page"]')].some(a=>new URL(a.href).pathname===${JSON.stringify(path)})`,
      ),
    'settled ' + path,
  );
  await delay(200);
}
async function navigate(path, expected = path.split(/[?#]/)[0]) {
  await command('Page.navigate', { url: 'http://127.0.0.1:' + port + path });
  await settled(expected);
}
async function cssClick(selector) {
  await evaluate(
    `(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing selector: '+${JSON.stringify(selector)});el.click();})()`,
  );
  await delay(220);
}
async function select(label, value) {
  await evaluate(
    `(()=>{const el=document.querySelector('select[aria-label="'+${JSON.stringify(label)}+'"]');if(!el)throw Error('Missing select: '+${JSON.stringify(label)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);
}
async function input(label, value) {
  await evaluate(
    `(()=>{const el=document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]');el.focus();el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await delay(180);
}
async function keyboard(key, code, virtualKey) {
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    windowsVirtualKeyCode: virtualKey,
    ...(key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}),
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: virtualKey,
  });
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

  // 1. Unified 3-scope Sidebar (Global / Workspace / Project) + Series Studio at Workspace scope
  await navigate('/series-studio/builder');
  await check('Series Studio renders inside Workspace scope with unified 3-scope navigation', () =>
    evaluate(
      `(() => {
        const aside = document.querySelector('aside.sidebar');
        const roots = [...document.querySelectorAll('nav[aria-label="Main navigation"] > .nav-item.root')].map(e => e.textContent.trim());
        const expected = ['Overview','Projects','Ideas Lab','Series Studio','Media','Calendar','Channels','Analytics','Strategy','AI System','Settings'];
        return aside?.getAttribute('data-nav-scope') === 'workspace'
          && JSON.stringify(roots) === JSON.stringify(expected)
          && !document.querySelector('#navigation-pre [aria-controls="navigation-series"]')
          && document.querySelectorAll('#navigation-series > a').length === 4;
      })()`,
    ),
  );
  await cssClick('.scope-switcher button:nth-child(1)');
  await check(
    'Global scope switcher reveals Home, Workspaces, Calendar, AI System, Settings (without News)',
    () =>
      evaluate(
        `(() => {
        const roots = [...document.querySelectorAll('nav[aria-label="Main navigation"] > .nav-item.root')].map(e => e.textContent.trim());
        return JSON.stringify(roots) === JSON.stringify(['Home','Workspaces','Calendar','AI System','Settings']);
      })()`,
      ),
  );
  await cssClick('.scope-switcher button:nth-child(3)');
  await check(
    'Project scope switcher reveals Project Overview, Pre-Production, Studio Hub, Review, Publishing, Performance',
    () =>
      evaluate(
        `(() => {
        const roots = [...document.querySelectorAll('nav[aria-label="Main navigation"] > .nav-item.root')].map(e => e.textContent.trim());
        return JSON.stringify(roots) === JSON.stringify(['Project Overview','Pre-Production','Studio Hub','Review','Publishing','Performance']);
      })()`,
      ),
  );
  await cssClick('.scope-switcher button:nth-child(2)');
  await check(
    'Series Studio breadcrumb shows Workspace → Series Studio → Series Builder without Pre-Production',
    () =>
      evaluate(
        `(() => {
        const text = document.querySelector('.breadcrumbs').textContent;
        return text.includes('Workspace') && text.includes('Series Studio') && !text.includes('Pre-Production')
          && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim() === 'Series Builder';
      })()`,
      ),
  );
  await screenshot('series-studio-desktop');

  // 2. Media expandable navigation group: expand, collapse, keyboard, collapsed parent active indicator
  await cssClick('[aria-controls="navigation-media"]');
  await check('Clicking Media expands Library and Media Intelligence', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-media"]').getAttribute('aria-expanded')==='true'
        && !!document.querySelector('#navigation-media > a[href="/library"]')
        && !!document.querySelector('#navigation-media [aria-controls="navigation-media-intelligence"]')`,
    ),
  );
  await cssClick('#navigation-media > a[href="/library"]');
  await settled('/library');
  await check(
    'Library renders under Media with canonical Workspace → Media → Library breadcrumb',
    () =>
      evaluate(
        `document.querySelector('h1').textContent.trim()==='Library'
        && document.querySelector('.breadcrumbs').textContent.includes('Media')
        && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim()==='Library'
        && document.querySelector('[aria-controls="navigation-media"]').classList.contains('parent-active')`,
      ),
  );
  await cssClick('[aria-controls="navigation-media"]');
  await check('Collapsing Media while Library is active preserves parent active indicator', () =>
    evaluate(
      `!document.querySelector('#navigation-media')
        && document.querySelector('[aria-controls="navigation-media"]').classList.contains('parent-active')`,
    ),
  );
  await evaluate(`document.querySelector('[aria-controls="navigation-media"]').focus()`);
  await keyboard('Enter', 'Enter', 13);
  await check('Keyboard Enter re-expands Media group', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-media"]').getAttribute('aria-expanded')==='true'`,
    ),
  );
  await cssClick('[aria-controls="navigation-media-intelligence"]');
  await cssClick('#navigation-media-intelligence a[href="/media-intelligence/semantic-search"]');
  await settled('/media-intelligence/semantic-search');
  await check(
    'Media Intelligence child preserves route and shows Workspace → Media → Media Intelligence → Semantic Search',
    () =>
      evaluate(
        `document.querySelector('h1').textContent.trim()==='Semantic Search'
        && document.querySelector('.breadcrumbs').textContent.includes('Media')
        && document.querySelector('.breadcrumbs').textContent.includes('Media Intelligence')
        && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim()==='Semantic Search'`,
      ),
  );
  await screenshot('media-group-desktop');

  // 3. Legacy Series Studio redirects preserve query params, hash, and clean Browser Back
  const legacyQuery = '?workspace=vas-workspace&series=vsa&episode=vsa-s1-e02#continuity';
  await navigate('/pre-production/series-studio/episodes' + legacyQuery, '/series-studio/episodes');
  await check('Legacy Series Studio URL redirects once and preserves query and hash', () =>
    evaluate(
      `location.pathname+location.search+location.hash===${JSON.stringify('/series-studio/episodes' + legacyQuery)}
        && !document.querySelector('[aria-label="Series Studio route compatibility"]')`,
    ),
  );
  await evaluate('history.back()');
  await settled('/media-intelligence/semantic-search');
  await check('Browser Back returns cleanly to Media Intelligence without redirect trap', () =>
    evaluate(`location.pathname==='/media-intelligence/semantic-search'`),
  );

  await navigate(
    '/pre-production/series-studio?workspace=vas-workspace#root',
    '/series-studio/builder',
  );
  await check('Legacy Series Studio root redirects to Series Builder with query and hash', () =>
    evaluate(
      `location.pathname+location.search+location.hash==='/series-studio/builder?workspace=vas-workspace#root'`,
    ),
  );

  // 4. Required Section 15 cross-module Workspace context flow
  await navigate('/series-studio/episodes');
  await select('Series workspace', 'vas-workspace');
  await select('Active series', 'vsa');
  await evaluate(`document.querySelectorAll('.episode-selector button')[1].click()`);
  await delay(200);
  await check('Episode 02 selected in VAS Creative Workspace has contextual Open Script link', () =>
    evaluate(
      `document.querySelector('.episode-plan-detail h3')?.textContent.includes('Productivity Evidence')
        && !!document.querySelector('.episode-plan-detail a[href*="/pre-production/script?workspace=vas-workspace&project=vsa"]')`,
    ),
  );
  await cssClick('.episode-plan-detail a[href*="/pre-production/script"]');
  await settled('/pre-production/script');
  await check('Open Script loads linked VSA project with Series context and return link', () =>
    evaluate(
      `document.querySelector('select[aria-label="Script project"]').value==='vsa'
        && document.querySelector('.sc-series-context')?.textContent.includes('vsa-s1-e02')
        && !!document.querySelector('.sc-series-context a[href*="/series-studio/episodes"]')`,
    ),
  );
  await cssClick('.sc-series-context a');
  await settled('/series-studio/episodes');
  await check('Returning to Series Studio restores Workspace A, Series VSA, and Episode 02', () =>
    evaluate(
      `document.querySelector('select[aria-label="Series workspace"]').value==='vas-workspace'
        && document.querySelector('select[aria-label="Active series"]').value==='vsa'
        && document.querySelector('.episode-plan-detail h3')?.textContent.includes('Productivity Evidence')`,
    ),
  );
  await select('Series workspace', 'medical-media');
  await check('Switching to Workspace B isolates data so Workspace A series are never shown', () =>
    evaluate(
      `document.querySelector('select[aria-label="Series workspace"]').value==='medical-media'
        && document.body.innerText.includes('CT Interpretation — Clinical Foundations')
        && !document.body.innerText.includes('VSA — Intelligent Delegation Systems')`,
    ),
  );
  await select('Series workspace', 'vas-workspace');

  // 5. Command Palette + alias-aware search + Pre-Production preservation (Story Intelligence 6 views, Production Plan 3 views, no Resources)
  await input('Search workspace pages', 'Library');
  await check('Command palette exposes canonical Library route', () =>
    evaluate(
      `document.querySelectorAll('.command-results a').length===1
        && document.querySelector('.command-results a').getAttribute('href')==='/library'`,
    ),
  );
  await input('Search workspace pages', 'Episode Planner');
  await check('Command palette exposes canonical Series Studio route', () =>
    evaluate(
      `document.querySelectorAll('.command-results a').length===1
        && document.querySelector('.command-results a').getAttribute('href')==='/series-studio/episodes'`,
    ),
  );
  await input('Search workspace pages', 'Analyze');
  await check(
    'Command palette alias search keeps Analyze discoverable for all 6 Analytics routes',
    () =>
      evaluate(
        `[...document.querySelectorAll('.command-results a')].filter(a=>a.getAttribute('href')?.startsWith('/analyze/')).length===6`,
      ),
  );
  await input('Search workspace pages', 'Execution Hub');
  await check(
    'Command palette alias search keeps Execution Hub discoverable for Studio Hub Scene Execution',
    () =>
      evaluate(
        `[...document.querySelectorAll('.command-results a')].some(a=>a.getAttribute('href')==='/studio/execution-hub' && a.textContent.includes('Scene Execution'))`,
      ),
  );
  await input('Search workspace pages', 'Studio Hub');
  await check('Command palette resolves all 4 Studio Hub routes', () =>
    evaluate(
      `[...document.querySelectorAll('.command-results a')].filter(a=>a.getAttribute('href')?.startsWith('/studio/')).length===4`,
    ),
  );
  await keyboard('Escape', 'Escape', 27);

  await navigate('/pre-production/production-plan/runway');
  await check('Production Plan retains exactly 3 views and excludes Resources', () =>
    evaluate(
      `JSON.stringify([...document.querySelectorAll('#navigation-production a')].map(a=>a.textContent.trim()))===JSON.stringify(['Blueprint','Runway','Readiness'])
        && document.querySelector('.breadcrumbs').textContent.includes('Pre-Production')
        && document.querySelector('.breadcrumbs').textContent.includes('Production Plan')
        && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim()==='Runway'`,
    ),
  );

  // 6. Responsive checks (960px and 390px) & Workspace status footer
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate('/series-studio/episodes');
  await check(
    '960px viewport preserves usability, workspace status footer, and zero overflow',
    () =>
      evaluate(
        `document.documentElement.scrollWidth<=innerWidth
        && document.querySelector('.workspace-status')?.textContent.includes('Local workspace')`,
      ),
  );
  await screenshot('nav-v7-960');

  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(180);
  await check('390px viewport has zero horizontal overflow', () =>
    evaluate(`document.documentElement.scrollWidth<=innerWidth`),
  );
  await check('No uncaught runtime errors', async () => errors.length === 0);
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
