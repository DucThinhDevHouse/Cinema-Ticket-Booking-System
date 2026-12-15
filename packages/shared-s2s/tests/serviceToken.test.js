import { describe, it, expect, beforeAll, vi } from 'vitest';
import {
  generateEd25519KeyPair,
  signServiceToken,
  verifyServiceToken,
  createServiceTokenMiddleware
} from '../src/serviceToken.js';

let keyPair;
let otherKeyPair;

beforeAll(async () => {
  keyPair = await generateEd25519KeyPair();
  otherKeyPair = await generateEd25519KeyPair();
});

describe('Ed25519 service token (jose)', () => {
  it('signs and verifies a valid token with matching aud and scope', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'notifications:send'
    });
    const payload = await verifyServiceToken({
      token,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service',
      requiredScope: 'notifications:send'
    });
    expect(payload.aud).toBe('notification-service');
    expect(payload.scope).toBe('notifications:send');
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(60);
  });

  it('clamps expiration to maximum 60 seconds', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'notifications:send',
      expiresInSeconds: 3600
    });
    const payload = await verifyServiceToken({
      token,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service'
    });
    expect(payload.exp - payload.iat).toBe(60);
  });

  it('rejects token with wrong audience', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'payment-service',
      scope: 'notifications:send'
    });
    await expect(verifyServiceToken({
      token,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service'
    })).rejects.toThrow();
  });

  it('rejects token with missing required scope', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'payments:read'
    });
    await expect(verifyServiceToken({
      token,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service',
      requiredScope: 'notifications:send'
    })).rejects.toMatchObject({ code: 'INSUFFICIENT_SCOPE' });
  });

  it('accepts token containing multiple space separated scopes', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'notifications:read notifications:send'
    });
    const payload = await verifyServiceToken({
      token,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service',
      requiredScope: 'notifications:send'
    });
    expect(payload.iss).toBe('core-service');
  });

  it('rejects token verified against a different public key', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'notifications:send'
    });
    await expect(verifyServiceToken({
      token,
      publicKeyPem: otherKeyPair.publicKeyPem,
      expectedAudience: 'notification-service'
    })).rejects.toThrow();
  });

  it('rejects tampered JWT string', async () => {
    const token = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'notifications:send'
    });
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
    await expect(verifyServiceToken({
      token: tampered,
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service'
    })).rejects.toThrow();
  });

  it('throws when signing without required fields', async () => {
    await expect(signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: '',
      scope: 'notifications:send'
    })).rejects.toThrow('Missing required fields');
  });

  it('middleware returns 401 on wrong aud and 403 on wrong scope', async () => {
    const middleware = createServiceTokenMiddleware({
      publicKeyPem: keyPair.publicKeyPem,
      expectedAudience: 'notification-service',
      requiredScope: 'notifications:send'
    });

    const wrongAudToken = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'wrong-service',
      scope: 'notifications:send'
    });
    const wrongScopeToken = await signServiceToken({
      privateKeyPem: keyPair.privateKeyPem,
      issuer: 'core-service',
      audience: 'notification-service',
      scope: 'other:scope'
    });

    const makeRes = () => {
      const res = { statusCode: 200 };
      res.status = vi.fn((code) => {
        res.statusCode = code;
        return res;
      });
      res.json = vi.fn(() => res);
      return res;
    };

    const res401 = makeRes();
    await middleware({ get: () => `Bearer ${wrongAudToken}` }, res401, vi.fn());
    expect(res401.statusCode).toBe(401);

    const res403 = makeRes();
    await middleware({ get: () => `Bearer ${wrongScopeToken}` }, res403, vi.fn());
    expect(res403.statusCode).toBe(403);
  });

  it('supports base64 encoded PEM keys matching repo-nhom env format', async () => {
    const privateBase64 = Buffer.from(keyPair.privateKeyPem, 'utf8').toString('base64');
    const publicBase64 = Buffer.from(keyPair.publicKeyPem, 'utf8').toString('base64');

    const token = await signServiceToken({
      privateKeyPem: privateBase64,
      issuer: 'cinema-api',
      audience: 'notification-service',
      scope: 'notifications:send'
    });
    const payload = await verifyServiceToken({
      token,
      publicKeyPem: publicBase64,
      expectedAudience: 'notification-service',
      requiredScope: 'notifications:send'
    });
    expect(payload.iss).toBe('cinema-api');
  });
});
