import crypto from 'node:crypto';
import {
  fetchWithTimeout,
  signWebhookPayload
} from '@cinema/shared-s2s';

function formatSession(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingCode: row.booking_code,
    amount: Number(row.amount),
    currency: row.currency,
    customerEmail: row.customer_email,
    returnUrl: row.return_url || null,
    status: row.status,
    failureReason: row.failure_reason || null,
    webhookEventId: row.webhook_event_id || null,
    webhookStatus: row.webhook_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createPaymentService({
  db,
  coreServiceUrl,
  webhookSecret,
  httpTimeoutMs = 5000,
  fetchImpl = globalThis.fetch,
  logger
}) {
  async function createSession(input) {
    const id = `pay_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = new Date().toISOString();

    await db('payment_sessions').insert({
      id,
      booking_id: input.bookingId,
      booking_code: input.bookingCode,
      amount: input.amount,
      currency: input.currency || 'VND',
      customer_email: input.customerEmail,
      return_url: input.returnUrl || null,
      status: 'PENDING',
      webhook_status: 'NOT_SENT',
      created_at: now,
      updated_at: now
    });

    const created = await db('payment_sessions').where({ id }).first();
    return formatSession(created);
  }

  async function getSessionById(sessionId) {
    const row = await db('payment_sessions').where({ id: sessionId }).first();
    return formatSession(row);
  }

  async function confirmSession(sessionId, { outcome, failureReason }, requestId) {
    const existing = await db('payment_sessions').where({ id: sessionId }).first();
    if (!existing) {
      const error = new Error('Payment session not found');
      error.statusCode = 404;
      throw error;
    }
    if (existing.status !== 'PENDING') {
      const error = new Error('Payment session already finalized');
      error.statusCode = 409;
      throw error;
    }

    const nextStatus = outcome === 'SUCCESS' ? 'SUCCEEDED' : 'FAILED';
    const eventId = `evt_${crypto.randomUUID().replace(/-/g, '')}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const eventType = outcome === 'SUCCESS' ? 'payment.succeeded' : 'payment.failed';

    const webhookPayload = {
      eventId,
      eventType,
      paymentSessionId: existing.id,
      bookingId: existing.booking_id,
      bookingCode: existing.booking_code,
      amount: Number(existing.amount),
      currency: existing.currency,
      status: nextStatus,
      failureReason: outcome === 'FAILED' ? (failureReason || 'Customer cancelled payment') : null
    };

    const serializedPayload = JSON.stringify(webhookPayload);
    const now = new Date().toISOString();

    await db.transaction(async (trx) => {
      await trx('payment_webhook_events').insert({
        event_id: eventId,
        payment_session_id: existing.id,
        event_type: eventType,
        payload: serializedPayload,
        delivered: false,
        created_at: now
      });

      await trx('payment_sessions')
        .where({ id: sessionId })
        .update({
          status: nextStatus,
          failure_reason: webhookPayload.failureReason,
          webhook_event_id: eventId,
          webhook_status: 'PENDING',
          updated_at: now
        });
    });

    const signature = signWebhookPayload({
      payload: serializedPayload,
      timestamp,
      eventId,
      secret: webhookSecret
    });

    let delivered = false;
    try {
      const targetUrl = `${coreServiceUrl.replace(/\/$/, '')}/api/v1/webhooks/payment`;
      const response = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        timeoutMs: httpTimeoutMs,
        requestId,
        fetchImpl,
        headers: {
          'content-type': 'application/json',
          'x-webhook-signature': signature,
          'x-webhook-timestamp': timestamp,
          'x-webhook-event-id': eventId
        },
        body: serializedPayload
      });
      delivered = response.ok;
    } catch (err) {
      logger?.warn({ err: err.message, eventId, requestId }, 'Webhook delivery failed');
    }

    await db('payment_webhook_events').where({ event_id: eventId }).update({ delivered });
    await db('payment_sessions')
      .where({ id: sessionId })
      .update({
        webhook_status: delivered ? 'DELIVERED' : 'FAILED',
        updated_at: new Date().toISOString()
      });

    const updated = await db('payment_sessions').where({ id: sessionId }).first();
    return {
      ...formatSession(updated),
      webhookDelivered: delivered
    };
  }

  async function refundSession(sessionId, { amount, reason } = {}, requestId) {
    const existing = await db('payment_sessions').where({ id: sessionId }).first();
    if (!existing) {
      const error = new Error('Payment session not found');
      error.statusCode = 404;
      error.code = 'NOT_FOUND';
      throw error;
    }
    if (existing.status !== 'SUCCEEDED') {
      const error = new Error('Only succeeded payment can be refunded');
      error.statusCode = 409;
      error.code = 'CONFLICT';
      throw error;
    }

    const refundAmount = amount ? Math.min(Number(amount), Number(existing.amount)) : Number(existing.amount);
    const eventId = `evt_${crypto.randomUUID().replace(/-/g, '')}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const eventType = 'payment.refunded';
    const webhookPayload = {
      eventId,
      eventType,
      paymentSessionId: existing.id,
      bookingId: existing.booking_id,
      bookingCode: existing.booking_code,
      amount: refundAmount,
      currency: existing.currency,
      status: 'REFUNDED',
      reason: reason || 'Booking cancelled'
    };

    const serializedPayload = JSON.stringify(webhookPayload);
    const now = new Date().toISOString();

    await db.transaction(async (trx) => {
      await trx('payment_webhook_events').insert({
        event_id: eventId,
        payment_session_id: existing.id,
        event_type: eventType,
        payload: serializedPayload,
        delivered: false,
        created_at: now
      });

      await trx('payment_sessions')
        .where({ id: sessionId })
        .update({
          status: 'REFUNDED',
          failure_reason: webhookPayload.reason,
          webhook_event_id: eventId,
          webhook_status: 'PENDING',
          updated_at: now
        });
    });

    const signature = signWebhookPayload({
      payload: serializedPayload,
      timestamp,
      eventId,
      secret: webhookSecret
    });

    let delivered = false;
    try {
      const targetUrl = `${coreServiceUrl.replace(/\/$/, '')}/api/v1/webhooks/payment`;
      const response = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        timeoutMs: httpTimeoutMs,
        requestId,
        fetchImpl,
        headers: {
          'content-type': 'application/json',
          'x-webhook-signature': signature,
          'x-webhook-timestamp': timestamp,
          'x-webhook-event-id': eventId
        },
        body: serializedPayload
      });
      delivered = response.ok;
    } catch (err) {
      logger?.warn({ err: err.message, eventId, requestId }, 'Refund webhook delivery failed');
    }

    await db('payment_webhook_events').where({ event_id: eventId }).update({ delivered });
    await db('payment_sessions')
      .where({ id: sessionId })
      .update({
        webhook_status: delivered ? 'DELIVERED' : 'FAILED',
        updated_at: new Date().toISOString()
      });

    const updated = await db('payment_sessions').where({ id: sessionId }).first();
    return {
      ...formatSession(updated),
      refundAmount,
      webhookDelivered: delivered
    };
  }

  return {
    createSession,
    getSessionById,
    confirmSession,
    refundSession
  };
}
