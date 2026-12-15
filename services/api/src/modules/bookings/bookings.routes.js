import express from 'express';
import {
  cancelBookingRequestSchema,
  createBookingRequestSchema,
} from '@cinema/shared';
import { cacheControl } from '../../middlewares/cache-control.js';
import { optionalAuth, requireAuth } from '../../middlewares/optional-auth.js';
import { bookingLookupLimiter } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import { createBookingsController } from './bookings.controller.js';

export function createBookingsRouter(store) {
  const router = express.Router();
  const controller = createBookingsController(store);

  router.get(
    '/bookings/lookup',
    bookingLookupLimiter,
    cacheControl('private, no-store'),
    controller.lookup
  );
  router.get(
    '/bookings/my',
    cacheControl('private, no-store'),
    optionalAuth,
    requireAuth,
    controller.listMine
  );
  router.post(
    '/bookings',
    cacheControl('private, no-store'),
    optionalAuth,
    validateBody(createBookingRequestSchema),
    controller.create
  );
  router.get(
    '/bookings/:code',
    cacheControl('private, no-store'),
    optionalAuth,
    controller.detail
  );
  router.post(
    '/bookings/:code/cancel',
    cacheControl('private, no-store'),
    optionalAuth,
    validateBody(cancelBookingRequestSchema),
    controller.cancel
  );

  return router;
}
