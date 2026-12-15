import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

function extractCookie(setCookieHeader, name) {
  const arr = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader].filter(Boolean);
  const found = arr.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0] : null;
}

describe('Auth, RBAC, IDOR, CSRF & Admin CRUD (integration)', () => {
  let app;

  beforeEach(() => {
    app = createApp({ useMemory: true });
  });

  async function loginAs(email, password) {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return {
      accessToken: res.body.data.accessToken,
      user: res.body.data.user,
      cookie: extractCookie(res.headers['set-cookie'], 'cinema_refresh_token'),
    };
  }

  it('registers, verifies email, logs in, reads/updates profile with no-store header', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      email: 'newuser@cinema.vn',
      password: 'Password@123',
      fullName: 'Trần Minh Khang',
      phone: '0909888777',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(reg.body.data.verificationToken).toBeTruthy();

    const ver = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: reg.body.data.verificationToken });
    expect(ver.status).toBe(200);
    expect(ver.body.data.user.isVerified).toBe(true);

    const { accessToken } = await loginAs('newuser@cinema.vn', 'Password@123');
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.headers['cache-control']).toBe('no-store');
    expect(me.body.data.email).toBe('newuser@cinema.vn');
    expect(me.body.data.passwordHash).toBeUndefined();

    const patched = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ fullName: 'Trần Minh Khang Updated' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.fullName).toBe('Trần Minh Khang Updated');
  });

  it('rotates refresh token and revokes entire family on reuse detection', async () => {
    const { cookie: cookie1 } = await loginAs('customer@cinema.vn', 'Customer@123');
    expect(cookie1).toBeTruthy();

    // First refresh -> succeeds and issues cookie2
    const r1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [cookie1]);
    expect(r1.status).toBe(200);
    const cookie2 = extractCookie(r1.headers['set-cookie'], 'cinema_refresh_token');
    expect(cookie2).toBeTruthy();
    expect(cookie2).not.toBe(cookie1);

    // Reusing old cookie1 -> 401 and revokes family!
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [cookie1]);
    expect(reuse.status).toBe(401);

    // Now even cookie2 in the same family must be rejected with 401
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [cookie2]);
    expect(afterRevoke.status).toBe(401);
  });

  it('rejects CSRF cross-origin requests to /auth/refresh with 403', async () => {
    const { cookie } = await loginAs('customer@cinema.vn', 'Customer@123');
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://attacker.example')
      .set('Cookie', [cookie]);
    expect(res.status).toBe(403);
  });

  it('enforces RBAC & IDOR: customer blocked from admin, manager scoped to own cinema', async () => {
    const customer = await loginAs('customer@cinema.vn', 'Customer@123');
    const manager = await loginAs('manager@cinema.vn', 'Manager@123');
    const admin = await loginAs('admin@cinema.vn', 'Admin@123');

    // Customer calling admin endpoint -> 403
    const custCreateCinema = await request(app)
      .post('/api/v1/cinemas')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ name: 'Hack Cinema', address: '123 Hack St' });
    expect(custCreateCinema.status).toBe(403);

    // Admin creates cinema 2 & room in cinema 2
    const c2 = await request(app)
      .post('/api/v1/cinemas')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ name: 'CineViet Thủ Đức', address: '240 Võ Văn Ngân', city: 'TP. Hồ Chí Minh' });
    expect(c2.status).toBe(201);
    const cinema2Id = c2.body.data.id;

    // Manager (cinema 1) trying to create room in cinema 2 -> 403 (IDOR blocked)
    const mgrCrossCinema = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({ cinemaId: cinema2Id, name: 'Phòng Trộm', format: '2D', totalRows: 4, totalCols: 6 });
    expect(mgrCrossCinema.status).toBe(403);

    // Manager creating room in own cinema (cinema 1) -> 201
    const mgrOwnCinema = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({
        cinemaId: manager.user.cinemaId,
        name: 'Phòng Manager 1',
        format: '2D',
        totalRows: 4,
        totalCols: 6,
      });
    expect(mgrOwnCinema.status).toBe(201);
    expect(mgrOwnCinema.body.data.seats.length).toBe(24);
  });

  it('allows Admin CRUD on movies, pricing, concessions, users, and reports', async () => {
    const admin = await loginAs('admin@cinema.vn', 'Admin@123');
    const auth = { Authorization: `Bearer ${admin.accessToken}` };

    const movieRes = await request(app)
      .post('/api/v1/movies')
      .set(auth)
      .send({
        title: 'Phim Test Admin',
        synopsis: 'Nội dung phim thử nghiệm đủ dài hơn mười ký tự.',
        durationMinutes: 115,
        releaseDate: '2026-12-25',
        ageRating: 'T13',
        posterUrl: 'https://placehold.co/400x600/png',
        formats: ['2D'],
      });
    expect(movieRes.status).toBe(201);

    const ruleRes = await request(app)
      .post('/api/v1/price-rules')
      .set(auth)
      .send({ name: 'Giá IMAX VIP', seatType: 'vip', format: 'IMAX', basePrice: 180000 });
    expect(ruleRes.status).toBe(201);

    const comboRes = await request(app)
      .post('/api/v1/concessions')
      .set(auth)
      .send({ name: 'Combo Đôi', description: '1 bắp lớn + 2 nước lớn', price: 119000 });
    expect(comboRes.status).toBe(201);

    const usersRes = await request(app).get('/api/v1/users').set(auth);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.length).toBeGreaterThanOrEqual(4);
    expect(usersRes.body.data[0].passwordHash).toBeUndefined();

    const reportRes = await request(app).get('/api/v1/reports/summary').set(auth);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.overview).toHaveProperty('totalRevenue');
    expect(reportRes.body.data.overview).toHaveProperty('occupancyRate');
  });
});
