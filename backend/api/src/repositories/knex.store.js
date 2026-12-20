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
import { createKnexAuthAdminMethods } from './auth-admin.knex.js';

const MOVIE_SORT_COLUMNS = {
  releaseDate: 'release_date',
  title: 'title',
  rating: 'rating',
  durationMinutes: 'duration_minutes',
};

function normalizeContact(value) {
  return String(value ?? '').trim().toLowerCase();
}

function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

function mapMovieRow(row, genres = []) {
  return {
    id: row.id,
    title: row.title,
    originalTitle: row.original_title,
    slug: row.slug,
    synopsis: row.synopsis,
    durationMinutes: row.duration_minutes,
    releaseDate:
      row.release_date instanceof Date
        ? row.release_date.toISOString().slice(0, 10)
        : String(row.release_date).slice(0, 10),
    ageRating: row.age_rating,
    director: row.director,
    castList: row.cast_list,
    posterUrl: row.poster_url,
    backdropUrl: row.backdrop_url,
    trailerUrl: row.trailer_url,
    rating: Number(row.rating ?? 0),
    status: row.status,
    formats: Array.isArray(row.formats) ? row.formats : JSON.parse(row.formats || '["2D"]'),
    genres,
  };
}

function mapPriceRule(row) {
  return {
    id: row.id,
    name: row.name,
    seatType: row.seat_type,
    format: row.format,
    basePrice: row.base_price,
    weekendSurcharge: row.weekend_surcharge,
    primeTimeSurcharge: row.prime_time_surcharge,
    isActive: row.is_active,
  };
}

function mapConcession(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    imageUrl: row.image_url,
    category: row.category,
    isActive: row.is_active,
  };
}

