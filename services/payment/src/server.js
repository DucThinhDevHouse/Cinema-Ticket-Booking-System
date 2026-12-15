import { loadPaymentEnv } from './env.js';
import { createPaymentDb } from './db.js';
import { createPaymentApp } from './app.js';

const env = loadPaymentEnv();
const db = createPaymentDb(env.PAYMENT_DATABASE_URL, env.DB_STATEMENT_TIMEOUT_MS);

async function start() {
  await db.migrate.latest();
  const app = createPaymentApp({ env, db });
  app.listen(env.PAYMENT_PORT, () => {
    console.log(JSON.stringify({
      service: 'payment',
      message: 'Payment service listening',
      port: env.PAYMENT_PORT
    }));
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
