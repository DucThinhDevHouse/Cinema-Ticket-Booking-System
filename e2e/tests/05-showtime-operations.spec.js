import { test, expect } from '@playwright/test';

const SSR_URL = process.env.E2E_SSR_URL || 'http://localhost:4000';

test.describe('Flow 5: Showtime operations, staff check-in, attendee list, and SSR Open Graph', () => {
  test('staff scans valid ticket, detects rescan and wrong cinema, verifies attendee list, and checks SSR OG tags', async ({ page, request }) => {
    await page.setViewportSize({ width: 1024, height: 768 });

    await page.goto('/');
    await page.getByLabel('Họ và tên').fill('Lê Quốc Huy');
    await page.getByLabel('Số điện thoại').fill('0903456789');
    await page.getByLabel('Email nhận vé').fill(`ops.${Date.now()}@cinema.local`);
    await page.getByLabel('Ghế chọn (cách nhau dấu phẩy)').fill('G5');
    await page.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
    await page.getByRole('button', { name: 'Thanh toán thành công' }).click();
    await expect(page).toHaveURL(/\/tickets\/CNM-/);
    const qrText = (await page.getByTestId('qr-code-G5').textContent()).trim();

    await page.goto('/staff/checkin');
    await page.getByLabel('Mã QR hoặc mã đặt chỗ').fill(qrText);
    await page.getByRole('button', { name: 'Xác nhận soát vé' }).click();
    await expect(page.getByTestId('checkin-status-valid')).toBeVisible();

    await page.getByLabel('Mã QR hoặc mã đặt chỗ').fill(qrText);
    await page.getByRole('button', { name: 'Xác nhận soát vé' }).click();
    await expect(page.getByTestId('checkin-status-duplicate')).toBeVisible();

    await page.getByLabel('Mã QR hoặc mã đặt chỗ').fill('QR-CNM-2026HN-C1');
    await page.getByRole('button', { name: 'Xác nhận soát vé' }).click();
    await expect(page.getByTestId('checkin-status-error')).toBeVisible();

    await page.goto('/staff/attendees');
    await expect(page.getByText('Lê Quốc Huy')).toBeVisible();
    await expect(page.getByText('Đã vào rạp').first()).toBeVisible();

    const ssrMovie = await request.get(`${SSR_URL}/share/movies/hanh-trinh-anh-sang`);
    expect(ssrMovie.status()).toBe(200);
    const html = await ssrMovie.text();
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:image"');
  });
});
