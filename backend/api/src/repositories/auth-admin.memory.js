import bcrypt from 'bcrypt';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../errors/app-error.js';

const DEMO_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 10;
const DEMO_HASHES = {
  admin: bcrypt.hashSync('Admin@123', DEMO_ROUNDS),
  manager: bcrypt.hashSync('Manager@123', DEMO_ROUNDS),
  staff: bcrypt.hashSync('Staff@123', DEMO_ROUNDS),
  customer: bcrypt.hashSync('Customer@123', DEMO_ROUNDS),
};

function slugify(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function createMemoryAuthAdminMethods({
  state,
  genreById,
  cinemaById,
  roomById,
  movieById,
  hydrateMovie,
  hydrateShowtime,
}) {
  // Initialize auth & audit collections in state
  state.users = [
    {
      id: 1,
      email: 'admin@cinema.vn',
      passwordHash: DEMO_HASHES.admin,
      fullName: 'Quản trị viên Hệ thống',
      phone: '0901000001',
      role: 'admin',
      cinemaId: null,
      isVerified: true,
      isLocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 2,
      email: 'manager@cinema.vn',
      passwordHash: DEMO_HASHES.manager,
      fullName: 'Quản lý Cụm Rạp 1',
      phone: '0901000002',
      role: 'manager',
      cinemaId: state.cinemas[0]?.id ?? 1,
      isVerified: true,
      isLocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 3,
      email: 'staff@cinema.vn',
      passwordHash: DEMO_HASHES.staff,
      fullName: 'Nhân viên Soát Vé 1',
      phone: '0901000003',
      role: 'staff',
      cinemaId: state.cinemas[0]?.id ?? 1,
      isVerified: true,
      isLocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 4,
      email: 'customer@cinema.vn',
      passwordHash: DEMO_HASHES.customer,
      fullName: 'Nguyễn Văn Khách',
      phone: '0901000004',
      role: 'customer',
      cinemaId: null,
      isVerified: true,
      isLocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  state.refreshTokens = [];
  state.emailVerificationTokens = [];
  state.passwordResetTokens = [];
  state.auditLogs = [];

  let nextUserId = state.users.length + 1;
  let nextRefreshId = 1;
  let nextCinemaId = Math.max(0, ...state.cinemas.map((c) => c.id)) + 1;
  let nextRoomId = Math.max(0, ...state.rooms.map((r) => r.id)) + 1;
  let nextSeatId = Math.max(0, ...state.seats.map((s) => s.id)) + 1;
  let nextGenreId = Math.max(0, ...state.genres.map((g) => g.id)) + 1;
  let nextMovieId = Math.max(0, ...state.movies.map((m) => m.id)) + 1;
  let nextShowtimeId = Math.max(0, ...state.showtimes.map((s) => s.id)) + 1;
  let nextPriceRuleId = Math.max(0, ...state.priceRules.map((p) => p.id)) + 1;
  let nextConcessionId = Math.max(0, ...state.concessions.map((c) => c.id)) + 1;

  return {
    // ─── Auth & Users ─────────────────────────────────────────────
    async findUserByEmail(email) {
      const normalized = String(email ?? '').trim().toLowerCase();
      return state.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
    },

    async findUserById(id) {
      return state.users.find((u) => u.id === Number(id)) ?? null;
    },

    async createUser({
      email,
      passwordHash,
      fullName,
      phone = null,
      role = 'customer',
      cinemaId = null,
      isVerified = false,
    }) {
      const normalized = String(email).trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
        throw new ConflictError('Email đã được sử dụng');
      }
      const now = new Date().toISOString();
      const user = {
        id: nextUserId++,
        email: normalized,
        passwordHash,
        fullName,
        phone,
        role,
        cinemaId: cinemaId ? Number(cinemaId) : null,
        isVerified,
        isLocked: false,
        createdAt: now,
        updatedAt: now,
      };
      state.users.push(user);
      return user;
    },

    async updateUser(id, patch) {
      const user = state.users.find((u) => u.id === Number(id));
      if (!user) throw new NotFoundError('Không tìm thấy người dùng');
      if (patch.fullName !== undefined) user.fullName = patch.fullName;
      if (patch.phone !== undefined) user.phone = patch.phone;
      if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
      if (patch.role !== undefined) user.role = patch.role;
      if (patch.cinemaId !== undefined) {
        user.cinemaId = patch.cinemaId ? Number(patch.cinemaId) : null;
      }
      if (patch.isVerified !== undefined) user.isVerified = Boolean(patch.isVerified);
      if (patch.isLocked !== undefined) user.isLocked = Boolean(patch.isLocked);
      user.updatedAt = new Date().toISOString();
      return user;
    },

    async listUsers({ role, cinemaId, q, page = 1, pageSize = 20 } = {}) {
      let items = [...state.users];
      if (role) items = items.filter((u) => u.role === role);
      if (cinemaId) items = items.filter((u) => u.cinemaId === Number(cinemaId));
      if (q) {
        const needle = q.trim().toLowerCase();
        items = items.filter(
          (u) =>
            u.email.toLowerCase().includes(needle) ||
            u.fullName.toLowerCase().includes(needle) ||
            (u.phone && u.phone.includes(needle))
        );
      }
      const total = items.length;
      const start = (page - 1) * pageSize;
      return {
        items: items.slice(start, start + pageSize),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    // ─── Refresh Tokens (Rotation & Reuse Detection) ──────────────
    async createRefreshToken({ userId, familyId, tokenHash, expiresAt, userAgent, ipAddress }) {
      const rec = {
        id: nextRefreshId++,
        userId: Number(userId),
        familyId,
        tokenHash,
        expiresAt: new Date(expiresAt).toISOString(),
        revokedAt: null,
        replacedByHash: null,
        userAgent: userAgent ?? null,
        ipAddress: ipAddress ?? null,
        createdAt: new Date().toISOString(),
      };
      state.refreshTokens.push(rec);
      return rec;
    },

    async findRefreshTokenByHash(tokenHash) {
      return state.refreshTokens.find((t) => t.tokenHash === tokenHash) ?? null;
    },

    async markRefreshTokenReplaced(tokenHash, replacedByHash) {
      const rec = state.refreshTokens.find((t) => t.tokenHash === tokenHash);
      if (rec) {
        rec.revokedAt = new Date().toISOString();
        rec.replacedByHash = replacedByHash;
      }
    },

    async revokeRefreshTokenFamily(familyId) {
      const now = new Date().toISOString();
      for (const rec of state.refreshTokens) {
        if (rec.familyId === familyId && !rec.revokedAt) {
          rec.revokedAt = now;
        }
      }
    },

    async revokeAllUserRefreshTokens(userId) {
      const now = new Date().toISOString();
      for (const rec of state.refreshTokens) {
        if (rec.userId === Number(userId) && !rec.revokedAt) {
          rec.revokedAt = now;
        }
      }
    },

    // ─── Email Verification & Password Reset Tokens ───────────────
    async createEmailVerificationToken({ userId, tokenHash, expiresAt }) {
      const rec = {
        id: state.emailVerificationTokens.length + 1,
        userId: Number(userId),
        tokenHash,
        expiresAt: new Date(expiresAt).toISOString(),
        usedAt: null,
        createdAt: new Date().toISOString(),
      };
      state.emailVerificationTokens.push(rec);
      return rec;
    },

    async consumeEmailVerificationToken(tokenHash) {
      const rec = state.emailVerificationTokens.find((t) => t.tokenHash === tokenHash);
      if (!rec || rec.usedAt || new Date(rec.expiresAt).getTime() <= Date.now()) {
        return null;
      }
      rec.usedAt = new Date().toISOString();
      return rec;
    },

    async createPasswordResetToken({ userId, tokenHash, expiresAt }) {
      const rec = {
        id: state.passwordResetTokens.length + 1,
        userId: Number(userId),
        tokenHash,
        expiresAt: new Date(expiresAt).toISOString(),
        usedAt: null,
        createdAt: new Date().toISOString(),
      };
      state.passwordResetTokens.push(rec);
      return rec;
    },

    async consumePasswordResetToken(tokenHash) {
      const rec = state.passwordResetTokens.find((t) => t.tokenHash === tokenHash);
      if (!rec || rec.usedAt || new Date(rec.expiresAt).getTime() <= Date.now()) {
        return null;
      }
      rec.usedAt = new Date().toISOString();
      return rec;
    },

    async logAudit({ userId = null, action, resource, resourceId = null, metadata = null, ipAddress = null }) {
      state.auditLogs.push({
        id: state.auditLogs.length + 1,
        userId,
        action,
        resource,
        resourceId: resourceId != null ? String(resourceId) : null,
        metadata,
        ipAddress,
        createdAt: new Date().toISOString(),
      });
    },

    // ─── Cinemas CRUD ─────────────────────────────────────────────
    async getCinemaById(id) {
      return cinemaById.get(Number(id)) ?? null;
    },

    async createCinema({ name, slug, address, city = 'TP. Hồ Chí Minh', phone = null, isActive = true }) {
      const finalSlug = slug ? slugify(slug) : slugify(name);
      if (state.cinemas.some((c) => c.slug === finalSlug)) {
        throw new ConflictError('Slug cụm rạp đã tồn tại');
      }
      const cinema = {
        id: nextCinemaId++,
        name,
        slug: finalSlug,
        address,
        city,
        phone,
        isActive,
      };
      state.cinemas.push(cinema);
      cinemaById.set(cinema.id, cinema);
      return cinema;
    },

    async updateCinema(id, patch) {
      const cinema = cinemaById.get(Number(id));
      if (!cinema) throw new NotFoundError('Không tìm thấy cụm rạp');
      if (patch.slug) {
        const s = slugify(patch.slug);
        if (state.cinemas.some((c) => c.slug === s && c.id !== cinema.id)) {
          throw new ConflictError('Slug cụm rạp đã tồn tại');
        }
        cinema.slug = s;
      }
      if (patch.name !== undefined) cinema.name = patch.name;
      if (patch.address !== undefined) cinema.address = patch.address;
      if (patch.city !== undefined) cinema.city = patch.city;
      if (patch.phone !== undefined) cinema.phone = patch.phone;
      if (patch.isActive !== undefined) cinema.isActive = Boolean(patch.isActive);
      return cinema;
    },

    async deleteCinema(id) {
      const idx = state.cinemas.findIndex((c) => c.id === Number(id));
      if (idx === -1) throw new NotFoundError('Không tìm thấy cụm rạp');
      state.cinemas[idx].isActive = false;
      return { id: Number(id), deleted: true };
    },

    // ─── Rooms & Seats CRUD ───────────────────────────────────────
    async listRooms({ cinemaId } = {}) {
      let items = [...state.rooms];
      if (cinemaId) items = items.filter((r) => r.cinemaId === Number(cinemaId));
      return items.map((r) => ({
        ...r,
        cinemaName: cinemaById.get(r.cinemaId)?.name ?? null,
        seatCount: state.seats.filter((s) => s.roomId === r.id && s.isActive).length,
      }));
    },

    async getRoomById(id) {
      const room = roomById.get(Number(id));
      if (!room) return null;
      return {
        ...room,
        seats: state.seats.filter((s) => s.roomId === room.id),
      };
    },

    async createRoom({ cinemaId, name, format = '2D', totalRows, totalCols, isActive = true }) {
      if (!cinemaById.get(Number(cinemaId))) {
        throw new NotFoundError('Không tìm thấy cụm rạp');
      }
      const room = {
        id: nextRoomId++,
        cinemaId: Number(cinemaId),
        name,
        format,
        totalRows: Number(totalRows),
        totalCols: Number(totalCols),
        isActive,
      };
      state.rooms.push(room);
      roomById.set(room.id, room);

      // Auto-generate default seat layout
      const createdSeats = [];
      for (let r = 0; r < room.totalRows; r++) {
        const rowLabel = String.fromCharCode(65 + r);
        const seatType =
          r === room.totalRows - 1 && room.totalRows >= 4
            ? 'couple'
            : r >= Math.floor(room.totalRows / 2)
              ? 'vip'
              : 'standard';
        for (let c = 1; c <= room.totalCols; c++) {
          const seat = {
            id: nextSeatId++,
            roomId: room.id,
            rowLabel,
            colNumber: c,
            seatCode: `${rowLabel}${c}`,
            seatType,
            isActive: true,
          };
          state.seats.push(seat);
          createdSeats.push(seat);
        }
      }
      return { ...room, seats: createdSeats };
    },

    async updateRoom(id, patch) {
      const room = roomById.get(Number(id));
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      if (patch.name !== undefined) room.name = patch.name;
      if (patch.format !== undefined) room.format = patch.format;
      if (patch.totalRows !== undefined) room.totalRows = Number(patch.totalRows);
      if (patch.totalCols !== undefined) room.totalCols = Number(patch.totalCols);
      if (patch.isActive !== undefined) room.isActive = Boolean(patch.isActive);
      return room;
    },

    async deleteRoom(id) {
      const room = roomById.get(Number(id));
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      room.isActive = false;
      return { id: room.id, deleted: true };
    },

    async replaceRoomSeats(roomId, seatsInput) {
      const room = roomById.get(Number(roomId));
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');

      const seen = new Set();
      for (const s of seatsInput) {
        if (seen.has(s.seatCode)) {
          throw new ValidationError({ seats: [`Trùng mã ghế ${s.seatCode}`] });
        }
        seen.add(s.seatCode);
      }

      state.seats = state.seats.filter((s) => s.roomId !== room.id);
      const created = seatsInput.map((s) => ({
        id: nextSeatId++,
        roomId: room.id,
        rowLabel: s.rowLabel,
        colNumber: Number(s.colNumber),
        seatCode: s.seatCode,
        seatType: s.seatType || 'standard',
        isActive: s.isActive !== undefined ? Boolean(s.isActive) : true,
      }));
      state.seats.push(...created);
      return created;
    },

    // ─── Genres & Movies CRUD ─────────────────────────────────────
    async createGenre({ name, slug }) {
      const finalSlug = slug ? slugify(slug) : slugify(name);
      if (state.genres.some((g) => g.slug === finalSlug || g.name.toLowerCase() === name.toLowerCase())) {
        throw new ConflictError('Thể loại đã tồn tại');
      }
      const genre = { id: nextGenreId++, name, slug: finalSlug };
      state.genres.push(genre);
      genreById.set(genre.id, genre);
      return genre;
    },

    async createMovie(input) {
      const finalSlug = input.slug ? slugify(input.slug) : slugify(input.title);
      if (state.movies.some((m) => m.slug === finalSlug)) {
        throw new ConflictError('Slug phim đã tồn tại');
      }
      const movie = {
        id: nextMovieId++,
        title: input.title,
        originalTitle: input.originalTitle ?? null,
        slug: finalSlug,
        synopsis: input.synopsis,
        durationMinutes: Number(input.durationMinutes),
        releaseDate: input.releaseDate,
        ageRating: input.ageRating ?? 'P',
        director: input.director ?? null,
        castList: input.castList ?? null,
        posterUrl: input.posterUrl,
        backdropUrl: input.backdropUrl ?? null,
        trailerUrl: input.trailerUrl ?? null,
        rating: Number(input.rating ?? 0),
        status: input.status ?? 'now_showing',
        formats: input.formats ?? ['2D'],
        genreIds: (input.genreIds ?? []).map(Number),
      };
      state.movies.push(movie);
      movieById.set(movie.id, movie);
      return hydrateMovie(movie);
    },

    async updateMovie(id, patch) {
      const movie = movieById.get(Number(id));
      if (!movie) throw new NotFoundError('Không tìm thấy phim');
      if (patch.slug) {
        const s = slugify(patch.slug);
        if (state.movies.some((m) => m.slug === s && m.id !== movie.id)) {
          throw new ConflictError('Slug phim đã tồn tại');
        }
        movie.slug = s;
      }
      const fields = [
        'title', 'originalTitle', 'synopsis', 'durationMinutes', 'releaseDate',
        'ageRating', 'director', 'castList', 'posterUrl', 'backdropUrl',
        'trailerUrl', 'rating', 'status', 'formats', 'genreIds',
      ];
      for (const f of fields) {
        if (patch[f] !== undefined) movie[f] = patch[f];
      }
      return hydrateMovie(movie);
    },

    async deleteMovie(id) {
      const movie = movieById.get(Number(id));
      if (!movie) throw new NotFoundError('Không tìm thấy phim');
      movie.status = 'ended';
      return { id: movie.id, deleted: true };
    },

    // ─── Showtimes CRUD ───────────────────────────────────────────
    async getShowtimeById(id) {
      const st = state.showtimes.find((s) => s.id === Number(id));
      return st ? hydrateShowtime(st) : null;
    },

    async createShowtime({ movieId, roomId, format, language = 'Phụ đề tiếng Việt', startTime, basePrice, status = 'on_sale' }) {
      const movie = movieById.get(Number(movieId));
      if (!movie) throw new NotFoundError('Không tìm thấy phim');
      const room = roomById.get(Number(roomId));
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');

      const startMs = new Date(startTime).getTime();
      const endMs = startMs + (movie.durationMinutes + 15) * 60 * 1000;

      // Check room overlap
      const overlap = state.showtimes.some((st) => {
        if (st.roomId !== room.id || st.status === 'cancelled') return false;
        const s = new Date(st.startTime).getTime();
        const e = new Date(st.endTime).getTime();
        return startMs < e && endMs > s;
      });
      if (overlap) {
        throw new ConflictError('Phòng chiếu đã có suất chiếu trùng khung giờ này');
      }

      const st = {
        id: nextShowtimeId++,
        movieId: movie.id,
        roomId: room.id,
        cinemaId: room.cinemaId,
        format: format || room.format || '2D',
        language,
        startTime: new Date(startMs).toISOString(),
        endTime: new Date(endMs).toISOString(),
        basePrice: Number(basePrice),
        status,
      };
      state.showtimes.push(st);
      return hydrateShowtime(st);
    },

    async updateShowtime(id, patch) {
      const st = state.showtimes.find((s) => s.id === Number(id));
      if (!st) throw new NotFoundError('Không tìm thấy suất chiếu');
      if (patch.format !== undefined) st.format = patch.format;
      if (patch.language !== undefined) st.language = patch.language;
      if (patch.basePrice !== undefined) st.basePrice = Number(patch.basePrice);
      if (patch.status !== undefined) st.status = patch.status;
      if (patch.startTime !== undefined) {
        const movie = movieById.get(st.movieId);
        const startMs = new Date(patch.startTime).getTime();
        const endMs = startMs + ((movie?.durationMinutes ?? 120) + 15) * 60 * 1000;
        st.startTime = new Date(startMs).toISOString();
        st.endTime = new Date(endMs).toISOString();
      }
      return hydrateShowtime(st);
    },

    async deleteShowtime(id) {
      const st = state.showtimes.find((s) => s.id === Number(id));
      if (!st) throw new NotFoundError('Không tìm thấy suất chiếu');
      st.status = 'cancelled';
      return { id: st.id, deleted: true };
    },

    // ─── Price Rules & Concessions CRUD ───────────────────────────
    async createPriceRule(input) {
      const rule = {
        id: nextPriceRuleId++,
        name: input.name,
        seatType: input.seatType,
        format: input.format ?? null,
        basePrice: Number(input.basePrice),
        weekendSurcharge: Number(input.weekendSurcharge ?? 15000),
        primeTimeSurcharge: Number(input.primeTimeSurcharge ?? 10000),
        isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      };
      state.priceRules.push(rule);
      return rule;
    },

    async updatePriceRule(id, patch) {
      const rule = state.priceRules.find((r) => r.id === Number(id));
      if (!rule) throw new NotFoundError('Không tìm thấy bảng giá');
      for (const f of ['name', 'seatType', 'format', 'basePrice', 'weekendSurcharge', 'primeTimeSurcharge', 'isActive']) {
        if (patch[f] !== undefined) rule[f] = patch[f];
      }
      return rule;
    },

    async deletePriceRule(id) {
      const rule = state.priceRules.find((r) => r.id === Number(id));
      if (!rule) throw new NotFoundError('Không tìm thấy bảng giá');
      rule.isActive = false;
      return { id: rule.id, deleted: true };
    },

    async createConcession(input) {
      const item = {
        id: nextConcessionId++,
        name: input.name,
        description: input.description,
        price: Number(input.price),
        imageUrl: input.imageUrl ?? null,
        category: input.category ?? 'combo',
        isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      };
      state.concessions.push(item);
      return item;
    },

    async updateConcession(id, patch) {
      const item = state.concessions.find((c) => c.id === Number(id));
      if (!item) throw new NotFoundError('Không tìm thấy combo');
      for (const f of ['name', 'description', 'price', 'imageUrl', 'category', 'isActive']) {
        if (patch[f] !== undefined) item[f] = patch[f];
      }
      return item;
    },

    async deleteConcession(id) {
      const item = state.concessions.find((c) => c.id === Number(id));
      if (!item) throw new NotFoundError('Không tìm thấy combo');
      item.isActive = false;
      return { id: item.id, deleted: true };
    },

    // ─── Admin Bookings & Reports ─────────────────────────────────
    async listAdminBookings({ cinemaId, status, page = 1, pageSize = 20 } = {}) {
      const stById = new Map(state.showtimes.map((s) => [s.id, s]));
      let items = state.bookings.map((b) => {
        const st = stById.get(b.showtimeId);
        return {
          ...b,
          cinemaId: st?.cinemaId ?? null,
          movieTitle: movieById.get(st?.movieId)?.title ?? null,
          cinemaName: cinemaById.get(st?.cinemaId)?.name ?? null,
          startTime: st?.startTime ?? null,
          seatCount: state.bookingSeats.filter((bs) => bs.bookingId === b.id).length,
        };
      });
      if (cinemaId) items = items.filter((b) => b.cinemaId === Number(cinemaId));
      if (status) items = items.filter((b) => b.status === status);
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const total = items.length;
      const start = (page - 1) * pageSize;
      return {
        items: items.slice(start, start + pageSize),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async getReportsSummary({ cinemaId, from, to } = {}) {
      const stById = new Map(state.showtimes.map((s) => [s.id, s]));
      const fromMs = from ? new Date(from).getTime() : 0;
      const toMs = to ? new Date(to).getTime() : Number.MAX_SAFE_INTEGER;

      const filteredShowtimes = state.showtimes.filter((st) => {
        if (cinemaId && st.cinemaId !== Number(cinemaId)) return false;
        const t = new Date(st.startTime).getTime();
        return t >= fromMs && t <= toMs;
      });
      const validStIds = new Set(filteredShowtimes.map((s) => s.id));

      const validBookings = state.bookings.filter(
        (b) => validStIds.has(b.showtimeId) && (b.status === 'paid' || b.status === 'pending')
      );

      let totalRevenue = 0;
      let totalTickets = 0;
      const byMovieMap = new Map();
      const byCinemaMap = new Map();
      const byDateMap = new Map();

      for (const b of validBookings) {
        const st = stById.get(b.showtimeId);
        if (!st) continue;
        const seatsCount = state.bookingSeats.filter((bs) => bs.bookingId === b.id).length;
        totalRevenue += b.totalAmount;
        totalTickets += seatsCount;

        const mKey = st.movieId;
        const mEntry = byMovieMap.get(mKey) ?? {
          movieId: mKey,
          title: movieById.get(mKey)?.title ?? `Movie #${mKey}`,
          revenue: 0,
          ticketsSold: 0,
          bookingsCount: 0,
        };
        mEntry.revenue += b.totalAmount;
        mEntry.ticketsSold += seatsCount;
        mEntry.bookingsCount += 1;
        byMovieMap.set(mKey, mEntry);

        const cKey = st.cinemaId;
        const cEntry = byCinemaMap.get(cKey) ?? {
          cinemaId: cKey,
          name: cinemaById.get(cKey)?.name ?? `Cinema #${cKey}`,
          revenue: 0,
          ticketsSold: 0,
          bookingsCount: 0,
        };
        cEntry.revenue += b.totalAmount;
        cEntry.ticketsSold += seatsCount;
        cEntry.bookingsCount += 1;
        byCinemaMap.set(cKey, cEntry);

        const dateKey = new Date(b.createdAt).toISOString().slice(0, 10);
        const dEntry = byDateMap.get(dateKey) ?? { date: dateKey, revenue: 0, ticketsSold: 0 };
        dEntry.revenue += b.totalAmount;
        dEntry.ticketsSold += seatsCount;
        byDateMap.set(dateKey, dEntry);
      }

      let totalCapacity = 0;
      for (const st of filteredShowtimes) {
        totalCapacity += state.seats.filter((s) => s.roomId === st.roomId && s.isActive).length;
      }

      const occupancyRate =
        totalCapacity > 0 ? Number(((totalTickets / totalCapacity) * 100).toFixed(2)) : 0;

      return {
        overview: {
          totalRevenue,
          totalTickets,
          totalBookings: validBookings.length,
          totalShowtimes: filteredShowtimes.length,
          occupancyRate,
        },
        byMovie: [...byMovieMap.values()].sort((a, b) => b.revenue - a.revenue),
        byCinema: [...byCinemaMap.values()].sort((a, b) => b.revenue - a.revenue),
        byDate: [...byDateMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      };
    },
  };
}
