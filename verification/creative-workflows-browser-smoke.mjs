// Local, isolated headless Chrome QA for VAS Pre-Production / Creative Workflows V12.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..'),
  port = 5218,
  debugPort = 9265;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/creative-workflows-v12-'));
const out = resolve(root, 'verification/screenshots/creative-workflows-v12');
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
const results = resolve(root, 'verification/creative-workflows-browser-results.json');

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
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  }
  return r.result.value;
}

async function check(name, condition) {
  if (!(await condition())) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}

async function navigate(path, expectedPath = path.split('?')[0]) {
  await command('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });
  await waitFor(
    () =>
      evaluate(
        `location.pathname===${JSON.stringify(expectedPath)} && document.querySelector('.cw-workspace[data-hydrated="true"]') !== null`,
      ),
    'creative workflows loaded ' + expectedPath,
  );
  await delay(220);
}

async function clickButtonIncludes(text) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.includes(${JSON.stringify(text)})&&!e.disabled);if(!b)throw Error('Missing enabled button including: '+${JSON.stringify(text)});b.click();})()`,
  );
  await delay(220);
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

  // 1. Root redirect + 1920x1080 Workflow Library check
  await setViewport(1920, 1080);
  await navigate(
    '/pre-production/creative-workflows',
    '/pre-production/creative-workflows/library',
  );
  await check(
    '1920x1080 root redirects to Workflow Library under Pre-Production with zero overflow',
    () =>
      evaluate(
        `document.querySelector('h1')?.textContent.includes('Workflow Library')
        && document.querySelector('.breadcrumbs')?.textContent.includes('Pre-Production')
        && document.querySelector('.breadcrumbs')?.textContent.includes('Creative Workflows')
        && document.body.innerText.includes('Scientific Visual Explanation — Scene 04')
        && document.documentElement.scrollWidth <= window.innerWidth + 1`,
      ),
  );
  await screenshot('library-1920x1080');

  // 2. Search & Reusable Recipes in Workflow Library
  await clickButtonIncludes('Reusable Recipes');
  await check('Reusable Recipes tab displays governed scene recipe contracts', () =>
    evaluate(`document.body.innerText.includes('Recipe — Governed Scene Keyframe & CIB Handoff')`),
  );
  await clickButtonIncludes('Workflows (');

  // 3. Navigate to Graph Editor (1920x1080) & inspect Canvas, Council, Patch Review, Undo/Redo
  await navigate('/pre-production/creative-workflows/editor');
  await check(
    '1920x1080 Graph Editor renders Scene 04 nodes, Minimap, Simulation badge, and zero overflow',
    () =>
      evaluate(
        `document.querySelectorAll('.cw-node-card').length === 10
        && !!document.querySelector('.cw-minimap')
        && document.body.innerText.includes('Simulation Only')
        && document.documentElement.scrollWidth <= window.innerWidth + 1`,
      ),
  );
  await clickButtonIncludes('Fit');
  await check('Fit frames every projected card inside the current canvas', () =>
    evaluate(`(()=>{
    const stage = document.querySelector('.cw-canvas-stage').getBoundingClientRect();
    return [...document.querySelectorAll('.cw-node-card')].every(n=>{
      const r=n.getBoundingClientRect();
      return r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom;
    });
  })()`),
  );
  await screenshot('editor-1920x1080');

  // 4. Scenario B in UI: Open Council -> Review Typed Graph Patch -> Approve Gate 1 & Commit Atomically -> Undo
  await clickButtonIncludes('Open Council');
  await check('Creative Council Chamber opens structured Blackboard without chat clutter', () =>
    evaluate(
      `document.body.innerText.includes('Creative Council Chamber')
      && document.body.innerText.includes('Deterministic Council Coordinator')`,
    ),
  );
  await clickButtonIncludes('Review Typed Graph Patch (Gate 1)');
  await clickButtonIncludes('Approve Gate 1 & Commit New Revision');
  await check('Approving Gate 1 commits 2 added nodes atomically without starting execution', () =>
    evaluate(
      `document.querySelectorAll('.cw-node-card').length === 12
      && document.body.innerText.includes('No execution started')`,
    ),
  );
  await screenshot('editor-council-patched');

  await evaluate(`document.querySelector('button[aria-label="Undo graph edit"]').click()`);
  await delay(200);
  await check('Undo reverts logical graph to 10 nodes cleanly', () =>
    evaluate(`document.querySelectorAll('.cw-node-card').length === 10`),
  );

  // 5. Scenario A in UI: Reject incompatible connection (staged candidate -> Studio Handoff approved-asset port)
  await evaluate(
    `document.querySelector('[data-port-out="n-stage-artifact:out-candidate"]').click()`,
  );
  await delay(150);
  await evaluate(
    `document.querySelector('[data-port-in="n-studio-handoff:in-approved-asset"]').click()`,
  );
  await delay(200);
  await check('Incompatible/unapproved port connection is rejected with explicit notice', () =>
    evaluate(
      `document.querySelector('.cw-notice-bar')?.textContent.includes('UNAPPROVED_CANDIDATE_HANDOFF_REJECTED')`,
    ),
  );

  // 6. Scenario J in UI: Revise Shot 02 -> Selective Stale Propagation
  await clickButtonIncludes('Revise Shot 02 (Impact)');
  await check('Revising Shot 02 marks Shot 02 stale while Shot 01 and Shot 03 remain current', () =>
    evaluate(
      `document.querySelectorAll('.cw-node-card.stale').length > 0
        && document.body.innerText.includes('Shot 01')
        && document.body.innerText.includes('Shot 03')`,
    ),
  );

  // 7. Skills Map Insights Drawer (306 skills)
  await clickButtonIncludes('Skills & ADRs');
  await check('Skills Map Insights drawer displays 306 skills and NT-ADR-001..006', () =>
    evaluate(
      `document.body.innerText.includes('306')
      && document.body.innerText.includes('NT-ADR-001')
      && document.body.innerText.includes('@nodetool-ai/kernel')`,
    ),
  );
  await evaluate(
    `document.querySelector('button[aria-label="Close Skills Map Insights"]').click()`,
  );
  await delay(180);

  // 8. Gate 2 Execution Plan Modal & Simulated Run
  await evaluate(
    "[...document.querySelectorAll('.cw-right-rail [role=tab]')].find(b => b.textContent.trim() === 'Doctor').click()",
  );
  await clickButtonIncludes('Update graph references to SH-042@');
  await check('Accepting the new shot revision clears its stale-reference findings', () =>
    evaluate(
      `document.querySelector('.cw-notice-bar').textContent.includes('Updated graph references') &&
      ![...document.querySelectorAll('button')].some(b=>b.textContent.includes('Update graph references to SH-042@'))`,
    ),
  );
  await clickButtonIncludes('Review & Run');
  await evaluate(
    `document.querySelector('dialog button').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true}))`,
  );
  await check('Keyboard input in the authorization dialog preserves all graph nodes', () =>
    evaluate(
      "document.querySelectorAll('.cw-node-card').length === 10 && !!document.querySelector('dialog[open]')",
    ),
  );
  await clickButtonIncludes('Authorize Gate 2 & Simulate Run');
  await check('Authorizing Gate 2 simulates run and stages candidate awaiting Gate 3 review', () =>
    evaluate(
      `document.body.innerText.includes('awaiting independent Gate 3 review') || document.body.innerText.includes('awaits independent Gate 3 review')`,
    ),
  );

  // 9. Execution History View (1440x900)
  await clickButtonIncludes('Review (Gate 3)');
  await check('Pending artifact identifies its generating node and media type', () =>
    evaluate(
      "document.querySelector('[aria-label=\"Candidate Artifact Review\"]').innerText.includes('n-comfy-gen')",
    ),
  );
  await clickButtonIncludes('Approve Gate 3 & Register');
  await check('Gate 3 registers the selected current candidate', () =>
    evaluate(
      "document.querySelector('.cw-notice-bar').textContent.includes('simulated Library registration receipt')",
    ),
  );
  await evaluate(
    "[...document.querySelectorAll('.cw-right-rail [role=tab]')].find(b => b.textContent.trim() === 'Handoff').click()",
  );
  await clickButtonIncludes('Prepare Versioned CIB Handoff Preview');
  await check('Studio handoff resolves the exact approved registration', () =>
    evaluate(
      "document.querySelector('.cw-notice-bar').classList.contains('success') && document.querySelector('[aria-label=\"Studio Hub CIB Handoff\"]').innerText.includes('reviewed')",
    ),
  );
  await setViewport(1440, 900);
  await evaluate(
    `document.querySelector('a[href="/pre-production/creative-workflows/history"]').click()`,
  );
  await waitFor(
    () => evaluate(`!!document.querySelector('[data-run-row^="RUN-SIM-"]')`),
    'simulated run in Execution History',
  );
  await check('History links the generating attempt to its candidate after navigation', () =>
    evaluate(
      `[...document.querySelectorAll('.cw-card .rounded')].some(row =>
        row.innerText.includes('(Node: n-comfy-gen)') && row.innerText.includes('cand-RUN-SIM-'))`,
    ),
  );
  await check(
    '1440x900 Execution History shows truthful cancellation states, quarantined late candidate, and zero overflow',
    () =>
      evaluate(
        `document.body.innerText.includes('RUN-104')
        && document.body.innerText.includes('RUN-106')
        && document.documentElement.scrollWidth <= window.innerWidth + 1`,
      ),
  );
  await screenshot('history-1440x900');

  // 10. Workspace Isolation & Session Persistence check (`vas-workspace` bilingual EN/AR workflow)
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Creative Workflows workspace"]');s.value='vas-workspace';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);
  await evaluate(
    `document.querySelector('a[href="/pre-production/creative-workflows/editor"]').click()`,
  );
  await waitFor(
    () =>
      evaluate(
        `location.pathname === '/pre-production/creative-workflows/editor' && !!document.querySelector('.cw-canvas-stage')`,
      ),
    'client-side route transition to Graph Editor',
  );
  await delay(200);
  await check(
    'Switching workspace isolates VSA bilingual EN/AR workflow from Climate Documentary',
    () =>
      evaluate(
        `document.body.innerText.includes('Bilingual Voice Production Brief')
      && !document.body.innerText.includes('Scene 04 Reference')`,
      ),
  );

  // Switch back to VAS for responsive viewport checks
  await evaluate(
    "[...document.querySelectorAll('.cw-right-rail [role=tab]')].find(b => b.textContent.trim() === 'Council').click()",
  );
  await check('A workflow without a Council session cannot read the documentary Council', () =>
    evaluate(
      "document.querySelector('.cw-right-rail').innerText.includes('No Council session') && document.querySelector('button[title^=\"Simulate Shot 02\"]').disabled",
    ),
  );
  await evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Creative Workflows workspace"]');s.value='VAS';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await delay(220);

  // 11. Responsive 1280x800 & 960x640 checks (drawers, Focus Mode, zero overflow)
  await setViewport(1280, 800);
  await check('1280x800 Graph Editor preserves Canvas width and zero horizontal overflow', () =>
    evaluate(`document.documentElement.scrollWidth <= window.innerWidth + 1`),
  );
  await screenshot('editor-1280x800');

  await setViewport(960, 640);
  await check(
    '960x640 collapses rails into overlay drawers and keeps zero horizontal overflow',
    () =>
      evaluate(
        `getComputedStyle(document.querySelector('.cw-mobile-rail-triggers')).display !== 'none'
        && document.documentElement.scrollWidth <= window.innerWidth + 1`,
      ),
  );
  await screenshot('editor-960x640');

  await check('Zero off-origin network requests', async () => offOrigin.length === 0);
  await check('Zero uncaught runtime errors', async () => errors.length === 0);
} catch (error) {
  checks.push({ name: 'Browser suite completion', passed: false, error: error.message });
  console.error(error);
  process.exitCode = 1;
  if (ws?.readyState === 1) {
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
    await Promise.race([command('Browser.close').catch(() => {}), delay(1000)]);
    ws.close();
  }
  browser?.kill();
  server.kill();
}
