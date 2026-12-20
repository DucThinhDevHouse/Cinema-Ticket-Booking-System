import QRCode from 'qrcode';
import {
  sendVerificationEmailSchema,
  sendTicketEmailSchema,
  sendBookingCancelledEmailSchema,
  sendProblem
} from '@cinema/shared-s2s';
import {
  renderVerificationEmailHtml,
  renderTicketEmailHtml,
  renderBookingCancelledEmailHtml
} from '../templates.js';

export function createNotificationController({ transporter, mailFrom }) {
  return {
    async sendVerificationEmail(req, res, next) {
      try {
        const parsed = sendVerificationEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid verification email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const { to, fullName, verifyUrl } = parsed.data;
        const html = renderVerificationEmailHtml({ fullName, verifyUrl });
        const info = await transporter.sendMail({
          from: mailFrom,
          to,
          subject: 'Xác thực tài khoản - Cinema Ticket Booking',
          html
        });

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null
          }
        });
      } catch (err) {
        return next(err);
      }
    },

    async sendTicketEmail(req, res, next) {
      try {
        const parsed = sendTicketEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid ticket email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const data = parsed.data;
        const qrDataUrl = await QRCode.toDataURL(data.qrPayload, {
          width: 240,
          margin: 1
        });
        const html = renderTicketEmailHtml({ ...data, qrDataUrl });
        const info = await transporter.sendMail({
          from: mailFrom,
          to: data.to,
          subject: `Vé điện tử ${data.bookingCode} - ${data.movieTitle}`,
          html
        });

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null,
            bookingCode: data.bookingCode
          }
        });
      } catch (err) {
        return next(err);
      }
    },

    async sendBookingCancelledEmail(req, res, next) {
      try {
        const parsed = sendBookingCancelledEmailSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendProblem(res, req, 400, 'Invalid cancellation email payload', {
            code: 'BAD_REQUEST',
            errors: parsed.error.issues
          });
        }

        const data = parsed.data;
        const html = renderBookingCancelledEmailHtml(data);
        const info = await transporter.sendMail({
          from: mailFrom,
          to: data.to,
          subject: `Xác nhận hủy vé ${data.bookingCode} - ${data.movieTitle}`,
          html
        });

        return res.status(202).json({
          data: {
            accepted: true,
            messageId: info.messageId || null,
            bookingCode: data.bookingCode
          }
        });
      } catch (err) {
        return next(err);
      }
    }
  };
}
