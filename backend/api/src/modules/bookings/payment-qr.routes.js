import crypto from 'node:crypto';
import os from 'node:os';
import express from 'express';
import { formatVnd } from '@cinema/shared';
import { fetchWithTimeout, signServiceToken } from '@cinema/shared-s2s';
import { localPaymentSessions } from './bookings.controller.js';
import { dispatchTicketEmail } from '../webhooks/payment-webhook.routes.js';

const paymentOtpStore = new Map();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLanIpv4() {
  const nets = os.networkInterfaces();
  let fallback = null;
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (/wi-?fi|wlan|ethernet/i.test(name)) {
        return addr.address;
      }
      if (!fallback) fallback = addr.address;
    }
  }
  return fallback;
}

export function resolveQrBaseUrl(req) {
  if (process.env.API_PUBLIC_URL) {
    return process.env.API_PUBLIC_URL.replace(/\/$/, '');
  }
  const host = req.get('host') || `localhost:${process.env.PORT || process.env.API_PORT || 4000}`;
  const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  if (isLocalHost) {
    const lanIp = getLanIpv4();
    if (lanIp) {
      const port = host.includes(':') ? host.split(':')[1] : process.env.PORT || process.env.API_PORT || '4000';
      return `http://${lanIp}:${port}`;
    }
  }
  return `${req.protocol}://${host}`;
}

async function fetchSession(sessionId) {
  if (String(sessionId).startsWith('local-')) {
    return localPaymentSessions.get(sessionId) || null;
  }
  const paymentBaseUrl = (
    process.env.PAYMENT_SERVICE_URL || 'http://localhost:4001'
  ).replace(/\/$/, '');
  try {
    const res = await fetch(
      `${paymentBaseUrl}/api/v1/payments/sessions/${encodeURIComponent(sessionId)}`
    );
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return body?.data || null;
  } catch {
    return null;
  }
}

