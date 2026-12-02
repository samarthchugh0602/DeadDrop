import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Route } from '../types/routes';

interface LandingPageProps {
  onNavigate: (route: Route) => void;
}

const STEPS = [
  {
    icon: Upload,
    title: 'Send it',
    body: 'Drop a file, choose how long it should live and how many times it can be downloaded.',
  },
  {
    icon: KeyRound,
    title: 'Share the code',
    body: 'We generate a six-character code. It is the only key to the transfer — no account needed.',
  },
  {
    icon: Download,
    title: 'Then it disappears',
    body: 'The recipient enters the code and downloads the file. Once it expires or hits its limit, it is gone.',
  },
];

const SECURITY_POINTS = [
  {
    icon: Lock,
    title: 'No account, no profile',
    body: 'There is nothing to sign up for and no personal dashboard to maintain. A code is all you need.',
  },
  {
    icon: Trash2,
    title: 'Deleted on schedule',
    body: 'Expired transfers and files are removed from disk, and cleanup also runs on every request.',
  },
  {
    icon: ShieldCheck,
    title: 'Limits enforced by the server',
    body: 'Expiry and download caps are checked server-side, not trusted to the browser.',
  },
  {
    icon: Timer,
    title: 'Private storage',
    body: 'Uploads live outside the public web root under random names. Original filenames are metadata only.',
  },
];

const EXPIRY_CHOICES = [
  { label: '1 hour', note: 'Quick handoffs', icon: Clock },
  { label: '6 hours', note: 'A working session', icon: Clock },
  { label: '24 hours', note: 'The default', icon: Clock },
  { label: '7 days', note: 'A little longer', icon: Clock },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,92,246,0.12),transparent_65%)]"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16 lg:pb-28">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-soft" aria-hidden="true" />
              Temporary file transfer
            </div>

            <h1 className="mt-6 text-[2.7rem] font-semibold leading-[1.03] tracking-[-0.045em] text-zinc-50 sm:text-6xl lg:text-[4.1rem]">
              Files that don&apos;t
              <br />
              <span className="text-accent-soft">stick around.</span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Share files without creating accounts or dealing with complicated links. Send it,
              grab it, gone.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onNavigate('send')}
                className="btn btn-primary sm:px-6"
              >
                <Upload size={18} />
                Send a file
              </button>
              <button
                type="button"
                onClick={() => onNavigate('receive')}
                className="btn btn-secondary sm:px-6"
              >
                <KeyRound size={18} />
                Receive a file
              </button>
            </div>

            <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-faint">
              {['No account required', 'Automatic expiry', 'Download limits'].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check size={13} className="text-accent-soft/80" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <TransferExample />
        </div>
      </section>

      <section className="mx-auto max-w-6xl border-t border-line-soft px-5 py-20 sm:px-8 sm:py-24">
        <div className="max-w-xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent-soft/70">
            How it works
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Three steps. No account.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            DeadDrop is built for the short trip between two people. Nothing lingers.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="group rounded-2xl border border-line bg-surface/60 p-6 transition-colors hover:border-zinc-700"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface-2 text-accent-soft">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs text-faint">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-base font-medium text-zinc-100">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-4 sm:px-8">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="grid lg:grid-cols-[0.85fr_1.15fr]">
            <div className="border-b border-line bg-surface-2/40 p-7 sm:p-9 lg:border-b-0 lg:border-r">
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent-soft">
                <ShieldCheck size={21} aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-50">
                Short-lived by design.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                No permanent library, no public links, no browsing. A transfer exists only for as
                long as you allow it to.
              </p>
              <p className="mt-6 border-t border-line pt-5 text-xs leading-relaxed text-faint">
                Files are stored temporarily on the DeadDrop server. Transfers are not
                end-to-end encrypted — the server can access stored files while they exist.
              </p>
            </div>

            <ul className="divide-y divide-line-soft">
              {SECURITY_POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <li key={point.title} className="flex gap-4 p-6 sm:px-8">
                    <Icon size={18} className="mt-0.5 shrink-0 text-accent-soft/80" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-medium text-zinc-100">{point.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{point.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent-soft/70">
              Expiration
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
              Pick a lifespan.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Every transfer can also be capped at 1, 3, 5 or 10 downloads — or left unlimited.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('send')}
            className="btn btn-secondary shrink-0 self-start sm:self-auto"
          >
            Start a transfer
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EXPIRY_CHOICES.map((choice) => {
            const Icon = choice.icon;
            return (
              <div key={choice.label} className="rounded-xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between">
                  <Icon size={17} className="text-accent-soft/80" aria-hidden="true" />
                  {choice.note === 'The default' ? (
                    <span className="rounded border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-accent-soft">
                      Default
                    </span>
                  ) : null}
                </div>
                <p className="mt-4 text-lg font-medium text-zinc-100">{choice.label}</p>
                <p className="mt-1 text-xs text-faint">{choice.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-surface px-6 py-12 text-center sm:px-12 sm:py-16">
          <div
            className="pointer-events-none absolute inset-x-0 -top-32 h-64 bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.16),transparent_70%)]"
            aria-hidden="true"
          />
          <h2 className="relative text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Send something. Then let it vanish.
          </h2>
          <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            No sign-up, no dashboards, no long-lived links. Just a file, a code, and a deadline.
          </p>
          <div className="relative mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onNavigate('send')}
              className="btn btn-primary sm:px-6"
            >
              <Upload size={18} />
              Send a file
            </button>
            <button
              type="button"
              onClick={() => onNavigate('receive')}
              className="btn btn-secondary sm:px-6"
            >
              I have a code
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function TransferExample() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div
        className="pointer-events-none absolute -inset-8 rounded-[2rem] bg-accent/[0.05] blur-2xl"
        aria-hidden="true"
      />
      <div className="card relative p-5 shadow-2xl shadow-black/40 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-faint">
            Retrieval code
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Active
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-dashed border-line bg-base/60 px-4 py-5">
          <span className="pl-1 font-mono text-2xl font-semibold tracking-[0.3em] text-zinc-50 sm:text-3xl sm:tracking-[0.35em]">
            K7M2QX
          </span>
          <Copy size={17} className="shrink-0 text-faint" aria-hidden="true" />
        </div>

        <div className="mt-5 flex items-center gap-3 rounded-xl border border-line-soft bg-surface-2/40 p-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-accent-soft">
            <FileText size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-200">design-handoff.zip</p>
            <p className="mt-0.5 text-xs text-faint">24.8 MB · ZIP archive</p>
          </div>
        </div>

        <dl className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <dt className="text-faint">Expires</dt>
            <dd className="text-zinc-300">in 23 hours</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-faint">Downloads</dt>
            <dd className="text-zinc-300">1 of 1 remaining</dd>
          </div>
        </dl>

        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-line-soft bg-surface-2/50 p-3">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent-soft/70" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-faint">
            The code is the only key. Share it privately — anyone with it can download.
          </p>
        </div>
      </div>

      <p className="relative mt-4 text-center text-[11px] uppercase tracking-[0.14em] text-faint">
        Example transfer
      </p>
    </div>
  );
}
