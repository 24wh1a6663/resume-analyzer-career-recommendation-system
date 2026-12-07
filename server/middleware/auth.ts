import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../db/database.ts';
import { verifyAccessToken } from '../services/authService.ts';

export interface AuthenticatedUser {
  id: number;
  email: string;
  fullName: string;
  role: 'job_seeker' | 'admin';
  aiConsent: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = verifyAccessToken(token);
    const db = getDb();
    const user = db
      .prepare('SELECT id, email, full_name, role, is_active, ai_consent FROM users WHERE id = ?')
      .get(payload.sub) as
      | { id: number; email: string; full_name: string; role: 'job_seeker' | 'admin'; is_active: number; ai_consent: number }
      | undefined;

    if (!user || user.is_active !== 1) {
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      aiConsent: user.ai_consent === 1,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token.' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

export function recordServerError(route: string, method: string, err: unknown, userId?: number): void {
  try {
    const db = getDb();
    const message = err instanceof Error ? err.message : String(err);
    const stackSummary = err instanceof Error && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : '';
    db.prepare('INSERT INTO error_logs (route, method, message, stack_summary, user_id) VALUES (?, ?, ?, ?, ?)').run(
      route,
      method,
      message.slice(0, 500),
      stackSummary.slice(0, 500),
      userId ?? null
    );
  } catch {
    // Do not throw from error logger
  }
}
