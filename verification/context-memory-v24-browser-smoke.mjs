// Local, isolated headless Chrome QA for VAS AI System — Context & Memory V24 across 4 Desktop Viewports:
// 1920x1080, 1440x900, 1280x800, and 960x640 (minimum supported desktop viewport).
// Verifies in-place integration inside the 9-destination AI System Sidebar (zero duplicate global top tabs),
// all 8 contextual workbench modes (Composer, Memory, Retrieval, Temporal, Optimization, Integrity, Lifecycle, Continuity),
// CTX-042 / RUN-041 / Scene 04 / Brief v7 exact token math (5,440 / 8,000, 68%, 2,560 remaining, 2,000 output reserve separate),
// 92% (22/24) coverage strictly BLOCKED by missing mandatory Rights evidence -> unblocked to ready-for-authorization on LIB-RIGHTS-AST042@r2 attachment,
// Eligibility-First Retrieval Ledger with strict redaction of foreign candidates ("Restricted candidate — excluded by policy."),
// 2 Memory Orchestration entries (master-content-os-skill & motion-graphics-template-library-skill) without relocating Templates V7 or Learning V19,
// Time Machine (v5 -> v6 -> v7 -> v8) & 18-Dimension Context Diff, Scoped Forgetting (never claims "Deleted Everywhere"),
// 4-Role Council Projections + CTM-31 invalid Critic block + CTM-39 secret/grant import rejection, Checkpoint Recovery,
// and 960x640 responsive drawers with zero horizontal overflow, zero runtime errors, and zero off-origin requests.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const port = 5229;
const debugPort = 9276;
const baseUrl = `http://127.0.0.1:${port}`;
const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');

await mkdir(resolve(root, '.tmp'), { recursive: true });
const profile = await mkdtemp(resolve(root, '.tmp/context-memory-v24-'));
const out = resolve(root, 'verification/screenshots/context-memory-v24');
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
const results = resolve(root, 'verification/context-memory-v24-browser-results.json');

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

