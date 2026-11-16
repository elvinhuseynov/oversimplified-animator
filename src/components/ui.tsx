import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

export function IconButton({
  active,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-neutral-300 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-35 ${
        active ? 'bg-white/10 text-white' : ''
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Button({
  variant = 'default',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'danger' | 'ghost' }) {
  const styles = {
    default: 'bg-neutral-800 hover:bg-neutral-700 text-neutral-100 ring-1 ring-white/10',
    primary: 'bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold',
    danger: 'bg-red-900/60 hover:bg-red-800 text-red-100 ring-1 ring-red-500/30',
    ghost: 'hover:bg-white/10 text-neutral-300',
  }[variant];
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors disabled:pointer-events-none disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="border-b border-white/5 px-3 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

/**
 * Numeric field: type a value (commit on Enter/blur) or drag the label to scrub.
 * Scrubbing is wrapped in a gesture so it is a single undo step.
 */
export function NumberField({
  label,
  value,
  onChange,
  step = 1,
  precision = 0,
  min,
  max,
  suffix,
  onScrubStart,
  onScrubEnd,
  testId,
  adornment,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  precision?: number;
  min?: number;
  max?: number;
  suffix?: string;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
  testId?: string;
  adornment?: ReactNode;
}) {
  const [text, setText] = useState<string | null>(null);
  const scrub = useRef<{ x: number; v: number } | null>(null);
  const clampV = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const fmt = (v: number) => (precision > 0 ? v.toFixed(precision) : String(Math.round(v)));
  const commit = () => {
    if (text === null) return;
    const v = Number(text);
    if (Number.isFinite(v)) onChange(clampV(v));
    setText(null);
  };
  return (
    <label className="flex items-center gap-1.5">
      <span
        className="w-14 shrink-0 cursor-ew-resize select-none text-[11px] text-neutral-400 hover:text-amber-300"
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          scrub.current = { x: e.clientX, v: value };
          onScrubStart?.();
        }}
        onPointerMove={(e) => {
          if (!scrub.current) return;
          const dx = e.clientX - scrub.current.x;
          onChange(clampV(Number((scrub.current.v + dx * step).toFixed(Math.max(precision, 0)))));
        }}
        onPointerUp={() => {
          if (scrub.current) onScrubEnd?.();
          scrub.current = null;
        }}
      >
        {label}
      </span>
      <div className="relative flex-1">
        <input
          data-testid={testId}
          className="w-full rounded bg-neutral-900 px-2 py-1 text-xs tabular-nums text-neutral-100 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500/70"
          value={text ?? fmt(value)}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            if (e.key === 'Escape') {
              setText(null);
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
        {suffix && <span className="pointer-events-none absolute right-2 top-1 text-[10px] text-neutral-500">{suffix}</span>}
      </div>
      {adornment}
    </label>
  );
}

export function TextField({ value, onCommit, className = '', testId }: { value: string; onCommit: (v: string) => void; className?: string; testId?: string }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      data-testid={testId}
      className={`rounded bg-neutral-900 px-2 py-1 text-xs text-neutral-100 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500/70 ${className}`}
      value={text ?? value}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (text !== null && text.trim() && text !== value) onCommit(text.trim());
        setText(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setText(null);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  testId,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  testId?: string;
}) {
  return (
    <select
      data-testid={testId}
      className="w-full rounded bg-neutral-900 px-2 py-1 text-xs text-neutral-100 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500/70"
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Diamond keyframe toggle: filled = key at playhead, outlined = animated, faint = static. */
export function KeyToggle({ state, onClick, title, testId }: { state: 'none' | 'animated' | 'key'; onClick: () => void; title: string; testId?: string }) {
  return (
    <button
      type="button"
      title={title}
      data-testid={testId}
      data-state={state}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="grid h-6 w-6 shrink-0 place-items-center rounded hover:bg-white/10"
    >
      <span
        className={`block h-2.5 w-2.5 rotate-45 ${
          state === 'key' ? 'bg-amber-400' : state === 'animated' ? 'border border-amber-400' : 'border border-neutral-600'
        }`}
      />
    </button>
  );
}

export function Dialog({ title, onClose, children, width = 520 }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-[2px]" onPointerDown={onClose}>
      <div
        className="max-h-[90vh] overflow-auto rounded-xl bg-neutral-900 text-neutral-200 shadow-2xl ring-1 ring-white/10"
        style={{ width }}
        onPointerDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <IconButton onClick={onClose} aria-label="Close">
            <X size={16} />
          </IconButton>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
