const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) {
    return '***';
  }
  const [local, domain] = email.trim().split('@');
  if (!local || !domain) {
    return '***';
  }
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

export function maskPhone(phone) {
  if (typeof phone !== 'string') {
    return '***';
  }
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 5) {
    return '***';
  }
  const prefix = digits.slice(0, 2);
  const suffix = digits.slice(-3);
  const maskedLen = Math.max(3, digits.length - 5);
  return `${prefix}${'*'.repeat(maskedLen)}${suffix}`;
}

export function maskName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return '***';
  }
  return name
    .trim()
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? '*' : `${part[0]}${'*'.repeat(Math.min(part.length - 1, 3))}`))
    .join(' ');
}

export function maskGuestBooking(booking) {
  if (!booking || typeof booking !== 'object') {
    return null;
  }
  return {
    bookingCode: booking.bookingCode,
    status: booking.status,
    movieTitle: booking.movieTitle,
    cinemaName: booking.cinemaName,
    roomName: booking.roomName,
    showtimeStart: booking.showtimeStart,
    seats: Array.isArray(booking.seats) ? booking.seats : [],
    totalAmount: booking.totalAmount,
    customerName: maskName(booking.customerName),
    customerEmail: maskEmail(booking.customerEmail),
    customerPhone: maskPhone(booking.customerPhone),
    canCancel: ['confirmed', 'paid', 'pending'].includes(String(booking.status || '').toLowerCase())
  };
}
