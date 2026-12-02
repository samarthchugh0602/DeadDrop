import fs from 'node:fs';
import { createApp } from './app';
import { loadConfig } from './config/env';
import { createDatabase } from './database';
import { TransferService } from './services/transferService';

const config = loadConfig();

fs.mkdirSync(config.storageDir, { recursive: true });

const db = createDatabase(config.databasePath);
const transferService = new TransferService(db, config.storageDir);
const app = createApp({ config, db, transferService });

const server = app.listen(config.port, config.host, () => {
  console.log(`[deaddrop] API listening on http://${config.host}:${config.port}`);
  console.log(`[deaddrop] Storage directory: ${config.storageDir}`);
});

async function runCleanup(): Promise<void> {
  try {
    const removed = await transferService.cleanupExpired();
    if (removed > 0) {
      console.log(`[deaddrop] Cleaned up ${removed} expired transfer(s)`);
    }
  } catch (error) {
    console.error('[deaddrop] Expired-transfer cleanup failed:', error);
  }

  try {
    // Partial or unrecorded uploads can survive a disconnect or crash.
    const orphans = await transferService.cleanupOrphanFiles();
    if (orphans > 0) {
      console.log(`[deaddrop] Removed ${orphans} orphaned upload(s)`);
    }
  } catch (error) {
    console.error('[deaddrop] Orphan cleanup failed:', error);
  }
}

void runCleanup();
const cleanupTimer = setInterval(() => void runCleanup(), config.cleanupIntervalMs);
cleanupTimer.unref();

function shutdown(signal: string): void {
  console.log(`[deaddrop] ${signal} received, shutting down`);
  clearInterval(cleanupTimer);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
