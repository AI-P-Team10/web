import { ChevronRight } from 'lucide-react';
import type { TimelineItem } from '../types/api';
import { formatMonthDay, formatTime } from '../utils/format';
import { EmptyState } from './ui';

interface TimelineProps {
  items: TimelineItem[];
  /** ref 가 있는 항목을 클릭했을 때 */
  onSelect?: (item: TimelineItem) => void;
  emptyText?: string;
}

function sortByTime(items: TimelineItem[]): TimelineItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const diff = new Date(a.item.at).getTime() - new Date(b.item.at).getTime();
      return diff !== 0 && !Number.isNaN(diff) ? diff : a.index - b.index;
    })
    .map(({ item }) => item);
}

/** 수직 연결선 + 파란 점 타임라인 (Figma A03 / A06) */
export function Timeline({ items, onSelect, emptyText = '아직 기록된 이력이 없어요' }: TimelineProps) {
  if (items.length === 0) {
    return <EmptyState title={emptyText} />;
  }

  const sorted = sortByTime(items);
  const days = new Set(sorted.map((item) => formatMonthDay(item.at)));
  const multiDay = days.size > 1;

  return (
    <ol className="relative" aria-label="진행 타임라인">
      {sorted.map((item, index) => {
        const clickable = Boolean(item.ref && onSelect);
        const prevDay = index > 0 ? formatMonthDay(sorted[index - 1].at) : null;
        const day = formatMonthDay(item.at);
        const showDay = multiDay && day !== prevDay;
        const isLast = index === sorted.length - 1;

        const content = (
          <>
            <div className="w-[60px] shrink-0 pt-px">
              <p className="text-[13px] font-bold text-[var(--color-primary)]">
                {formatTime(item.at)}
              </p>
              {showDay && (
                <p className="mt-0.5 text-[11px] text-[var(--color-text-subtle)]">{day}</p>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-[var(--color-text)]">{item.title}</p>
              {(item.detail || item.actor) && (
                <p className="mt-1 break-words text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                  {item.detail}
                  {item.detail && item.actor && ' · '}
                  {item.actor && (
                    <span className="text-[var(--color-text-subtle)]">{item.actor.name}</span>
                  )}
                </p>
              )}
            </div>
            {clickable && (
              <span className="no-print mt-0.5 flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--color-text-subtle)] transition group-hover:text-[var(--color-primary)]">
                자세히 보기
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            )}
          </>
        );

        return (
          <li key={`${item.type}-${item.at}-${index}`} className="relative flex pb-2">
            {/* 점 + 연결선 */}
            <div className="relative flex w-5 shrink-0 justify-center">
              <span className="relative z-10 mt-[14px] h-2.5 w-2.5 rounded-full bg-[var(--color-primary)] ring-4 ring-white" />
              {!isLast && (
                <span
                  className="absolute top-[18px] bottom-[-14px] w-px bg-[var(--color-border)]"
                  aria-hidden
                />
              )}
            </div>
            {clickable ? (
              <button
                type="button"
                onClick={() => onSelect?.(item)}
                className="group ml-2 flex min-w-0 flex-1 items-start gap-4 rounded-[12px] px-3 py-2.5 text-left transition hover:bg-[var(--color-primary-soft)] focus-visible:bg-[var(--color-primary-soft)] focus-visible:outline-none"
                aria-label={`${formatTime(item.at)} ${item.title} 자세히 보기`}
              >
                {content}
              </button>
            ) : (
              <div className="ml-2 flex min-w-0 flex-1 items-start gap-4 px-3 py-2.5">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
