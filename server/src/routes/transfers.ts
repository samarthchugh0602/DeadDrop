import { Router } from 'express';
import type { Multer } from 'multer';
import type { RateLimitConfig } from '../config/env';
import { rateLimit } from '../middleware/rateLimit';
import { uploadFieldsSchema } from '../schemas/transfer';
import type { TransferService } from '../services/transferService';
import { normalizeCode } from '../utils/code';
import { AppError, invalidCode } from '../utils/errors';
import { detectMimeType, mimeMatches, safeUnlink, sanitizeOriginalName } from '../utils/files';

function readCode(value: string | string[] | undefined): string | null {
  return normalizeCode(Array.isArray(value) ? (value[0] ?? '') : (value ?? ''));
}

export interface TransferRouterDeps {
  transferService: TransferService;
  upload: Multer;
  rateLimitConfig: RateLimitConfig;
}

export function createTransfersRouter({
  transferService,
  upload,
  rateLimitConfig,
}: TransferRouterDeps): Router {
  const router = Router();

  const uploadLimiter = rateLimit({
    name: 'upload',
    windowMs: rateLimitConfig.windowMs,
    max: rateLimitConfig.uploads,
  });

  const retrievalLimiter = rateLimit({
    name: 'retrieve',
    windowMs: rateLimitConfig.windowMs,
    max: rateLimitConfig.retrievals,
  });

  router.post('/', uploadLimiter, upload.single('file'), async (req, res, next) => {
    let persisted = false;
    try {
      if (!req.file) {
        throw new AppError(400, 'NO_FILE', 'Choose a file to upload.');
      }

      const parsed = uploadFieldsSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          parsed.error.issues[0]?.message ?? 'Invalid upload options.',
        );
      }

      const declaredType = req.file.mimetype || 'application/octet-stream';
      const detectedType = await detectMimeType(req.file.path);

      if (!mimeMatches(declaredType, detectedType)) {
        throw new AppError(
          415,
          'INVALID_FILE_TYPE',
          'The file contents do not match the declared file type.',
        );
      }

      const mimeType =
        detectedType && declaredType === 'application/octet-stream' ? detectedType : declaredType;

      const transfer = transferService.create({
        originalName: sanitizeOriginalName(req.file.originalname),
        storedName: req.file.filename,
        fileSize: req.file.size,
        mimeType,
        expiresInMs: parsed.data.expiresIn,
        maxDownloads: parsed.data.maxDownloads,
      });
      persisted = true;

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json(transfer);
    } catch (error) {
      // Clean up the stored upload unless the transfer was recorded, so a
      // failed response never leaves an orphaned file behind.
      if (req.file && !persisted) await safeUnlink(req.file.path);
      next(error);
    }
  });

  router.get('/:code', retrievalLimiter, async (req, res, next) => {
    try {
      const code = readCode(req.params.code);
      if (!code) throw invalidCode();

      const transfer = await transferService.getActive(code);
      res.setHeader('Cache-Control', 'no-store');
      res.json(transfer);
    } catch (error) {
      next(error);
    }
  });

  router.get('/:code/download', retrievalLimiter, async (req, res, next) => {
    try {
      const code = readCode(req.params.code);
      if (!code) throw invalidCode();

      // Express serves HEAD through GET handlers. Answer HEAD with the file
      // metadata headers but never reserve a slot, so link checkers and bots
      // cannot consume someone's download limit.
      if (req.method === 'HEAD') {
        const { row } = await transferService.inspectDownload(code);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Type', row.mime_type);
        res.setHeader('Content-Length', String(row.file_size));
        res.status(200).end();
        return;
      }

      const { row, filePath } = await transferService.reserveDownload(code);

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', row.mime_type);

      res.download(filePath, row.original_name, (error) => {
        if (error) {
          // The response could not be completed, so give the slot back.
          transferService.releaseDownload(row.id);

          if (!res.headersSent) {
            next(error);
          } else {
            console.error('[deaddrop] Download stream failed:', error.message);
          }
          return;
        }

        void transferService.completeDownload(row.id).catch((completeError: unknown) => {
          console.error('[deaddrop] Post-download cleanup failed:', completeError);
        });
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
