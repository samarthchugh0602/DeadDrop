import { FileText, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes, formatFileType } from '../utils/format';
import { cn } from '../utils/cn';
import { MAX_UPLOAD_BYTES } from '../types/transfer';

interface FilePickerProps {
  file: File | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  disabled?: boolean;
}

export function FilePicker({ file, onSelect, onRemove, disabled }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(files: FileList | null) {
    const next = files?.[0];
    if (next) onSelect(next);
  }

  if (file) {
    return (
      <div className="rounded-xl border border-line bg-surface-2/40 p-4">
        <div className="flex items-center gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-accent-soft">
            <FileText size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-100" title={file.name}>
              {file.name}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {formatBytes(file.size)} · {formatFileType(file.type || '')}
            </p>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-zinc-200 disabled:opacity-50"
          >
            <X size={17} />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3">
          <span className="text-xs text-faint">Selected file</span>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
            className="text-xs font-medium text-accent-soft transition-colors hover:text-white disabled:opacity-50"
          >
            Choose a different file
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-label="Choose a file to upload"
      onClick={() => {
        if (!disabled) inputRef.current?.click();
      }}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) handleFiles(event.dataTransfer.files);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors',
        dragging
          ? 'border-accent/70 bg-accent/[0.07]'
          : 'border-line bg-surface-2/30 hover:border-zinc-600 hover:bg-surface-2/60',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      <span
        className={cn(
          'grid h-12 w-12 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors',
          dragging && 'border-accent/40 text-accent-soft',
        )}
      >
        <UploadCloud size={22} aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm font-medium text-zinc-200">
        Drop a file here or <span className="text-accent-soft">browse</span>
      </p>
      <p className="mt-1.5 text-xs text-faint">
        Any file type · up to {formatBytes(MAX_UPLOAD_BYTES)}
      </p>

      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}
