import { describe, expect, it } from 'vitest';
import { fromPgError } from '../../src/errors/pg-error.js';
import { genReqId } from '../../src/middlewares/request-id.js';
import { buildOpenApiDocument } from '../../src/config/openapi.js';
import { AppError, ConflictError, ValidationError } from '../../src/errors/app-error.js';

describe('API unit helpers (pg-error, request-id, openapi)', () => {
  it('maps PostgreSQL error codes to appropriate AppError subclasses', () => {
    const dup = fromPgError({ code: '23505', constraint: 'seat_holds_showtime_seat_unique' });
    expect(dup).toBeInstanceOf(ConflictError);
    expect(dup.status).toBe(409);

    const fk = fromPgError({ code: '23503' });
    expect(fk).toBeInstanceOf(ConflictError);

    const check = fromPgError({ code: '23514' });
    expect(check).toBeInstanceOf(ValidationError);
    expect(check.status).toBe(422);

    const notNull = fromPgError({ code: '23502' });
    expect(notNull).toBeInstanceOf(ValidationError);

    const badType = fromPgError({ code: '22P02' });
    expect(badType).toBeInstanceOf(AppError);
    expect(badType.status).toBe(400);

    const unknown = new Error('boom');
    expect(fromPgError(unknown)).toBe(unknown);
  });

  it('accepts valid X-Request-Id from proxy and generates UUID otherwise', () => {
    const headers = {};
    const res = { setHeader: (k, v) => (headers[k] = v) };

    const validId = genReqId({ headers: { 'x-request-id': 'req-from-proxy-1234' } }, res);
    expect(validId).toBe('req-from-proxy-1234');
    expect(headers['X-Request-Id']).toBe('req-from-proxy-1234');

    const generated = genReqId({ headers: { 'x-request-id': 'bad id!!' } }, res);
    expect(generated).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('builds a valid OpenAPI 3.1 document with all Person 2 endpoints', () => {
    const doc = buildOpenApiDocument();
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.paths['/api/v1/movies']).toBeTruthy();
    expect(doc.paths['/api/v1/movies/autocomplete']).toBeTruthy();
    expect(doc.paths['/api/v1/showtimes/{id}/seats']).toBeTruthy();
    expect(doc.paths['/api/v1/showtimes/{id}/seat-holds']).toBeTruthy();
    expect(doc.paths['/api/v1/pricing/calculate']).toBeTruthy();
    expect(doc.paths['/api/v1/bookings']).toBeTruthy();
    expect(doc.paths['/api/v1/bookings/lookup']).toBeTruthy();
    expect(doc.paths['/api/v1/bookings/{code}/cancel']).toBeTruthy();
  });
});
