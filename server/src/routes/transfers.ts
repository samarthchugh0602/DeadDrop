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
    try {
      if (!req.file) {
        throw new AppError(400, 'NO_FILE', 'Choose a file to upload.');
      }

      const parsed = uploadFieldsSchema.safeParse(req.body);
      if (!parsed.success) {
        safeUnlink(req.file.path);
        throw new AppError(
          400,
          'BAD_REQUEST',
          parsed.error.issues[0]?.message ?? 'Invalid upload options.',
        );
      }

      const declaredType = req.file.mimetype || 'application/octet-stream';
      const detectedType = await detectMimeType(req.file.path);

      if (!mimeMatches(declaredType, detectedType)) {
        safeUnlink(req.file.path);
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

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json(transfer);
    } catch (error) {
      if (req.file) safeUnlink(req.file.path);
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

      const { row, filePath } = await transferService.reserveDownload(code);

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', row.mime_type);

      res.download(filePath, row.original_name, (error) => {
        if (!error) return;

        transferService.releaseDownload(row.id);

        if (!res.headersSent) {
          next(error);
        } else {
          console.error('[deaddrop] Download stream failed:', error.message);
        }
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
