import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import GoogleSignInButton from '@/components/auth/GoogleSignInButton.jsx';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự'),
    email: z.string().trim().email('Email không hợp lệ'),
    phone: z
      .string()
      .trim()
      .regex(/^(0|\+84)[0-9]{9,10}$/, 'Số điện thoại không hợp lệ')
      .optional()
      .or(z.literal('')),
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp',
  });

export default function RegisterPage() {
  const { register: registerAccount, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      const data = await registerAccount({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password,
      });
      setSuccessInfo(data);
    } catch (err) {
      setServerError(err.message || 'Đăng ký thất bại');
    }
  };

  const handleQuickVerify = async () => {
    if (!successInfo?.verificationToken) return;
    await apiRequest('/auth/verify-email', {
      method: 'POST',
      body: { token: successInfo.verificationToken },
    });
    navigate('/login');
  };

  const handleGoogleCredential = async (credential) => {
    setServerError(null);
    setIsGoogleLoading(true);
    try {
      const data = await loginWithGoogle(credential);
      if (data.user.role === 'admin' || data.user.role === 'manager') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/profile', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || 'Đăng ký Google thất bại');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <UserPlus className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Tạo tài khoản</h1>
          <p className="mt-1 text-sm text-slate-600">
            Đăng ký thành viên CineViet để theo dõi lịch sử đặt vé
          </p>
        </div>

        {serverError && (
          <div role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {serverError}
          </div>
        )}

        {successInfo ? (
          <div className="space-y-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="font-medium">{successInfo.message}</p>
            {successInfo.verificationToken && (
              <Button type="button" onClick={handleQuickVerify} className="w-full">
                Xác thực email ngay (Demo)
              </Button>
            )}
            <Link to="/login" className="block text-center font-semibold text-rose-600">
              Đi tới trang đăng nhập
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="mb-1 block text-sm font-medium text-slate-700">
                Họ và tên
              </label>
              <Input id="reg-name" {...register('fullName')} placeholder="Nguyễn Văn A" />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-slate-700">
                Email
              </label>
              <Input id="reg-email" type="email" {...register('email')} placeholder="name@example.com" />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1 block text-sm font-medium text-slate-700">
                Số điện thoại (tùy chọn)
              </label>
              <Input id="reg-phone" {...register('phone')} placeholder="0901234567" />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu
              </label>
              <Input id="reg-password" type="password" {...register('password')} placeholder="Tối thiểu 8 ký tự" />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-confirm" className="mb-1 block text-sm font-medium text-slate-700">
                Xác nhận mật khẩu
              </label>
              <Input id="reg-confirm" type="password" {...register('confirmPassword')} placeholder="Nhập lại mật khẩu" />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleLoading}>
              {isSubmitting ? 'Đang xử lý...' : 'Đăng ký'}
            </Button>

            <GoogleSignInButton
              text="signup_with"
              onCredential={handleGoogleCredential}
              onError={(msg) => setServerError(msg)}
              disabled={isSubmitting || isGoogleLoading}
            />
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-rose-600 hover:text-rose-700">
            Đăng nhập
          </Link>
        </p>
      </Card>
    </div>
  );
}
