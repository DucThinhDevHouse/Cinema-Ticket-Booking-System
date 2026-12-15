import nodemailer from 'nodemailer';

export function createMailTransport(env) {
  const options = {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE
  };

  if (env.SMTP_USER) {
    options.auth = {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS
    };
  }

  return nodemailer.createTransport(options);
}
