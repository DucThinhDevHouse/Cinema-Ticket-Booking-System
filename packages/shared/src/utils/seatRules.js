import { MAX_SEATS_PER_BOOKING, SEAT_STATES, SEAT_TYPES } from '../constants/index.js';

function isSeatUnavailableForUser(seat) {
  if (seat.status === SEAT_STATES.BOOKED || seat.status === SEAT_STATES.BLOCKED) {
    return true;
  }
  if (seat.status === SEAT_STATES.HELD && !seat.heldByMe) {
    return true;
  }
  return false;
}

/**
 * Validates selected seats against cinema rules:
 * 1. Non-empty and within MAX_SEATS_PER_BOOKING.
 * 2. Every selected seat exists and is available (or held by current user).
 * 3. Selecting these seats does not create an isolated 1-seat gap (orphan seat)
 *    adjacent to any newly selected seat on the same row.
 */
export function validateNoOrphanSeats(seatsInRoom, selectedSeatIds) {
  const uniqueIds = [...new Set(selectedSeatIds.map(Number))];

  if (uniqueIds.length === 0) {
    return {
      valid: false,
      orphanSeatCodes: [],
      message: 'Vui lòng chọn ít nhất 1 ghế',
    };
  }

  if (uniqueIds.length > MAX_SEATS_PER_BOOKING) {
    return {
      valid: false,
      orphanSeatCodes: [],
      message: `Chỉ được chọn tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi lần đặt`,
    };
  }

  const seatById = new Map(seatsInRoom.map((s) => [Number(s.id), s]));
  const selectedSet = new Set(uniqueIds);

  for (const id of uniqueIds) {
    const seat = seatById.get(id);
    if (!seat) {
      return {
        valid: false,
        orphanSeatCodes: [],
        message: 'Có ghế không tồn tại trong phòng chiếu',
      };
    }
    if (isSeatUnavailableForUser(seat)) {
      return {
        valid: false,
        orphanSeatCodes: [],
        message: `Ghế ${seat.seatCode} đã được đặt hoặc đang được giữ bởi người khác`,
      };
    }
  }

  // Group seats by rowLabel
  const rows = new Map();
  for (const seat of seatsInRoom) {
    const list = rows.get(seat.rowLabel) ?? [];
    list.push(seat);
    rows.set(seat.rowLabel, list);
  }

  const orphanSeatCodes = [];

  for (const [, rowSeats] of rows) {
    const sorted = [...rowSeats].sort((a, b) => a.colNumber - b.colNumber);
    const hasSelectionInRow = sorted.some((s) => selectedSet.has(Number(s.id)));
    if (!hasSelectionInRow) continue;

    // Measure initial contiguous available segment sizes & how many seats user picked in each
    const initialBlockBySeatId = new Map();
    let initRun = [];
    const flushInitRun = () => {
      const selectedInBlock = initRun.filter((s) => selectedSet.has(Number(s.id))).length;
      const info = { size: initRun.length, selectedInBlock };
      for (const s of initRun) {
        initialBlockBySeatId.set(Number(s.id), info);
      }
      initRun = [];
    };
    for (let i = 0; i < sorted.length; i++) {
      const seat = sorted[i];
      if (isSeatUnavailableForUser(seat)) {
        flushInitRun();
      } else {
        if (initRun.length > 0 && seat.colNumber !== initRun[initRun.length - 1].colNumber + 1) {
          flushInitRun();
        }
        initRun.push(seat);
      }
    }
    flushInitRun();

    // Identify contiguous segments of available seats after selection
    let run = [];

    const flushRun = () => {
      if (run.length === 1) {
        const loneSeat = run[0];
        const blockInfo = initialBlockBySeatId.get(Number(loneSeat.id));
        const unavoidableSingleLeft =
          blockInfo && blockInfo.size - blockInfo.selectedInBlock === 1;
        if (loneSeat.seatType !== SEAT_TYPES.COUPLE && !unavoidableSingleLeft) {
          const leftNeighbor = sorted.find((s) => s.colNumber === loneSeat.colNumber - 1);
          const rightNeighbor = sorted.find((s) => s.colNumber === loneSeat.colNumber + 1);
          const touchesSelection =
            (leftNeighbor && selectedSet.has(Number(leftNeighbor.id))) ||
            (rightNeighbor && selectedSet.has(Number(rightNeighbor.id)));

          if (touchesSelection) {
            orphanSeatCodes.push(loneSeat.seatCode);
          }
        }
      }
      run = [];
    };

    for (let i = 0; i < sorted.length; i++) {
      const seat = sorted[i];
      const prev = i > 0 ? sorted[i - 1] : null;
      // Break run across an aisle gap in colNumber
      if (prev && seat.colNumber !== prev.colNumber + 1) {
        flushRun();
      }

      const occupiedAfter =
        isSeatUnavailableForUser(seat) || selectedSet.has(Number(seat.id));

      if (occupiedAfter) {
        flushRun();
      } else {
        run.push(seat);
      }
    }
    flushRun();
  }

  if (orphanSeatCodes.length > 0) {
    return {
      valid: false,
      orphanSeatCodes,
      message: `Không được để trống 1 ghế lẻ (${orphanSeatCodes.join(', ')}) cạnh ghế bạn chọn`,
    };
  }

  return {
    valid: true,
    orphanSeatCodes: [],
    message: null,
  };
}