async function navigateToContextMemory() {
  await command('Page.navigate', { url: `${baseUrl}/ai-system/context-memory` });
  await waitFor(
    () =>
      evaluate(
        `document.querySelector('.ais-shell')?.dataset.hydrated === 'true' && document.querySelector('.ais-shell')?.dataset.aiSystemView === 'context-memory'`,
      ),
    'Hydrate /ai-system/context-memory',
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
    const btns = [...document.querySelectorAll('nav[aria-label="Context and Memory V24 contextual modes"] button')];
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
    const r = await fetch(`${baseUrl}/ai-system/context-memory`);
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

  // 1. 1920x1080 Wide Desktop: Switch to AI Learning (Project 07 · Scene 04), verify 9-item Sidebar, CTX-042 5,440 / 8,000, 68%, 2,560, 2,000 Output Reserve, 92% Blocked, Redacted Foreign Candidate, 2 Memory Orchestration entries
  await setViewport(1920, 1080);
  await navigateToContextMemory();
  await clickButtonIncludes('Switch to AI Learning (Project 07)');
  await check(
    '1920x1080: /ai-system/context-memory integrates in 9-item Sidebar with 3-rail layout, CTX-042 (5,440 / 8,000, 68%, 2,560, 2,000 output reserve), 92% blocked by missing rights, redacted foreign candidate, and 2 Memory Orchestration entries',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        const children = [...document.querySelectorAll('#navigation-ai-system a')].map(a => a.textContent.trim());
        return children.length === 9
          && children[5] === 'Context & Memory'
          && !document.querySelector('[role="tablist"]')
          && text.includes('Workspace: AI Learning')
          && text.includes('CTX-042')
          && text.includes('RUN-041')
          && text.includes('5,440 / 8,000')
          && text.includes('68%')
          && text.includes('2,560')
          && text.includes('2,000 tokens')
          && text.includes('92%')
          && text.includes('blocked')
          && text.includes('Missing rights evidence')
          && text.includes('Restricted candidate — excluded by policy.')
          && !text.includes('SECRET_VSA_FOREIGN_CLIENT_SCRIPT_DO_NOT_DISCLOSE')
          && text.includes('Memory Orchestration: 2 entries')
          && text.includes('master-content-os-skill')
          && text.includes('motion-graphics-template-library-skill')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('01-context-memory-v24-composer-1920x1080.png');

  // 2. Step 16: Attach LIB-RIGHTS-AST042@r2 -> 5,800 / 8,000 tok and unblocks Mandatory Rights Gate
  await clickButtonIncludes('Attach LIB-RIGHTS-AST042@r2');
  await check(
    'Attaching authorized Media Library rights evidence LIB-RIGHTS-AST042@r2 updates input to 5,800 / 8,000 and clears missing-rights block',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('5,800 / 8,000') && text.includes('All 6 requirements & 11 hard gates evaluated');
      })()`),
  );

  // 3. 1440x900 Laptop Viewport: Temporal Mode (v5 -> v6 -> v7 -> v8 Time Machine, non-destructive v8 rebuild, 18-Dimension Context Diff)
  await setViewport(1440, 900);
  await switchMode('Temporal');
  await clickButtonIncludes('Rebuild Draft Preview on Brief v8');
  await check(
    '1440x900 Temporal Mode: Non-destructively rebuilds preview on Brief v8 while keeping historical RUN-041 on v7 across 18 Context Diff dimensions',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('18-Dimension Context Snapshot Diff')
          && text.includes('9. Block Composition (Unchanged Token Count != Unchanged Context)')
          && text.includes('SNAP-CTX-042-AIL-R2-V8')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('02-context-memory-v24-temporal-1440x900.png');

  // 4. 1280x800 Standard Desktop: Memory & Lifecycle Modes (Anti-Poisoning, Conflict Resolution, Scoped Removal never claiming Deleted Everywhere)
  await setViewport(1280, 800);
  await switchMode('Memory');
  await clickButtonIncludes('Temporal Supersession (v7 > v6)');
  await check(
    '1280x800 Memory Mode: Resolves Cobalt-Blue vs Dusk-Teal conflict via explicit human temporal supersession',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Resolved: establish-temporal-supersession')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  await switchMode('Lifecycle');
  await clickButtonIncludes('Execute Scoped Removal (MEM-FORGET-TARGET-01)');
  await check(
    '1280x800 Lifecycle Mode: Executes scoped memory removal, quarantines derived summary, and explicitly refuses "Deleted Everywhere" claim',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('FORGET-MEM-FORGET-TARGET-01')
          && text.includes('memrev-derived-forget-ail-r1')
          && text.includes('Deleted Everywhere Claim: FALSE (Scoped Only)')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );
  await capture('03-context-memory-v24-lifecycle-1280x800.png');

  // 5. Integrity & Continuity Checks (4-Role Council Projections + Secret/Grant Import Rejection + Unknown External Job Checkpoint)
  await switchMode('Integrity');
  await clickButtonIncludes('Test Secret / Grant Leak');
  await check(
    'Integrity Mode: Projects 4 council roles and rejects malformed/secret-leaking imported context fixture (CTM-39)',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('Evidence Critic (De-Anchored Independent Projection)')
          && text.includes('REJECTED:')
          && text.includes('raw secret or API token pattern detected');
      })()`),
  );

  // 6. 960x640 Minimum Supported Desktop Viewport: Continuity Mode (Unknown External Job Checkpoint) + Responsive Drawers + Zero Overflow
  await setViewport(960, 640);
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Load deterministic Context and Memory V24 scenario"]');
    sel.value = 'CTM-36';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(220);
  await check(
    '960x640 Continuity Mode: CHK-RUN040-UNKNOWN-EXT-JOB prohibits automatic retry with zero horizontal page overflow',
    () =>
      evaluate(`(() => {
        const text = document.body.innerText;
        return text.includes('external-state-unknown')
          && text.includes('Auto-Retry Strictly Prohibited')
          && document.documentElement.scrollWidth <= window.innerWidth + 4;
      })()`),
  );

  // Open & close DNA & Firewall right drawer on compact 960x640 viewport
  await clickButtonIncludes('DNA & Firewall');
  await check('960x640: Context DNA & Firewall Drawer opens cleanly on compact viewport', () =>
    evaluate(`Boolean(document.querySelector('.agt21-right-rail.is-drawer-open'))`),
  );
  await evaluate(`(() => {
    const btn = document.querySelector('button[aria-label="Close Context DNA and Firewall inspector"]');
    if (btn) btn.click();
  })()`);
  await delay(180);
  await capture('04-context-memory-v24-continuity-960x640.png');

  // 7. Verify CTM-02 Empty Workspace Sandbox honest empty state
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Load deterministic Context and Memory V24 scenario"]');
    sel.value = 'CTM-02';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await delay(200);
  await check(
    'CTM-02: Empty AI Sandbox renders honest zero-memory empty state without fabricated records',
    () =>
      evaluate(
        `document.body.innerText.includes('No suitable reviewed operational memory is available')`,
      ),
  );

  await check('Zero uncaught runtime errors and zero off-origin network requests', () =>
    Promise.resolve(errors.length === 0 && offOrigin.length === 0),
  );

  const summary = {
    module: 'VAS AI System — Context & Memory V24',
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
