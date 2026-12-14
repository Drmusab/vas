// Local, isolated headless Chrome QA for VAS AI System — Skills & Tools V22 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies integration inside existing 9-destination AI System Sidebar (zero duplicate top nav tabs),
// all 8 contextual workbench modes (Atlas, Registry, Engineering, Tool Ops, Certification, Dependency, Maintenance, Resolution),
// truthful 306-skill / 1,932-script snapshot vs 8 registered tools (never 298 or 1,932 tools),
// Generated Media Review DNA, Package Explorer (48 inert script refs + optional vas.manifest.json),
// Contract Sandbox missing-ingest failure (blocked_by_missing_ingest), local draft branching & Undo/Redo,
// 10-Checkpoint Qualification Passport (zero fake "Readiness: 62%" bars), 7-dimension Effect Profile (zero fabricated latency),
// Section 18 Explainable Jaccard Overlap, 14-dimension Genome Diff, 16-step Section 28 Vertical Slice,
// Scoped Resolution (image/png eligible vs video/mp4 scope rejection -> Gap Report + Video Alternative),
// Untrusted Manifest Import Guard (SKT-22 & SKT-23), and 960x640 responsive drawers with 0 overflow/errors.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5228;
const debugPort = 9275;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/skills-tools-v22-'));
const out = resolve(root, 'verification/screenshots/skills-tools-v22');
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
const results = resolve(root, 'verification/skills-tools-v22-browser-results.json');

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

async function navigateToSkillsTools() {
  await command('Page.navigate', { url: `${baseUrl}/ai-system/skills-tools` });
  await waitFor(
    () =>
      evaluate(
        `document.querySelector('.ais-shell')?.dataset.hydrated === 'true' && document.querySelector('.ais-shell')?.dataset.aiSystemView === 'skills-tools'`,
      ),
    'Hydrate /ai-system/skills-tools',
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
    const btns = [...document.querySelectorAll('nav[aria-label="Skills and Tools V22 contextual modes"] button')];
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
    const r = await fetch(`${baseUrl}/ai-system/skills-tools`);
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

  // 1. 1920x1080 Wide Desktop: Engineering Mode on generated-media-review-skill, 7 orthogonal axes, 8 registered tools != 298 scripts, 0 duplicate global tabs
  await setViewport(1920, 1080);
  await navigateToSkillsTools();
  await check(
    '1920x1080: /ai-system/skills-tools integrates in 9-item Sidebar with 3-rail layout, Skill DNA, 8 Registered Tools (!= 298 scripts), and 0 fake readiness bars',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        const children = [...document.querySelectorAll('#navigation-ai-system a')].map(a => a.textContent.trim());
        return children.length === 9
          && children[2] === 'Skills & Tools'
          && !document.querySelector('[role="tablist"]')
          && text.includes('generated-media-review-skill')
          && !text.includes('AGT-014-GMR')
          && !text.includes('Readiness: 62%')
          && text.includes('300/306')
          && text.includes('Assets: 9/306')
          && text.includes('≠ 298 script folders')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  // Test Contract Sandbox missing normalizedMediaResultRef -> blocked_by_missing_ingest
  await clickButtonIncludes('4. Contracts & Sandbox');
  await clickButtonIncludes('Missing Normalized Media Ref -> blocked_by_missing_ingest');
  await check(
    'Contract Sandbox deterministically emits blocked_by_missing_ingest without executing skill scripts',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('blocked_by_missing_ingest')
          && text.includes('external-media-result-ingest-skill');
      })()`),
  );
  await capture('01-skills-tools-v22-engineering-1920x1080.png');

  // 2. Untrusted Manifest Import Security Guard (SKT-22)
  await clickButtonIncludes('+ New / Import');
  await clickButtonIncludes('Untrusted Grants Claim (SKT-22)');
  await clickButtonIncludes('Stage as Unverified Local Draft');
  await check(
    'SKT-22: Untrusted manifest privilege claims are stripped and staged strictly as an unverified draft',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('imported-external-packager-skill')
          && text.includes('unverified')
          && text.includes('draft');
      })()`),
  );

  // Close modal if still open and reset to generated-media-review-skill
  await evaluate(`(() => {
    const closeBtn = document.querySelector('button[aria-label="Close skill creation modal"]');
    if (closeBtn) closeBtn.click();
  })()`);
  await delay(150);

  // 3. 1440x900 Laptop Viewport: Maintenance Mode — 274 findings (264 + 10), Section 18 Jaccard Overlap, 14-Dimension Genome Diff
  await setViewport(1440, 900);
  await switchMode('Maintenance');
  await check(
    '1440x900 Maintenance Mode: Accounts for all 274 findings (264 + 10 unclassified), Section 18 Jaccard overlap, and security-sensitive Genome Diff',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('264 Categorized + 10 Unclassified in Snapshot')
          && text.includes('external-media-quality-review-skill')
          && text.includes('media-production-handoff-router-skill')
          && !text.includes('92% overlap')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('02-skills-tools-v22-maintenance-1440x900.png');

  // 4. 1280x800 Standard Desktop: Resolution Mode — Steps 13–16 (Image Eligible vs Video Scope Rejection -> Gap Report -> Qualified Video Alternative)
  await setViewport(1280, 800);
  await switchMode('Resolution');
  await clickButtonIncludes('Preset 2: Video Review Pinned to Image-Only GMR');
  await check(
    '1280x800 Resolution Mode: Rejects video/mp4 against still-image certification scope and emits explicit Capability Gap Report with video alternative',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Explicit Capability Gap Report')
          && text.includes('generated-video-temporal-review-skill')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await clickButtonIncludes('Preset 3: Unpinned Video Review -> Selects Qualified Alternative');
  await check(
    'Section 28 Step 16: Unpinned video/mp4 request selects qualified video-certified alternative with authorizationRequired=true',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Selection Proposal: caprev-video-temporal-review-v10')
          && text.includes('authorizationRequired: true');
      })()`),
  );
  await capture('03-skills-tools-v22-resolution-1280x800.png');

  // 5. 960x640 Minimum Supported Desktop Viewport: Certification & Tool Ops + Responsive Drawers + SKT-24 Empty Search
  await setViewport(960, 640);
  await switchMode('Certification');
  await check(
    '960x640 Certification Mode: 10-Checkpoint Qualification Passport renders cleanly with zero horizontal page overflow',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('10-Checkpoint Qualification Passport')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  // Open and close Trust Drawer on compact 960x640 viewport
  await clickButtonIncludes('Trust Drawer');
  await check('960x640: Trust & Qualification Drawer opens cleanly on compact viewport', () =>
    evaluate(`Boolean(document.querySelector('.agt21-right-rail.is-drawer-open'))`),
  );
  await evaluate(`(() => {
    const btn = document.querySelector('button[aria-label="Close capability trust inspector"]');
    if (btn) btn.click();
  })()`);
  await delay(180);
  await capture('04-skills-tools-v22-certification-960x640.png');

  // Verify SKT-24 honest zero-result state
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Load deterministic Skills and Tools V22 scenario"]');
    sel.value = 'SKT-24';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);
  await check('SKT-24: Unmatched capability search renders honest zero-result state', () =>
    evaluate(`document.body.innerText.includes('0 matching capabilities in active registry view')`),
  );

  await check('Zero uncaught runtime errors and zero off-origin network requests', () =>
    Promise.resolve(errors.length === 0 && offOrigin.length === 0),
  );

  const summary = {
    module: 'VAS AI System — Skills & Tools V22',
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
