import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

function getClientErrorStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const candidate = err as { status?: unknown; statusCode?: unknown };
  const status =
    typeof candidate.status === 'number'
      ? candidate.status
      : typeof candidate.statusCode === 'number'
        ? candidate.statusCode
        : null;
  if (status === null || status < 400 || status >= 500) return null;
  return status;
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Endpoint not found.' },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'That file is larger than the upload limit.',
        },
      });
      return;
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      res.status(400).json({
        error: { code: 'BAD_REQUEST', message: 'Upload must contain exactly one file field.' },
      });
      return;
    }
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The upload was rejected.' } });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: { code: 'BAD_REQUEST', message: err.issues[0]?.message ?? 'Invalid request.' },
    });
    return;
  }

  // Body-parser/Express middleware errors (malformed JSON, oversized bodies)
  // carry an HTTP status but are not AppErrors. Map them to client errors
  // instead of leaking them as 500s.
  const status = getClientErrorStatus(err);
  if (status !== null) {
    if (status === 413) {
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' },
      });
      return;
    }
    const type = (err as { type?: unknown }).type;
    res.status(status).json({
      error: {
        code: 'BAD_REQUEST',
        message:
          type === 'entity.parse.failed'
            ? 'The request body was not valid JSON.'
            : 'The request could not be processed.',
      },
    });
    return;
  }

  // Never leak stack traces or internals to clients.
  console.error('[deaddrop] Unhandled error:', err);
  res.status(500).json({
    error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
  });
};
