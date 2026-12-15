import { UnauthorizedError } from '../errors/app-error.js';
import { verifyAccessToken } from '../modules/auth/auth.service.js';

/**
 * Attaches req.user when a valid Bearer JWT is sent, while allowing
 * unauthenticated Guest requests to proceed.
 */
export async function optionalAuth(req, _res, next) {
  const authHeader = req.get('Authorization') ?? '';
  if (!authHeader) {
    req.user = null;
    return next();
  }

  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('Header Authorization không hợp lệ');
  }

  const payload = await verifyAccessToken(token);
  req.user = {
    id: Number(payload.sub),
    email: payload.email ?? null,
    fullName: payload.fullName ?? null,
    phone: payload.phone ?? null,
    role: payload.role ?? 'customer',
    cinemaId: payload.cinemaId ? Number(payload.cinemaId) : null,
  };
  return next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
  }
  next();
}
