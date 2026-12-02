import { cn } from '../utils/cn';
import type { ServiceStatus } from '../hooks/useHealth';

const LABELS: Record<ServiceStatus, string> = {
  checking: 'Checking',
  online: 'Service online',
  offline: 'Service offline',
};

const DOT_COLORS: Record<ServiceStatus, string> = {
  checking: 'bg-amber-400',
  online: 'bg-emerald-400',
  offline: 'bg-red-400',
};

export function StatusPill({ status }: { status: ServiceStatus }) {
  return (
    <div
      title={LABELS[status]}
      className="flex items-center gap-2 rounded-full border border-line bg-surface/60 px-2.5 py-1.5 text-[11px] font-medium text-muted sm:px-3"
    >
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        <span
          className={cn(
            'absolute inline-flex h-full w-full rounded-full opacity-40',
            status === 'online' && 'animate-ping',
            DOT_COLORS[status],
          )}
        />
        <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', DOT_COLORS[status])} />
      </span>
      <span className="hidden sm:inline">{LABELS[status]}</span>
      <span className="sr-only sm:hidden">{LABELS[status]}</span>
    </div>
  );
}
