import { Router } from 'express';
import type { DatabaseConnection } from '../database';

export function createHealthRouter(db: DatabaseConnection): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    try {
      db.prepare('SELECT 1').get();
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        status: 'ok',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: 'unavailable',
        timestamp: new Date().toISOString(),
      });
    }
  });

  return router;
}
