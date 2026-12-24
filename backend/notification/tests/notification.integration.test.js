import { describe, it, expect, beforeAll, vi } from 'vitest';
import request from 'supertest';
import {
  generateEd25519KeyPair,
  signServiceToken
} from '@cinema/shared-s2s';
import { createNotificationApp } from '../src/app.js';
import { loadNotificationEnv } from '../src/env.js';
import { buildMailTransportOptions } from '../src/mailer.js';

let keyPair;
let publicKeyBase64;
let app;
let sentEmails = [];

beforeAll(async () => {
  keyPair = await generateEd25519KeyPair();
  publicKeyBase64 = Buffer.from(keyPair.publicKeyPem, 'utf8').toString('base64');

  const mockTransporter = {
    sendMail: vi.fn(async (mailOptions) => {
      sentEmails.push(mailOptions);
      return { messageId: `msg_${sentEmails.length}` };
    })
  };

  app = createNotificationApp({
    env: {
      NODE_ENV: 'test',
      PORT: 4002,
      CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
      SERVICE_JWT_PUBLIC_KEY_BASE64: publicKeyBase64,
      SMTP_FROM: 'Cinema Ticket Booking <no-reply@cinema.local>'
    },
    transporter: mockTransporter
  });
});

async function makeToken({ audience = 'notification-service', scope = 'notifications:send' } = {}) {
  return signServiceToken({
    privateKeyPem: keyPair.privateKeyPem,
    issuer: 'cinema-api',
    audience,
    scope,
    expiresInSeconds: 60
  });
}

