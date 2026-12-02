import { z } from 'zod';
import { DOWNLOAD_OPTIONS, EXPIRATION_OPTIONS_MS } from '../config/env';

const expiresInSchema = z
  .union([z.string(), z.number()])
  .transform((value) => Number(value))
  .refine(
    (value) => EXPIRATION_OPTIONS_MS.includes(value as (typeof EXPIRATION_OPTIONS_MS)[number]),
    { message: 'Choose a valid expiration time.' },
  );

const maxDownloadsSchema = z
  .union([z.string(), z.number()])
  .transform((value) => (value === 'unlimited' ? null : Number(value)))
  .refine(
    (value) =>
      value === null || DOWNLOAD_OPTIONS.includes(value as (typeof DOWNLOAD_OPTIONS)[number]),
    { message: 'Choose a valid download limit.' },
  );

export const uploadFieldsSchema = z.object({
  expiresIn: expiresInSchema.default(24 * 60 * 60 * 1000),
  maxDownloads: maxDownloadsSchema.default(1),
});
