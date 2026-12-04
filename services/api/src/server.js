import { createApp } from './app.js';
import { logger } from './config/logger.js';

const PORT = Number(process.env.PORT || process.env.API_PORT || 4000);
const app = createApp();

app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Core Cinema API service started');
});
