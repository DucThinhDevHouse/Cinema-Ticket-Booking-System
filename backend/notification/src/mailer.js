import nodemailer from 'nodemailer';

export function buildMailTransportOptions(env) {
  const host = String(env.SMTP_HOST || 'localhost').trim();
  const port = Number(env.SMTP_PORT || 1025);
  const secure = Boolean(env.SMTP_SECURE);
  const user = String(env.SMTP_USER || '').trim();
  const pass = String(env.SMTP_PASS || '').trim();
  const hasAuth = Boolean(user && pass);

  const options = {
    host,
    port,
    secure,
    family: 4,
    connectionTimeout: Number(env.SMTP_CONNECTION_TIMEOUT_MS || 15000),
    greetingTimeout: Number(env.SMTP_GREETING_TIMEOUT_MS || 15000),
    socketTimeout: Number(env.SMTP_SOCKET_TIMEOUT_MS || 20000)
  };

  if (hasAuth) {
    options.auth = { user, pass };
    if (port === 587 && !secure) {
      options.requireTLS = true;
    }
  }

  return options;
}

export function createMailTransport(env) {
  return nodemailer.createTransport(buildMailTransportOptions(env));
}
