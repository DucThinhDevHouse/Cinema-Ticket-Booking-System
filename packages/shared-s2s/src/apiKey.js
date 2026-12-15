import crypto from 'node:crypto';
import { sendProblem } from './httpSecurity.js';

export function verifyApiKey(providedKey, expectedKey) {
  if (typeof providedKey !== 'string' || typeof expectedKey !== 'string') {
    return false;
  }
  if (providedKey.length === 0 || expectedKey.length === 0) {
    return false;
  }
  const providedBuf = Buffer.from(providedKey, 'utf8');
  const expectedBuf = Buffer.from(expectedKey, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    const dummy = Buffer.alloc(expectedBuf.length);
    crypto.timingSafeEqual(dummy, expectedBuf);
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function createApiKeyMiddleware({ expectedKey, headerName = 'x-api-key' }) {
  return (req, res, next) => {
    const providedKey = req.get(headerName);
    if (!verifyApiKey(providedKey, expectedKey)) {
      return sendProblem(res, req, 401, 'Invalid API key', { code: 'UNAUTHORIZED' });
    }
    return next();
  };
}
