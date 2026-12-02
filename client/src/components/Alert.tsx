import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

interface AlertProps {
  variant?: 'error' | 'success';
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Alert({ variant = 'error', title, children, className }: AlertProps) {
  const Icon = variant === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-4 text-sm',
        variant === 'error'
          ? 'border-red-500/25 bg-red-500/[0.07] text-red-200'
          : 'border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200',
        className,
      )}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className={cn('leading-relaxed', title && 'mt-0.5 opacity-90')}>{children}</div>
      </div>
    </div>
  );
}
