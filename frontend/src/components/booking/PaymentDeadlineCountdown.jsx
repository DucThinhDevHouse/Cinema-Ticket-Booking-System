import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatTimeVi } from '@cinema/shared';

function getRemainingSeconds(expiresAt) {
  if (!expiresAt) return 0;
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

function formatMmSs(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PaymentDeadlineCountdown({ expiresAt, className = '' }) {
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(expiresAt));

  useEffect(() => {
    setRemaining(getRemainingSeconds(expiresAt));
    if (!expiresAt) return undefined;
    const id = setInterval(() => {
      setRemaining(getRemainingSeconds(expiresAt));
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (!expiresAt) return null;

  const isExpired = remaining <= 0;
  const isUrgent = remaining > 0 && remaining <= 180;

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
        isExpired
          ? 'border-red-200 bg-red-50 text-red-700'
          : isUrgent
            ? 'border-amber-300 bg-amber-50 text-amber-800'
            : 'border-amber-200 bg-amber-50/70 text-amber-900'
      } ${className}`}
    >
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
        {isExpired ? (
          <span className="font-medium">Đơn đặt vé đã hết thời hạn thanh toán.</span>
        ) : (
          <span>
            Vui lòng thanh toán trước{' '}
            <strong className="font-semibold">{formatTimeVi(expiresAt)}</strong> để giữ ghế
          </span>
        )}
      </div>
      {!isExpired && (
        <span className="shrink-0 rounded bg-white/80 px-2 py-0.5 font-mono text-sm font-bold text-rose-700">
          {formatMmSs(remaining)}
        </span>
      )}
    </div>
  );
}
