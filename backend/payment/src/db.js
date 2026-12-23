import { fileURLToPath } from 'node:url';
import knex from 'knex';

export function createPaymentDb(connectionString, statementTimeoutMs = 5000) {
  const safeTimeout = Math.max(1000, Number(statementTimeoutMs) || 5000);
  return knex({
    client: 'pg',
    connection: connectionString,
    pool: {
      min: 2,
      max: 10,
      afterCreate(conn, done) {
        conn.query(`SET statement_timeout = ${safeTimeout}`, (err) => done(err, conn));
      }
    },
    migrations: {
      directory: fileURLToPath(new URL('../db/migrations', import.meta.url)),
      tableName: 'knex_migrations_payment'
    },
    seeds: {
      directory: fileURLToPath(new URL('../db/seeds', import.meta.url))
    }
  });
}
