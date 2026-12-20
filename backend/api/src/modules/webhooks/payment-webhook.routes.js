import express from 'express';
import {
  createWebhookAuthMiddleware,
  fetchWithTimeout,
  signServiceToken,
} from '@cinema/shared-s2s';
import { NotFoundError } from '../../errors/app-error.js';

export async function dispatchTicketEmail({
  booking,
  tickets,
  requestId,
  log,
  fetchImpl,
}) {
  const privateKey = process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
  const notifUrl = process.env.NOTIFICATION_SERVICE_URL;
  const shouldDispatch =
    booking?.status === 'paid' &&
    Array.isArray(tickets) &&
    tickets.length > 0 &&
    Boolean(privateKey) &&
    Boolean(notifUrl) &&
    (Boolean(fetchImpl) || process.env.NODE_ENV !== 'test');

  if (!shouldDispatch) return;

  try {
    const token = await signServiceToken({
      privateKeyPem: privateKey,
      issuer: 'cinema-api',
      audience: 'notification-service',
      scope: 'notifications:send',
      expiresInSeconds: 60,
    });
    await fetchWithTimeout(`${notifUrl.replace(/\/$/, '')}/api/v1/notifications/e-ticket`, {
      method: 'POST',
      timeoutMs: Number(process.env.S2S_HTTP_TIMEOUT_MS || 5000),
      requestId,
      fetchImpl: fetchImpl || globalThis.fetch,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: booking.customerEmail,
        customerName: booking.customerName,
        bookingCode: booking.bookingCode,
        movieTitle: booking.showtime?.movie?.title || '',
        cinemaName: booking.showtime?.cinema?.name || '',
        roomName: booking.showtime?.room?.name || '',
        showtimeStart: booking.showtime?.startTime || new Date().toISOString(),
        seats: (booking.seats || []).map((s) => s.seatCode || s),
        totalAmount: booking.totalAmount,
        qrPayload: tickets[0].qrCode,
      }),
    });
  } catch (err) {
    log?.warn({ err: err.message, bookingCode: booking.bookingCode }, 'Notification dispatch failed');
  }
}

export function createPaymentWebhookRouter(store, { webhookSecret, fetchImpl } = {}) {
  const router = express.Router();
  const secret =
    webhookSecret ||
    process.env.PAYMENT_WEBHOOK_HMAC_SECRET ||
    'dev_fallback_webhook_hmac_secret_key';

  const webhookAuth = createWebhookAuthMiddleware({
    secret,
    isEventProcessed: (eventId) => store.isWebhookEventProcessed(eventId),
    markEventProcessed: (eventId) => store.markWebhookEventProcessed(eventId),
  });

  router.post('/webhooks/payment', webhookAuth, async (req, res) => {
    const { bookingId, bookingCode, status } = req.body || {};
    const result = await store.applyPaymentWebhook({ bookingId, bookingCode, status });
    if (!result) {
      throw new NotFoundError('Không tìm thấy đơn đặt vé');
    }

    const { booking, tickets } = result;
    await dispatchTicketEmail({
      booking,
      tickets,
      requestId: req.id,
      log: req.log,
      fetchImpl,
    });

    res.json({
      data: {
        received: true,
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        status: booking.status,
        ticketCount: tickets.length,
      },
    });
  });

  return router;
}
