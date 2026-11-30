import React from 'react';

interface ProgressBarProps {
  value: number; // 0 to 100
  label?: string;
  showPercentage?: boolean;
  tone?: 'teal' | 'emerald' | 'amber' | 'red';
  size?: 'sm' | 'md';
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  showPercentage = true,
  tone = 'teal',
  size = 'md',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  const fillColor =
    tone === 'emerald'
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : tone === 'amber'
        ? 'bg-amber-500'
        : tone === 'red'
          ? 'bg-red-600 dark:bg-red-500'
          : 'bg-teal-700 dark:bg-teal-500';

  return (
    <div className="w-full">
      {(label || showPercentage) && (
        <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
          {label ? (
            <span className="text-slate-600 dark:text-slate-400 font-medium truncate">{label}</span>
          ) : (
            <span />
          )}
          {showPercentage && (
            <span className="font-mono-nums text-slate-700 dark:text-slate-300 font-medium shrink-0">
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full overflow-hidden rounded-sm bg-slate-200/80 dark:bg-slate-800 ${
          size === 'sm' ? 'h-1.5' : 'h-2'
        }`}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full transition-all duration-300 ${fillColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
