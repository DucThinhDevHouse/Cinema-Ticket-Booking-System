import { useMemo } from 'react';
import { SEAT_STATES, SEAT_TYPES } from '@cinema/shared';
import { cn } from '@/lib/utils.js';
import { Alert } from '@/components/ui/Badge.jsx';

const SEAT_TYPE_LABEL = {
  [SEAT_TYPES.STANDARD]: 'Ghế thường',
  [SEAT_TYPES.VIP]: 'Ghế VIP',
  [SEAT_TYPES.COUPLE]: 'Ghế đôi',
};

export function SeatMap({
  seats = [],
  selectedSeatIds = [],
  orphanSeatCodes = [],
  seatError = null,
  syncNotice = null,
  onToggleSeat,
  disabled = false,
}) {
  const selectedSet = useMemo(
    () => new Set(selectedSeatIds.map(Number)),
    [selectedSeatIds]
  );
  const orphanSet = useMemo(() => new Set(orphanSeatCodes), [orphanSeatCodes]);

  const rows = useMemo(() => {
    const grouped = new Map();
    for (const seat of seats) {
      const list = grouped.get(seat.rowLabel) ?? [];
      list.push(seat);
      grouped.set(seat.rowLabel, list);
    }
    return [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([rowLabel, rowSeats]) => ({
        rowLabel,
        seats: [...rowSeats].sort((a, b) => a.colNumber - b.colNumber),
      }));
  }, [seats]);

  function getSeatVisualState(seat) {
    if (seat.status === SEAT_STATES.BOOKED || seat.status === SEAT_STATES.BLOCKED) {
      return 'booked';
    }
    if (seat.status === SEAT_STATES.HELD && !seat.heldByMe) {
      return 'held_other';
    }
    if (selectedSet.has(Number(seat.id))) {
      return 'selected';
    }
    if (orphanSet.has(seat.seatCode)) {
      return 'orphan';
    }
    return seat.seatType;
  }

  return (
    <div className="space-y-5">
      {syncNotice && <Alert variant="warning">{syncNotice}</Alert>}
      {seatError && <Alert variant="error">{seatError}</Alert>}

      {/* Screen indicator */}
      <div className="mx-auto max-w-xl text-center">
        <div className="mx-auto h-2.5 w-4/5 rounded-t-full bg-gradient-to-b from-slate-800 to-slate-400 shadow-sm" />
        <p className="mt-1.5 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Màn hình chiếu
        </p>
      </div>

      {/* Scrollable seat grid for 360px mobile screens */}
      <div className="overflow-x-auto pb-2">
        <div
          role="grid"
          aria-label="Sơ đồ ghế phòng chiếu"
          className="mx-auto flex min-w-[340px] max-w-2xl flex-col gap-2"
        >
          {rows.map(({ rowLabel, seats: rowSeats }) => (
            <div
              key={rowLabel}
              role="row"
              className="flex items-center justify-center gap-1.5 sm:gap-2"
            >
              <span
                className="w-6 shrink-0 text-center text-xs font-bold text-slate-500"
                aria-hidden="true"
              >
                {rowLabel}
              </span>

              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {rowSeats.map((seat) => {
                  const visual = getSeatVisualState(seat);
                  const isUnavailable = visual === 'booked' || visual === 'held_other';
                  const isSelected = visual === 'selected';
                  const isCouple = seat.seatType === SEAT_TYPES.COUPLE;

                  const statusLabel =
                    visual === 'booked'
                      ? 'Đã bán'
                      : visual === 'held_other'
                        ? 'Đang được khách khác giữ'
                        : isSelected
                          ? 'Đang chọn'
                          : 'Còn trống';

                  return (
                    <button
                      key={seat.id}
                      type="button"
                      role="gridcell"
                      disabled={disabled || isUnavailable}
                      aria-pressed={isSelected}
                      aria-label={`Ghế ${seat.seatCode}, ${SEAT_TYPE_LABEL[seat.seatType] ?? 'Ghế thường'}, ${statusLabel}`}
                      onClick={() => onToggleSeat?.(seat.id)}
                      className={cn(
                        'flex h-8 items-center justify-center rounded-md border text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 sm:h-9 sm:text-xs',
                        isCouple ? 'w-14 sm:w-16' : 'w-7 sm:w-9',
                        visual === 'booked' &&
                          'cursor-not-allowed border-slate-300 bg-slate-300 text-slate-500 line-through',
                        visual === 'held_other' &&
                          'cursor-not-allowed border-amber-300 bg-amber-100 text-amber-800',
                        visual === 'selected' &&
                          'cursor-pointer border-rose-700 bg-rose-600 text-white shadow-xs hover:bg-rose-700',
                        visual === 'orphan' &&
                          'cursor-pointer border-2 border-dashed border-red-500 bg-red-50 text-red-700',
                        visual === SEAT_TYPES.STANDARD &&
                          'cursor-pointer border-slate-300 bg-white text-slate-700 hover:border-rose-400 hover:bg-rose-50',
                        visual === SEAT_TYPES.VIP &&
                          'cursor-pointer border-amber-400 bg-amber-50 text-amber-900 hover:border-rose-500 hover:bg-rose-50',
                        visual === SEAT_TYPES.COUPLE &&
                          'cursor-pointer border-pink-400 bg-pink-50 text-pink-900 hover:border-rose-500 hover:bg-rose-100'
                      )}
                    >
                      {seat.seatCode}
                    </button>
                  );
                })}
              </div>

              <span
                className="w-6 shrink-0 text-center text-xs font-bold text-slate-500"
                aria-hidden="true"
              >
                {rowLabel}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Seat legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border border-slate-300 bg-white" /> Ghế thường
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border border-amber-400 bg-amber-50" /> Ghế VIP
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-6 rounded border border-pink-400 bg-pink-50" /> Ghế đôi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border border-rose-700 bg-rose-600" /> Đang chọn
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border border-amber-300 bg-amber-100" /> Đang giữ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border border-slate-300 bg-slate-300" /> Đã bán
        </span>
      </div>
    </div>
  );
}
