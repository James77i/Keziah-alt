import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getSupabaseConfig,
  handlePaystackInitialize,
  handlePaystackVerify,
  handlePaystackWebhook
} from './server/paystackHandlers.ts';
import {
  getEmailProviderStatus,
  handleFeedbackNotification,
  handleNotificationEmail,
  handleNotificationTestEmail
} from './server/notificationHandlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Paystack webhook needs raw body for HMAC-SHA512 verification before JSON parser
  app.post(
    '/api/paystack/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req, res) => {
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
      const sig = req.header('x-paystack-signature');
      const result = await handlePaystackWebhook({ rawBody, signatureHeader: sig });
      res.status(result.status).json(result.payload);
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/paystack/status', (_req, res) => {
    const cfg = getSupabaseConfig();
    const paystackConfigured = Boolean(cfg.paystackSecretKey);
    const supabaseServiceRoleConfigured = Boolean(cfg.serviceRoleKey);
    res.json({
      paystackConfigured,
      supabaseServiceRoleConfigured,
      ready: paystackConfigured && supabaseServiceRoleConfigured
    });
  });

  app.post('/api/paystack/initialize', async (req, res) => {
    const result = await handlePaystackInitialize({
      authHeader: req.header('authorization'),
      body: req.body,
      originHeader: req.header('origin'),
      refererHeader: req.header('referer'),
      hostHeader: req.header('x-forwarded-host') || req.header('host')
    });
    res.status(result.status).json(result.payload);
  });

  app.post('/api/paystack/verify', async (req, res) => {
    const result = await handlePaystackVerify({
      authHeader: req.header('authorization'),
      body: req.body
    });
    res.status(result.status).json(result.payload);
  });

  app.get('/api/notifications/status', (_req, res) => {
    res.json(getEmailProviderStatus());
  });

  app.post('/api/notifications/email', async (req, res) => {
    const result = await handleNotificationEmail({
      authHeader: req.header('authorization'),
      body: req.body,
      originHeader: req.header('origin'),
      refererHeader: req.header('referer'),
      hostHeader: req.header('x-forwarded-host') || req.header('host')
    });
    res.status(result.status).json(result.payload);
  });

  app.post('/api/notifications/test', async (req, res) => {
    const result = await handleNotificationTestEmail({
      authHeader: req.header('authorization'),
      originHeader: req.header('origin'),
      refererHeader: req.header('referer'),
      hostHeader: req.header('x-forwarded-host') || req.header('host')
    });
    res.status(result.status).json(result.payload);
  });

  app.post('/api/notifications/feedback', async (req, res) => {
    const result = await handleFeedbackNotification({
      ip: req.ip,
      body: req.body,
      originHeader: req.header('origin'),
      refererHeader: req.header('referer'),
      hostHeader: req.header('x-forwarded-host') || req.header('host')
    });
    res.status(result.status).json(result.payload);
  });

  app.get('/report', (_req, res) => {
    res.redirect(302, '/Luminous_Ink_Daily_Progress_Report_2026-12-19.pdf');
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: false, hmr: false },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Luminous Ink server listening on port ${PORT}`);
  });
}

void startServer();
