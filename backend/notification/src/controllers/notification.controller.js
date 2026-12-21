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
    },

    async sendPaymentOtpEmail(req, res, next) {
      try {
        const to = String(req.body?.to || '').trim();
        const bookingCode = String(req.body?.bookingCode || '').trim();
        const otp = String(req.body?.otp || '').trim();
        const amount = Number(req.body?.amount || 0);
        if (!to || !bookingCode || !/^\d{6}$/.test(otp)) {
          return sendProblem(res, req, 400, 'Invalid payment OTP payload', {
            code: 'BAD_REQUEST'
          });
        }
        const safeCode = bookingCode.replace(/[<>&'"]/g, '');
        const formattedAmount = new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
        const html = `
          <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
            <h2 style="margin:0 0 8px;color:#0f172a;">Mã xác thực thanh toán OTP</h2>
            <p style="margin:0 0 16px;color:#475569;font-size:14px;">
              Đơn đặt vé <strong>${safeCode}</strong> · Số tiền: <strong style="color:#e11d48;">${formattedAmount}</strong>
            </p>
            <div style="background:#0f172a;color:#fcd34d;font-size:32px;font-weight:800;letter-spacing:8px;text-align:center;padding:16px;border-radius:10px;margin:16px 0;">
              ${otp}
            </div>
            <p style="margin:0;color:#64748b;font-size:13px;">
              Mã OTP có hiệu lực trong 3 phút. Không chia sẻ mã này cho bất kỳ ai.
            </p>
          </div>
        `;
        const info = await transporter.sendMail({
          from: mailFrom,
          to,
          subject: `[CineViet] Mã OTP xác thực thanh toán đơn ${safeCode}`,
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
    }
  };
}
