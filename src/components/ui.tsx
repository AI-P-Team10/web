import { AlertCircle, CheckCircle2, Info, Inbox, Loader2, TriangleAlert } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

// ── 레이아웃 ────────────────────────────────────────────────

interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, meta, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {meta && <div className="mb-2 flex flex-wrap items-center gap-2">{meta}</div>}
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[var(--color-text)]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 text-[13px] text-[var(--color-text-muted)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

interface CardProps {
  className?: string;
  children: ReactNode;
}

export function Card({ className = '', children }: CardProps) {
  return (
    <section
      className={`rounded-[20px] border border-[var(--color-border-subtle)] bg-white p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  children,
  aside,
  className = '',
}: {
  children: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 ${className}`}>
      <h2 className="text-[17px] font-bold text-[var(--color-text)]">{children}</h2>
      {aside}
    </div>
  );
}

// ── 버튼 ────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'soft' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] disabled:bg-[#b5d1fb]',
  soft:
    'bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:bg-[var(--color-primary-soft-hover)] disabled:text-[#9cbff5] disabled:hover:bg-[var(--color-primary-soft)]',
  outline:
    'border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:text-[var(--color-text-subtle)]',
  ghost:
    'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] disabled:text-[var(--color-text-subtle)]',
  danger:
    'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] hover:bg-[#fde3e3] disabled:opacity-60',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-8 rounded-[8px] px-3 text-xs',
  md: 'h-10 rounded-[12px] px-4 text-sm',
  lg: 'h-12 rounded-[12px] px-5 text-sm',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  block = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition disabled:cursor-not-allowed ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

// ── 알림 / 상태 ─────────────────────────────────────────────

type AlertTone = 'error' | 'warning' | 'info' | 'success';

const ALERT_STYLE: Record<AlertTone, { box: string; icon: typeof Info }> = {
  error: {
    box: 'border-[#fbd5d5] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
    icon: AlertCircle,
  },
  warning: {
    box: 'border-[#fde7b0] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
    icon: TriangleAlert,
  },
  info: {
    box: 'border-[#d6e6fd] bg-[var(--color-primary-soft)] text-[var(--color-primary-hover)]',
    icon: Info,
  },
  success: {
    box: 'border-[#c6ecd6] bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
    icon: CheckCircle2,
  },
};

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone = 'error', title, children, action, className = '' }: AlertProps) {
  const { box, icon: Icon } = ALERT_STYLE[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-[12px] border px-4 py-3 text-[13px] ${box} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function LoadingState({
  label = '불러오는 중...',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 py-12 text-sm text-[var(--color-text-muted)] ${className}`}
    >
      <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className = '',
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Alert
      tone="error"
      className={className}
      title="정보를 불러오지 못했어요"
      action={
        onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            다시 시도
          </Button>
        )
      }
    >
      {message}
    </Alert>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl bg-[var(--color-surface-subtle)] px-6 py-10 text-center ${className}`}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--color-text-subtle)]">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden />}
      </div>
      <p className="text-sm font-semibold text-[var(--color-text-secondary)]">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-[var(--color-text-subtle)]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ── 폼 ──────────────────────────────────────────────────────

export const inputClass =
  'w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-subtle)] focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:opacity-70';

export const selectClass = `${inputClass} select-chevron pr-9`;

export function FieldLabel({
  htmlFor,
  children,
  hint,
  required,
}: {
  htmlFor?: string;
  children: ReactNode;
  hint?: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-[var(--color-text)]">
        {children}
        {required && <span className="ml-0.5 text-[var(--color-primary)]">*</span>}
      </label>
      {hint && <span className="text-[11px] text-[var(--color-text-subtle)]">{hint}</span>}
    </div>
  );
}

/** 소프트 블루 정보 박스 (Figma 「수정 이력」·「보고서 생성 안내」) */
export function SoftBox({
  title,
  children,
  className = '',
}: {
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl bg-[var(--color-primary-soft)] px-4 py-3.5 ${className}`}>
      {title && <p className="text-[13px] font-bold text-[var(--color-text)]">{title}</p>}
      {children && (
        <div className={`text-xs text-[var(--color-text-muted)] ${title ? 'mt-1' : ''}`}>
          {children}
        </div>
      )}
    </div>
  );
}

/** 작은 라벨 배지 */
export function Tag({
  children,
  tone = 'gray',
  className = '',
}: {
  children: ReactNode;
  tone?: 'gray' | 'blue' | 'amber' | 'red' | 'green';
  className?: string;
}) {
  const toneClass = {
    gray: 'bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]',
    blue: 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
    amber: 'bg-[var(--status-in-progress-bg)] text-[var(--status-in-progress-text)]',
    red: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
    green: 'bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-2 py-0.5 text-[11px] font-semibold leading-5 ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}

/** 라벨-값 한 줄 */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5 text-[13px]">
      <dt className="w-20 shrink-0 text-[var(--color-text-subtle)]">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-[var(--color-text)]">{children}</dd>
    </div>
  );
}
