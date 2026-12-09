import { ArrowRight, BellRing } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDashboardDaily, getDashboardSummary, getReports } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import { DailyReportsModal, type DailyModalTarget } from '../components/modals/DailyReportsModal';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import type { DashboardStatusCounts, ReportListItem, ReportStatus } from '../types/api';
import {
  extractLocationZone,
  formatDateCardLabel,
  formatMonthDayTime,
  formatYmdShort,
  getDaysAgoKstYmd,
  getTodayKstYmd,
} from '../utils/format';

const KPI_CARDS: { status: ReportStatus; label: string; caption: string }[] = [
  { status: 'unreviewed', label: '미확인', caption: '관리자 확인 전' },
  { status: 'reviewing', label: '검토 중', caption: '보고서 확인 중' },
  { status: 'in_progress', label: '처리 중', caption: '현장 확인 · 조치 중' },
  { status: 'done', label: '완료', caption: '조치 기록 완료' },
];

const RANKING_SAMPLE_SIZE = 100;

interface RankingResult {
  names: string[];
  count: number;
  entries: { name: string; count: number }[];
}

function rankBy(items: ReportListItem[], keyOf: (item: ReportListItem) => string | null): RankingResult | null {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  const max = Math.max(...counts.values());
  const top = [...counts.entries()].filter(([, c]) => c === max).map(([name]) => name);
  return {
    names: top,
    count: max,
    entries: top.map((name) => ({ name, count: max })),
  };
}

