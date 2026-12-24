import { escapeHtml } from '@cinema/shared-s2s';

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'decimal',
  maximumFractionDigits: 0
});

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
});

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

export function formatVietnamCurrency(amount) {
  return `${currencyFormatter.format(Number(amount || 0))} đ`;
}

export function formatVietnamShowtime(isoString) {
  const date = new Date(isoString);
  return `${dateFormatter.format(date)}, ${timeFormatter.format(date)}`;
}

export function renderVerificationEmailHtml({ fullName, verifyUrl }) {
  const safeName = escapeHtml(fullName);
  const safeUrl = escapeHtml(verifyUrl);

  return `<!doctype html>
<html lang="vi">
  <body style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h1 style="font-size: 20px; margin-bottom: 12px;">Xác thực tài khoản đặt vé rạp chiếu phim</h1>
      <p>Xin chào <strong>${safeName}</strong>,</p>
      <p>Vui lòng nhấn nút bên dưới để hoàn tất xác thực địa chỉ email của bạn:</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; font-weight: bold;">
          Xác thực tài khoản
        </a>
      </p>
      <p style="font-size: 13px; color: #4b5563;">Nếu nút không hoạt động, hãy sao chép đường dẫn sau: ${safeUrl}</p>
    </div>
  </body>
</html>`;
}

export function renderTicketEmailHtml({
  customerName,
  bookingCode,
  movieTitle,
  cinemaName,
  roomName,
  showtimeStart,
  seats,
  totalAmount,
  qrDataUrl
}) {
  const safeCustomerName = escapeHtml(customerName);
  const safeBookingCode = escapeHtml(bookingCode);
  const safeMovieTitle = escapeHtml(movieTitle);
  const safeCinemaName = escapeHtml(cinemaName);
  const safeRoomName = escapeHtml(roomName);
  const safeShowtime = escapeHtml(formatVietnamShowtime(showtimeStart));
  const safeSeats = escapeHtml(seats.join(', '));
  const safeAmount = escapeHtml(formatVietnamCurrency(totalAmount));

  return `<!doctype html>
<html lang="vi">
  <body style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h1 style="font-size: 20px; margin-bottom: 12px;">Vé điện tử của bạn đã sẵn sàng</h1>
      <p>Xin chào <strong>${safeCustomerName}</strong>,</p>
      <p>Cảm ơn bạn đã đặt vé. Vui lòng xuất trình mã QR bên dưới tại quầy soát vé:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 6px 0; color: #4b5563;">Mã đặt chỗ</td><td style="padding: 6px 0; font-weight: bold;">${safeBookingCode}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Phim</td><td style="padding: 6px 0;">${safeMovieTitle}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Cụm rạp</td><td style="padding: 6px 0;">${safeCinemaName} (${safeRoomName})</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Suất chiếu</td><td style="padding: 6px 0;">${safeShowtime}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Ghế</td><td style="padding: 6px 0;">${safeSeats}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Tổng tiền</td><td style="padding: 6px 0; font-weight: bold;">${safeAmount}</td></tr>
      </table>
      <div style="text-align: center; margin-top: 20px;">
        <img src="${escapeHtml(qrDataUrl)}" alt="Mã QR vé điện tử ${safeBookingCode}" width="200" height="200" />
      </div>
    </div>
  </body>
</html>`;
}

export function renderBookingCancelledEmailHtml({
  customerName,
  bookingCode,
  movieTitle,
  cinemaName,
  showtimeStart,
  refundAmount,
  reason
}) {
  const safeCustomerName = escapeHtml(customerName);
  const safeBookingCode = escapeHtml(bookingCode);
  const safeMovieTitle = escapeHtml(movieTitle);
  const safeCinemaName = escapeHtml(cinemaName);
  const safeShowtime = escapeHtml(formatVietnamShowtime(showtimeStart));
  const safeRefund = escapeHtml(formatVietnamCurrency(refundAmount));
  const safeReason = escapeHtml(reason || 'Khách hàng yêu cầu hủy vé');

  return `<!doctype html>
<html lang="vi">
  <body style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h1 style="font-size: 20px; margin-bottom: 12px;">Xác nhận hủy đơn đặt vé</h1>
      <p>Xin chào <strong>${safeCustomerName}</strong>,</p>
      <p>Đơn đặt vé của bạn đã được hủy thành công:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 6px 0; color: #4b5563;">Mã đặt chỗ</td><td style="padding: 6px 0; font-weight: bold;">${safeBookingCode}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Phim</td><td style="padding: 6px 0;">${safeMovieTitle}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Cụm rạp</td><td style="padding: 6px 0;">${safeCinemaName}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Suất chiếu</td><td style="padding: 6px 0;">${safeShowtime}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Số tiền hoàn dự kiến</td><td style="padding: 6px 0; font-weight: bold;">${safeRefund}</td></tr>
        <tr><td style="padding: 6px 0; color: #4b5563;">Lý do</td><td style="padding: 6px 0;">${safeReason}</td></tr>
      </table>
    </div>
  </body>
</html>`;
}

export function renderPaymentOtpEmailHtml({ bookingCode, otp, amount }) {
  const safeCode = escapeHtml(bookingCode);
  const safeOtp = escapeHtml(otp);
  const safeAmount = escapeHtml(formatVietnamCurrency(amount));

  return `<!doctype html>
<html lang="vi">
  <body style="font-family: system-ui, -apple-system, sans-serif; color: #0f172a; line-height: 1.6;">
    <div style="max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h1 style="margin: 0 0 8px; font-size: 20px; color: #0f172a;">Mã xác thực thanh toán OTP</h1>
      <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
        Đơn đặt vé <strong>${safeCode}</strong> · Số tiền: <strong style="color: #e11d48;">${safeAmount}</strong>
      </p>
      <div style="background: #0f172a; color: #fcd34d; font-size: 32px; font-weight: 800; letter-spacing: 8px; text-align: center; padding: 16px; border-radius: 10px; margin: 16px 0;">
        ${safeOtp}
      </div>
      <p style="margin: 0; color: #64748b; font-size: 13px;">
        Mã OTP có hiệu lực trong 3 phút. Không chia sẻ mã này cho bất kỳ ai.
      </p>
    </div>
  </body>
</html>`;
}
