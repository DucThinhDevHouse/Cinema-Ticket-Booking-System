import {
  MAX_SEATS_PER_BOOKING,
  SEAT_STATES,
  validateNoOrphanSeats,
} from '@cinema/shared';

export const BOOKING_STEPS = Object.freeze({
  SEATS: 'seats',
  CONCESSIONS: 'concessions',
  INFO: 'info',
  SUMMARY: 'summary',
  CONFIRMED: 'confirmed',
});

export const BOOKING_ACTIONS = Object.freeze({
  INIT_SHOWTIME: 'INIT_SHOWTIME',
  SYNC_SEATS: 'SYNC_SEATS',
  TOGGLE_SEAT: 'TOGGLE_SEAT',
  SET_HOLD: 'SET_HOLD',
  CLEAR_HOLD: 'CLEAR_HOLD',
  SET_CONCESSION_QTY: 'SET_CONCESSION_QTY',
  SET_PRICING: 'SET_PRICING',
  SET_CUSTOMER_INFO: 'SET_CUSTOMER_INFO',
  SET_STEP: 'SET_STEP',
  SET_BOOKING_RESULT: 'SET_BOOKING_RESULT',
  CLEAR_SYNC_NOTICE: 'CLEAR_SYNC_NOTICE',
  RESET_BOOKING: 'RESET_BOOKING',
});

export const initialBookingState = {
  showtimeId: null,
  showtime: null,
  seats: [],
  selectedSeatIds: [],
  seatError: null,
  orphanSeatCodes: [],
  syncNotice: null,
  holdToken: null,
  holdExpiresAt: null,
  concessionQuantities: {}, // { [concessionId]: quantity }
  pricing: null,
  customerInfo: {
    fullName: '',
    email: '',
    phone: '',
  },
  step: BOOKING_STEPS.SEATS,
  bookingResult: null,
};

function isSeatUnavailable(seat) {
  return (
    seat.status === SEAT_STATES.BOOKED ||
    seat.status === SEAT_STATES.BLOCKED ||
    (seat.status === SEAT_STATES.HELD && !seat.heldByMe)
  );
}

function evaluateSelection(seats, selectedSeatIds) {
  if (selectedSeatIds.length === 0) {
    return { seatError: null, orphanSeatCodes: [] };
  }
  const check = validateNoOrphanSeats(seats, selectedSeatIds);
  return {
    seatError: check.valid ? null : check.message,
    orphanSeatCodes: check.orphanSeatCodes,
  };
}

export function bookingReducer(state, action) {
  switch (action.type) {
    case BOOKING_ACTIONS.INIT_SHOWTIME: {
      const nextId = Number(action.payload.showtimeId);
      if (state.showtimeId === nextId && state.bookingResult === null) {
        return {
          ...state,
          showtime: action.payload.showtime ?? state.showtime,
        };
      }
      return {
        ...initialBookingState,
        showtimeId: nextId,
        showtime: action.payload.showtime ?? null,
        customerInfo: action.payload.customerInfo ?? initialBookingState.customerInfo,
      };
    }

    case BOOKING_ACTIONS.SYNC_SEATS: {
      const latestSeats = action.payload.seats ?? [];
      const latestShowtime = action.payload.showtime ?? state.showtime;
      const seatMap = new Map(latestSeats.map((s) => [Number(s.id), s]));

      const lostCodes = [];
      const remainingIds = state.selectedSeatIds.filter((id) => {
        const seat = seatMap.get(Number(id));
        if (!seat || isSeatUnavailable(seat)) {
          if (seat) lostCodes.push(seat.seatCode);
          return false;
        }
        return true;
      });

      const validation = evaluateSelection(latestSeats, remainingIds);

      return {
        ...state,
        showtime: latestShowtime,
        seats: latestSeats,
        selectedSeatIds: remainingIds,
        seatError: validation.seatError,
        orphanSeatCodes: validation.orphanSeatCodes,
        syncNotice:
          lostCodes.length > 0
            ? `Ghế ${lostCodes.join(', ')} vừa được người khác chọn và đã được bỏ khỏi danh sách của bạn.`
            : state.syncNotice,
      };
    }

    case BOOKING_ACTIONS.TOGGLE_SEAT: {
      const seatId = Number(action.payload.seatId);
      const seat = state.seats.find((s) => Number(s.id) === seatId);
      if (!seat || isSeatUnavailable(seat)) {
        return state;
      }

      const exists = state.selectedSeatIds.includes(seatId);
      let nextIds;
      if (exists) {
        nextIds = state.selectedSeatIds.filter((id) => id !== seatId);
      } else {
        if (state.selectedSeatIds.length >= MAX_SEATS_PER_BOOKING) {
          return {
            ...state,
            seatError: `Chỉ được chọn tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi lần đặt`,
          };
        }
        nextIds = [...state.selectedSeatIds, seatId];
      }

      const validation = evaluateSelection(state.seats, nextIds);

      return {
        ...state,
        selectedSeatIds: nextIds,
        seatError: validation.seatError,
        orphanSeatCodes: validation.orphanSeatCodes,
        syncNotice: null,
      };
    }

    case BOOKING_ACTIONS.SET_HOLD: {
      return {
        ...state,
        holdToken: action.payload.holdToken,
        holdExpiresAt: action.payload.expiresAt,
      };
    }

    case BOOKING_ACTIONS.CLEAR_HOLD: {
      return {
        ...state,
        holdToken: null,
        holdExpiresAt: null,
      };
    }

    case BOOKING_ACTIONS.SET_CONCESSION_QTY: {
      const id = Number(action.payload.concessionId);
      const qty = Math.max(0, Math.min(20, Math.floor(Number(action.payload.quantity) || 0)));
      const next = { ...state.concessionQuantities };
      if (qty === 0) {
        delete next[id];
      } else {
        next[id] = qty;
      }
      return {
        ...state,
        concessionQuantities: next,
      };
    }

    case BOOKING_ACTIONS.SET_PRICING: {
      return {
        ...state,
        pricing: action.payload,
      };
    }

    case BOOKING_ACTIONS.SET_CUSTOMER_INFO: {
      return {
        ...state,
        customerInfo: {
          ...state.customerInfo,
          ...action.payload,
        },
      };
    }

    case BOOKING_ACTIONS.SET_STEP: {
      return {
        ...state,
        step: action.payload,
      };
    }

    case BOOKING_ACTIONS.SET_BOOKING_RESULT: {
      return {
        ...state,
        bookingResult: action.payload,
        holdToken: null,
        holdExpiresAt: null,
        step: BOOKING_STEPS.CONFIRMED,
      };
    }

    case BOOKING_ACTIONS.CLEAR_SYNC_NOTICE: {
      return {
        ...state,
        syncNotice: null,
      };
    }

    case BOOKING_ACTIONS.RESET_BOOKING: {
      return { ...initialBookingState };
    }

    default:
      return state;
  }
}
