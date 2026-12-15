import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4001),
  DATABASE_URL: z.string().min(1, 'PAYMENT_DATABASE_URL or DATABASE_URL is required'),
  API_BASE_URL: z.url().default('http://localhost:4000'),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  PAYMENT_API_KEY: z.string().min(16, 'PAYMENT_API_KEY must be at least 16 characters'),
  PAYMENT_WEBHOOK_HMAC_SECRET: z.string().min(16, 'PAYMENT_WEBHOOK_HMAC_SECRET must be at least 16 characters'),
  S2S_HTTP_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(5000)
});

export function loadPaymentEnv(source = process.env) {
  const parsed = envSchema.parse({
    NODE_ENV: source.NODE_ENV,
    PORT: source.PORT ?? source.PAYMENT_PORT,
    DATABASE_URL: source.PAYMENT_DATABASE_URL ?? source.DATABASE_URL,
    API_BASE_URL: source.API_BASE_URL ?? source.CORE_SERVICE_URL,
    CORS_ALLOWED_ORIGINS: source.CORS_ALLOWED_ORIGINS ?? source.CORS_ORIGIN,
    PAYMENT_API_KEY: source.PAYMENT_API_KEY ?? source.S2S_API_KEY,
    PAYMENT_WEBHOOK_HMAC_SECRET: source.PAYMENT_WEBHOOK_HMAC_SECRET ?? source.PAYMENT_WEBHOOK_SECRET,
    S2S_HTTP_TIMEOUT_MS: source.S2S_HTTP_TIMEOUT_MS,
    DB_STATEMENT_TIMEOUT_MS: source.DB_STATEMENT_TIMEOUT_MS
  });

  return {
    ...parsed,
    PAYMENT_PORT: parsed.PORT,
    PAYMENT_DATABASE_URL: parsed.DATABASE_URL,
    CORE_SERVICE_URL: parsed.API_BASE_URL,
    CORS_ORIGIN: parsed.CORS_ALLOWED_ORIGINS,
    S2S_API_KEY: parsed.PAYMENT_API_KEY,
    PAYMENT_WEBHOOK_SECRET: parsed.PAYMENT_WEBHOOK_HMAC_SECRET
  };
}
