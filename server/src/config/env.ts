import path from 'node:path';
import dotenv from 'dotenv';

// src/config -> server, dist/config -> server
const serverRoot = path.resolve(__dirname, '..', '..');
const projectRoot = path.resolve(serverRoot, '..');

// Root .env takes priority; a server-local .env can fill gaps.
dotenv.config({ path: path.join(projectRoot, '.env'), quiet: true });
dotenv.config({ path: path.join(serverRoot, '.env'), override: false, quiet: true });

export interface RateLimitConfig {
  windowMs: number;
  uploads: number;
  retrievals: number;
}

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  databasePath: string;
  storageDir: string;
  maxUploadBytes: number;
  corsOrigins: string[];
  cleanupIntervalMs: number;
  rateLimit: RateLimitConfig;
  clientDistDir: string;
  /** Express `trust proxy` setting. Off unless the app runs behind a proxy. */
  trustProxy: boolean | number;
}

function readInt(
  env: NodeJS.ProcessEnv,
  key: string,
  fallback: number,
  { min = 1, max = Number.MAX_SAFE_INTEGER }: { min?: number; max?: number } = {},
): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${key}: expected an integer between ${min} and ${max}`);
  }
  return value;
}

function resolvePath(env: NodeJS.ProcessEnv, key: string, fallback: string): string {
  const raw = env[key]?.trim() || fallback;
  return path.isAbsolute(raw) ? raw : path.resolve(serverRoot, raw);
}

/**
 * `TRUST_PROXY` accepts `false`/`0` (default, direct connections),
 * `true` (trust the whole chain), or a hop count such as `1`.
 */
function readTrustProxy(env: NodeJS.ProcessEnv): boolean | number {
  const raw = env.TRUST_PROXY?.trim();
  if (!raw || raw === '0' || raw.toLowerCase() === 'false') return false;
  if (raw.toLowerCase() === 'true') return true;
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 1 || hops > 10) {
    throw new Error('Invalid TRUST_PROXY: expected false, true, or a hop count between 1 and 10');
  }
  return hops;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const corsOrigins = (env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port: readInt(env, 'PORT', 4000, { min: 0, max: 65535 }),
    host: env.HOST?.trim() || '0.0.0.0',
    nodeEnv: env.NODE_ENV?.trim() || 'development',
    databasePath: resolvePath(env, 'DATABASE_PATH', 'data/deaddrop.db'),
    storageDir: resolvePath(env, 'STORAGE_DIR', '../storage'),
    maxUploadBytes: readInt(env, 'MAX_UPLOAD_MB', 100, { min: 1, max: 2048 }) * 1024 * 1024,
    corsOrigins,
    cleanupIntervalMs: readInt(env, 'CLEANUP_INTERVAL_MS', 300_000, { min: 1_000 }),
    rateLimit: {
      windowMs: readInt(env, 'RATE_LIMIT_WINDOW_MS', 60_000, { min: 1_000 }),
      uploads: readInt(env, 'RATE_LIMIT_UPLOADS', 20),
      retrievals: readInt(env, 'RATE_LIMIT_RETRIEVALS', 120),
    },
    clientDistDir: path.join(projectRoot, 'client', 'dist'),
    trustProxy: readTrustProxy(env),
  };
}

export const EXPIRATION_OPTIONS_MS = [
  60 * 60 * 1000,
  6 * 60 * 60 * 1000,
  24 * 60 * 60 * 1000,
  7 * 24 * 60 * 60 * 1000,
] as const;

export const DOWNLOAD_OPTIONS = [1, 3, 5, 10] as const;
