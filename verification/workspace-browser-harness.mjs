// Local, isolated headless Chrome QA. No user browser profile, providers or network sites are used.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
export async function browserSuite(
  { name, version, route, selector, port, debugPort, height = 1000 },
  run,
) {
  const root = resolve(import.meta.dirname, '..');
  const mode = process.env.VAS_BROWSER_MODE === 'preview' ? 'preview' : 'dev';
  const chrome = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync);
  if (!chrome) throw new Error('Installed Chrome or Edge is required for this local QA runner.');
  await mkdir(resolve(root, '.tmp'), { recursive: true });
  const profile = await mkdtemp(resolve(root, '.tmp/' + name + '-browser-'));
  const out = resolve(root, 'verification/screenshots/' + name + '-' + version);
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
  const results = resolve(root, 'verification/' + name + '-browser-results.json');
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
  async function navigate(path = route) {
    await command('Page.navigate', { url: 'http://127.0.0.1:' + port + path });
    await waitFor(
      () => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')'),
      name + ' hydration',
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
    ws.addEventListener('close', () => {
      for (const request of pending.values()) request.reject(new Error('Isolated browser closed.'));
      pending.clear();
    });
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
      height,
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

    await run({
      navigate,
      command,
      evaluate,
      check,
      click,
      cssClick,
      ariaClick,
      select,
      input,
      checkbox,
      delay,
      screenshot,
    });
    await check(
      'No off-origin frontend requests or API calls',
      async () =>
        requests.every(
          (url) =>
            url.startsWith('http://127.0.0.1:' + port + '/') ||
            url.startsWith('data:') ||
            url.startsWith('blob:'),
        ) && requests.every((url) => !url.includes('/api/')),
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
      ) + '\n',
    );
    if (ws?.readyState === 1) {
      await Promise.race([command('Browser.close').catch(() => {}), delay(1200)]);
      ws.close();
    }
    browser?.kill();
    server.kill();
  }
}
