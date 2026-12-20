import { describe, it, expect } from 'vitest';
import {
  createPaymentSessionSchema,
  confirmPaymentSchema,
  sendVerificationEmailSchema,
  sendTicketEmailSchema,
  checkinScanSchema,
  guestLookupSchema,
  guestCancelSchema,
  paginationQuerySchema
} from '../src/schemas.js';

describe('Shared Zod 4 schemas', () => {
  it('validates a valid payment session request', () => {
    const res = createPaymentSessionSchema.safeParse({
      bookingId: 'bkg_01',
      bookingCode: 'CIN2026A1',
      amount: 190000,
      customerEmail: 'user@cinema.local'
    });
    expect(res.success).toBe(true);
    expect(res.data.currency).toBe('VND');
  });

  it('rejects non positive payment amount', () => {
    const res = createPaymentSessionSchema.safeParse({
      bookingId: 'bkg_01',
      bookingCode: 'CIN2026A1',
      amount: 0,
      customerEmail: 'user@cinema.local'
    });
    expect(res.success).toBe(false);
  });

  it('rejects invalid payment confirmation outcome', () => {
    const res = confirmPaymentSchema.safeParse({ outcome: 'PENDING' });
    expect(res.success).toBe(false);
  });

  it('accepts valid verification email payload', () => {
    const res = sendVerificationEmailSchema.safeParse({
      to: 'newuser@cinema.local',
      fullName: 'Nguyễn Văn A',
      verifyUrl: 'https://cinema.local/verify?token=abc'
    });
    expect(res.success).toBe(true);
  });

  it('rejects javascript protocol in verifyUrl', () => {
    const res = sendVerificationEmailSchema.safeParse({
      to: 'newuser@cinema.local',
      fullName: 'Nguyễn Văn A',
      verifyUrl: 'javascript:alert(1)'
    });
    expect(res.success).toBe(false);
  });

  it('validates complete ticket email payload', () => {
    const res = sendTicketEmailSchema.safeParse({
      to: 'customer@cinema.local',
      customerName: 'Trần B',
      bookingCode: 'CIN2026A1',
      movieTitle: 'Hành Trình Ánh Sáng',
      cinemaName: 'Rạp Quận 1',
      roomName: 'Phòng 01',
      showtimeStart: '2026-12-20T12:30:00.000Z',
      seats: ['A1', 'A2'],
      totalAmount: 190000,
      qrPayload: 'QR-CIN2026A1-A1'
    });
    expect(res.success).toBe(true);
  });

  it('rejects ticket email with empty seats array', () => {
    const res = sendTicketEmailSchema.safeParse({
      to: 'customer@cinema.local',
      customerName: 'Trần B',
      bookingCode: 'CIN2026A1',
      movieTitle: 'Hành Trình Ánh Sáng',
      cinemaName: 'Rạp Quận 1',
      roomName: 'Phòng 01',
      showtimeStart: '2026-12-20T12:30:00.000Z',
      seats: [],
      totalAmount: 190000,
      qrPayload: 'QR-CIN2026A1-A1'
    });
    expect(res.success).toBe(false);
  });

  it('rejects overly short check-in code', () => {
    expect(checkinScanSchema.safeParse({ code: 'AB' }).success).toBe(false);
    expect(checkinScanSchema.safeParse({ code: 'QR-CIN2026A1-A1' }).success).toBe(true);
  });

  it('validates guest lookup and cancel schemas', () => {
    expect(guestLookupSchema.safeParse({ bookingCode: 'GST2026B2' }).success).toBe(true);
    expect(guestLookupSchema.safeParse({ bookingCode: '12' }).success).toBe(false);
    expect(guestCancelSchema.safeParse({ bookingCode: 'GST2026B2', reason: 'Bận đột xuất' }).success).toBe(true);
  });

  it('enforces pagination pageSize maximum of 100', () => {
    const ok = paginationQuerySchema.safeParse({ page: '2', pageSize: '100' });
    expect(ok.success).toBe(true);
    expect(ok.data).toEqual({ page: 2, pageSize: 100 });

    const tooLarge = paginationQuerySchema.safeParse({ page: '1', pageSize: '101' });
    expect(tooLarge.success).toBe(false);
  });
});
