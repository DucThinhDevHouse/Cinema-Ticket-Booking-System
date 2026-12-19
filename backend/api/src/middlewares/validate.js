import { z } from 'zod';
import { BadRequestError, ValidationError } from '../errors/app-error.js';

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError(z.flattenError(result.error).fieldErrors);
  }
  req.body = result.data;
  next();
};

export function parseQuery(schema, rawQuery) {
  const result = schema.safeParse(rawQuery);
  if (!result.success) {
    throw new BadRequestError(
      'Tham số truy vấn không hợp lệ',
      z.flattenError(result.error).fieldErrors
    );
  }
  return result.data;
}

export function parseParams(schema, rawParams) {
  const result = schema.safeParse(rawParams);
  if (!result.success) {
    throw new BadRequestError(
      'Tham số đường dẫn không hợp lệ',
      z.flattenError(result.error).fieldErrors
    );
  }
  return result.data;
}
