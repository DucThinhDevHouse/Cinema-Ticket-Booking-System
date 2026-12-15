import { z } from 'zod';
import {
  MAX_PAGE_SIZE,
  MOVIE_FORMATS,
  MOVIE_STATUSES,
} from '../constants/index.js';

export const MOVIE_SORTS = Object.freeze([
  'releaseDate',
  '-releaseDate',
  'title',
  '-title',
  'rating',
  '-rating',
  'durationMinutes',
  '-durationMinutes',
]);

export const movieListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
  q: z.string().trim().min(1).max(100).optional(),
  status: z
    .enum([
      MOVIE_STATUSES.NOW_SHOWING,
      MOVIE_STATUSES.COMING_SOON,
      MOVIE_STATUSES.ENDED,
    ])
    .optional(),
  genre: z.string().trim().min(1).max(60).optional(),
  format: z.enum(MOVIE_FORMATS).optional(),
  sort: z.enum(MOVIE_SORTS).default('-releaseDate'),
});

export const movieAutocompleteQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, { error: 'Vui lòng nhập từ khóa tìm kiếm' })
    .max(100),
  limit: z.coerce.number().int().min(1).max(15).default(6),
});
