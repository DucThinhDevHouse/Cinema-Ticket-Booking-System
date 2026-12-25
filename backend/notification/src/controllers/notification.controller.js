import QRCode from 'qrcode';
import {
  sendVerificationEmailSchema,
  sendTicketEmailSchema,
  sendBookingCancelledEmailSchema,
  sendPaymentOtpSchema,
  maskEmail,
  sendProblem
} from '@cinema/shared-s2s';
import {
  renderVerificationEmailHtml,
  renderTicketEmailHtml,
  renderBookingCancelledEmailHtml,
  renderPaymentOtpEmailHtml
} from '../templates.js';

function logSmtpFailure(req, template, to, err) {
  req.log?.error(
    {
      template,
      recipient: maskEmail(to),
      err: err?.message,
      code: err?.code,
      responseCode: err?.responseCode,
      command: err?.command,
      requestId: req.requestId || req.id
    },
    'SMTP email delivery failed'
  );
}

export function createNotificationController({ transporter, mailFrom }) {
  return {
    async sendVerificationEmail(req, res, next) {
      let recipient = '';
      try {
        const parsed = sendVerificationEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid verification email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const { to, fullName, verifyUrl } = parsed.data;
        recipient = to;
        const html = renderVerificationEmailHtml({ fullName, verifyUrl });
        const info = await transporter.sendMail({
          from: mailFrom,
          to,
          subject: 'Xác thực tài khoản - Cinema Ticket Booking',
          html
        });

        req.log?.info(
          { template: 'verify-email', recipient: maskEmail(to), messageId: info.messageId || null },
          'Email sent'
        );

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null
          }
        });
      } catch (err) {
        logSmtpFailure(req, 'verify-email', recipient, err);
        return next(err);
      }
    },

    async sendTicketEmail(req, res, next) {
      let recipient = '';
      try {
        const parsed = sendTicketEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid ticket email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const data = parsed.data;
        recipient = data.to;
        const [qrDataUrl, qrBuffer] = await Promise.all([
          QRCode.toDataURL(data.qrPayload, { width: 240, margin: 1 }),
          QRCode.toBuffer(data.qrPayload, { width: 240, margin: 1 })
        ]);
        const html = renderTicketEmailHtml({ ...data, qrDataUrl });
        const info = await transporter.sendMail({
          from: mailFrom,
          to: data.to,
          subject: `Vé điện tử ${data.bookingCode} - ${data.movieTitle}`,
          html,
          attachments: [
            {
              filename: `ticket-${data.bookingCode}.png`,
              content: qrBuffer,
              contentType: 'image/png',
              cid: 'ticket-qr'
            }
          ]
        });

        req.log?.info(
          { template: 'e-ticket', recipient: maskEmail(data.to), bookingCode: data.bookingCode, messageId: info.messageId || null },
          'Email sent'
        );

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null,
            bookingCode: data.bookingCode
          }
        });
      } catch (err) {
        logSmtpFailure(req, 'e-ticket', recipient, err);
        return next(err);
      }
    },

    async sendBookingCancelledEmail(req, res, next) {
      let recipient = '';
      try {
        const parsed = sendBookingCancelledEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid cancellation email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const data = parsed.data;
        recipient = data.to;
        const html = renderBookingCancelledEmailHtml(data);
        const info = await transporter.sendMail({
          from: mailFrom,
          to: data.to,
          subject: `Xác nhận hủy vé ${data.bookingCode} - ${data.movieTitle}`,
          html
        });

        req.log?.info(
          { template: 'booking-cancelled', recipient: maskEmail(data.to), bookingCode: data.bookingCode, messageId: info.messageId || null },
          'Email sent'
        );

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null,
            bookingCode: data.bookingCode
          }
        });
      } catch (err) {
        logSmtpFailure(req, 'booking-cancelled', recipient, err);
        return next(err);
      }
    },

    async sendPaymentOtpEmail(req, res, next) {
      let recipient = '';
      try {
        const parsed = sendPaymentOtpSchema.safeParse({
          to: req.body?.to,
          bookingCode: req.body?.bookingCode,
          otp: req.body?.otp,
          amount: Number(req.body?.amount ?? 0)
        });
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid payment OTP payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const { to, bookingCode, otp, amount } = parsed.data;
        recipient = to;
        const html = renderPaymentOtpEmailHtml({ bookingCode, otp, amount });
        const info = await transporter.sendMail({
          from: mailFrom,
          to,
          subject: `[CineViet] Mã OTP xác thực thanh toán đơn ${bookingCode}`,
          html
        });

        req.log?.info(
          { template: 'payment-otp', recipient: maskEmail(to), bookingCode, messageId: info.messageId || null },
          'Email sent'
        );

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null
          }
        });
      } catch (err) {
        logSmtpFailure(req, 'payment-otp', recipient, err);
        return next(err);
      }
    }
  };
}
