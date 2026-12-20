import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CheckCircle2, CreditCard, RefreshCw } from 'lucide-react';
import {
  calculateBookingPrice,
  formatDateVi,
  formatTimeVi,
  formatVnd,
} from '@cinema/shared';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useBooking } from '@/contexts/BookingContext.jsx';
import { BOOKING_STEPS } from '@/contexts/bookingReducer.js';
import {
  useCalculatePricing,
  useConcessions,
  useCreateBooking,
  useHoldSeats,
  useReleaseSeats,
  useSeatSync,
} from '@/hooks/useBookingQueries.js';
import { createBookingPaymentSession } from '@/lib/paymentApi.js';
import { SeatMap } from '@/components/booking/SeatMap.jsx';
import { ConcessionSelector } from '@/components/booking/ConcessionSelector.jsx';
import { BookingCustomerForm } from '@/components/booking/BookingCustomerForm.jsx';
import { BookingSummary } from '@/components/booking/BookingSummary.jsx';
import { PaymentDeadlineCountdown } from '@/components/booking/PaymentDeadlineCountdown.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, Badge, Skeleton } from '@/components/ui/Badge.jsx';

const STEP_LIST = [
  { key: BOOKING_STEPS.SEATS, label: '1. Chọn ghế' },
  { key: BOOKING_STEPS.CONCESSIONS, label: '2. Bắp nước' },
  { key: BOOKING_STEPS.INFO, label: '3. Thông tin' },
  { key: BOOKING_STEPS.SUMMARY, label: '4. Xác nhận' },
];

