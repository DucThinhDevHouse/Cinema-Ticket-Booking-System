import { AppError, ConflictError, ValidationError } from './app-error.js';

const UNIQUE_MESSAGES = {
  seat_holds_showtime_seat_unique: 'Ghế này đang được người khác giữ',
  booking_seats_showtime_seat_unique: 'Ghế này đã được đặt trước đó',
  bookings_booking_code_unique: 'Mã đặt chỗ đã tồn tại',
};

export function fromPgError(err) {
  switch (err?.code) {
    case '23505':
      return new ConflictError(
        UNIQUE_MESSAGES[err.constraint] ?? 'Dữ liệu đã tồn tại hoặc bị xung đột'
      );
    case '23503':
      return new ConflictError('Dữ liệu liên kết không hợp lệ');
    case '23502':
    case '23514':
      return new ValidationError({}, 'Dữ liệu vi phạm ràng buộc hệ thống');
    case '22P02':
      return new AppError(400, 'Tham số không đúng định dạng', {
        code: 'MALFORMED_PARAMETER',
      });
    default:
      return err;
  }
}
