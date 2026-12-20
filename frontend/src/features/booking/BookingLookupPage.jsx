import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreditCard } from 'lucide-react';
import {
  BOOKING_STATUSES,
  bookingLookupQuerySchema,
  formatDateVi,
  formatTimeVi,
  formatVnd,
} from '@cinema/shared';
import { apiRequest, toQueryString } from '@/lib/apiClient.js';
import { createBookingPaymentSession } from '@/lib/paymentApi.js';
import { useCancelBooking } from '@/hooks/useBookingQueries.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';

const STATUS_BADGE = {
  [BOOKING_STATUSES.PENDING]: { label: 'Chờ thanh toán', variant: 'warning' },
  [BOOKING_STATUSES.PAID]: { label: 'Đã thanh toán', variant: 'success' },
  [BOOKING_STATUSES.CANCELLED]: { label: 'Đã hủy', variant: 'danger' },
  [BOOKING_STATUSES.EXPIRED]: { label: 'Hết hạn', variant: 'default' },
};

export default function BookingLookupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [booking, setBooking] = useState(null);
  const [lastContact, setLastContact] = useState('');
  const [lookupError, setLookupError] = useState(null);
  const [cancelNotice, setCancelNotice] = useState(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [startingPayment, setStartingPayment] = useState(false);

  const cancelMutation = useCancelBooking();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bookingLookupQuerySchema),
    defaultValues: {
      code: searchParams.get('code') || '',
      contact: '',
    },
  });

  async function onSubmit(values) {
    setLookupError(null);
    setCancelNotice(null);
    setConfirmingCancel(false);
    try {
      const res = await apiRequest(`/bookings/lookup${toQueryString(values)}`);
      setBooking(res.data);
      setLastContact(values.contact);
    } catch (err) {
      setBooking(null);
      setLookupError(err.message || 'Không tìm thấy đơn đặt vé phù hợp.');
    }
  }

  async function handleCancelTicket() {
    if (!booking) return;
    setLookupError(null);
    try {
      const res = await cancelMutation.mutateAsync({
        code: booking.bookingCode,
        contact: lastContact,
        reason: 'Khách hàng chủ động hủy vé',
      });
      setBooking(res.data.booking);
      setCancelNotice(res.data.cancellation.reason);
      setConfirmingCancel(false);
    } catch (err) {
      setLookupError(err.message || 'Không thể hủy vé.');
    }
  }

  async function handlePayNow() {
    if (!booking) return;
    setLookupError(null);
    setStartingPayment(true);
    try {
      const session = await createBookingPaymentSession(booking.bookingCode, {
        contact: lastContact,
      });
      navigate(`/payment/${encodeURIComponent(session.id)}`);
    } catch (err) {
      setLookupError(err.message || 'Không thể khởi tạo phiên thanh toán.');
    } finally {
      setStartingPayment(false);
    }
  }

  const badge = booking
    ? STATUS_BADGE[booking.status] ?? { label: booking.status, variant: 'default' }
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tra cứu vé</h1>
        <p className="mt-1 text-sm text-slate-600">
          Nhập mã đặt chỗ cùng email hoặc số điện thoại đã dùng khi đặt vé.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Thông tin tra cứu</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label htmlFor="lookup-code" className="mb-1 block text-sm font-medium text-slate-700">
                Mã đặt chỗ
              </label>
              <Input
                id="lookup-code"
                placeholder="CNM-A1B2C3"
                hasError={Boolean(errors.code)}
                {...register('code')}
              />
              {errors.code && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.code.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="lookup-contact" className="mb-1 block text-sm font-medium text-slate-700">
                Email hoặc số điện thoại
              </label>
              <Input
                id="lookup-contact"
                placeholder="an.nguyen@example.com hoặc 0901234567"
                hasError={Boolean(errors.contact)}
                {...register('contact')}
              />
              {errors.contact && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.contact.message}
                </p>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? 'Đang tra cứu...' : 'Tra cứu vé'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {lookupError && <Alert variant="error">{lookupError}</Alert>}
      {cancelNotice && <Alert variant="success">{cancelNotice}</Alert>}

      {booking && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500">Mã đặt chỗ</div>
              <CardTitle className="text-xl">{booking.bookingCode}</CardTitle>
            </div>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </CardHeader>

          <CardContent className="space-y-3 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Phim</span>
              <span className="font-semibold text-slate-900">
                {booking.showtime?.movie?.title}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cụm rạp / Phòng</span>
              <span>
                {booking.showtime?.cinema?.name} · {booking.showtime?.room?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Suất chiếu</span>
              <span>
                {formatTimeVi(booking.showtime?.startTime)} ·{' '}
                {formatDateVi(booking.showtime?.startTime)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Ghế</span>
              <span className="font-semibold text-rose-700">
                {booking.seats?.length > 0
                  ? booking.seats.map((s) => s.seatCode).join(', ')
                  : 'Đã hủy'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Người đặt</span>
              <span>
                {booking.customerName} · {booking.customerEmail} · {booking.customerPhone}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3">
              <span className="font-semibold text-slate-900">Tổng tiền</span>
              <span className="text-base font-bold text-rose-600">
                {formatVnd(booking.totalAmount)}
              </span>
            </div>

            {booking.cancellationPolicy && (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <strong>Chính sách hủy vé:</strong> {booking.cancellationPolicy.reason}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {booking.status === BOOKING_STATUSES.PENDING && (
                <Button size="sm" disabled={startingPayment} onClick={handlePayNow}>
                  <CreditCard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {startingPayment ? 'Đang chuyển...' : 'Thanh toán ngay'}
                </Button>
              )}
              {booking.status === BOOKING_STATUSES.PAID && (
                <Link
                  to={`/tickets/${encodeURIComponent(booking.bookingCode)}?contact=${encodeURIComponent(lastContact)}`}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
                >
                  Xem vé điện tử &amp; QR
                </Link>
              )}
              {booking.cancellationPolicy?.canCancel && !confirmingCancel && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmingCancel(true)}
                >
                  Yêu cầu hủy vé
                </Button>
              )}
            </div>

            {confirmingCancel && (
              <Alert variant="warning">
                <p className="font-semibold">Xác nhận hủy đơn đặt vé {booking.bookingCode}?</p>
                <p className="mt-1 text-xs">
                  Thao tác này không thể hoàn tác và các ghế sẽ được mở bán lại ngay lập tức.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={cancelMutation.isPending}
                    onClick={handleCancelTicket}
                  >
                    {cancelMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmingCancel(false)}
                  >
                    Giữ lại vé
                  </Button>
                </div>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
