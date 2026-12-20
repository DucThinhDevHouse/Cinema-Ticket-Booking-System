export function toCheckinResultDto(row) {
  return {
    ticketId: row.ticketId,
    bookingCode: row.bookingCode,
    qrCode: row.qrCode,
    seatCode: row.seatCode,
    customerName: row.customerName,
    movieTitle: row.movieTitle,
    cinemaId: row.cinemaId,
    cinemaName: row.cinemaName,
    roomName: row.roomName,
    showtimeId: row.showtimeId,
    showtimeStart: row.showtimeStart,
    checkedIn: Boolean(row.checkedInAt),
    checkedInAt: row.checkedInAt || null,
  };
}

export function toAttendeeDto(row) {
  return {
    ticketId: row.ticketId,
    bookingCode: row.bookingCode,
    seatCode: row.seatCode,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    bookingStatus: row.bookingStatus,
    checkedIn: Boolean(row.checkedInAt),
    checkedInAt: row.checkedInAt || null,
  };
}

export function toShowtimeSummaryDto(row) {
  return {
    showtimeId: row.showtimeId,
    cinemaId: row.cinemaId,
    cinemaName: row.cinemaName,
    roomName: row.roomName,
    movieTitle: row.movieTitle,
    showtimeStart: row.showtimeStart,
    totalTickets: Number(row.totalTickets || 0),
    checkedInCount: Number(row.checkedInCount || 0),
  };
}
