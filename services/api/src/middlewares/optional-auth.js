import { jwtVerify } from 'jose';
import { UnauthorizedError } from '../errors/app-error.js';

function getJwtSecret() {
  const raw = process.env.JWT_ACCESS_SECRET || '';
  if (raw.length < 16) return null;
  return new TextEncoder().encode(raw);
}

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

  const secret = getJwtSecret();
  if (!secret) {
    throw new UnauthorizedError('Hệ thống chưa cấu hình khóa xác thực');
  }

  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      issuer: process.env.JWT_ISSUER || 'cinema-api',
      audience: process.env.JWT_AUDIENCE || 'cinema-web',
    });

    req.user = {
      id: Number(payload.sub),
      email: payload.email ?? null,
      fullName: payload.fullName ?? null,
      phone: payload.phone ?? null,
      role: payload.role ?? 'customer',
      cinemaId: payload.cinemaId ? Number(payload.cinemaId) : null,
    };
    return next();
  } catch {
    throw new UnauthorizedError('Token hết hạn hoặc không hợp lệ');
  }
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
  }
  next();
}
