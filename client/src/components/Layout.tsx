import type { ReactNode } from 'react';
import { Ghost } from 'lucide-react';
import { useHealth } from '../hooks/useHealth';
import type { Route } from '../types/routes';
import { ROUTE_PATHS } from '../types/routes';
import { cn } from '../utils/cn';
import { Logo } from './Logo';
import { StatusPill } from './StatusPill';

interface LayoutProps {
  route: Route;
  onNavigate: (route: Route) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ route: Route; label: string }> = [
  { route: 'send', label: 'Send' },
  { route: 'receive', label: 'Receive' },
];

export function Layout({ route, onNavigate, children }: LayoutProps) {
  const health = useHealth();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-base/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo onNavigate={onNavigate} />

          <div className="flex items-center gap-2 sm:gap-3">
            <nav aria-label="Main navigation" className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.route}
                  href={ROUTE_PATHS[item.route]}
                  aria-current={route === item.route ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    onNavigate(item.route);
                  }}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm transition-colors',
                    route === item.route
                      ? 'bg-surface-2 text-zinc-100'
                      : 'text-muted hover:bg-surface/70 hover:text-zinc-200',
                  )}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <span className="mx-0.5 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
            <StatusPill status={health} />
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line-soft">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-200">
              <Ghost size={16} className="text-accent-soft" aria-hidden="true" />
              DeadDrop
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-faint">
              Temporary file transfer. No accounts, no complicated links, no leftovers.
            </p>
          </div>

          <div className="flex flex-col gap-3 md:items-end">
            <nav aria-label="Footer navigation" className="flex gap-5 text-sm text-muted">
              <a
                href={ROUTE_PATHS.send}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate('send');
                }}
                className="transition-colors hover:text-zinc-200"
              >
                Send a file
              </a>
              <a
                href={ROUTE_PATHS.receive}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate('receive');
                }}
                className="transition-colors hover:text-zinc-200"
              >
                Receive a file
              </a>
            </nav>
            <p className="text-xs text-faint">© {new Date().getFullYear()} DeadDrop</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
