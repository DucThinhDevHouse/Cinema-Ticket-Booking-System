import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { User, Lock, Ticket } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

const formatVnd = (n) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n ?? 0);

export default function ProfilePage() {
  const { user, setSession, logout } = useAuth();
  const [profileMsg, setProfileMsg] = useState(null);
  const [pwdMsg, setPwdMsg] = useState(null);

  const profileForm = useForm({
    values: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
    },
  });

  const pwdForm = useForm({
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const { data: bookingsRes, isLoading: loadingBookings } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => apiRequest('/bookings/me'),
    enabled: Boolean(user),
  });

  const onSaveProfile = async (values) => {
    setProfileMsg(null);
    try {
      const res = await apiRequest('/auth/me', { method: 'PATCH', body: values });
      setSession(res.data, undefined);
      setProfileMsg({ type: 'ok', text: 'Cập nhật hồ sơ thành công' });
    } catch (err) {
      setProfileMsg({ type: 'err', text: err.message });
    }
  };

  const onChangePassword = async (values) => {
    setPwdMsg(null);
    try {
      const res = await apiRequest('/auth/change-password', { method: 'POST', body: values });
      setPwdMsg({ type: 'ok', text: res.data.message });
      pwdForm.reset();
      await logout();
    } catch (err) {
      setPwdMsg({ type: 'err', text: err.message });
    }
  };

  const bookings = bookingsRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hồ sơ tài khoản</h1>
        <p className="text-sm text-slate-600">
          Quản lý thông tin cá nhân, mật khẩu và lịch sử đặt vé của bạn
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-5 w-5 text-rose-600" />
            <h2 className="text-lg font-semibold">Thông tin cá nhân</h2>
          </div>

          {profileMsg && (
            <p
              className={`mb-4 rounded-lg p-3 text-sm ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {profileMsg.text}
            </p>
          )}

          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
              <Input value={user?.email ?? ''} disabled />
            </div>
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-sm font-medium text-slate-700">
                Họ và tên
              </label>
              <Input id="prof-name" {...profileForm.register('fullName', { required: true })} />
            </div>
            <div>
              <label htmlFor="prof-phone" className="mb-1 block text-sm font-medium text-slate-700">
                Số điện thoại
              </label>
              <Input id="prof-phone" {...profileForm.register('phone')} placeholder="0901234567" />
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Vai trò:</span>
              <Badge>{user?.role}</Badge>
              {user?.isVerified ? (
                <Badge className="bg-emerald-100 text-emerald-700">Đã xác thực email</Badge>
              ) : (
                <Badge className="bg-amber-100 text-amber-700">Chưa xác thực email</Badge>
              )}
            </div>
            <Button type="submit" disabled={profileForm.formState.isSubmitting}>
              Lưu thay đổi
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Lock className="h-5 w-5 text-rose-600" />
            <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
          </div>

          {pwdMsg && (
            <p
              className={`mb-4 rounded-lg p-3 text-sm ${
                pwdMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {pwdMsg.text}
            </p>
          )}

          <form onSubmit={pwdForm.handleSubmit(onChangePassword)} className="space-y-4">
            <div>
              <label htmlFor="cur-pwd" className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu hiện tại
              </label>
              <Input
                id="cur-pwd"
                type="password"
                {...pwdForm.register('currentPassword', { required: true })}
              />
            </div>
            <div>
              <label htmlFor="new-pwd" className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu mới (tối thiểu 8 ký tự)
              </label>
              <Input
                id="new-pwd"
                type="password"
                {...pwdForm.register('newPassword', { required: true, minLength: 8 })}
              />
            </div>
            <Button type="submit" variant="secondary" disabled={pwdForm.formState.isSubmitting}>
              Đổi mật khẩu
            </Button>
          </form>
        </Card>
      </div>

      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Ticket className="h-5 w-5 text-rose-600" />
          <h2 className="text-lg font-semibold">Lịch sử đặt vé</h2>
        </div>

        {loadingBookings ? (
          <p className="text-sm text-slate-500">Đang tải lịch sử đặt vé...</p>
        ) : bookings.length === 0 ? (
          <p className="text-sm text-slate-500">Bạn chưa có đơn đặt vé nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Mã đặt chỗ</th>
                  <th className="py-2 pr-4">Phim</th>
                  <th className="py-2 pr-4">Tổng tiền</th>
                  <th className="py-2 pr-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4 font-mono font-semibold text-rose-600">
                      {b.bookingCode}
                    </td>
                    <td className="py-3 pr-4">{b.showtime?.movie?.title ?? `#${b.showtimeId}`}</td>
                    <td className="py-3 pr-4 font-medium">{formatVnd(b.totalAmount)}</td>
                    <td className="py-3 pr-4">
                      <Badge>{b.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
