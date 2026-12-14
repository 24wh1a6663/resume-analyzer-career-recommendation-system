import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getDb } from './db/database.ts';
import { seedInitialData } from './db/seed.ts';
import { recordServerError } from './middleware/auth.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import careerRoutes from './routes/careerRoutes.ts';
import resumeRoutes from './routes/resumeRoutes.ts';

export function createApp() {
  getDb();
  seedInitialData();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers compatible with AI Studio iframe preview and Firebase Auth Google popups
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  const extraAllowedOrigins = new Set(
    [
      process.env.APP_URL,
      process.env.FRONTEND_URL,
      ...(process.env.ALLOWED_ORIGINS || '').split(','),
    ]
      .map((val) => val?.trim().replace(/\/+$/, ''))
      .filter((val): val is string => Boolean(val))
  );

  // Origin-restricted CORS (never wildcard with credentials)
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (extraAllowedOrigins.has(normalizedOrigin)) {
          return cb(null, true);
        }
        try {
          const { hostname } = new URL(normalizedOrigin);
          if (
            hostname === 'localhost' ||
            hostname === '127.0.0.1' ||
            hostname.endsWith('.run.app') ||
            hostname.endsWith('.vercel.app')
          ) {
            return cb(null, true);
          }
        } catch {
          return cb(null, false);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api', authRoutes);
  app.use('/api', resumeRoutes);
  app.use('/api', careerRoutes);
  app.use('/api', adminRoutes);

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    recordServerError(req.originalUrl, req.method, err, req.user?.id);
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
