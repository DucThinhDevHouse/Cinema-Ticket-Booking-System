export async function up(knex) {
  await knex.schema.createTable('cinemas', (t) => {
    t.increments('id');
    t.string('name', 150).notNullable();
    t.string('slug', 160).notNullable().unique();
    t.string('address', 255).notNullable();
    t.string('city', 100).notNullable().defaultTo('TP. Hồ Chí Minh');
    t.string('phone', 20);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('rooms', (t) => {
    t.increments('id');
    t.integer('cinema_id').notNullable().references('id').inTable('cinemas').onDelete('CASCADE');
    t.string('name', 100).notNullable();
    t.string('format', 10).notNullable().defaultTo('2D');
    t.integer('total_rows').notNullable();
    t.integer('total_cols').notNullable();
    t.boolean('is_active').notNullable().defaultTo(true);
    t.index(['cinema_id'], 'idx_rooms_cinema_id');
  });

  await knex.schema.createTable('seats', (t) => {
    t.increments('id');
    t.integer('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
    t.string('row_label', 5).notNullable();
    t.integer('col_number').notNullable();
    t.string('seat_code', 10).notNullable();
    t.string('seat_type', 20).notNullable().defaultTo('standard');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.unique(['room_id', 'seat_code'], { indexName: 'seats_room_code_unique' });
    t.index(['room_id', 'row_label', 'col_number'], 'idx_seats_room_position');
  });

  await knex.schema.createTable('genres', (t) => {
    t.increments('id');
    t.string('name', 80).notNullable().unique();
    t.string('slug', 100).notNullable().unique();
  });

  await knex.schema.createTable('movies', (t) => {
    t.increments('id');
    t.string('title', 200).notNullable();
    t.string('original_title', 200);
    t.string('slug', 220).notNullable().unique();
    t.text('synopsis').notNullable();
    t.integer('duration_minutes').notNullable();
    t.date('release_date').notNullable();
    t.string('age_rating', 10).notNullable().defaultTo('P');
    t.string('director', 120);
    t.text('cast_list');
    t.text('poster_url').notNullable();
    t.text('backdrop_url');
    t.text('trailer_url');
    t.decimal('rating', 3, 1).notNullable().defaultTo(0);
    t.string('status', 20).notNullable().defaultTo('now_showing');
    t.jsonb('formats').notNullable().defaultTo(JSON.stringify(['2D']));
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.check('duration_minutes > 0', [], 'movies_duration_positive');
    t.index(['status', 'release_date'], 'idx_movies_status_release');
  });

  await knex.schema.createTable('movie_genres', (t) => {
    t.integer('movie_id').notNullable().references('id').inTable('movies').onDelete('CASCADE');
    t.integer('genre_id').notNullable().references('id').inTable('genres').onDelete('CASCADE');
    t.primary(['movie_id', 'genre_id']);
    t.index(['genre_id'], 'idx_movie_genres_genre_id');
  });

  await knex.schema.createTable('price_rules', (t) => {
    t.increments('id');
    t.string('name', 120).notNullable();
    t.string('seat_type', 20).notNullable();
    t.string('format', 10);
    t.integer('base_price').notNullable();
    t.integer('weekend_surcharge').notNullable().defaultTo(15000);
    t.integer('prime_time_surcharge').notNullable().defaultTo(10000);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.check('base_price >= 0', [], 'price_rules_base_price_non_neg');
  });

  await knex.schema.createTable('concessions', (t) => {
    t.increments('id');
    t.string('name', 150).notNullable();
    t.text('description').notNullable();
    t.integer('price').notNullable();
    t.text('image_url');
    t.string('category', 40).notNullable().defaultTo('combo');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.check('price >= 0', [], 'concessions_price_non_neg');
  });

  await knex.schema.createTable('showtimes', (t) => {
    t.increments('id');
    t.integer('movie_id').notNullable().references('id').inTable('movies').onDelete('CASCADE');
    t.integer('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
    t.integer('cinema_id').notNullable().references('id').inTable('cinemas').onDelete('CASCADE');
    t.string('format', 10).notNullable().defaultTo('2D');
    t.string('language', 60).notNullable().defaultTo('Phụ đề tiếng Việt');
    t.timestamp('start_time', { useTz: true }).notNullable();
    t.timestamp('end_time', { useTz: true }).notNullable();
    t.integer('base_price').notNullable();
    t.string('status', 20).notNullable().defaultTo('on_sale');
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.check('base_price >= 0', [], 'showtimes_base_price_non_neg');
    t.index(['movie_id', 'start_time'], 'idx_showtimes_movie_start');
    t.index(['cinema_id', 'start_time'], 'idx_showtimes_cinema_start');
    t.index(['status', 'start_time'], 'idx_showtimes_status_start');
  });

  await knex.schema.createTable('seat_holds', (t) => {
    t.increments('id');
    t.integer('showtime_id').notNullable().references('id').inTable('showtimes').onDelete('CASCADE');
    t.integer('seat_id').notNullable().references('id').inTable('seats').onDelete('CASCADE');
    t.string('hold_token', 128).notNullable();
    t.integer('user_id');
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.unique(['showtime_id', 'seat_id'], { indexName: 'seat_holds_showtime_seat_unique' });
    t.index(['showtime_id', 'expires_at'], 'idx_seat_holds_showtime_exp');
    t.index(['hold_token'], 'idx_seat_holds_token');
  });

  await knex.schema.createTable('bookings', (t) => {
    t.increments('id');
    t.string('booking_code', 24).notNullable().unique();
    t.integer('showtime_id').notNullable().references('id').inTable('showtimes').onDelete('RESTRICT');
    t.integer('user_id');
    t.boolean('is_guest').notNullable().defaultTo(true);
    t.string('customer_name', 120).notNullable();
    t.string('customer_email', 255).notNullable();
    t.string('customer_phone', 20).notNullable();
    t.integer('seats_subtotal').notNullable().defaultTo(0);
    t.integer('concessions_subtotal').notNullable().defaultTo(0);
    t.integer('total_amount').notNullable();
    t.string('status', 20).notNullable().defaultTo('pending');
    t.boolean('is_checked_in').notNullable().defaultTo(false);
    t.integer('refund_amount').notNullable().defaultTo(0);
    t.text('cancel_reason');
    t.timestamp('cancelled_at', { useTz: true });
    t.timestamp('expires_at', { useTz: true });
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.check('total_amount >= 0', [], 'bookings_total_non_neg');
    t.index(['user_id', 'created_at'], 'idx_bookings_user_created');
    t.index(['showtime_id', 'status'], 'idx_bookings_showtime_status');
    t.index(['customer_email'], 'idx_bookings_email');
  });

  await knex.schema.createTable('booking_seats', (t) => {
    t.increments('id');
    t.integer('booking_id').notNullable().references('id').inTable('bookings').onDelete('CASCADE');
    t.integer('showtime_id').notNullable().references('id').inTable('showtimes').onDelete('CASCADE');
    t.integer('seat_id').notNullable().references('id').inTable('seats').onDelete('RESTRICT');
    t.string('seat_code', 10).notNullable();
    t.string('seat_type', 20).notNullable();
    t.integer('unit_price').notNullable();
    t.unique(['showtime_id', 'seat_id'], { indexName: 'booking_seats_showtime_seat_unique' });
    t.index(['booking_id'], 'idx_booking_seats_booking_id');
  });

  await knex.schema.createTable('booking_concessions', (t) => {
    t.increments('id');
    t.integer('booking_id').notNullable().references('id').inTable('bookings').onDelete('CASCADE');
    t.integer('concession_id').notNullable().references('id').inTable('concessions').onDelete('RESTRICT');
    t.string('name', 150).notNullable();
    t.integer('quantity').notNullable();
    t.integer('unit_price').notNullable();
    t.integer('subtotal').notNullable();
    t.check('quantity > 0', [], 'booking_concessions_qty_pos');
    t.index(['booking_id'], 'idx_booking_concessions_booking_id');
  });

  await knex.schema.createTable('idempotency_keys', (t) => {
    t.string('scope_key', 120).notNullable();
    t.string('key', 255).notNullable();
    t.string('request_hash', 64).notNullable();
    t.integer('status_code');
    t.jsonb('response_body');
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(['scope_key', 'key']);
  });
}

export async function down(knex) {
  await knex.schema
    .dropTableIfExists('idempotency_keys')
    .dropTableIfExists('booking_concessions')
    .dropTableIfExists('booking_seats')
    .dropTableIfExists('bookings')
    .dropTableIfExists('seat_holds')
    .dropTableIfExists('showtimes')
    .dropTableIfExists('concessions')
    .dropTableIfExists('price_rules')
    .dropTableIfExists('movie_genres')
    .dropTableIfExists('movies')
    .dropTableIfExists('genres')
    .dropTableIfExists('seats')
    .dropTableIfExists('rooms')
    .dropTableIfExists('cinemas');
}
