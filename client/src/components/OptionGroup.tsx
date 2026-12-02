import { cn } from '../utils/cn';

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

interface OptionGroupProps<T extends string | number> {
  legend: string;
  hint?: string;
  options: Array<Option<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  columnsClassName?: string;
}

export function OptionGroup<T extends string | number>({
  legend,
  hint,
  options,
  value,
  onChange,
  disabled,
  columnsClassName = 'grid-cols-2 sm:grid-cols-4',
}: OptionGroupProps<T>) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-medium text-zinc-200">{legend}</legend>
      {hint ? <p className="mt-1 text-xs text-faint">{hint}</p> : null}

      <div className={cn('mt-3 grid gap-2', columnsClassName)}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                'rounded-lg border px-3 py-2.5 text-sm transition-colors',
                selected
                  ? 'border-accent/60 bg-accent/10 text-zinc-50'
                  : 'border-line bg-surface-2/40 text-muted hover:border-line hover:bg-surface-2 hover:text-zinc-200',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
