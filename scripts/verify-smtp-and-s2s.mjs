import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signServiceToken, fetchWithTimeout } from '../packages/shared-s2s/src/index.js';
import { loadNotificationEnv } from '../backend/notification/src/env.js';
import { buildMailTransportOptions, createMailTransport } from '../backend/notification/src/mailer.js';
import { createNotificationApp } from '../backend/notification/src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnv(path.join(rootDir, '.env'));

const args = process.argv.slice(2);
const toArg = args.find((a) => a.startsWith('--to='))?.slice(5) || process.env.TEST_EMAIL_TO || '';
const skipSmtp = args.includes('--skip-smtp');

const env = loadNotificationEnv(process.env);
const transportOptions = buildMailTransportOptions(env);
const transporter = createMailTransport(env);

console.log('SMTP config:', {
  host: transportOptions.host,
  port: transportOptions.port,
  secure: transportOptions.secure,
  requireTLS: Boolean(transportOptions.requireTLS),
  family: transportOptions.family,
  authEnabled: Boolean(transportOptions.auth)
});

if (!skipSmtp) {
  console.log('1) Verifying SMTP connection...');
  await transporter.verify();
  console.log('PASS transporter.verify() succeeded');

  if (toArg) {
    console.log(`2) Sending direct test email to ${toArg}...`);
    const info = await transporter.sendMail({
      from: env.SMTP_FROM,
      to: toArg,
      subject: '[CineViet] Kiểm tra SMTP Gmail thành công',
      html: '<p>Kết nối Gmail SMTP cổng 587 hoạt động bình thường.</p>'
    });
    console.log('PASS Direct email sent, messageId:', info.messageId);
  }
}

const privateKey = process.env.SERVICE_JWT_PRIVATE_KEY_BASE64;
if (!privateKey) {
  console.error('FAIL Missing SERVICE_JWT_PRIVATE_KEY_BASE64 in .env');
  process.exit(1);
}

console.log('3) Testing Ed25519 S2S request (cinema-api -> cinema-notification)...');
const token = await signServiceToken({
  privateKeyPem: privateKey,
  issuer: 'cinema-api',
  audience: 'notification-service',
  scope: 'notifications:send',
  expiresInSeconds: 60
});

let server = null;
let targetBaseUrl = (process.env.NOTIFICATION_SERVICE_URL || '').replace(/\/$/, '');
const useRemote = args.includes('--remote') && Boolean(targetBaseUrl);

if (!useRemote) {
  const effectiveTransporter = !skipSmtp && toArg
    ? transporter
    : { sendMail: async () => ({ messageId: 'dry-run-local-s2s' }) };
  const app = createNotificationApp({ env, transporter: effectiveTransporter });
  server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  targetBaseUrl = `http://127.0.0.1:${addr.port}`;
}

try {
  const recipient = toArg || env.SMTP_USER || 'test@example.com';
  const res = await fetchWithTimeout(`${targetBaseUrl}/api/v1/notifications/payment-otp`, {
    method: 'POST',
    timeoutMs: 15000,
    requestId: 'local-s2s-verify-1',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      to: recipient,
      bookingCode: 'CNM-TEST01',
      otp: '123456',
      amount: 95000
    })
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('FAIL S2S request returned', res.status, body);
    process.exit(1);
  }
  console.log('PASS S2S request succeeded with HTTP', res.status, body);
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
}
