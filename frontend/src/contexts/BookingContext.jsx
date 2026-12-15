import { createContext, useContext, useMemo, useReducer } from 'react';
import {
  BOOKING_ACTIONS,
  bookingReducer,
  initialBookingState,
} from './bookingReducer.js';

const BookingContext = createContext(null);

export function BookingProvider({ children }) {
  const [state, dispatch] = useReducer(bookingReducer, initialBookingState);

  const actions = useMemo(
    () => ({
      initShowtime: (showtimeId, showtime, customerInfo) =>
        dispatch({
          type: BOOKING_ACTIONS.INIT_SHOWTIME,
          payload: { showtimeId, showtime, customerInfo },
        }),
      syncSeats: (seats, showtime) =>
        dispatch({
          type: BOOKING_ACTIONS.SYNC_SEATS,
          payload: { seats, showtime },
        }),
      toggleSeat: (seatId) =>
        dispatch({ type: BOOKING_ACTIONS.TOGGLE_SEAT, payload: { seatId } }),
      setHold: (holdToken, expiresAt) =>
        dispatch({
          type: BOOKING_ACTIONS.SET_HOLD,
          payload: { holdToken, expiresAt },
        }),
      clearHold: () => dispatch({ type: BOOKING_ACTIONS.CLEAR_HOLD }),
      setConcessionQty: (concessionId, quantity) =>
        dispatch({
          type: BOOKING_ACTIONS.SET_CONCESSION_QTY,
          payload: { concessionId, quantity },
        }),
      setPricing: (pricing) =>
        dispatch({ type: BOOKING_ACTIONS.SET_PRICING, payload: pricing }),
      setCustomerInfo: (info) =>
        dispatch({ type: BOOKING_ACTIONS.SET_CUSTOMER_INFO, payload: info }),
      setStep: (step) =>
        dispatch({ type: BOOKING_ACTIONS.SET_STEP, payload: step }),
      setBookingResult: (booking) =>
        dispatch({ type: BOOKING_ACTIONS.SET_BOOKING_RESULT, payload: booking }),
      clearSyncNotice: () =>
        dispatch({ type: BOOKING_ACTIONS.CLEAR_SYNC_NOTICE }),
      resetBooking: () => dispatch({ type: BOOKING_ACTIONS.RESET_BOOKING }),
    }),
    []
  );

  const value = useMemo(() => ({ state, dispatch, actions }), [state, actions]);

  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error('useBooking must be used within BookingProvider');
  }
  return ctx;
}
