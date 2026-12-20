export async function up(knex) {
  await knex.schema.alterTable('bookings', (t) => {
    t.string('payment_session_id', 64);
  });

  await knex.schema.createTable('tickets', (t) => {
    t.increments('id');
    t.integer('booking_id').notNullable().references('id').inTable('bookings').onDelete('CASCADE');
    t.string('qr_code', 128).notNullable().unique();
    t.string('seat_code', 16).notNullable();
    t.timestamp('checked_in_at', { useTz: true });
    t.integer('checked_in_by');
    t.index(['booking_id'], 'idx_tickets_booking_id');
  });

  await knex.schema.createTable('webhook_events', (t) => {
    t.string('event_id', 64).primary();
    t.timestamp('processed_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex) {
  await knex.schema
    .dropTableIfExists('webhook_events')
    .dropTableIfExists('tickets');

  await knex.schema.alterTable('bookings', (t) => {
    t.dropColumn('payment_session_id');
  });
}
