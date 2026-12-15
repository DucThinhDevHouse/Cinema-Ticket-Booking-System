import { ForbiddenError, NotFoundError, UnauthorizedError } from '../errors/app-error.js';

export function authorize(allowedRoles = []) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase());

  return (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
    }
    const role = String(req.user.role || '').toLowerCase();
    if (!normalized.includes(role)) {
      throw new ForbiddenError('Bạn không có quyền thực hiện thao tác này');
    }
    return next();
  };
}

export function scopeToCinema({ resolveResourceCinemaId } = {}) {
  return async (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError('Vui lòng đăng nhập để thực hiện thao tác này');
    }
    const role = String(req.user.role || '').toLowerCase();
    if (role === 'admin') {
      return next();
    }
    if (req.user.cinemaId === null || req.user.cinemaId === undefined) {
      throw new NotFoundError('Không tìm thấy tài nguyên');
    }

    if (typeof resolveResourceCinemaId === 'function') {
      const resourceCinemaId = await resolveResourceCinemaId(req);
      if (
        resourceCinemaId === null ||
        resourceCinemaId === undefined ||
        String(resourceCinemaId) !== String(req.user.cinemaId)
      ) {
        throw new NotFoundError('Không tìm thấy tài nguyên');
      }
    }

    return next();
  };
}
