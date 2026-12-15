import { z } from 'zod';
import {
  MAX_PAGE_SIZE,
  MAX_SEATS_PER_BOOKING,
  MOVIE_FORMATS,
  SHOWTIME_STATUSES,
  TIME_SLOTS,
} from '../constants/index.js';

export const showtimeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
  movieId: z.coerce.number().int().positive().optional(),
  cinemaId: z.coerce.number().int().positive().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      error: 'Ngày chiếu phải có định dạng YYYY-MM-DD',
    })
    .optional(),
  format: z.enum(MOVIE_FORMATS).optional(),
  timeSlot: z.enum(TIME_SLOTS).optional(),
  status: z
    .enum([
      SHOWTIME_STATUSES.SCHEDULED,
      SHOWTIME_STATUSES.ON_SALE,
      SHOWTIME_STATUSES.STARTED,
      SHOWTIME_STATUSES.COMPLETED,
      SHOWTIME_STATUSES.CANCELLED,
    ])
    .optional(),
});

export const seatHoldRequestSchema = z.object({
  seatIds: z
    .array(z.coerce.number().int().positive())
    .min(1, { error: 'Vui lòng chọn ít nhất 1 ghế' })
    .max(MAX_SEATS_PER_BOOKING, {
      error: `Chỉ được giữ tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi lần đặt`,
    })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'Danh sách ghế không được chứa ghế trùng lặp',
    }),
  holdToken: z.string().trim().min(8).max(128).optional(),
});

export const seatReleaseRequestSchema = z.object({
  holdToken: z.string().trim().min(8).max(128),
});
