import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SeatMap } from '@/components/booking/SeatMap.jsx';

const mockSeats = [
  { id: 1, rowLabel: 'A', colNumber: 1, seatCode: 'A1', seatType: 'standard', status: 'available', heldByMe: false },
  { id: 2, rowLabel: 'A', colNumber: 2, seatCode: 'A2', seatType: 'standard', status: 'available', heldByMe: false },
  { id: 3, rowLabel: 'A', colNumber: 3, seatCode: 'A3', seatType: 'standard', status: 'booked', heldByMe: false },
  { id: 4, rowLabel: 'A', colNumber: 4, seatCode: 'A4', seatType: 'vip', status: 'held', heldByMe: false },
  { id: 5, rowLabel: 'H', colNumber: 1, seatCode: 'H1', seatType: 'couple', status: 'available', heldByMe: false },
];

describe('SeatMap component', () => {
  it('renders screen indicator, seat grid, and legend', () => {
    render(<SeatMap seats={mockSeats} selectedSeatIds={[]} />);
    expect(screen.getByText(/Màn hình chiếu/i)).toBeInTheDocument();
    expect(screen.getByRole('grid', { name: /Sơ đồ ghế/i })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: /Ghế A1/i })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: /Ghế H1, Ghế đôi/i })).toBeInTheDocument();
  });

  it('calls onToggleSeat when clicking an available seat', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<SeatMap seats={mockSeats} selectedSeatIds={[]} onToggleSeat={onToggle} />);

    await user.click(screen.getByRole('gridcell', { name: /Ghế A1/i }));
    expect(onToggle).toHaveBeenCalledWith(1);
  });

  it('disables booked seats and seats held by other users', () => {
    render(<SeatMap seats={mockSeats} selectedSeatIds={[]} />);
    expect(screen.getByRole('gridcell', { name: /Ghế A3.*Đã bán/i })).toBeDisabled();
    expect(screen.getByRole('gridcell', { name: /Ghế A4.*khách khác giữ/i })).toBeDisabled();
  });

  it('marks selected seats with aria-pressed="true" and renders orphan seat error alert', () => {
    render(
      <SeatMap
        seats={mockSeats}
        selectedSeatIds={[2]}
        orphanSeatCodes={['A1']}
        seatError="Không được để trống 1 ghế lẻ (A1)"
      />
    );
    expect(screen.getByRole('gridcell', { name: /Ghế A2.*Đang chọn/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('alert')).toHaveTextContent('A1');
  });
});
