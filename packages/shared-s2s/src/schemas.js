import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

const idToStringSchema = z.union([
  z.string().trim().min(1, 'bookingId is required'),
  z.number().int().positive().transform(String)
]);

export const createPaymentSessionSchema = z.object({
  bookingId: idToStringSchema,
  bookingCode: z.string().trim().min(4).max(32),
  amount: z.number().int().positive('amount must be positive'),
  currency: z.enum(['VND']).default('VND'),
  customerEmail: z.email(),
  returnUrl: z.url().optional()
});

export const confirmPaymentSchema = z.object({
  outcome: z.enum(['SUCCESS', 'FAILED']),
  failureReason: z.string().trim().max(200).optional()
});

export const refundPaymentSchema = z.object({
  amount: z.number().int().positive().optional(),
  reason: z.string().trim().max(300).optional()
});

export const sendVerificationEmailSchema = z.object({
  to: z.email(),
  fullName: z.string().trim().min(1).max(120),
  verifyUrl: z.url().refine(
    (value) => value.startsWith('http://') || value.startsWith('https://'),
    'verifyUrl must use http or https protocol'
  )
});

export const sendTicketEmailSchema = z.object({
  to: z.email(),
  customerName: z.string().trim().min(1).max(120),
  bookingCode: z.string().trim().min(4).max(32),
  movieTitle: z.string().trim().min(1).max(200),
  cinemaName: z.string().trim().min(1).max(120),
  roomName: z.string().trim().min(1).max(60),
  showtimeStart: z.string().datetime({ offset: true }),
  seats: z.array(z.string().trim().min(1).max(10)).min(1),
  totalAmount: z.number().int().nonnegative(),
  qrPayload: z.string().trim().min(4).max(256)
});

export const sendBookingCancelledEmailSchema = z.object({
  to: z.email(),
  customerName: z.string().trim().min(1).max(120),
  bookingCode: z.string().trim().min(4).max(32),
  movieTitle: z.string().trim().min(1).max(200),
  cinemaName: z.string().trim().min(1).max(120),
  showtimeStart: z.string().datetime({ offset: true }),
  refundAmount: z.number().int().nonnegative().default(0),
  reason: z.string().trim().max(300).optional()
});

export const sendPaymentOtpSchema = z.object({
  to: z.email(),
  bookingCode: z.string().trim().min(4).max(32),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  amount: z.number().int().nonnegative()
});

export const checkinScanSchema = z.object({
  code: z.string().trim().min(4, 'Ticket or booking code is required').max(128)
});

export const bookingLookupQuerySchema = z.object({
  code: z.string().trim().toUpperCase().min(4).max(32),
  contact: z.string().trim().min(3).max(255)
});

export const cancelBookingRequestSchema = z.object({
  contact: z.string().trim().min(3).max(255).optional(),
  reason: z.string().trim().max(300).optional()
});

export const guestLookupSchema = z.object({
  bookingCode: z.string().trim().min(4).max(32)
});

export const guestCancelSchema = z.object({
  bookingCode: z.string().trim().min(4).max(32),
  reason: z.string().trim().max(200).optional()
});

export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20)
});
