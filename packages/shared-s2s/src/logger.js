import pino from 'pino';
import pinoHttp from 'pino-http';

const REDACT_PATHS = [
  'password',
  '*.password',
  'pass',
  '*.pass',
  'auth.pass',
  'smtpPass',
  'SMTP_PASS',
  'BREVO_API_KEY',
  'RESEND_API_KEY',
  'privateKey',
  'privateKeyPem',
  'SERVICE_JWT_PRIVATE_KEY_BASE64',
  'token',
  '*.token',
  'accessToken',
  'refreshToken',
  'apiKey',
  '*.apiKey',
  'secret',
  '*.secret',
  'req.headers.authorization',
  'req.headers["x-api-key"]',
  'req.headers["x-webhook-signature"]',
  'req.headers.cookie'
];

export function createLogger(serviceName, level = process.env.LOG_LEVEL || 'info') {
  return pino({
    name: serviceName,
    level: process.env.NODE_ENV === 'test' ? 'silent' : level,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]'
    }
  });
}

export function createHttpLogger(logger) {
  return pinoHttp({
    logger,
    genReqId(req) {
      return req.requestId || req.headers['x-request-id'];
    },
    customProps(req) {
      return { requestId: req.requestId };
    }
  });
}
