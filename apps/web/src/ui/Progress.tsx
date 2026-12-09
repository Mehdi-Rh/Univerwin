import { cx } from './cx';

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = clamp(value);
  return (
    <div className="flex flex-col gap-1.5 text-[13px]">
      <div className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="tabular-nums">{percent} %</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={cx(
            'h-full rounded-full transition-[width] duration-200 ease-out',
            percent === 100 ? 'bg-emerald-600' : 'bg-indigo-600',
          )}
          style={{ inlineSize: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function ProgressRing({ value, size = 72 }: { value: number; size?: number }) {
  const percent = clamp(value);
  const color = percent === 100 ? 'var(--color-emerald-600)' : 'var(--color-indigo-600)';
  return (
    <div
      role="img"
      aria-label={`${percent} % terminé`}
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{
        inlineSize: size,
        blockSize: size,
        background: `conic-gradient(${color} 0 ${percent}%, var(--color-slate-200) ${percent}% 100%)`,
      }}
    >
      <span
        className="flex items-center justify-center rounded-full bg-white text-[15px] font-bold tabular-nums"
        style={{ inlineSize: size - 16, blockSize: size - 16 }}
      >
        {percent} %
      </span>
    </div>
  );
}
