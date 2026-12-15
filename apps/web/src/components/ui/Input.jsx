import { cn } from '@/lib/utils.js';

export function Input({ className, hasError = false, ...props }) {
  return (
    <input
      className={cn(
        'flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-100',
        hasError
          ? 'border-red-500 focus-visible:ring-red-500'
          : 'border-slate-300 focus-visible:ring-rose-500',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, hasError = false, ...props }) {
  return (
    <select
      className={cn(
        'flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-100',
        hasError
          ? 'border-red-500 focus-visible:ring-red-500'
          : 'border-slate-300 focus-visible:ring-rose-500',
        className
      )}
      {...props}
    />
  );
}
