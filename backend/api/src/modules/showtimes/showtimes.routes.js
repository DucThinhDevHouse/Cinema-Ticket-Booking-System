import express from 'express';
import {
  seatHoldRequestSchema,
  seatReleaseRequestSchema,
} from '@cinema/shared';
import { cacheControl } from '../../middlewares/cache-control.js';
import { optionalAuth } from '../../middlewares/optional-auth.js';
import { seatHoldLimiter } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import { createShowtimesController } from './showtimes.controller.js';

export function createShowtimesRouter(store) {
  const router = express.Router();
  const controller = createShowtimesController(store);

  router.get('/showtimes', cacheControl('public, max-age=30'), controller.list);
  router.get('/showtimes/:id', cacheControl('public, max-age=30'), controller.detail);
  router.get(
    '/showtimes/:id/seats',
    cacheControl('private, no-store'),
    controller.seats
  );
  router.post(
    '/showtimes/:id/seat-holds',
    seatHoldLimiter,
    cacheControl('private, no-store'),
    optionalAuth,
    validateBody(seatHoldRequestSchema),
    controller.holdSeats
  );
  router.delete(
    '/showtimes/:id/seat-holds',
    cacheControl('private, no-store'),
    validateBody(seatReleaseRequestSchema),
    controller.releaseSeats
  );

  return router;
}
