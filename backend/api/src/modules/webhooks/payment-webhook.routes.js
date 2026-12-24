import express from 'express';
import {
  createWebhookAuthMiddleware,
  fetchWithTimeout,
  signServiceToken,
} from '@cinema/shared-s2s';
import { NotFoundError } from '../../errors/app-error.js';

function resolveNotificationTimeoutMs() {
  const configured = Number(process.env.NOTIFICATION_HTTP_TIMEOUT_MS || process.env.S2S_HTTP_TIMEOUT_MS || 15000);
  return Number.isFinite(configured) && configured > 0 ? Math.max(configured, 10000) : 15000;
}

export async function callNotificationEndpoint({
  endpointPath,
  payload,
  requestId,
  log,
  fetchImpl,
  skipInTest = true,
}) {
  const privateKey = process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
  const notifUrl = process.env.NOTIFICATION_SERVICE_URL;
  const isTestEnv = process.env.NODE_ENV === 'test';

  if (skipInTest && isTestEnv && !fetchImpl) {
    return { ok: false, skipped: true };
  }

  if (!privateKey || !notifUrl) {
    if (!isTestEnv) {
      log?.warn(
        {
          endpointPath,
          hasPrivateKey: Boolean(privateKey),
          hasNotificationUrl: Boolean(notifUrl),
          requestId,
        },
        'Notification S2S configuration missing'
      );
    }
    return { ok: false, reason: 'missing_config' };
  }

  try {
    const token = await signServiceToken({
      privateKeyPem: privateKey,
      issuer: 'cinema-api',
      audience: 'notification-service',
      scope: 'notifications:send',
      expiresInSeconds: 60,
    });
    const targetUrl = `${notifUrl.replace(/\/$/, '')}${endpointPath}`;
    const res = await fetchWithTimeout(targetUrl, {
      method: 'POST',
      timeoutMs: resolveNotificationTimeoutMs(),
      requestId,
      fetchImpl: fetchImpl || globalThis.fetch,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      log?.warn(
        {
          endpointPath,
          status: res.status,
          detail: errorText.slice(0, 300),
          requestId,
        },
        'Notification service returned non 2xx status'
      );
      return { ok: false, status: res.status };
    }

    return { ok: true, status: res.status };
  } catch (err) {
    log?.warn(
      { err: err.message, endpointPath, requestId },
      'Notification S2S request failed'
    );
    return { ok: false, error: err.message };
  }
}

export async function dispatchVerificationEmail({
  to,
  fullName,
  verifyUrl,
  requestId,
  log,
  fetchImpl,
}) {
  return callNotificationEndpoint({
    endpointPath: '/api/v1/notifications/verify-email',
    payload: { to, fullName, verifyUrl },
    requestId,
    log,
    fetchImpl,
  });
}

export async function dispatchPaymentOtpEmail({
  to,
  bookingCode,
  otp,
  amount,
  requestId,
  log,
  fetchImpl,
}) {
  const result = await callNotificationEndpoint({
    endpointPath: '/api/v1/notifications/payment-otp',
    payload: { to, bookingCode, otp, amount },
    requestId,
    log,
    fetchImpl,
    skipInTest: false,
  });
  return result.ok;
}

export async function dispatchTicketEmail({
  booking,
  tickets,
  requestId,
  log,
  fetchImpl,
}) {
  if (booking?.status !== 'paid' || !Array.isArray(tickets) || tickets.length === 0) {
    return { ok: false, skipped: true };
  }

  return callNotificationEndpoint({
    endpointPath: '/api/v1/notifications/e-ticket',
    payload: {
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
    },
    requestId,
    log,
    fetchImpl,
  });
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
