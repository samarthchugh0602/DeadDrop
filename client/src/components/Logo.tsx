import { Ghost } from 'lucide-react';
import type { Route } from '../types/routes';

interface LogoProps {
  onNavigate: (route: Route) => void;
}

export function Logo({ onNavigate }: LogoProps) {
  return (
    <a
      href="/"
      aria-label="DeadDrop home"
      onClick={(event) => {
        event.preventDefault();
        onNavigate('home');
      }}
      className="group inline-flex items-center gap-2.5"
    >
      <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-accent/25 bg-accent/10 text-accent-soft transition-colors group-hover:border-accent/40 group-hover:bg-accent/15">
        <Ghost size={19} strokeWidth={2} />
      </span>
      <span className="flex items-baseline gap-2">
        <span className="text-[17px] font-semibold tracking-tight text-zinc-50">DeadDrop</span>
        <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-[0.14em] text-muted">
          BETA
        </span>
      </span>
    </a>
  );
}
