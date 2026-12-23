import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import knex from 'knex';
import { newDb } from 'pg-mem';
import { verifyWebhookSignature } from '@cinema/shared-s2s';
import { createPaymentApp } from '../src/app.js';
import { loadPaymentEnv } from '../src/env.js';
import { up as createPaymentTables } from '../db/migrations/202612010001_create_payment_tables.js';

const TEST_ENV = {
  NODE_ENV: 'test',
  PORT: 4001,
  DATABASE_URL: 'postgres://cinema_user:pass@localhost:5432/cinema_payment',
  API_BASE_URL: 'http://api:4000',
  CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
  PAYMENT_API_KEY: 'test_s2s_api_key_at_least_16_chars',
  PAYMENT_WEBHOOK_HMAC_SECRET: 'test_webhook_hmac_secret_at_least_16_chars',
  S2S_HTTP_TIMEOUT_MS: 3000
};

let db;
let app;
let webhookCalls = [];

beforeAll(async () => {
  db = process.env.TEST_DATABASE_URL
    ? knex({ client: 'pg', connection: process.env.TEST_DATABASE_URL })
    : newDb().adapters.createKnex();

  await db.schema.dropTableIfExists('payment_webhook_events');
  await db.schema.dropTableIfExists('payment_sessions');
  await createPaymentTables(db);

  const mockFetch = vi.fn(async (url, options) => {
    webhookCalls.push({ url, options });
    return { ok: true, status: 200, json: async () => ({ received: true }) };
  });

  app = createPaymentApp({ env: TEST_ENV, db, fetchImpl: mockFetch });
});

afterAll(async () => {
  await db.destroy();
});

