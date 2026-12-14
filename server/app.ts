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

  // Security headers compatible with AI Studio iframe preview
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Origin-restricted CORS (never wildcard with credentials)
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          origin.includes('localhost') ||
          origin.includes('127.0.0.1') ||
          origin.endsWith('.run.app') ||
          origin.endsWith('.vercel.app') ||
          origin === process.env.APP_URL
        ) {
          return cb(null, true);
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
