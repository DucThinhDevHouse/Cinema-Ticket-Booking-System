import { describe, expect, it, beforeAll, vi } from 'vitest';
import request from 'supertest';
import { SignJWT } from 'jose';
import {
  generateEd25519KeyPair,
  signWebhookPayload,
  verifyServiceToken,
} from '@cinema/shared-s2s';
import { createApp } from '../../src/app.js';
import {
  dispatchPaymentOtpEmail,
  dispatchTicketEmail,
  dispatchVerificationEmail,
} from '../../src/modules/webhooks/payment-webhook.routes.js';

const JWT_SECRET = 'test_jwt_access_secret_at_least_32_bytes_long';
const WEBHOOK_SECRET = 'test_webhook_hmac_secret_at_least_32_bytes';

async function makeAccessToken({ sub, role, cinemaId = null }) {
  const secret = new TextEncoder().encode(JWT_SECRET);
  return new SignJWT({ role, cinemaId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(sub))
    .setIssuer('cinema-api')
    .setAudience('cinema-web')
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(secret);
}

describe('Tickets check-in, HMAC payment webhook, and SSR share integration', () => {
  let app;
  let showtimeId;
  let showtimeCinemaId;
  let otherCinemaId;
  let otherShowtimeId;
  let bookingId;
  let bookingCode;
  let qrCode;
  let movieSlug;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = JWT_SECRET;
    process.env.JWT_ISSUER = 'cinema-api';
    process.env.JWT_AUDIENCE = 'cinema-web';

    app = createApp({ useMemory: true, webhookSecret: WEBHOOK_SECRET });

    const moviesRes = await request(app).get('/api/v1/movies');
    movieSlug = moviesRes.body.data[0].slug;

    const showtimesRes = await request(app).get('/api/v1/showtimes?pageSize=50');
    const allShowtimes = showtimesRes.body.data;
    const firstSt = allShowtimes[0];
    showtimeId = firstSt.id;
    showtimeCinemaId = firstSt.cinemaId;

    const otherSt = allShowtimes.find((s) => s.cinemaId !== showtimeCinemaId);
    otherCinemaId = otherSt ? otherSt.cinemaId : showtimeCinemaId + 1;
    otherShowtimeId = otherSt ? otherSt.id : showtimeId + 999;

    const seatsRes = await request(app).get(`/api/v1/showtimes/${showtimeId}/seats`);
    const availableSeats = seatsRes.body.data.seats.filter((s) => s.status === 'available');
    const chosenSeatIds = [availableSeats[0].id, availableSeats[1].id];

    const bookingRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        showtimeId,
        seatIds: chosenSeatIds,
        concessions: [],
        customerInfo: {
          fullName: 'Nguyễn Văn An',
          email: 'an.nguyen@cinema.local',
          phone: '0901234567',
        },
      });

    expect(bookingRes.status).toBe(201);
    bookingId = bookingRes.body.data.id;
    bookingCode = bookingRes.body.data.bookingCode;
  });

  it('POST /api/v1/webhooks/payment verifies HMAC signature, blocks replay, and generates QR tickets', async () => {
    const payload = JSON.stringify({
      bookingId,
      bookingCode,
      status: 'SUCCEEDED',
    });
    const nowSec = Math.floor(Date.now() / 1000);

    const badSig = await request(app)
      .post('/api/v1/webhooks/payment')
      .set('content-type', 'application/json')
      .set('x-webhook-signature', 'invalid')
      .set('x-webhook-timestamp', String(nowSec))
      .set('x-webhook-event-id', 'evt_api_bad_1')
      .send(payload);
    expect(badSig.status).toBe(401);

    const oldTs = String(nowSec - 305);
    const oldSig = signWebhookPayload({
      payload,
      timestamp: oldTs,
      eventId: 'evt_api_old_1',
      secret: WEBHOOK_SECRET,
    });
    const expired = await request(app)
      .post('/api/v1/webhooks/payment')
      .set('content-type', 'application/json')
      .set('x-webhook-signature', oldSig)
      .set('x-webhook-timestamp', oldTs)
      .set('x-webhook-event-id', 'evt_api_old_1')
      .send(payload);
    expect(expired.status).toBe(401);

    const ts = String(nowSec);
    const eventId = 'evt_api_ok_1';
    const sig = signWebhookPayload({ payload, timestamp: ts, eventId, secret: WEBHOOK_SECRET });
    const okRes = await request(app)
      .post('/api/v1/webhooks/payment')
      .set('content-type', 'application/json')
      .set('x-webhook-signature', sig)
      .set('x-webhook-timestamp', ts)
      .set('x-webhook-event-id', eventId)
      .send(payload);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.status).toBe('paid');
    expect(okRes.body.data.ticketCount).toBe(2);

    const replay = await request(app)
      .post('/api/v1/webhooks/payment')
      .set('content-type', 'application/json')
      .set('x-webhook-signature', sig)
      .set('x-webhook-timestamp', ts)
      .set('x-webhook-event-id', eventId)
      .send(payload);
    expect(replay.status).toBe(409);

    const ticketRes = await request(app).get(
      `/api/v1/bookings/${bookingCode}/ticket?contact=an.nguyen@cinema.local`
    );
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.headers['cache-control']).toBe('private, no-store');
    expect(ticketRes.body.data.tickets).toHaveLength(2);
    qrCode = ticketRes.body.data.tickets[0].qrCode;
  });

  it('POST /api/v1/tickets/scan enforces JWT auth, authorize, scopeToCinema, and duplicate check-in protection', async () => {
    const unauth = await request(app).post('/api/v1/tickets/scan').send({ code: qrCode });
    expect(unauth.status).toBe(401);

    const customerToken = await makeAccessToken({ sub: 10, role: 'customer' });
    const forbidden = await request(app)
      .post('/api/v1/tickets/scan')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: qrCode });
    expect(forbidden.status).toBe(403);

    const otherStaffToken = await makeAccessToken({ sub: 11, role: 'staff', cinemaId: otherCinemaId });
    const wrongCinema = await request(app)
      .post('/api/v1/tickets/scan')
      .set('Authorization', `Bearer ${otherStaffToken}`)
      .send({ code: qrCode });
    expect(wrongCinema.status).toBe(404);

    const staffToken = await makeAccessToken({ sub: 12, role: 'staff', cinemaId: showtimeCinemaId });
    const valid = await request(app)
      .post('/api/v1/tickets/scan')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ code: qrCode });
    expect(valid.status).toBe(200);
    expect(valid.headers['cache-control']).toBe('private, no-store');
    expect(valid.body.data.status).toBe('VALID');
    expect(valid.body.data.ticket.checkedIn).toBe(true);

    const managerToken = await makeAccessToken({ sub: 13, role: 'manager', cinemaId: showtimeCinemaId });
    const duplicate = await request(app)
      .post('/api/v1/tickets/scan')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ code: qrCode });
    expect(duplicate.status).toBe(409);
  });

  it('GET /api/v1/tickets/showtimes and attendees enforce cinema scope and return paginated allowlist DTOs', async () => {
    const staffToken = await makeAccessToken({ sub: 12, role: 'staff', cinemaId: showtimeCinemaId });

    const listRes = await request(app)
      .get('/api/v1/tickets/showtimes')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.headers['cache-control']).toBe('private, no-store');
    expect(listRes.body.data.every((s) => s.cinemaId === showtimeCinemaId)).toBe(true);
    expect(listRes.body.meta.page).toBe(1);

    const attRes = await request(app)
      .get(`/api/v1/tickets/showtimes/${showtimeId}/attendees`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.attendees).toHaveLength(2);
    expect(attRes.body.data.showtime.checkedInCount).toBe(1);

    const otherAttRes = await request(app)
      .get(`/api/v1/tickets/showtimes/${otherShowtimeId}/attendees`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(otherAttRes.status).toBe(404);
  });

  it('GET /share/movies/:slug and /share/showtimes/:id render SSR HTML with Open Graph tags', async () => {
    const movieRes = await request(app).get(`/share/movies/${movieSlug}`);
    expect(movieRes.status).toBe(200);
    expect(movieRes.headers['content-type']).toContain('text/html');
    expect(movieRes.text).toContain('property="og:title"');
    expect(movieRes.text).toContain('property="og:image"');
    expect(movieRes.text).toContain('loading="lazy"');

    const stRes = await request(app).get(`/share/showtimes/${showtimeId}`);
    expect(stRes.status).toBe(200);
    expect(stRes.text).toContain('property="og:title"');
    expect(stRes.text).toContain('đ');

    const missingMovie = await request(app).get('/share/movies/phim-khong-ton-tai');
    expect(missingMovie.status).toBe(404);
  });

  it('S2S notification dispatchers sign valid Ed25519 JWTs for verify-email, payment-otp, and e-ticket', async () => {
    const pair = await generateEd25519KeyPair();
    const prevPriv = process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
    const prevUrl = process.env.NOTIFICATION_SERVICE_URL;
    process.env.SERVICE_JWT_PRIVATE_KEY_BASE64 = Buffer.from(pair.privateKeyPem, 'utf8').toString('base64');
    process.env.NOTIFICATION_SERVICE_URL = 'https://cinema-notification.onrender.com';

    const calls = [];
    const mockFetch = vi.fn(async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 202, text: async () => '' };
    });

    try {
      const verifyRes = await dispatchVerificationEmail({
        to: 'user@gmail.com',
        fullName: 'Nguyễn Văn A',
        verifyUrl: 'https://cineviet.vercel.app/login?verifyToken=abc1234567',
        requestId: 'req-s2s-1',
        fetchImpl: mockFetch,
      });
      expect(verifyRes.ok).toBe(true);

      const otpOk = await dispatchPaymentOtpEmail({
        to: 'user@gmail.com',
        bookingCode: 'CNM-ATM001',
        otp: '123456',
        amount: 190000,
        requestId: 'req-s2s-2',
        fetchImpl: mockFetch,
      });
      expect(otpOk).toBe(true);

      const ticketRes = await dispatchTicketEmail({
        booking: {
          status: 'paid',
          customerEmail: 'user@gmail.com',
          customerName: 'Nguyễn Văn A',
          bookingCode: 'CNM-ATM001',
          totalAmount: 190000,
          seats: [{ seatCode: 'A1' }],
          showtime: {
            startTime: '2026-12-25T12:30:00.000Z',
            movie: { title: 'Phim Test' },
            cinema: { name: 'Rạp Q1' },
            room: { name: 'Phòng 1' },
          },
        },
        tickets: [{ qrCode: 'QR-CNM-ATM001-A1' }],
        requestId: 'req-s2s-3',
        fetchImpl: mockFetch,
      });
      expect(ticketRes.ok).toBe(true);

      expect(calls).toHaveLength(3);
      expect(calls[0].url).toBe('https://cinema-notification.onrender.com/api/v1/notifications/verify-email');
      expect(calls[1].url).toBe('https://cinema-notification.onrender.com/api/v1/notifications/payment-otp');
      expect(calls[2].url).toBe('https://cinema-notification.onrender.com/api/v1/notifications/e-ticket');

      for (const call of calls) {
        const authHeader = call.options.headers.get('authorization');
        expect(authHeader).toMatch(/^Bearer /);
        const token = authHeader.slice(7);
        const payload = await verifyServiceToken({
          token,
          publicKeyPem: Buffer.from(pair.publicKeyPem, 'utf8').toString('base64'),
          expectedAudience: 'notification-service',
          requiredScope: 'notifications:send',
        });
        expect(payload.iss).toBe('cinema-api');
        expect(payload.exp - payload.iat).toBeLessThanOrEqual(60);
      }
    } finally {
      if (prevPriv === undefined) delete process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
      else process.env.SERVICE_JWT_PRIVATE_KEY_BASE64 = prevPriv;
      if (prevUrl === undefined) delete process.env.NOTIFICATION_SERVICE_URL;
      else process.env.NOTIFICATION_SERVICE_URL = prevUrl;
    }
  });
});
