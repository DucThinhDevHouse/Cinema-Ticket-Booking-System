import { test, expect } from '@playwright/test';

test.describe('Flow 4: Guest booking, masked lookup, and cancellation', () => {
  test('books as guest, masks personal info on lookup, and cancels ticket via confirmation dialog', async ({ page }) => {
    const email = `guest.${Date.now()}@cinema.local`;

    await page.goto('/');
    await page.getByLabel('Đặt vé không cần tài khoản (Guest)').check();
    await page.getByLabel('Họ và tên').fill('Phạm Thị Bình');
    await page.getByLabel('Số điện thoại').fill('0987654321');
    await page.getByLabel('Email nhận vé').fill(email);
    await page.getByLabel('Ghế chọn (cách nhau dấu phẩy)').fill('F1');
    await page.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();

    await expect(page).toHaveURL(/\/payment\/pay_/);
    await page.getByRole('button', { name: 'Thanh toán thành công' }).click();

    await expect(page).toHaveURL(/\/tickets\/(CNM-[A-Z0-9]+)/);
    const bookingCode = page.url().split('/tickets/')[1];

    await page.goto('/bookings/lookup');
    await page.getByLabel('Mã đặt chỗ').fill(bookingCode);
    await page.getByLabel('Email hoặc số điện thoại').fill(email);
    await page.getByRole('button', { name: 'Tra cứu vé' }).click();

    await expect(page.getByTestId('masked-name')).toContainText('P***');
    await expect(page.getByTestId('masked-email')).toContainText('gu***@cinema.local');
    await expect(page.getByTestId('masked-phone')).toContainText('09*****321');

    await page.getByRole('button', { name: 'Hủy vé này' }).click();
    await expect(page.getByRole('heading', { name: 'Xác nhận hủy vé' })).toBeVisible();
    await page.getByRole('button', { name: 'Xác nhận hủy vé' }).click();

    await expect(page.getByText(`Đã hủy vé cho mã đặt chỗ ${bookingCode} thành công.`)).toBeVisible();
  });
});
