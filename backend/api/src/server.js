import { createApp } from './app.js';
import { logger } from './config/logger.js';
import { destroyDb, getDb } from './config/db.js';

const PORT = Number(process.env.PORT || process.env.API_PORT || 4000);

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'unhandledRejection');
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  logger.error({ err }, 'uncaughtException');
  process.exit(1);
});

let useMemory = false;
const db = getDb();
if (db) {
  try {
    await db.raw('select 1');
    logger.info('Connected to PostgreSQL database');
  } catch (err) {
    logger.warn({ err }, 'PostgreSQL unavailable; falling back to in-memory sample store');
    useMemory = true;
  }
} else {
  useMemory = true;
}

const app = createApp({ useMemory });

const server = app.listen(PORT, () => {
  logger.info({ port: PORT, store: app.locals.store.kind }, 'Core Cinema API service started');
  console.log(`Core API:    http://localhost:${PORT}/api/v1`);
  console.log(`Swagger UI:  http://localhost:${PORT}/docs`);
});

function shutdown(signal) {
  logger.info({ signal }, 'Shutting down Core Cinema API service');
  server.close(async (err) => {
    await destroyDb();
    process.exit(err ? 1 : 0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
