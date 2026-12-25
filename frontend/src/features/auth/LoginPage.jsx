import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import GoogleSignInButton from '@/components/auth/GoogleSignInButton.jsx';

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [serverError, setServerError] = useState(null);
  const [verifyNotice, setVerifyNotice] = useState(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    const verifyToken = searchParams.get('verifyToken');
    if (!verifyToken) return;
    let active = true;
    apiRequest('/auth/verify-email', {
      method: 'POST',
      body: { token: verifyToken },
    })
      .then(() => {
        if (!active) return;
        setVerifyNotice('Xác thực email thành công! Bạn có thể đăng nhập ngay.');
        setSearchParams({}, { replace: true });
      })
      .catch((err) => {
        if (!active) return;
        setServerError(err.message || 'Liên kết xác thực email không hợp lệ hoặc đã hết hạn.');
      });
    return () => {
      active = false;
    };
  }, [searchParams, setSearchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const redirectAfterLogin = (user) => {
    const from = location.state?.from;
    if (from) {
      navigate(from, { replace: true });
    } else if (user.role === 'admin' || user.role === 'manager') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/profile', { replace: true });
    }
  };

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      const data = await login(values);
      redirectAfterLogin(data.user);
    } catch (err) {
      setServerError(err.message || 'Đăng nhập thất bại');
    }
  };

  const handleGoogleCredential = async (credential) => {
    setServerError(null);
    setIsGoogleLoading(true);
    try {
      const data = await loginWithGoogle(credential);
      redirectAfterLogin(data.user);
    } catch (err) {
      setServerError(err.message || 'Đăng nhập Google thất bại');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <LogIn className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Đăng nhập</h1>
          <p className="mt-1 text-sm text-slate-600">
            Đăng nhập để quản lý đặt vé và nhận ưu đãi thành viên
          </p>
        </div>

        {verifyNotice && (
          <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {verifyNotice}
          </div>
        )}

        {serverError && (
          <div role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="mb-1 block text-sm font-medium text-slate-700">
              Email
            </label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-sm font-medium text-slate-700">
              Mật khẩu
            </label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleLoading}>
            {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </Button>
        </form>

        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          onError={(msg) => setServerError(msg)}
          disabled={isSubmitting || isGoogleLoading}
        />

        <p className="mt-6 text-center text-sm text-slate-600">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-rose-600 hover:text-rose-700">
            Đăng ký ngay
          </Link>
        </p>
      </Card>
    </div>
  );
}
