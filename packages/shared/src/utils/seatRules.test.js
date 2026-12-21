import { describe, expect, it } from 'vitest';
import { validateNoOrphanSeats } from './seatRules.js';

function makeRow(rowLabel, count, overrides = {}) {
  return Array.from({ length: count }, (_, idx) => {
    const col = idx + 1;
    const base = {
      id: (rowLabel.charCodeAt(0) - 64) * 100 + col,
      rowLabel,
      colNumber: col,
      seatCode: `${rowLabel}${col}`,
      seatType: 'standard',
      status: 'available',
      heldByMe: false,
    };
    return { ...base, ...(overrides[col] || {}) };
  });
}

describe('validateNoOrphanSeats', () => {
  it('rejects empty selection', () => {
    const seats = makeRow('A', 6);
    const res = validateNoOrphanSeats(seats, []);
    expect(res.valid).toBe(false);
    expect(res.message).toContain('ít nhất 1 ghế');
  });

  it('rejects more than 8 seats', () => {
    const seats = makeRow('A', 10);
    const res = validateNoOrphanSeats(
      seats,
      seats.slice(0, 9).map((s) => s.id)
    );
    expect(res.valid).toBe(false);
    expect(res.message).toContain('tối đa 8');
  });

  it('rejects non-existent seat IDs', () => {
    const seats = makeRow('A', 5);
    const res = validateNoOrphanSeats(seats, [99999]);
    expect(res.valid).toBe(false);
  });

  it('rejects already booked seats', () => {
    const seats = makeRow('A', 6, { 3: { status: 'booked' } });
    const res = validateNoOrphanSeats(seats, [seats[2].id]);
    expect(res.valid).toBe(false);
    expect(res.message).toContain('A3');
  });

  it('rejects seats held by another user but allows seats heldByMe', () => {
    const seats = makeRow('A', 6, {
      1: { status: 'held', heldByMe: true },
      2: { status: 'held', heldByMe: false },
    });
    expect(validateNoOrphanSeats(seats, [seats[1].id]).valid).toBe(false);
    expect(validateNoOrphanSeats(seats, [seats[0].id]).valid).toBe(true);
  });

  it('rejects leaving a 1-seat gap between two selected seats', () => {
    const seats = makeRow('A', 6);
    const res = validateNoOrphanSeats(seats, [seats[0].id, seats[2].id]);
    expect(res.valid).toBe(false);
    expect(res.orphanSeatCodes).toEqual(['A2']);
  });

  it('rejects leaving a 1-seat gap at the left edge', () => {
    const seats = makeRow('A', 6);
    const res = validateNoOrphanSeats(seats, [seats[1].id, seats[2].id]);
    expect(res.valid).toBe(false);
    expect(res.orphanSeatCodes).toEqual(['A1']);
  });

  it('rejects leaving a 1-seat gap between a booked seat and a selected seat', () => {
    const seats = makeRow('A', 6, { 1: { status: 'booked' } });
    const res = validateNoOrphanSeats(seats, [seats[2].id]);
    expect(res.valid).toBe(false);
    expect(res.orphanSeatCodes).toEqual(['A2']);
  });

  it('allows contiguous selection leaving 2 or more empty seats', () => {
    const seats = makeRow('A', 6);
    const res = validateNoOrphanSeats(seats, [seats[2].id, seats[3].id]);
    expect(res.valid).toBe(true);
    expect(res.orphanSeatCodes).toEqual([]);
  });

  it('allows selecting the last remaining seat and skips orphan check on couple seats', () => {
    const singleLeft = makeRow('A', 3, {
      2: { status: 'booked' },
      3: { status: 'booked' },
    });
    expect(validateNoOrphanSeats(singleLeft, [singleLeft[0].id]).valid).toBe(true);

    const coupleRow = makeRow('H', 4, {
      1: { seatType: 'couple' },
      2: { seatType: 'couple' },
      3: { seatType: 'couple' },
      4: { seatType: 'couple' },
    });
    expect(validateNoOrphanSeats(coupleRow, [coupleRow[1].id]).valid).toBe(true);
  });

  it('allows selecting 1 seat when only a 2-seat contiguous block remains', () => {
    const twoLeft = makeRow('A', 4, {
      3: { status: 'booked' },
      4: { status: 'booked' },
    });
    const res = validateNoOrphanSeats(twoLeft, [twoLeft[0].id]);
    expect(res.valid).toBe(true);
    expect(res.orphanSeatCodes).toEqual([]);
  });

  it('allows selecting N-1 seats in an N-seat contiguous block (e.g. 6 seats in a 7-seat block)', () => {
    const sevenLeft = makeRow('G', 10, {
      8: { status: 'booked' },
    });
    const pickG1toG6 = sevenLeft.slice(0, 6).map((s) => s.id);
    const pickG2toG7 = sevenLeft.slice(1, 7).map((s) => s.id);
    expect(validateNoOrphanSeats(sevenLeft, pickG1toG6).valid).toBe(true);
    expect(validateNoOrphanSeats(sevenLeft, pickG2toG7).valid).toBe(true);
  });
});
