import express from 'express';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const app = express();

app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(pinoHttp({ logger }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'payment', timestamp: new Date().toISOString() });
});

// TODO: Mount payment routes and OpenAPI /docs

const PORT = Number(process.env.PORT || process.env.PAYMENT_PORT || 4001);
app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Payment service started');
});
