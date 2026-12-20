import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  CreditCard,
  Loader2,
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
  const [accountNumber, setAccountNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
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
    if (!sessionId) return;
    let active = true;
    getPaymentQrUrl(sessionId)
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
  }, [sessionId]);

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

  function handleVerifyDirectPayment(e) {
    e.preventDefault();
    setErrorMessage('');
    if (accountNumber.trim().length < 6) {
      setErrorMessage(
        method === 'ewallet'
          ? 'Vui lòng nhập số điện thoại ví điện tử hợp lệ.'
          : 'Vui lòng nhập số thẻ nội địa hợp lệ.'
      );
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMessage('Vui lòng nhập đúng mã xác thực OTP gồm 6 chữ số.');
      return;
    }
    confirmMutation.mutate({ outcome: 'SUCCESS' });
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

              {method === 'qr' ? (
                <div className="space-y-4">
                  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-5 text-center">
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
                      Nội dung chuyển khoản:{' '}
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
                <form onSubmit={handleVerifyDirectPayment} className="space-y-4">
                  <div>
                    <label
                      htmlFor="payment-account"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      {method === 'ewallet' ? 'Số điện thoại ví điện tử' : 'Số thẻ nội địa (ATM / Napas)'}
                    </label>
                    <Input
                      id="payment-account"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder={method === 'ewallet' ? '0901234567' : '9704 0000 1234 5678'}
                    />
                  </div>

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
                      placeholder="Nhập 6 chữ số OTP"
                    />
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full sm:flex-1"
                      disabled={confirmMutation.isPending}
                    >
                      <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      <span>{confirmMutation.isPending ? 'Đang xác thực...' : 'Xác thực thanh toán'}</span>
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
