import express from 'express';
import { pricingCalculateRequestSchema } from '@cinema/shared';
import { cacheControl } from '../../middlewares/cache-control.js';
import { validateBody } from '../../middlewares/validate.js';
import { createPricingController } from './pricing.controller.js';

export function createPricingRouter(store) {
  const router = express.Router();
  const controller = createPricingController(store);

  router.get(
    '/concessions',
    cacheControl('public, max-age=300'),
    controller.listConcessions
  );
  router.post(
    '/pricing/calculate',
    cacheControl('private, no-store'),
    validateBody(pricingCalculateRequestSchema),
    controller.calculate
  );

  return router;
}
