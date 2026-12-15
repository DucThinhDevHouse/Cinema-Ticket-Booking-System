import { bookingCodeSchema, paginationQuerySchema, positiveIntIdSchema } from '@cinema/shared';
import { z } from 'zod';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/app-error.js';
import { parseParams, parseQuery } from '../../middlewares/validate.js';
import { toAttendeeDto, toCheckinResultDto, toShowtimeSummaryDto } from './tickets.dto.js';

const showtimeIdParamsSchema = z.object({ showtimeId: positiveIntIdSchema });
const bookingCodeParamsSchema = z.object({ code: bookingCodeSchema });

export function createTicketsController(store) {
  return {
    async scan(req, res) {
      const code = req.body.code;
      const ticket = await store.findTicketByCode(code);
      if (!ticket) {
        throw new NotFoundError('Không tìm thấy vé');
      }

      const role = String(req.user.role || '').toLowerCase();
      if (role !== 'admin' && String(ticket.cinemaId) !== String(req.user.cinemaId)) {
        throw new NotFoundError('Không tìm thấy vé');
      }

      const status = String(ticket.bookingStatus || '').toLowerCase();
      if (status !== 'paid' && status !== 'confirmed') {
        throw new ValidationError({}, 'Vé chưa thanh toán hoặc đã bị hủy');
      }

      if (ticket.checkedInAt) {
        throw new ConflictError('Vé đã được soát trước đó', {
          ticket: toCheckinResultDto(ticket),
        });
      }

      const checkedInAt = await store.markTicketCheckedIn({
        ticketId: ticket.ticketId,
        bookingId: ticket.bookingId,
        staffUserId: req.user.id,
      });

      res.json({
        data: {
          status: 'VALID',
          ticket: toCheckinResultDto({ ...ticket, checkedInAt }),
        },
      });
    },

    async listShowtimes(req, res) {
      const query = parseQuery(paginationQuerySchema, req.query);
      const role = String(req.user.role || '').toLowerCase();
      const cinemaId = role === 'admin' ? null : req.user.cinemaId;
      const { items, total } = await store.listCinemaShowtimesForCheckin({
        cinemaId,
        page: query.page,
        pageSize: query.pageSize,
      });

      res.json({
        data: items.map(toShowtimeSummaryDto),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    },

    async listAttendees(req, res) {
      const { showtimeId } = parseParams(showtimeIdParamsSchema, req.params);
      const query = parseQuery(paginationQuerySchema, req.query);
      const result = await store.listShowtimeAttendees({
        showtimeId,
        page: query.page,
        pageSize: query.pageSize,
      });

      if (!result) {
        throw new NotFoundError('Không tìm thấy suất chiếu');
      }

      const role = String(req.user.role || '').toLowerCase();
      if (role !== 'admin' && String(result.showtime.cinemaId) !== String(req.user.cinemaId)) {
        throw new NotFoundError('Không tìm thấy suất chiếu');
      }

      res.json({
        data: {
          showtime: toShowtimeSummaryDto(result.showtime),
          attendees: result.attendees.map(toAttendeeDto),
        },
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          totalPages: Math.max(1, Math.ceil(result.total / query.pageSize)),
        },
      });
    },

    async bookingTickets(req, res) {
      const { code } = parseParams(bookingCodeParamsSchema, req.params);
      const result = await store.getBookingTicketsByCode(code);
      if (!result) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      const { booking, tickets } = result;
      const role = String(req.user?.role || '').toLowerCase();
      const isAdmin = role === 'admin' || role === 'manager';
      const isOwner =
        req.user && booking.userId && Number(booking.userId) === Number(req.user.id);
      const contactQuery = String(req.query.contact ?? '').trim().toLowerCase();
      const matchesContact =
        Boolean(contactQuery) &&
        (contactQuery === booking.customerEmail.toLowerCase() ||
          contactQuery === booking.customerPhone.toLowerCase());

      if (!isAdmin && !isOwner && !matchesContact && !booking.isGuest) {
        throw new NotFoundError('Không tìm thấy đơn đặt vé');
      }

      res.json({
        data: {
          bookingCode: booking.bookingCode,
          status: booking.status,
          customerName: booking.customerName,
          movieTitle: booking.showtime?.movie?.title || '',
          movieSlug: booking.showtime?.movie?.slug || '',
          cinemaName: booking.showtime?.cinema?.name || '',
          cinemaAddress: booking.showtime?.cinema?.address || '',
          roomName: booking.showtime?.room?.name || '',
          showtimeId: booking.showtime?.id || booking.showtimeId,
          showtimeStart: booking.showtime?.startTime || null,
          seats: (booking.seats || []).map((s) => s.seatCode || s),
          totalAmount: booking.totalAmount,
          tickets: tickets.map((t) => ({
            ticketId: t.id,
            qrCode: t.qrCode,
            seatCode: t.seatCode,
            checkedInAt: t.checkedInAt || null,
          })),
        },
      });
    },
  };
}
