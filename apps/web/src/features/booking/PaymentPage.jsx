import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, XCircle } from 'lucide-react';
import { formatDateVi, formatTimeVi, formatVnd } from '@cinema/shared';
import { confirmPaymentSession, getPaymentSession } from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';

const STATUS_LABELS = {
  PENDING: { label: 'Chờ thanh toán', variant: 'warning' },
  SUCCEEDED: { label: 'Thành công', variant: 'success' },
  FAILED: { label: 'Thất bại', variant: 'danger' },
  REFUNDED: { label: 'Đã hoàn tiền', variant: 'default' },
};

export default function PaymentPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [failureReason, setFailureReason] = useState('Khách hàng hủy giao dịch');
  const [errorMessage, setErrorMessage] = useState('');

  const { data: session, isLoading, isError, error } = useQuery({
    queryKey: ['payment-session', sessionId],
    queryFn: () => getPaymentSession(sessionId),
    enabled: Boolean(sessionId),
  });

  const confirmMutation = useMutation({
    mutationFn: (payload) => confirmPaymentSession(sessionId, payload),
    onSuccess(updated) {
      setErrorMessage('');
      queryClient.setQueryData(['payment-session', sessionId], updated);
      if (updated.status === 'SUCCEEDED') {
        navigate(`/tickets/${updated.bookingCode}`);
      }
    },
    onError(err) {
      setErrorMessage(err.message);
    },
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Đang tải thông tin phiên thanh toán...</p>;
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

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-2">
        <CreditCard className="h-6 w-6 text-rose-600" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-slate-900">Thanh toán giả lập</h1>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Đơn đặt vé {session.bookingCode}</CardTitle>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
          <p className="mt-1 break-all text-xs text-slate-500">
            Mã phiên thanh toán: <span className="font-mono">{session.id}</span>
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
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
            <div className="space-y-1.5">
              <label htmlFor="failureReason" className="block text-sm font-medium text-slate-700">
                Lý do khi giả lập thất bại (tùy chọn)
              </label>
              <Input
                id="failureReason"
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value)}
                placeholder="Nhập lý do thất bại"
              />
            </div>
          )}

          {session.status === 'SUCCEEDED' && (
            <Alert variant="success">
              Thanh toán đã được xác nhận thành công. Bạn có thể xem vé điện tử kèm mã QR ngay bây giờ.
            </Alert>
          )}

          {session.status === 'FAILED' && (
            <Alert variant="error">
              Thanh toán thất bại. Lý do: {session.failureReason || 'Giao dịch bị từ chối'}.
            </Alert>
          )}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            {isPending ? (
              <>
                <Button
                  variant="primary"
                  className="w-full sm:flex-1"
                  disabled={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate({ outcome: 'SUCCESS' })}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Thanh toán thành công</span>
                </Button>
                <Button
                  variant="destructive"
                  className="w-full sm:flex-1"
                  disabled={confirmMutation.isPending}
                  onClick={() =>
                    confirmMutation.mutate({
                      outcome: 'FAILED',
                      failureReason: failureReason.trim() || 'Giao dịch thất bại',
                    })
                  }
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Thanh toán thất bại</span>
                </Button>
              </>
            ) : session.status === 'SUCCEEDED' ? (
              <Link to={`/tickets/${session.bookingCode}`} className="w-full">
                <Button className="w-full">Xem vé điện tử &amp; mã QR</Button>
              </Link>
            ) : (
              <Link to="/" className="w-full">
                <Button variant="secondary" className="w-full">Quay lại trang chủ</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
