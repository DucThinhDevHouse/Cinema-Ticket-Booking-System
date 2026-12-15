import { z } from 'zod';
import { MAX_SEATS_PER_BOOKING } from '../constants/index.js';

export const concessionOrderItemSchema = z.object({
  concessionId: z.coerce.number().int().positive(),
  quantity: z.coerce
    .number()
    .int()
    .min(1, { error: 'Số lượng combo tối thiểu là 1' })
    .max(20, { error: 'Số lượng mỗi combo tối đa là 20' }),
});

export const pricingCalculateRequestSchema = z.object({
  showtimeId: z.coerce.number().int().positive(),
  seatIds: z
    .array(z.coerce.number().int().positive())
    .min(1, { error: 'Vui lòng chọn ít nhất 1 ghế để tính giá' })
    .max(MAX_SEATS_PER_BOOKING, {
      error: `Chỉ được đặt tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi đơn`,
    })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'Danh sách ghế bị trùng lặp',
    }),
  concessions: z.array(concessionOrderItemSchema).max(20).default([]),
});
