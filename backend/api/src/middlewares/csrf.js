import { ForbiddenError } from '../errors/app-error.js';

function getAllowedOrigins() {
  return (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/**
 * CSRF protection for cookie-authenticated endpoints (/auth/refresh, /auth/logout).
 * Rejects requests from disallowed Origin/Referer headers with 403.
 */
export function verifyOrigin(req, _res, next) {
  const origin = req.get('Origin');
  const allowed = getAllowedOrigins();

  if (origin) {
    if (!allowed.includes(origin)) {
      throw new ForbiddenError('Origin không được phép thực hiện yêu cầu này');
    }
    return next();
  }

  const referer = req.get('Referer');
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowed.includes(refOrigin)) {
        throw new ForbiddenError('Referer không được phép thực hiện yêu cầu này');
      }
    } catch (err) {
      if (err instanceof ForbiddenError) throw err;
      throw new ForbiddenError('Referer không hợp lệ');
    }
  }

  return next();
}
