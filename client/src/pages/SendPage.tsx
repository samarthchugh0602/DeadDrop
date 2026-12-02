import { AlertCircle, Loader2, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Alert } from '../components/Alert';
import { FilePicker } from '../components/FilePicker';
import { OptionGroup, type Option } from '../components/OptionGroup';
import { UploadSuccess } from '../components/UploadSuccess';
import { ApiError, uploadTransfer } from '../services/api';
import type { Route } from '../types/routes';
import {
  DOWNLOAD_LIMITS,
  EXPIRATION_OPTIONS,
  MAX_UPLOAD_BYTES,
  type DownloadLimit,
  type TransferCreated,
} from '../types/transfer';
import { formatBytes } from '../utils/format';

interface SendPageProps {
  onNavigate: (route: Route) => void;
}

const DOWNLOAD_OPTIONS: Array<Option<DownloadLimit>> = DOWNLOAD_LIMITS.map((value) => ({
  value,
  label: value === 'unlimited' ? 'Unlimited' : `${value} download${value === 1 ? '' : 's'}`,
}));

const DEFAULT_EXPIRATION_MS = 24 * 60 * 60 * 1000;

export function SendPage({ onNavigate }: SendPageProps) {
  const [file, setFile] = useState<File | null>(null);
  const [expiresIn, setExpiresIn] = useState(24 * 60 * 60 * 1000);
  const [maxDownloads, setMaxDownloads] = useState<DownloadLimit>(1);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TransferCreated | null>(null);

  function selectFile(next: File) {
    if (next.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setError(
        `That file is ${formatBytes(next.size)}. The maximum upload size is ${formatBytes(MAX_UPLOAD_BYTES)}.`,
      );
      return;
    }
    setFile(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || uploading) return;

    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      const transfer = await uploadTransfer(
        { file, expiresIn, maxDownloads },
        (percent) => setProgress(percent),
      );
      setResult(transfer);
      setProgress(100);
    } catch (uploadError) {
      setError(
        uploadError instanceof ApiError
          ? uploadError.message
          : 'The upload failed. Please try again.',
      );
    } finally {
      setUploading(false);
    }
  }

  function reset() {
    setFile(null);
    setResult(null);
    setError(null);
    setProgress(0);
    setExpiresIn(24 * 60 * 60 * 1000);
    setMaxDownloads(1);
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent-soft/70">
          Send a file
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
          Upload. Get a code. Done.
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Choose a file, set its lifespan and download limit, then share the six-character code
          with your recipient.
        </p>
      </div>

      {result ? (
        <div className="mt-8">
          <UploadSuccess transfer={result} onReset={reset} onNavigate={onNavigate} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card mt-8 overflow-hidden">
          <div className="space-y-5 p-6 sm:p-8">
            <FilePicker
              file={file}
              onSelect={selectFile}
              onRemove={() => {
                setFile(null);
                setError(null);
              }}
              disabled={uploading}
            />

            {error ? (
              <Alert title={file ? 'Upload failed' : 'File not accepted'}>{error}</Alert>
            ) : null}
          </div>

          <div className="space-y-6 border-t border-line p-6 sm:p-8">
            <OptionGroup
              legend="Expires after"
              hint={
                expiresIn === DEFAULT_EXPIRATION_MS
                  ? 'Default: 24 hours'
                  : `Available for ${EXPIRATION_OPTIONS.find((option) => option.value === expiresIn)?.label.toLowerCase() ?? 'the selected time'}`
              }
              options={EXPIRATION_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
              value={expiresIn}
              onChange={setExpiresIn}
              disabled={uploading}
            />

            <OptionGroup
              legend="Download limit"
              hint="After the limit is reached, the file is deleted."
              options={DOWNLOAD_OPTIONS}
              value={maxDownloads}
              onChange={setMaxDownloads}
              disabled={uploading}
              columnsClassName="grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
            />
          </div>

          <div className="border-t border-line bg-surface-2/30 p-6 sm:p-8">
            <button type="submit" className="btn btn-primary w-full" disabled={!file || uploading}>
              {uploading ? (
                <>
                  <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                  Uploading… {progress}%
                </>
              ) : (
                <>
                  <Upload size={17} aria-hidden="true" />
                  Upload file
                </>
              )}
            </button>

            {uploading ? (
              <div className="mt-4">
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-surface-2"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  aria-label="Upload progress"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : null}

            <p className="mt-4 flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-faint">
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              Files are deleted automatically when they expire or hit the download limit. No
              account is created.
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
