import express, { type Express } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig } from './config/env';
import type { DatabaseConnection } from './database';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { createUploadMiddleware } from './middleware/upload';
import { createHealthRouter } from './routes/health';
import { createTransfersRouter } from './routes/transfers';
import { TransferService } from './services/transferService';

export interface AppDependencies {
  config: AppConfig;
  db: DatabaseConnection;
  transferService: TransferService;
}

export function createApp({ config, db, transferService }: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin/non-browser requests have no Origin header.
        if (!origin || config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: '16kb' }));

  const upload = createUploadMiddleware(config.storageDir, config.maxUploadBytes);

  app.use('/api/health', createHealthRouter(db));
  app.use(
    '/api/transfers',
    createTransfersRouter({
      transferService,
      upload,
      rateLimitConfig: config.rateLimit,
    }),
  );

  app.use('/api', notFoundHandler);

  // In production, serve the built SPA from the same origin. The storage
  // directory is never exposed here.
  if (fs.existsSync(config.clientDistDir)) {
    app.use(
      '/assets',
      express.static(path.join(config.clientDistDir, 'assets'), {
        immutable: true,
        maxAge: '1y',
      }),
    );
    app.use(express.static(config.clientDistDir, { index: false, maxAge: '1h' }));

    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
