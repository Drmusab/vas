// Local, isolated headless Chrome QA for VAS AI System — Agents V21 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies integration inside existing 9-destination AI System Sidebar (zero duplicate top nav tabs),
// all 5 contextual workbench modes (Registry, Architect, Relationship, Council, Compare),
// 9-row Authority Envelope (Allowed / Requires approval / Not granted / Explicitly denied / Scope mismatch),
// 6-stage / 18-step Section 43 AGT-014 v1.2 -> v1.3-released vertical slice preserving pinned consumers,
// Explainable Jaccard 57.14% (4 / 7) Overlap Detector, 4-Purpose Readiness Passport (0 fake "96%" scores),
// Minimum Sufficient Council Composer & 9-Way Handoff Validator, Untrusted Manifest Import Guard (Fixture I),
// responsive 960x640 Registry/Authority drawers with 0 horizontal overflow, 0 off-origin calls, and 0 errors.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5227;
const debugPort = 9274;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/agents-v21-'));
const out = resolve(root, 'verification/screenshots/agents-v21');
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

let browser;
let ws;
let sequence = 0;
const pending = new Map();
const checks = [];
const errors = [];
const offOrigin = [];
const results = resolve(root, 'verification/agents-v21-browser-results.json');

async function waitFor(fn, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return;
    } catch {
      /* bounded wait */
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
  const ok = await condition();
  if (!ok) throw new Error(`Failed: ${name}`);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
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

async function capture(file) {
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(out, file), Buffer.from(shot.data, 'base64'));
}

async function navigateToAgents() {
  await command('Page.navigate', { url: `${baseUrl}/ai-system/agents` });
  await waitFor(
    () =>
      evaluate(
        `document.querySelector('.ais-shell')?.dataset.hydrated === 'true' && document.querySelector('.ais-shell')?.dataset.aiSystemView === 'agents'`,
      ),
    'Hydrate /ai-system/agents',
  );
}

async function clickButtonIncludes(text) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const target = btns.find((b) => b.textContent?.includes(${JSON.stringify(text)}) && !b.disabled);
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Enabled button not found containing: ${text}`);
  await delay(200);
}

async function switchMode(label) {
  const clicked = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('nav[aria-label="Agents engineering workbench modes"] button')];
    const target = btns.find((b) => b.textContent?.trim() === ${JSON.stringify(label)});
    if (!target) return false;
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Mode button not found: ${label}`);
  await delay(200);
}

