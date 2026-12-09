import { REPORT_STATUS_LABEL } from '../utils/format';
import type { ReportStatus } from '../types/api';

const STATUS_STYLE: Record<ReportStatus, { bg: string; text: string }> = {
  unreviewed: {
    bg: 'var(--status-unreviewed-bg)',
    text: 'var(--status-unreviewed-text)',
  },
  reviewing: {
    bg: 'var(--status-reviewing-bg)',
    text: 'var(--status-reviewing-text)',
  },
  in_progress: {
    bg: 'var(--status-in-progress-bg)',
    text: 'var(--status-in-progress-text)',
  },
  done: {
    bg: 'var(--status-done-bg)',
    text: 'var(--status-done-text)',
  },
};

interface StatusBadgeProps {
  status: ReportStatus;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const style = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md px-2.5 py-1 text-xs font-semibold leading-none ${className}`}
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {REPORT_STATUS_LABEL[status]}
    </span>
  );
}
