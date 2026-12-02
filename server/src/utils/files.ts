import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/** Random internal filename. The extension is intentionally omitted. */
export function generateStoredName(): string {
  return `${Date.now().toString(36)}-${crypto.randomBytes(16).toString('hex')}`;
}

/**
 * Strips directory components and control characters from a client-supplied
 * name. The result is metadata only and is never used as a filesystem path.
 */
export function sanitizeOriginalName(name: string): string {
  const base = path.basename(name.replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"|?*]/g, '_')
    .trim()
    .replace(/^\.+/, '');

  return (cleaned || 'file').slice(0, 255);
}

/** Ensures a stored name resolves inside the storage directory. */
export function resolveStoredPath(storageDir: string, storedName: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(storedName)) {
    throw new Error('Unsafe stored filename');
  }
  const target = path.resolve(storageDir, storedName);
  const root = path.resolve(storageDir);
  if (path.dirname(target) !== root) {
    throw new Error('Stored path escapes the storage directory');
  }
  return target;
}

const SIGNATURES: Array<{ mime: string; bytes: number[]; offset?: number }> = [
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04] },
  { mime: 'application/gzip', bytes: [0x1f, 0x8b] },
  { mime: 'application/x-rar-compressed', bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07] },
  { mime: 'application/x-7z-compressed', bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { mime: 'video/mp4', bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },
  { mime: 'audio/mpeg', bytes: [0x49, 0x44, 0x33] },
  { mime: 'audio/ogg', bytes: [0x4f, 0x67, 0x67, 0x53] },
  { mime: 'image/webp', bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 },
];

function bufferStartsWith(buffer: Buffer, bytes: number[], offset = 0): boolean {
  if (buffer.length < offset + bytes.length) return false;
  return bytes.every((byte, index) => buffer[offset + index] === byte);
}

/** Reads a small header and identifies well-known binary formats. */
export async function detectMimeType(filePath: string): Promise<string | null> {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(32);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const header = buffer.subarray(0, bytesRead);
    for (const signature of SIGNATURES) {
      if (bufferStartsWith(header, signature.bytes, signature.offset ?? 0)) {
        return signature.mime;
      }
    }
    return null;
  } finally {
    await handle.close();
  }
}

const ZIP_BASED = /(zip|openxmlformats|opendocument|oasis|epub)/i;

/**
 * Rejects obvious signature/declared-type mismatches. Unknown formats and
 * generic octet-stream uploads are accepted, because browsers frequently
 * send them for legitimate files.
 */
export function mimeMatches(declared: string, detected: string | null): boolean {
  if (!detected) return true;
  const normalized = declared.toLowerCase();
  if (!normalized || normalized === 'application/octet-stream') return true;
  if (normalized === detected) return true;

  // Office/ODF/EPUB files are ZIP containers under the hood.
  if (detected === 'application/zip' && ZIP_BASED.test(normalized)) return true;

  // Allow variants within the same top-level family (e.g. image/heic, audio/x-wav).
  return normalized.split('/')[0] === detected.split('/')[0];
}

/** Removes a file, ignoring errors. Awaiting keeps cleanup deterministic. */
export async function safeUnlink(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch {
    /* already gone */
  }
}
