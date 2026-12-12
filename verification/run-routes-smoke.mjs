import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { runRoutesSmoke } from './routes-smoke.mjs';

const port = Number(process.env.VAS_SMOKE_PORT ?? '5187');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('VAS_SMOKE_PORT must be an integer from 1 to 65535.');
}

// Spawn Node directly: no shell, no visible Windows helper, and no unrelated server cleanup.
const server = spawn(
  process.execPath,
  [
    fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url)),
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ],
  {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, BROWSER: 'none' },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);

let output = '';
let startupError;
let serverExited = false;
const capture = (chunk) => {
  output = `${output}${chunk}`.slice(-24_000);
};
server.stdout.on('data', capture);
server.stderr.on('data', capture);
server.once('error', (error) => {
  startupError = error;
});
server.once('exit', () => {
  serverExited = true;
});

try {
  const startedAt = Date.now();
  while (!output.includes(`http://127.0.0.1:${port}`)) {
    if (startupError) throw startupError;
    if (serverExited) throw new Error(`Temporary Vite server exited before readiness.\n${output}`);
    if (Date.now() - startedAt > 45_000) {
      throw new Error(`Temporary Vite server did not become ready within 45 seconds.\n${output}`);
    }
    await delay(100);
  }
  // Vite opens the port before compiling the shared app shell on its first request.
  const firstPage = await fetch(`http://127.0.0.1:${port}/`, {
    signal: AbortSignal.timeout(90_000),
  });
  if (!firstPage.ok) throw new Error(`App shell startup returned HTTP ${firstPage.status}.`);
  await firstPage.arrayBuffer();
  await runRoutesSmoke(port);
} catch (error) {
  console.error(error);
  if (output.trim()) console.error(`Temporary server output:\n${output}`);
  process.exitCode = 1;
} finally {
  if (server.pid && !serverExited) {
    const exited = once(server, 'exit').catch(() => {});
    server.kill();
    await Promise.race([exited, delay(3_000)]);
    if (!serverExited) {
      server.kill('SIGKILL');
      await Promise.race([exited, delay(1_000)]);
    }
  }
}