describe('Notification Service integration tests', () => {
  it('GET /health returns 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('notification');
  });

  it('POST /api/v1/notifications/verify-email sends escaped HTML with valid Ed25519 token', async () => {
    sentEmails = [];
    const token = await makeToken();
    const res = await request(app)
      .post('/api/v1/notifications/verify-email')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'user@cinema.local',
        fullName: '<script>alert("xss")</script>Nguyễn An',
        verifyUrl: 'https://cinema.local/verify?code=123'
      });

    expect(res.status).toBe(202);
    expect(res.body.data.accepted).toBe(true);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].html).not.toContain('<script>');
    expect(sentEmails[0].html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('POST /api/v1/notifications/verify-email rejects missing token (401), wrong aud (401), wrong scope (403), and bad payload (400)', async () => {
    const noToken = await request(app)
      .post('/api/v1/notifications/verify-email')
      .send({ to: 'a@b.vn', fullName: 'A', verifyUrl: 'https://cinema.local/v' });
    expect(noToken.status).toBe(401);

    const wrongAudToken = await makeToken({ audience: 'payment-service' });
    const wrongAudRes = await request(app)
      .post('/api/v1/notifications/verify-email')
      .set('Authorization', `Bearer ${wrongAudToken}`)
      .send({ to: 'a@b.vn', fullName: 'A', verifyUrl: 'https://cinema.local/v' });
    expect(wrongAudRes.status).toBe(401);

    const wrongScopeToken = await makeToken({ scope: 'payments:write' });
    const wrongScopeRes = await request(app)
      .post('/api/v1/notifications/verify-email')
      .set('Authorization', `Bearer ${wrongScopeToken}`)
      .send({ to: 'a@b.vn', fullName: 'A', verifyUrl: 'https://cinema.local/v' });
    expect(wrongScopeRes.status).toBe(403);

    const validToken = await makeToken();
    const badPayloadRes = await request(app)
      .post('/api/v1/notifications/verify-email')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ to: 'invalid-email', fullName: '', verifyUrl: 'javascript:alert(1)' });
    expect(badPayloadRes.status).toBe(400);
  });

  it('POST /api/v1/notifications/e-ticket embeds QR image, formats Vietnam currency, and escapes XSS', async () => {
    sentEmails = [];
    const token = await makeToken();
    const res = await request(app)
      .post('/api/v1/notifications/e-ticket')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'guest@cinema.local',
        customerName: '<img src=x onerror=alert(1)>',
        bookingCode: 'CNM-2026A1',
        movieTitle: 'Hành Trình <Ánh Sáng>',
        cinemaName: 'Rạp Quận 1',
        roomName: 'Phòng 01',
        showtimeStart: '2026-12-20T12:30:00.000Z',
        seats: ['A1', 'A2'],
        totalAmount: 190000,
        qrPayload: 'QR-CNM-2026A1-A1'
      });

    expect(res.status).toBe(202);
    expect(sentEmails).toHaveLength(1);
    const html = sentEmails[0].html;
    expect(html).toContain('data:image/png;base64,');
    expect(html).toContain('190.000 đ');
    expect(html).toContain('20/12/2026, 19:30');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(sentEmails[0].attachments).toHaveLength(1);
    expect(sentEmails[0].attachments[0].filename).toBe('ticket-CNM-2026A1.png');
  });

  it('POST /api/v1/notifications/payment-otp sends escaped OTP HTML and validates 6 digit OTP', async () => {
    sentEmails = [];
    const token = await makeToken();
    const okRes = await request(app)
      .post('/api/v1/notifications/payment-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'buyer@gmail.com',
        bookingCode: 'CNM-OTP1<script>',
        otp: '654321',
        amount: 190000
      });
    expect(okRes.status).toBe(202);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].html).toContain('654321');
    expect(sentEmails[0].html).toContain('190.000 đ');
    expect(sentEmails[0].html).not.toContain('<script>');

    const badOtp = await request(app)
      .post('/api/v1/notifications/payment-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'buyer@gmail.com',
        bookingCode: 'CNM-OTP1',
        otp: '12345',
        amount: 190000
      });
    expect(badOtp.status).toBe(400);
  });

  it('POST /api/v1/notifications/booking-cancelled sends escaped HTML cancellation email and validates payload', async () => {
    sentEmails = [];
    const token = await makeToken();
    const okRes = await request(app)
      .post('/api/v1/notifications/booking-cancelled')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'guest@cinema.local',
        customerName: '<b>Bình</b>',
        bookingCode: 'CNM-2026B2',
        movieTitle: 'Hành Trình Ánh Sáng',
        cinemaName: 'Rạp Quận 1',
        showtimeStart: '2026-12-20T12:30:00.000Z',
        refundAmount: 95000,
        reason: 'Đổi lịch <script>x</script>'
      });
    expect(okRes.status).toBe(202);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].html).toContain('95.000 đ');
    expect(sentEmails[0].html).not.toContain('<script>');
    expect(sentEmails[0].html).toContain('&lt;script&gt;x&lt;/script&gt;');

    const badRes = await request(app)
      .post('/api/v1/notifications/booking-cancelled')
      .set('Authorization', `Bearer ${token}`)
      .send({ to: 'bad', bookingCode: '1' });
    expect(badRes.status).toBe(400);
  });

  it('POST /api/v1/notifications/ticket-email returns 400 on invalid payload', async () => {
    const token = await makeToken();
    const res = await request(app)
      .post('/api/v1/notifications/ticket-email')
      .set('Authorization', `Bearer ${token}`)
      .send({
        to: 'guest@cinema.local',
        customerName: 'A',
        bookingCode: 'CNM-2026A1',
        seats: []
      });
    expect(res.status).toBe(400);
  });

  it('loadNotificationEnv parses repo-nhom env vars including SERVICE_JWT_PUBLIC_KEY_BASE64 and SMTP_SECURE', () => {
    const parsedFalse = loadNotificationEnv({
      SERVICE_JWT_PUBLIC_KEY_BASE64: publicKeyBase64,
      SMTP_SECURE: 'false'
    });
    expect(parsedFalse.SMTP_SECURE).toBe(false);

    const parsedTrue = loadNotificationEnv({
      SERVICE_JWT_PUBLIC_KEY_BASE64: publicKeyBase64,
      SMTP_SECURE: 'true'
    });
    expect(parsedTrue.SMTP_SECURE).toBe(true);

    expect(() => loadNotificationEnv({})).toThrow();
  });

  it('buildMailTransportOptions configures both local Mailpit and Gmail SMTP 587 safely', () => {
    const mailpitOpts = buildMailTransportOptions(
      loadNotificationEnv({
        SERVICE_JWT_PUBLIC_KEY_BASE64: publicKeyBase64,
        SMTP_HOST: 'mailpit',
        SMTP_PORT: '1025',
        SMTP_SECURE: 'false'
      })
    );
    expect(mailpitOpts.host).toBe('mailpit');
    expect(mailpitOpts.port).toBe(1025);
    expect(mailpitOpts.secure).toBe(false);
    expect(mailpitOpts.auth).toBeUndefined();
    expect(mailpitOpts.requireTLS).toBeUndefined();
    expect(mailpitOpts.family).toBe(4);
    expect(mailpitOpts.connectionTimeout).toBe(15000);

    const gmailOpts = buildMailTransportOptions(
      loadNotificationEnv({
        SERVICE_JWT_PUBLIC_KEY_BASE64: publicKeyBase64,
        SMTP_HOST: ' smtp.gmail.com ',
        SMTP_PORT: '587',
        SMTP_SECURE: 'false',
        SMTP_USER: ' demo@gmail.com ',
        SMTP_PASS: ' app-pass-value '
      })
    );
    expect(gmailOpts.host).toBe('smtp.gmail.com');
    expect(gmailOpts.port).toBe(587);
    expect(gmailOpts.secure).toBe(false);
    expect(gmailOpts.requireTLS).toBe(true);
    expect(gmailOpts.family).toBe(4);
    expect(gmailOpts.auth).toEqual({ user: 'demo@gmail.com', pass: 'app-pass-value' });
    expect(gmailOpts.greetingTimeout).toBe(15000);
    expect(gmailOpts.socketTimeout).toBe(20000);
  });
});
