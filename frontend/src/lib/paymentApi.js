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

export async function createBookingPaymentSession(bookingCode, { contact } = {}) {
  const res = await apiRequest(
    `/bookings/${encodeURIComponent(bookingCode)}/payment-session`,
    {
      method: 'POST',
      body: contact ? { contact } : {},
    }
  );
  return res.data;
}

export async function getPaymentQrUrl(sessionId, method = 'qr') {
  const qs = method === 'ewallet' ? '?method=ewallet' : '?method=qr';
  const res = await apiRequest(`/payments/qr-url/${encodeURIComponent(sessionId)}${qs}`);
  return res.data?.qrUrl || `${SSR_SHARE_URL}/pay-qr/${encodeURIComponent(sessionId)}${qs}`;
}

export async function requestPaymentOtp(sessionId, { cardNumber } = {}) {
  const res = await apiRequest(`/payments/otp/${encodeURIComponent(sessionId)}/request`, {
    method: 'POST',
    body: { cardNumber },
  });
  return res.data;
}

export async function verifyPaymentOtp(sessionId, { otp }) {
  const res = await apiRequest(`/payments/otp/${encodeURIComponent(sessionId)}/verify`, {
    method: 'POST',
    body: { otp },
  });
  return res.data;
}

export async function getPaymentSession(sessionId) {
  if (String(sessionId).startsWith('local-')) {
    const res = await apiRequest(`/payments/local/${encodeURIComponent(sessionId)}`);
    return res.data;
  }
  return paymentRequest(`/api/v1/payments/${encodeURIComponent(sessionId)}`);
}

export async function confirmPaymentSession(sessionId, body) {
  if (String(sessionId).startsWith('local-')) {
    const res = await apiRequest(
      `/payments/local/${encodeURIComponent(sessionId)}/confirm`,
      { method: 'POST', body }
    );
    return res.data;
  }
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
