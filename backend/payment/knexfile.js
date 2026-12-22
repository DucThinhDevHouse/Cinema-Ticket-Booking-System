const statementTimeoutMs = Math.max(1000, Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 5000);

const poolConfig = {
  min: 2,
  max: 10,
  afterCreate(conn, done) {
    conn.query(`SET statement_timeout = ${statementTimeoutMs}`, (err) => done(err, conn));
  },
};

export default {
  development: {
    client: 'pg',
    connection: process.env.PAYMENT_DATABASE_URL || process.env.DATABASE_URL,
    pool: poolConfig,
    migrations: { directory: './db/migrations', tableName: 'knex_migrations_payment' },
    seeds: { directory: './db/seeds' },
  },
  production: {
    client: 'pg',
    connection: process.env.DATABASE_URL || process.env.PAYMENT_DATABASE_URL,
    pool: poolConfig,
    migrations: { directory: './db/migrations', tableName: 'knex_migrations_payment' },
    seeds: { directory: './db/seeds' },
  },
};
