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

export function formatVnd(amount) {
  return currencyFormatter.format(amount);
}

export function formatDateVi(date) {
  return dateFormatter.format(new Date(date));
}

export function formatTimeVi(date) {
  return timeFormatter.format(new Date(date));
}
