import {
  positiveIntIdSchema,
  seatHoldRequestSchema,
  seatReleaseRequestSchema,
  showtimeListQuerySchema,
} from '@cinema/shared';
import { z } from 'zod';
import { NotFoundError } from '../../errors/app-error.js';
import { parseParams, parseQuery } from '../../middlewares/validate.js';

const showtimeIdParamsSchema = z.object({ id: positiveIntIdSchema });

export function createShowtimesController(store) {
  return {
    async list(req, res) {
      const query = parseQuery(showtimeListQuerySchema, req.query);
      const { rows, total } = await store.listShowtimes(query);
      res.json({
        data: rows,
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    },

    async detail(req, res) {
      const { id } = parseParams(showtimeIdParamsSchema, req.params);
      const showtime = await store.findShowtimeById(id);
      if (!showtime) {
        throw new NotFoundError('Không tìm thấy suất chiếu');
      }
      res.json({ data: showtime });
    },

    async seats(req, res) {
      const { id } = parseParams(showtimeIdParamsSchema, req.params);
      const holdToken = req.get('X-Hold-Token') || req.query.holdToken || null;
      const seatMap = await store.getShowtimeSeats(id, { holdToken });
      if (!seatMap) {
        throw new NotFoundError('Không tìm thấy suất chiếu');
      }
      res.json({ data: seatMap });
    },

    async holdSeats(req, res) {
      const { id } = parseParams(showtimeIdParamsSchema, req.params);
      const holdToken = req.body.holdToken || req.get('X-Hold-Token') || null;
      const result = await store.holdSeats({
        showtimeId: id,
        seatIds: req.body.seatIds,
        holdToken,
        userId: req.user?.id ?? null,
      });
      res.status(201).json({ data: result });
    },

    async releaseSeats(req, res) {
      const { id } = parseParams(showtimeIdParamsSchema, req.params);
      const result = await store.releaseSeatHolds({
        showtimeId: id,
        holdToken: req.body.holdToken,
      });
      res.json({ data: result });
    },
  };
}

export { seatHoldRequestSchema, seatReleaseRequestSchema };
