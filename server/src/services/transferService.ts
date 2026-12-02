import fs from 'node:fs/promises';
import type { DatabaseConnection, TransferRow } from '../database';
import { generateCode } from '../utils/code';
import { AppError, expired, fileMissing, limitReached, notFound } from '../utils/errors';
import { resolveStoredPath } from '../utils/files';

export interface TransferMetadata {
  code: string;
  originalName: string;
  fileSize: number;
  mimeType: string;
  expiresAt: number;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads: number | null;
  createdAt: number;
}

export interface CreateTransferInput {
  originalName: string;
  storedName: string;
  fileSize: number;
  mimeType: string;
  expiresInMs: number;
  maxDownloads: number | null;
}

export interface ReservedTransfer {
  row: TransferRow;
  filePath: string;
}

const MAX_CODE_ATTEMPTS = 12;

function toMetadata(row: TransferRow): TransferMetadata {
  return {
    code: row.code,
    originalName: row.original_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    expiresAt: row.expires_at,
    maxDownloads: row.max_downloads,
    downloadCount: row.download_count,
    remainingDownloads:
      row.max_downloads === null ? null : Math.max(0, row.max_downloads - row.download_count),
    createdAt: row.created_at,
  };
}

export class TransferService {
  constructor(
    private readonly db: DatabaseConnection,
    private readonly storageDir: string,
  ) {}

  create(input: CreateTransferInput): TransferMetadata {
    const now = Date.now();
    const expiresAt = now + input.expiresInMs;

    const insert = this.db.prepare(
      `INSERT INTO transfers
         (code, original_name, stored_name, file_size, mime_type, expires_at, max_downloads, download_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    );

    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
      const code = generateCode();
      try {
        const result = insert.run(
          code,
          input.originalName,
          input.storedName,
          input.fileSize,
          input.mimeType,
          expiresAt,
          input.maxDownloads,
          now,
        );
        const row = this.db
          .prepare<[number], TransferRow>('SELECT * FROM transfers WHERE id = ?')
          .get(Number(result.lastInsertRowid));
        if (!row) break;
        return toMetadata(row);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes('UNIQUE constraint failed: transfers.code')) continue;
        throw error;
      }
    }

    throw new AppError(
      500,
      'CODE_ALLOCATION_FAILED',
      'Could not allocate a retrieval code. Please try again.',
    );
  }

  findByCode(code: string): TransferRow | undefined {
    return this.db.prepare<[string], TransferRow>('SELECT * FROM transfers WHERE code = ?').get(code);
  }

  /** Returns metadata for a live transfer, removing it when it has expired. */
  async getActive(code: string): Promise<TransferMetadata> {
    const row = this.findByCode(code);
    if (!row) throw notFound();

    if (row.expires_at <= Date.now()) {
      await this.removeTransfer(row);
      throw expired();
    }

    return toMetadata(row);
  }

  /**
   * Atomically reserves one download slot. The file is checked before the
   * counter is incremented, and the increment is guarded by a conditional
   * UPDATE so concurrent requests cannot exceed the limit.
   */
  async reserveDownload(code: string): Promise<ReservedTransfer> {
    const row = this.findByCode(code);
    if (!row) throw notFound();

    if (row.expires_at <= Date.now()) {
      await this.removeTransfer(row);
      throw expired();
    }

    const filePath = resolveStoredPath(this.storageDir, row.stored_name);
    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) throw new Error('not a file');
    } catch {
      await this.removeTransfer(row);
      throw fileMissing();
    }

    const reserve = this.db.transaction((): TransferRow => {
      const current = this.db
        .prepare<[string], TransferRow>('SELECT * FROM transfers WHERE code = ?')
        .get(code);
      if (!current) throw notFound();

      if (current.expires_at <= Date.now()) {
        this.db.prepare('DELETE FROM transfers WHERE id = ?').run(current.id);
        throw expired();
      }

      if (current.max_downloads !== null && current.download_count >= current.max_downloads) {
        throw limitReached();
      }

      const result = this.db
        .prepare(
          `UPDATE transfers
              SET download_count = download_count + 1
            WHERE id = ?
              AND (max_downloads IS NULL OR download_count < max_downloads)`,
        )
        .run(current.id);

      if (result.changes !== 1) throw limitReached();

      return { ...current, download_count: current.download_count + 1 };
    });

    return { row: reserve(), filePath };
  }

  /** Gives a reserved slot back when the response could not be completed. */
  releaseDownload(transferId: number): void {
    this.db
      .prepare(
        `UPDATE transfers
            SET download_count = MAX(download_count - 1, 0)
          WHERE id = ?`,
      )
      .run(transferId);
  }

  async removeTransfer(row: TransferRow): Promise<void> {
    this.db.prepare('DELETE FROM transfers WHERE id = ?').run(row.id);
    try {
      const filePath = resolveStoredPath(this.storageDir, row.stored_name);
      await fs.unlink(filePath);
    } catch {
      /* missing files are fine */
    }
  }

  /** Deletes expired records and their files. Returns the number removed. */
  async cleanupExpired(now = Date.now()): Promise<number> {
    const rows = this.db
      .prepare<[number], TransferRow>('SELECT * FROM transfers WHERE expires_at <= ?')
      .all(now);

    for (const row of rows) {
      await this.removeTransfer(row);
    }
    return rows.length;
  }
}

export { toMetadata };
