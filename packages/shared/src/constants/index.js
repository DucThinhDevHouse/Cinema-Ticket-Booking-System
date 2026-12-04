export const USER_ROLES = Object.freeze({
  GUEST: 'guest',
  CUSTOMER: 'customer',
  STAFF: 'staff',
  MANAGER: 'manager',
  ADMIN: 'admin',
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

export const MOVIE_FORMATS = Object.freeze(['2D', '3D', 'IMAX']);

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_LOCALE = 'vi-VN';
export const MAX_PAGE_SIZE = 100;
