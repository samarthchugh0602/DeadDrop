import { expect, test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const projectRoot = path.resolve(__dirname, '..', '..');
const serverEntry = path.join(projectRoot, 'server', 'dist', 'index.js');
const clientIndex = path.join(projectRoot, 'client', 'dist', 'index.html');

let server: ChildProcess | null = null;
let serverLog = '';
let tempDir = '';
let origin = '';

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Could not determine a free port.'));
        return;
      }
      const { port } = address;
      probe.close(() => resolve(port));
    });
  });
}

async function waitForHealth(url: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (server && server.exitCode !== null) {
      throw new Error(`Server exited early (code ${server.exitCode}).\n${serverLog}`);
    }
    try {
      const response = await fetch(`${url}/api/health`);
      if (response.ok) return;
    } catch {
      /* not listening yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  throw new Error(`Server did not become ready at ${url}.\n${serverLog}`);
}

test.beforeAll(async () => {
  if (!fs.existsSync(serverEntry) || !fs.existsSync(clientIndex)) {
    throw new Error('Run `npm run build` before the E2E suite (or use `npm run test:e2e`).');
  }

  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deaddrop-e2e-'));
  const port = await getFreePort();
  origin = `http://127.0.0.1:${port}`;

  server = spawn(process.execPath, [serverEntry], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(port),
      DATABASE_PATH: path.join(tempDir, 'e2e.db'),
      STORAGE_DIR: path.join(tempDir, 'storage'),
      CORS_ORIGINS: origin,
      CLEANUP_INTERVAL_MS: '60000',
      RATE_LIMIT_UPLOADS: '100',
      RATE_LIMIT_RETRIEVALS: '500',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  server.stdout?.on('data', (chunk: Buffer) => {
    serverLog += chunk.toString();
  });
  server.stderr?.on('data', (chunk: Buffer) => {
    serverLog += chunk.toString();
  });

  await waitForHealth(origin);
});

test.afterAll(async () => {
  if (server) {
    const running = server;
    server = null;
    running.kill();
    await new Promise<void>((resolve) => {
      if (running.exitCode !== null) {
        resolve();
        return;
      }
      running.once('exit', () => resolve());
      setTimeout(resolve, 5_000).unref();
    });
  }

  if (tempDir) {
    fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test('uploads a file, shares its code, and downloads it exactly once', async ({ page }) => {
  const filename = 'e2e-note.txt';
  const content = 'DeadDrop end-to-end payload.\nSecond line.';

  await page.goto(`${origin}/send`);
  await expect(page.getByRole('heading', { name: 'Upload. Get a code. Done.' })).toBeVisible();

  // Default options: 24 hours and one download.
  await page.locator('input[type="file"]').setInputFiles({
    name: filename,
    mimeType: 'text/plain',
    buffer: Buffer.from(content),
  });
  await expect(page.getByText(filename)).toBeVisible();

  await page.getByRole('button', { name: 'Upload file' }).click();

  await expect(page.getByRole('heading', { name: 'Transfer ready' })).toBeVisible();
  const code = (await page.locator('p.select-all').innerText()).trim();
  expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);

  // Share the code by carrying it to the receive page.
  await page.getByRole('button', { name: 'Receive a file' }).click();
  await expect(page).toHaveURL(`${origin}/receive`);

  await page.getByLabel('Retrieval code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Find file' }).click();

  await expect(page.getByText('Transfer found')).toBeVisible();
  await expect(page.getByRole('heading', { name: filename })).toBeVisible();
  await expect(page.getByText('1 of 1 remaining')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download file' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe(filename);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  expect(fs.readFileSync(downloadPath!, 'utf8')).toBe(content);

  // The server deleted the stored file and the UI reflects the spent limit.
  await expect(page.getByText('Download limit reached')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download file' })).toHaveCount(0);
});
