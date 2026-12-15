import { calculateBookingPrice } from '@cinema/shared';
import { NotFoundError, ValidationError } from '../../errors/app-error.js';

export function createPricingController(store) {
  return {
    async listConcessions(_req, res) {
      const concessions = await store.listConcessions();
      res.json({ data: concessions });
    },

    async calculate(req, res) {
      const { showtimeId, seatIds, concessions } = req.body;
      const seatMap = await store.getShowtimeSeats(showtimeId);
      if (!seatMap) {
        throw new NotFoundError('Không tìm thấy suất chiếu');
      }

      const seatById = new Map(seatMap.seats.map((s) => [Number(s.id), s]));
      const chosenSeats = [];
      for (const sid of seatIds) {
        const seat = seatById.get(Number(sid));
        if (!seat) {
          throw new ValidationError({
            seatIds: [`Ghế #${sid} không thuộc phòng chiếu của suất này`],
          });
        }
        chosenSeats.push(seat);
      }

      const concessionIds = concessions.map((c) => Number(c.concessionId));
      const foundConcessions = await store.findConcessionsByIds(concessionIds);
      const concessionMap = new Map(foundConcessions.map((c) => [Number(c.id), c]));

      const concessionInputs = [];
      for (const item of concessions) {
        const found = concessionMap.get(Number(item.concessionId));
        if (!found) {
          throw new ValidationError({
            concessions: [`Combo bắp nước #${item.concessionId} không tồn tại`],
          });
        }
        concessionInputs.push({
          concessionId: found.id,
          name: found.name,
          unitPrice: found.price,
          quantity: item.quantity,
        });
      }

      const priceRules = await store.listPriceRules();
      const breakdown = calculateBookingPrice({
        seats: chosenSeats,
        concessions: concessionInputs,
        format: seatMap.showtime.format,
        startTime: seatMap.showtime.startTime,
        priceRules,
      });

      res.json({ data: breakdown });
    },
  };
}
