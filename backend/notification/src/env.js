import { z } from 'zod';

const booleanEnvSchema = z.preprocess((val) => {
  if (typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === '') {
      return false;
    }
  }
  return val;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4002),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  SERVICE_JWT_PUBLIC_KEY_BASE64: z.string().trim().min(1, 'SERVICE_JWT_PUBLIC_KEY_BASE64 is required'),
  SMTP_HOST: z.string().trim().min(1).default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: booleanEnvSchema.default(false),
  SMTP_USER: z.string().trim().optional().default(''),
  SMTP_PASS: z.string().trim().optional().default(''),
  BREVO_API_KEY: z.string().trim().optional().default(''),
  RESEND_API_KEY: z.string().trim().optional().default(''),
  SMTP_FROM: z.string().trim().min(1).default('Cinema Ticket Booking <no-reply@cinema.local>'),
  SMTP_CONNECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  SMTP_GREETING_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  SMTP_SOCKET_TIMEOUT_MS: z.coerce.number().int().positive().default(20000)
});

export function loadNotificationEnv(source = process.env) {
  const parsed = envSchema.parse({
    NODE_ENV: source.NODE_ENV,
    PORT: source.PORT ?? source.NOTIFICATION_PORT,
    CORS_ALLOWED_ORIGINS: source.CORS_ALLOWED_ORIGINS ?? source.CORS_ORIGIN,
    SERVICE_JWT_PUBLIC_KEY_BASE64: source.SERVICE_JWT_PUBLIC_KEY_BASE64 ?? source.S2S_ED25519_PUBLIC_KEY_PEM,
    SMTP_HOST: source.SMTP_HOST,
    SMTP_PORT: source.SMTP_PORT,
    SMTP_SECURE: source.SMTP_SECURE,
    SMTP_USER: source.SMTP_USER,
    SMTP_PASS: source.SMTP_PASS,
    BREVO_API_KEY: source.BREVO_API_KEY,
    RESEND_API_KEY: source.RESEND_API_KEY,
    SMTP_FROM: source.SMTP_FROM ?? source.MAIL_FROM,
    SMTP_CONNECTION_TIMEOUT_MS: source.SMTP_CONNECTION_TIMEOUT_MS,
    SMTP_GREETING_TIMEOUT_MS: source.SMTP_GREETING_TIMEOUT_MS,
    SMTP_SOCKET_TIMEOUT_MS: source.SMTP_SOCKET_TIMEOUT_MS
  });

  return {
    ...parsed,
    NOTIFICATION_PORT: parsed.PORT,
    CORS_ORIGIN: parsed.CORS_ALLOWED_ORIGINS,
    S2S_ED25519_PUBLIC_KEY_PEM: parsed.SERVICE_JWT_PUBLIC_KEY_BASE64,
    MAIL_FROM: parsed.SMTP_FROM
  };
}
