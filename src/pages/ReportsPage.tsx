import { Search } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getReports } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FieldLabel,
  LoadingState,
  PageHeader,
  Tag,
  inputClass,
  selectClass,
} from '../components/ui';
import { useAsyncData } from '../hooks/useAsyncData';
import type { ReportListItem, ReportStatus } from '../types/api';
import {
  REPORT_STATUS_LABEL,
  extractLocationZone,
  formatMonthDayTime,
  formatPlace,
  getDaysAgoKstYmd,
  getTodayKstYmd,
} from '../utils/format';

const PAGE_SIZE = 10;
const STATUSES: ReportStatus[] = ['unreviewed', 'reviewing', 'in_progress', 'done'];

type Period = 'all' | '7d' | '30d' | 'custom';

const PERIOD_LABEL: Record<Period, string> = {
  all: '전체 기간',
  '7d': '최근 7일',
  '30d': '최근 30일',
  custom: '직접 선택',
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

interface ListParams {
  status?: ReportStatus;
  q: string;
  period: Period;
  from: string;
  to: string;
  page: number;
  zone: string;
}

function parseParams(sp: URLSearchParams): ListParams {
  const rawStatus = sp.get('status');
  const status = STATUSES.includes(rawStatus as ReportStatus) ? (rawStatus as ReportStatus) : undefined;
  const from = YMD_RE.test(sp.get('from') ?? '') ? (sp.get('from') as string) : '';
  const to = YMD_RE.test(sp.get('to') ?? '') ? (sp.get('to') as string) : '';
  const rawPeriod = sp.get('period') as Period | null;
  let period: Period;
  if (rawPeriod && rawPeriod in PERIOD_LABEL) period = rawPeriod;
  else period = from || to ? 'custom' : 'all';
  const page = Math.max(1, Number.parseInt(sp.get('page') ?? '1', 10) || 1);
  return { status, q: sp.get('q') ?? '', period, from, to, page, zone: sp.get('zone') ?? '' };
}

function resolveRange(params: ListParams): { from?: string; to?: string } {
  switch (params.period) {
    case '7d':
      return { from: getDaysAgoKstYmd(6), to: getTodayKstYmd() };
    case '30d':
      return { from: getDaysAgoKstYmd(29), to: getTodayKstYmd() };
    case 'custom':
      return { from: params.from || undefined, to: params.to || undefined };
    default:
      return {};
  }
}

function toSearchParams(params: ListParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  if (params.q.trim()) sp.set('q', params.q.trim());
  if (params.period !== 'all') sp.set('period', params.period);
  if (params.period === 'custom') {
    if (params.from) sp.set('from', params.from);
    if (params.to) sp.set('to', params.to);
  }
  if (params.page > 1) sp.set('page', String(params.page));
  if (params.zone) sp.set('zone', params.zone);
  return sp;
}

export function ReportsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const params = useMemo(() => parseParams(new URLSearchParams(paramsKey)), [paramsKey]);
  const range = resolveRange(params);

  // 필터 입력 상태 (조회 버튼을 눌러야 URL에 반영)
  const [qInput, setQInput] = useState(params.q);
  const [statusInput, setStatusInput] = useState<ReportStatus | ''>(params.status ?? '');
  const [periodInput, setPeriodInput] = useState<Period>(params.period);
  const [fromInput, setFromInput] = useState(params.from);
  const [toInput, setToInput] = useState(params.to);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setQInput(params.q);
    setStatusInput(params.status ?? '');
    setPeriodInput(params.period);
    setFromInput(params.from);
    setToInput(params.to);
    setFormError(null);
  }, [params]);

  const invalidRange = Boolean(range.from && range.to && range.from > range.to);

  const { data, error, loading, reload } = useAsyncData(
    () =>
      getReports({
        status: params.status,
        q: params.q,
        from: range.from,
        to: range.to,
        page: params.page,
        size: PAGE_SIZE,
      }),
    [params.status, params.q, range.from, range.to, params.page],
    !invalidRange,
    { keepPreviousData: true },
  );

  const updateParams = (patch: Partial<ListParams>) => {
    setSearchParams(toSearchParams({ ...params, ...patch }));
  };

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // 범위를 벗어난 페이지 보정
  useEffect(() => {
    if (data && data.items.length === 0 && data.total > 0 && params.page > totalPages) {
      updateParams({ page: totalPages });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, params.page, totalPages]);

  const items: ReportListItem[] = data?.items ?? [];
  const zoneCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const zone = extractLocationZone(item.location);
      map.set(zone, (map.get(zone) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  }, [items]);
  const visibleItems = params.zone
    ? items.filter((item) => extractLocationZone(item.location) === params.zone)
    : items;

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (periodInput === 'custom') {
      if (!fromInput && !toInput) {
        setFormError('조회할 시작일 또는 종료일을 선택해 주세요.');
        return;
      }
      if (fromInput && toInput && fromInput > toInput) {
        setFormError('시작일이 종료일보다 늦을 수 없어요.');
        return;
      }
    }
    setFormError(null);
    setSearchParams(
      toSearchParams({
        status: statusInput || undefined,
        q: qInput,
        period: periodInput,
        from: periodInput === 'custom' ? fromInput : '',
        to: periodInput === 'custom' ? toInput : '',
        page: 1,
        zone: '',
      }),
    );
  };

  const onRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigate(`/reports/${encodeURIComponent(id)}`);
    }
  };

  return (
    <div>
      <PageHeader
        title="제보 관리"
        description="위치와 상태, 기간을 기준으로 제보를 조회할 수 있어요."
      />

      <Card className="!px-5 !py-5">
        {/* 필터 */}
        <form
          className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1fr)_120px]"
          onSubmit={handleSubmit}
          role="search"
        >
          <div>
            <FieldLabel htmlFor="filter-q">검색</FieldLabel>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-text-subtle)]"
                aria-hidden
              />
              <input
                id="filter-q"
                type="search"
                className={`${inputClass} pl-9`}
                placeholder="제보 제목 / 위치 / 설비"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="filter-status">처리 상태</FieldLabel>
            <select
              id="filter-status"
              className={selectClass}
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value as ReportStatus | '')}
            >
              <option value="">전체</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {REPORT_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="filter-period">기간</FieldLabel>
            <select
              id="filter-period"
              className={selectClass}
              value={periodInput}
              onChange={(e) => {
                const next = e.target.value as Period;
                setPeriodInput(next);
                if (next === 'custom' && !fromInput && !toInput) {
                  setFromInput(getDaysAgoKstYmd(6));
                  setToInput(getTodayKstYmd());
                }
              }}
            >
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="md" className="!h-[42px]">
            조회
          </Button>

          {periodInput === 'custom' && (
            <div className="flex flex-wrap items-end gap-2 md:col-span-4">
              <div>
                <FieldLabel htmlFor="filter-from">시작일</FieldLabel>
                <input
                  id="filter-from"
                  type="date"
                  className={`${inputClass} w-44`}
                  value={fromInput}
                  max={toInput || undefined}
                  onChange={(e) => setFromInput(e.target.value)}
                />
              </div>
              <span className="pb-3 text-sm text-[var(--color-text-subtle)]">~</span>
              <div>
                <FieldLabel htmlFor="filter-to">종료일</FieldLabel>
                <input
                  id="filter-to"
                  type="date"
                  className={`${inputClass} w-44`}
                  value={toInput}
                  min={fromInput || undefined}
                  onChange={(e) => setToInput(e.target.value)}
                />
              </div>
            </div>
          )}
        </form>

        {formError && (
          <Alert tone="error" className="mt-3">
            {formError}
          </Alert>
        )}
        {invalidRange && !formError && (
          <Alert tone="error" className="mt-3">
            시작일이 종료일보다 늦어요. 기간을 다시 선택해 주세요.
          </Alert>
        )}

        {/* 위치별 제보 */}
        <div className="mt-5">
          <p className="text-[13px] font-bold text-[var(--color-text)]">
            위치별 제보
            <span className="ml-2 text-[11px] font-normal text-[var(--color-text-muted)]">
              표시된 제보 {items.length}건 기준
            </span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="위치별 필터">
            {[['', items.length] as const, ...zoneCounts].map(([zone, count]) => {
              const active = params.zone === zone;
              return (
                <button
                  key={zone || '__all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParams({ zone })}
                  className={`h-8 rounded-[8px] border px-4 text-xs font-bold transition ${active ? 'border-transparent bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'border-[#3b4250] bg-white text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]'}`}
                >
                  {zone ? `${zone} ${count}건` : '전체'}
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-xs font-semibold text-[var(--color-text-secondary)]">
          전체 {total}건
          {params.zone && ` 중 ${params.zone} ${visibleItems.length}건`} · 접수일 최신순
          {loading && data && (
            <span className="ml-2 font-normal text-[var(--color-text-subtle)]">갱신 중...</span>
          )}
        </p>

        {/* 목록 */}
        <div className="mt-3">
          {error && <ErrorState message={error} onRetry={reload} className="mb-3" />}
          {loading && !data ? (
            <LoadingState />
          ) : (
            <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr className="text-left text-xs font-semibold text-[var(--color-text-secondary)]">
                  <th scope="col" className="w-[110px] rounded-l-xl bg-[var(--color-surface-subtle)] px-4 py-3">
                    제보번호
                  </th>
                  <th scope="col" className="w-[110px] bg-[var(--color-surface-subtle)] px-2 py-3">
                    상태
                  </th>
                  <th scope="col" className="bg-[var(--color-surface-subtle)] px-2 py-3">
                    제목
                  </th>
                  <th scope="col" className="w-[170px] bg-[var(--color-surface-subtle)] px-2 py-3">
                    위치 · 설비
                  </th>
                  <th scope="col" className="w-[130px] rounded-r-xl bg-[var(--color-surface-subtle)] px-2 py-3">
                    접수일시
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    role="link"
                    aria-label={`${item.id} ${item.title ?? ''} 상세 보기`}
                    onClick={() => navigate(`/reports/${encodeURIComponent(item.id)}`)}
                    onKeyDown={(e) => onRowKeyDown(e, item.id)}
                    className="cursor-pointer transition hover:bg-[#fafcff] focus-visible:bg-[var(--color-primary-soft)] focus-visible:outline-none"
                  >
                    <td className="border-b border-[var(--color-border-subtle)] px-4 py-[22px] text-[var(--color-text-secondary)]">
                      {item.id}
                    </td>
                    <td className="border-b border-[var(--color-border-subtle)] px-2">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="border-b border-[var(--color-border-subtle)] px-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-bold text-[var(--color-text)]">
                          {item.title || (item.ai_status === 'pending' ? 'AI 보고서 생성 중' : '제목 없음')}
                        </span>
                        {item.awaiting_info && <Tag tone="amber">추가정보 대기</Tag>}
                        {item.ai_status === 'failed' && <Tag tone="red">AI 실패</Tag>}
                      </div>
                    </td>
                    <td
                      className="truncate border-b border-[var(--color-border-subtle)] px-2 text-[var(--color-text-secondary)]"
                      title={`${item.location}${item.equipment ? ` · ${item.equipment}` : ''}`}
                    >
                      {formatPlace(item.location, item.equipment)}
                    </td>
                    <td className="border-b border-[var(--color-border-subtle)] px-2 text-[var(--color-text-secondary)]">
                      {formatMonthDayTime(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data && visibleItems.length === 0 && (
            <EmptyState
              className="mt-3"
              title="조회된 제보가 없어요"
              description={
                params.zone
                  ? '선택한 위치에 해당하는 제보가 이 페이지에 없어요.'
                  : '검색어나 상태, 기간 조건을 바꿔 다시 조회해 보세요.'
              }
            />
          )}
        </div>

        {/* 페이지네이션 */}
        <nav className="mt-5 flex items-center gap-4" aria-label="페이지 이동">
          <Button
            variant="soft"
            className="w-[74px]"
            disabled={params.page <= 1 || loading}
            onClick={() => updateParams({ page: params.page - 1, zone: '' })}
          >
            이전
          </Button>
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]" aria-live="polite">
            {params.page} / {totalPages}
          </span>
          <Button
            variant="soft"
            className="w-[74px]"
            disabled={params.page >= totalPages || loading}
            onClick={() => updateParams({ page: params.page + 1, zone: '' })}
          >
            다음
          </Button>
        </nav>
      </Card>
    </div>
  );
}
