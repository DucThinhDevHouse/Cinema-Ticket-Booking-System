import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { logger } from './config/logger.js';
import { buildOpenApiDocument } from './config/openapi.js';
import { createStore } from './repositories/index.js';
import { genReqId } from './middlewares/request-id.js';
import { globalLimiter } from './middlewares/rate-limit.js';
import { errorHandler, notFound } from './middlewares/error-handler.js';
import { createMoviesRouter } from './modules/movies/movies.routes.js';
import { createCinemasRouter } from './modules/cinemas/cinemas.routes.js';
import { createShowtimesRouter } from './modules/showtimes/showtimes.routes.js';
import { createPricingRouter } from './modules/pricing/pricing.routes.js';
import { createBookingsRouter } from './modules/bookings/bookings.routes.js';
import { createPaymentQrRouter } from './modules/bookings/payment-qr.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createTicketsRouter } from './modules/tickets/tickets.routes.js';
import { createPaymentWebhookRouter } from './modules/webhooks/payment-webhook.routes.js';
import { createSsrRouter } from './modules/ssr/ssr.routes.js';

export function createApp({ store: customStore, useMemory = false, webhookSecret, fetchImpl } = {}) {
  const app = express();
  const store = customStore ?? createStore({ useMemory });
  const openApiDoc = buildOpenApiDocument();

  app.set('trust proxy', 1);

  app.use(pinoHttp({ logger, genReqId, quietReqLogger: true }));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          ...(process.env.NODE_ENV === 'production' ? {} : { upgradeInsecureRequests: null }),
        },
      },
    })
  );
  app.use(
    cors({
      origin: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173').split(','),
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use('/api', globalLimiter);

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'api',
      store: store.kind,
      timestamp: new Date().toISOString(),
    });
  });

  // OpenAPI 3.1 JSON + Swagger UI
  app.get('/docs/openapi.json', (_req, res) => {
    res.json(openApiDoc);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDoc));

  // Core Booking & Catalog API v1
  const v1 = express.Router();
  v1.use(createAuthRouter(store));
  v1.use(createAdminRouter(store));
  v1.use(createMoviesRouter(store));
  v1.use(createCinemasRouter(store));
  v1.use(createShowtimesRouter(store));
  v1.use(createPricingRouter(store));
  v1.use(createBookingsRouter(store));
  v1.use(createTicketsRouter(store));
  v1.use(createPaymentWebhookRouter(store, { webhookSecret, fetchImpl }));
  app.use('/api/v1', v1);

  app.use('/posters', express.static(path.resolve(import.meta.dirname, '../../../frontend/public/posters')));
  app.use('/share', createSsrRouter(store));
  app.use(createPaymentQrRouter(store));

  app.use(notFound);
  app.use(errorHandler);

  app.locals.store = store;
  return app;
}
