import { describe, expect, it } from 'vitest';
import {
  BOOKING_ACTIONS,
  BOOKING_STEPS,
  bookingReducer,
  initialBookingState,
} from './bookingReducer.js';

const sampleSeats = Array.from({ length: 10 }, (_, idx) => ({
  id: idx + 1,
  rowLabel: 'A',
  colNumber: idx + 1,
  seatCode: `A${idx + 1}`,
  seatType: 'standard',
  status: 'available',
  heldByMe: false,
}));

describe('bookingReducer (Flux state machine)', () => {
  it('initializes showtime and customerInfo', () => {
    const next = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.INIT_SHOWTIME,
      payload: {
        showtimeId: 5,
        showtime: { id: 5, format: '2D' },
        customerInfo: { fullName: 'An', email: 'an@test.com', phone: '0901234567' },
      },
    });
    expect(next.showtimeId).toBe(5);
    expect(next.customerInfo.fullName).toBe('An');
    expect(next.step).toBe(BOOKING_STEPS.SEATS);
  });

  it('toggles seat selection on and off', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats: sampleSeats },
    });
    state = bookingReducer(state, {
      type: BOOKING_ACTIONS.TOGGLE_SEAT,
      payload: { seatId: 1 },
    });
    expect(state.selectedSeatIds).toEqual([1]);

    state = bookingReducer(state, {
      type: BOOKING_ACTIONS.TOGGLE_SEAT,
      payload: { seatId: 1 },
    });
    expect(state.selectedSeatIds).toEqual([]);
  });

  it('flags orphan seat error when leaving a 1-seat gap', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats: sampleSeats },
    });
    state = bookingReducer(state, { type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId: 2 } });
    expect(state.seatError).toBeTruthy();
    expect(state.orphanSeatCodes).toEqual(['A1']);
  });

  it('prevents selecting more than 8 seats', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats: sampleSeats },
    });
    for (let i = 1; i <= 8; i++) {
      state = bookingReducer(state, { type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId: i } });
    }
    const after9 = bookingReducer(state, {
      type: BOOKING_ACTIONS.TOGGLE_SEAT,
      payload: { seatId: 9 },
    });
    expect(after9.selectedSeatIds).toHaveLength(8);
    expect(after9.seatError).toContain('tối đa 8');
  });

  it('ignores clicking unavailable (booked) seats', () => {
    const seats = sampleSeats.map((s) => (s.id === 1 ? { ...s, status: 'booked' } : s));
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats },
    });
    state = bookingReducer(state, { type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId: 1 } });
    expect(state.selectedSeatIds).toEqual([]);
  });

  it('removes stolen seats during SYNC_SEATS and reports syncNotice', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats: sampleSeats },
    });
    state = bookingReducer(state, { type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId: 1 } });
    state = bookingReducer(state, { type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId: 2 } });

    const updatedSeats = sampleSeats.map((s) => (s.id === 2 ? { ...s, status: 'booked' } : s));
    state = bookingReducer(state, {
      type: BOOKING_ACTIONS.SYNC_SEATS,
      payload: { seats: updatedSeats },
    });

    expect(state.selectedSeatIds).toEqual([1]);
    expect(state.syncNotice).toContain('A2');
  });

  it('updates and clears concession quantities', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SET_CONCESSION_QTY,
      payload: { concessionId: 1, quantity: 3 },
    });
    expect(state.concessionQuantities[1]).toBe(3);

    state = bookingReducer(state, {
      type: BOOKING_ACTIONS.SET_CONCESSION_QTY,
      payload: { concessionId: 1, quantity: 0 },
    });
    expect(state.concessionQuantities[1]).toBeUndefined();
  });

  it('stores and clears seat hold token', () => {
    let state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SET_HOLD,
      payload: { holdToken: 'tok-123', expiresAt: '2026-12-20T10:00:00Z' },
    });
    expect(state.holdToken).toBe('tok-123');

    state = bookingReducer(state, { type: BOOKING_ACTIONS.CLEAR_HOLD });
    expect(state.holdToken).toBeNull();
  });

  it('transitions to CONFIRMED on SET_BOOKING_RESULT', () => {
    const state = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SET_BOOKING_RESULT,
      payload: { bookingCode: 'CNM-123456' },
    });
    expect(state.step).toBe(BOOKING_STEPS.CONFIRMED);
    expect(state.bookingResult.bookingCode).toBe('CNM-123456');
  });

  it('resets state on RESET_BOOKING', () => {
    const modified = bookingReducer(initialBookingState, {
      type: BOOKING_ACTIONS.SET_STEP,
      payload: BOOKING_STEPS.INFO,
    });
    const reset = bookingReducer(modified, { type: BOOKING_ACTIONS.RESET_BOOKING });
    expect(reset).toEqual(initialBookingState);
  });
});
