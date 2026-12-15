import { STATUS_CODES } from 'node:http';
import { AppError, NotFoundError } from '../errors/app-error.js';
import { fromPgError } from '../errors/pg-error.js';

const TYPE_BASE = 'https://api.cinema.local/problems/';

export function notFound(req, _res, next) {
  next(new NotFoundError(`Không tìm thấy endpoint ${req.method} ${req.originalUrl}`));
}

function normalize(err) {
  const mapped = fromPgError(err);
  if (mapped instanceof AppError) return mapped;
  if (mapped?.type === 'entity.parse.failed') {
    return new AppError(400, 'Nội dung JSON không hợp lệ', {
      code: 'MALFORMED_JSON',
    });
  }
  if (mapped?.status >= 400 && mapped?.status < 500) {
    return new AppError(
      mapped.status,
      STATUS_CODES[mapped.status] ?? 'Client Error'
    );
  }
  return new AppError(500, 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau', {
    code: 'INTERNAL_ERROR',
  });
}

function toProblem(e, req) {
  const problem = {
    type: e.code ? `${TYPE_BASE}${e.code.toLowerCase()}` : 'about:blank',
    title: STATUS_CODES[e.status] ?? 'Error',
    status: e.status,
    detail: e.message,
    instance: req.originalUrl,
    requestId: req.id,
  };
  if (e.details && Object.keys(e.details).length > 0) {
    problem.errors = e.details;
  }
  return problem;
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const e = normalize(err);

  const info = {
    requestId: req.id,
    method: req.method,
    url: req.originalUrl,
    status: e.status,
  };

  if (req.log) {
    if (e.status >= 500) req.log.error({ ...info, err }, e.message);
    else req.log.warn(info, e.message);
  }

  res
    .status(e.status)
    .type('application/problem+json')
    .json(toProblem(e, req));
}
