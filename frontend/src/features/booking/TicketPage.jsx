import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { ExternalLink, Ticket } from 'lucide-react';
import { formatDateVi, formatTimeVi, formatVnd } from '@cinema/shared';
import { getBookingTickets, SSR_SHARE_URL } from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';

const BOOKING_STATUS = {
  paid: { label: 'Đã thanh toán', variant: 'success' },
  pending: { label: 'Chờ thanh toán', variant: 'warning' },
  cancelled: { label: 'Đã hủy', variant: 'danger' },
  expired: { label: 'Hết hạn', variant: 'default' },
};

function QrTicketCard({ ticket, bookingCode }) {
  const [qrSrc, setQrSrc] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(ticket.qrCode, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ticket.qrCode]);

  return (
    <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
      <div className="mb-2 flex items-center gap-2">
        <Badge variant="primary">Ghế {ticket.seatCode}</Badge>
        {ticket.checkedInAt ? (
          <Badge variant="default">Đã soát vé</Badge>
        ) : (
          <Badge variant="success">Chưa soát vé</Badge>
        )}
      </div>

      {qrSrc ? (
        <img
          src={qrSrc}
          alt={`Mã QR vé điện tử ghế ${ticket.seatCode} cho mã đặt chỗ ${bookingCode}`}
          width={200}
          height={200}
          loading="lazy"
          className="rounded-md border border-slate-200 bg-white p-2"
        />
      ) : (
        <div className="flex h-[200px] w-[200px] items-center justify-center rounded-md bg-slate-200 text-xs text-slate-600">
          Đang tạo mã QR...
        </div>
      )}

      <p className="mt-2 font-mono text-xs text-slate-700" data-testid={`qr-code-${ticket.seatCode}`}>
        {ticket.qrCode}
      </p>
    </div>
  );
}

export default function TicketPage() {
  const { bookingCode } = useParams();
  const [searchParams] = useSearchParams();
  const contact = searchParams.get('contact') || '';

  const { data: ticketInfo, isLoading, isError, error } = useQuery({
    queryKey: ['ticket', bookingCode, contact],
    queryFn: () => getBookingTickets(bookingCode, contact),
    enabled: Boolean(bookingCode),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Đang tải thông tin vé điện tử...</p>;
  }

  if (isError || !ticketInfo) {
    return (
      <Alert variant="error">
        Không tìm thấy vé điện tử cho mã đặt chỗ {bookingCode}: {error?.message}
      </Alert>
    );
  }

  const statusMeta = BOOKING_STATUS[String(ticketInfo.status || '').toLowerCase()] || {
    label: ticketInfo.status,
    variant: 'default',
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Ticket className="h-6 w-6 text-rose-600" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900">Vé điện tử</h1>
        </div>
        <a
          href={`${SSR_SHARE_URL}/share/showtimes/${encodeURIComponent(ticketInfo.showtimeId)}`}
          target="_blank"
          rel="noreferrer"
        >
          <Button variant="outline" size="sm">
            <span>Chia sẻ suất chiếu</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Button>
        </a>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{ticketInfo.movieTitle}</CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                Mã đặt chỗ: <strong className="font-mono text-slate-900">{ticketInfo.bookingCode}</strong>
              </p>
            </div>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Khách hàng</dt>
              <dd className="font-semibold text-slate-900">{ticketInfo.customerName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Cụm rạp &amp; Phòng</dt>
              <dd className="font-semibold text-slate-900">
                {ticketInfo.cinemaName} ({ticketInfo.roomName})
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Ngày chiếu</dt>
              <dd className="font-semibold text-slate-900">{formatDateVi(ticketInfo.showtimeStart)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Giờ chiếu</dt>
              <dd className="font-semibold text-slate-900">{formatTimeVi(ticketInfo.showtimeStart)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Danh sách ghế</dt>
              <dd className="font-semibold text-slate-900">{ticketInfo.seats.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Tổng tiền</dt>
              <dd className="font-bold text-rose-600">{formatVnd(ticketInfo.totalAmount)}</dd>
            </div>
          </dl>

          {ticketInfo.tickets.length > 0 ? (
            <div>
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Mã QR xuất trình tại quầy soát vé
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {ticketInfo.tickets.map((tkt) => (
                  <QrTicketCard key={tkt.ticketId} ticket={tkt} bookingCode={ticketInfo.bookingCode} />
                ))}
              </div>
            </div>
          ) : (
            <Alert variant="warning">
              Đơn đặt vé chưa hoàn tất thanh toán nên chưa phát hành mã QR.
            </Alert>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to={`/bookings/lookup?code=${encodeURIComponent(ticketInfo.bookingCode)}`}>
              <Button variant="outline" size="sm">Tra cứu / Hủy vé</Button>
            </Link>
            <Link to="/">
              <Button variant="secondary" size="sm">Về trang chủ</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
