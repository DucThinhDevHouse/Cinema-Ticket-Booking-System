import { describe, expect, it } from 'vitest';
import {
  bookingCodeSchema,
  bookingCustomerInfoSchema,
  createBookingRequestSchema,
  movieAutocompleteQuerySchema,
  movieListQuerySchema,
  seatHoldRequestSchema,
  showtimeListQuerySchema,
} from './index.js';
import { formatVnd, maskEmail, maskPhone } from '../utils/format.js';

describe('shared Zod schemas and formatting helpers', () => {
  it('parses valid movieListQuery with defaults', () => {
    const res = movieListQuerySchema.parse({});
    expect(res.page).toBe(1);
    expect(res.pageSize).toBe(12);
    expect(res.sort).toBe('-releaseDate');
  });

  it('rejects pageSize > 100 and disallowed sort columns', () => {
    expect(movieListQuerySchema.safeParse({ pageSize: 500 }).success).toBe(false);
    expect(movieListQuerySchema.safeParse({ sort: 'password_hash' }).success).toBe(false);
  });

  it('rejects empty autocomplete query', () => {
    expect(movieAutocompleteQuerySchema.safeParse({ q: '   ' }).success).toBe(false);
    expect(movieAutocompleteQuerySchema.safeParse({ q: 'Dune' }).success).toBe(true);
  });

  it('validates YYYY-MM-DD date in showtimeListQuerySchema', () => {
    expect(showtimeListQuerySchema.safeParse({ date: '2026-12-20' }).success).toBe(true);
    expect(showtimeListQuerySchema.safeParse({ date: '20/12/2026' }).success).toBe(false);
  });

  it('rejects duplicate or > 8 seats in seatHoldRequestSchema', () => {
    expect(seatHoldRequestSchema.safeParse({ seatIds: [1, 1] }).success).toBe(false);
    expect(seatHoldRequestSchema.safeParse({ seatIds: [1, 2, 3, 4, 5, 6, 7, 8, 9] }).success).toBe(
      false
    );
    expect(seatHoldRequestSchema.safeParse({ seatIds: [1, 2] }).success).toBe(true);
  });

  it('validates Vietnamese phone numbers and customer info', () => {
    const ok = bookingCustomerInfoSchema.safeParse({
      fullName: 'Nguyễn Văn An',
      email: 'an@example.com',
      phone: '0901234567',
    });
    expect(ok.success).toBe(true);

    const badPhone = bookingCustomerInfoSchema.safeParse({
      fullName: 'Nguyễn Văn An',
      email: 'an@example.com',
      phone: '12345',
    });
    expect(badPhone.success).toBe(false);
  });

  it('validates booking code pattern and normalizes to uppercase', () => {
    expect(bookingCodeSchema.parse('cnm-ab12cd')).toBe('CNM-AB12CD');
    expect(bookingCodeSchema.safeParse('INVALID').success).toBe(false);
  });

  it('validates full createBookingRequestSchema payload', () => {
    const res = createBookingRequestSchema.safeParse({
      showtimeId: 1,
      seatIds: [1, 2],
      concessions: [{ concessionId: 1, quantity: 2 }],
      customerInfo: {
        fullName: 'Trần Thị Bình',
        email: 'binh@example.com',
        phone: '+84912345678',
      },
    });
    expect(res.success).toBe(true);
  });

  it('masks personal email and phone for guest lookup DTOs', () => {
    expect(maskEmail('nguyenvanan@gmail.com')).toBe('ng***@gmail.com');
    expect(maskPhone('0901234567')).toBe('090****567');
  });

  it('formats VND amounts using vi-VN Intl formatter', () => {
    expect(formatVnd(95000)).toMatch(/95\.000/);
  });
});
