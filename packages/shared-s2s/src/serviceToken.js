import {
  SignJWT,
  jwtVerify,
  generateKeyPair,
  exportPKCS8,
  exportSPKI,
  importPKCS8,
  importSPKI
} from 'jose';
import { sendProblem } from './httpSecurity.js';

export const SERVICE_TOKEN_MAX_TTL_SECONDS = 60;

export async function generateEd25519KeyPair() {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', {
    crv: 'Ed25519',
    extractable: true
  });
  return {
    privateKeyPem: await exportPKCS8(privateKey),
    publicKeyPem: await exportSPKI(publicKey)
  };
}

export function normalizePemKey(rawKey) {
  if (typeof rawKey !== 'string') {
    return rawKey;
  }
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.includes('BEGIN ')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  try {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
    if (decoded.includes('BEGIN ')) {
      return decoded;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

export async function signServiceToken({
  privateKeyPem,
  issuer,
  audience,
  scope,
  subject = 'internal-service',
  expiresInSeconds = SERVICE_TOKEN_MAX_TTL_SECONDS
}) {
  if (!privateKeyPem || !issuer || !audience || !scope) {
    throw new Error('Missing required fields for service token');
  }
  const ttl = Math.min(Math.max(1, Number(expiresInSeconds)), SERVICE_TOKEN_MAX_TTL_SECONDS);
  const privateKey = await importPKCS8(normalizePemKey(privateKeyPem), 'EdDSA');
  const nowSeconds = Math.floor(Date.now() / 1000);

  return new SignJWT({ scope })
    .setProtectedHeader({ alg: 'EdDSA' })
    .setIssuedAt(nowSeconds)
    .setExpirationTime(nowSeconds + ttl)
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .sign(privateKey);
}

export async function verifyServiceToken({
  token,
  publicKeyPem,
  expectedAudience,
  requiredScope
}) {
  if (!token || !publicKeyPem || !expectedAudience) {
    throw new Error('Invalid service token parameters');
  }
  const publicKey = await importSPKI(normalizePemKey(publicKeyPem), 'EdDSA');
  const { payload } = await jwtVerify(token, publicKey, {
    algorithms: ['EdDSA'],
    audience: expectedAudience
  });

  if (requiredScope) {
    const scopes = String(payload.scope || '').split(/\s+/).filter(Boolean);
    if (!scopes.includes(requiredScope)) {
      const error = new Error('Insufficient token scope');
      error.code = 'INSUFFICIENT_SCOPE';
      throw error;
    }
  }

  return payload;
}

export function createServiceTokenMiddleware({
  publicKeyPem,
  expectedAudience,
  requiredScope
}) {
  return async (req, res, next) => {
    const authHeader = req.get('authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      req.log?.warn(
        { reason: 'MISSING_TOKEN', expectedAudience, requestId: req.requestId || req.id },
        'Service token missing'
      );
      return sendProblem(res, req, 401, 'Missing service token', { code: 'UNAUTHORIZED' });
    }
    const token = authHeader.slice(7).trim();
    try {
      const payload = await verifyServiceToken({
        token,
        publicKeyPem,
        expectedAudience,
        requiredScope
      });
      req.serviceAuth = payload;
      return next();
    } catch (err) {
      if (err.code === 'INSUFFICIENT_SCOPE') {
        req.log?.warn(
          { reason: 'INSUFFICIENT_SCOPE', expectedAudience, requiredScope, requestId: req.requestId || req.id },
          'Service token scope rejected'
        );
        return sendProblem(res, req, 403, 'Insufficient service token scope', { code: 'FORBIDDEN' });
      }
      req.log?.warn(
        { reason: err.code || 'INVALID_TOKEN', detail: err.message, expectedAudience, requestId: req.requestId || req.id },
        'Service token verification failed'
      );
      return sendProblem(res, req, 401, 'Invalid or expired service token', { code: 'UNAUTHORIZED' });
    }
  };
}
