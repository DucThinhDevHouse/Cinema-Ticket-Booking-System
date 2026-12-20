import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CreditCard, Ticket } from 'lucide-react';
import {
  BOOKING_STATUSES,
  formatDateVi,
  formatTimeVi,
  formatVnd,
} from '@cinema/shared';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useCancelBooking, useMyBookings } from '@/hooks/useBookingQueries.js';
import { createBookingPaymentSession } from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, Badge, Skeleton } from '@/components/ui/Badge.jsx';
import { PaymentDeadlineCountdown } from '@/components/booking/PaymentDeadlineCountdown.jsx';

const STATUS_BADGE = {
  [BOOKING_STATUSES.PENDING]: { label: 'Chờ thanh toán', variant: 'warning' },
  [BOOKING_STATUSES.PAID]: { label: 'Đã thanh toán', variant: 'success' },
  [BOOKING_STATUSES.CANCELLED]: { label: 'Đã hủy', variant: 'danger' },
  [BOOKING_STATUSES.EXPIRED]: { label: 'Hết hạn', variant: 'default' },
};

export default function MyTicketsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const myBookingsQuery = useMyBookings({ enabled: true });
  const cancelMutation = useCancelBooking();

  const [confirmingCode, setConfirmingCode] = useState(null);
  const [payingCode, setPayingCode] = useState(null);
  const [notice, setNotice] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const bookings = myBookingsQuery.data?.data ?? [];

  async function handlePayNow(item) {
    setErrorMsg(null);
    setPayingCode(item.bookingCode);
    try {
      const session = await createBookingPaymentSession(item.bookingCode, {
        contact: item.customerEmail,
      });
      navigate(`/payment/${encodeURIComponent(session.id)}`);
    } catch (err) {
      setErrorMsg(err.message || 'Không thể khởi tạo phiên thanh toán.');
    } finally {
      setPayingCode(null);
    }
  }

  async function handleCancel(bookingCode) {
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await cancelMutation.mutateAsync({
        code: bookingCode,
        reason: 'Khách hàng chủ động hủy vé',
      });
      setNotice(res.data.cancellation.reason);
      setConfirmingCode(null);
    } catch (err) {
      setErrorMsg(err.message || 'Không thể hủy vé.');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Ticket className="h-6 w-6 text-rose-600" aria-hidden="true" />
            <span>Vé của tôi</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách đơn đặt vé thuộc tài khoản{' '}
            <span className="font-medium text-slate-900">{user?.fullName || user?.email}</span>.
          </p>
        </div>
        <Link
          to="/movies"
          className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700"
        >
          Đặt vé mới
        </Link>
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      {myBookingsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : myBookingsQuery.isError ? (
        <Alert variant="error">
          {myBookingsQuery.error?.message || 'Không tải được danh sách vé của bạn.'}
        </Alert>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-600">
            <p>Bạn chưa có đơn đặt vé nào trên tài khoản này.</p>
            <Link
              to="/movies"
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-rose-600 px-5 text-sm font-medium text-white hover:bg-rose-700"
            >
              Khám phá phim đang chiếu
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {bookings.map((item) => {
            const badge = STATUS_BADGE[item.status] ?? {
              label: item.status,
              variant: 'default',
            };
            const isConfirming = confirmingCode === item.bookingCode;
            const isPaying = payingCode === item.bookingCode;

            return (
              <Card key={item.bookingCode}>
                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs text-slate-500">Mã đặt chỗ</div>
                    <CardTitle className="text-xl">{item.bookingCode}</CardTitle>
                  </div>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </CardHeader>

                <CardContent className="space-y-3 pt-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Phim</span>
                    <span className="text-right font-semibold text-slate-900">
                      {item.showtime?.movie?.title}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Cụm rạp / Phòng</span>
                    <span className="text-right">
                      {item.showtime?.cinema?.name} · {item.showtime?.room?.name}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Suất chiếu</span>
                    <span className="text-right">
                      {formatTimeVi(item.showtime?.startTime)} ·{' '}
                      {formatDateVi(item.showtime?.startTime)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Ghế</span>
                    <span className="text-right font-semibold text-rose-700">
                      {item.seats?.length > 0
                        ? item.seats.map((s) => s.seatCode).join(', ')
                        : 'Đã hủy'}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-900">Tổng tiền</span>
                    <span className="text-base font-bold text-rose-600">
                      {formatVnd(item.totalAmount)}
                    </span>
                  </div>

                  {item.status === BOOKING_STATUSES.PENDING && item.expiresAt && (
                    <PaymentDeadlineCountdown expiresAt={item.expiresAt} />
                  )}

                  {item.cancellationPolicy && (
                    <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                      <strong>Chính sách hủy vé:</strong> {item.cancellationPolicy.reason}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {item.status === BOOKING_STATUSES.PENDING && (
                      <Button
                        size="sm"
                        disabled={isPaying}
                        onClick={() => handlePayNow(item)}
                      >
                        <CreditCard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {isPaying ? 'Đang chuyển...' : 'Thanh toán ngay'}
                      </Button>
                    )}
                    {item.status === BOOKING_STATUSES.PAID && (
                      <Link
                        to={`/tickets/${encodeURIComponent(item.bookingCode)}`}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
                      >
                        Xem vé điện tử &amp; QR
                      </Link>
                    )}
                    {item.cancellationPolicy?.canCancel && !isConfirming && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setConfirmingCode(item.bookingCode)}
                      >
                        Yêu cầu hủy vé
                      </Button>
                    )}
                  </div>

                  {isConfirming && (
                    <Alert variant="warning">
                      <p className="font-semibold">
                        Xác nhận hủy đơn đặt vé {item.bookingCode}?
                      </p>
                      <p className="mt-1 text-xs">
                        Thao tác này không thể hoàn tác và các ghế sẽ được mở bán lại ngay lập tức.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={cancelMutation.isPending}
                          onClick={() => handleCancel(item.bookingCode)}
                        >
                          {cancelMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmingCode(null)}
                        >
                          Giữ lại vé
                        </Button>
                      </div>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
