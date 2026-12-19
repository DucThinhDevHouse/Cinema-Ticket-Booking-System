import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';

const TEST_JWT_SECRET = 'super-secret-test-jwt-key-at-least-32-bytes-long';

async function signCustomerJwt({ sub = '42', email = 'customer@cinema.local', role = 'customer' } = {}) {
  return new SignJWT({ email, fullName: 'Nguyễn Minh Quân', phone: '0901234567', role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer('cinema-api')
    .setAudience('cinema-web')
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode(TEST_JWT_SECRET));
}

describe('Core Cinema API — Person 2 Booking & Catalog Integration', () => {
  let app;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = TEST_JWT_SECRET;
    process.env.JWT_ISSUER = 'cinema-api';
    process.env.JWT_AUDIENCE = 'cinema-web';
    app = createApp({ useMemory: true });
  });

  describe('System & OpenAPI', () => {
    it('returns health status and serves OpenAPI 3.1 JSON spec', async () => {
      const health = await request(app).get('/health').expect(200);
      expect(health.body.status).toBe('ok');
      expect(health.headers['x-request-id']).toBeTruthy();

      const spec = await request(app).get('/docs/openapi.json').expect(200);
      expect(spec.body.openapi).toBe('3.1.0');
      expect(spec.body.paths['/api/v1/bookings']).toBeTruthy();
    });

    it('returns 404 Problem Details for unknown routes and 400 for malformed JSON', async () => {
      const notFoundRes = await request(app)
        .get('/api/v1/unknown-endpoint')
        .expect('Content-Type', /problem\+json/)
        .expect(404);
      expect(notFoundRes.body.status).toBe(404);
      expect(notFoundRes.body.requestId).toBeTruthy();

      const badJsonRes = await request(app)
        .post('/api/v1/bookings')
        .set('Content-Type', 'application/json')
        .send('{bad-json')
        .expect('Content-Type', /problem\+json/)
        .expect(400);
      expect(badJsonRes.body.status).toBe(400);
    });
  });

  describe('Movies, Genres & Cinemas Catalog', () => {
    it('lists movies with pagination, filters, and safe handling of SQL injection strings', async () => {
      const res = await request(app)
        .get('/api/v1/movies?status=now_showing&format=IMAX&page=1&pageSize=5')
        .expect(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.meta.page).toBe(1);
      expect(res.body.data.every((m) => m.formats.includes('IMAX'))).toBe(true);

      const sqli = await request(app)
        .get('/api/v1/movies')
        .query({ q: "' OR 1=1 --" })
        .expect(200);
      expect(sqli.body.data).toEqual([]);
    });

    it('rejects invalid movie query parameters with 400 Problem Details', async () => {
      const res = await request(app)
        .get('/api/v1/movies?pageSize=500&sort=password_hash')
        .expect('Content-Type', /problem\+json/)
        .expect(400);
      expect(res.body.errors).toBeTruthy();
    });

    it('returns autocomplete suggestions and rejects blank q', async () => {
      const ok = await request(app)
        .get('/api/v1/movies/autocomplete?q=H%C3%A0nh&limit=5')
        .expect(200);
      expect(ok.body.data.length).toBeGreaterThan(0);
      expect(ok.body.data[0].slug).toBe('hanh-tinh-cat-phan-hai');

      await request(app)
        .get('/api/v1/movies/autocomplete?q=')
        .expect('Content-Type', /problem\+json/)
        .expect(400);
    });

    it('returns movie detail with showtimes, 404 on unknown slug, plus genres & cinemas', async () => {
      const detail = await request(app)
        .get('/api/v1/movies/hanh-tinh-cat-phan-hai')
        .expect(200);
      expect(detail.body.data.genres.length).toBeGreaterThan(0);
      expect(detail.body.data.showtimes.length).toBeGreaterThan(0);

      await request(app)
        .get('/api/v1/movies/khong-ton-tai')
        .expect('Content-Type', /problem\+json/)
        .expect(404);

      const genres = await request(app).get('/api/v1/genres').expect(200);
      expect(genres.body.data.length).toBeGreaterThan(0);

      const cinemas = await request(app).get('/api/v1/cinemas').expect(200);
      expect(cinemas.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('Showtimes, Seat Sync & Seat Holds', () => {
    it('filters showtimes and fetches showtime detail & live seat map', async () => {
      const list = await request(app)
        .get('/api/v1/showtimes?movieId=1&format=IMAX')
        .expect(200);
      expect(list.body.data.length).toBeGreaterThan(0);

      const detail = await request(app).get('/api/v1/showtimes/1').expect(200);
      expect(detail.body.data.id).toBe(1);

      await request(app).get('/api/v1/showtimes/99999').expect(404);

      const seatsRes = await request(app).get('/api/v1/showtimes/1/seats').expect(200);
      expect(seatsRes.headers['cache-control']).toContain('no-store');
      expect(seatsRes.body.data.seats.length).toBeGreaterThan(50);
    });

    it('holds seats, blocks orphan seat & concurrent hold conflicts, then releases hold', async () => {
      const seatsRes = await request(app).get('/api/v1/showtimes/1/seats').expect(200);
      const rowA = seatsRes.body.data.seats.filter((s) => s.rowLabel === 'A');

      // Orphan seat A1 left alone -> 422
      await request(app)
        .post('/api/v1/showtimes/1/seat-holds')
        .send({ seatIds: [rowA[1].id] })
        .expect('Content-Type', /problem\+json/)
        .expect(422);

      // Valid hold A1 + A2 -> 201
      const hold = await request(app)
        .post('/api/v1/showtimes/1/seat-holds')
        .send({ seatIds: [rowA[0].id, rowA[1].id] })
        .expect(201);
      const { holdToken } = hold.body.data;
      expect(holdToken).toBeTruthy();

      // Another customer trying to hold A2 -> 409 Conflict
      await request(app)
        .post('/api/v1/showtimes/1/seat-holds')
        .send({ seatIds: [rowA[1].id, rowA[2].id] })
        .expect('Content-Type', /problem\+json/)
        .expect(409);

      // Polling with own holdToken marks heldByMe = true
      const synced = await request(app)
        .get('/api/v1/showtimes/1/seats')
        .set('X-Hold-Token', holdToken)
        .expect(200);
      const a1 = synced.body.data.seats.find((s) => s.id === rowA[0].id);
      expect(a1.status).toBe('held');
      expect(a1.heldByMe).toBe(true);

      // Release hold -> 200
      const released = await request(app)
        .delete('/api/v1/showtimes/1/seat-holds')
        .send({ holdToken })
        .expect(200);
      expect(released.body.data.releasedCount).toBe(2);
    });
  });

  describe('Pricing & Concessions', () => {
    it('lists concessions and computes itemized server-side pricing', async () => {
      const cons = await request(app).get('/api/v1/concessions').expect(200);
      expect(cons.body.data.length).toBeGreaterThan(0);

      const seatsRes = await request(app).get('/api/v1/showtimes/1/seats').expect(200);
      const firstTwo = seatsRes.body.data.seats.slice(0, 2);

      const calc = await request(app)
        .post('/api/v1/pricing/calculate')
        .send({
          showtimeId: 1,
          seatIds: firstTwo.map((s) => s.id),
          concessions: [{ concessionId: cons.body.data[0].id, quantity: 2 }],
        })
        .expect(200);

      expect(calc.body.data.currency).toBe('VND');
      expect(calc.body.data.totalAmount).toBe(
        calc.body.data.seatsSubtotal + calc.body.data.concessionsSubtotal
      );

      // Non-existent concession -> 422
      await request(app)
        .post('/api/v1/pricing/calculate')
        .send({
          showtimeId: 1,
          seatIds: [firstTwo[0].id],
          concessions: [{ concessionId: 9999, quantity: 1 }],
        })
        .expect(422);
    });
  });

  describe('Bookings (Guest & Customer), Idempotency, Lookup & Cancellation', () => {
    it('completes Guest checkout, enforces Idempotency-Key, masks lookup PII, and cancels within policy', async () => {
      const seatsRes = await request(app).get('/api/v1/showtimes/1/seats').expect(200);
      const rowA = seatsRes.body.data.seats.filter((s) => s.rowLabel === 'A');

      const payload = {
        showtimeId: 1,
        seatIds: [rowA[0].id, rowA[1].id],
        concessions: [{ concessionId: 1, quantity: 1 }],
        customerInfo: {
          fullName: 'Lê Hoàng Nam',
          email: 'nam.le@example.com',
          phone: '0909123456',
        },
      };

      const idemKey = 'idem-guest-booking-001';
      const created = await request(app)
        .post('/api/v1/bookings')
        .set('Idempotency-Key', idemKey)
        .send(payload)
        .expect(201);

      const bookingCode = created.body.data.bookingCode;
      expect(bookingCode).toMatch(/^CNM-/);
      expect(created.body.data.isGuest).toBe(true);
      expect(created.headers.location).toBe(`/api/v1/bookings/${bookingCode}`);

      // Replay with same Idempotency-Key returns same booking without creating a second one
      const replayed = await request(app)
        .post('/api/v1/bookings')
        .set('Idempotency-Key', idemKey)
        .send(payload)
        .expect(201);
      expect(replayed.body.data.bookingCode).toBe(bookingCode);
      expect(replayed.headers['x-idempotent-replayed']).toBe('true');

      // Same Idempotency-Key with different payload -> 422
      await request(app)
        .post('/api/v1/bookings')
        .set('Idempotency-Key', idemKey)
        .send({ ...payload, concessions: [] })
        .expect(422);

      // Trying to book already booked seat -> 409 Conflict
      await request(app)
        .post('/api/v1/bookings')
        .send(payload)
        .expect(409);

      // Guest lookup masks email & phone
      const lookup = await request(app)
        .get(`/api/v1/bookings/lookup?code=${bookingCode}&contact=nam.le@example.com`)
        .expect(200);
      expect(lookup.headers['cache-control']).toContain('no-store');
      expect(lookup.body.data.customerEmail).toBe('na***@example.com');
      expect(lookup.body.data.customerPhone).toBe('090****456');

      // Wrong contact on lookup -> 404 (no existence leak)
      await request(app)
        .get(`/api/v1/bookings/lookup?code=${bookingCode}&contact=other@example.com`)
        .expect(404);

      // Cancel booking -> 200 and releases seats
      const cancelled = await request(app)
        .post(`/api/v1/bookings/${bookingCode}/cancel`)
        .send({ contact: 'nam.le@example.com', reason: 'Đổi lịch' })
        .expect(200);
      expect(cancelled.body.data.booking.status).toBe('cancelled');

      // Cancelling again -> 409 Conflict
      await request(app)
        .post(`/api/v1/bookings/${bookingCode}/cancel`)
        .send({ contact: 'nam.le@example.com' })
        .expect(409);

      // Released seat A1 is available again
      const afterCancelSeats = await request(app).get('/api/v1/showtimes/1/seats').expect(200);
      const a1 = afterCancelSeats.body.data.seats.find((s) => s.id === rowA[0].id);
      expect(a1.status).toBe('available');
    });

    it('supports authenticated Customer checkout, /bookings/my, and blocks IDOR on /bookings/:code', async () => {
      // Unauthenticated /bookings/my -> 401
      await request(app).get('/api/v1/bookings/my').expect(401);

      const tokenUser1 = await signCustomerJwt({ sub: '42', email: 'u1@cinema.local' });
      const tokenUser2 = await signCustomerJwt({ sub: '99', email: 'u2@cinema.local' });

      const seatsRes = await request(app).get('/api/v1/showtimes/2/seats').expect(200);
      const rowB = seatsRes.body.data.seats.filter((s) => s.rowLabel === 'B');

      const created = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${tokenUser1}`)
        .send({
          showtimeId: 2,
          seatIds: [rowB[0].id, rowB[1].id],
          concessions: [],
          customerInfo: {
            fullName: 'Nguyễn Minh Quân',
            email: 'u1@cinema.local',
            phone: '0901234567',
          },
        })
        .expect(201);

      expect(created.body.data.isGuest).toBe(false);
      const code = created.body.data.bookingCode;

      // Owner sees booking in /bookings/my and /bookings/:code
      const myList = await request(app)
        .get('/api/v1/bookings/my')
        .set('Authorization', `Bearer ${tokenUser1}`)
        .expect(200);
      expect(myList.body.data).toHaveLength(1);

      await request(app)
        .get(`/api/v1/bookings/${code}`)
        .set('Authorization', `Bearer ${tokenUser1}`)
        .expect(200);

      // Another customer trying to access owner's booking -> 404 (IDOR protection)
      await request(app)
        .get(`/api/v1/bookings/${code}`)
        .set('Authorization', `Bearer ${tokenUser2}`)
        .expect(404);

      // Invalid JWT -> 401
      await request(app)
        .get('/api/v1/bookings/my')
        .set('Authorization', 'Bearer tampered.jwt.token')
        .expect(401);
    });

    it('rejects cancelling a booking less than 2 hours before showtime with 409', async () => {
      const seatsRes = await request(app).get('/api/v1/showtimes/4/seats').expect(200);
      const rowA = seatsRes.body.data.seats.filter((s) => s.rowLabel === 'A');

      const created = await request(app)
        .post('/api/v1/bookings')
        .send({
          showtimeId: 4,
          seatIds: [rowA[0].id],
          concessions: [],
          customerInfo: {
            fullName: 'Phạm Thu Hà',
            email: 'ha@example.com',
            phone: '0987654321',
          },
        })
        .expect(201);

      // Move showtime 4 to 30 minutes from now to test <2h policy
      const st = app.locals.store._state.showtimes.find((s) => s.id === 4);
      st.startTime = new Date(Date.now() + 30 * 60_000).toISOString();

      const res = await request(app)
        .post(`/api/v1/bookings/${created.body.data.bookingCode}/cancel`)
        .send({ contact: 'ha@example.com' })
        .expect('Content-Type', /problem\+json/)
        .expect(409);
      expect(res.body.detail).toContain('2 tiếng');
    });
  });
});
