import { Check, CheckCircle2, Copy, Download, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { TransferCreated } from '../types/transfer';
import type { Route } from '../types/routes';
import { downloadLimitLabel, formatBytes, formatDateTime, formatFileType, formatRelative } from '../utils/format';
import { Alert } from './Alert';

interface UploadSuccessProps {
  transfer: TransferCreated;
  onReset: () => void;
  onNavigate: (route: Route) => void;
}

export function UploadSuccess({ transfer, onReset, onNavigate }: UploadSuccessProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(transfer.code);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopyState('idle'), 2_500);
  }

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
            <CheckCircle2 size={21} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-50">Transfer ready</h2>
            <p className="text-sm text-muted">Your file is stored and waiting for its code.</p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-accent/20 bg-accent/[0.06] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-accent-soft/80">
              Retrieval code
            </p>
            <button
              type="button"
              onClick={() => void copyCode()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-base/50 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-base"
            >
              {copyState === 'copied' ? (
                <Check size={14} className="text-emerald-400" />
              ) : (
                <Copy size={14} />
              )}
              {copyState === 'copied' ? 'Copied' : 'Copy code'}
            </button>
          </div>

          <p className="mt-3 select-all pl-1 font-mono text-4xl font-semibold tracking-[0.3em] text-white sm:text-5xl sm:tracking-[0.35em]">
            {transfer.code}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Share this code privately. Anyone with it can download the file until the limit or
            expiry is reached.
          </p>
          {copyState === 'failed' ? (
            <p className="mt-2 text-xs text-amber-300">
              Copy failed — select the code above and copy it manually.
            </p>
          ) : null}
        </div>

      </div>

      <div className="p-6 sm:p-8">
        <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
          <Detail
            label="File"
            value={transfer.originalName}
            sub={`${formatBytes(transfer.fileSize)} · ${formatFileType(transfer.mimeType)}`}
          />
          <Detail
            label="Expires"
            value={formatDateTime(transfer.expiresAt)}
            sub={formatRelative(transfer.expiresAt)}
          />
          <Detail label="Download limit" value={downloadLimitLabel(transfer.maxDownloads)} />
          <Detail label="Downloads used" value={`${transfer.downloadCount}`} sub="Counted per download" />
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary sm:flex-1" onClick={onReset}>
            <Upload size={17} />
            Send another file
          </button>
          <button
            type="button"
            className="btn btn-secondary sm:flex-1"
            onClick={() => onNavigate('receive')}
          >
            <Download size={17} />
            Receive a file
          </button>
        </div>

        <div className="mt-6">
          <Alert variant="success" title="Keep the code safe">
            DeadDrop does not keep a copy of the code for you. If it is lost, the transfer cannot be
            retrieved.
          </Alert>
        </div>
      </div>
    </div>
  );
}

interface DetailProps {
  label: string;
  value: string;
  sub?: string;
}

function Detail({ label, value, sub }: DetailProps) {
  return (
    <div className="min-w-0 bg-surface p-4">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">{label}</dt>
      <dd className="mt-1.5 truncate text-sm font-medium text-zinc-100" title={value}>
        {value}
      </dd>
      {sub ? <dd className="mt-0.5 truncate text-xs text-faint">{sub}</dd> : null}
    </div>
  );
}
