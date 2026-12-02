import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import type { AppConfig } from '../src/config/env';
import { createDatabase, type DatabaseConnection } from '../src/database';
import { TransferService } from '../src/services/transferService';
import { generateStoredName } from '../src/utils/files';

export interface TestContext {
  app: Express;
  db: DatabaseConnection;
  service: TransferService;
  config: AppConfig;
  tempDir: string;
  close: () => void;
}

export function createTestContext(overrides: Partial<AppConfig> = {}): TestContext {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deaddrop-test-'));
  const config: AppConfig = {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    databasePath: path.join(tempDir, 'test.db'),
    storageDir: path.join(tempDir, 'storage'),
    maxUploadBytes: 1024 * 1024,
    corsOrigins: ['http://localhost:5173'],
    cleanupIntervalMs: 60_000,
    rateLimit: { windowMs: 60_000, uploads: 1_000, retrievals: 1_000 },
    clientDistDir: path.join(tempDir, 'no-client-build'),
    trustProxy: false,
    ...overrides,
  };

  fs.mkdirSync(config.storageDir, { recursive: true });
  const db = createDatabase(config.databasePath);
  const service = new TransferService(db, config.storageDir);
  const app = createApp({ config, db, transferService: service });

  return {
    app,
    db,
    service,
    config,
    tempDir,
    close: () => {
      db.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

export interface UploadOptions {
  filename?: string;
  content?: Buffer;
  mimeType?: string;
  expiresIn?: number | string;
  maxDownloads?: number | string;
}

export function uploadFile(app: Express, options: UploadOptions = {}) {
  const {
    filename = 'note.txt',
    content = Buffer.from('hello deaddrop'),
    mimeType = 'text/plain',
    expiresIn = 24 * 60 * 60 * 1000,
    maxDownloads = 1,
  } = options;

  const req = request(app)
    .post('/api/transfers')
    .attach('file', content, { filename, contentType: mimeType });

  if (expiresIn !== undefined) req.field('expiresIn', String(expiresIn));
  if (maxDownloads !== undefined) req.field('maxDownloads', String(maxDownloads));

  return req;
}

export interface InsertOptions {
  code?: string;
  expiresAt?: number;
  maxDownloads?: number | null;
  downloadCount?: number;
  content?: string;
}

/** Inserts a transfer directly, bypassing validation, for edge-case tests. */
export function insertTransfer(
  context: TestContext,
  {
    code = 'ABC234',
    expiresAt = Date.now() + 60_000,
    maxDownloads = 1,
    downloadCount = 0,
    content = 'stored content',
  }: InsertOptions = {},
) {
  const storedName = generateStoredName();
  const filePath = path.join(context.config.storageDir, storedName);
  fs.writeFileSync(filePath, content);

  context.db
    .prepare(
      `INSERT INTO transfers
         (code, original_name, stored_name, file_size, mime_type, expires_at, max_downloads, download_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      code,
      'inserted.txt',
      storedName,
      Buffer.byteLength(content),
      'text/plain',
      expiresAt,
      maxDownloads,
      downloadCount,
      Date.now(),
    );

  return { code, storedName, filePath };
}
