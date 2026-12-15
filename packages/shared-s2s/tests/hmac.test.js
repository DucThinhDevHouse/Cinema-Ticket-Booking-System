import { describe, it, expect, vi } from 'vitest';
import {
  signWebhookPayload,
  verifyWebhookSignature,
  createWebhookAuthMiddleware,
  MAX_WEBHOOK_AGE_SECONDS
} from '../src/hmac.js';

const SECRET = 'super_secret_webhook_key_for_unit_tests';

describe('HMAC webhook signature', () => {
  it('verifies a valid signature within 5 minutes', () => {
    const nowMs = 1766200000 * 1000;
    const timestamp = String(1766200000 - 30);
    const eventId = 'evt_valid_001';
    const payload = { bookingId: 'bkg_1', status: 'SUCCEEDED' };
    const signature = signWebhookPayload({ payload, timestamp, eventId, secret: SECRET });

    const result = verifyWebhookSignature({ payload, timestamp, eventId, signature, secret: SECRET, nowMs });
    expect(result).toEqual({ valid: true, reason: null });
  });

  it('accepts timestamp at exact 5 minute boundary', () => {
    const nowSec = 1766200000;
    const timestamp = String(nowSec - MAX_WEBHOOK_AGE_SECONDS);
    const eventId = 'evt_boundary_001';
    const payload = '{"ok":true}';
    const signature = signWebhookPayload({ payload, timestamp, eventId, secret: SECRET });

    const result = verifyWebhookSignature({
      payload,
      timestamp,
      eventId,
      signature,
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result.valid).toBe(true);
  });

  it('rejects timestamp older than 5 minutes', () => {
    const nowSec = 1766200000;
    const timestamp = String(nowSec - 301);
    const eventId = 'evt_expired_001';
    const payload = { status: 'SUCCEEDED' };
    const signature = signWebhookPayload({ payload, timestamp, eventId, secret: SECRET });

    const result = verifyWebhookSignature({
      payload,
      timestamp,
      eventId,
      signature,
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result).toEqual({ valid: false, reason: 'timestamp_expired' });
  });

  it('rejects future timestamp more than 5 minutes ahead', () => {
    const nowSec = 1766200000;
    const timestamp = String(nowSec + 305);
    const eventId = 'evt_future_001';
    const payload = { status: 'SUCCEEDED' };
    const signature = signWebhookPayload({ payload, timestamp, eventId, secret: SECRET });

    const result = verifyWebhookSignature({
      payload,
      timestamp,
      eventId,
      signature,
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result).toEqual({ valid: false, reason: 'timestamp_expired' });
  });

  it('rejects tampered payload with original signature', () => {
    const nowSec = 1766200000;
    const timestamp = String(nowSec);
    const eventId = 'evt_tamper_001';
    const signature = signWebhookPayload({
      payload: { amount: 95000 },
      timestamp,
      eventId,
      secret: SECRET
    });

    const result = verifyWebhookSignature({
      payload: { amount: 1000 },
      timestamp,
      eventId,
      signature,
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result).toEqual({ valid: false, reason: 'invalid_signature' });
  });

  it('rejects signature signed with wrong secret', () => {
    const nowSec = 1766200000;
    const timestamp = String(nowSec);
    const eventId = 'evt_secret_001';
    const payload = { bookingId: 'bkg_2' };
    const signature = signWebhookPayload({ payload, timestamp, eventId, secret: 'another_secret_key' });

    const result = verifyWebhookSignature({
      payload,
      timestamp,
      eventId,
      signature,
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result).toEqual({ valid: false, reason: 'invalid_signature' });
  });

  it('rejects missing required fields', () => {
    const result = verifyWebhookSignature({
      payload: {},
      timestamp: '',
      eventId: 'evt_1',
      signature: 'abc',
      secret: SECRET
    });
    expect(result).toEqual({ valid: false, reason: 'missing_fields' });
  });

  it('rejects non numeric timestamp', () => {
    const result = verifyWebhookSignature({
      payload: {},
      timestamp: 'not-a-number',
      eventId: 'evt_1',
      signature: 'abc',
      secret: SECRET
    });
    expect(result).toEqual({ valid: false, reason: 'invalid_timestamp' });
  });

  it('rejects malformed signature length safely', () => {
    const nowSec = 1766200000;
    const result = verifyWebhookSignature({
      payload: { a: 1 },
      timestamp: String(nowSec),
      eventId: 'evt_short',
      signature: 'short_hex',
      secret: SECRET,
      nowMs: nowSec * 1000
    });
    expect(result).toEqual({ valid: false, reason: 'invalid_signature' });
  });

  it('middleware rejects duplicate eventId with 409 and invalid signature with 401', async () => {
    const seen = new Set();
    const middleware = createWebhookAuthMiddleware({
      secret: SECRET,
      isEventProcessed: (id) => seen.has(id),
      markEventProcessed: (id) => seen.add(id)
    });

    const timestamp = String(Math.floor(Date.now() / 1000));
    const eventId = 'evt_replay_001';
    const rawBody = JSON.stringify({ bookingId: 'bkg_9' });
    const sig = signWebhookPayload({ payload: rawBody, timestamp, eventId, secret: SECRET });

    const makeReq = (headers) => ({
      rawBody,
      body: { bookingId: 'bkg_9' },
      get: (name) => headers[name.toLowerCase()]
    });
    const makeRes = () => {
      const res = { statusCode: 200, jsonBody: null };
      res.status = vi.fn((code) => {
        res.statusCode = code;
        return res;
      });
      res.json = vi.fn((body) => {
        res.jsonBody = body;
        return res;
      });
      return res;
    };

    const next = vi.fn();
    await middleware(makeReq({
      'x-webhook-signature': sig,
      'x-webhook-timestamp': timestamp,
      'x-webhook-event-id': eventId
    }), makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);

    const replayRes = makeRes();
    await middleware(makeReq({
      'x-webhook-signature': sig,
      'x-webhook-timestamp': timestamp,
      'x-webhook-event-id': eventId
    }), replayRes, vi.fn());
    expect(replayRes.statusCode).toBe(409);

    const badRes = makeRes();
    await middleware(makeReq({
      'x-webhook-signature': 'deadbeef',
      'x-webhook-timestamp': timestamp,
      'x-webhook-event-id': 'evt_bad_sig'
    }), badRes, vi.fn());
    expect(badRes.statusCode).toBe(401);
  });
});
