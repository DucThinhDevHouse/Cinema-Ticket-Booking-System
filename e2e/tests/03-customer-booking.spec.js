import { test, expect } from '@playwright/test';

const MAILPIT_URL = process.env.E2E_MAILPIT_URL || 'http://localhost:8025';

test.describe('Flow 3: Customer booking, payment, e-ticket QR, and ticket email', () => {
  test('books tickets as customer, completes mock payment, views QR ticket, and receives email', async ({ page, request }) => {
    const email = `customer.${Date.now()}@cinema.local`;

    await page.goto('/');
    await page.getByLabel('Họ và tên').fill('Nguyễn Văn An');
    await page.getByLabel('Số điện thoại').fill('0912345678');
    await page.getByLabel('Email nhận vé').fill(email);
    await page.getByLabel('Ghế chọn (cách nhau dấu phẩy)').fill('E1, E2');
    await page.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();

    await expect(page).toHaveURL(/\/payment\/pay_/);
    await expect(page.getByTestId('payment-amount')).toContainText('190.000 đ');

    await page.getByRole('button', { name: 'Thanh toán thành công' }).click();

    await expect(page).toHaveURL(/\/tickets\/CNM-/);
    await expect(page.getByRole('heading', { name: 'Vé điện tử' })).toBeVisible();
    await expect(page.getByTestId('qr-code-E1')).toBeVisible();
    await expect(page.locator('img[alt*="Mã QR vé điện tử"]').first()).toBeVisible();

    const mailSearch = await request.get(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(email)}`
    );
    expect(mailSearch.status()).toBe(200);
    const mailJson = await mailSearch.json();
    expect(mailJson.messages.length).toBeGreaterThan(0);
  });
});
