const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

let inMemoryAccessToken = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export class ApiError extends Error {
  constructor(status, message, { errors = null, requestId = null, type = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.requestId = requestId;
    this.type = type;
  }
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const reqHeaders = { ...headers };
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (inMemoryAccessToken) {
    reqHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const isJson =
    contentType.includes('application/json') ||
    contentType.includes('application/problem+json');
  const payload = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.detail || payload?.title || `Lỗi kết nối (${res.status})`,
      {
        errors: payload?.errors || null,
        requestId: payload?.requestId || null,
        type: payload?.type || null,
      }
    );
  }

  return payload;
}

export function toQueryString(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}
