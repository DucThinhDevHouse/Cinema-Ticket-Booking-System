export async function up(knex) {
  await knex.schema.createTable('users', (t) => {
    t.increments('id');
    t.string('email', 255).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('full_name', 120).notNullable();
    t.string('phone', 20);
    t.string('role', 20).notNullable().defaultTo('customer');
    t.integer('cinema_id').references('id').inTable('cinemas').onDelete('SET NULL');
    t.boolean('is_verified').notNullable().defaultTo(false);
    t.boolean('is_locked').notNullable().defaultTo(false);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['role'], 'idx_users_role');
    t.index(['cinema_id'], 'idx_users_cinema_id');
  });

  await knex.schema.createTable('refresh_tokens', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('family_id', 64).notNullable();
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('revoked_at', { useTz: true });
    t.string('replaced_by_hash', 128);
    t.string('user_agent', 255);
    t.string('ip_address', 64);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['user_id', 'revoked_at'], 'idx_refresh_tokens_user_revoked');
    t.index(['family_id'], 'idx_refresh_tokens_family');
    t.index(['expires_at'], 'idx_refresh_tokens_expires');
  });

  await knex.schema.createTable('email_verification_tokens', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('used_at', { useTz: true });
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['user_id'], 'idx_email_verif_user');
  });

  await knex.schema.createTable('password_reset_tokens', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('used_at', { useTz: true });
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['user_id'], 'idx_pwd_reset_user');
  });

  await knex.schema.createTable('audit_logs', (t) => {
    t.increments('id');
    t.integer('user_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('action', 80).notNullable();
    t.string('resource', 80).notNullable();
    t.string('resource_id', 64);
    t.jsonb('metadata');
    t.string('ip_address', 64);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['resource', 'created_at'], 'idx_audit_logs_resource_created');
    t.index(['user_id', 'created_at'], 'idx_audit_logs_user_created');
  });
}

export async function down(knex) {
  await knex.schema
    .dropTableIfExists('audit_logs')
    .dropTableIfExists('password_reset_tokens')
    .dropTableIfExists('email_verification_tokens')
    .dropTableIfExists('refresh_tokens')
    .dropTableIfExists('users');
}
