import { Router } from 'express';
import { createApiKeyMiddleware } from '@cinema/shared-s2s';
import { createPaymentController } from '../controllers/payment.controller.js';

export function createPaymentRouter({ paymentService, apiKey }) {
  const router = Router();
  const controller = createPaymentController(paymentService);
  const requireApiKey = createApiKeyMiddleware({ expectedKey: apiKey });

  router.post('/intents', requireApiKey, controller.createSession);
  router.post('/sessions', requireApiKey, controller.createSession);
  router.get('/sessions/:sessionId', controller.getSession);
  router.post('/sessions/:sessionId/confirm', controller.confirmSession);
  router.get('/:sessionId', controller.getSession);
  router.post('/:sessionId/confirm', controller.confirmSession);
  router.post('/:sessionId/refund', requireApiKey, controller.refundSession);

  return router;
}
