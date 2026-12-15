import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import { verifyAccessToken } from '../modules/auth/auth.service.js';

export async function authenticate(req, _res, next) {
  const authHeader = req.get('Authorization') ?? '';
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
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

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError('Bạn không có quyền thực hiện thao tác này');
    }
    return next();
  };
}

/**
 * Enforces cinema-level isolation for manager/staff roles (IDOR protection).
 * Admin bypasses cinema scoping.
 */
export function scopeToCinema(resolveCinemaId) {
  return async (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
    }
    if (req.user.role === 'admin') {
      req.scopedCinemaId = null;
      return next();
    }
    if (!req.user.cinemaId) {
      throw new ForbiddenError('Tài khoản chưa được gán cụm rạp quản lý');
    }

    req.scopedCinemaId = req.user.cinemaId;

    if (typeof resolveCinemaId === 'function') {
      const targetCinemaId = await resolveCinemaId(req);
      if (targetCinemaId !== null && targetCinemaId !== undefined) {
        if (Number(targetCinemaId) !== Number(req.user.cinemaId)) {
          throw new ForbiddenError('Bạn chỉ được phép thao tác trên cụm rạp của mình');
        }
      }
    }

    return next();
  };
}