export function createKnexStore(db) {
  async function attachGenresToMovies(movieRows) {
    if (movieRows.length === 0) return [];
    const ids = movieRows.map((m) => m.id);
    const genreLinks = await db('movie_genres as mg')
      .join('genres as g', 'g.id', 'mg.genre_id')
      .whereIn('mg.movie_id', ids)
      .select('mg.movie_id', 'g.id', 'g.name', 'g.slug');

    const map = new Map();
    for (const link of genreLinks) {
      const arr = map.get(link.movie_id) ?? [];
      arr.push({ id: link.id, name: link.name, slug: link.slug });
      map.set(link.movie_id, arr);
    }

    return movieRows.map((row) => mapMovieRow(row, map.get(row.id) ?? []));
  }

  async function hydrateShowtimes(rows) {
    if (rows.length === 0) return [];
    const showtimeIds = rows.map((r) => r.id);
    const roomIds = [...new Set(rows.map((r) => r.room_id))];

    const [seatTotals, bookedCounts, holdCounts] = await Promise.all([
      db('seats')
        .whereIn('room_id', roomIds)
        .andWhere('is_active', true)
        .groupBy('room_id')
        .select('room_id')
        .count({ total: '*' }),
      db('booking_seats as bs')
        .join('bookings as b', 'b.id', 'bs.booking_id')
        .whereIn('bs.showtime_id', showtimeIds)
        .whereIn('b.status', [BOOKING_STATUSES.PAID, BOOKING_STATUSES.PENDING])
        .groupBy('bs.showtime_id')
        .select('bs.showtime_id')
        .count({ total: '*' }),
      db('seat_holds')
        .whereIn('showtime_id', showtimeIds)
        .andWhere('expires_at', '>', db.fn.now())
        .groupBy('showtime_id')
        .select('showtime_id')
        .count({ total: '*' }),
    ]);

    const totalByRoom = new Map(seatTotals.map((r) => [r.room_id, Number(r.total)]));
    const bookedBySt = new Map(bookedCounts.map((r) => [r.showtime_id, Number(r.total)]));
    const heldBySt = new Map(holdCounts.map((r) => [r.showtime_id, Number(r.total)]));

    return rows.map((r) => {
      const totalSeats = totalByRoom.get(r.room_id) ?? 0;
      const occupied = (bookedBySt.get(r.id) ?? 0) + (heldBySt.get(r.id) ?? 0);
      return {
        id: r.id,
        movieId: r.movie_id,
        roomId: r.room_id,
        cinemaId: r.cinema_id,
        format: r.format,
        language: r.language,
        startTime: new Date(r.start_time).toISOString(),
        endTime: new Date(r.end_time).toISOString(),
        basePrice: r.base_price,
        status: r.status,
        totalSeats,
        availableSeats: Math.max(0, totalSeats - occupied),
        movie: {
          id: r.movie_id,
          title: r.movie_title,
          slug: r.movie_slug,
          posterUrl: r.movie_poster_url,
          durationMinutes: r.movie_duration_minutes,
          ageRating: r.movie_age_rating,
        },
        cinema: {
          id: r.cinema_id,
          name: r.cinema_name,
          slug: r.cinema_slug,
          address: r.cinema_address,
        },
        room: {
          id: r.room_id,
          name: r.room_name,
          format: r.room_format,
          totalRows: r.room_total_rows,
          totalCols: r.room_total_cols,
        },
      };
    });
  }

  function baseShowtimeQuery(knexRef = db) {
    return knexRef('showtimes as s')
      .join('movies as m', 'm.id', 's.movie_id')
      .join('cinemas as c', 'c.id', 's.cinema_id')
      .join('rooms as r', 'r.id', 's.room_id')
      .select(
        's.*',
        'm.title as movie_title',
        'm.slug as movie_slug',
        'm.poster_url as movie_poster_url',
        'm.duration_minutes as movie_duration_minutes',
        'm.age_rating as movie_age_rating',
        'c.name as cinema_name',
        'c.slug as cinema_slug',
        'c.address as cinema_address',
        'r.name as room_name',
        'r.format as room_format',
        'r.total_rows as room_total_rows',
        'r.total_cols as room_total_cols'
      );
  }

  async function hydrateBookings(rows, knexRef = db) {
    if (rows.length === 0) return [];
    const bookingIds = rows.map((b) => b.id);
    const showtimeIds = [...new Set(rows.map((b) => b.showtime_id))];

    const [stRows, seatRows, concessionRows] = await Promise.all([
      baseShowtimeQuery(knexRef).whereIn('s.id', showtimeIds),
      knexRef('booking_seats').whereIn('booking_id', bookingIds).orderBy('id'),
      knexRef('booking_concessions').whereIn('booking_id', bookingIds).orderBy('id'),
    ]);

    const hydratedSt = await hydrateShowtimes(stRows);
    const stMap = new Map(hydratedSt.map((s) => [s.id, s]));

    const seatsByBooking = new Map();
    for (const sr of seatRows) {
      const arr = seatsByBooking.get(sr.booking_id) ?? [];
      arr.push({
        seatId: sr.seat_id,
        seatCode: sr.seat_code,
        seatType: sr.seat_type,
        unitPrice: sr.unit_price,
      });
      seatsByBooking.set(sr.booking_id, arr);
    }

    const concessionsByBooking = new Map();
    for (const cr of concessionRows) {
      const arr = concessionsByBooking.get(cr.booking_id) ?? [];
      arr.push({
        concessionId: cr.concession_id,
        name: cr.name,
        quantity: cr.quantity,
        unitPrice: cr.unit_price,
        subtotal: cr.subtotal,
      });
      concessionsByBooking.set(cr.booking_id, arr);
    }

    return rows.map((b) => ({
      id: b.id,
      bookingCode: b.booking_code,
      showtimeId: b.showtime_id,
      userId: b.user_id,
      isGuest: b.is_guest,
      customerName: b.customer_name,
      customerEmail: b.customer_email,
      customerPhone: b.customer_phone,
      seatsSubtotal: b.seats_subtotal,
      concessionsSubtotal: b.concessions_subtotal,
      totalAmount: b.total_amount,
      status: b.status,
      isCheckedIn: b.is_checked_in,
      refundAmount: b.refund_amount,
      cancelReason: b.cancel_reason,
      cancelledAt: b.cancelled_at ? new Date(b.cancelled_at).toISOString() : null,
      expiresAt: b.expires_at ? new Date(b.expires_at).toISOString() : null,
      createdAt: new Date(b.created_at).toISOString(),
      showtime: stMap.get(b.showtime_id) ?? null,
      seats: seatsByBooking.get(b.id) ?? [],
      concessions: concessionsByBooking.get(b.id) ?? [],
    }));
  }

  return {
    kind: 'knex',

    async listGenres() {
      return db('genres').select('id', 'name', 'slug').orderBy('name', 'asc');
    },

    async listCinemas() {
      return db('cinemas')
        .where({ is_active: true })
        .select('id', 'name', 'slug', 'address', 'city', 'phone', { isActive: 'is_active' })
        .orderBy('id', 'asc');
    },

    async listMovies({ page = 1, pageSize = 12, q, status, genre, format, sort = '-releaseDate' }) {
      const base = db('movies as m').modify((qb) => {
        if (status) qb.where('m.status', status);
        if (q) {
          qb.where((b) => {
            b.whereILike('m.title', `%${q}%`)
              .orWhereILike('m.original_title', `%${q}%`)
              .orWhereILike('m.director', `%${q}%`);
          });
        }
        if (format) {
          qb.whereRaw('m.formats @> ?::jsonb', [JSON.stringify([format])]);
        }
        if (genre) {
          qb.whereExists(function () {
            this.select(1)
              .from('movie_genres as mg')
              .join('genres as g', 'g.id', 'mg.genre_id')
              .whereRaw('mg.movie_id = m.id')
              .andWhere((gb) => {
                gb.whereILike('g.slug', genre).orWhereILike('g.name', genre);
              });
          });
        }
      });

      const [{ total }] = await base.clone().count({ total: '*' });

      const desc = sort.startsWith('-');
      const key = desc ? sort.slice(1) : sort;
      const sortCol = MOVIE_SORT_COLUMNS[key] ?? 'release_date';

      const movieRows = await base
        .clone()
        .select('m.*')
        .orderBy(`m.${sortCol}`, desc ? 'desc' : 'asc')
        .orderBy('m.id', 'asc')
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      const rows = await attachGenresToMovies(movieRows);
      return { rows, total: Number(total) };
    },

    async autocompleteMovies({ q, limit = 6 }) {
      const rows = await db('movies')
        .where((b) => {
          b.whereILike('title', `%${q}%`)
            .orWhereILike('original_title', `%${q}%`)
            .orWhereILike('director', `%${q}%`);
        })
        .orderBy('rating', 'desc')
        .orderBy('id', 'asc')
        .limit(limit);

      return rows.map((m) => ({
        id: m.id,
        title: m.title,
        originalTitle: m.original_title,
        slug: m.slug,
        posterUrl: m.poster_url,
        ageRating: m.age_rating,
        releaseDate:
          m.release_date instanceof Date
            ? m.release_date.toISOString().slice(0, 10)
            : String(m.release_date).slice(0, 10),
        status: m.status,
        formats: Array.isArray(m.formats) ? m.formats : JSON.parse(m.formats || '["2D"]'),
      }));
    },

    async findMovieByIdOrSlug(idOrSlug) {
      const isNumeric = /^\d+$/.test(String(idOrSlug));
      const row = await db('movies')
        .where(isNumeric ? { id: Number(idOrSlug) } : { slug: String(idOrSlug) })
        .first();
      if (!row) return null;
      const [movie] = await attachGenresToMovies([row]);
      return movie;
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
      const rows = await baseShowtimeQuery()
        .modify((qb) => {
          if (status) qb.where('s.status', status);
          if (movieId) qb.where('s.movie_id', Number(movieId));
          if (cinemaId) qb.where('s.cinema_id', Number(cinemaId));
          if (format) qb.where('s.format', format);
        })
        .orderBy('s.start_time', 'asc')
        .orderBy('s.id', 'asc');

      const filtered = rows.filter((r) => {
        if (date && getVietnamDateString(r.start_time) !== date) return false;
        if (timeSlot && !matchesTimeSlot(r.start_time, timeSlot)) return false;
        return true;
      });

      const total = filtered.length;
      const offset = (page - 1) * pageSize;
      const paged = filtered.slice(offset, offset + pageSize);
      return { rows: await hydrateShowtimes(paged), total };
    },

    async findShowtimeById(id) {
      const rows = await baseShowtimeQuery().where('s.id', Number(id));
      if (rows.length === 0) return null;
      const [st] = await hydrateShowtimes(rows);
      return st;
    },

    async getShowtimeSeats(showtimeId, { holdToken = null, now = new Date() } = {}, knexRef = db) {
      const stRows = await baseShowtimeQuery(knexRef).where('s.id', Number(showtimeId));
      if (stRows.length === 0) return null;
      const [showtime] = await hydrateShowtimes(stRows);

      const nowIso = new Date(now).toISOString();
      const overdue = await knexRef('bookings')
        .where({ status: BOOKING_STATUSES.PENDING })
        .andWhereNotNull('expires_at')
        .andWhere('expires_at', '<=', nowIso)
        .select('id');
      if (overdue.length > 0) {
        const overdueIds = overdue.map((r) => r.id);
        await knexRef('bookings')
          .whereIn('id', overdueIds)
          .update({ status: BOOKING_STATUSES.EXPIRED });
        await knexRef('booking_seats').whereIn('booking_id', overdueIds).del();
      }

      const [roomSeats, bookedRows, holdRows] = await Promise.all([
        knexRef('seats')
          .where({ room_id: showtime.roomId })
          .orderBy('row_label', 'asc')
          .orderBy('col_number', 'asc'),
        knexRef('booking_seats as bs')
          .join('bookings as b', 'b.id', 'bs.booking_id')
          .where('bs.showtime_id', showtime.id)
          .whereIn('b.status', [BOOKING_STATUSES.PAID, BOOKING_STATUSES.PENDING])
          .select('bs.seat_id'),
        knexRef('seat_holds')
          .where('showtime_id', showtime.id)
          .andWhere('expires_at', '>', nowIso)
          .select('seat_id', 'hold_token', 'expires_at'),
      ]);

      const bookedSet = new Set(bookedRows.map((r) => r.seat_id));
      const holdMap = new Map(holdRows.map((h) => [h.seat_id, h]));

      let available = 0;
      let held = 0;
      let booked = 0;

      const seats = roomSeats.map((s) => {
        const baseSeat = {
          id: s.id,
          roomId: s.room_id,
          rowLabel: s.row_label,
          colNumber: s.col_number,
          seatCode: s.seat_code,
          seatType: s.seat_type,
          isActive: s.is_active,
        };
        if (!s.is_active) {
          return { ...baseSeat, status: SEAT_STATES.BLOCKED, heldByMe: false, holdExpiresAt: null };
        }
        if (bookedSet.has(s.id)) {
          booked++;
          return { ...baseSeat, status: SEAT_STATES.BOOKED, heldByMe: false, holdExpiresAt: null };
        }
        const hold = holdMap.get(s.id);
        if (hold) {
          held++;
          return {
            ...baseSeat,
            status: SEAT_STATES.HELD,
            heldByMe: Boolean(holdToken && hold.hold_token === holdToken),
            holdExpiresAt: new Date(hold.expires_at).toISOString(),
          };
        }
        available++;
        return { ...baseSeat, status: SEAT_STATES.AVAILABLE, heldByMe: false, holdExpiresAt: null };
      });

      return {
        showtime,
        room: showtime.room,
        seats,
        summary: { total: seats.length, available, held, booked },
        syncedAt: nowIso,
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
      return db.transaction(async (trx) => {
        const nowIso = new Date(now).toISOString();
        await trx('seat_holds')
          .where('showtime_id', Number(showtimeId))
          .andWhere('expires_at', '<=', nowIso)
          .del();

        const seatMap = await this.getShowtimeSeats(showtimeId, { holdToken, now }, trx);
        if (!seatMap) throw new NotFoundError('Không tìm thấy suất chiếu');
        if (seatMap.showtime.status !== SHOWTIME_STATUSES.ON_SALE) {
          throw new ConflictError('Suất chiếu hiện không còn mở bán');
        }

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
          throw new ValidationError({ seatIds: [ruleCheck.message] }, ruleCheck.message);
        }

        const token = holdToken || crypto.randomUUID();
        const expiresAt = new Date(new Date(now).getTime() + ttlSeconds * 1000).toISOString();

        await trx('seat_holds')
          .where({ showtime_id: Number(showtimeId), hold_token: token })
          .del();

        await trx('seat_holds').insert(
          seatIds.map((sid) => ({
            showtime_id: Number(showtimeId),
            seat_id: Number(sid),
            hold_token: token,
            user_id: userId,
            expires_at: expiresAt,
          }))
        );

        return {
          showtimeId: Number(showtimeId),
          holdToken: token,
          seatIds: seatIds.map(Number),
          expiresAt,
          ttlSeconds,
        };
      });
    },

    async releaseSeatHolds({ showtimeId, holdToken }) {
      const releasedCount = await db('seat_holds')
        .where({ showtime_id: Number(showtimeId), hold_token: holdToken })
        .del();
      return { releasedCount };
    },

    async listConcessions() {
      const rows = await db('concessions').where({ is_active: true }).orderBy('id', 'asc');
      return rows.map(mapConcession);
    },

    async listPriceRules() {
      const rows = await db('price_rules').where({ is_active: true }).orderBy('id', 'asc');
      return rows.map(mapPriceRule);
    },

    async findConcessionsByIds(ids) {
      if (ids.length === 0) return [];
      const rows = await db('concessions')
        .where({ is_active: true })
        .whereIn('id', ids.map(Number));
      return rows.map(mapConcession);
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
        JSON.stringify({
          showtimeId,
          seatIds: [...seatIds].sort((a, b) => a - b),
          concessions,
          customerInfo,
        })
      );

      if (idempotencyKey) {
        const saved = await db('idempotency_keys')
          .where({ scope_key: scopeKey, key: idempotencyKey })
          .first();
        if (saved) {
          if (saved.request_hash !== reqHash) {
            throw new ValidationError(
              { idempotencyKey: ['Idempotency-Key đã được dùng cho yêu cầu khác'] },
              'Idempotency-Key không khớp với nội dung trước đó'
            );
          }
          if (!saved.status_code) {
            throw new ConflictError('Yêu cầu đặt vé đang được xử lý, vui lòng đợi');
          }
          return {
            status: saved.status_code,
            booking: saved.response_body,
            replayed: true,
          };
        }
      }

      return db.transaction(async (trx) => {
        if (idempotencyKey) {
          await trx('idempotency_keys').insert({
            scope_key: scopeKey,
            key: idempotencyKey,
            request_hash: reqHash,
          });
        }

        const nowIso = new Date(now).toISOString();
        await trx('seat_holds')
          .where('showtime_id', Number(showtimeId))
          .andWhere('expires_at', '<=', nowIso)
          .del();

        const seatMap = await this.getShowtimeSeats(showtimeId, { holdToken, now }, trx);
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

        const ruleRows = await trx('price_rules').where({ is_active: true });
        const priceRules = ruleRows.map(mapPriceRule);

        const concessionIds = concessions.map((c) => Number(c.concessionId));
        const concessionRows = concessionIds.length
          ? await trx('concessions').where({ is_active: true }).whereIn('id', concessionIds)
          : [];
        const concessionMap = new Map(concessionRows.map((c) => [c.id, mapConcession(c)]));

        const concessionItemsInput = [];
        for (const item of concessions) {
          const found = concessionMap.get(Number(item.concessionId));
          if (!found) {
            throw new ValidationError({
              concessions: [`Combo bắp nước #${item.concessionId} không tồn tại`],
            });
          }
          concessionItemsInput.push({
            concessionId: found.id,
            name: found.name,
            unitPrice: found.price,
            quantity: item.quantity,
          });
        }

        const pricing = calculateBookingPrice({
          seats: chosenSeats,
          concessions: concessionItemsInput,
          format: seatMap.showtime.format,
          startTime: seatMap.showtime.startTime,
          priceRules,
        });

        const bookingCode = `CNM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const expiresAt = new Date(new Date(now).getTime() + 15 * 60_000).toISOString();

        const [inserted] = await trx('bookings')
          .insert({
            booking_code: bookingCode,
            showtime_id: Number(showtimeId),
            user_id: user ? Number(user.id) : null,
            is_guest: !user,
            customer_name: customerInfo.fullName.trim(),
            customer_email: customerInfo.email.trim().toLowerCase(),
            customer_phone: customerInfo.phone.trim(),
            seats_subtotal: pricing.seatsSubtotal,
            concessions_subtotal: pricing.concessionsSubtotal,
            total_amount: pricing.totalAmount,
            status: BOOKING_STATUSES.PENDING,
            expires_at: expiresAt,
          })
          .returning('*');

        await trx('booking_seats').insert(
          pricing.seatItems.map((s) => ({
            booking_id: inserted.id,
            showtime_id: Number(showtimeId),
            seat_id: s.seatId,
            seat_code: s.seatCode,
            seat_type: s.seatType,
            unit_price: s.unitPrice,
          }))
        );

        if (pricing.concessionItems.length > 0) {
          await trx('booking_concessions').insert(
            pricing.concessionItems.map((c) => ({
              booking_id: inserted.id,
              concession_id: c.concessionId,
              name: c.name,
              quantity: c.quantity,
              unit_price: c.unitPrice,
              subtotal: c.subtotal,
            }))
          );
        }

        await trx('seat_holds')
          .where('showtime_id', Number(showtimeId))
          .whereIn('seat_id', seatIds.map(Number))
          .del();

        const [hydrated] = await hydrateBookings([inserted], trx);

        if (idempotencyKey) {
          await trx('idempotency_keys')
            .where({ scope_key: scopeKey, key: idempotencyKey })
            .update({ status_code: 201, response_body: hydrated });
        }

        return { status: 201, booking: hydrated, replayed: false };
      });
    },

    async findBookingByCode(code) {
      const normalized = String(code ?? '').trim().toUpperCase();
      const row = await db('bookings').where({ booking_code: normalized }).first();
      if (!row) return null;
      const [hydrated] = await hydrateBookings([row]);
      return hydrated;
    },

    async listUserBookings(userId, { page = 1, pageSize = 10 }) {
      const base = db('bookings').where({ user_id: Number(userId) });
      const [{ total }] = await base.clone().count({ total: '*' });
      const rows = await base
        .clone()
        .orderBy('created_at', 'desc')
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      return { rows: await hydrateBookings(rows), total: Number(total) };
    },

    async cancelBooking({ code, user = null, contact = null, reason = null, now = new Date() }) {
      return db.transaction(async (trx) => {
        const normalizedCode = String(code ?? '').trim().toUpperCase();
        const row = await trx('bookings').where({ booking_code: normalizedCode }).forUpdate().first();
        if (!row) throw new NotFoundError('Không tìm thấy đơn đặt vé');

        const isAdmin = user?.role === 'admin' || user?.role === 'manager';
        const isOwner = user && row.user_id && Number(row.user_id) === Number(user.id);
        const contactNorm = normalizeContact(contact);
        const matchesGuestContact =
          Boolean(contactNorm) &&
          (contactNorm === row.customer_email.toLowerCase() ||
            contactNorm === row.customer_phone.toLowerCase());

        if (!isAdmin && !isOwner && !matchesGuestContact) {
          throw new NotFoundError('Không tìm thấy đơn đặt vé');
        }

        const showtime = await trx('showtimes').where({ id: row.showtime_id }).first();
        const policy = evaluateCancellationPolicy({
          status: row.status,
          startTime: showtime?.start_time ?? now,
          now,
          totalAmount: row.total_amount,
          isCheckedIn: row.is_checked_in,
        });

        if (!policy.canCancel) {
          throw new ConflictError(policy.reason);
        }

        const [updated] = await trx('bookings')
          .where({ id: row.id })
          .update({
            status: BOOKING_STATUSES.CANCELLED,
            refund_amount: policy.refundAmount,
            cancel_reason: reason ?? null,
            cancelled_at: new Date(now).toISOString(),
          })
          .returning('*');

        await trx('booking_seats').where({ booking_id: row.id }).del();

        const [hydrated] = await hydrateBookings([updated], trx);
        return { booking: hydrated, cancellation: policy };
      });
    },

    ...createKnexAuthAdminMethods(db),

    async isWebhookEventProcessed(eventId) {
      const row = await db('webhook_events').where({ event_id: String(eventId) }).first();
      return Boolean(row);
    },

    async markWebhookEventProcessed(eventId) {
      await db('webhook_events').insert({ event_id: String(eventId) });
    },

    async applyPaymentWebhook({ bookingId, bookingCode, status }) {
      return db.transaction(async (trx) => {
        let query = trx('bookings');
        if (bookingId !== undefined && bookingId !== null && !Number.isNaN(Number(bookingId))) {
          query = query.where({ id: Number(bookingId) });
        } else if (bookingCode) {
          query = query.where({ booking_code: String(bookingCode).trim().toUpperCase() });
        } else {
          return null;
        }
        const row = await query.first();
        if (!row) return null;

        const nextStatus =
          status === 'SUCCEEDED'
            ? BOOKING_STATUSES.PAID
            : status === 'REFUNDED'
              ? BOOKING_STATUSES.CANCELLED
              : BOOKING_STATUSES.EXPIRED;

        const [updated] = await trx('bookings')
          .where({ id: row.id })
          .update({ status: nextStatus })
          .returning('*');

        if (nextStatus === BOOKING_STATUSES.PAID) {
          const existingTickets = await trx('tickets').where({ booking_id: row.id });
          if (existingTickets.length === 0) {
            const seats = await trx('booking_seats').where({ booking_id: row.id }).select('seat_code');
            if (seats.length > 0) {
              await trx('tickets').insert(
                seats.map((s) => ({
                  booking_id: row.id,
                  qr_code: `QR-${row.booking_code}-${s.seat_code}`,
                  seat_code: s.seat_code,
                }))
              );
            }
          }
        } else if (
          nextStatus === BOOKING_STATUSES.EXPIRED ||
          nextStatus === BOOKING_STATUSES.CANCELLED
        ) {
          await trx('booking_seats').where({ booking_id: row.id }).del();
        }

        const ticketRows = await trx('tickets').where({ booking_id: row.id }).orderBy('seat_code', 'asc');
        const [hydrated] = await hydrateBookings([updated], trx);
        return {
          booking: hydrated,
          tickets: ticketRows.map((t) => ({
            id: t.id,
            bookingId: t.booking_id,
            qrCode: t.qr_code,
            seatCode: t.seat_code,
            checkedInAt: t.checked_in_at ? new Date(t.checked_in_at).toISOString() : null,
          })),
        };
      });
    },

    async getBookingTicketsByCode(code) {
      const normalized = String(code ?? '').trim().toUpperCase();
      const row = await db('bookings').where({ booking_code: normalized }).first();
      if (!row) return null;
      const [hydrated] = await hydrateBookings([row]);
      const ticketRows = await db('tickets').where({ booking_id: row.id }).orderBy('seat_code', 'asc');
      return {
        booking: hydrated,
        tickets: ticketRows.map((t) => ({
          id: t.id,
          bookingId: t.booking_id,
          qrCode: t.qr_code,
          seatCode: t.seat_code,
          checkedInAt: t.checked_in_at ? new Date(t.checked_in_at).toISOString() : null,
        })),
      };
    },

    async findTicketByCode(code) {
      const normalized = String(code ?? '').trim();
      const row = await db('tickets as t')
        .join('bookings as b', 'b.id', 't.booking_id')
        .join('showtimes as s', 's.id', 'b.showtime_id')
        .join('rooms as r', 'r.id', 's.room_id')
        .join('movies as m', 'm.id', 's.movie_id')
        .join('cinemas as c', 'c.id', 's.cinema_id')
        .where('t.qr_code', normalized)
        .orWhere('b.booking_code', normalized.toUpperCase())
        .select(
          't.id as ticket_id',
          't.booking_id',
          't.qr_code',
          't.seat_code',
          't.checked_in_at',
          'b.booking_code',
          'b.status as booking_status',
          'b.customer_name',
          's.id as showtime_id',
          'r.name as room_name',
          's.start_time as showtime_start',
          's.cinema_id',
          'c.name as cinema_name',
          'm.title as movie_title'
        )
        .first();
      if (!row) return null;
      return {
        ticketId: row.ticket_id,
        bookingId: row.booking_id,
        qrCode: row.qr_code,
        seatCode: row.seat_code,
        checkedInAt: row.checked_in_at ? new Date(row.checked_in_at).toISOString() : null,
        bookingCode: row.booking_code,
        bookingStatus: row.booking_status,
        customerName: row.customer_name,
        showtimeId: row.showtime_id,
        roomName: row.room_name,
        showtimeStart: new Date(row.showtime_start).toISOString(),
        cinemaId: row.cinema_id,
        cinemaName: row.cinema_name,
        movieTitle: row.movie_title,
      };
    },

    async resolveShowtimeCinemaId(showtimeId) {
      const row = await db('showtimes').where({ id: Number(showtimeId) }).select('cinema_id').first();
      return row ? row.cinema_id : null;
    },

    async markTicketCheckedIn({ ticketId, bookingId, staffUserId }) {
      const now = new Date().toISOString();
      await db.transaction(async (trx) => {
        await trx('tickets')
          .where({ id: Number(ticketId) })
          .update({ checked_in_at: now, checked_in_by: staffUserId });
        await trx('bookings')
          .where({ id: Number(bookingId) })
          .update({ is_checked_in: true });
      });
      return now;
    },

    async listCinemaShowtimesForCheckin({ cinemaId = null, page = 1, pageSize = 20 }) {
      const base = db('showtimes as s')
        .join('rooms as r', 'r.id', 's.room_id')
        .join('movies as m', 'm.id', 's.movie_id')
        .join('cinemas as c', 'c.id', 's.cinema_id');
      if (cinemaId !== null) {
        base.where('s.cinema_id', Number(cinemaId));
      }
      const [{ total }] = await base.clone().count({ total: '*' });
      const rows = await base
        .clone()
        .select(
          's.id as showtime_id',
          's.cinema_id',
          'r.name as room_name',
          's.start_time as showtime_start',
          'c.name as cinema_name',
          'm.title as movie_title'
        )
        .orderBy('s.start_time', 'asc')
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      const items = [];
      for (const st of rows) {
        const tRows = await db('tickets as t')
          .join('bookings as b', 'b.id', 't.booking_id')
          .where('b.showtime_id', st.showtime_id)
          .andWhere('b.status', BOOKING_STATUSES.PAID)
          .select('t.checked_in_at');
        items.push({
          showtimeId: st.showtime_id,
          cinemaId: st.cinema_id,
          cinemaName: st.cinema_name,
          roomName: st.room_name,
          movieTitle: st.movie_title,
          showtimeStart: new Date(st.showtime_start).toISOString(),
          totalTickets: tRows.length,
          checkedInCount: tRows.filter((t) => Boolean(t.checked_in_at)).length,
        });
      }
      return { items, total: Number(total) };
    },

    async listShowtimeAttendees({ showtimeId, page = 1, pageSize = 20 }) {
      const st = await db('showtimes as s')
        .join('rooms as r', 'r.id', 's.room_id')
        .join('movies as m', 'm.id', 's.movie_id')
        .join('cinemas as c', 'c.id', 's.cinema_id')
        .where('s.id', Number(showtimeId))
        .select(
          's.id as showtime_id',
          's.cinema_id',
          'r.name as room_name',
          's.start_time as showtime_start',
          'c.name as cinema_name',
          'm.title as movie_title'
        )
        .first();
      if (!st) return null;

      const all = await db('tickets as t')
        .join('bookings as b', 'b.id', 't.booking_id')
        .where('b.showtime_id', Number(showtimeId))
        .andWhere('b.status', BOOKING_STATUSES.PAID)
        .select(
          't.id as ticket_id',
          't.seat_code',
          't.checked_in_at',
          'b.booking_code',
          'b.status as booking_status',
          'b.customer_name',
          'b.customer_email'
        )
        .orderBy('t.seat_code', 'asc');

      const total = all.length;
      const offset = (page - 1) * pageSize;
      return {
        showtime: {
          showtimeId: st.showtime_id,
          cinemaId: st.cinema_id,
          cinemaName: st.cinema_name,
          roomName: st.room_name,
          movieTitle: st.movie_title,
          showtimeStart: new Date(st.showtime_start).toISOString(),
          totalTickets: total,
          checkedInCount: all.filter((item) => Boolean(item.checked_in_at)).length,
        },
        attendees: all.slice(offset, offset + pageSize).map((r) => ({
          ticketId: r.ticket_id,
          bookingCode: r.booking_code,
          seatCode: r.seat_code,
          customerName: r.customer_name,
          customerEmail: r.customer_email,
          bookingStatus: r.booking_status,
          checkedInAt: r.checked_in_at ? new Date(r.checked_in_at).toISOString() : null,
        })),
        total,
      };
    },
  };
}
