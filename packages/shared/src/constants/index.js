export const USER_ROLES = Object.freeze({
  GUEST: 'guest',
  CUSTOMER: 'customer',
  STAFF: 'staff',
  MANAGER: 'manager',
  ADMIN: 'admin',
});

export const MOVIE_STATUSES = Object.freeze({
  NOW_SHOWING: 'now_showing',
  COMING_SOON: 'coming_soon',
  ENDED: 'ended',
});

export const SHOWTIME_STATUSES = Object.freeze({
  SCHEDULED: 'scheduled',
  ON_SALE: 'on_sale',
  STARTED: 'started',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

export const BOOKING_STATUSES = Object.freeze({
  PENDING: 'pending',
  PAID: 'paid',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
});

export const SEAT_TYPES = Object.freeze({
  STANDARD: 'standard',
  VIP: 'vip',
  COUPLE: 'couple',
});

export const SEAT_STATES = Object.freeze({
  AVAILABLE: 'available',
  HELD: 'held',
  BOOKED: 'booked',
  BLOCKED: 'blocked',
});

export const MOVIE_FORMATS = Object.freeze(['2D', '3D', 'IMAX']);

export const TIME_SLOTS = Object.freeze(['morning', 'afternoon', 'evening', 'late']);

export const AGE_RATINGS = Object.freeze(['P', 'K', 'T13', 'T16', 'T18']);

export const MAX_SEATS_PER_BOOKING = 8;
export const SEAT_HOLD_TTL_SECONDS = 600;
export const CANCELLATION_MIN_HOURS_BEFORE = 2;
export const CANCELLATION_FULL_REFUND_HOURS = 24;

export const DEFAULT_BASE_PRICES = Object.freeze({
  [SEAT_TYPES.STANDARD]: 85_000,
  [SEAT_TYPES.VIP]: 105_000,
  [SEAT_TYPES.COUPLE]: 190_000,
});

export const FORMAT_SURCHARGES = Object.freeze({
  '2D': 0,
  '3D': 25_000,
  IMAX: 55_000,
});

export const WEEKEND_SURCHARGE = 15_000;
export const PRIME_TIME_SURCHARGE = 10_000;

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_LOCALE = 'vi-VN';
export const MAX_PAGE_SIZE = 100;
