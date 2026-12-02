import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type DatabaseConnection = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS transfers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  code           TEXT    NOT NULL UNIQUE,
  original_name  TEXT    NOT NULL,
  stored_name    TEXT    NOT NULL,
  file_size      INTEGER NOT NULL CHECK (file_size >= 0),
  mime_type      TEXT    NOT NULL,
  expires_at     INTEGER NOT NULL,
  max_downloads  INTEGER CHECK (max_downloads IS NULL OR max_downloads > 0),
  download_count INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transfers_expires_at ON transfers (expires_at);
`;

export interface TransferRow {
  id: number;
  code: string;
  original_name: string;
  stored_name: string;
  file_size: number;
  mime_type: string;
  expires_at: number;
  max_downloads: number | null;
  download_count: number;
  created_at: number;
}

export function createDatabase(filename: string): DatabaseConnection {
  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(SCHEMA);

  return db;
}