function RankingCard({
  kind,
  ranking,
  loading,
  error,
  onClick,
}: {
  kind: '위치' | '설비';
  ranking: RankingResult | null;
  loading: boolean;
  error: string | null;
  onClick?: () => void;
}) {
  let title = `가장 많이 제보된 ${kind}`;
  let caption: string;
  if (loading) {
    caption = '집계하는 중...';
  } else if (error) {
    caption = '집계 정보를 불러오지 못했어요';
  } else if (!ranking) {
    caption = `최근 7일간 ${kind} 정보가 있는 제보가 없어요`;
  } else if (ranking.names.length === 1) {
    title += ` · ${ranking.names[0]}`;
    caption = `제보 ${ranking.count}건 · 표시된 최근 제보 기준`;
  } else {
    title += ' · 공동 1위';
    caption = ranking.entries.map((e) => `${e.name} ${e.count}건`).join(' · ');
  }

  const body = (
    <>
      <p className="truncate text-[14px] font-bold text-[var(--color-text)]">{title}</p>
      <p className="mt-1.5 truncate text-xs text-[var(--color-text-muted)]">{caption}</p>
    </>
  );

  const className =
    'block w-full rounded-2xl bg-[var(--color-primary-soft)] px-5 py-4 text-left min-h-[76px]';

  if (onClick && ranking && ranking.names.length === 1) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} transition hover:bg-[var(--color-primary-soft-hover)]`}
      >
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [dailyModal, setDailyModal] = useState<DailyModalTarget | null>(null);

  const summary = useAsyncData(() => getDashboardSummary(), []);
  const daily = useAsyncData(() => getDashboardDaily(7), []);

  const rangeFrom = getDaysAgoKstYmd(6);
  const rangeTo = getTodayKstYmd();
  const recentReports = useAsyncData(
    () => getReports({ from: rangeFrom, to: rangeTo, page: 1, size: RANKING_SAMPLE_SIZE }),
    [rangeFrom, rangeTo],
  );

  const zoneRanking = useMemo(
    () => (recentReports.data ? rankBy(recentReports.data.items, (i) => extractLocationZone(i.location)) : null),
    [recentReports.data],
  );
  const equipmentRanking = useMemo(
    () => (recentReports.data ? rankBy(recentReports.data.items, (i) => i.equipment?.trim() || null) : null),
    [recentReports.data],
  );

  const today = getTodayKstYmd();
  const dailyItems = daily.data?.items ?? [];
  const periodLabel =
    dailyItems.length > 0
      ? `${formatYmdShort(dailyItems[0].date)} ~ ${formatYmdShort(dailyItems[dailyItems.length - 1].date)}`
      : '';
  const siteLabel = user?.site ?? undefined;

  const counts: DashboardStatusCounts | undefined = summary.data?.counts;
  const attention = summary.data?.needs_attention;
  const hasAttention = attention && (attention.review_pending > 0 || attention.info_check > 0);

  return (
    <div>
      <PageHeader
        title="현장 제보 현황"
        description="최근 접수된 제보의 진행 상태와 제보가 많은 위치·설비를 살펴보세요."
        actions={
          hasAttention && (
            <div className="flex flex-wrap items-center gap-2" aria-label="확인 필요 항목">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
                <BellRing className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden />
                확인 필요
              </span>
              {attention.review_pending > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('/reports?status=unreviewed')}
                  className="rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary-soft-hover)]"
                >
                  AI 보고서 검토 대기 {attention.review_pending}건
                </button>
              )}
              {attention.info_check > 0 && (
                <span className="rounded-full bg-[var(--status-in-progress-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-in-progress-text)]">
                  추가 정보 확인 {attention.info_check}건
                </span>
              )}
            </div>
          )
        }
      />

      {summary.error && (
        <ErrorState message={summary.error} onRetry={summary.reload} className="mb-4" />
      )}

      {/* 상태 KPI 카드 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {KPI_CARDS.map(({ status, label, caption }) => (
          <button
            key={status}
            type="button"
            onClick={() => navigate(`/reports?status=${status}`)}
            className="rounded-[20px] border border-[var(--color-border-subtle)] bg-white px-5 py-4 text-left transition hover:border-[#d6e6fd] hover:shadow-[0_4px_16px_rgba(49,130,246,0.08)]"
            aria-label={`${label} ${counts ? counts[status] : ''}건 목록 보기`}
          >
            <p className="text-xs font-semibold text-[var(--color-text-secondary)]">{label}</p>
            <p
              className={`mt-1 text-[30px] font-bold leading-tight ${status === 'unreviewed' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text)]'}`}
            >
              {summary.loading && !counts ? (
                <span className="inline-block h-8 w-10 animate-pulse rounded-[6px] bg-[var(--color-surface-muted)] align-middle" />
              ) : (
                (counts?.[status] ?? '-')
              )}
            </p>
            <p className="mt-1.5 text-[11px] text-[var(--color-text-subtle)]">{caption}</p>
          </button>
        ))}
      </div>

      {/* 최근 7일 제보 · 처리 현황 */}
      <Card className="mt-4 !px-5 !py-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[var(--color-text)]">최근 7일 제보 · 처리 현황</h2>
            {periodLabel && (
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">{periodLabel}</p>
            )}
          </div>
          <Button
            variant="soft"
            size="sm"
            className="!h-9 !px-4"
            disabled={dailyItems.length === 0}
            onClick={() => setDailyModal({ mode: 'week', items: dailyItems })}
          >
            7일 전체 보기
          </Button>
        </div>

        {daily.loading && !daily.data && <LoadingState className="!py-8" />}
        {daily.error && <ErrorState message={daily.error} onRetry={daily.reload} />}
        {daily.data && (
          <div className="grid grid-cols-7 gap-2.5">
            {dailyItems.map((item) => {
              const isToday = item.date === today;
              return (
                <button
                  key={item.date}
                  type="button"
                  onClick={() => setDailyModal({ mode: 'day', date: item.date, total: item.total })}
                  className={`group min-w-0 rounded-[12px] px-3 py-3 text-left transition ${isToday ? 'bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft-hover)]' : 'bg-[var(--color-surface-subtle)] hover:bg-[var(--color-surface-muted)]'}`}
                  aria-label={`${formatDateCardLabel(item.date)} 접수 제보 ${item.total}건 보기`}
                >
                  <p
                    className={`truncate text-[11px] font-semibold ${isToday ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'}`}
                  >
                    {formatDateCardLabel(item.date)}
                    {isToday && ' · 오늘'}
                  </p>
                  <p className="mt-2 text-[16px] font-bold text-[var(--color-text)]">
                    제보 {item.total}건
                  </p>
                  <p className="mt-2.5 text-[10px] leading-[15px] text-[var(--color-text-subtle)]">
                    최근 접수 및 처리 현황
                    <br />
                    <span className="group-hover:text-[var(--color-primary)]">제보 상세 보기 →</span>
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* 최근 접수 제보 / 최근 제보가 많은 위치·설비 */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-[17px] font-bold text-[var(--color-text)]">최근 접수 제보</h2>
          {summary.loading && !summary.data && <LoadingState className="!py-8" />}
          {summary.data && summary.data.recent.length === 0 && (
            <EmptyState title="최근 접수된 제보가 없어요" />
          )}
          {summary.data && summary.data.recent.length > 0 && (
            <ul className="space-y-2.5">
              {summary.data.recent.map((report) => (
                <li key={report.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/reports/${encodeURIComponent(report.id)}`)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--color-border-subtle)] bg-white px-4 py-4 text-left transition hover:border-[#d6e6fd] hover:bg-[#fbfdff]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-[var(--color-text)]">
                        {report.title || '제목 생성 중'}
                      </p>
                      <p className="mt-1.5 truncate text-xs text-[var(--color-text-muted)]">
                        {report.location} · {formatMonthDayTime(report.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={report.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-[17px] font-bold text-[var(--color-text)]">
            최근 제보가 많은 위치·설비
          </h2>
          <div className="space-y-2.5">
            <RankingCard
              kind="위치"
              ranking={zoneRanking}
              loading={recentReports.loading}
              error={recentReports.error}
              onClick={() =>
                zoneRanking &&
                navigate(`/reports?${new URLSearchParams({ period: '7d', q: zoneRanking.names[0] })}`)
              }
            />
            <RankingCard
              kind="설비"
              ranking={equipmentRanking}
              loading={recentReports.loading}
              error={recentReports.error}
              onClick={() =>
                equipmentRanking &&
                navigate(`/reports?${new URLSearchParams({ period: '7d', q: equipmentRanking.names[0] })}`)
              }
            />
          </div>
          {recentReports.data && recentReports.data.total > recentReports.data.items.length && (
            <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
              최근 7일 제보 중 최신 {recentReports.data.items.length}건을 기준으로 집계했어요.
            </p>
          )}
          {recentReports.data && recentReports.data.total <= recentReports.data.items.length && (
            <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
              최근 7일 접수 제보 {recentReports.data.total}건 기준
            </p>
          )}
        </section>
      </div>

      <Button
        variant="soft"
        size="lg"
        block
        className="mt-6"
        onClick={() => navigate('/reports')}
      >
        전체 제보 보기
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Button>

      <DailyReportsModal
        target={dailyModal}
        siteLabel={siteLabel}
        onClose={() => setDailyModal(null)}
      />
    </div>
  );
}
