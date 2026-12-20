import express from 'express';
import { checkinScanSchema } from '@cinema/shared-s2s';
import { authorize, scopeToCinema } from '../../middlewares/authorize.js';
import { cacheControl } from '../../middlewares/cache-control.js';
import { optionalAuth, requireAuth } from '../../middlewares/optional-auth.js';
import { checkinLimiter } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import { createTicketsController } from './tickets.controller.js';

export function createTicketsRouter(store) {
  const router = express.Router();
  const controller = createTicketsController(store);

  const requireStaff = authorize(['staff', 'manager', 'admin']);
  const scopeScan = scopeToCinema({
    resolveResourceCinemaId: async (req) => {
      const ticket = await store.findTicketByCode(req.body?.code);
      return ticket ? ticket.cinemaId : null;
    },
  });
  const scopeShowtime = scopeToCinema({
    resolveResourceCinemaId: (req) => store.resolveShowtimeCinemaId(Number(req.params.showtimeId)),
  });

  router.post(
    '/tickets/scan',
    cacheControl('private, no-store'),
    optionalAuth,
    requireAuth,
    requireStaff,
    checkinLimiter,
    validateBody(checkinScanSchema),
    scopeScan,
    controller.scan
  );

  router.get(
    '/tickets/showtimes',
    cacheControl('private, no-store'),
    optionalAuth,
    requireAuth,
    requireStaff,
    controller.listShowtimes
  );

  router.get(
    '/tickets/showtimes/:showtimeId/attendees',
    cacheControl('private, no-store'),
    optionalAuth,
    requireAuth,
    requireStaff,
    scopeShowtime,
    controller.listAttendees
  );

  router.get(
    '/bookings/:code/ticket',
    cacheControl('private, no-store'),
    optionalAuth,
    controller.bookingTickets
  );

  return router;
}
