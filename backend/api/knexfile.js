export default {
  development: {
    client: 'pg',
    connection: process.env.API_DATABASE_URL || process.env.DATABASE_URL,
    pool: {
      min: 2,
      max: 10,
      afterCreate(conn, done) {
        conn.query("SET statement_timeout = '10000'; SET TIME ZONE 'Asia/Ho_Chi_Minh';", (err) => {
          done(err, conn);
        });
      },
    },
    migrations: {
      directory: '../../db/migrations',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: '../../db/seeds',
    },
  },
  test: {
    client: 'pg',
    connection: process.env.API_TEST_DATABASE_URL,
    pool: { min: 1, max: 5 },
    migrations: { directory: '../../db/migrations' },
    seeds: { directory: '../../db/seeds' },
  },
  production: {
    client: 'pg',
    connection: process.env.DATABASE_URL,
    pool: { min: 2, max: 20 },
    migrations: { directory: '../../db/migrations' },
  },
};
