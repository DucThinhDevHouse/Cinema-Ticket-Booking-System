import nodemailer from 'nodemailer';

export function parseFromAddress(from, fallbackEmail = '') {
  const raw = String(from || '').trim().replace(/^["']|["']$/g, '');
  const match = raw.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '') || 'CineViet';
    const email = match[2].trim();
    return { name, email };
  }
  if (raw.includes('@')) {
    return { name: 'CineViet', email: raw };
  }
  return { name: raw || 'CineViet', email: String(fallbackEmail || '').trim() };
}

export function getMailTransportMode(env) {
  if (String(env?.BREVO_API_KEY || '').trim()) return 'brevo';
  if (String(env?.RESEND_API_KEY || '').trim()) return 'resend';
  return 'smtp';
}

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

function toBase64Content(content) {
  if (Buffer.isBuffer(content)) return content.toString('base64');
  if (content instanceof Uint8Array) return Buffer.from(content).toString('base64');
  return Buffer.from(String(content || ''), 'utf8').toString('base64');
}

function createBrevoTransport(env) {
  const apiKey = String(env.BREVO_API_KEY).trim();
  const timeoutMs = Number(env.SMTP_SOCKET_TIMEOUT_MS || 20000);
  const fallbackSenderEmail = String(env.SMTP_USER || '').trim();

  return {
    async verify() {
      const res = await fetch('https://api.brevo.com/v3/account', {
        method: 'GET',
        headers: { 'api-key': apiKey, accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const err = new Error(`Brevo verify failed (${res.status}): ${text.slice(0, 200)}`);
        err.code = 'EBREVO_VERIFY';
        err.responseCode = res.status;
        throw err;
      }
      return true;
    },

    async sendMail({ from, to, subject, html, text, attachments = [] }) {
      const sender = parseFromAddress(from, fallbackSenderEmail);
      const recipients = (Array.isArray(to) ? to : [to])
        .map((addr) => String(addr || '').trim())
        .filter(Boolean)
        .map((email) => ({ email }));

      const body = {
        sender,
        to: recipients,
        subject: String(subject || ''),
        ...(html ? { htmlContent: String(html) } : {}),
        ...(text ? { textContent: String(text) } : {})
      };

      if (Array.isArray(attachments) && attachments.length > 0) {
        body.attachment = attachments.map((att) => ({
          name: att.filename || 'attachment.bin',
          content: toBase64Content(att.content)
        }));
      }

      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });

      const responseText = await res.text().catch(() => '');
      if (!res.ok) {
        const err = new Error(`Brevo API error (${res.status}): ${responseText.slice(0, 200)}`);
        err.code = 'EBREVO_HTTP';
        err.responseCode = res.status;
        err.command = 'BREVO_HTTP';
        throw err;
      }

      let data = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = {};
      }

      return { messageId: data.messageId || null };
    }
  };
}

function createResendTransport(env) {
  const apiKey = String(env.RESEND_API_KEY).trim();
  const timeoutMs = Number(env.SMTP_SOCKET_TIMEOUT_MS || 20000);

  return {
    async verify() {
      return true;
    },

    async sendMail({ from, to, subject, html, text, attachments = [] }) {
      let renderedHtml = html ? String(html) : '';
      const mappedAttachments = Array.isArray(attachments)
        ? attachments.map((att) => {
            const item = {
              filename: att.filename || 'attachment.bin',
              content: toBase64Content(att.content)
            };
            if (att.cid) {
              item.content_id = att.cid;
              renderedHtml = renderedHtml.replace(
                /src="data:image\/png;base64,[^"]+"/i,
                `src="cid:${att.cid}"`
              );
            }
            return item;
          })
        : [];

      const body = {
        from: String(from || '').trim(),
        to: Array.isArray(to) ? to : [String(to || '').trim()],
        subject: String(subject || ''),
        ...(renderedHtml ? { html: renderedHtml } : {}),
        ...(text ? { text: String(text) } : {})
      };

      if (mappedAttachments.length > 0) {
        body.attachments = mappedAttachments;
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });

      const responseText = await res.text().catch(() => '');
      if (!res.ok) {
        const err = new Error(`Resend API error (${res.status}): ${responseText.slice(0, 200)}`);
        err.code = 'ERESEND_HTTP';
        err.responseCode = res.status;
        err.command = 'RESEND_HTTP';
        throw err;
      }

      let data = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = {};
      }

      return { messageId: data.id || null };
    }
  };
}

export function createMailTransport(env) {
  const mode = getMailTransportMode(env);
  if (mode === 'brevo') {
    return createBrevoTransport(env);
  }
  if (mode === 'resend') {
    return createResendTransport(env);
  }
  return nodemailer.createTransport(buildMailTransportOptions(env));
}
