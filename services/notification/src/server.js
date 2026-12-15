import { loadNotificationEnv } from './env.js';
import { createMailTransport } from './mailer.js';
import { createNotificationApp } from './app.js';

const env = loadNotificationEnv();
const transporter = createMailTransport(env);
const app = createNotificationApp({ env, transporter });

app.listen(env.NOTIFICATION_PORT, () => {
  console.log(JSON.stringify({
    service: 'notification',
    message: 'Notification service listening',
    port: env.NOTIFICATION_PORT
  }));
});
