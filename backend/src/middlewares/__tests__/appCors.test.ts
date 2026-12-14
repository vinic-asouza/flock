import express from 'express';
import type { Server } from 'http';
import {
  STRIPE_WEBHOOK_PATH,
  createAppCorsMiddleware,
  isCorsExempt,
  isCorsExemptPath,
} from '../appCors';

const ALLOWED_ORIGIN = 'https://app.example.com';

function appWithCors() {
  const app = express();
  app.use(
    createAppCorsMiddleware({
      allowedOrigins: [ALLOWED_ORIGIN],
      nodeEnv: 'production',
    })
  );

  // Espelha o contrato do webhook: assinatura inválida/ausente → 400 (nunca CORS 500)
  app.post(STRIPE_WEBHOOK_PATH, express.raw({ type: 'application/json' }), (req, res) => {
    const sig = req.headers['stripe-signature'];
    if (!sig) {
      return res.status(400).send('Invalid signature');
    }
    return res.status(200).json({ received: true });
  });

  app.get(STRIPE_WEBHOOK_PATH, (_req, res) => {
    res.status(401).json({ error: 'Unauthorized' });
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: err.message,
    });
  });

  return app;
}

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>
) {
  const server: Server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

describe('isCorsExempt', () => {
  it('should exempt only POST on the Stripe webhook path', () => {
    expect(isCorsExempt(STRIPE_WEBHOOK_PATH, 'POST')).toBe(true);
    expect(isCorsExempt(STRIPE_WEBHOOK_PATH, 'post')).toBe(true);
    expect(isCorsExempt(STRIPE_WEBHOOK_PATH, 'GET')).toBe(false);
    expect(isCorsExempt(STRIPE_WEBHOOK_PATH, 'OPTIONS')).toBe(false);
    expect(isCorsExempt('/api/stripe/create-checkout-session', 'POST')).toBe(false);
    expect(isCorsExempt('/health', 'GET')).toBe(false);
  });
});

describe('isCorsExemptPath', () => {
  it('should match only the Stripe webhook path', () => {
    expect(isCorsExemptPath(STRIPE_WEBHOOK_PATH)).toBe(true);
    expect(isCorsExemptPath('/api/stripe/create-checkout-session')).toBe(false);
    expect(isCorsExemptPath('/health')).toBe(false);
  });
});

describe('createAppCorsMiddleware (production)', () => {
  it('should return 400 for webhook POST without Origin and without signature, never 500', async () => {
    await withServer(appWithCors(), async (baseUrl) => {
      const response = await fetch(`${baseUrl}${STRIPE_WEBHOOK_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'evt_test' }),
      });

      expect(response.status).toBe(400);
      expect(response.status).not.toBe(500);
      await expect(response.text()).resolves.toBe('Invalid signature');
    });
  });

  it('should reject webhook GET without Origin with 403, not 500', async () => {
    await withServer(appWithCors(), async (baseUrl) => {
      const response = await fetch(`${baseUrl}${STRIPE_WEBHOOK_PATH}`, {
        method: 'GET',
      });
      expect(response.status).toBe(403);
      expect(response.status).not.toBe(500);
      const body = (await response.json()) as { error?: string; details?: string };
      expect(body.error).toBe('Forbidden');
      expect(body.details).toBe('Origin required');
    });
  });

  it('should reject other routes without Origin in production with 403', async () => {
    await withServer(appWithCors(), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`);
      expect(response.status).toBe(403);
      expect(response.status).not.toBe(500);
      const body = (await response.json()) as { error?: string; details?: string };
      expect(body.error).toBe('Forbidden');
      expect(body.details).toBe('Origin required');
    });
  });

  it('should reject other routes with a disallowed Origin with 403', async () => {
    await withServer(appWithCors(), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      expect(response.status).toBe(403);
      expect(response.status).not.toBe(500);
      const body = (await response.json()) as { error?: string; details?: string };
      expect(body.error).toBe('Forbidden');
      expect(body.details).toBe('Not allowed by CORS');
    });
  });

  it('should allow other routes with an allowlisted Origin', async () => {
    await withServer(appWithCors(), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`, {
        headers: { Origin: ALLOWED_ORIGIN },
      });
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ status: 'ok' });
    });
  });
});
