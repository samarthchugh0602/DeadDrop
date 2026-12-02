import { AlertCircle, Download, FileText, KeyRound, Loader2, RefreshCw } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../components/Alert';
import { ApiError, downloadUrl, getTransfer } from '../services/api';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  type TransferMetadata,
} from '../types/transfer';
import {
  formatBytes,
  formatDateTime,
  formatFileType,
  formatRelative,
} from '../utils/format';

type LookupState = 'idle' | 'loading' | 'found';

function lookupErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Please try again.';
  }

  switch (error.code) {
    case 'NOT_FOUND':
      return 'No transfer matches that code. Check the code and try again.';
    case 'EXPIRED':
      return 'That transfer has expired and its file has been deleted.';
    case 'INVALID_CODE':
      return 'That is not a valid code. Codes are six characters and exclude 0, O, 1 and I.';
    case 'RATE_LIMITED':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return error.message;
  }
}

export function ReceivePage() {
  const [code, setCode] = useState('');
  const [lookupState, setLookupState] = useState<LookupState>('idle');
  const [transfer, setTransfer] = useState<TransferMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookupState === 'loading') return;

    const normalized = code.trim().toUpperCase();
    if (normalized.length !== CODE_LENGTH) {
      setError('Enter all six characters of the retrieval code.');
      return;
    }
    if ([...normalized].some((char) => !CODE_ALPHABET.includes(char))) {
      setError('That code contains invalid characters. Codes exclude 0, O, 1 and I.');
      return;
    }

    setLookupState('loading');
    setError(null);
    setNotice(null);

    try {
      const result = await getTransfer(normalized);
      setTransfer(result);
      setCode(result.code);
      setLookupState('found');
    } catch (lookupError) {
      setTransfer(null);
      setError(lookupErrorMessage(lookupError));
      setLookupState('idle');
    }
  }

  async function handleDownload() {
    if (!transfer || downloading) return;

    setDownloading(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(downloadUrl(transfer.code));

      if (!response.ok) {
        let body: { error?: { code?: string; message?: string } } | null = null;
        try {
          body = (await response.json()) as { error?: { code?: string; message?: string } };
        } catch {
          /* non-JSON error */
        }
        throw new ApiError(
          response.status,
          body?.error?.code ?? 'INTERNAL',
          body?.error?.message ?? 'The download failed. Please try again.',
        );
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = transfer.originalName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);

      setNotice('Download started.');

      try {
        setTransfer(await getTransfer(transfer.code));
      } catch (refreshError) {
        if (refreshError instanceof ApiError) {
          setTransfer((current) =>
            current
              ? {
                  ...current,
                  downloadCount: current.downloadCount + 1,
                  remainingDownloads:
                    current.remainingDownloads === null
                      ? null
                      : Math.max(0, current.remainingDownloads - 1),
                }
              : current,
          );
          if (refreshError.code === 'EXPIRED' || refreshError.code === 'FILE_MISSING') {
            setNotice('Download started. This transfer is no longer available.');
          }
        }
      }
    } catch (downloadError) {
      setError(
        downloadError instanceof ApiError
          ? downloadError.message
          : 'The download failed. Check your connection and try again.',
      );
    } finally {
      setDownloading(false);
    }
  }

  function reset() {
    setTransfer(null);
    setCode('');
    setError(null);
    setNotice(null);
    setLookupState('idle');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  const limitReached = transfer?.remainingDownloads === 0;

  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:px-8 sm:py-16">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent-soft/70">
          Receive a file
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
          Got a code?
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Enter the six-character retrieval code you were given. We&apos;ll show you what&apos;s
          waiting before anything downloads.
        </p>
      </div>

      <form onSubmit={handleLookup} className="mt-8">
        <label htmlFor="retrieval-code" className="text-sm font-medium text-zinc-200">
          Retrieval code
        </label>
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <KeyRound
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="retrieval-code"
              name="code"
              value={code}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              maxLength={CODE_LENGTH}
              placeholder="ABC234"
              aria-describedby="code-help"
              onChange={(event) =>
                setCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, CODE_LENGTH),
                )
              }
              className="h-14 w-full rounded-xl border border-line bg-surface pl-12 pr-4 font-mono text-xl uppercase tracking-[0.35em] text-zinc-50 outline-none transition-colors placeholder:tracking-[0.35em] placeholder:text-faint/60 focus:border-accent/60 focus:ring-1 focus:ring-accent/30"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary h-14 shrink-0 sm:px-6"
            disabled={lookupState === 'loading' || code.length === 0}
          >
            {lookupState === 'loading' ? (
              <>
                <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                Looking up…
              </>
            ) : (
              'Find file'
            )}
          </button>
        </div>
        <p id="code-help" className="mt-2.5 text-xs text-faint">
          Six characters, case-insensitive. Paste the whole code if you like.
        </p>
      </form>

      {error ? (
        <div className="mt-5">
          <Alert title="Couldn't find that file">{error}</Alert>
        </div>
      ) : null}

      {notice ? (
        <div className="mt-5">
          <Alert variant="success">{notice}</Alert>
        </div>
      ) : null}

      {transfer ? (
        <div className="card mt-6 overflow-hidden">
          <div className="border-b border-line p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Transfer found
              </span>
              <span className="font-mono text-xs tracking-[0.18em] text-faint">
                {transfer.code}
              </span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-accent-soft">
                <FileText size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  className="truncate text-lg font-semibold tracking-tight text-zinc-50"
                  title={transfer.originalName}
                >
                  {transfer.originalName}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {formatBytes(transfer.fileSize)} · {formatFileType(transfer.mimeType)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
              <Detail label="File size" value={formatBytes(transfer.fileSize)} />
              <Detail label="File type" value={formatFileType(transfer.mimeType)} />
              <Detail
                label="Expires"
                value={formatDateTime(transfer.expiresAt)}
                sub={formatRelative(transfer.expiresAt)}
              />
              <Detail
                label="Downloads"
                value={
                  transfer.maxDownloads === null
                    ? 'Unlimited'
                    : `${transfer.remainingDownloads} of ${transfer.maxDownloads} remaining`
                }
                sub={
                  transfer.maxDownloads === null
                    ? 'No download cap'
                    : `${transfer.downloadCount} used`
                }
              />
            </dl>

            <div className="mt-6">
              {limitReached ? (
                <Alert title="Download limit reached">
                  This transfer has used all of its allowed downloads. Ask the sender to upload it
                  again.
                </Alert>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="btn btn-primary w-full"
                >
                  {downloading ? (
                    <>
                      <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                      Preparing download…
                    </>
                  ) : (
                    <>
                      <Download size={17} aria-hidden="true" />
                      Download file
                    </>
                  )}
                </button>
              )}
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-faint">
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              Each download is counted server-side. Only open files from people you trust — DeadDrop
              does not scan uploads for malware.
            </p>
          </div>
        </div>
      ) : null}

      {transfer ? (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-zinc-200"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Look up another code
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Detail({ label, value, sub }: { label: string; value: string; sub?: string }) {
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
