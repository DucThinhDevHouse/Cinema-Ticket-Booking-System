import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  CreditCard,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { formatDateVi, formatTimeVi, formatVnd } from '@cinema/shared';
import {
  confirmPaymentSession,
  getPaymentQrUrl,
  getPaymentSession,
  requestPaymentOtp,
  verifyPaymentOtp,
} from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';
import { PaymentDeadlineCountdown } from '@/components/booking/PaymentDeadlineCountdown.jsx';

const STATUS_LABELS = {
  PENDING: { label: 'Chờ thanh toán', variant: 'warning' },
  SUCCEEDED: { label: 'Thành công', variant: 'success' },
  FAILED: { label: 'Thất bại', variant: 'danger' },
  REFUNDED: { label: 'Đã hoàn tiền', variant: 'default' },
};

const PAYMENT_METHODS = [
  { id: 'qr', label: 'Quét mã QR', desc: 'VietQR / Ngân hàng', icon: QrCode },
  { id: 'ewallet', label: 'Ví điện tử', desc: 'MoMo / ZaloPay', icon: Smartphone },
  { id: 'card', label: 'Thẻ nội địa', desc: 'ATM / Napas', icon: CreditCard },
];

export default function PaymentPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const redirectedRef = useRef(false);

  const [method, setMethod] = useState('qr');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);

  const {
    data: session,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['payment-session', sessionId],
    queryFn: () => getPaymentSession(sessionId),
    enabled: Boolean(sessionId),
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? 2000 : false),
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    if (!sessionId || method === 'card') return;
    let active = true;
    getPaymentQrUrl(sessionId, method)
      .then((url) => QRCode.toDataURL(url, { width: 240, margin: 1 }))
      .then((dataUrl) => {
        if (active && dataUrl) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [sessionId, method]);

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const id = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [otpCooldown]);

  useEffect(() => {
    if (session?.status === 'SUCCEEDED' && !redirectedRef.current) {
      redirectedRef.current = true;
      queryClient.invalidateQueries({ queryKey: ['bookings', 'my'] });
      navigate(`/tickets/${session.bookingCode}`);
    }
  }, [session?.status, session?.bookingCode, navigate, queryClient]);

  const confirmMutation = useMutation({
    mutationFn: (payload) => confirmPaymentSession(sessionId, payload),
    onSuccess(updated) {
      setErrorMessage('');
      queryClient.setQueryData(['payment-session', sessionId], updated);
      queryClient.invalidateQueries({ queryKey: ['bookings', 'my'] });
      if (updated.status === 'SUCCEEDED' && !redirectedRef.current) {
        redirectedRef.current = true;
        navigate(`/tickets/${updated.bookingCode}`);
      }
    },
    onError(err) {
      setErrorMessage(err.message);
    },
  });

  const requestOtpMutation = useMutation({
    mutationFn: () => requestPaymentOtp(sessionId, { cardNumber: cardNumber.trim() }),
    onSuccess(data) {
      setErrorMessage('');
      setOtpSentTo(data.to || session?.customerEmail || '');
      setOtpCooldown(30);
    },
    onError(err) {
      setErrorMessage(err.message);
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: () => verifyPaymentOtp(sessionId, { otp: otpCode.trim() }),
    onSuccess(updated) {
      setErrorMessage('');
      queryClient.setQueryData(['payment-session', sessionId], updated);
      queryClient.invalidateQueries({ queryKey: ['bookings', 'my'] });
      if (updated.status === 'SUCCEEDED' && !redirectedRef.current) {
        redirectedRef.current = true;
        navigate(`/tickets/${updated.bookingCode}`);
      }
    },
    onError(err) {
      setErrorMessage(err.message);
    },
  });

  async function handleCheckQrPayment() {
    setErrorMessage('');
    setCheckingStatus(true);
    try {
      const res = await refetch();
      if (res.data?.status === 'PENDING') {
        setErrorMessage('Chưa nhận được xác nhận thanh toán. Vui lòng thử lại sau ít giây.');
      }
    } finally {
      setCheckingStatus(false);
    }
  }

  function handleSendOtp() {
    setErrorMessage('');
    if (cardNumber.replace(/\s+/g, '').length < 8) {
      setErrorMessage('Vui lòng nhập số thẻ nội địa hợp lệ (tối thiểu 8 chữ số).');
      return;
    }
    requestOtpMutation.mutate();
  }

  function handleVerifyCardPayment(e) {
    e.preventDefault();
    setErrorMessage('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMessage('Vui lòng nhập đúng mã xác thực OTP gồm 6 chữ số.');
      return;
    }
    verifyOtpMutation.mutate();
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Đang tải thông tin thanh toán...</p>;
  }

  if (isError || !session) {
    return (
      <Alert variant="error">
        Không tìm thấy phiên thanh toán: {error?.message || sessionId}
      </Alert>
    );
  }

  const badge = STATUS_LABELS[session.status] || { label: session.status, variant: 'default' };
  const isPending = session.status === 'PENDING';
  const sessionExpiresAt =
    session.expiresAt ||
    (session.createdAt
      ? new Date(new Date(session.createdAt).getTime() + 15 * 60_000).toISOString()
      : null);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-2">
        <CreditCard className="h-6 w-6 text-rose-600" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-slate-900">Thanh toán đơn đặt vé</h1>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Đơn đặt vé {session.bookingCode}</CardTitle>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          <dl className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Email nhận vé</dt>
              <dd className="break-all font-semibold text-slate-900">{session.customerEmail}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Thời gian tạo</dt>
              <dd className="font-semibold text-slate-900">
                {formatDateVi(session.createdAt)}, {formatTimeVi(session.createdAt)}
              </dd>
            </div>
            <div className="border-t border-slate-200 pt-3 sm:col-span-2">
              <dt className="text-slate-500">Tổng tiền cần thanh toán</dt>
              <dd className="text-2xl font-bold text-rose-600" data-testid="payment-amount">
                {formatVnd(session.amount)}
              </dd>
            </div>
          </dl>

          {isPending && (
            <>
              <PaymentDeadlineCountdown expiresAt={sessionExpiresAt} />
              <div className="space-y-2">
                <div className="text-sm font-medium text-slate-700">Chọn phương thức thanh toán</div>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((item) => {
                    const Icon = item.icon;
                    const active = method === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMethod(item.id);
                          setErrorMessage('');
                        }}
                        className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                          active
                            ? 'border-rose-600 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="mb-1 h-5 w-5" aria-hidden="true" />
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span className="text-[11px] text-slate-500">{item.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {method === 'qr' || method === 'ewallet' ? (
                <div className="space-y-4">
                  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-5 text-center">
                    <span
                      className={`mb-2 rounded-full px-3 py-0.5 text-xs font-semibold ${
                        method === 'ewallet'
                          ? 'bg-pink-100 text-pink-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {method === 'ewallet' ? 'Quét mã bằng Ví MoMo / ZaloPay' : 'Quét mã VietQR / Ngân hàng'}
                    </span>
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`Mã QR thanh toán cho đơn ${session.bookingCode}`}
                        className="h-52 w-52 rounded-lg border border-slate-200 p-1"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
                        Đang tạo mã QR...
                      </div>
                    )}
                    <p className="mt-3 text-xs text-slate-600">
                      Nội dung thanh toán:{' '}
                      <span className="font-mono font-bold text-slate-900">
                        {session.bookingCode}
                      </span>
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Đang chờ xác nhận thanh toán...</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full sm:flex-1"
                      disabled={checkingStatus}
                      onClick={handleCheckQrPayment}
                    >
                      <RefreshCw
                        className={`mr-1.5 h-4 w-4 ${checkingStatus ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Xác thực thanh toán</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto"
                      disabled={confirmMutation.isPending}
                      onClick={() =>
                        confirmMutation.mutate({
                          outcome: 'FAILED',
                          failureReason: 'Khách hàng hủy giao dịch',
                        })
                      }
                    >
                      Hủy giao dịch
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleVerifyCardPayment} className="space-y-4">
                  <div>
                    <label
                      htmlFor="payment-card"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Số thẻ nội địa (ATM / Napas)
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="payment-card"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="9704 0000 1234 5678"
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={requestOtpMutation.isPending || otpCooldown > 0}
                        onClick={handleSendOtp}
                        className="shrink-0"
                      >
                        <Mail className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {requestOtpMutation.isPending
                          ? 'Đang gửi...'
                          : otpCooldown > 0
                            ? `Gửi lại (${otpCooldown}s)`
                            : 'Gửi mã OTP'}
                      </Button>
                    </div>
                  </div>

                  {otpSentTo && (
                    <Alert variant="success">
                      Mã OTP 6 chữ số đã được gửi tới <strong>{otpSentTo}</strong> (hiệu lực 3 phút).
                    </Alert>
                  )}

                  <div>
                    <label
                      htmlFor="payment-otp"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Mã xác thực OTP (6 chữ số)
                    </label>
                    <Input
                      id="payment-otp"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Nhập 6 chữ số OTP từ email"
                    />
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full sm:flex-1"
                      disabled={verifyOtpMutation.isPending}
                    >
                      <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      <span>{verifyOtpMutation.isPending ? 'Đang xác thực...' : 'Xác thực thanh toán'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto"
                      disabled={confirmMutation.isPending}
                      onClick={() =>
                        confirmMutation.mutate({
                          outcome: 'FAILED',
                          failureReason: 'Khách hàng hủy giao dịch',
                        })
                      }
                    >
                      Hủy giao dịch
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}

          {session.status === 'SUCCEEDED' && (
            <Alert variant="success">
              Thanh toán thành công.
            </Alert>
          )}

          {session.status === 'FAILED' && (
            <Alert variant="error">
              Thanh toán không thành công. Vui lòng thử lại hoặc đặt lại vé.
            </Alert>
          )}

          {!isPending && (
            <div className="pt-2">
              {session.status === 'SUCCEEDED' ? (
                <Link to={`/tickets/${session.bookingCode}`} className="w-full">
                  <Button className="w-full">Xem vé điện tử &amp; mã QR</Button>
                </Link>
              ) : (
                <Link to="/" className="w-full">
                  <Button variant="secondary" className="w-full">
                    Quay lại trang chủ
                  </Button>
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
