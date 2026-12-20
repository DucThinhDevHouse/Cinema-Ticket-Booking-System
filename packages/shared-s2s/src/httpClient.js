import crypto from 'node:crypto';

export const DEFAULT_HTTP_TIMEOUT_MS = 5000;

export function requestIdMiddleware(req, res, next) {
  const incoming = req.get('x-request-id');
  const requestId = incoming && incoming.trim() ? incoming.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

export async function fetchWithTimeout(url, options = {}) {
  const {
    timeoutMs = DEFAULT_HTTP_TIMEOUT_MS,
    requestId = crypto.randomUUID(),
    headers = {},
    fetchImpl = globalThis.fetch,
    ...rest
  } = options;

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('x-request-id')) {
    mergedHeaders.set('x-request-id', requestId);
  }

  return fetchImpl(url, {
    ...rest,
    headers: mergedHeaders,
    signal: AbortSignal.timeout(Number(timeoutMs))
  });
}
