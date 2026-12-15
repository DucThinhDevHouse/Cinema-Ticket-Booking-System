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
import { createNotificationRouter } from './routes/notification.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadOpenApiSpec() {
  const specPath = path.resolve(__dirname, '../../../docs/openapi/notification.openapi.yaml');
  if (!fs.existsSync(specPath)) {
    return null;
  }
  return YAML.parse(fs.readFileSync(specPath, 'utf8'));
}

export function createNotificationApp({ env, transporter }) {
  const app = express();
  const logger = createLogger('notification-service');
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
      service: 'notification',
      timestamp: new Date().toISOString()
    });
  });

  const spec = loadOpenApiSpec();
  if (spec) {
    app.get('/docs/openapi.json', (_req, res) => res.json(spec));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
  }

  app.use('/api/v1/notifications', createNotificationRouter({
    transporter,
    mailFrom: env.SMTP_FROM || env.MAIL_FROM,
    publicKeyPem: env.SERVICE_JWT_PUBLIC_KEY_BASE64 || env.S2S_ED25519_PUBLIC_KEY_PEM
  }));

  app.use(createSafeErrorHandler(logger));

  return app;
}
