import { describe, it, expect } from 'vitest';
import {
  maskEmail,
  maskPhone,
  maskName,
  maskGuestBooking
} from '../src/sanitize.js';

describe('PII masking helpers', () => {
  it('masks standard email keeping first two chars and domain', () => {
    expect(maskEmail('nguyen.an@example.com')).toBe('ng***@example.com');
  });

  it('masks short email local part safely', () => {
    expect(maskEmail('ab@cinema.vn')).toBe('a***@cinema.vn');
  });

  it('returns fallback stars for invalid email input', () => {
    expect(maskEmail('not-an-email')).toBe('***');
    expect(maskEmail(null)).toBe('***');
  });

  it('masks Vietnamese phone number preserving prefix and last 3 digits', () => {
    expect(maskPhone('0912345678')).toBe('09*****678');
  });

  it('handles phone numbers with spaces', () => {
    expect(maskPhone('0912 345 678')).toBe('09*****678');
  });

  it('returns fallback stars for short or invalid phone numbers', () => {
    expect(maskPhone('123')).toBe('***');
    expect(maskPhone(undefined)).toBe('***');
  });

  it('masks multi word Vietnamese full names', () => {
    expect(maskName('Nguyễn Văn An')).toBe('N*** V** A*');
  });

  it('masks single character and empty names safely', () => {
    expect(maskName('A')).toBe('*');
    expect(maskName('   ')).toBe('***');
  });

  it('masks full guest booking object and sets canCancel correctly', () => {
    const masked = maskGuestBooking({
      bookingCode: 'GST2026B2',
      status: 'CONFIRMED',
      movieTitle: 'Hành Trình Ánh Sáng',
      cinemaName: 'Rạp Quận 1',
      roomName: 'Phòng 01',
      showtimeStart: '2026-12-20T12:30:00.000Z',
      seats: ['B3'],
      totalAmount: 95000,
      customerName: 'Phạm Thị Bình',
      customerEmail: 'binh.pham@cinema.local',
      customerPhone: '0987654321'
    });

    expect(masked.customerName).toBe('P*** T** B***');
    expect(masked.customerEmail).toBe('bi***@cinema.local');
    expect(masked.customerPhone).toBe('09*****321');
    expect(masked.canCancel).toBe(true);

    const cancelled = maskGuestBooking({
      bookingCode: 'GST2026B3',
      status: 'CANCELLED',
      seats: ['B4'],
      customerName: 'A',
      customerEmail: 'a@b.vn',
      customerPhone: '0900000001'
    });
    expect(cancelled.canCancel).toBe(false);
  });
});