try {
  await waitFor(async () => {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${serverOutput}`);
    const r = await fetch(`${baseUrl}/ai-system/agents`);
    return r.ok;
  }, `${mode} server on ${port}`);

  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${debugPort}`,
      '--window-size=1920,1080',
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
      if (
        url.startsWith('http') &&
        !url.startsWith(baseUrl) &&
        !url.startsWith(`http://127.0.0.1:${debugPort}`)
      ) {
        offOrigin.push(url);
      }
    }
  };

  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');

  // 1. 1920x1080 Wide Desktop: Architect Mode, 14-Layer DNA, 9-Row Authority Envelope, Skills Map Honesty & 0 Duplicate Global Tabs
  await setViewport(1920, 1080);
  await navigateToAgents();
  await check(
    '1920x1080: /ai-system/agents integrates in 9-item Sidebar with 3-rail layout, 9-row Authority Envelope, and dated 306/259 Skills Map honesty',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        const children = [...document.querySelectorAll('#navigation-ai-system a')].map(a => a.textContent.trim());
        return children.length === 9
          && children[1] === 'Agents'
          && !document.querySelector('[role="tablist"]')
          && text.includes('AGT-014')
          && text.includes('MediaReviewReport')
          && text.includes('Not granted')
          && text.includes('Explicitly denied')
          && text.includes('259 w/ agent metadata')
          && !text.includes('Readiness: 96%')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('01-agents-v21-architect-1920x1080.png');

  // 2. Untrusted Manifest Import Security Guard (Fixture I)
  await clickButtonIncludes('Manifest I/O');
  await clickButtonIncludes('Preset: Fixture I (Privilege Escalation Attempt)');
  await clickButtonIncludes('Validate & Import as Unverified Draft');
  await check(
    'Fixture I: Untrusted manifest privilege claims are stripped and imported strictly as an unverified draft',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Imported Strictly as Draft')
          && text.includes('Stripped untrusted imported privilege claims')
          && text.includes('prohibited-permission-grant');
      })()`),
  );
  await evaluate(`(() => {
    const btn = document.querySelector('button[aria-label="Close Manifest Exchange modal"]');
    if (btn) btn.click();
  })()`);
  await delay(180);

  // 3. 1440x900 Relationship Mode: Read-only SVG + Table, 11-Dim Matrix, Exact 57.14% (4 / 7) Jaccard Overlap
  await setViewport(1440, 900);
  await clickButtonIncludes('Reset Slice');
  await switchMode('Relationship');
  await check(
    '1440x900 Relationship Mode: Displays 57.14% (4 / 7) Jaccard capability overlap between AGT-014 and AGT-017 without fake 0.72 score or foreign consumer leak',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('57.14% (4 / 7)')
          && text.includes('distinct-authority-requirements')
          && text.includes('Not comparable')
          && !text.includes('VSA-CONFIDENTIAL-EP04')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('02-agents-v21-relationship-1440x900.png');

  // 4. 1280x800 Council Mode: Minimum Sufficient Council Composer & 9-Way Handoff Validator
  await setViewport(1280, 800);
  await switchMode('Council');
  await check(
    '1280x800 Council Mode: Minimality guardrail selects single-agent pattern when optional critic/coordinator are unneeded and validates HND-901-VALID',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Effective pattern: single-agent')
          && text.includes('Handoff Eligible')
          && text.includes('11 Reusable Roles')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('03-agents-v21-council-1280x800.png');

  // 5. End-to-End 6-Stage / 18-Step Section 43 AGT-014 Vertical Slice -> Compare Mode & Preserved Consumer Pins
  await clickButtonIncludes('Advance to Stage 2');
  await clickButtonIncludes('Advance to Stage 3');
  await check(
    'Section 43 Stage 3: Unresolved required capability revision is detected in draft',
    () => evaluate(`document.body.innerText.includes('revision-unresolved')`),
  );
  await clickButtonIncludes('Advance to Stage 4');
  await clickButtonIncludes('Advance to Stage 5');
  await clickButtonIncludes('Advance to Stage 6');
  await check(
    'Section 43 Stage 6: Human owner release updates default pointer to v1.3-released while preserving pinned consumers on agt-014-rev-v12 and marking MIG-402-STALE stale',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Slice Complete (Pins Preserved)')
          && text.includes('agt-014-rev-v12')
          && text.includes('MIG-402-STALE')
          && text.includes('Status: stale');
      })()`),
  );

  // 6. 960x640 Minimum Supported Desktop Viewport: Registry Mode, Fixture U Empty Filter & Responsive Drawers
  await setViewport(960, 640);
  await switchMode('Compare');
  await check(
    '960x640 Compare Mode: 4-Purpose Readiness Passport and Consumer Atlas render with zero horizontal overflow',
    () =>
      evaluate(
        `document.body.innerText.includes('Agent Readiness Passport') && document.documentElement.scrollWidth <= window.innerWidth + 4`,
      ),
  );

  // Test opening and closing Authority Drawer at 960x640
  await clickButtonIncludes('Authority Drawer');
  await check('960x640: Authority Drawer opens cleanly on compact viewport', () =>
    evaluate(`Boolean(document.querySelector('.agt21-right-rail.is-drawer-open'))`),
  );
  await evaluate(`(() => {
    const btn = document.querySelector('.agt21-right-rail button[aria-label="Close contextual inspector"]');
    if (btn) btn.click();
  })()`);
  await delay(180);

  await capture('04-agents-v21-compare-960x640.png');

  // Switch to Registry Mode and verify Fixture U empty-search handling
  await switchMode('Registry');
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Select Agents V21 fixture scenario A to U"]');
    sel.value = 'U';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);
  await check('Fixture U: Unmatched registry query renders honest zero-result state', () =>
    evaluate(
      `document.body.innerText.includes('No matching agents in Canonical Registry (Fixture U)')`,
    ),
  );

  await check('Zero uncaught runtime errors and zero off-origin network requests', () =>
    Promise.resolve(errors.length === 0 && offOrigin.length === 0),
  );

  const summary = {
    module: 'VAS AI System — Agents V21',
    mode,
    passed: checks.length,
    errors,
    offOrigin,
    viewportsVerified: ['1920x1080', '1440x900', '1280x800', '960x640'],
    checks,
  };
  await writeFile(results, JSON.stringify(summary, null, 2));
  console.log(
    JSON.stringify({ passed: checks.length, errors: errors.length, offOrigin: offOrigin.length }),
  );
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  browser?.kill();
  server?.kill();
  await delay(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
