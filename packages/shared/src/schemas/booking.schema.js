import { z } from 'zod';
import { MAX_SEATS_PER_BOOKING } from '../constants/index.js';
import { bookingCodeSchema, vietnamPhoneSchema } from './common.schema.js';
import { concessionOrderItemSchema } from './pricing.schema.js';

export const bookingCustomerInfoSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { error: 'Họ và tên phải có ít nhất 2 ký tự' })
    .max(120, { error: 'Họ và tên tối đa 120 ký tự' }),
  email: z.email({ error: 'Địa chỉ email không hợp lệ' }).max(255),
  phone: vietnamPhoneSchema,
});

export const createBookingRequestSchema = z.object({
  showtimeId: z.coerce.number().int().positive(),
  seatIds: z
    .array(z.coerce.number().int().positive())
    .min(1, { error: 'Vui lòng chọn ít nhất 1 ghế' })
    .max(MAX_SEATS_PER_BOOKING, {
      error: `Chỉ được đặt tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi đơn`,
    })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'Danh sách ghế không được trùng lặp',
    }),
  concessions: z.array(concessionOrderItemSchema).max(20).default([]),
  holdToken: z.string().trim().min(8).max(128).optional(),
  customerInfo: bookingCustomerInfoSchema,
});

export const bookingLookupQuerySchema = z.object({
  code: bookingCodeSchema,
  contact: z
    .string()
    .trim()
    .min(3, { error: 'Vui lòng nhập email hoặc số điện thoại đã dùng khi đặt vé' })
    .max(255),
});

export const cancelBookingRequestSchema = z.object({
  contact: z.string().trim().min(3).max(255).optional(),
  reason: z.string().trim().max(300).optional(),
});
