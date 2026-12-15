import {
  bookingCodeSchema,
  bookingLookupQuerySchema,
  evaluateCancellationPolicy,
  maskEmail,
  maskPhone,
  paginationQuerySchema,
} from '@cinema/shared';
import { z } from 'zod';
import { NotFoundError } from '../../errors/app-error.js';
import { parseParams, parseQuery } from '../../middlewares/validate.js';

const bookingCodeParamsSchema = z.object({ code: bookingCodeSchema });

function toMaskedBookingDto(booking) {
  const cancellationPolicy = evaluateCancellationPolicy({
    status: booking.status,
    startTime: booking.showtime?.startTime ?? new Date(),
    totalAmount: booking.totalAmount,
    isCheckedIn: booking.isCheckedIn,
  });

  return {
    bookingCode: booking.bookingCode,
    status: booking.status,
    isGuest: booking.isGuest,
    customerName: booking.customerName,
    customerEmail: maskEmail(booking.customerEmail),
    customerPhone: maskPhone(booking.customerPhone),
    seatsSubtotal: booking.seatsSubtotal,
    concessionsSubtotal: booking.concessionsSubtotal,
    totalAmount: booking.totalAmount,
    refundAmount: booking.refundAmount,
    cancelReason: booking.cancelReason,
    cancelledAt: booking.cancelledAt,
    expiresAt: booking.expiresAt,
    createdAt: booking.createdAt,
    showtime: booking.showtime,
    seats: booking.seats,
    concessions: booking.concessions,
    cancellationPolicy,
  };
}

function toOwnerBookingDto(booking) {
  const cancellationPolicy = evaluateCancellationPolicy({
    status: booking.status,
    startTime: booking.showtime?.startTime ?? new Date(),
    totalAmount: booking.totalAmount,
    isCheckedIn: booking.isCheckedIn,
  });

  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    status: booking.status,
    isGuest: booking.isGuest,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    customerPhone: booking.customerPhone,
    seatsSubtotal: booking.seatsSubtotal,
    concessionsSubtotal: booking.concessionsSubtotal,
    totalAmount: booking.totalAmount,
    refundAmount: booking.refundAmount,
    cancelReason: booking.cancelReason,
    cancelledAt: booking.cancelledAt,
    expiresAt: booking.expiresAt,
    createdAt: booking.createdAt,
    showtime: booking.showtime,
    seats: booking.seats,
    concessions: booking.concessions,
    cancellationPolicy,
  };
}

export function createBookingsController(store) {
  return {
    async create(req, res) {
      const idempotencyKey = req.get('Idempotency-Key') || null;
      const holdToken = req.body.holdToken || req.get('X-Hold-Token') || null;
      const { status, booking, replayed } = await store.createBooking({
        showtimeId: req.body.showtimeId,
        seatIds: req.body.seatIds,
        concessions: req.body.concessions,
        holdToken,
        user: req.user ?? null,
        customerInfo: req.body.customerInfo,
        idempotencyKey,
      });

      if (replayed) {
        res.setHeader('X-Idempotent-Replayed', 'true');
      }
      res
        .status(status)
        .location(`/api/v1/bookings/${booking.bookingCode}`)
        .json({ data: toOwnerBookingDto(booking) });
    },

    async lookup(req, res) {
      const { code, contact } = parseQuery(bookingLookupQuerySchema, req.query);
      const booking = await store.findBookingByCode(code);
      if (!booking) {
        throw new NotFoundError('Không tìm thấy thông tin đặt vé phù hợp');
      }

      const normalizedContact = contact.trim().toLowerCase();
      const matches =
        normalizedContact === booking.customerEmail.toLowerCase() ||
        normalizedContact === booking.customerPhone.toLowerCase();

      if (!matches) {
        throw new NotFoundError('Không tìm thấy thông tin đặt vé phù hợp');
      }

      res.json({ data: toMaskedBookingDto(booking) });
    },

    async listMine(req, res) {
      const query = parseQuery(paginationQuerySchema, req.query);
      const { rows, total } = await store.listUserBookings(req.user.id, query);
      res.json({
        data: rows.map(toOwnerBookingDto),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    },

    async detail(req, res) {
      const { code } = parseParams(bookingCodeParamsSchema, req.params);
      const booking = await store.findBookingByCode(code);
      if (!booking) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      const isAdmin = req.user?.role === 'admin' || req.user?.role === 'manager';
      const isOwner =
        req.user && booking.userId && Number(booking.userId) === Number(req.user.id);
      const contactQuery = String(req.query.contact ?? '').trim().toLowerCase();
      const matchesGuestContact =
        Boolean(contactQuery) &&
        (contactQuery === booking.customerEmail.toLowerCase() ||
          contactQuery === booking.customerPhone.toLowerCase());

      if (!isAdmin && !isOwner && !matchesGuestContact) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      res.json({
        data: isAdmin || isOwner ? toOwnerBookingDto(booking) : toMaskedBookingDto(booking),
      });
    },

    async cancel(req, res) {
      const { code } = parseParams(bookingCodeParamsSchema, req.params);
      const { booking, cancellation } = await store.cancelBooking({
        code,
        user: req.user ?? null,
        contact: req.body.contact ?? null,
        reason: req.body.reason ?? null,
      });

      const isOwnerOrAdmin =
        req.user &&
        (req.user.role === 'admin' ||
          req.user.role === 'manager' ||
          Number(booking.userId) === Number(req.user.id));

      res.json({
        data: {
          booking: isOwnerOrAdmin ? toOwnerBookingDto(booking) : toMaskedBookingDto(booking),
          cancellation,
        },
      });
    },
  };
}
