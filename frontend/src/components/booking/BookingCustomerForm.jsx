import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { bookingCustomerInfoSchema } from '@cinema/shared';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Alert } from '@/components/ui/Badge.jsx';

export function BookingCustomerForm({
  defaultValues = { fullName: '', email: '', phone: '' },
  isAuthenticated = false,
  serverError = null,
  serverFieldErrors = null,
  submitting = false,
  onSubmit,
  onBack,
  submitLabel = 'Tiếp tục xem tóm tắt',
}) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookingCustomerInfoSchema),
    defaultValues,
  });

  useEffect(() => {
    if (defaultValues) {
      reset(defaultValues);
    }
  }, [defaultValues.fullName, defaultValues.email, defaultValues.phone, reset]);

  useEffect(() => {
    if (!serverFieldErrors) return;
    for (const [field, messages] of Object.entries(serverFieldErrors)) {
      const normalizedField = field.replace(/^customerInfo\./, '');
      if (['fullName', 'email', 'phone'].includes(normalizedField) && messages?.[0]) {
        setError(normalizedField, { type: 'server', message: messages[0] });
      }
    }
  }, [serverFieldErrors, setError]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {isAuthenticated ? (
        <Alert variant="info">
          Thông tin người đặt được điền sẵn từ tài khoản của bạn. Bạn vẫn có thể điều chỉnh
          trước khi xác nhận.
        </Alert>
      ) : (
        <Alert variant="info">
          Đặt vé không cần tài khoản (Guest Checkout). Vé điện tử và mã đặt chỗ sẽ được gửi
          qua email bạn cung cấp.
        </Alert>
      )}

      {serverError && <Alert variant="error">{serverError}</Alert>}

      <div>
        <label htmlFor="customer-fullName" className="mb-1.5 block text-sm font-medium text-slate-700">
          Họ và tên <span className="text-red-600">*</span>
        </label>
        <Input
          id="customer-fullName"
          type="text"
          autoComplete="name"
          placeholder="Nguyễn Văn An"
          hasError={Boolean(errors.fullName)}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? 'customer-fullName-error' : undefined}
          {...register('fullName')}
        />
        {errors.fullName && (
          <p id="customer-fullName-error" role="alert" className="mt-1 text-xs text-red-600">
            {errors.fullName.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="customer-email" className="mb-1.5 block text-sm font-medium text-slate-700">
          Email nhận vé điện tử <span className="text-red-600">*</span>
        </label>
        <Input
          id="customer-email"
          type="email"
          autoComplete="email"
          placeholder="an.nguyen@example.com"
          hasError={Boolean(errors.email)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'customer-email-error' : undefined}
          {...register('email')}
        />
        {errors.email && (
          <p id="customer-email-error" role="alert" className="mt-1 text-xs text-red-600">
            {errors.email.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="customer-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
          Số điện thoại <span className="text-red-600">*</span>
        </label>
        <Input
          id="customer-phone"
          type="tel"
          autoComplete="tel"
          placeholder="0901234567"
          hasError={Boolean(errors.phone)}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? 'customer-phone-error' : undefined}
          {...register('phone')}
        />
        {errors.phone && (
          <p id="customer-phone-error" role="alert" className="mt-1 text-xs text-red-600">
            {errors.phone.message}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
        {onBack && (
          <Button variant="outline" onClick={onBack} disabled={submitting}>
            Quay lại
          </Button>
        )}
        <Button type="submit" disabled={submitting} className="sm:ml-auto">
          {submitting ? 'Đang xử lý...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
