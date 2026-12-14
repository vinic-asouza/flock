import cors from 'cors';
import type { RequestHandler } from 'express';

/** Path do webhook Stripe — clientes server-to-server (sem header Origin). */
export const STRIPE_WEBHOOK_PATH = '/api/stripe/webhook';

/** Isenção CORS: só POST no path do webhook (Stripe não envia Origin). */
export function isCorsExempt(path: string, method: string): boolean {
  return path === STRIPE_WEBHOOK_PATH && method.toUpperCase() === 'POST';
}

/** @deprecated Prefer isCorsExempt(path, method) — path alone is not enough. */
export function isCorsExemptPath(path: string): boolean {
  return path === STRIPE_WEBHOOK_PATH;
}

export type AppCorsOptions = {
  allowedOrigins: string[];
  nodeEnv?: string;
};

/**
 * CORS do app: em produção exige Origin allowlisted.
 * Exceção: POST do webhook Stripe (sem Origin; autenticado por assinatura).
 * Recusas CORS respondem 403 (não 500).
 */
export function createAppCorsMiddleware(options: AppCorsOptions): RequestHandler {
  const { allowedOrigins, nodeEnv = process.env.NODE_ENV } = options;

  const corsMiddleware = cors({
    origin: (origin, callback) => {
      if (!origin) {
        if (nodeEnv === 'production') {
          return callback(new Error('Origin required'));
        }
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      if (nodeEnv === 'development' && origin.includes('localhost')) {
        return callback(null, true);
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'X-Church-Id'],
    exposedHeaders: ['Content-Disposition'],
    optionsSuccessStatus: 200,
  });

  return (req, res, next) => {
    if (isCorsExempt(req.path, req.method)) {
      return next();
    }

    return corsMiddleware(req, res, (err?: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Not allowed by CORS';
        return res.status(403).json({
          error: 'Forbidden',
          details: message,
        });
      }
      return next();
    });
  };
}
