import express from 'express';
import { z } from 'zod';
import { authenticate, authorize, scopeToCinema } from '../../middlewares/auth.js';
import { cacheControl } from '../../middlewares/cache-control.js';
import { validateBody } from '../../middlewares/validate.js';
import { NotFoundError } from '../../errors/app-error.js';
import { hashPassword, toUserDto } from '../auth/auth.service.js';

const cinemaSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(160).optional(),
  address: z.string().trim().min(5).max(255),
  city: z.string().trim().min(2).max(100).default('TP. Hồ Chí Minh'),
  phone: z.string().trim().max(20).optional().nullable(),
  isActive: z.boolean().optional(),
});

const roomSchema = z.object({
  cinemaId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(100),
  format: z.enum(['2D', '3D', 'IMAX']).default('2D'),
  totalRows: z.coerce.number().int().min(1).max(26),
  totalCols: z.coerce.number().int().min(1).max(30),
  isActive: z.boolean().optional(),
});

const seatsReplaceSchema = z.object({
  seats: z
    .array(
      z.object({
        rowLabel: z.string().trim().min(1).max(5),
        colNumber: z.coerce.number().int().min(1).max(30),
        seatCode: z.string().trim().min(2).max(10),
        seatType: z.enum(['standard', 'vip', 'couple']).default('standard'),
        isActive: z.boolean().default(true),
      })
    )
    .min(1),
});

const genreSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).optional(),
});

const movieSchema = z.object({
  title: z.string().trim().min(1).max(200),
  originalTitle: z.string().trim().max(200).optional().nullable(),
  slug: z.string().trim().max(220).optional(),
  synopsis: z.string().trim().min(10),
  durationMinutes: z.coerce.number().int().min(15).max(400),
  releaseDate: z.string().trim().min(8),
  ageRating: z.enum(['P', 'K', 'T13', 'T16', 'T18']).default('P'),
  director: z.string().trim().max(120).optional().nullable(),
  castList: z.string().trim().optional().nullable(),
  posterUrl: z.string().trim().url('URL poster không hợp lệ'),
  backdropUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
  trailerUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
  rating: z.coerce.number().min(0).max(10).optional(),
  status: z.enum(['now_showing', 'coming_soon', 'ended']).default('now_showing'),
  formats: z.array(z.enum(['2D', '3D', 'IMAX'])).min(1).default(['2D']),
  genreIds: z.array(z.coerce.number().int().positive()).optional(),
});

const showtimeSchema = z.object({
  movieId: z.coerce.number().int().positive(),
  roomId: z.coerce.number().int().positive(),
  format: z.enum(['2D', '3D', 'IMAX']).optional(),
  language: z.string().trim().max(60).default('Phụ đề tiếng Việt'),
  startTime: z.string().datetime({ offset: true }).or(z.string().min(10)),
  basePrice: z.coerce.number().int().min(0),
  status: z.enum(['draft', 'on_sale', 'started', 'completed', 'cancelled']).default('on_sale'),
});

const showtimeUpdateSchema = z.object({
  format: z.enum(['2D', '3D', 'IMAX']).optional(),
  language: z.string().trim().max(60).optional(),
  startTime: z.string().min(10).optional(),
  basePrice: z.coerce.number().int().min(0).optional(),
  status: z.enum(['draft', 'on_sale', 'started', 'completed', 'cancelled']).optional(),
});

const priceRuleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  seatType: z.enum(['standard', 'vip', 'couple']),
  format: z.enum(['2D', '3D', 'IMAX']).optional().nullable(),
  basePrice: z.coerce.number().int().min(0),
  weekendSurcharge: z.coerce.number().int().min(0).default(15000),
  primeTimeSurcharge: z.coerce.number().int().min(0).default(10000),
  isActive: z.boolean().optional(),
});

const concessionSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().min(2),
  price: z.coerce.number().int().min(0),
  imageUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
  category: z.enum(['combo', 'popcorn', 'drink', 'snack']).default('combo'),
  isActive: z.boolean().optional(),
});

const createUserAdminSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).optional().nullable(),
  role: z.enum(['customer', 'staff', 'manager', 'admin']).default('staff'),
  cinemaId: z.coerce.number().int().positive().optional().nullable(),
  isVerified: z.boolean().default(true),
});

const updateUserAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  role: z.enum(['customer', 'staff', 'manager', 'admin']).optional(),
  cinemaId: z.coerce.number().int().positive().optional().nullable(),
  isVerified: z.boolean().optional(),
  isLocked: z.boolean().optional(),
});

export function createAdminRouter(store) {
  const router = express.Router();

  // ─── Cinemas (Admin) ───────────────────────────────────────────
  router.post(
    '/cinemas',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(cinemaSchema),
    async (req, res) => {
      const created = await store.createCinema(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/cinemas/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(cinemaSchema.partial()),
    async (req, res) => {
      const updated = await store.updateCinema(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/cinemas/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deleteCinema(req.params.id);
      res.json({ data: result });
    }
  );

  // ─── Rooms & Seats (Admin & Manager scoped) ────────────────────
  router.get(
    '/rooms',
    authenticate,
    authorize('admin', 'manager', 'staff'),
    scopeToCinema((req) => req.query.cinemaId || null),
    cacheControl('no-store'),
    async (req, res) => {
      const cinemaId = req.scopedCinemaId ?? (req.query.cinemaId ? Number(req.query.cinemaId) : undefined);
      const rooms = await store.listRooms({ cinemaId });
      res.json({ data: rooms });
    }
  );

  router.get(
    '/rooms/:id',
    authenticate,
    authorize('admin', 'manager', 'staff'),
    scopeToCinema(async (req) => {
      const room = await store.getRoomById(req.params.id);
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      req._resolvedRoom = room;
      return room.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const room = req._resolvedRoom ?? (await store.getRoomById(req.params.id));
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      res.json({ data: room });
    }
  );

  router.post(
    '/rooms',
    authenticate,
    authorize('admin', 'manager'),
    validateBody(roomSchema),
    scopeToCinema((req) => req.body.cinemaId),
    cacheControl('no-store'),
    async (req, res) => {
      const created = await store.createRoom(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/rooms/:id',
    authenticate,
    authorize('admin', 'manager'),
    validateBody(roomSchema.partial()),
    scopeToCinema(async (req) => {
      const room = await store.getRoomById(req.params.id);
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      return room.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const updated = await store.updateRoom(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/rooms/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deleteRoom(req.params.id);
      res.json({ data: result });
    }
  );

  router.put(
    '/rooms/:id/seats',
    authenticate,
    authorize('admin', 'manager'),
    validateBody(seatsReplaceSchema),
    scopeToCinema(async (req) => {
      const room = await store.getRoomById(req.params.id);
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      return room.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const seats = await store.replaceRoomSeats(req.params.id, req.body.seats);
      res.json({ data: seats });
    }
  );

  // ─── Genres & Movies (Admin) ───────────────────────────────────
  router.post(
    '/genres',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(genreSchema),
    async (req, res) => {
      const created = await store.createGenre(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.post(
    '/movies',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(movieSchema),
    async (req, res) => {
      const created = await store.createMovie(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/movies/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(movieSchema.partial()),
    async (req, res) => {
      const updated = await store.updateMovie(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/movies/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deleteMovie(req.params.id);
      res.json({ data: result });
    }
  );

  // ─── Showtimes (Admin & Manager scoped) ────────────────────────
  router.post(
    '/showtimes',
    authenticate,
    authorize('admin', 'manager'),
    validateBody(showtimeSchema),
    scopeToCinema(async (req) => {
      const room = await store.getRoomById(req.body.roomId);
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      return room.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const created = await store.createShowtime(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/showtimes/:id',
    authenticate,
    authorize('admin', 'manager'),
    validateBody(showtimeUpdateSchema),
    scopeToCinema(async (req) => {
      const st = await store.getShowtimeById(req.params.id);
      if (!st) throw new NotFoundError('Không tìm thấy suất chiếu');
      return st.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const updated = await store.updateShowtime(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/showtimes/:id',
    authenticate,
    authorize('admin', 'manager'),
    scopeToCinema(async (req) => {
      const st = await store.getShowtimeById(req.params.id);
      if (!st) throw new NotFoundError('Không tìm thấy suất chiếu');
      return st.cinemaId;
    }),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deleteShowtime(req.params.id);
      res.json({ data: result });
    }
  );

  // ─── Price Rules & Concessions (Admin) ─────────────────────────
  router.post(
    '/price-rules',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(priceRuleSchema),
    async (req, res) => {
      const created = await store.createPriceRule(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/price-rules/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(priceRuleSchema.partial()),
    async (req, res) => {
      const updated = await store.updatePriceRule(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/price-rules/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deletePriceRule(req.params.id);
      res.json({ data: result });
    }
  );

  router.post(
    '/concessions',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(concessionSchema),
    async (req, res) => {
      const created = await store.createConcession(req.body);
      res.status(201).json({ data: created });
    }
  );

  router.patch(
    '/concessions/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(concessionSchema.partial()),
    async (req, res) => {
      const updated = await store.updateConcession(req.params.id, req.body);
      res.json({ data: updated });
    }
  );

  router.delete(
    '/concessions/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const result = await store.deleteConcession(req.params.id);
      res.json({ data: result });
    }
  );

  // ─── Users (Admin) ─────────────────────────────────────────────
  router.get(
    '/users',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
      const result = await store.listUsers({
        role: req.query.role || undefined,
        cinemaId: req.query.cinemaId ? Number(req.query.cinemaId) : undefined,
        q: req.query.q || undefined,
        page,
        pageSize,
      });
      res.json({
        data: result.items.map(toUserDto),
        pagination: result.pagination,
      });
    }
  );

  router.post(
    '/users',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(createUserAdminSchema),
    async (req, res) => {
      const passwordHash = await hashPassword(req.body.password);
      const user = await store.createUser({
        email: req.body.email,
        passwordHash,
        fullName: req.body.fullName,
        phone: req.body.phone ?? null,
        role: req.body.role,
        cinemaId: req.body.cinemaId ?? null,
        isVerified: req.body.isVerified,
      });
      res.status(201).json({ data: toUserDto(user) });
    }
  );

  router.patch(
    '/users/:id',
    authenticate,
    authorize('admin'),
    cacheControl('no-store'),
    validateBody(updateUserAdminSchema),
    async (req, res) => {
      const updated = await store.updateUser(req.params.id, req.body);
      if (req.body.isLocked === true) {
        await store.revokeAllUserRefreshTokens(updated.id);
      }
      res.json({ data: toUserDto(updated) });
    }
  );

  // ─── Admin Bookings & Reports (Admin & Manager scoped) ─────────
  router.get(
    '/admin/bookings',
    authenticate,
    authorize('admin', 'manager'),
    scopeToCinema((req) => req.query.cinemaId || null),
    cacheControl('no-store'),
    async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
      const cinemaId = req.scopedCinemaId ?? (req.query.cinemaId ? Number(req.query.cinemaId) : undefined);
      const result = await store.listAdminBookings({
        cinemaId,
        status: req.query.status || undefined,
        page,
        pageSize,
      });
      res.json({ data: result.items, pagination: result.pagination });
    }
  );

  router.get(
    '/reports/summary',
    authenticate,
    authorize('admin', 'manager'),
    scopeToCinema((req) => req.query.cinemaId || null),
    cacheControl('no-store'),
    async (req, res) => {
      const cinemaId = req.scopedCinemaId ?? (req.query.cinemaId ? Number(req.query.cinemaId) : undefined);
      const summary = await store.getReportsSummary({
        cinemaId,
        from: req.query.from || undefined,
        to: req.query.to || undefined,
      });
      res.json({ data: summary });
    }
  );

  return router;
}
