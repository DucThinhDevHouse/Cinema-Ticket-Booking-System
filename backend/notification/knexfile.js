export default {
  development: {
    client: 'pg',
    connection: process.env.NOTIFICATION_DATABASE_URL || process.env.DATABASE_URL,
    migrations: { directory: './db/migrations' },
  },
  production: {
    client: 'pg',
    connection: process.env.DATABASE_URL,
    migrations: { directory: './db/migrations' },
  },
};
