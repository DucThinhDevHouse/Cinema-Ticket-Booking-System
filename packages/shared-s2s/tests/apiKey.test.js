import { describe, it, expect, vi } from 'vitest';
import { verifyApiKey, createApiKeyMiddleware } from '../src/apiKey.js';

describe('API key verification (timingSafeEqual)', () => {
  it('returns true for identical keys', () => {
    expect(verifyApiKey('my_secret_api_key_123456', 'my_secret_api_key_123456')).toBe(true);
  });

  it('returns false for same length mismatched keys', () => {
    expect(verifyApiKey('my_secret_api_key_123456', 'my_secret_api_key_123457')).toBe(false);
  });

  it('returns false for different length keys', () => {
    expect(verifyApiKey('short', 'very_long_expected_api_key')).toBe(false);
  });

  it('returns false when provided key is empty string', () => {
    expect(verifyApiKey('', 'expected_key_value')).toBe(false);
  });

  it('returns false when expected key is empty string', () => {
    expect(verifyApiKey('provided_key_value', '')).toBe(false);
  });

  it('returns false for null or undefined inputs', () => {
    expect(verifyApiKey(undefined, 'expected_key_value')).toBe(false);
    expect(verifyApiKey(null, 'expected_key_value')).toBe(false);
  });

  it('returns false for non string inputs', () => {
    expect(verifyApiKey(123456, '123456')).toBe(false);
  });

  it('handles multibyte UTF8 characters safely', () => {
    expect(verifyApiKey('khóa_bí_mật_123', 'khóa_bí_mật_123')).toBe(true);
    expect(verifyApiKey('khóa_bí_mật_123', 'khóa_bí_mật_124')).toBe(false);
  });

  it('middleware passes valid key and returns 401 on invalid key', () => {
    const middleware = createApiKeyMiddleware({ expectedKey: 'valid_internal_key_12345' });
    const next = vi.fn();
    const resOk = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    middleware({ get: () => 'valid_internal_key_12345' }, resOk, next);
    expect(next).toHaveBeenCalledTimes(1);

    const resFail = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    middleware({ get: () => 'wrong_key' }, resFail, vi.fn());
    expect(resFail.status).toHaveBeenCalledWith(401);
  });
});
