import { loadNotificationEnv } from './env.js';
import { buildMailTransportOptions, createMailTransport, getMailTransportMode } from './mailer.js';
import { createNotificationApp } from './app.js';

const env = loadNotificationEnv();
const mailTransport = getMailTransportMode(env);
const transportOptions = buildMailTransportOptions(env);
const transporter = createMailTransport(env);
const app = createNotificationApp({ env, transporter });

app.listen(env.NOTIFICATION_PORT, () => {
  console.log(JSON.stringify({
    service: 'notification',
    message: 'Notification service listening',
    port: env.NOTIFICATION_PORT,
    mailTransport,
    smtpHost: transportOptions.host,
    smtpPort: transportOptions.port,
    smtpSecure: transportOptions.secure,
    smtpAuthEnabled: Boolean(transportOptions.auth),
    requireTLS: Boolean(transportOptions.requireTLS)
  }));
});
