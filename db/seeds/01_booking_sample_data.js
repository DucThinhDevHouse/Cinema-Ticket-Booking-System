import { buildSampleDataset } from '../../backend/api/src/repositories/sample-data.js';

export async function seed(knex) {
  const data = buildSampleDataset();

  await knex.raw(`
    TRUNCATE idempotency_keys, booking_concessions, booking_seats, bookings,
             seat_holds, showtimes, concessions, price_rules,
             movie_genres, movies, genres, seats, rooms, cinemas
    RESTART IDENTITY CASCADE
  `);

  await knex('cinemas').insert(
    data.cinemas.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      address: c.address,
      city: c.city,
      phone: c.phone,
      is_active: c.isActive,
    }))
  );

  await knex('rooms').insert(
    data.rooms.map((r) => ({
      id: r.id,
      cinema_id: r.cinemaId,
      name: r.name,
      format: r.format,
      total_rows: r.totalRows,
      total_cols: r.totalCols,
      is_active: r.isActive,
    }))
  );

  await knex('seats').insert(
    data.seats.map((s) => ({
      id: s.id,
      room_id: s.roomId,
      row_label: s.rowLabel,
      col_number: s.colNumber,
      seat_code: s.seatCode,
      seat_type: s.seatType,
      is_active: s.isActive,
    }))
  );

  await knex('genres').insert(data.genres);

  await knex('movies').insert(
    data.movies.map((m) => ({
      id: m.id,
      title: m.title,
      original_title: m.originalTitle,
      slug: m.slug,
      synopsis: m.synopsis,
      duration_minutes: m.durationMinutes,
      release_date: m.releaseDate,
      age_rating: m.ageRating,
      director: m.director,
      cast_list: m.castList,
      poster_url: m.posterUrl,
      backdrop_url: m.backdropUrl,
      trailer_url: m.trailerUrl,
      rating: m.rating,
      status: m.status,
      formats: JSON.stringify(m.formats),
    }))
  );

  const movieGenreRows = [];
  for (const m of data.movies) {
    for (const genreId of m.genreIds) {
      movieGenreRows.push({ movie_id: m.id, genre_id: genreId });
    }
  }
  await knex('movie_genres').insert(movieGenreRows);

  await knex('price_rules').insert(
    data.priceRules.map((p) => ({
      id: p.id,
      name: p.name,
      seat_type: p.seatType,
      format: p.format,
      base_price: p.basePrice,
      weekend_surcharge: p.weekendSurcharge,
      prime_time_surcharge: p.primeTimeSurcharge,
      is_active: p.isActive,
    }))
  );

  await knex('concessions').insert(
    data.concessions.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      price: c.price,
      image_url: c.imageUrl,
      category: c.category,
      is_active: c.isActive,
    }))
  );

  await knex('showtimes').insert(
    data.showtimes.map((s) => ({
      id: s.id,
      movie_id: s.movieId,
      room_id: s.roomId,
      cinema_id: s.cinemaId,
      format: s.format,
      language: s.language,
      start_time: s.startTime,
      end_time: s.endTime,
      base_price: s.basePrice,
      status: s.status,
    }))
  );

  // Advance sequences past seeded IDs
  const tables = ['cinemas', 'rooms', 'seats', 'genres', 'movies', 'price_rules', 'concessions', 'showtimes'];
  for (const table of tables) {
    await knex.raw(`SELECT setval(pg_get_serial_sequence(?, 'id'), COALESCE((SELECT MAX(id) FROM ??), 1))`, [table, table]);
  }
}
