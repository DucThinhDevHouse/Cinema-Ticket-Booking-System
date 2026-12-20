import crypto from 'node:crypto';
import {
  BOOKING_STATUSES,
  bookingCodeSchema,
  bookingLookupQuerySchema,
  evaluateCancellationPolicy,
  maskEmail,
  maskPhone,
  paginationQuerySchema,
} from '@cinema/shared';
import { z } from 'zod';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/app-error.js';
import { parseParams, parseQuery } from '../../middlewares/validate.js';
import { dispatchTicketEmail } from '../webhooks/payment-webhook.routes.js';

const bookingCodeParamsSchema = z.object({ code: bookingCodeSchema });
export const localPaymentSessions = new Map();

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

    async createPaymentSession(req, res) {
      const { code } = parseParams(bookingCodeParamsSchema, req.params);
      const booking = await store.findBookingByCode(code);
      if (!booking) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      const isAdmin = req.user?.role === 'admin' || req.user?.role === 'manager';
      const isOwner =
        req.user && booking.userId && Number(booking.userId) === Number(req.user.id);
      const contact = String(req.body?.contact ?? '').trim().toLowerCase();
      const matchesContact =
        Boolean(contact) &&
        (contact === booking.customerEmail.toLowerCase() ||
          contact === booking.customerPhone.toLowerCase());

      if (!isAdmin && !isOwner && !matchesContact) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      if (booking.status === BOOKING_STATUSES.PAID) {
        throw new ConflictError('Đơn đặt vé này đã được thanh toán');
      }
      if (booking.status !== BOOKING_STATUSES.PENDING) {
        throw new ValidationError('Đơn đặt vé không còn ở trạng thái chờ thanh toán');
      }

      const webAppUrl = (process.env.WEB_APP_URL || 'http://localhost:5173').replace(/\/$/, '');
      const paymentBaseUrl = (
        process.env.PAYMENT_SERVICE_URL || 'http://localhost:4001'
      ).replace(/\/$/, '');
      const paymentApiKey = process.env.PAYMENT_API_KEY || '';
      const payload = {
        bookingId: String(booking.id),
        bookingCode: booking.bookingCode,
        amount: booking.totalAmount,
        currency: 'VND',
        customerEmail: booking.customerEmail,
        returnUrl: `${webAppUrl}/tickets/${encodeURIComponent(booking.bookingCode)}`,
      };

      if (paymentApiKey) {
        try {
          const controller = new AbortController();
          const timeoutMs = Math.max(1000, Number(process.env.S2S_HTTP_TIMEOUT_MS) || 5000);
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          try {
            const upstream = await fetch(`${paymentBaseUrl}/api/v1/payments/sessions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-API-Key': paymentApiKey,
              },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            const body = await upstream.json().catch(() => null);
            if (upstream.ok && body?.data?.id) {
              return res.status(201).json({
                data: {
                  ...body.data,
                  provider: 'payment-service',
                },
              });
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          // Fall back to local simulated session when Payment Service is offline in dev
        }
      }

      const sessionId = `local-${crypto.randomUUID()}`;
      const localSession = {
        id: sessionId,
        bookingId: String(booking.id),
        bookingCode: booking.bookingCode,
        amount: booking.totalAmount,
        currency: 'VND',
        customerEmail: booking.customerEmail,
        status: 'PENDING',
        failureReason: null,
        expiresAt: booking.expiresAt || new Date(Date.now() + 15 * 60_000).toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        provider: 'local-fallback',
      };
      localPaymentSessions.set(sessionId, localSession);
      return res.status(201).json({ data: localSession });
    },

    async getLocalPaymentSession(req, res) {
      const session = localPaymentSessions.get(String(req.params.sessionId || ''));
      if (!session) {
        throw new NotFoundError('Không tìm thấy phiên thanh toán');
      }
      return res.json({ data: session });
    },

    async confirmLocalPaymentSession(req, res) {
      const sessionId = String(req.params.sessionId || '');
      const session = localPaymentSessions.get(sessionId);
      if (!session) {
        throw new NotFoundError('Không tìm thấy phiên thanh toán');
      }

      const outcome = req.body?.outcome === 'FAILED' ? 'FAILED' : 'SUCCESS';
      const failureReason =
        typeof req.body?.failureReason === 'string' && req.body.failureReason.trim()
          ? req.body.failureReason.trim().slice(0, 200)
          : null;

      if (session.status !== 'PENDING') {
        return res.json({ data: session });
      }

      const nextStatus = outcome === 'SUCCESS' ? 'SUCCEEDED' : 'FAILED';
      session.status = nextStatus;
      session.failureReason = outcome === 'FAILED' ? failureReason || 'Giao dịch bị từ chối' : null;
      session.updatedAt = new Date().toISOString();

      const result = await store.applyPaymentWebhook({
        bookingId: session.bookingId,
        bookingCode: session.bookingCode,
        status: nextStatus,
      });
      if (result && nextStatus === 'SUCCEEDED') {
        await dispatchTicketEmail({
          booking: result.booking,
          tickets: result.tickets,
          requestId: req.id,
          log: req.log,
        });
      }

      return res.json({ data: session });
    },
  };
}
