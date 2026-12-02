import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assertStorageOutsideClientDist } from '../src/app';
import { createTestContext, insertTransfer, uploadFile, type TestContext } from './helpers';

let ctx: TestContext;

beforeEach(() => {
  ctx = createTestContext();
});

afterEach(() => {
  ctx.close();
});

describe('GET /api/health', () => {
  it('reports service health', async () => {
    const response = await request(ctx.app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(typeof response.body.uptimeSeconds).toBe('number');
    expect(response.body).not.toHaveProperty('databasePath');
  });
});

describe('POST /api/transfers', () => {
  it('uploads a file and returns a usable code and metadata', async () => {
    const response = await uploadFile(ctx.app, {
      filename: 'report.txt',
      content: Buffer.from('quarterly numbers'),
      maxDownloads: 3,
      expiresIn: 60 * 60 * 1000,
    });

    expect(response.status).toBe(201);
    expect(response.body.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(response.body.originalName).toBe('report.txt');
    expect(response.body.fileSize).toBe(Buffer.byteLength('quarterly numbers'));
    expect(response.body.mimeType).toBe('text/plain');
    expect(response.body.maxDownloads).toBe(3);
    expect(response.body.downloadCount).toBe(0);
    expect(response.body.remainingDownloads).toBe(3);
    expect(response.body.expiresAt).toBeGreaterThan(Date.now());
    expect(response.body).not.toHaveProperty('storedName');
    expect(response.body).not.toHaveProperty('stored_name');
    expect(response.body).not.toHaveProperty('path');

    const row = ctx.service.findByCode(response.body.code);
    expect(row).toBeDefined();
    expect(fs.existsSync(path.join(ctx.config.storageDir, row!.stored_name))).toBe(true);
  });

  it('supports unlimited downloads represented as null', async () => {
    const response = await uploadFile(ctx.app, { maxDownloads: 'unlimited' });
    expect(response.status).toBe(201);
    expect(response.body.maxDownloads).toBeNull();
    expect(response.body.remainingDownloads).toBeNull();
  });

  it('rejects an upload with no file', async () => {
    const response = await request(ctx.app).post('/api/transfers').field('maxDownloads', '1');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('NO_FILE');
  });

  it('rejects invalid expiration and download options without leaving a file behind', async () => {
    const response = await uploadFile(ctx.app, {
      expiresIn: 12_345,
      maxDownloads: 2,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
    expect(fs.readdirSync(ctx.config.storageDir)).toHaveLength(0);
  });

  it('rejects files whose contents do not match the declared type', async () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const response = await uploadFile(ctx.app, {
      filename: 'not-really.pdf',
      content: pngHeader,
      mimeType: 'application/pdf',
    });

    expect(response.status).toBe(415);
    expect(response.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(fs.readdirSync(ctx.config.storageDir)).toHaveLength(0);
  });

  it('strips path components from the original filename', async () => {
    const response = await uploadFile(ctx.app, { filename: '../../evil.txt' });
    expect(response.status).toBe(201);
    expect(response.body.originalName).toBe('evil.txt');
  });
});

describe('oversized uploads', () => {
  it('returns 413 when the file exceeds the configured limit', async () => {
    ctx.close();
    ctx = createTestContext({ maxUploadBytes: 1024 });

    const response = await uploadFile(ctx.app, {
      filename: 'big.bin',
      content: Buffer.alloc(2048, 1),
      mimeType: 'application/octet-stream',
    });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('FILE_TOO_LARGE');
    expect(fs.readdirSync(ctx.config.storageDir)).toHaveLength(0);
  });
});

describe('GET /api/transfers/:code', () => {
  it('rejects malformed codes', async () => {
    const response = await request(ctx.app).get('/api/transfers/ABC');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CODE');
  });

  it('returns 404 for an unknown code', async () => {
    const response = await request(ctx.app).get('/api/transfers/ZZZZZZ');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('normalizes lowercase codes and returns public metadata', async () => {
    const upload = await uploadFile(ctx.app, { maxDownloads: 5 });
    const code = upload.body.code as string;

    const response = await request(ctx.app).get(`/api/transfers/${code.toLowerCase()}`);
    expect(response.status).toBe(200);
    expect(response.body.code).toBe(code);
    expect(response.body.originalName).toBe('note.txt');
    expect(response.body.remainingDownloads).toBe(5);
    expect(JSON.stringify(response.body)).not.toContain(ctx.config.storageDir);
  });

  it('returns 410 for an expired transfer and deletes it', async () => {
    const { code, filePath } = insertTransfer(ctx, { expiresAt: Date.now() - 1_000 });

    const response = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('EXPIRED');
    expect(ctx.service.findByCode(code)).toBeUndefined();
    expect(fs.existsSync(filePath)).toBe(false);
  });
});

describe('GET /api/transfers/:code/download', () => {
  it('downloads the file, increments the count, and expires at the limit', async () => {
    const upload = await uploadFile(ctx.app, {
      filename: 'hello.txt',
      content: Buffer.from('download me'),
      maxDownloads: 1,
    });
    const code = upload.body.code as string;

    const first = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(first.status).toBe(200);
    expect(first.headers['content-disposition']).toContain('attachment');
    expect(first.headers['cache-control']).toBe('no-store');
    expect(first.text).toBe('download me');

    const metadata = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(metadata.body.downloadCount).toBe(1);
    expect(metadata.body.remainingDownloads).toBe(0);

    const second = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(second.status).toBe(410);
    expect(second.body.error.code).toBe('DOWNLOAD_LIMIT_REACHED');
  });

  it('allows repeated downloads when the limit is unlimited', async () => {
    const upload = await uploadFile(ctx.app, {
      content: Buffer.from('unlimited'),
      maxDownloads: 'unlimited',
    });
    const code = upload.body.code as string;

    for (let i = 0; i < 3; i += 1) {
      const response = await request(ctx.app).get(`/api/transfers/${code}/download`);
      expect(response.status).toBe(200);
      expect(response.text).toBe('unlimited');
    }

    const metadata = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(metadata.body.downloadCount).toBe(3);
    expect(metadata.body.remainingDownloads).toBeNull();
  });

  it('enforces a limit of one under concurrent requests', async () => {
    const upload = await uploadFile(ctx.app, {
      content: Buffer.from('race'),
      maxDownloads: 1,
    });
    const code = upload.body.code as string;

    const responses = await Promise.all([
      request(ctx.app).get(`/api/transfers/${code}/download`),
      request(ctx.app).get(`/api/transfers/${code}/download`),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 410]);

    const metadata = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(metadata.body.downloadCount).toBe(1);
  });

  it('does not consume a download slot for HEAD requests', async () => {
    const upload = await uploadFile(ctx.app, { content: Buffer.from('head check'), maxDownloads: 1 });
    const code = upload.body.code as string;

    const head = await request(ctx.app).head(`/api/transfers/${code}/download`);
    expect(head.status).toBe(200);
    expect(head.headers['content-length']).toBe(String(Buffer.byteLength('head check')));

    const metadata = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(metadata.body.downloadCount).toBe(0);
    expect(metadata.body.remainingDownloads).toBe(1);

    // The one allowed download is still available afterwards.
    const download = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(download.status).toBe(200);
    expect(download.text).toBe('head check');
  });

  it('deletes the stored file once the final allowed download completes', async () => {
    const upload = await uploadFile(ctx.app, { content: Buffer.from('last copy'), maxDownloads: 1 });
    const code = upload.body.code as string;
    const row = ctx.service.findByCode(code)!;
    const storedPath = path.join(ctx.config.storageDir, row.stored_name);

    const first = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(first.status).toBe(200);
    expect(fs.existsSync(storedPath)).toBe(false);

    // Metadata remains so the recipient sees why the link stopped working.
    const metadata = await request(ctx.app).get(`/api/transfers/${code}`);
    expect(metadata.status).toBe(200);
    expect(metadata.body.remainingDownloads).toBe(0);

    const second = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(second.status).toBe(410);
    expect(second.body.error.code).toBe('DOWNLOAD_LIMIT_REACHED');
  });

  it('releases a reserved slot when a download stream is interrupted', async () => {
    const upload = await uploadFile(ctx.app, { maxDownloads: 1 });
    const code = upload.body.code as string;
    const row = ctx.service.findByCode(code)!;

    await ctx.service.reserveDownload(code);
    expect(ctx.service.findByCode(code)!.download_count).toBe(1);

    // The route calls this when res.download reports a stream failure.
    ctx.service.releaseDownload(row.id);
    expect(ctx.service.findByCode(code)!.download_count).toBe(0);
  });

  it('refuses to download an expired transfer and deletes it', async () => {
    const { code, filePath } = insertTransfer(ctx, {
      code: 'GHJ234',
      expiresAt: Date.now() - 5_000,
      maxDownloads: 10,
    });

    const response = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('EXPIRED');
    expect(ctx.service.findByCode(code)).toBeUndefined();
    expect(fs.existsSync(filePath)).toBe(false);
  });

  it('handles a missing stored file gracefully', async () => {
    const upload = await uploadFile(ctx.app, { maxDownloads: 5 });
    const code = upload.body.code as string;
    const row = ctx.service.findByCode(code)!;
    fs.rmSync(path.join(ctx.config.storageDir, row.stored_name));

    const response = await request(ctx.app).get(`/api/transfers/${code}/download`);
    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('FILE_MISSING');
    expect(ctx.service.findByCode(code)).toBeUndefined();
  });

  it('rejects malformed codes', async () => {
    const response = await request(ctx.app).get('/api/transfers/XX/download');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CODE');
  });
});

describe('request validation', () => {
  it('returns 400 for malformed JSON bodies', async () => {
    const response = await request(ctx.app)
      .post('/api/transfers')
      .set('Content-Type', 'application/json')
      .send('{"expiresIn":"not json"');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 413 for request bodies above the JSON limit', async () => {
    const response = await request(ctx.app)
      .post('/api/transfers')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ padding: 'x'.repeat(20_000) }));

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rejects uploads above the configured rate limit', async () => {
    ctx.close();
    ctx = createTestContext({ rateLimit: { windowMs: 60_000, uploads: 2, retrievals: 1_000 } });

    const first = await uploadFile(ctx.app);
    const second = await uploadFile(ctx.app);
    const third = await uploadFile(ctx.app);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('RATE_LIMITED');
    expect(third.headers['retry-after']).toBeDefined();
  });

  it('limits repeated lookups from one client', async () => {
    ctx.close();
    ctx = createTestContext({ rateLimit: { windowMs: 60_000, uploads: 1_000, retrievals: 2 } });

    await request(ctx.app).get('/api/transfers/ZZZZZZ');
    await request(ctx.app).get('/api/transfers/ZZZZZZ');
    const blocked = await request(ctx.app).get('/api/transfers/ZZZZZZ');

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('CORS', () => {
  it('allows configured origins and omits headers for others', async () => {
    const allowed = await request(ctx.app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const denied = await request(ctx.app)
      .get('/api/health')
      .set('Origin', 'http://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('storage layout', () => {
  it('refuses to start when uploads sit inside the served frontend build', () => {
    const unsafe = {
      ...ctx.config,
      clientDistDir: ctx.tempDir,
      storageDir: path.join(ctx.tempDir, 'storage'),
    };
    expect(() => assertStorageOutsideClientDist(unsafe)).toThrow(/STORAGE_DIR/);
    expect(() => assertStorageOutsideClientDist(ctx.config)).not.toThrow();
  });
});

describe('cleanup', () => {
  it('removes expired records and files while keeping live transfers', async () => {
    const expired = insertTransfer(ctx, {
      code: 'ABC234',
      expiresAt: Date.now() - 10_000,
    });
    const live = insertTransfer(ctx, {
      code: 'DEF567',
      expiresAt: Date.now() + 60_000,
    });

    const removed = await ctx.service.cleanupExpired();
    expect(removed).toBe(1);
    expect(ctx.service.findByCode(expired.code)).toBeUndefined();
    expect(ctx.service.findByCode(live.code)).toBeDefined();
    expect(fs.existsSync(expired.filePath)).toBe(false);
    expect(fs.existsSync(live.filePath)).toBe(true);
  });

  it('removes old orphaned files but keeps recent ones and live transfers', async () => {
    const live = insertTransfer(ctx, { code: 'JKM234' });
    const oldOrphan = path.join(ctx.config.storageDir, 'orphan-old-123');
    const newOrphan = path.join(ctx.config.storageDir, 'orphan-new-456');
    fs.writeFileSync(oldOrphan, 'partial upload');
    fs.writeFileSync(newOrphan, 'in-flight upload');

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    fs.utimesSync(oldOrphan, twoHoursAgo, twoHoursAgo);

    const removed = await ctx.service.cleanupOrphanFiles();
    expect(removed).toBe(1);
    expect(fs.existsSync(oldOrphan)).toBe(false);
    expect(fs.existsSync(newOrphan)).toBe(true);
    expect(fs.existsSync(live.filePath)).toBe(true);
  });
});
