import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone: Tone;
  icon?: 'check' | 'clock' | 'edit' | 'alert' | 'critical' | 'up' | 'down' | 'flat';
}

const TONE_CLASSES: Record<Tone, string> = {
  success:
    'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  warning:
    'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  danger:
    'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
  info: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  neutral:
    'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone, icon }) => {
  const renderIcon = () => {
    switch (icon) {
      case 'check':
        return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
      case 'clock':
        return <Clock className="w-3.5 h-3.5 shrink-0" />;
      case 'edit':
        return <FileEdit className="w-3.5 h-3.5 shrink-0" />;
      case 'alert':
        return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
      case 'critical':
        return <ShieldAlert className="w-3.5 h-3.5 shrink-0" />;
      case 'up':
        return <TrendingUp className="w-3.5 h-3.5 shrink-0" />;
      case 'down':
        return <TrendingDown className="w-3.5 h-3.5 shrink-0" />;
      case 'flat':
        return <Minus className="w-3.5 h-3.5 shrink-0" />;
      default:
        return tone === 'danger' ? <AlertCircle className="w-3.5 h-3.5 shrink-0" /> : null;
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${TONE_CLASSES[tone]}`}
    >
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
};
