import { DEFAULT_LOCALE, DEFAULT_TIMEZONE } from '../constants/index.js';

const currencyFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  timeZone: DEFAULT_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  timeZone: DEFAULT_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const isoDatePartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DEFAULT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DEFAULT_TIMEZONE,
  weekday: 'short',
});

const hourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: DEFAULT_TIMEZONE,
  hour: '2-digit',
  hour12: false,
});

export function formatVnd(amount) {
  return currencyFormatter.format(Math.round(Number(amount) || 0));
}

export function formatDateVi(date) {
  return dateFormatter.format(new Date(date));
}

export function formatTimeVi(date) {
  return timeFormatter.format(new Date(date));
}

export function formatDateTimeVi(date) {
  return `${formatTimeVi(date)} - ${formatDateVi(date)}`;
}

export function getVietnamDateString(date) {
  return isoDatePartsFormatter.format(new Date(date));
}

export function getVietnamHour(date) {
  const hour = Number(hourFormatter.format(new Date(date)));
  return hour === 24 ? 0 : hour;
}

export function isVietnamWeekend(date) {
  const day = weekdayFormatter.format(new Date(date));
  return day === 'Sat' || day === 'Sun';
}

export function matchesTimeSlot(date, timeSlot) {
  if (!timeSlot) return true;
  const hour = getVietnamHour(date);
  switch (timeSlot) {
    case 'morning':
      return hour >= 6 && hour < 12;
    case 'afternoon':
      return hour >= 12 && hour < 17;
    case 'evening':
      return hour >= 17 && hour < 22;
    case 'late':
      return hour >= 22 || hour < 6;
    default:
      return true;
  }
}

export function maskEmail(email) {
  if (!email || !email.includes('@')) return '***';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

export function maskPhone(phone) {
  if (!phone) return '***';
  const cleaned = String(phone).trim();
  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 3)}****${cleaned.slice(-3)}`;
}
