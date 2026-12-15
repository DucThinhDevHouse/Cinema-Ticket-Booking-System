import { test, expect } from '@playwright/test';

const CORE_URL = process.env.E2E_CORE_URL || 'http://localhost:4000';
const MAILPIT_URL = process.env.E2E_MAILPIT_URL || 'http://localhost:8025';

test.describe('Flow 2: Account registration and verification email', () => {
  test('registers a customer account and delivers verification email to Mailpit', async ({ request }) => {
    const uniqueEmail = `e2e.user.${Date.now()}@cinema.local`;
    const registerRes = await request.post(`${CORE_URL}/api/v1/auth/register`, {
      data: {
        email: uniqueEmail,
        fullName: 'Nguyễn Minh Quân'
      }
    });
    expect(registerRes.status()).toBe(201);

    const searchRes = await request.get(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(uniqueEmail)}`
    );
    expect(searchRes.status()).toBe(200);
    const mailData = await searchRes.json();
    expect(mailData.messages.length).toBeGreaterThan(0);

    const msgId = mailData.messages[0].ID;
    const msgDetailRes = await request.get(`${MAILPIT_URL}/api/v1/message/${msgId}`);
    expect(msgDetailRes.status()).toBe(200);
    const msgDetail = await msgDetailRes.json();
    expect(msgDetail.HTML).toContain('Nguyễn Minh Quân');
    expect(msgDetail.HTML).toContain('Xác thực tài khoản');
  });
});
