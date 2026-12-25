export async function up(knex) {
  if (!(await knex.schema.hasTable('payment_sessions'))) {
    await knex.schema.createTable('payment_sessions', (table) => {
      table.string('id', 64).primary();
      table.string('booking_id', 64).notNullable().index();
      table.string('booking_code', 32).notNullable().index();
      table.integer('amount').notNullable();
      table.string('currency', 8).notNullable().defaultTo('VND');
      table.string('customer_email', 255).notNullable();
      table.string('return_url', 512);
      table.string('status', 24).notNullable().defaultTo('PENDING');
      table.string('failure_reason', 255);
      table.string('webhook_event_id', 64);
      table.string('webhook_status', 24).notNullable().defaultTo('NOT_SENT');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('payment_webhook_events'))) {
    await knex.schema.createTable('payment_webhook_events', (table) => {
      table.string('event_id', 64).primary();
      table.string('payment_session_id', 64).notNullable().index();
      table.string('event_type', 64).notNullable();
      table.text('payload').notNullable();
      table.boolean('delivered').notNullable().defaultTo(false);
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('payment_webhook_events');
  await knex.schema.dropTableIfExists('payment_sessions');
}
