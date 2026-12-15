import {
  BOOKING_STATUSES,
  CANCELLATION_FULL_REFUND_HOURS,
  CANCELLATION_MIN_HOURS_BEFORE,
  DEFAULT_BASE_PRICES,
  FORMAT_SURCHARGES,
  PRIME_TIME_SURCHARGE,
  SEAT_TYPES,
  WEEKEND_SURCHARGE,
} from '../constants/index.js';
import { getVietnamHour, isVietnamWeekend } from './format.js';

export function calculateSeatUnitPrice({
  seatType = SEAT_TYPES.STANDARD,
  format = '2D',
  startTime,
  basePriceOverride = null,
  priceRules = [],
}) {
  const matchedRule = priceRules.find(
    (r) =>
      r.isActive !== false &&
      r.seatType === seatType &&
      (!r.format || r.format === format)
  );

  let base =
    matchedRule?.basePrice ??
    basePriceOverride ??
    DEFAULT_BASE_PRICES[seatType] ??
    DEFAULT_BASE_PRICES[SEAT_TYPES.STANDARD];

  const formatSurcharge =
    matchedRule?.format != null ? 0 : (FORMAT_SURCHARGES[format] ?? 0);

  let weekendSurcharge = 0;
  let primeTimeSurcharge = 0;

  if (startTime) {
    if (isVietnamWeekend(startTime)) {
      weekendSurcharge = matchedRule?.weekendSurcharge ?? WEEKEND_SURCHARGE;
    }
    const hour = getVietnamHour(startTime);
    if (hour >= 18 && hour < 22) {
      primeTimeSurcharge = matchedRule?.primeTimeSurcharge ?? PRIME_TIME_SURCHARGE;
    }
  }

  const unitPrice = Math.max(
    0,
    Math.round(base + formatSurcharge + weekendSurcharge + primeTimeSurcharge)
  );

  return {
    basePrice: base,
    formatSurcharge,
    weekendSurcharge,
    primeTimeSurcharge,
    unitPrice,
  };
}

export function calculateBookingPrice({
  seats = [],
  concessions = [],
  format = '2D',
  startTime = null,
  priceRules = [],
}) {
  const seatItems = seats.map((seat) => {
    const breakdown = calculateSeatUnitPrice({
      seatType: seat.seatType,
      format,
      startTime,
      basePriceOverride: seat.basePrice ?? null,
      priceRules,
    });
    return {
      seatId: Number(seat.id),
      seatCode: seat.seatCode,
      seatType: seat.seatType,
      ...breakdown,
    };
  });

  const concessionItems = concessions
    .filter((c) => Number(c.quantity) > 0)
    .map((item) => {
      const unitPrice = Math.max(0, Math.round(Number(item.unitPrice ?? item.price) || 0));
      const quantity = Math.max(0, Math.floor(Number(item.quantity) || 0));
      return {
        concessionId: Number(item.concessionId ?? item.id),
        name: item.name,
        unitPrice,
        quantity,
        subtotal: unitPrice * quantity,
      };
    });

  const seatsSubtotal = seatItems.reduce((sum, s) => sum + s.unitPrice, 0);
  const concessionsSubtotal = concessionItems.reduce((sum, c) => sum + c.subtotal, 0);
  const totalAmount = seatsSubtotal + concessionsSubtotal;

  return {
    seatItems,
    concessionItems,
    seatsSubtotal,
    concessionsSubtotal,
    totalAmount,
    currency: 'VND',
  };
}

export function evaluateCancellationPolicy({
  status,
  startTime,
  now = new Date(),
  totalAmount = 0,
  isCheckedIn = false,
}) {
  if (status === BOOKING_STATUSES.CANCELLED) {
    return {
      canCancel: false,
      refundPercent: 0,
      refundAmount: 0,
      reason: 'Đơn đặt vé đã được hủy trước đó',
    };
  }

  if (status === BOOKING_STATUSES.EXPIRED) {
    return {
      canCancel: false,
      refundPercent: 0,
      refundAmount: 0,
      reason: 'Đơn đặt vé đã hết hạn thanh toán',
    };
  }

  if (isCheckedIn) {
    return {
      canCancel: false,
      refundPercent: 0,
      refundAmount: 0,
      reason: 'Không thể hủy vé đã được soát tại rạp',
    };
  }

  const diffMs = new Date(startTime).getTime() - new Date(now).getTime();
  const hoursBefore = diffMs / (1000 * 60 * 60);

  if (hoursBefore < CANCELLATION_MIN_HOURS_BEFORE) {
    return {
      canCancel: false,
      refundPercent: 0,
      refundAmount: 0,
      reason: `Chỉ được hủy vé trước giờ chiếu tối thiểu ${CANCELLATION_MIN_HOURS_BEFORE} tiếng`,
    };
  }

  if (status === BOOKING_STATUSES.PENDING) {
    return {
      canCancel: true,
      refundPercent: 0,
      refundAmount: 0,
      reason: 'Hủy đơn chưa thanh toán thành công',
    };
  }

  const refundPercent = hoursBefore >= CANCELLATION_FULL_REFUND_HOURS ? 100 : 80;
  const refundAmount = Math.round((totalAmount * refundPercent) / 100);

  return {
    canCancel: true,
    refundPercent,
    refundAmount,
    reason:
      refundPercent === 100
        ? `Hoàn 100% tiền vé (hủy trước giờ chiếu >= ${CANCELLATION_FULL_REFUND_HOURS} tiếng)`
        : `Hoàn 80% tiền vé (hủy trước giờ chiếu từ ${CANCELLATION_MIN_HOURS_BEFORE} đến ${CANCELLATION_FULL_REFUND_HOURS} tiếng)`,
  };
}
