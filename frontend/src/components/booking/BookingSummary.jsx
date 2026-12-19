import { useEffect, useState } from 'react';
import { Clock, MapPin, Ticket } from 'lucide-react';
import { formatDateVi, formatTimeVi, formatVnd } from '@cinema/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

function formatCountdown(secondsLeft) {
  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BookingSummary({
  showtime,
  selectedSeats = [],
  pricing = null,
  holdExpiresAt = null,
  onHoldExpired,
}) {
  const [secondsLeft, setSecondsLeft] = useState(null);

  useEffect(() => {
    if (!holdExpiresAt) {
      setSecondsLeft(null);
      return;
    }

    function tick() {
      const diff = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
      if (diff === 0) {
        onHoldExpired?.();
      }
    }

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [holdExpiresAt, onHoldExpired]);

  return (
    <Card className="sticky top-20">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base">Tóm tắt đặt vé</CardTitle>
          {secondsLeft !== null && (
            <Badge variant={secondsLeft <= 60 ? 'danger' : 'warning'}>
              Giữ ghế: {formatCountdown(secondsLeft)}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4 text-sm">
        {showtime && (
          <div className="space-y-1.5 border-b border-slate-100 pb-3">
            <p className="font-semibold text-slate-900">{showtime.movie?.title}</p>
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Badge variant="info">{showtime.format}</Badge>
              <span>{showtime.language}</span>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                {showtime.cinema?.name} · {showtime.room?.name}
              </span>
            </p>
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                {formatTimeVi(showtime.startTime)} · {formatDateVi(showtime.startTime)}
              </span>
            </p>
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              Ghế đã chọn ({selectedSeats.length})
            </span>
            {pricing && (
              <span className="font-semibold text-slate-800">
                {formatVnd(pricing.seatsSubtotal)}
              </span>
            )}
          </div>
          {selectedSeats.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa chọn ghế nào</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {selectedSeats.map((s) => (
                <Badge key={s.id} variant="primary">
                  {s.seatCode}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {pricing && pricing.concessionItems?.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Bắp nước</span>
              <span className="font-semibold text-slate-800">
                {formatVnd(pricing.concessionsSubtotal)}
              </span>
            </div>
            <ul className="space-y-1 text-xs text-slate-700">
              {pricing.concessionItems.map((c) => (
                <li key={c.concessionId} className="flex justify-between gap-2">
                  <span className="truncate">
                    {c.quantity}x {c.name}
                  </span>
                  <span className="shrink-0">{formatVnd(c.subtotal)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="font-semibold text-slate-900">Tổng cộng</span>
          <span className="text-lg font-bold text-rose-600">
            {formatVnd(pricing?.totalAmount ?? 0)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
