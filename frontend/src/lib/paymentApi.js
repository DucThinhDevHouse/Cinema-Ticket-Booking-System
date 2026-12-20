import { ApiError, apiRequest } from './apiClient.js';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
export const PAYMENT_API_URL = (import.meta.env.VITE_PAYMENT_API_URL || 'http://localhost:4001').replace(/\/$/, '');
export const SSR_SHARE_URL = (
  import.meta.env.VITE_SSR_SHARE_URL || API_BASE.replace(/\/api\/v1$/, '')
).replace(/\/$/, '');

async function paymentRequest(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${PAYMENT_API_URL}${path}`, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.detail || payload?.error || payload?.title || `Lỗi kết nối (${res.status})`,
      { errors: payload?.errors || null, requestId: payload?.requestId || null }
    );
  }
  return payload?.data;
}

export function getPaymentSession(sessionId) {
  return paymentRequest(`/api/v1/payments/${encodeURIComponent(sessionId)}`);
}

export function confirmPaymentSession(sessionId, body) {
  return paymentRequest(`/api/v1/payments/${encodeURIComponent(sessionId)}/confirm`, {
    method: 'POST',
    body,
  });
}

export async function getBookingTickets(bookingCode, contact) {
  const qs = contact ? `?contact=${encodeURIComponent(contact)}` : '';
  const res = await apiRequest(`/bookings/${encodeURIComponent(bookingCode)}/ticket${qs}`);
  return res.data;
}

export async function scanTicketCode(code) {
  const res = await apiRequest('/tickets/scan', {
    method: 'POST',
    body: { code },
  });
  return res.data;
}

export async function listStaffShowtimes() {
  const res = await apiRequest('/tickets/showtimes');
  return res.data;
}

export async function listShowtimeAttendees(showtimeId) {
  const res = await apiRequest(`/tickets/showtimes/${encodeURIComponent(showtimeId)}/attendees`);
  return res.data;
}
