import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, CheckCircle2, QrCode, XCircle } from 'lucide-react';
import { formatDateVi, formatTimeVi } from '@cinema/shared';
import { scanTicketCode } from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';

const scanSchema = z.object({
  code: z.string().trim().min(4, 'Vui lòng nhập hoặc quét mã QR / mã đặt chỗ'),
});

export default function StaffCheckinPage() {
  const [scanResult, setScanResult] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(scanSchema),
    defaultValues: { code: '' },
  });

  const scanMutation = useMutation({
    mutationFn: ({ code }) => scanTicketCode(code),
    onSuccess(data) {
      setScanResult({
        type: 'VALID',
        title: 'Vé hợp lệ - Đã xác nhận vào rạp',
        ticket: data.ticket,
      });
      reset();
    },
    onError(err) {
      if (err.status === 409) {
        setScanResult({
          type: 'ALREADY_CHECKED_IN',
          title: 'Vé đã được soát trước đó',
          ticket: err.errors?.ticket || null,
          message: err.message,
        });
      } else if (err.status === 404) {
        setScanResult({
          type: 'NOT_FOUND',
          title: 'Không tìm thấy vé hoặc vé thuộc cụm rạp khác',
          message: 'Vui lòng kiểm tra lại mã QR hoặc đúng cụm rạp ghi trên vé.',
        });
      } else if (err.status === 422) {
        setScanResult({
          type: 'INVALID_STATUS',
          title: 'Vé không ở trạng thái hợp lệ để vào rạp',
          message: 'Vé đã bị hủy hoặc chưa hoàn tất thanh toán.',
        });
      } else {
        setScanResult({
          type: 'ERROR',
          title: 'Không thể soát vé',
          message: err.message,
        });
      }
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2">
        <QrCode className="h-6 w-6 text-rose-600" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-slate-900">Soát vé QR (Nhân viên rạp)</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quét hoặc nhập mã vé</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Hỗ trợ nhập mã QR (ví dụ: QR-CNM-2026A1-A1) hoặc mã đặt chỗ. Nhân viên chỉ soát được vé thuộc cụm rạp mình.
            </p>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((values) => scanMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="checkinCode" className="mb-1 block text-sm font-medium text-slate-700">
                  Mã QR hoặc mã đặt chỗ
                </label>
                <Input
                  id="checkinCode"
                  autoFocus
                  placeholder="QR-CNM-2026A1-A1"
                  className="font-mono"
                  hasError={Boolean(errors.code)}
                  {...register('code')}
                />
                {errors.code && (
                  <p className="mt-1 text-xs font-medium text-red-600" role="alert">
                    {errors.code.message}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={scanMutation.isPending}>
                {scanMutation.isPending ? 'Đang kiểm tra...' : 'Xác nhận soát vé'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kết quả soát vé</CardTitle>
            <p className="mt-1 text-xs text-slate-500">Phản hồi tức thì cho nhân viên tại cửa phòng chiếu.</p>
          </CardHeader>
          <CardContent>
            {!scanResult && (
              <p className="text-sm text-slate-600">
                Chưa có lượt quét nào. Hãy nhập mã QR bên trái và nhấn Xác nhận soát vé.
              </p>
            )}

            {scanResult?.type === 'VALID' && (
              <Alert variant="success" className="space-y-3" data-testid="checkin-status-valid">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>{scanResult.title}</span>
                </div>
                {scanResult.ticket && (
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-emerald-800">Khách hàng</dt>
                      <dd className="font-semibold">{scanResult.ticket.customerName}</dd>
                    </div>
                    <div>
                      <dt className="text-emerald-800">Ghế</dt>
                      <dd><Badge variant="success">{scanResult.ticket.seatCode}</Badge></dd>
                    </div>
                    <div>
                      <dt className="text-emerald-800">Phim</dt>
                      <dd className="font-semibold">{scanResult.ticket.movieTitle}</dd>
                    </div>
                    <div>
                      <dt className="text-emerald-800">Phòng / Giờ</dt>
                      <dd className="font-semibold">
                        {scanResult.ticket.roomName} ({formatDateVi(scanResult.ticket.showtimeStart)}, {formatTimeVi(scanResult.ticket.showtimeStart)})
                      </dd>
                    </div>
                  </dl>
                )}
              </Alert>
            )}

            {scanResult?.type === 'ALREADY_CHECKED_IN' && (
              <Alert variant="warning" className="space-y-2" data-testid="checkin-status-duplicate">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  <span>{scanResult.title}</span>
                </div>
                {scanResult.ticket && (
                  <p className="text-xs">
                    Ghế <strong>{scanResult.ticket.seatCode}</strong> ({scanResult.ticket.customerName}) đã soát lúc{' '}
                    <strong>{formatDateVi(scanResult.ticket.checkedInAt)}, {formatTimeVi(scanResult.ticket.checkedInAt)}</strong>.
                  </p>
                )}
              </Alert>
            )}

            {scanResult &&
              (scanResult.type === 'NOT_FOUND' ||
                scanResult.type === 'INVALID_STATUS' ||
                scanResult.type === 'ERROR') && (
                <Alert variant="error" className="space-y-1" data-testid="checkin-status-error">
                  <div className="flex items-center gap-2 font-bold">
                    <XCircle className="h-5 w-5" aria-hidden="true" />
                    <span>{scanResult.title}</span>
                  </div>
                  <p className="text-xs">{scanResult.message}</p>
                </Alert>
              )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
