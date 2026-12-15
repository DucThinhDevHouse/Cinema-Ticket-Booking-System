import crypto from 'node:crypto';
import { sendProblem } from './httpSecurity.js';

export const MAX_WEBHOOK_AGE_SECONDS = 300;

export function serializeWebhookPayload(payload) {
  return typeof payload === 'string' ? payload : JSON.stringify(payload ?? {});
}

export function signWebhookPayload({ payload, timestamp, eventId, secret }) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('Webhook secret is required');
  }
  if (!eventId || typeof eventId !== 'string') {
    throw new Error('Webhook eventId is required');
  }
  const rawBody = serializeWebhookPayload(payload);
  const message = `${timestamp}.${eventId}.${rawBody}`;
  return crypto.createHmac('sha256', secret).update(message, 'utf8').digest('hex');
}

export function verifyWebhookSignature({
  payload,
  timestamp,
  eventId,
  signature,
  secret,
  nowMs = Date.now(),
  maxAgeSeconds = MAX_WEBHOOK_AGE_SECONDS
}) {
  if (!signature || !timestamp || !eventId || !secret) {
    return { valid: false, reason: 'missing_fields' };
  }
  const parsedTs = Number(timestamp);
  if (!Number.isFinite(parsedTs) || parsedTs <= 0) {
    return { valid: false, reason: 'invalid_timestamp' };
  }
  const nowSeconds = Math.floor(nowMs / 1000);
  const ageSeconds = Math.abs(nowSeconds - parsedTs);
  if (ageSeconds > maxAgeSeconds) {
    return { valid: false, reason: 'timestamp_expired' };
  }

  const expected = signWebhookPayload({
    payload,
    timestamp: String(timestamp),
    eventId,
    secret
  });

  const providedBuf = Buffer.from(String(signature), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return { valid: false, reason: 'invalid_signature' };
  }
  const matched = crypto.timingSafeEqual(providedBuf, expectedBuf);
  return matched
    ? { valid: true, reason: null }
    : { valid: false, reason: 'invalid_signature' };
}

export function createWebhookAuthMiddleware({
  secret,
  isEventProcessed,
  markEventProcessed,
  maxAgeSeconds = MAX_WEBHOOK_AGE_SECONDS
}) {
  return async (req, res, next) => {
    try {
      const signature = req.get('x-webhook-signature');
      const timestamp = req.get('x-webhook-timestamp');
      const eventId = req.get('x-webhook-event-id');
      const payload = req.rawBody ?? req.body;

      const result = verifyWebhookSignature({
        payload,
        timestamp,
        eventId,
        signature,
        secret,
        maxAgeSeconds
      });

      if (!result.valid) {
        return sendProblem(res, req, 401, 'Invalid or expired webhook signature', {
          code: 'UNAUTHORIZED',
          extra: { reason: result.reason }
        });
      }

      if (typeof isEventProcessed === 'function') {
        const duplicated = await isEventProcessed(eventId);
        if (duplicated) {
          return sendProblem(res, req, 409, 'Duplicate webhook event', {
            code: 'CONFLICT',
            extra: { eventId }
          });
        }
      }

      if (typeof markEventProcessed === 'function') {
        await markEventProcessed(eventId);
      }

      req.webhookEvent = { eventId, timestamp: Number(timestamp) };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
