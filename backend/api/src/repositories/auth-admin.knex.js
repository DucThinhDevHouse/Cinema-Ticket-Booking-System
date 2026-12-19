import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../errors/app-error.js';

function slugify(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    cinemaId: row.cinema_id,
    isVerified: row.is_verified,
    isLocked: row.is_locked,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

function mapCinema(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    address: row.address,
    city: row.city,
    phone: row.phone,
    isActive: row.is_active,
  };
}

function mapRoom(row) {
  if (!row) return null;
  return {
    id: row.id,
    cinemaId: row.cinema_id,
    name: row.name,
    format: row.format,
    totalRows: row.total_rows,
    totalCols: row.total_cols,
    isActive: row.is_active,
  };
}

function mapSeat(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    rowLabel: row.row_label,
    colNumber: row.col_number,
    seatCode: row.seat_code,
    seatType: row.seat_type,
    isActive: row.is_active,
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

export function createKnexAuthAdminMethods(db) {
  return {
    // ─── Auth & Users ─────────────────────────────────────────────
    async findUserByEmail(email) {
      const row = await db('users')
        .whereRaw('LOWER(email) = ?', [String(email ?? '').trim().toLowerCase()])
        .first();
      return mapUser(row);
    },

    async findUserById(id) {
      const row = await db('users').where({ id: Number(id) }).first();
      return mapUser(row);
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
      const existing = await db('users').whereRaw('LOWER(email) = ?', [normalized]).first();
      if (existing) throw new ConflictError('Email đã được sử dụng');

      const [row] = await db('users')
        .insert({
          email: normalized,
          password_hash: passwordHash,
          full_name: fullName,
          phone,
          role,
          cinema_id: cinemaId ? Number(cinemaId) : null,
          is_verified: isVerified,
          is_locked: false,
        })
        .returning('*');
      return mapUser(row);
    },

    async updateUser(id, patch) {
      const update = { updated_at: db.fn.now() };
      if (patch.fullName !== undefined) update.full_name = patch.fullName;
      if (patch.phone !== undefined) update.phone = patch.phone;
      if (patch.passwordHash !== undefined) update.password_hash = patch.passwordHash;
      if (patch.role !== undefined) update.role = patch.role;
      if (patch.cinemaId !== undefined) {
        update.cinema_id = patch.cinemaId ? Number(patch.cinemaId) : null;
      }
      if (patch.isVerified !== undefined) update.is_verified = Boolean(patch.isVerified);
      if (patch.isLocked !== undefined) update.is_locked = Boolean(patch.isLocked);

      const [row] = await db('users').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy người dùng');
      return mapUser(row);
    },

    async listUsers({ role, cinemaId, q, page = 1, pageSize = 20 } = {}) {
      const base = db('users');
      if (role) base.where('role', role);
      if (cinemaId) base.where('cinema_id', Number(cinemaId));
      if (q) {
        const pattern = `%${q.trim()}%`;
        base.where((qb) => {
          qb.whereILike('email', pattern)
            .orWhereILike('full_name', pattern)
            .orWhereILike('phone', pattern);
        });
      }
      const [{ count }] = await base.clone().count('id as count');
      const total = Number(count);
      const rows = await base
        .orderBy('id', 'asc')
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      return {
        items: rows.map(mapUser),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    // ─── Refresh Tokens ───────────────────────────────────────────
    async createRefreshToken({ userId, familyId, tokenHash, expiresAt, userAgent, ipAddress }) {
      const [row] = await db('refresh_tokens')
        .insert({
          user_id: Number(userId),
          family_id: familyId,
          token_hash: tokenHash,
          expires_at: new Date(expiresAt).toISOString(),
          user_agent: userAgent ?? null,
          ip_address: ipAddress ?? null,
        })
        .returning('*');
      return {
        id: row.id,
        userId: row.user_id,
        familyId: row.family_id,
        tokenHash: row.token_hash,
        expiresAt: new Date(row.expires_at).toISOString(),
        revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
        replacedByHash: row.replaced_by_hash,
      };
    },

    async findRefreshTokenByHash(tokenHash) {
      const row = await db('refresh_tokens').where({ token_hash: tokenHash }).first();
      if (!row) return null;
      return {
        id: row.id,
        userId: row.user_id,
        familyId: row.family_id,
        tokenHash: row.token_hash,
        expiresAt: new Date(row.expires_at).toISOString(),
        revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
        replacedByHash: row.replaced_by_hash,
      };
    },

    async markRefreshTokenReplaced(tokenHash, replacedByHash) {
      await db('refresh_tokens')
        .where({ token_hash: tokenHash })
        .update({ revoked_at: db.fn.now(), replaced_by_hash: replacedByHash });
    },

    async revokeRefreshTokenFamily(familyId) {
      await db('refresh_tokens')
        .where({ family_id: familyId })
        .whereNull('revoked_at')
        .update({ revoked_at: db.fn.now() });
    },

    async revokeAllUserRefreshTokens(userId) {
      await db('refresh_tokens')
        .where({ user_id: Number(userId) })
        .whereNull('revoked_at')
        .update({ revoked_at: db.fn.now() });
    },

    // ─── Email Verification & Password Reset ──────────────────────
    async createEmailVerificationToken({ userId, tokenHash, expiresAt }) {
      const [row] = await db('email_verification_tokens')
        .insert({
          user_id: Number(userId),
          token_hash: tokenHash,
          expires_at: new Date(expiresAt).toISOString(),
        })
        .returning('*');
      return { id: row.id, userId: row.user_id, tokenHash: row.token_hash };
    },

    async consumeEmailVerificationToken(tokenHash) {
      const [row] = await db('email_verification_tokens')
        .where({ token_hash: tokenHash })
        .whereNull('used_at')
        .andWhere('expires_at', '>', db.fn.now())
        .update({ used_at: db.fn.now() })
        .returning('*');
      return row ? { id: row.id, userId: row.user_id } : null;
    },

    async createPasswordResetToken({ userId, tokenHash, expiresAt }) {
      const [row] = await db('password_reset_tokens')
        .insert({
          user_id: Number(userId),
          token_hash: tokenHash,
          expires_at: new Date(expiresAt).toISOString(),
        })
        .returning('*');
      return { id: row.id, userId: row.user_id, tokenHash: row.token_hash };
    },

    async consumePasswordResetToken(tokenHash) {
      const [row] = await db('password_reset_tokens')
        .where({ token_hash: tokenHash })
        .whereNull('used_at')
        .andWhere('expires_at', '>', db.fn.now())
        .update({ used_at: db.fn.now() })
        .returning('*');
      return row ? { id: row.id, userId: row.user_id } : null;
    },

    async logAudit({ userId = null, action, resource, resourceId = null, metadata = null, ipAddress = null }) {
      await db('audit_logs').insert({
        user_id: userId,
        action,
        resource,
        resource_id: resourceId != null ? String(resourceId) : null,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ip_address: ipAddress,
      });
    },

    // ─── Cinemas CRUD ─────────────────────────────────────────────
    async getCinemaById(id) {
      const row = await db('cinemas').where({ id: Number(id) }).first();
      return mapCinema(row);
    },

    async createCinema({ name, slug, address, city = 'TP. Hồ Chí Minh', phone = null, isActive = true }) {
      const finalSlug = slug ? slugify(slug) : slugify(name);
      const [row] = await db('cinemas')
        .insert({ name, slug: finalSlug, address, city, phone, is_active: isActive })
        .returning('*');
      return mapCinema(row);
    },

    async updateCinema(id, patch) {
      const update = {};
      if (patch.name !== undefined) update.name = patch.name;
      if (patch.slug !== undefined) update.slug = slugify(patch.slug);
      if (patch.address !== undefined) update.address = patch.address;
      if (patch.city !== undefined) update.city = patch.city;
      if (patch.phone !== undefined) update.phone = patch.phone;
      if (patch.isActive !== undefined) update.is_active = Boolean(patch.isActive);
      const [row] = await db('cinemas').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy cụm rạp');
      return mapCinema(row);
    },

    async deleteCinema(id) {
      const [row] = await db('cinemas').where({ id: Number(id) }).update({ is_active: false }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy cụm rạp');
      return { id: row.id, deleted: true };
    },

    // ─── Rooms & Seats CRUD ───────────────────────────────────────
    async listRooms({ cinemaId } = {}) {
      const q = db('rooms')
        .leftJoin('cinemas', 'rooms.cinema_id', 'cinemas.id')
        .select('rooms.*', 'cinemas.name as cinema_name')
        .orderBy('rooms.id', 'asc');
      if (cinemaId) q.where('rooms.cinema_id', Number(cinemaId));
      const rows = await q;
      const counts = await db('seats')
        .where({ is_active: true })
        .groupBy('room_id')
        .select('room_id')
        .count('id as cnt');
      const countMap = new Map(counts.map((c) => [c.room_id, Number(c.cnt)]));
      return rows.map((r) => ({
        ...mapRoom(r),
        cinemaName: r.cinema_name ?? null,
        seatCount: countMap.get(r.id) ?? 0,
      }));
    },

    async getRoomById(id) {
      const row = await db('rooms').where({ id: Number(id) }).first();
      if (!row) return null;
      const seats = await db('seats').where({ room_id: row.id }).orderBy(['row_label', 'col_number']);
      return { ...mapRoom(row), seats: seats.map(mapSeat) };
    },

    async createRoom({ cinemaId, name, format = '2D', totalRows, totalCols, isActive = true }) {
      const cinema = await db('cinemas').where({ id: Number(cinemaId) }).first();
      if (!cinema) throw new NotFoundError('Không tìm thấy cụm rạp');
      return db.transaction(async (trx) => {
        const [roomRow] = await trx('rooms')
          .insert({
            cinema_id: Number(cinemaId),
            name,
            format,
            total_rows: Number(totalRows),
            total_cols: Number(totalCols),
            is_active: isActive,
          })
          .returning('*');

        const seatsToInsert = [];
        for (let r = 0; r < roomRow.total_rows; r++) {
          const rowLabel = String.fromCharCode(65 + r);
          const seatType =
            r === roomRow.total_rows - 1 && roomRow.total_rows >= 4
              ? 'couple'
              : r >= Math.floor(roomRow.total_rows / 2)
                ? 'vip'
                : 'standard';
          for (let c = 1; c <= roomRow.total_cols; c++) {
            seatsToInsert.push({
              room_id: roomRow.id,
              row_label: rowLabel,
              col_number: c,
              seat_code: `${rowLabel}${c}`,
              seat_type: seatType,
              is_active: true,
            });
          }
        }
        const insertedSeats = await trx('seats').insert(seatsToInsert).returning('*');
        return { ...mapRoom(roomRow), seats: insertedSeats.map(mapSeat) };
      });
    },

    async updateRoom(id, patch) {
      const update = {};
      if (patch.name !== undefined) update.name = patch.name;
      if (patch.format !== undefined) update.format = patch.format;
      if (patch.totalRows !== undefined) update.total_rows = Number(patch.totalRows);
      if (patch.totalCols !== undefined) update.total_cols = Number(patch.totalCols);
      if (patch.isActive !== undefined) update.is_active = Boolean(patch.isActive);
      const [row] = await db('rooms').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy phòng chiếu');
      return mapRoom(row);
    },

    async deleteRoom(id) {
      const [row] = await db('rooms').where({ id: Number(id) }).update({ is_active: false }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy phòng chiếu');
      return { id: row.id, deleted: true };
    },

    async replaceRoomSeats(roomId, seatsInput) {
      const room = await db('rooms').where({ id: Number(roomId) }).first();
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');
      const seen = new Set();
      for (const s of seatsInput) {
        if (seen.has(s.seatCode)) {
          throw new ValidationError({ seats: [`Trùng mã ghế ${s.seatCode}`] });
        }
        seen.add(s.seatCode);
      }
      return db.transaction(async (trx) => {
        await trx('seats').where({ room_id: room.id }).del();
        const rows = await trx('seats')
          .insert(
            seatsInput.map((s) => ({
              room_id: room.id,
              row_label: s.rowLabel,
              col_number: Number(s.colNumber),
              seat_code: s.seatCode,
              seat_type: s.seatType || 'standard',
              is_active: s.isActive !== undefined ? Boolean(s.isActive) : true,
            }))
          )
          .returning('*');
        return rows.map(mapSeat);
      });
    },

    // ─── Genres & Movies CRUD ─────────────────────────────────────
    async createGenre({ name, slug }) {
      const finalSlug = slug ? slugify(slug) : slugify(name);
      const [row] = await db('genres').insert({ name, slug: finalSlug }).returning('*');
      return row;
    },

    async createMovie(input) {
      const finalSlug = input.slug ? slugify(input.slug) : slugify(input.title);
      return db.transaction(async (trx) => {
        const [row] = await trx('movies')
          .insert({
            title: input.title,
            original_title: input.originalTitle ?? null,
            slug: finalSlug,
            synopsis: input.synopsis,
            duration_minutes: Number(input.durationMinutes),
            release_date: input.releaseDate,
            age_rating: input.ageRating ?? 'P',
            director: input.director ?? null,
            cast_list: input.castList ?? null,
            poster_url: input.posterUrl,
            backdrop_url: input.backdropUrl ?? null,
            trailer_url: input.trailerUrl ?? null,
            rating: Number(input.rating ?? 0),
            status: input.status ?? 'now_showing',
            formats: JSON.stringify(input.formats ?? ['2D']),
          })
          .returning('*');
        if (Array.isArray(input.genreIds) && input.genreIds.length > 0) {
          await trx('movie_genres').insert(
            input.genreIds.map((gid) => ({ movie_id: row.id, genre_id: Number(gid) }))
          );
        }
        return {
          id: row.id,
          title: row.title,
          slug: row.slug,
          synopsis: row.synopsis,
          durationMinutes: row.duration_minutes,
          releaseDate: row.release_date,
          ageRating: row.age_rating,
          posterUrl: row.poster_url,
          status: row.status,
          formats: typeof row.formats === 'string' ? JSON.parse(row.formats) : row.formats,
        };
      });
    },

    async updateMovie(id, patch) {
      const map = {
        title: 'title',
        originalTitle: 'original_title',
        synopsis: 'synopsis',
        durationMinutes: 'duration_minutes',
        releaseDate: 'release_date',
        ageRating: 'age_rating',
        director: 'director',
        castList: 'cast_list',
        posterUrl: 'poster_url',
        backdropUrl: 'backdrop_url',
        trailerUrl: 'trailer_url',
        rating: 'rating',
        status: 'status',
      };
      const update = {};
      for (const [k, col] of Object.entries(map)) {
        if (patch[k] !== undefined) update[col] = patch[k];
      }
      if (patch.slug !== undefined) update.slug = slugify(patch.slug);
      if (patch.formats !== undefined) update.formats = JSON.stringify(patch.formats);

      const [row] = await db('movies').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy phim');
      if (Array.isArray(patch.genreIds)) {
        await db('movie_genres').where({ movie_id: row.id }).del();
        if (patch.genreIds.length > 0) {
          await db('movie_genres').insert(
            patch.genreIds.map((gid) => ({ movie_id: row.id, genre_id: Number(gid) }))
          );
        }
      }
      return { id: row.id, title: row.title, slug: row.slug, status: row.status };
    },

    async deleteMovie(id) {
      const [row] = await db('movies').where({ id: Number(id) }).update({ status: 'ended' }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy phim');
      return { id: row.id, deleted: true };
    },

    // ─── Showtimes CRUD ───────────────────────────────────────────
    async getShowtimeById(id) {
      const row = await db('showtimes').where({ id: Number(id) }).first();
      if (!row) return null;
      return {
        id: row.id,
        movieId: row.movie_id,
        roomId: row.room_id,
        cinemaId: row.cinema_id,
        format: row.format,
        language: row.language,
        startTime: new Date(row.start_time).toISOString(),
        endTime: new Date(row.end_time).toISOString(),
        basePrice: row.base_price,
        status: row.status,
      };
    },

    async createShowtime({ movieId, roomId, format, language = 'Phụ đề tiếng Việt', startTime, basePrice, status = 'on_sale' }) {
      const movie = await db('movies').where({ id: Number(movieId) }).first();
      if (!movie) throw new NotFoundError('Không tìm thấy phim');
      const room = await db('rooms').where({ id: Number(roomId) }).first();
      if (!room) throw new NotFoundError('Không tìm thấy phòng chiếu');

      const startMs = new Date(startTime).getTime();
      const endMs = startMs + (movie.duration_minutes + 15) * 60 * 1000;
      const startIso = new Date(startMs).toISOString();
      const endIso = new Date(endMs).toISOString();

      const overlap = await db('showtimes')
        .where({ room_id: room.id })
        .whereNot({ status: 'cancelled' })
        .andWhere('start_time', '<', endIso)
        .andWhere('end_time', '>', startIso)
        .first();
      if (overlap) {
        throw new ConflictError('Phòng chiếu đã có suất chiếu trùng khung giờ này');
      }

      const [row] = await db('showtimes')
        .insert({
          movie_id: movie.id,
          room_id: room.id,
          cinema_id: room.cinema_id,
          format: format || room.format || '2D',
          language,
          start_time: startIso,
          end_time: endIso,
          base_price: Number(basePrice),
          status,
        })
        .returning('*');
      return this.getShowtimeById(row.id);
    },

    async updateShowtime(id, patch) {
      const update = {};
      if (patch.format !== undefined) update.format = patch.format;
      if (patch.language !== undefined) update.language = patch.language;
      if (patch.basePrice !== undefined) update.base_price = Number(patch.basePrice);
      if (patch.status !== undefined) update.status = patch.status;
      if (patch.startTime !== undefined) {
        const st = await db('showtimes').where({ id: Number(id) }).first();
        if (!st) throw new NotFoundError('Không tìm thấy suất chiếu');
        const movie = await db('movies').where({ id: st.movie_id }).first();
        const startMs = new Date(patch.startTime).getTime();
        const endMs = startMs + ((movie?.duration_minutes ?? 120) + 15) * 60 * 1000;
        update.start_time = new Date(startMs).toISOString();
        update.end_time = new Date(endMs).toISOString();
      }
      const [row] = await db('showtimes').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy suất chiếu');
      return this.getShowtimeById(row.id);
    },

    async deleteShowtime(id) {
      const [row] = await db('showtimes').where({ id: Number(id) }).update({ status: 'cancelled' }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy suất chiếu');
      return { id: row.id, deleted: true };
    },

    // ─── Price Rules & Concessions CRUD ───────────────────────────
    async createPriceRule(input) {
      const [row] = await db('price_rules')
        .insert({
          name: input.name,
          seat_type: input.seatType,
          format: input.format ?? null,
          base_price: Number(input.basePrice),
          weekend_surcharge: Number(input.weekendSurcharge ?? 15000),
          prime_time_surcharge: Number(input.primeTimeSurcharge ?? 10000),
          is_active: input.isActive !== undefined ? Boolean(input.isActive) : true,
        })
        .returning('*');
      return mapPriceRule(row);
    },

    async updatePriceRule(id, patch) {
      const update = {};
      if (patch.name !== undefined) update.name = patch.name;
      if (patch.seatType !== undefined) update.seat_type = patch.seatType;
      if (patch.format !== undefined) update.format = patch.format;
      if (patch.basePrice !== undefined) update.base_price = Number(patch.basePrice);
      if (patch.weekendSurcharge !== undefined) update.weekend_surcharge = Number(patch.weekendSurcharge);
      if (patch.primeTimeSurcharge !== undefined) update.prime_time_surcharge = Number(patch.primeTimeSurcharge);
      if (patch.isActive !== undefined) update.is_active = Boolean(patch.isActive);
      const [row] = await db('price_rules').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy bảng giá');
      return mapPriceRule(row);
    },

    async deletePriceRule(id) {
      const [row] = await db('price_rules').where({ id: Number(id) }).update({ is_active: false }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy bảng giá');
      return { id: row.id, deleted: true };
    },

    async createConcession(input) {
      const [row] = await db('concessions')
        .insert({
          name: input.name,
          description: input.description,
          price: Number(input.price),
          image_url: input.imageUrl ?? null,
          category: input.category ?? 'combo',
          is_active: input.isActive !== undefined ? Boolean(input.isActive) : true,
        })
        .returning('*');
      return mapConcession(row);
    },

    async updateConcession(id, patch) {
      const update = {};
      if (patch.name !== undefined) update.name = patch.name;
      if (patch.description !== undefined) update.description = patch.description;
      if (patch.price !== undefined) update.price = Number(patch.price);
      if (patch.imageUrl !== undefined) update.image_url = patch.imageUrl;
      if (patch.category !== undefined) update.category = patch.category;
      if (patch.isActive !== undefined) update.is_active = Boolean(patch.isActive);
      const [row] = await db('concessions').where({ id: Number(id) }).update(update).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy combo');
      return mapConcession(row);
    },

    async deleteConcession(id) {
      const [row] = await db('concessions').where({ id: Number(id) }).update({ is_active: false }).returning('*');
      if (!row) throw new NotFoundError('Không tìm thấy combo');
      return { id: row.id, deleted: true };
    },

    // ─── Admin Bookings & Reports ─────────────────────────────────
    async listAdminBookings({ cinemaId, status, page = 1, pageSize = 20 } = {}) {
      const base = db('bookings')
        .join('showtimes', 'bookings.showtime_id', 'showtimes.id')
        .join('movies', 'showtimes.movie_id', 'movies.id')
        .join('cinemas', 'showtimes.cinema_id', 'cinemas.id');
      if (cinemaId) base.where('showtimes.cinema_id', Number(cinemaId));
      if (status) base.where('bookings.status', status);

      const [{ count }] = await base.clone().count('bookings.id as count');
      const total = Number(count);
      const rows = await base
        .select(
          'bookings.*',
          'showtimes.cinema_id',
          'showtimes.start_time',
          'movies.title as movie_title',
          'cinemas.name as cinema_name'
        )
        .orderBy('bookings.created_at', 'desc')
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      return {
        items: rows.map((r) => ({
          id: r.id,
          bookingCode: r.booking_code,
          showtimeId: r.showtime_id,
          cinemaId: r.cinema_id,
          movieTitle: r.movie_title,
          cinemaName: r.cinema_name,
          startTime: new Date(r.start_time).toISOString(),
          customerName: r.customer_name,
          customerEmail: r.customer_email,
          totalAmount: r.total_amount,
          status: r.status,
          createdAt: new Date(r.created_at).toISOString(),
        })),
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      };
    },

    async getReportsSummary({ cinemaId, from, to } = {}) {
      const stQuery = db('showtimes');
      if (cinemaId) stQuery.where('cinema_id', Number(cinemaId));
      if (from) stQuery.andWhere('start_time', '>=', new Date(from).toISOString());
      if (to) stQuery.andWhere('start_time', '<=', new Date(to).toISOString());
      const showtimes = await stQuery.select('id', 'room_id', 'movie_id', 'cinema_id');
      const stIds = showtimes.map((s) => s.id);

      if (stIds.length === 0) {
        return {
          overview: { totalRevenue: 0, totalTickets: 0, totalBookings: 0, totalShowtimes: 0, occupancyRate: 0 },
          byMovie: [],
          byCinema: [],
          byDate: [],
        };
      }

      const bookingRows = await db('bookings')
        .join('showtimes', 'bookings.showtime_id', 'showtimes.id')
        .join('movies', 'showtimes.movie_id', 'movies.id')
        .join('cinemas', 'showtimes.cinema_id', 'cinemas.id')
        .whereIn('bookings.showtime_id', stIds)
        .whereIn('bookings.status', ['paid', 'pending'])
        .select(
          'bookings.id',
          'bookings.total_amount',
          'bookings.created_at',
          'showtimes.movie_id',
          'showtimes.cinema_id',
          'movies.title as movie_title',
          'cinemas.name as cinema_name'
        );

      const bookingIds = bookingRows.map((b) => b.id);
      const seatCounts = bookingIds.length
        ? await db('booking_seats').whereIn('booking_id', bookingIds).groupBy('booking_id').select('booking_id').count('id as cnt')
        : [];
      const seatCountMap = new Map(seatCounts.map((s) => [s.booking_id, Number(s.cnt)]));

      let totalRevenue = 0;
      let totalTickets = 0;
      const byMovieMap = new Map();
      const byCinemaMap = new Map();
      const byDateMap = new Map();

      for (const b of bookingRows) {
        const tickets = seatCountMap.get(b.id) ?? 0;
        totalRevenue += b.total_amount;
        totalTickets += tickets;

        const m = byMovieMap.get(b.movie_id) ?? { movieId: b.movie_id, title: b.movie_title, revenue: 0, ticketsSold: 0, bookingsCount: 0 };
        m.revenue += b.total_amount;
        m.ticketsSold += tickets;
        m.bookingsCount += 1;
        byMovieMap.set(b.movie_id, m);

        const c = byCinemaMap.get(b.cinema_id) ?? { cinemaId: b.cinema_id, name: b.cinema_name, revenue: 0, ticketsSold: 0, bookingsCount: 0 };
        c.revenue += b.total_amount;
        c.ticketsSold += tickets;
        c.bookingsCount += 1;
        byCinemaMap.set(b.cinema_id, c);

        const dKey = new Date(b.created_at).toISOString().slice(0, 10);
        const d = byDateMap.get(dKey) ?? { date: dKey, revenue: 0, ticketsSold: 0 };
        d.revenue += b.total_amount;
        d.ticketsSold += tickets;
        byDateMap.set(dKey, d);
      }

      const roomIds = [...new Set(showtimes.map((s) => s.room_id))];
      const roomSeatCounts = await db('seats')
        .whereIn('room_id', roomIds)
        .andWhere({ is_active: true })
        .groupBy('room_id')
        .select('room_id')
        .count('id as cnt');
      const roomCapMap = new Map(roomSeatCounts.map((r) => [r.room_id, Number(r.cnt)]));
      const totalCapacity = showtimes.reduce((sum, s) => sum + (roomCapMap.get(s.room_id) ?? 0), 0);
      const occupancyRate = totalCapacity > 0 ? Number(((totalTickets / totalCapacity) * 100).toFixed(2)) : 0;

      return {
        overview: {
          totalRevenue,
          totalTickets,
          totalBookings: bookingRows.length,
          totalShowtimes: showtimes.length,
          occupancyRate,
        },
        byMovie: [...byMovieMap.values()].sort((a, b) => b.revenue - a.revenue),
        byCinema: [...byCinemaMap.values()].sort((a, b) => b.revenue - a.revenue),
        byDate: [...byDateMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      };
    },
  };
}
