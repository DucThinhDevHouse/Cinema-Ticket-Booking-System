import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingCustomerForm } from '@/components/booking/BookingCustomerForm.jsx';

describe('BookingCustomerForm component', () => {
  it('shows Zod validation errors when submitting empty or invalid fields', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<BookingCustomerForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Họ và tên/i), 'A');
    await user.type(screen.getByLabelText(/Email nhận vé/i), 'khong-hop-le');
    await user.type(screen.getByLabelText(/Số điện thoại/i), '12345');
    await user.click(screen.getByRole('button', { name: /Tiếp tục/i }));

    expect(await screen.findByText(/ít nhất 2 ký tự/i)).toBeInTheDocument();
    expect(screen.getByText(/email không hợp lệ/i)).toBeInTheDocument();
    expect(screen.getByText(/Số điện thoại Việt Nam không hợp lệ/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid Guest checkout details', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<BookingCustomerForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Họ và tên/i), 'Nguyễn Văn An');
    await user.type(screen.getByLabelText(/Email nhận vé/i), 'an.nguyen@example.com');
    await user.type(screen.getByLabelText(/Số điện thoại/i), '0901234567');
    await user.click(screen.getByRole('button', { name: /Tiếp tục/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toEqual({
      fullName: 'Nguyễn Văn An',
      email: 'an.nguyen@example.com',
      phone: '0901234567',
    });
  });

  it('displays server-side errors next to inputs and pre-fills authenticated customer info', () => {
    render(
      <BookingCustomerForm
        isAuthenticated
        defaultValues={{
          fullName: 'Trần Minh Châu',
          email: 'chau@cinema.local',
          phone: '0912345678',
        }}
        serverError="Không thể tạo đơn đặt vé"
        serverFieldErrors={{ email: ['Email không được hỗ trợ'] }}
        onSubmit={() => {}}
      />
    );

    expect(screen.getByLabelText(/Họ và tên/i)).toHaveValue('Trần Minh Châu');
    expect(screen.getByText(/Không thể tạo đơn đặt vé/i)).toBeInTheDocument();
    expect(screen.getByText(/Email không được hỗ trợ/i)).toBeInTheDocument();
  });
});
