import { describe, expect, it } from 'vitest';
import {
  calculateBookingPrice,
  calculateSeatUnitPrice,
  evaluateCancellationPolicy,
} from './pricing.js';

describe('pricing and cancellation policy', () => {
  const weekdayAfternoon = '2026-12-09T07:00:00.000Z'; // Wed 14:00 VN
  const weekdayPrime = '2026-12-09T12:30:00.000Z'; // Wed 19:30 VN
  const weekendPrime = '2026-12-12T12:30:00.000Z'; // Sat 19:30 VN

  it('calculates base 2D standard weekday price with no surcharges', () => {
    const res = calculateSeatUnitPrice({
      seatType: 'standard',
      format: '2D',
      startTime: weekdayAfternoon,
    });
    expect(res.unitPrice).toBe(85_000);
    expect(res.weekendSurcharge).toBe(0);
    expect(res.primeTimeSurcharge).toBe(0);
  });

  it('adds prime-time surcharge for 18:00-22:00 VN showtimes', () => {
    const res = calculateSeatUnitPrice({
      seatType: 'standard',
      format: '2D',
      startTime: weekdayPrime,
    });
    expect(res.primeTimeSurcharge).toBe(10_000);
    expect(res.unitPrice).toBe(95_000);
  });

  it('adds weekend and prime-time surcharges on Saturday evening', () => {
    const res = calculateSeatUnitPrice({
      seatType: 'vip',
      format: '2D',
      startTime: weekendPrime,
    });
    expect(res.basePrice).toBe(105_000);
    expect(res.weekendSurcharge).toBe(15_000);
    expect(res.primeTimeSurcharge).toBe(10_000);
    expect(res.unitPrice).toBe(130_000);
  });

  it('adds format surcharge for 3D and IMAX when no format-specific rule exists', () => {
    const d3 = calculateSeatUnitPrice({
      seatType: 'standard',
      format: '3D',
      startTime: weekdayAfternoon,
    });
    const imax = calculateSeatUnitPrice({
      seatType: 'standard',
      format: 'IMAX',
      startTime: weekdayAfternoon,
    });
    expect(d3.unitPrice).toBe(110_000);
    expect(imax.unitPrice).toBe(140_000);
  });

  it('applies custom priceRules when matching seatType and format', () => {
    const rules = [
      {
        seatType: 'vip',
        format: 'IMAX',
        basePrice: 175_000,
        weekendSurcharge: 20_000,
        primeTimeSurcharge: 15_000,
        isActive: true,
      },
    ];
    const res = calculateSeatUnitPrice({
      seatType: 'vip',
      format: 'IMAX',
      startTime: weekendPrime,
      priceRules: rules,
    });
    expect(res.unitPrice).toBe(210_000);
  });

  it('computes combined seats and concessions total in VND', () => {
    const res = calculateBookingPrice({
      seats: [
        { id: 1, seatCode: 'A1', seatType: 'standard' },
        { id: 2, seatCode: 'E1', seatType: 'vip' },
      ],
      concessions: [
        { concessionId: 1, name: 'Combo Solo', unitPrice: 79_000, quantity: 2 },
      ],
      format: '2D',
      startTime: weekdayAfternoon,
    });
    expect(res.seatsSubtotal).toBe(190_000);
    expect(res.concessionsSubtotal).toBe(158_000);
    expect(res.totalAmount).toBe(348_000);
    expect(res.currency).toBe('VND');
  });

  it('grants 100% refund when cancelling a paid booking >= 24 hours before showtime', () => {
    const now = new Date('2026-12-10T10:00:00.000Z');
    const startTime = '2026-12-12T10:00:00.000Z';
    const res = evaluateCancellationPolicy({
      status: 'paid',
      startTime,
      now,
      totalAmount: 200_000,
    });
    expect(res.canCancel).toBe(true);
    expect(res.refundPercent).toBe(100);
    expect(res.refundAmount).toBe(200_000);
  });

  it('grants 80% refund when cancelling a paid booking between 2 and 24 hours before showtime', () => {
    const now = new Date('2026-12-10T10:00:00.000Z');
    const startTime = '2026-12-10T16:00:00.000Z';
    const res = evaluateCancellationPolicy({
      status: 'paid',
      startTime,
      now,
      totalAmount: 200_000,
    });
    expect(res.canCancel).toBe(true);
    expect(res.refundPercent).toBe(80);
    expect(res.refundAmount).toBe(160_000);
  });

  it('blocks cancellation less than 2 hours before showtime', () => {
    const now = new Date('2026-12-10T10:00:00.000Z');
    const startTime = '2026-12-10T11:30:00.000Z';
    const res = evaluateCancellationPolicy({
      status: 'paid',
      startTime,
      now,
      totalAmount: 200_000,
    });
    expect(res.canCancel).toBe(false);
    expect(res.refundAmount).toBe(0);
  });

  it('blocks cancellation for checked-in or already cancelled bookings', () => {
    const now = new Date('2026-12-10T10:00:00.000Z');
    const startTime = '2026-12-15T10:00:00.000Z';
    expect(
      evaluateCancellationPolicy({ status: 'paid', startTime, now, isCheckedIn: true }).canCancel
    ).toBe(false);
    expect(
      evaluateCancellationPolicy({ status: 'cancelled', startTime, now }).canCancel
    ).toBe(false);
  });
});
