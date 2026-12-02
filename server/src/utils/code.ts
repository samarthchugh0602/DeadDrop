import crypto from 'node:crypto';

/**
 * Crockford-style alphabet without ambiguous characters (0/O, 1/I/L).
 * 32 symbols ^ 6 characters = ~1.07 billion possible codes.
 */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

export function generateCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

/** Normalizes user input; returns null when it cannot be a valid code. */
export function normalizeCode(input: string): string | null {
  const normalized = input.trim().toUpperCase().replace(/[\s-]/g, '');
  if (normalized.length !== CODE_LENGTH) return null;
  for (const char of normalized) {
    if (!CODE_ALPHABET.includes(char)) return null;
  }
  return normalized;
}