export default function BookingPage() {
  const { showtimeId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { state, actions } = useBooking();

  const [submitError, setSubmitError] = useState(null);
  const [submitFieldErrors, setSubmitFieldErrors] = useState(null);
  const [startingPayment, setStartingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const idempotencyKeyRef = useRef(null);

  const isConfirmed = state.step === BOOKING_STEPS.CONFIRMED;

  // Initialize Flux store when entering a showtime
  useEffect(() => {
    actions.initShowtime(showtimeId, null, {
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
    });
  }, [showtimeId, user?.fullName, user?.email, user?.phone, actions]);

  // Continuous seat map polling every 5 seconds while booking is in progress
  const {
    data: seatMapRes,
    isLoading: seatsLoading,
    isFetching: seatsFetching,
    isError: seatsError,
    error: seatsErrObj,
  } = useSeatSync(showtimeId, state.holdToken, { enabled: !isConfirmed });

  useEffect(() => {
    if (seatMapRes?.data) {
      actions.syncSeats(seatMapRes.data.seats, seatMapRes.data.showtime);
    }
  }, [seatMapRes, actions]);

  const { data: concessionsRes } = useConcessions();
  const concessionsList = concessionsRes?.data ?? [];

  const holdMutation = useHoldSeats(showtimeId);
  const releaseMutation = useReleaseSeats(showtimeId);
  const pricingMutation = useCalculatePricing();
  const createBookingMutation = useCreateBooking();

  const selectedSeats = useMemo(() => {
    const idSet = new Set(state.selectedSeatIds.map(Number));
    return state.seats.filter((s) => idSet.has(Number(s.id)));
  }, [state.seats, state.selectedSeatIds]);

  const selectedConcessionsPayload = useMemo(() => {
    return Object.entries(state.concessionQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([concessionId, quantity]) => ({
        concessionId: Number(concessionId),
        quantity,
      }));
  }, [state.concessionQuantities]);

  // Instant local preview pricing + server pricing sync on step changes
  const estimatedPricing = useMemo(() => {
    if (selectedSeats.length === 0) return null;
    const concessionItems = selectedConcessionsPayload
      .map((item) => {
        const found = concessionsList.find((c) => Number(c.id) === item.concessionId);
        return found
          ? {
              concessionId: found.id,
              name: found.name,
              unitPrice: found.price,
              quantity: item.quantity,
            }
          : null;
      })
      .filter(Boolean);

    return calculateBookingPrice({
      seats: selectedSeats,
      concessions: concessionItems,
      format: state.showtime?.format || '2D',
      startTime: state.showtime?.startTime,
    });
  }, [selectedSeats, selectedConcessionsPayload, concessionsList, state.showtime]);

  const activePricing = state.pricing ?? estimatedPricing;

  // Refresh authoritative pricing from server whenever seat/concession selections stabilize
  useEffect(() => {
    if (selectedSeats.length === 0 || isConfirmed) {
      actions.setPricing(null);
      return;
    }
    let cancelled = false;
    pricingMutation
      .mutateAsync({
        showtimeId: Number(showtimeId),
        seatIds: state.selectedSeatIds,
        concessions: selectedConcessionsPayload,
      })
      .then((res) => {
        if (!cancelled && res?.data) {
          actions.setPricing(res.data);
        }
      })
      .catch(() => {
        // Keep local estimate if network blips
      });
    return () => {
      cancelled = true;
    };
  }, [
    showtimeId,
    state.selectedSeatIds.join(','),
    JSON.stringify(selectedConcessionsPayload),
    isConfirmed,
  ]);

  const handleHoldExpired = useCallback(() => {
    actions.clearHold();
    actions.setStep(BOOKING_STEPS.SEATS);
    setSubmitError('Thời gian giữ ghế đã hết. Vui lòng chọn lại ghế để tiếp tục.');
  }, [actions]);

  async function handleProceedFromSeats() {
    setSubmitError(null);
    try {
      const res = await holdMutation.mutateAsync({
        seatIds: state.selectedSeatIds,
        holdToken: state.holdToken,
      });
      actions.setHold(res.data.holdToken, res.data.expiresAt);
      actions.setStep(BOOKING_STEPS.CONCESSIONS);
    } catch (err) {
      setSubmitError(err.message || 'Không thể giữ ghế, vui lòng thử lại.');
    }
  }

  function handleCustomerInfoSubmit(values) {
    setSubmitError(null);
    setSubmitFieldErrors(null);
    actions.setCustomerInfo(values);
    idempotencyKeyRef.current = crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    actions.setStep(BOOKING_STEPS.SUMMARY);
  }

  async function handleConfirmBooking() {
    setSubmitError(null);
    setSubmitFieldErrors(null);
    try {
      const res = await createBookingMutation.mutateAsync({
        payload: {
          showtimeId: Number(showtimeId),
          seatIds: state.selectedSeatIds,
          concessions: selectedConcessionsPayload,
          holdToken: state.holdToken || undefined,
          customerInfo: state.customerInfo,
        },
        idempotencyKey: idempotencyKeyRef.current,
        holdToken: state.holdToken,
      });
      actions.setBookingResult(res.data);
    } catch (err) {
      setSubmitError(err.message || 'Đặt vé thất bại. Vui lòng kiểm tra lại.');
      if (err.errors) {
        setSubmitFieldErrors(err.errors);
        if (err.errors.fullName || err.errors.email || err.errors.phone) {
          actions.setStep(BOOKING_STEPS.INFO);
        }
      }
    }
  }

  async function handleStartPayment(bookingData) {
    setPaymentError(null);
    setStartingPayment(true);
    try {
      const session = await createBookingPaymentSession(bookingData.bookingCode, {
        contact: bookingData.customerEmail,
      });
      navigate(`/payment/${encodeURIComponent(session.id)}`);
    } catch (err) {
      setPaymentError(err.message || 'Không thể khởi tạo phiên thanh toán.');
    } finally {
      setStartingPayment(false);
    }
  }

  async function handleReleaseAndReset() {
    if (state.holdToken) {
      try {
        await releaseMutation.mutateAsync({ holdToken: state.holdToken });
      } catch {
        // Ignore release errors
      }
    }
    actions.clearHold();
    actions.setStep(BOOKING_STEPS.SEATS);
  }

  if (seatsLoading && !state.showtime) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (seatsError) {
    return (
      <Alert variant="error">
        {seatsErrObj?.message || 'Không tìm thấy suất chiếu này.'}
      </Alert>
    );
  }

  if (isConfirmed && state.bookingResult) {
    const b = state.bookingResult;
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="border-emerald-200">
          <CardContent className="space-y-5 pt-6 text-center">
            <CheckCircle2
              className="mx-auto h-14 w-14 text-emerald-600"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Tạo đơn đặt vé thành công!
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Vui lòng lưu lại mã đặt chỗ để thanh toán hoặc tra cứu vé bất kỳ lúc nào.
              </p>
            </div>

            <div className="rounded-xl bg-slate-900 px-6 py-4 text-white">
              <div className="text-xs uppercase tracking-wider text-slate-400">
                Mã đặt chỗ của bạn
              </div>
              <div className="mt-1 text-3xl font-extrabold tracking-widest text-amber-300">
                {b.bookingCode}
              </div>
            </div>

            {b.expiresAt && (
              <PaymentDeadlineCountdown expiresAt={b.expiresAt} className="text-left" />
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Phim</span>
                <span className="font-semibold text-slate-900">{b.showtime?.movie?.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Suất chiếu</span>
                <span className="font-medium">
                  {formatTimeVi(b.showtime?.startTime)} · {formatDateVi(b.showtime?.startTime)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Ghế đã đặt</span>
                <span className="font-semibold text-rose-700">
                  {b.seats?.map((s) => s.seatCode).join(', ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Người nhận vé</span>
                <span>
                  {b.customerName} ({b.customerEmail})
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-900">Tổng thanh toán</span>
                <span className="text-base font-bold text-rose-600">
                  {formatVnd(b.totalAmount)}
                </span>
              </div>
            </div>

            {paymentError && <Alert variant="error">{paymentError}</Alert>}

            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                type="button"
                disabled={startingPayment}
                onClick={() => handleStartPayment(b)}
                className="h-10 px-5"
              >
                <CreditCard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {startingPayment ? 'Đang chuyển trang thanh toán...' : 'Thanh toán ngay'}
              </Button>
              <Link
                to={
                  isAuthenticated
                    ? '/my-tickets'
                    : `/bookings/lookup?code=${encodeURIComponent(b.bookingCode)}`
                }
                className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {isAuthenticated ? 'Xem vé của tôi' : 'Tra cứu vé'}
              </Link>
              <Link
                to="/"
                onClick={() => actions.resetBooking()}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Về trang chủ
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <nav aria-label="Tiến trình đặt vé" className="overflow-x-auto">
        <ol className="flex min-w-[320px] items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
          {STEP_LIST.map((s) => {
            const active = state.step === s.key;
            return (
              <li
                key={s.key}
                className={`flex-1 rounded-lg px-3 py-2 text-center text-xs font-semibold sm:text-sm ${
                  active
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {s.label}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {submitError && <Alert variant="error">{submitError}</Alert>}

          {state.step === BOOKING_STEPS.SEATS && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>Chọn ghế ngồi</CardTitle>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${seatsFetching ? 'animate-spin text-rose-600' : ''}`}
                    aria-hidden="true"
                  />
                  Cập nhật sơ đồ
                </span>
              </CardHeader>
              <CardContent className="space-y-5">
                <SeatMap
                  seats={state.seats}
                  selectedSeatIds={state.selectedSeatIds}
                  orphanSeatCodes={state.orphanSeatCodes}
                  seatError={state.seatError}
                  syncNotice={state.syncNotice}
                  onToggleSeat={actions.toggleSeat}
                />

                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <Button
                    disabled={
                      state.selectedSeatIds.length === 0 ||
                      Boolean(state.seatError) ||
                      holdMutation.isPending
                    }
                    onClick={handleProceedFromSeats}
                  >
                    {holdMutation.isPending
                      ? 'Đang giữ ghế...'
                      : 'Giữ ghế & Chọn bắp nước'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {state.step === BOOKING_STEPS.CONCESSIONS && (
            <Card>
              <CardHeader>
                <CardTitle>Chọn bắp nước (Tùy chọn)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <ConcessionSelector
                  concessions={concessionsList}
                  quantities={state.concessionQuantities}
                  onChangeQuantity={actions.setConcessionQty}
                />

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
                  <Button variant="outline" onClick={handleReleaseAndReset}>
                    Chọn lại ghế
                  </Button>
                  <Button onClick={() => actions.setStep(BOOKING_STEPS.INFO)}>
                    Tiếp tục điền thông tin
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {state.step === BOOKING_STEPS.INFO && (
            <Card>
              <CardHeader>
                <CardTitle>Thông tin người nhận vé</CardTitle>
              </CardHeader>
              <CardContent>
                <BookingCustomerForm
                  defaultValues={state.customerInfo}
                  isAuthenticated={isAuthenticated}
                  serverError={submitError}
                  serverFieldErrors={submitFieldErrors}
                  onBack={() => actions.setStep(BOOKING_STEPS.CONCESSIONS)}
                  onSubmit={handleCustomerInfoSubmit}
                />
              </CardContent>
            </Card>
          )}

          {state.step === BOOKING_STEPS.SUMMARY && (
            <Card>
              <CardHeader>
                <CardTitle>Kiểm tra &amp; Xác nhận đơn đặt vé</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Họ và tên</span>
                    <span className="font-medium text-slate-900">
                      {state.customerInfo.fullName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email nhận vé</span>
                    <span className="font-medium text-slate-900">
                      {state.customerInfo.email}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Số điện thoại</span>
                    <span className="font-medium text-slate-900">
                      {state.customerInfo.phone}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Hình thức đặt</span>
                    <Badge variant={isAuthenticated ? 'success' : 'default'}>
                      {isAuthenticated ? 'Khách hàng thành viên' : 'Khách vãng lai (Guest)'}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
                  <Button
                    variant="outline"
                    disabled={createBookingMutation.isPending}
                    onClick={() => actions.setStep(BOOKING_STEPS.INFO)}
                  >
                    Sửa thông tin
                  </Button>
                  <Button
                    disabled={createBookingMutation.isPending}
                    onClick={handleConfirmBooking}
                  >
                    {createBookingMutation.isPending
                      ? 'Đang tạo đơn đặt vé...'
                      : `Xác nhận đặt vé (${formatVnd(activePricing?.totalAmount ?? 0)})`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-4">
          <BookingSummary
            showtime={state.showtime}
            selectedSeats={selectedSeats}
            pricing={activePricing}
            holdExpiresAt={state.holdExpiresAt}
            onHoldExpired={handleHoldExpired}
          />
        </div>
      </div>
    </div>
  );
}
