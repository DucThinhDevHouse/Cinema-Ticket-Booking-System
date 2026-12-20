import { test, expect } from '@playwright/test';

const CORE_URL = process.env.E2E_CORE_URL || 'http://localhost:4000';
const PAYMENT_URL = process.env.E2E_PAYMENT_URL || 'http://localhost:4001';
const NOTIFICATION_URL = process.env.E2E_NOTIFICATION_URL || 'http://localhost:4002';
const SSR_URL = process.env.E2E_SSR_URL || 'http://localhost:4000';

test.describe('Flow 1: System setup', () => {
  test('all services report healthy and admin can create cinema, movie, and showtime', async ({ request, page }) => {
    for (const url of [CORE_URL, PAYMENT_URL, NOTIFICATION_URL]) {
      const health = await request.get(`${url}/health`);
      expect(health.status()).toBe(200);
    }

    const suffix = Date.now();
    const cinemaRes = await request.post(`${CORE_URL}/api/v1/admin/cinemas`, {
      data: {
        name: `Rạp E2E ${suffix}`,
        address: '99 Nguyễn Huệ, Quận 1, TP.HCM'
      }
    });
    expect(cinemaRes.status()).toBe(201);
    const cinema = (await cinemaRes.json()).data;

    const movieSlug = `phim-e2e-${suffix}`;
    const movieRes = await request.post(`${CORE_URL}/api/v1/admin/movies`, {
      data: {
        slug: movieSlug,
        title: `Phim E2E ${suffix}`,
        synopsis: 'Mô tả phim kiểm thử thiết lập hệ thống.',
        genre: 'Hành động',
        durationMinutes: 115,
        ageRating: 'T13'
      }
    });
    expect(movieRes.status()).toBe(201);
    const movie = (await movieRes.json()).data;

    const showtimeRes = await request.post(`${CORE_URL}/api/v1/admin/showtimes`, {
      data: {
        movieId: movie.id,
        cinemaId: cinema.id,
        roomName: 'Phòng E2E 01',
        startTime: '2026-12-25T12:30:00.000Z',
        price: 105000
      }
    });
    expect(showtimeRes.status()).toBe(201);
    const showtime = (await showtimeRes.json()).data;

    await page.goto('/');
    await expect(page.getByText(`Phim E2E ${suffix}`)).toBeVisible();

    const ssrRes = await request.get(`${SSR_URL}/share/showtimes/${showtime.id}`);
    expect(ssrRes.status()).toBe(200);
    const html = await ssrRes.text();
    expect(html).toContain('property="og:title"');
    expect(html).toContain('105.000 đ');
  });
});
