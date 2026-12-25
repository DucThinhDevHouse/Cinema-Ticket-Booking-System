import { describe, expect, it, vi } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  signAccessToken,
  toUserDto,
  verifyAccessToken,
  verifyGoogleIdToken,
  verifyPassword,
} from '../../src/modules/auth/auth.service.js';
import { authorize, scopeToCinema } from '../../src/middlewares/auth.js';
import { verifyOrigin } from '../../src/middlewares/csrf.js';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '../../src/errors/app-error.js';

describe('Auth service & security middlewares (unit)', () => {
  it('hashes and verifies passwords with bcrypt', async () => {
    const hash = await hashPassword('Secret@123');
    expect(hash).not.toBe('Secret@123');
    expect(await verifyPassword('Secret@123', hash)).toBe(true);
    expect(await verifyPassword('Wrong@123', hash)).toBe(false);
  });

  it('signs and verifies HS256 JWT access token with iss/aud/sub/role', async () => {
    const token = await signAccessToken({
      id: 42,
      email: 'u@cinema.vn',
      fullName: 'Test User',
      role: 'manager',
      cinemaId: 2,
    });
    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe('42');
    expect(payload.role).toBe('manager');
    expect(payload.cinemaId).toBe(2);
  });

  it('rejects tampered JWT payload with UnauthorizedError', async () => {
    const token = await signAccessToken({ id: 1, email: 'a@b.c', fullName: 'A', role: 'customer' });
    const [h, , s] = token.split('.');
    const fakePayload = Buffer.from(JSON.stringify({ sub: '1', role: 'admin' })).toString('base64url');
    await expect(verifyAccessToken(`${h}.${fakePayload}.${s}`)).rejects.toThrow(UnauthorizedError);
  });

  it('rejects alg:none JWT token with UnauthorizedError', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: '1', role: 'admin', iss: 'cinema-api', aud: 'cinema-web' })
    ).toString('base64url');
    await expect(verifyAccessToken(`${header}.${payload}.`)).rejects.toThrow(UnauthorizedError);
  });

  it('hashes opaque refresh tokens deterministically with SHA-256', () => {
    const raw = generateOpaqueToken();
    expect(raw.length).toBeGreaterThan(40);
    expect(hashOpaqueToken(raw)).toBe(hashOpaqueToken(raw));
    expect(hashOpaqueToken(raw)).not.toBe(raw);
  });

  it('toUserDto strips passwordHash and sensitive fields', () => {
    const dto = toUserDto({
      id: 1,
      email: 'a@cinema.vn',
      passwordHash: '$2b$10$secret',
      fullName: 'Alice',
      role: 'customer',
      isVerified: true,
      isLocked: false,
    });
    expect(dto.passwordHash).toBeUndefined();
    expect(dto.email).toBe('a@cinema.vn');
  });

  it('authorize allows permitted role and rejects others with 403', () => {
    const mw = authorize('admin', 'manager');
    const next = vi.fn();
    mw({ user: { id: 1, role: 'manager' } }, {}, next);
    expect(next).toHaveBeenCalledTimes(1);

    expect(() => mw({ user: { id: 2, role: 'customer' } }, {}, vi.fn())).toThrow(ForbiddenError);
  });

  it('scopeToCinema allows admin, allows matching manager, blocks mismatched manager', async () => {
    const mw = scopeToCinema((req) => req.targetCinemaId);

    const adminReq = { user: { id: 1, role: 'admin', cinemaId: null }, targetCinemaId: 2 };
    const nextAdmin = vi.fn();
    await mw(adminReq, {}, nextAdmin);
    expect(nextAdmin).toHaveBeenCalledTimes(1);

    const mgrOkReq = { user: { id: 2, role: 'manager', cinemaId: 1 }, targetCinemaId: 1 };
    const nextOk = vi.fn();
    await mw(mgrOkReq, {}, nextOk);
    expect(nextOk).toHaveBeenCalledTimes(1);

    const mgrBadReq = { user: { id: 2, role: 'manager', cinemaId: 1 }, targetCinemaId: 2 };
    await expect(mw(mgrBadReq, {}, vi.fn())).rejects.toThrow(ForbiddenError);
  });

  it('verifyOrigin blocks disallowed Origin header with 403', () => {
    const okReq = { get: (h) => (h === 'Origin' ? 'http://localhost:5173' : undefined) };
    const next = vi.fn();
    verifyOrigin(okReq, {}, next);
    expect(next).toHaveBeenCalledTimes(1);

    const evilReq = { get: (h) => (h === 'Origin' ? 'https://evil.example' : undefined) };
    expect(() => verifyOrigin(evilReq, {}, vi.fn())).toThrow(ForbiddenError);
  });

  it('verifyGoogleIdToken validates RS256 Google JWT and rejects unverified or misconfigured tokens', async () => {
    await expect(verifyGoogleIdToken('dummy.jwt.token', { clientId: '' })).rejects.toThrow(
      BadRequestError
    );

    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = await exportJWK(publicKey);
    jwk.kid = 'test-google-kid';
    const localJwks = createLocalJWKSet({ keys: [jwk] });
    const clientId = 'test-client-id.apps.googleusercontent.com';

    const validToken = await new SignJWT({
      email: 'GoogleUser@Gmail.com',
      email_verified: true,
      name: 'Google User',
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-google-kid' })
      .setIssuer('https://accounts.google.com')
      .setAudience(clientId)
      .setSubject('google-sub-123')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

    const profile = await verifyGoogleIdToken(validToken, { clientId, jwks: localJwks });
    expect(profile).toEqual({
      email: 'googleuser@gmail.com',
      fullName: 'Google User',
      googleSub: 'google-sub-123',
    });

    const unverifiedToken = await new SignJWT({
      email: 'unverified@gmail.com',
      email_verified: false,
      name: 'Unverified',
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-google-kid' })
      .setIssuer('https://accounts.google.com')
      .setAudience(clientId)
      .setSubject('google-sub-456')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

    await expect(
      verifyGoogleIdToken(unverifiedToken, { clientId, jwks: localJwks })
    ).rejects.toThrow(UnauthorizedError);

    await expect(
      verifyGoogleIdToken(validToken, { clientId: 'wrong-aud', jwks: localJwks })
    ).rejects.toThrow(UnauthorizedError);
  });
});
