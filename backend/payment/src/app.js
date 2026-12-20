import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import {
  createLogger,
  createHttpLogger,
  requestIdMiddleware,
  createHelmetMiddleware,
  createCompressionMiddleware,
  createSafeErrorHandler,
  DEFAULT_BODY_LIMIT
} from '@cinema/shared-s2s';
import { createPaymentService } from './services/payment.service.js';
import { createPaymentRouter } from './routes/payment.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadOpenApiSpec() {
  const specPath = path.resolve(__dirname, '../../../docs/openapi/payment.openapi.yaml');
  if (!fs.existsSync(specPath)) {
    return null;
  }
  return YAML.parse(fs.readFileSync(specPath, 'utf8'));
}

export function createPaymentApp({ env, db, fetchImpl }) {
  const app = express();
  const logger = createLogger('payment-service');
  const origins = (env.CORS_ALLOWED_ORIGINS || env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((item) => item.trim());

  app.use(createHelmetMiddleware());
  app.use(createCompressionMiddleware());
  app.use(cors({ origin: origins, credentials: true }));
  app.use(requestIdMiddleware);
  app.use(createHttpLogger(logger));
  app.use(express.json({ limit: DEFAULT_BODY_LIMIT }));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'payment',
      timestamp: new Date().toISOString()
    });
  });

  const spec = loadOpenApiSpec();
  if (spec) {
    app.get('/docs/openapi.json', (_req, res) => res.json(spec));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
  }

  const paymentService = createPaymentService({
    db,
    coreServiceUrl: env.API_BASE_URL || env.CORE_SERVICE_URL,
    webhookSecret: env.PAYMENT_WEBHOOK_HMAC_SECRET || env.PAYMENT_WEBHOOK_SECRET,
    httpTimeoutMs: env.S2S_HTTP_TIMEOUT_MS,
    fetchImpl,
    logger
  });

  app.use('/api/v1/payments', createPaymentRouter({
    paymentService,
    apiKey: env.PAYMENT_API_KEY || env.S2S_API_KEY
  }));

  app.use(createSafeErrorHandler(logger));

  return app;
}
