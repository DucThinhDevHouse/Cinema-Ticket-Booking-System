import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import { BadRequestError, UnauthorizedError } from '../../errors/app-error.js';

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export const REFRESH_COOKIE_NAME = 'cinema_refresh_token';
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_DAYS = 7;

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 10;

export function getJwtSecretBytes() {
  const raw =
    process.env.JWT_ACCESS_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'dev-only-cinema-jwt-secret-key-at-least-32-bytes!');
  if (raw.length < 32) {
    throw new UnauthorizedError('Khóa ký JWT phải dài tối thiểu 32 byte');
  }
  return new TextEncoder().encode(raw);
}

export async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

export function hashOpaqueToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function generateOpaqueToken() {
  return crypto.randomBytes(48).toString('base64url');
}

export async function signAccessToken(user) {
  const secret = getJwtSecretBytes();
  const issuer = process.env.JWT_ISSUER || 'cinema-api';
  const audience = process.env.JWT_AUDIENCE || 'cinema-web';

  return new SignJWT({
    email: user.email,
    fullName: user.fullName,
    phone: user.phone ?? null,
    role: user.role,
    cinemaId: user.cinemaId ?? null,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(String(user.id))
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret);
}

export async function verifyAccessToken(token) {
  const secret = getJwtSecretBytes();
  const issuer = process.env.JWT_ISSUER || 'cinema-api';
  const audience = process.env.JWT_AUDIENCE || 'cinema-web';

  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      issuer,
      audience,
    });
    return payload;
  } catch {
    throw new UnauthorizedError('Token hết hạn hoặc không hợp lệ');
  }
}

export async function verifyGoogleIdToken(credential, options = {}) {
  const clientId = options.clientId ?? process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new BadRequestError('Đăng nhập Google chưa được cấu hình trên máy chủ');
  }

  try {
    const { payload } = await jwtVerify(credential, options.jwks || GOOGLE_JWKS, {
      algorithms: ['RS256'],
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
    });
    if (!payload.email || payload.email_verified !== true) {
      throw new UnauthorizedError('Tài khoản Google chưa xác thực email');
    }
    return {
      email: String(payload.email).trim().toLowerCase(),
      fullName: String(payload.name || payload.email.split('@')[0]).trim().slice(0, 120),
      googleSub: String(payload.sub || ''),
    };
  } catch (err) {
    if (err instanceof UnauthorizedError || err instanceof BadRequestError) {
      throw err;
    }
    throw new UnauthorizedError('Google ID token không hợp lệ hoặc đã hết hạn');
  }
}

/**
 * Safe user DTO — never exposes passwordHash or internal token hashes.
 */
export function toUserDto(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone ?? null,
    role: user.role,
    cinemaId: user.cinemaId ?? null,
    isVerified: Boolean(user.isVerified),
    isLocked: Boolean(user.isLocked),
    createdAt: user.createdAt ?? null,
  };
}

export function setRefreshCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/api/v1/auth',
  });
}