describe('Payment Service integration tests', () => {
  let createdSessionId;

  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('POST /api/v1/payments/intents returns 401 without valid API key', async () => {
    const res = await request(app)
      .post('/api/v1/payments/intents')
      .send({
        bookingId: 99,
        bookingCode: 'CNM-9999A1',
        amount: 95000,
        customerEmail: 'a@cinema.local'
      });
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
  });

  it('POST /api/v1/payments/intents returns 400 on invalid payload', async () => {
    const res = await request(app)
      .post('/api/v1/payments/intents')
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send({
        bookingId: '',
        bookingCode: 'C1',
        amount: -100,
        customerEmail: 'invalid-email'
      });
    expect(res.status).toBe(400);
  });

  it('POST /api/v1/payments/intents creates session with integer bookingId and 201', async () => {
    const res = await request(app)
      .post('/api/v1/payments/intents')
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send({
        bookingId: 101,
        bookingCode: 'CNM-INT001',
        amount: 190000,
        currency: 'VND',
        customerEmail: 'customer@cinema.local',
        returnUrl: 'http://localhost:5173/tickets/CNM-INT001'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.bookingId).toBe('101');
    expect(res.body.data.amount).toBe(190000);
    createdSessionId = res.body.data.id;
  });

  it('GET /api/v1/payments/:sessionId returns 200 for existing and 404 for unknown', async () => {
    const okRes = await request(app).get(`/api/v1/payments/${createdSessionId}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.bookingCode).toBe('CNM-INT001');

    const notFoundRes = await request(app).get('/api/v1/payments/pay_does_not_exist');
    expect(notFoundRes.status).toBe(404);
  });

  it('POST /api/v1/payments/:sessionId/confirm succeeds, signs HMAC webhook, rejects duplicate 409, and supports refund', async () => {
    webhookCalls = [];
    const res = await request(app)
      .post(`/api/v1/payments/${createdSessionId}/confirm`)
      .set('x-request-id', 'req-trace-payment-123')
      .send({ outcome: 'SUCCESS' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('SUCCEEDED');
    expect(res.body.data.webhookDelivered).toBe(true);
    expect(webhookCalls).toHaveLength(1);

    const call = webhookCalls[0];
    expect(call.url).toBe('http://api:4000/api/v1/webhooks/payment');
    const headers = call.options.headers;
    const sig = headers.get('x-webhook-signature');
    const ts = headers.get('x-webhook-timestamp');
    const eventId = headers.get('x-webhook-event-id');
    expect(headers.get('x-request-id')).toBe('req-trace-payment-123');

    const check = verifyWebhookSignature({
      payload: call.options.body,
      timestamp: ts,
      eventId,
      signature: sig,
      secret: TEST_ENV.PAYMENT_WEBHOOK_HMAC_SECRET
    });
    expect(check.valid).toBe(true);

    const dupRes = await request(app)
      .post(`/api/v1/payments/${createdSessionId}/confirm`)
      .send({ outcome: 'SUCCESS' });
    expect(dupRes.status).toBe(409);

    const unauthRefund = await request(app)
      .post(`/api/v1/payments/${createdSessionId}/refund`)
      .send({ reason: 'Customer cancelled' });
    expect(unauthRefund.status).toBe(401);

    const refundRes = await request(app)
      .post(`/api/v1/payments/${createdSessionId}/refund`)
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send({ amount: 190000, reason: 'Customer cancelled' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.status).toBe('REFUNDED');
    expect(refundRes.body.data.refundAmount).toBe(190000);

    const dupRefund = await request(app)
      .post(`/api/v1/payments/${createdSessionId}/refund`)
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send({ reason: 'Again' });
    expect(dupRefund.status).toBe(409);
  });

  it('POST /api/v1/payments/sessions/:sessionId/confirm handles FAILED outcome and 400/404 errors', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments/sessions')
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send({
        bookingId: 'bkg_int_002',
        bookingCode: 'CNM-INT002',
        amount: 95000,
        customerEmail: 'fail@cinema.local'
      });
    const sessionId = createRes.body.data.id;

    const badOutcome = await request(app)
      .post(`/api/v1/payments/sessions/${sessionId}/confirm`)
      .send({ outcome: 'UNKNOWN' });
    expect(badOutcome.status).toBe(400);

    const failRes = await request(app)
      .post(`/api/v1/payments/sessions/${sessionId}/confirm`)
      .send({ outcome: 'FAILED', failureReason: 'Insufficient balance' });
    expect(failRes.status).toBe(200);
    expect(failRes.body.data.status).toBe('FAILED');

    const missingRes = await request(app)
      .post('/api/v1/payments/sessions/pay_missing_999/confirm')
      .send({ outcome: 'SUCCESS' });
    expect(missingRes.status).toBe(404);
  });

  it('sets Helmet CSP, HSTS, and nosniff headers and returns 413 ProblemDetails for oversized body', async () => {
    const healthRes = await request(app).get('/health');
    expect(healthRes.headers['content-security-policy']).toContain("default-src 'self'");
    expect(healthRes.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');

    const hugePayload = { padding: 'x'.repeat(120 * 1024) };
    const tooLargeRes = await request(app)
      .post('/api/v1/payments/intents')
      .set('x-api-key', TEST_ENV.PAYMENT_API_KEY)
      .send(hugePayload);
    expect(tooLargeRes.status).toBe(413);
    expect(tooLargeRes.headers['content-type']).toContain('application/problem+json');
    expect(tooLargeRes.body.detail).toBe('Request payload too large');
  });

  it('error handler never leaks stack traces or database errors on 500', async () => {
    const brokenDb = () => {
      throw new Error('FATAL postgres relation payment_sessions does not exist');
    };
    const brokenApp = createPaymentApp({ env: TEST_ENV, db: brokenDb });
    const res = await request(brokenApp).get('/api/v1/payments/pay_any');
    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.detail).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('postgres');
    expect(JSON.stringify(res.body)).not.toContain('stack');
  });

  it('loadPaymentEnv validates required repo-nhom env vars with Zod at startup', () => {
    const valid = loadPaymentEnv(TEST_ENV);
    expect(valid.PORT).toBe(4001);
    expect(valid.PAYMENT_API_KEY).toBe(TEST_ENV.PAYMENT_API_KEY);
    expect(valid.DB_STATEMENT_TIMEOUT_MS).toBe(5000);
    expect(() => loadPaymentEnv({ PAYMENT_API_KEY: 'short' })).toThrow();
  });
});
