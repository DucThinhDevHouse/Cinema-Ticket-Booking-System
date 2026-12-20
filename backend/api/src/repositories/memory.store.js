import crypto from 'node:crypto';
import {
  BOOKING_STATUSES,
  SEAT_HOLD_TTL_SECONDS,
  SEAT_STATES,
  SHOWTIME_STATUSES,
  calculateBookingPrice,
  evaluateCancellationPolicy,
  getVietnamDateString,
  matchesTimeSlot,
  validateNoOrphanSeats,
} from '@cinema/shared';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../errors/app-error.js';
import { buildSampleDataset } from './sample-data.js';
import { createMemoryAuthAdminMethods } from './auth-admin.memory.js';

function normalizeContact(value) {
  return String(value ?? '').trim().toLowerCase();
}

function generateBookingCode(existingSet) {
  for (let i = 0; i < 10; i++) {
    const code = `CNM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!existingSet.has(code)) return code;
  }
  return `CNM-${Date.now().toString(36).toUpperCase()}`;
}

function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

export function createMemoryStore() {
  const seed = buildSampleDataset();
  const state = {
    cinemas: seed.cinemas,
    rooms: seed.rooms,
    seats: seed.seats,
    genres: seed.genres,
    movies: seed.movies,
    priceRules: seed.priceRules,
    concessions: seed.concessions,
    showtimes: seed.showtimes,
    seatHolds: [],
    bookings: [],
    bookingSeats: [],
    bookingConcessions: [],
    tickets: [],
    webhookEvents: new Set(),
    idempotencyKeys: new Map(),
    nextBookingId: 1,
    nextHoldId: 1,
    nextTicketId: 1,
  };

  const genreById = new Map(state.genres.map((g) => [g.id, g]));
  const cinemaById = new Map(state.cinemas.map((c) => [c.id, c]));
  const roomById = new Map(state.rooms.map((r) => [r.id, r]));
  const movieById = new Map(state.movies.map((m) => [m.id, m]));

  function hydrateMovie(movie) {
    const { genreIds, ...rest } = movie;
    return {
      ...rest,
      genres: (genreIds ?? []).map((id) => genreById.get(id)).filter(Boolean),
    };
  }

  function hydrateShowtime(st) {
    const movie = movieById.get(st.movieId);
    const cinema = cinemaById.get(st.cinemaId);
    const room = roomById.get(st.roomId);
    const totalSeats = state.seats.filter((s) => s.roomId === st.roomId && s.isActive).length;
    const nowMs = Date.now();
    const bookedIds = new Set(
      state.bookingSeats
        .filter((bs) => {
          const b = state.bookings.find((bk) => bk.id === bs.bookingId);
          return (
            bs.showtimeId === st.id &&
            b &&
            (b.status === BOOKING_STATUSES.PAID || b.status === BOOKING_STATUSES.PENDING)
          );
        })
        .map((bs) => bs.seatId)
    );
    const heldIds = new Set(
      state.seatHolds
        .filter((h) => h.showtimeId === st.id && new Date(h.expiresAt).getTime() > nowMs)
        .map((h) => h.seatId)
    );
    const taken = new Set([...bookedIds, ...heldIds]);
    return {
      ...st,
      availableSeats: Math.max(0, totalSeats - taken.size),
      totalSeats,
      movie: movie
        ? {
            id: movie.id,
            title: movie.title,
            slug: movie.slug,
            posterUrl: movie.posterUrl,
            durationMinutes: movie.durationMinutes,
            ageRating: movie.ageRating,
          }
        : null,
      cinema: cinema
        ? { id: cinema.id, name: cinema.name, slug: cinema.slug, address: cinema.address }
        : null,
      room: room
        ? { id: room.id, name: room.name, format: room.format, totalRows: room.totalRows, totalCols: room.totalCols }
        : null,
    };
  }

  function hydrateBooking(booking) {
    const showtime = state.showtimes.find((s) => s.id === booking.showtimeId);
    const hydratedShowtime = showtime ? hydrateShowtime(showtime) : null;
    const seats = state.bookingSeats
      .filter((bs) => bs.bookingId === booking.id)
      .map(({ seatId, seatCode, seatType, unitPrice }) => ({
        seatId,
        seatCode,
        seatType,
        unitPrice,
      }));
    const concessions = state.bookingConcessions
      .filter((bc) => bc.bookingId === booking.id)
      .map(({ concessionId, name, quantity, unitPrice, subtotal }) => ({
        concessionId,
        name,
        quantity,
        unitPrice,
        subtotal,
      }));
    return {
      ...booking,
      showtime: hydratedShowtime,
      seats,
      concessions,
    };
  }

  function pruneExpiredBookings(nowMs) {
    const expiredIds = new Set();
    for (const b of state.bookings) {
      if (
        b.status === BOOKING_STATUSES.PENDING &&
        b.expiresAt &&
        new Date(b.expiresAt).getTime() <= nowMs
      ) {
        b.status = BOOKING_STATUSES.EXPIRED;
        expiredIds.add(b.id);
      }
    }
    if (expiredIds.size > 0) {
      state.bookingSeats = state.bookingSeats.filter((bs) => !expiredIds.has(bs.bookingId));
    }
  }

  function pruneExpiredHolds(nowMs) {
    state.seatHolds = state.seatHolds.filter(
      (h) => new Date(h.expiresAt).getTime() > nowMs
    );
    pruneExpiredBookings(nowMs);
  }

  return {
    kind: 'memory',

    async listGenres() {
      return [...state.genres];
    },

    async listCinemas() {
      return state.cinemas.filter((c) => c.isActive);
    },

    async listMovies({ page = 1, pageSize = 12, q, status, genre, format, sort = '-releaseDate' }) {
      let list = state.movies.map(hydrateMovie);

      if (status) {
        list = list.filter((m) => m.status === status);
      }
      if (genre) {
        const gLower = genre.toLowerCase();
        list = list.filter((m) =>
          m.genres.some(
            (g) => g.slug.toLowerCase() === gLower || g.name.toLowerCase() === gLower
          )
        );
      }
      if (format) {
        list = list.filter((m) => m.formats.includes(format));
      }
      if (q) {
        const needle = q.toLowerCase();
        list = list.filter(
          (m) =>
            m.title.toLowerCase().includes(needle) ||
            (m.originalTitle ?? '').toLowerCase().includes(needle) ||
            (m.director ?? '').toLowerCase().includes(needle) ||
            (m.castList ?? '').toLowerCase().includes(needle)
        );
      }

      const desc = sort.startsWith('-');
      const field = desc ? sort.slice(1) : sort;
      list.sort((a, b) => {
        const va = a[field] ?? '';
        const vb = b[field] ?? '';
        if (va < vb) return desc ? 1 : -1;
        if (va > vb) return desc ? -1 : 1;
        return a.id - b.id;
      });

      const total = list.length;
      const offset = (page - 1) * pageSize;
      const rows = list.slice(offset, offset + pageSize);
      return { rows, total };
    },

    async autocompleteMovies({ q, limit = 6 }) {
      const needle = q.toLowerCase();
      return state.movies
        .filter(
          (m) =>
            m.title.toLowerCase().includes(needle) ||
            (m.originalTitle ?? '').toLowerCase().includes(needle) ||
            (m.director ?? '').toLowerCase().includes(needle)
        )
        .slice(0, limit)
        .map((m) => ({
          id: m.id,
          title: m.title,
          originalTitle: m.originalTitle,
          slug: m.slug,
          posterUrl: m.posterUrl,
          ageRating: m.ageRating,
          releaseDate: m.releaseDate,
          status: m.status,
          formats: m.formats,
        }));
    },

    async findMovieByIdOrSlug(idOrSlug) {
      const isNumeric = /^\d+$/.test(String(idOrSlug));
      const movie = isNumeric
        ? state.movies.find((m) => m.id === Number(idOrSlug))
        : state.movies.find((m) => m.slug === String(idOrSlug));
      if (!movie) return null;
      return hydrateMovie(movie);
    },

    async listShowtimes({
      page = 1,
      pageSize = 20,
      movieId,
      cinemaId,
      date,
      format,
      timeSlot,
      status = SHOWTIME_STATUSES.ON_SALE,
    }) {
      let list = state.showtimes.filter((s) => (status ? s.status === status : true));
      if (movieId) list = list.filter((s) => s.movieId === Number(movieId));
      if (cinemaId) list = list.filter((s) => s.cinemaId === Number(cinemaId));
      if (format) list = list.filter((s) => s.format === format);
      if (date) list = list.filter((s) => getVietnamDateString(s.startTime) === date);
      if (timeSlot) list = list.filter((s) => matchesTimeSlot(s.startTime, timeSlot));

      list.sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime() || a.id - b.id
      );

      const total = list.length;
      const offset = (page - 1) * pageSize;
      const rows = list.slice(offset, offset + pageSize).map(hydrateShowtime);
      return { rows, total };
    },

    async findShowtimeById(id) {
      const st = state.showtimes.find((s) => s.id === Number(id));
      return st ? hydrateShowtime(st) : null;
    },

    async getShowtimeSeats(showtimeId, { holdToken = null, now = new Date() } = {}) {
      const st = state.showtimes.find((s) => s.id === Number(showtimeId));
      if (!st) return null;

      const nowMs = new Date(now).getTime();
      pruneExpiredHolds(nowMs);

      const room = roomById.get(st.roomId);
      const roomSeats = state.seats
        .filter((s) => s.roomId === st.roomId)
        .sort((a, b) => a.rowLabel.localeCompare(b.rowLabel) || a.colNumber - b.colNumber);

      const bookedSeatIds = new Set(
        state.bookingSeats
          .filter((bs) => {
            const b = state.bookings.find((bk) => bk.id === bs.bookingId);
            return (
              bs.showtimeId === st.id &&
              b &&
              (b.status === BOOKING_STATUSES.PAID || b.status === BOOKING_STATUSES.PENDING)
            );
          })
          .map((bs) => bs.seatId)
      );

      const activeHoldsBySeat = new Map(
        state.seatHolds
          .filter((h) => h.showtimeId === st.id && new Date(h.expiresAt).getTime() > nowMs)
          .map((h) => [h.seatId, h])
      );

      let availableCount = 0;
      let heldCount = 0;
      let bookedCount = 0;

      const seats = roomSeats.map((seat) => {
        if (!seat.isActive) {
          return { ...seat, status: SEAT_STATES.BLOCKED, heldByMe: false, holdExpiresAt: null };
        }
        if (bookedSeatIds.has(seat.id)) {
          bookedCount++;
          return { ...seat, status: SEAT_STATES.BOOKED, heldByMe: false, holdExpiresAt: null };
        }
        const hold = activeHoldsBySeat.get(seat.id);
        if (hold) {
          heldCount++;
          const heldByMe = Boolean(holdToken && hold.holdToken === holdToken);
          return {
            ...seat,
            status: SEAT_STATES.HELD,
            heldByMe,
            holdExpiresAt: hold.expiresAt,
          };
        }
        availableCount++;
        return { ...seat, status: SEAT_STATES.AVAILABLE, heldByMe: false, holdExpiresAt: null };
      });

      return {
        showtime: hydrateShowtime(st),
        room,
        seats,
        summary: {
          total: seats.length,
          available: availableCount,
          held: heldCount,
          booked: bookedCount,
        },
        syncedAt: new Date(nowMs).toISOString(),
      };
    },

    async holdSeats({
      showtimeId,
      seatIds,
      holdToken,
      userId = null,
      ttlSeconds = SEAT_HOLD_TTL_SECONDS,
      now = new Date(),
    }) {
      const seatMap = await this.getShowtimeSeats(showtimeId, { holdToken, now });
      if (!seatMap) throw new NotFoundError('Không tìm thấy suất chiếu');
      if (seatMap.showtime.status !== SHOWTIME_STATUSES.ON_SALE) {
        throw new ConflictError('Suất chiếu hiện không còn mở bán');
      }

      const token = holdToken || crypto.randomUUID();
      const seatById = new Map(seatMap.seats.map((s) => [s.id, s]));

      for (const sid of seatIds) {
        const seat = seatById.get(Number(sid));
        if (!seat) {
          throw new ValidationError({ seatIds: ['Có ghế không thuộc phòng chiếu này'] });
        }
        if (seat.status === SEAT_STATES.BOOKED || seat.status === SEAT_STATES.BLOCKED) {
          throw new ConflictError(`Ghế ${seat.seatCode} đã có người đặt`);
        }
        if (seat.status === SEAT_STATES.HELD && !seat.heldByMe) {
          throw new ConflictError(`Ghế ${seat.seatCode} đang được khách khác giữ`);
        }
      }

      const ruleCheck = validateNoOrphanSeats(seatMap.seats, seatIds);
      if (!ruleCheck.valid) {
        throw new ValidationError(
          { seatIds: [ruleCheck.message] },
          ruleCheck.message
        );
      }

      const expiresAt = new Date(new Date(now).getTime() + ttlSeconds * 1000).toISOString();

      // Replace existing holds for this token on this showtime
      state.seatHolds = state.seatHolds.filter(
        (h) => !(h.showtimeId === Number(showtimeId) && h.holdToken === token)
      );

      for (const sid of seatIds) {
        state.seatHolds.push({
          id: state.nextHoldId++,
          showtimeId: Number(showtimeId),
          seatId: Number(sid),
          holdToken: token,
          userId,
          expiresAt,
        });
      }

      return {
        showtimeId: Number(showtimeId),
        holdToken: token,
        seatIds: seatIds.map(Number),
        expiresAt,
        ttlSeconds,
      };
    },

    async releaseSeatHolds({ showtimeId, holdToken }) {
      const before = state.seatHolds.length;
      state.seatHolds = state.seatHolds.filter(
        (h) => !(h.showtimeId === Number(showtimeId) && h.holdToken === holdToken)
      );
      return { releasedCount: before - state.seatHolds.length };
    },

    async listConcessions() {
      return state.concessions.filter((c) => c.isActive);
    },

    async listPriceRules() {
      return state.priceRules.filter((r) => r.isActive);
    },

    async findConcessionsByIds(ids) {
      const set = new Set(ids.map(Number));
      return state.concessions.filter((c) => c.isActive && set.has(c.id));
    },

    async createBooking({
      showtimeId,
      seatIds,
      concessions = [],
      holdToken = null,
      user = null,
      customerInfo,
      idempotencyKey = null,
      now = new Date(),
    }) {
      const scopeKey = user ? `user:${user.id}` : `guest:${normalizeContact(customerInfo.email)}`;
      const reqHash = sha256(
        JSON.stringify({ showtimeId, seatIds: [...seatIds].sort((a, b) => a - b), concessions, customerInfo })
      );

      if (idempotencyKey) {
        const keyId = `${scopeKey}::${idempotencyKey}`;
        const saved = state.idempotencyKeys.get(keyId);
        if (saved) {
          if (saved.requestHash !== reqHash) {
            throw new ValidationError(
              { idempotencyKey: ['Idempotency-Key đã được dùng cho yêu cầu khác'] },
              'Idempotency-Key không khớp với nội dung trước đó'
            );
          }
          return { status: saved.statusCode, booking: saved.responseBody, replayed: true };
        }
      }

      const seatMap = await this.getShowtimeSeats(showtimeId, { holdToken, now });
      if (!seatMap) throw new NotFoundError('Không tìm thấy suất chiếu');
      if (seatMap.showtime.status !== SHOWTIME_STATUSES.ON_SALE) {
        throw new ConflictError('Suất chiếu không còn mở bán');
      }

      const seatById = new Map(seatMap.seats.map((s) => [s.id, s]));
      const chosenSeats = [];
      for (const sid of seatIds) {
        const seat = seatById.get(Number(sid));
        if (!seat) {
          throw new ValidationError({ seatIds: ['Có ghế không thuộc phòng chiếu này'] });
        }
        if (seat.status === SEAT_STATES.BOOKED || seat.status === SEAT_STATES.BLOCKED) {
          throw new ConflictError(`Ghế ${seat.seatCode} đã được đặt`);
        }
        if (seat.status === SEAT_STATES.HELD && !seat.heldByMe) {
          throw new ConflictError(`Ghế ${seat.seatCode} đang được giữ bởi người khác`);
        }
        chosenSeats.push(seat);
      }

      const ruleCheck = validateNoOrphanSeats(seatMap.seats, seatIds);
      if (!ruleCheck.valid) {
        throw new ValidationError({ seatIds: [ruleCheck.message] }, ruleCheck.message);
      }

      const concessionItemsInput = [];
      for (const item of concessions) {
        const c = state.concessions.find((x) => x.id === Number(item.concessionId) && x.isActive);
        if (!c) {
          throw new ValidationError({
            concessions: [`Combo bắp nước #${item.concessionId} không tồn tại`],
          });
        }
        concessionItemsInput.push({
          concessionId: c.id,
          name: c.name,
          unitPrice: c.price,
          quantity: item.quantity,
        });
      }

      const pricing = calculateBookingPrice({
        seats: chosenSeats,
        concessions: concessionItemsInput,
        format: seatMap.showtime.format,
        startTime: seatMap.showtime.startTime,
        priceRules: state.priceRules,
      });

      const existingCodes = new Set(state.bookings.map((b) => b.bookingCode));
      const bookingCode = generateBookingCode(existingCodes);
      const nowIso = new Date(now).toISOString();
      const expiresAt = new Date(new Date(now).getTime() + 15 * 60_000).toISOString();

      const booking = {
        id: state.nextBookingId++,
        bookingCode,
        showtimeId: Number(showtimeId),
        userId: user ? Number(user.id) : null,
        isGuest: !user,
        customerName: customerInfo.fullName.trim(),
        customerEmail: customerInfo.email.trim().toLowerCase(),
        customerPhone: customerInfo.phone.trim(),
        seatsSubtotal: pricing.seatsSubtotal,
        concessionsSubtotal: pricing.concessionsSubtotal,
        totalAmount: pricing.totalAmount,
        status: BOOKING_STATUSES.PENDING,
        isCheckedIn: false,
        refundAmount: 0,
        cancelReason: null,
        cancelledAt: null,
        expiresAt,
        createdAt: nowIso,
      };

      state.bookings.push(booking);

      for (const s of pricing.seatItems) {
        state.bookingSeats.push({
          bookingId: booking.id,
          showtimeId: Number(showtimeId),
          seatId: s.seatId,
          seatCode: s.seatCode,
          seatType: s.seatType,
          unitPrice: s.unitPrice,
        });
      }

      for (const c of pricing.concessionItems) {
        state.bookingConcessions.push({
          bookingId: booking.id,
          concessionId: c.concessionId,
          name: c.name,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          subtotal: c.subtotal,
        });
      }

      // Release holds for booked seats
      const bookedSet = new Set(seatIds.map(Number));
      state.seatHolds = state.seatHolds.filter(
        (h) => !(h.showtimeId === Number(showtimeId) && bookedSet.has(h.seatId))
      );

      const hydrated = hydrateBooking(booking);

      if (idempotencyKey) {
        state.idempotencyKeys.set(`${scopeKey}::${idempotencyKey}`, {
          requestHash: reqHash,
          statusCode: 201,
          responseBody: hydrated,
        });
      }

      return { status: 201, booking: hydrated, replayed: false };
    },

    async findBookingByCode(code) {
      const normalized = String(code ?? '').trim().toUpperCase();
      const booking = state.bookings.find((b) => b.bookingCode === normalized);
      return booking ? hydrateBooking(booking) : null;
    },

    async listUserBookings(userId, { page = 1, pageSize = 10 }) {
      const list = state.bookings
        .filter((b) => b.userId === Number(userId))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const total = list.length;
      const offset = (page - 1) * pageSize;
      const rows = list.slice(offset, offset + pageSize).map(hydrateBooking);
      return { rows, total };
    },

    async cancelBooking({ code, user = null, contact = null, reason = null, now = new Date() }) {
      const normalizedCode = String(code ?? '').trim().toUpperCase();
      const booking = state.bookings.find((b) => b.bookingCode === normalizedCode);
      if (!booking) throw new NotFoundError('Không tìm thấy đơn đặt vé');

      const isAdmin = user?.role === 'admin' || user?.role === 'manager';
      const isOwner = user && booking.userId && Number(booking.userId) === Number(user.id);
      const contactNorm = normalizeContact(contact);
      const matchesGuestContact =
        Boolean(contactNorm) &&
        (contactNorm === booking.customerEmail.toLowerCase() ||
          contactNorm === booking.customerPhone.toLowerCase());

      if (!isAdmin && !isOwner && !matchesGuestContact) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      const showtime = state.showtimes.find((s) => s.id === booking.showtimeId);
      const policy = evaluateCancellationPolicy({
        status: booking.status,
        startTime: showtime?.startTime ?? now,
        now,
        totalAmount: booking.totalAmount,
        isCheckedIn: booking.isCheckedIn,
      });

      if (!policy.canCancel) {
        throw new ConflictError(policy.reason);
      }

      booking.status = BOOKING_STATUSES.CANCELLED;
      booking.refundAmount = policy.refundAmount;
      booking.cancelReason = reason ?? null;
      booking.cancelledAt = new Date(now).toISOString();

      // Release booked seats so other customers can book them
      state.bookingSeats = state.bookingSeats.filter((bs) => bs.bookingId !== booking.id);

      return {
        booking: hydrateBooking(booking),
        cancellation: policy,
      };
    },

    ...createMemoryAuthAdminMethods({
      state,
      genreById,
      cinemaById,
      roomById,
      movieById,
      hydrateMovie,
      hydrateShowtime,
    }),

    async isWebhookEventProcessed(eventId) {
      return state.webhookEvents.has(String(eventId));
    },

    async markWebhookEventProcessed(eventId) {
      state.webhookEvents.add(String(eventId));
    },

    async applyPaymentWebhook({ bookingId, bookingCode, status }) {
      const booking = state.bookings.find(
        (b) =>
          (bookingId !== undefined && bookingId !== null && Number(b.id) === Number(bookingId)) ||
          (bookingCode && b.bookingCode === String(bookingCode).trim().toUpperCase())
      );
      if (!booking) return null;

      const nextStatus =
        status === 'SUCCEEDED'
          ? BOOKING_STATUSES.PAID
          : status === 'REFUNDED'
            ? BOOKING_STATUSES.CANCELLED
            : BOOKING_STATUSES.EXPIRED;
      booking.status = nextStatus;

      if (nextStatus === BOOKING_STATUSES.PAID) {
        const existing = state.tickets.filter((t) => t.bookingId === booking.id);
        if (existing.length === 0) {
          const seats = state.bookingSeats.filter((bs) => bs.bookingId === booking.id);
          for (const seat of seats) {
            state.tickets.push({
              id: state.nextTicketId++,
              bookingId: booking.id,
              qrCode: `QR-${booking.bookingCode}-${seat.seatCode}`,
              seatCode: seat.seatCode,
              checkedInAt: null,
              checkedInBy: null,
            });
          }
        }
      } else if (
        nextStatus === BOOKING_STATUSES.EXPIRED ||
        nextStatus === BOOKING_STATUSES.CANCELLED
      ) {
        state.bookingSeats = state.bookingSeats.filter((bs) => bs.bookingId !== booking.id);
      }

      const tickets = state.tickets.filter((t) => t.bookingId === booking.id);
      return { booking: hydrateBooking(booking), tickets };
    },

    async getBookingTicketsByCode(code) {
      const normalized = String(code ?? '').trim().toUpperCase();
      const booking = state.bookings.find((b) => b.bookingCode === normalized);
      if (!booking) return null;
      const tickets = state.tickets.filter((t) => t.bookingId === booking.id);
      return { booking: hydrateBooking(booking), tickets };
    },

    async findTicketByCode(code) {
      const normalized = String(code ?? '').trim();
      const ticket = state.tickets.find((t) => {
        if (t.qrCode === normalized) return true;
        const b = state.bookings.find((bk) => bk.id === t.bookingId);
        return Boolean(b && b.bookingCode === normalized.toUpperCase());
      });
      if (!ticket) return null;

      const booking = state.bookings.find((b) => b.id === ticket.bookingId);
      const showtime = booking ? state.showtimes.find((s) => s.id === booking.showtimeId) : null;
      if (!booking || !showtime) return null;

      const movie = movieById.get(showtime.movieId);
      const cinema = cinemaById.get(showtime.cinemaId);
      const room = roomById.get(showtime.roomId);

      return {
        ticketId: ticket.id,
        bookingId: booking.id,
        qrCode: ticket.qrCode,
        seatCode: ticket.seatCode,
        checkedInAt: ticket.checkedInAt,
        bookingCode: booking.bookingCode,
        bookingStatus: booking.status,
        customerName: booking.customerName,
        showtimeId: showtime.id,
        roomName: room?.name || '',
        showtimeStart: showtime.startTime,
        cinemaId: showtime.cinemaId,
        cinemaName: cinema?.name || '',
        movieTitle: movie?.title || '',
      };
    },

    async resolveShowtimeCinemaId(showtimeId) {
      const st = state.showtimes.find((s) => s.id === Number(showtimeId));
      return st ? st.cinemaId : null;
    },

    async markTicketCheckedIn({ ticketId, bookingId, staffUserId }) {
      const now = new Date().toISOString();
      const ticket = state.tickets.find((t) => t.id === Number(ticketId));
      if (ticket) {
        ticket.checkedInAt = now;
        ticket.checkedInBy = staffUserId;
      }
      const booking = state.bookings.find((b) => b.id === Number(bookingId));
      if (booking) {
        booking.isCheckedIn = true;
      }
      return now;
    },

    async listCinemaShowtimesForCheckin({ cinemaId = null, page = 1, pageSize = 20 }) {
      const filtered = state.showtimes
        .filter((st) => cinemaId === null || Number(st.cinemaId) === Number(cinemaId))
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

      const total = filtered.length;
      const offset = (page - 1) * pageSize;
      const items = filtered.slice(offset, offset + pageSize).map((st) => {
        const movie = movieById.get(st.movieId);
        const cinema = cinemaById.get(st.cinemaId);
        const room = roomById.get(st.roomId);
        const validBookingIds = new Set(
          state.bookings
            .filter((b) => b.showtimeId === st.id && b.status === BOOKING_STATUSES.PAID)
            .map((b) => b.id)
        );
        const stTickets = state.tickets.filter((t) => validBookingIds.has(t.bookingId));
        return {
          showtimeId: st.id,
          cinemaId: st.cinemaId,
          cinemaName: cinema?.name || '',
          roomName: room?.name || '',
          movieTitle: movie?.title || '',
          showtimeStart: st.startTime,
          totalTickets: stTickets.length,
          checkedInCount: stTickets.filter((t) => Boolean(t.checkedInAt)).length,
        };
      });

      return { items, total };
    },

    async listShowtimeAttendees({ showtimeId, page = 1, pageSize = 20 }) {
      const st = state.showtimes.find((s) => s.id === Number(showtimeId));
      if (!st) return null;

      const movie = movieById.get(st.movieId);
      const cinema = cinemaById.get(st.cinemaId);
      const room = roomById.get(st.roomId);
      const validBookings = new Map(
        state.bookings
          .filter((b) => b.showtimeId === st.id && b.status === BOOKING_STATUSES.PAID)
          .map((b) => [b.id, b])
      );
      const all = state.tickets
        .filter((t) => validBookings.has(t.bookingId))
        .sort((a, b) => a.seatCode.localeCompare(b.seatCode))
        .map((t) => {
          const b = validBookings.get(t.bookingId);
          return {
            ticketId: t.id,
            bookingCode: b.bookingCode,
            seatCode: t.seatCode,
            customerName: b.customerName,
            customerEmail: b.customerEmail,
            bookingStatus: b.status,
            checkedInAt: t.checkedInAt,
          };
        });

      const total = all.length;
      const offset = (page - 1) * pageSize;
      return {
        showtime: {
          showtimeId: st.id,
          cinemaId: st.cinemaId,
          cinemaName: cinema?.name || '',
          roomName: room?.name || '',
          movieTitle: movie?.title || '',
          showtimeStart: st.startTime,
          totalTickets: total,
          checkedInCount: all.filter((item) => Boolean(item.checkedInAt)).length,
        },
        attendees: all.slice(offset, offset + pageSize),
        total,
      };
    },

    // Helper for tests to adjust showtime startTime or booking status
    _state: state,
  };
}
