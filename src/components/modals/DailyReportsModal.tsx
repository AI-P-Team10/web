import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getReports } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { DashboardDailyItem, ReportStatus } from '../../types/api';
import {
  REPORT_STATUS_LABEL,
  formatDateCardLabel,
  formatPlace,
  formatTime,
  formatYmdShort,
} from '../../utils/format';
import { Modal } from '../Modal';
import { StatusBadge } from '../StatusBadge';
import { Button, EmptyState, ErrorState, LoadingState } from '../ui';

const STATUS_ORDER: ReportStatus[] = ['unreviewed', 'reviewing', 'in_progress', 'done'];
const DAY_LIST_SIZE = 50;

export type DailyModalTarget =
  | { mode: 'day'; date: string; total: number }
  | { mode: 'week'; items: DashboardDailyItem[] };

interface DailyReportsModalProps {
  target: DailyModalTarget | null;
  siteLabel?: string;
  onClose: () => void;
}

function buildReportsLink(params: Record<string, string>): string {
  const qs = new URLSearchParams(params);
  return `/reports?${qs.toString()}`;
}

function DayList({ date, onNavigate }: { date: string; onNavigate: (to: string) => void }) {
  const { data, error, loading, reload } = useAsyncData(
    () => getReports({ from: date, to: date, page: 1, size: DAY_LIST_SIZE }),
    [date],
  );

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data || data.items.length === 0) {
    return <EmptyState title="이 날 접수된 제보가 없어요" />;
  }

  return (
    <div>
      <ul className="space-y-2">
        {data.items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onNavigate(`/reports/${encodeURIComponent(item.id)}`)}
              className="group flex w-full items-center gap-3 rounded-[12px] bg-[var(--color-primary-soft)] px-4 py-3 text-left transition hover:bg-[var(--color-primary-soft-hover)]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-[var(--color-text)]">
                  {item.title || '제목 생성 중'}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">
                  {item.id} · {formatPlace(item.location, item.equipment)} · {formatTime(item.created_at)}
                </p>
              </div>
              <StatusBadge status={item.status} />
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--color-text-subtle)] group-hover:text-[var(--color-primary)]"
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
      {data.total > data.items.length && (
        <p className="mt-3 text-xs text-[var(--color-text-subtle)]">
          최근 {data.items.length}건만 표시했어요. 전체 목록은 제보 관리에서 확인하세요.
        </p>
      )}
    </div>
  );
}

/** A01 · 날짜별 접수 제보 / 최근 7일 전체 접수 제보 */
export function DailyReportsModal({ target, siteLabel, onClose }: DailyReportsModalProps) {
  const navigate = useNavigate();
  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  if (!target) return null;

  if (target.mode === 'day') {
    return (
      <Modal
        open
        onClose={onClose}
        title={`${formatDateCardLabel(target.date)} 접수 제보`}
        subtitle={[siteLabel, `접수 ${target.total}건`].filter(Boolean).join(' · ')}
        footer={
          <Button
            block
            variant="soft"
            onClick={() => go(buildReportsLink({ from: target.date, to: target.date, period: 'custom' }))}
          >
            제보 관리에서 보기
          </Button>
        }
      >
        <DayList date={target.date} onNavigate={go} />
      </Modal>
    );
  }

  const items = target.items;
  const from = items[0]?.date ?? '';
  const to = items[items.length - 1]?.date ?? '';
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const totals = STATUS_ORDER.map((status) => ({
    status,
    count: items.reduce((sum, item) => sum + (item.by_status[status] ?? 0), 0),
  }));

  return (
    <Modal
      open
      onClose={onClose}
      title="최근 7일 전체 접수 제보"
      subtitle={[
        siteLabel,
        from && to ? `${formatYmdShort(from)} ~ ${formatYmdShort(to)}` : null,
        `접수 ${total}건`,
      ]
        .filter(Boolean)
        .join(' · ')}
      footer={
        <Button
          block
          variant="soft"
          onClick={() => go(buildReportsLink({ from, to, period: 'custom' }))}
        >
          7일 제보 전체 목록 보기
        </Button>
      }
    >
      <ul className="space-y-2">
        {totals.map(({ status, count }) => (
          <li key={status}>
            <button
              type="button"
              onClick={() => go(buildReportsLink({ status, from, to, period: 'custom' }))}
              className="group flex w-full items-center gap-3 rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-left transition hover:bg-[var(--color-primary-soft)]"
            >
              <StatusBadge status={status} />
              <span className="flex-1 text-[13px] font-bold text-[var(--color-text)]">
                {REPORT_STATUS_LABEL[status]} {count}건
              </span>
              <span className="text-xs text-[var(--color-text-subtle)] group-hover:text-[var(--color-primary)]">
                목록 보기
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--color-text-subtle)] group-hover:text-[var(--color-primary)]"
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-[var(--color-text-subtle)]">
        날짜별 접수 제보의 현재 처리 상태 기준으로 집계했어요.
      </p>
    </Modal>
  );
}
