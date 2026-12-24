import { STATUS_CODES } from 'node:http';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

export const DEFAULT_BODY_LIMIT = '100kb';
const PROBLEM_TYPE_BASE = 'https://api.cinema.local/problems/';

export function buildProblemDetails({ status, detail, code, req, errors, extra = {} }) {
  const body = {
    type: code ? `${PROBLEM_TYPE_BASE}${String(code).toLowerCase()}` : 'about:blank',
    title: STATUS_CODES[status] || 'Error',
    status,
    detail,
    instance: req?.originalUrl || '/',
    requestId: req?.requestId || req?.id || undefined,
    ...extra
  };
  if (errors) {
    body.errors = errors;
  }
  return body;
}

export function sendProblem(res, req, status, detail, options = {}) {
  const response = res.status(status);
  if (typeof response.type === 'function') {
    response.type('application/problem+json');
  }
  return response.json(buildProblemDetails({ status, detail, req, ...options }));
}

export function createHelmetMiddleware() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"]
      }
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true
    },
    noSniff: true
  });
}

export function createCompressionMiddleware() {
  return compression();
}

export function createGuestLookupRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 60 * 1000,
    max: options.max ?? 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      type: `${PROBLEM_TYPE_BASE}rate_limit_exceeded`,
      title: 'Too Many Requests',
      status: 429,
      detail: 'Too many guest lookup requests, please try again later'
    }
  });
}

export function createSafeErrorHandler(logger) {
  return (err, req, res, _next) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413)) {
      return sendProblem(res, req, 413, 'Request payload too large', { code: 'PAYLOAD_TOO_LARGE' });
    }

    if (err && (err.type === 'entity.parse.failed' || (err.status === 400 && err instanceof SyntaxError))) {
      return sendProblem(res, req, 400, 'Malformed JSON request body', { code: 'MALFORMED_JSON' });
    }

    logger?.error(
      {
        err: err?.message,
        code: err?.code,
        responseCode: err?.responseCode,
        command: err?.command,
        errno: err?.errno,
        requestId: req?.requestId || req?.id
      },
      'Unhandled service error'
    );

    return sendProblem(res, req, 500, 'Internal server error', { code: 'INTERNAL_ERROR' });
  };
}
