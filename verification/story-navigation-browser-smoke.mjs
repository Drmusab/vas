// Local, isolated headless Chrome QA. No user browser profile, providers or network sites are used.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
const root = resolve(import.meta.dirname, '..'),
  port = 5194,
  debugPort = 9240;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/story-navigation-browser-'));
const out = resolve(root, 'verification/screenshots/story-navigation-v4');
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
const results = resolve(root, 'verification/story-navigation-browser-results.json');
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
async function settled(path) {
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(path)} && [...document.querySelectorAll('nav[aria-label="Main navigation"] a[aria-current="page"]')].some(a=>new URL(a.href).pathname===${JSON.stringify(path)})`,
      ),
    'canonical navigation ' + path,
  );
  await delay(200);
}
async function navigate(path, expected = path.split(/[?#]/)[0]) {
  await command('Page.navigate', { url: 'http://127.0.0.1:' + port + path });
  await settled(expected);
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

  const views = [
    ['narrative-structure', 'Narrative Structure'],
    ['key-moments', 'Key Moments'],
    ['scenes-topics', 'Scenes & Topics'],
    ['teaching-flow', 'Teaching Flow'],
    ['story-diagnostics', 'Story Diagnostics'],
    ['compare-versions', 'Compare Versions'],
  ];
  const canonical = '/pre-production/story/';
  async function cssClick(selector) {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    await delay(180);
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
  async function switchScope(scopeLabel) {
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('.scope-switcher button')].find((b) => b.textContent.trim() === ${JSON.stringify(scopeLabel)});
        if (!btn) throw Error('Missing sidebar scope tab: ' + ${JSON.stringify(scopeLabel)});
        btn.click();
      })()`,
    );
    await delay(180);
  }
  await navigate(canonical + 'scenes-topics');
  await check(
    'Story branch occurs once under Project -> Pre-Production with six canonical children',
    () =>
      evaluate(
        `document.querySelectorAll('[aria-controls="navigation-story"]').length===1 && document.querySelector('#navigation-pre [aria-controls="navigation-story"]')!==null && document.querySelectorAll('#navigation-story > a').length===6 && ['Narrative Structure','Key Moments','Scenes & Topics','Teaching Flow','Story Diagnostics','Compare Versions'].every(label=>[...document.querySelectorAll('nav[aria-label="Main navigation"] a')].filter(a=>a.textContent.trim()===label).length===1)`,
      ),
  );
  await check('Correct ancestors and a single leaf are highlighted in Project scope', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-pre"]').classList.contains('parent-active') && document.querySelector('[aria-controls="navigation-story"]').classList.contains('parent-active') && document.querySelectorAll('nav[aria-label="Main navigation"] a.active').length===1`,
    ),
  );
  await switchScope('Workspace');
  await cssClick('[aria-controls="navigation-media"]');
  await cssClick('[aria-controls="navigation-media-intelligence"]');
  await check(
    'Media under Workspace scope contains Library and Media Intelligence with zero Story duplicates',
    () =>
      evaluate(
        `!document.querySelector('#navigation-media [aria-controls="navigation-story"]') && document.querySelector('#navigation-media > a[href="/library"]')!==null && document.querySelectorAll('#navigation-media-intelligence a').length===2 && !document.querySelector('[aria-controls="navigation-media"]').classList.contains('parent-active')`,
      ),
  );
  await switchScope('Project');
  await screenshot('canonical-desktop');
  await ariaClick('Select scene 5');
  await select('Scene inspector view', 'source');
  await cssClick('[aria-controls="navigation-story"]');
  await check('Clicking Story Intelligence collapses only its children without navigating', () =>
    evaluate(
      `!document.querySelector('#navigation-story') && location.pathname==='/pre-production/story/scenes-topics' && document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-5' && document.querySelector('[aria-label="Scene inspector view"]').value==='source'`,
    ),
  );
  await evaluate(`document.querySelector('[aria-controls="navigation-story"]').focus()`);
  await keyboard(' ', 'Space', 32);
  await check('Space expands Story Intelligence with keyboard focus retained', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-story"]').getAttribute('aria-expanded')==='true' && document.activeElement.getAttribute('aria-controls')==='navigation-story'`,
    ),
  );
  await keyboard('Enter', 'Enter', 13);
  await check('Enter also toggles without resetting feature selection', () =>
    evaluate(
      `!document.querySelector('#navigation-story') && document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-5'`,
    ),
  );
  await keyboard('Enter', 'Enter', 13);
  await ariaClick('Collapse sidebar');
  await ariaClick('Expand sidebar');
  await check('Whole sidebar collapse preserves scene state and branch preferences', () =>
    evaluate(
      `!!document.querySelector('#navigation-story') && document.querySelector('.st-scene-row.selected').dataset.sceneId==='ct-long-scene-5'`,
    ),
  );
  for (const [slug, label] of views) {
    await cssClick(`#navigation-story a[href="${canonical + slug}"]`);
    await settled(canonical + slug);
    await check(`Canonical ${label} preserves its view and breadcrumb`, () =>
      evaluate(
        `document.querySelector('h1').textContent.includes(${JSON.stringify(label)}) && document.querySelector('.breadcrumbs').textContent.includes('Pre-Production') && document.querySelector('.breadcrumbs').textContent.includes('Story Intelligence') && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim()===${JSON.stringify(label)}`,
      ),
    );
    if (slug === 'compare-versions')
      await check('Compare Versions opens the version review canvas in the existing shell', () =>
        evaluate("!!document.querySelector('.cv-workspace .cv-split')"),
      );
    if (slug === 'story-diagnostics')
      await check('Story Diagnostics opens its canonical diagnosis queue', () =>
        evaluate('document.querySelectorAll(".sd-workspace .sd-finding").length===7'),
      );
    if (slug === 'teaching-flow')
      await check('Teaching Flow opens the implemented comprehension workspace', () =>
        evaluate(
          "!!document.querySelector('.tf-journey') && !document.querySelector('.placeholder-panel')",
        ),
      );
    if (slug === 'key-moments')
      await check('Key Moments opens its editorial workspace in the canonical shell', () =>
        evaluate(
          "!!document.querySelector('.km-workspace .km-atlas') && !document.querySelector('.placeholder-panel')",
        ),
      );
    if (slug === 'narrative-structure')
      await check('Narrative Structure opens its implemented Digital Twin workspace', () =>
        evaluate(
          "!!document.querySelector('.n-twin') && !document.querySelector('.placeholder-panel')",
        ),
      );
  }
  for (const [slug, label] of views) {
    const legacy = [
      '/media-intelligence/story/' + slug,
      ...(['narrative-structure', 'key-moments', 'scenes-topics'].includes(slug)
        ? ['/pre-production/' + slug]
        : []),
    ];
    for (const path of legacy) {
      const suffix = '?project=ct&tag=one&tag=two&q=%D8%B9%D8%B1%D8%A8%D9%8A+text#scene-inspector';
      await navigate(path + suffix, canonical + slug);
      await check(`Legacy ${path} redirects once and retains the full deep link`, () =>
        evaluate(
          `location.pathname+location.search+location.hash===${JSON.stringify(canonical + slug + suffix)} && document.querySelector('.breadcrumbs [aria-current="page"]').textContent.trim()===${JSON.stringify(label)} && !document.querySelector('[aria-label="Story Intelligence route compatibility"]')`,
        ),
      );
    }
  }
  for (const [slug, label] of views) {
    await navigate(canonical + slug + '?view=queue#review');
    await command('Page.reload');
    await delay(350);
    await settled(canonical + slug);
    await check(`Direct refresh resolves ${label} at its canonical URL`, () =>
      evaluate(
        `location.search==='?view=queue' && location.hash==='#review' && document.querySelector('h1').textContent.includes(${JSON.stringify(label)})`,
      ),
    );
  }
  await evaluate(
    `localStorage.setItem('vas-sidebar-branches-v1',JSON.stringify({pre:false,media:true,story:false,ideas:false,research:true}));`,
  );
  await navigate(canonical + 'teaching-flow');
  await check(
    'Saved old-parent preferences open the new active ancestors while preserving unrelated Project branches',
    () =>
      evaluate(
        `document.querySelector('[aria-controls="navigation-pre"]').getAttribute('aria-expanded')==='true' && document.querySelector('[aria-controls="navigation-story"]').getAttribute('aria-expanded')==='true' && document.querySelector('[aria-controls="navigation-research"]').getAttribute('aria-expanded')==='true'`,
      ),
  );
  await switchScope('Workspace');
  await check('Saved Media preference remains expanded under Workspace scope', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-media"]').getAttribute('aria-expanded')==='true'`,
    ),
  );
  await switchScope('Project');
  await cssClick('[aria-controls="navigation-story"]');
  await navigate('/media-intelligence/semantic-search');
  await switchScope('Project');
  await check('An inactive collapsed Story branch stays collapsed across reloads', () =>
    evaluate(
      `document.querySelector('[aria-controls="navigation-story"]').getAttribute('aria-expanded')==='false' && JSON.parse(localStorage.getItem('vas-sidebar-branches-v1')).story===false`,
    ),
  );
  await evaluate(
    `const a=document.createElement('a');a.href='/pre-production/key-moments?source=transcript#selection';a.id='legacy-test-link';a.textContent='Legacy cross-module link';document.body.append(a);a.click();`,
  );
  await settled(canonical + 'key-moments');
  await check('Client-side legacy cross-link reaches the canonical destination', () =>
    evaluate(`location.search==='?source=transcript' && location.hash==='#selection'`),
  );
  await evaluate('history.back()');
  await settled('/media-intelligence/semantic-search');
  await check('Back navigation returns to the prior module without a redirect trap', () =>
    evaluate(`location.pathname==='/media-intelligence/semantic-search'`),
  );
  for (const [slug, label] of views) {
    await input('Search workspace pages', label);
    await check(`Workspace search exposes one canonical ${label} destination`, () =>
      evaluate(
        `document.querySelectorAll('.command-results a').length===1 && document.querySelector('.command-results a').getAttribute('href')===${JSON.stringify(canonical + slug)}`,
      ),
    );
  }
  await cssClick('.command-results a');
  await settled(canonical + 'compare-versions');
  await check('Search-result navigation opens the preserved Compare Versions view', () =>
    evaluate(`document.querySelector('h1').textContent==='Compare Versions'`),
  );
  for (const [path, heading] of [
    ['/pre-production/transcript', 'Transcript Intelligence'],
    ['/pre-production/research', 'Research'],
    ['/series-studio/builder', 'Series'],
    ['/library', 'Library'],
    ['/media-intelligence/semantic-search', 'Semantic Search'],
    ['/media-intelligence/smart-collections', 'Smart Collections'],
  ]) {
    await navigate(path);
    await check(`Neighbor ${path} retains its page and active navigation`, () =>
      evaluate(
        `document.querySelector('h1').textContent.includes(${JSON.stringify(heading)}) && document.querySelectorAll('nav[aria-label="Main navigation"] a.active').length===1`,
      ),
    );
  }
  await navigate(canonical + 'scenes-topics');
  await click('Find a scene');
  await check('Contextual scene search still focuses the original workspace control', () =>
    evaluate(`document.activeElement.id==='scene-search'`),
  );
  await command('Emulation.setDeviceMetricsOverride', {
    width: 960,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await check('960px desktop keeps the expanded Story group accessible without page overflow', () =>
    evaluate(
      `document.documentElement.scrollWidth<=innerWidth && document.querySelectorAll('#navigation-story a').length===6 && document.querySelector('.nav-scroll').scrollHeight>document.querySelector('.nav-scroll').clientHeight`,
    ),
  );
  await screenshot('navigation-960');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await delay(200);
  await ariaClick('Open navigation');
  await cssClick('[aria-controls="navigation-story"]');
  await cssClick('[aria-controls="navigation-story"]');
  await cssClick(`#navigation-story a[href="${canonical}compare-versions"]`);
  await settled(canonical + 'compare-versions');
  await check('Narrow navigation closes after selecting a canonical child', () =>
    evaluate(
      `!document.querySelector('.sidebar.mobile-open') && document.documentElement.scrollWidth<=innerWidth`,
    ),
  );
  await screenshot('navigation-390');
  await check('No uncaught navigation runtime errors', async () => errors.length === 0);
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
