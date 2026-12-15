import { z } from 'zod';
import { MAX_PAGE_SIZE } from '../constants/index.js';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
});

export const positiveIntIdSchema = z.coerce.number().int().positive();

export const bookingCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^CNM-[A-Z0-9]{6,10}$/, {
    error: 'Mã đặt chỗ không hợp lệ (ví dụ: CNM-AB12CD)',
  });

export const vietnamPhoneSchema = z
  .string()
  .trim()
  .regex(/^(0|\+84)(3|5|7|8|9)[0-9]{8}$/, {
    error: 'Số điện thoại Việt Nam không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84)',
  });
