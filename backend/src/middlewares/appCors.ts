import cors from 'cors';
import type { RequestHandler } from 'express';

/** Path do webhook Stripe — clientes server-to-server (sem header Origin). */
export const STRIPE_WEBHOOK_PATH = '/api/stripe/webhook';

export function isCorsExemptPath(path: string): boolean {
  return path === STRIPE_WEBHOOK_PATH;
}

export type AppCorsOptions = {
  allowedOrigins: string[];
  nodeEnv?: string;
};

/**
 * CORS do app: em produção exige Origin allowlisted.
 * Exceção: webhook Stripe (sem Origin; autenticado por assinatura).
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
    if (isCorsExemptPath(req.path)) {
      return next();
    }
    return corsMiddleware(req, res, next);
  };
}