async function confirmSession(store, sessionId, outcome, failureReason) {
  if (String(sessionId).startsWith('local-')) {
    const session = localPaymentSessions.get(sessionId);
    if (!session) return null;
    if (session.status !== 'PENDING') return session;

    const nextStatus = outcome === 'SUCCESS' ? 'SUCCEEDED' : 'FAILED';
    session.status = nextStatus;
    session.failureReason =
      outcome === 'FAILED' ? failureReason || 'Giao dịch chưa hoàn tất' : null;
    session.updatedAt = new Date().toISOString();

    const result = await store.applyPaymentWebhook({
      bookingId: session.bookingId,
      bookingCode: session.bookingCode,
      status: nextStatus,
    });
    if (result && nextStatus === 'SUCCEEDED') {
      await dispatchTicketEmail({
        booking: result.booking,
        tickets: result.tickets,
      });
    }
    return session;
  }

  const paymentBaseUrl = (
    process.env.PAYMENT_SERVICE_URL || 'http://localhost:4001'
  ).replace(/\/$/, '');
  const res = await fetch(
    `${paymentBaseUrl}/api/v1/payments/sessions/${encodeURIComponent(sessionId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        outcome,
        ...(outcome === 'FAILED'
          ? { failureReason: failureReason || 'Giao dịch chưa hoàn tất' }
          : {}),
      }),
    }
  );
  const body = await res.json().catch(() => null);
  return body?.data || null;
}

async function sendOtpEmail({ to, bookingCode, otp, amount, requestId, log }) {
  const privateKey = process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
  const notifUrl = process.env.NOTIFICATION_SERVICE_URL;
  if (!privateKey || !notifUrl) return false;

  try {
    const token = await signServiceToken({
      privateKeyPem: privateKey,
      issuer: 'cinema-api',
      audience: 'notification-service',
      scope: 'notifications:send',
      expiresInSeconds: 60,
    });
    const res = await fetchWithTimeout(`${notifUrl.replace(/\/$/, '')}/api/v1/notifications/payment-otp`, {
      method: 'POST',
      timeoutMs: Number(process.env.S2S_HTTP_TIMEOUT_MS || 5000),
      requestId,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ to, bookingCode, otp, amount }),
    });
    return res.ok;
  } catch (err) {
    log?.warn({ err: err.message, bookingCode }, 'Failed to send payment OTP email');
    return false;
  }
}

function renderMobilePaymentPage({ session, method = 'qr', error = null }) {
  const isEwallet = method === 'ewallet';
  const brandTitle = isEwallet ? 'Ví điện tử MoMo / ZaloPay' : 'CineViet Pay';
  const brandSub = isEwallet ? 'Xác nhận thanh toán ví điện tử' : 'Xác nhận thanh toán qua mã QR';
  const accentColor = isEwallet ? '#ae2070' : '#e11d48';

  const isPending = session?.status === 'PENDING';
  const isSuccess = session?.status === 'SUCCEEDED';
  const isFailed = session?.status === 'FAILED';

  const statusHtml = isSuccess
    ? `<div class="banner ok"><strong>Thanh toán thành công!</strong><p>Cảm ơn bạn đã đặt vé tại CineViet.</p></div>`
    : isFailed
      ? `<div class="banner err"><strong>Thanh toán không thành công</strong><p>Giao dịch đã bị hủy.</p></div>`
      : '';

  const actionsHtml = isPending
    ? `
      <form method="POST" action="/pay-qr/${encodeURIComponent(session.id)}/confirm?method=${encodeURIComponent(method)}" class="actions">
        <button type="submit" name="outcome" value="SUCCESS" class="btn btn-ok">
          Thanh toán thành công
        </button>
        <button type="submit" name="outcome" value="FAILED" class="btn btn-fail">
          Thanh toán thất bại
        </button>
      </form>
    `
    : '';

  const content = error || !session
    ? `<div class="banner err"><strong>Không tìm thấy phiên thanh toán</strong><p>${escapeHtml(error || 'Phiên đã hết hạn hoặc không tồn tại.')}</p></div>`
    : `
      <div class="code-box">
        <span class="label">Mã đơn đặt vé</span>
        <strong class="code">${escapeHtml(session.bookingCode)}</strong>
      </div>
      <div class="details">
        <div class="row"><span>Số tiền</span><strong class="amount">${escapeHtml(formatVnd(session.amount))}</strong></div>
        <div class="row"><span>Email nhận vé</span><span>${escapeHtml(session.customerEmail)}</span></div>
        <div class="row"><span>Trạng thái</span><span class="pill ${escapeHtml(session.status.toLowerCase())}">${escapeHtml(session.status)}</span></div>
      </div>
      ${statusHtml}
      ${actionsHtml}
    `;

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(brandTitle)} - Xác nhận thanh toán</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; padding: 20px; }
    .card { max-width: 420px; margin: 16px auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 10px 25px rgba(15,23,42,.08); border: 1px solid #e2e8f0; }
    .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
    .dot { width: 36px; height: 36px; border-radius: 10px; background: ${accentColor}; color: #fff; display: grid; place-items: center; font-weight: 800; }
    h1 { font-size: 18px; margin: 0; }
    .sub { font-size: 12px; color: #64748b; margin: 2px 0 0; }
    .code-box { background: #0f172a; color: #fff; border-radius: 12px; padding: 14px; text-align: center; margin-bottom: 16px; }
    .code-box .label { display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: .08em; }
    .code-box .code { font-size: 24px; letter-spacing: .1em; color: #fcd34d; }
    .details { border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 16px; font-size: 14px; }
    .row { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid #f1f5f9; }
    .row:last-child { border-bottom: 0; }
    .amount { color: ${accentColor}; font-size: 18px; }
    .pill { padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #f1f5f9; }
    .pill.pending { background: #fef3c7; color: #92400e; }
    .pill.succeeded { background: #dcfce7; color: #166534; }
    .pill.failed { background: #fee2e2; color: #991b1b; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    .btn { width: 100%; border: 0; border-radius: 12px; padding: 14px 16px; font-size: 16px; font-weight: 700; cursor: pointer; }
    .btn-ok { background: #16a34a; color: #fff; }
    .btn-fail { background: #dc2626; color: #fff; }
    .banner { border-radius: 12px; padding: 14px; font-size: 14px; margin-bottom: 12px; }
    .banner p { margin: 6px 0 0; font-size: 13px; }
    .banner.ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .banner.err { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <div class="dot">${isEwallet ? 'M' : 'CV'}</div>
      <div>
        <h1>${escapeHtml(brandTitle)}</h1>
        <p class="sub">${escapeHtml(brandSub)}</p>
      </div>
    </div>
    ${content}
  </div>
</body>
</html>`;
}

export function createPaymentQrRouter(store) {
  const router = express.Router();

  router.get('/api/v1/payments/qr-url/:sessionId', (req, res) => {
    const baseUrl = resolveQrBaseUrl(req);
    const sessionId = String(req.params.sessionId || '');
    const method = req.query.method === 'ewallet' ? 'ewallet' : 'qr';
    res.json({
      data: {
        qrUrl: `${baseUrl}/pay-qr/${encodeURIComponent(sessionId)}?method=${method}`,
      },
    });
  });

  router.post('/api/v1/payments/otp/:sessionId/request', async (req, res) => {
    const sessionId = String(req.params.sessionId || '');
    const session = await fetchSession(sessionId);
    if (!session) {
      return res.status(404).json({ detail: 'Không tìm thấy phiên thanh toán' });
    }
    if (session.status !== 'PENDING') {
      return res.status(409).json({ detail: 'Phiên thanh toán không còn ở trạng thái chờ' });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = Date.now() + 3 * 60_000;
    paymentOtpStore.set(sessionId, { otp, expiresAt, attempts: 0 });

    const sent = await sendOtpEmail({
      to: session.customerEmail,
      bookingCode: session.bookingCode,
      otp,
      amount: session.amount,
      requestId: req.id,
      log: req.log,
    });

    if (!sent) {
      return res.status(503).json({
        detail: 'Không gửi được email OTP. Vui lòng kiểm tra dịch vụ thông báo và thử lại.',
      });
    }

    return res.json({
      data: {
        sent: true,
        to: session.customerEmail,
        expiresAt: new Date(expiresAt).toISOString(),
      },
    });
  });

  router.post('/api/v1/payments/otp/:sessionId/verify', async (req, res) => {
    const sessionId = String(req.params.sessionId || '');
    const submittedOtp = String(req.body?.otp || '').trim();
    const record = paymentOtpStore.get(sessionId);

    if (!record) {
      return res.status(400).json({ detail: 'Vui lòng bấm gửi mã OTP trước khi xác thực.' });
    }
    if (Date.now() > record.expiresAt) {
      paymentOtpStore.delete(sessionId);
      return res.status(400).json({ detail: 'Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.' });
    }
    if (record.attempts >= 5) {
      paymentOtpStore.delete(sessionId);
      return res.status(429).json({ detail: 'Nhập sai OTP quá số lần cho phép. Vui lòng yêu cầu mã mới.' });
    }

    record.attempts += 1;
    const expectedBuf = Buffer.from(record.otp);
    const actualBuf = Buffer.from(submittedOtp);
    const matched =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!matched) {
      return res.status(400).json({ detail: 'Mã OTP không chính xác. Vui lòng kiểm tra lại.' });
    }

    paymentOtpStore.delete(sessionId);
    const updated = await confirmSession(store, sessionId, 'SUCCESS', null);
    if (!updated) {
      return res.status(404).json({ detail: 'Không tìm thấy phiên thanh toán' });
    }
    return res.json({ data: updated });
  });

  router.get('/pay-qr/:sessionId', async (req, res) => {
    const session = await fetchSession(req.params.sessionId);
    const method = req.query.method === 'ewallet' ? 'ewallet' : 'qr';
    res
      .status(session ? 200 : 404)
      .setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'"
      )
      .type('html')
      .send(renderMobilePaymentPage({ session, method }));
  });

  router.post(
    '/pay-qr/:sessionId/confirm',
    express.urlencoded({ extended: false }),
    async (req, res) => {
      const outcome = req.body?.outcome === 'FAILED' ? 'FAILED' : 'SUCCESS';
      const method = req.query.method === 'ewallet' ? 'ewallet' : 'qr';
      const updated = await confirmSession(
        store,
        req.params.sessionId,
        outcome,
        req.body?.failureReason
      );
      res
        .status(updated ? 200 : 404)
        .setHeader(
          'Content-Security-Policy',
          "default-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'"
        )
        .type('html')
        .send(renderMobilePaymentPage({ session: updated, method }));
    }
  );

  return router;
}
