import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  acknowledgeReport,
  getReportDetail,
  getReportTimeline,
} from '../api/endpoints';
import { PhotoImage } from '../components/PhotoImage';
import { StatusBadge } from '../components/StatusBadge';
import { Timeline } from '../components/Timeline';
import {
  ReportModals,
  resolveTimelineRef,
  type ReportModalTarget,
} from '../components/modals/ReportModals';
import {
  Alert,
  Button,
  Card,
  CardTitle,
  ErrorState,
  LoadingState,
  PageHeader,
  Tag,
} from '../components/ui';
import type { ReportDetail, TimelineItem, TimelineResponse } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { formatMonthDayTime } from '../utils/format';

const AI_POLL_INTERVAL_MS = 4000;

export function ReportDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [ackError, setAckError] = useState<string | null>(null);
  const [modal, setModal] = useState<ReportModalTarget | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const ackAttempted = useRef(new Set<string>());
  const detailRef = useRef<ReportDetail | null>(null);
  detailRef.current = detail;

  const refreshTimeline = useCallback(async () => {
    try {
      const tl = await getReportTimeline(id);
      setTimeline(tl);
      setTimelineError(null);
    } catch (err) {
      setTimelineError(getErrorMessage(err));
    }
  }, [id]);

  // 최초 로드 + 미확인이면 자동 확인(acknowledge)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setModal(null);
    setAckError(null);
    if (detailRef.current && detailRef.current.id !== id) {
      setDetail(null);
      setTimeline(null);
    }

    (async () => {
      try {
        const [d, tl] = await Promise.all([
          getReportDetail(id),
          getReportTimeline(id).catch((err: unknown) => {
            if (!cancelled) setTimelineError(getErrorMessage(err));
            return null;
          }),
        ]);
        if (cancelled) return;
        setDetail(d);
        if (tl) {
          setTimeline(tl);
          setTimelineError(null);
        }
        setLoading(false);

        if (d.status === 'unreviewed' && !ackAttempted.current.has(id)) {
          ackAttempted.current.add(id);
          try {
            await acknowledgeReport(id);
            const [d2, tl2] = await Promise.all([getReportDetail(id), getReportTimeline(id)]);
            if (cancelled) return;
            setDetail(d2);
            setTimeline(tl2);
            setAckError(null);
          } catch (err) {
            if (!cancelled) setAckError(getErrorMessage(err));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  // AI 보고서 생성 중이면 4초마다 상세 폴링
  const aiPending = detail?.ai_status === 'pending';
  useEffect(() => {
    if (!aiPending) return;
    let cancelled = false;
    let timer: number | undefined;

    const tick = async () => {
      try {
        const next = await getReportDetail(id);
        if (cancelled) return;
        const prev = detailRef.current;
        setDetail(next);
        if (prev && (prev.ai_status !== next.ai_status || prev.status !== next.status)) {
          void refreshTimeline();
        }
      } catch {
        // 일시적 오류는 다음 주기에 재시도
      }
      if (!cancelled) timer = window.setTimeout(tick, AI_POLL_INTERVAL_MS);
    };
    timer = window.setTimeout(tick, AI_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id, aiPending, refreshTimeline]);

  const handleTimelineSelect = (item: TimelineItem) => {
    if (!detail) return;
    const target = resolveTimelineRef(item.ref, detail.status);
    if (target === 'action-page') {
      navigate(`/reports/${encodeURIComponent(id)}/action`);
    } else if (target) {
      setModal(target);
    }
  };

  if (loading && !detail) {
    return <LoadingState label="제보 정보를 불러오는 중..." className="py-24" />;
  }

  if (error || !detail) {
    return (
      <div>
        <PageHeader title="제보 상세 · 진행 타임라인" />
        <ErrorState
          message={error ?? '제보를 찾을 수 없습니다.'}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
        <Button variant="soft" className="mt-4" onClick={() => navigate('/reports')}>
          목록으로
        </Button>
      </div>
    );
  }

  const isDone = detail.status === 'done';
  const latestResponse = detail.info_responses[detail.info_responses.length - 1];
  const encodedId = encodeURIComponent(detail.id);

  const aiTimeLabel =
    detail.ai_status === 'pending'
      ? '생성 중...'
      : detail.ai_status === 'failed'
        ? '생성 실패'
        : formatMonthDayTime(detail.times.ai_generated_at);

  return (
    <div>
      <PageHeader
        title="제보 상세 · 진행 타임라인"
        description="사진과 AI 보고서를 비교하고 처리 이력을 확인하세요."
        meta={
          <>
            <span className="text-sm font-bold text-[var(--color-primary)]">{detail.id}</span>
            <StatusBadge status={detail.status} />
            {detail.awaiting_info && <Tag tone="amber">추가정보 대기</Tag>}
            {detail.title && (
              <span className="max-w-[420px] truncate text-sm text-[var(--color-text-secondary)]">
                {detail.title}
              </span>
            )}
          </>
        }
        actions={
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--color-text-muted)] transition hover:text-[var(--color-primary)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            목록으로
          </Link>
        }
      />

      {ackError && (
        <Alert tone="warning" className="mb-4" title="제보 확인 처리에 실패했어요">
          {ackError}
        </Alert>
      )}

      {/* 시각 카드 */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '제보 접수', value: formatMonthDayTime(detail.times.submitted_at) },
          { label: 'AI 보고서 생성', value: aiTimeLabel },
          {
            label: '관리자 확인',
            value: detail.times.acknowledged_at
              ? formatMonthDayTime(detail.times.acknowledged_at)
              : '확인 전',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[var(--color-border-subtle)] bg-white px-4 py-4"
          >
            <p className="text-[13px] font-bold text-[var(--color-text)]">{card.label}</p>
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-xs ${card.value === '생성 실패' ? 'text-[var(--color-danger-text)]' : 'text-[var(--color-text-muted)]'}`}
            >
              {card.value === '생성 중...' && (
                <Loader2 className="h-3 w-3 animate-spin text-[var(--color-primary)]" aria-hidden />
              )}
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {detail.ai_status === 'failed' && (
        <Alert
          tone="error"
          className="mt-4"
          title="AI 보고서 생성에 실패했어요"
          action={
            !isDone && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/reports/${encodedId}/edit`)}
              >
                A04에서 다시 생성하기
              </Button>
            )
          }
        >
          {detail.ai_error || '원인을 알 수 없는 오류가 발생했습니다.'} AI 보고서 없이도 현장 조치와
          완료 처리는 할 수 있어요.
        </Alert>
      )}

      {/* 본문 2컬럼 */}
      <div className="mt-4 grid grid-cols-12 gap-4">
        <Card className="col-span-12 lg:col-span-7 !px-5">
          <CardTitle>진행 타임라인</CardTitle>
          {timelineError && (
            <ErrorState message={timelineError} onRetry={refreshTimeline} className="mb-3" />
          )}
          {timeline ? (
            <Timeline items={timeline.items} onSelect={handleTimelineSelect} />
          ) : (
            !timelineError && <LoadingState />
          )}
        </Card>

        <div className="col-span-12 flex flex-col gap-4 lg:col-span-5">
          {/* 원본 사진 */}
          <button
            type="button"
            onClick={() => setModal({ kind: 'submission' })}
            className="group relative overflow-hidden rounded-2xl text-left"
            aria-label="작업자 제출 원본 사진 및 제출 보고서 보기"
          >
            <PhotoImage
              url={detail.photo?.url}
              alt="작업자 제출 원본 사진"
              placeholderLabel="작업자 제출 원본 사진"
              className="h-[188px] w-full rounded-2xl"
            />
            {detail.photo && (
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/60 to-transparent px-4 pt-8 pb-3 text-xs font-semibold text-white">
                작업자 제출 원본 사진
                <span className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                  제출 보고서 보기 <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                </span>
              </span>
            )}
          </button>

          {/* AI 보고서 */}
          <SideCard
            title={
              detail.latest_ai_report
                ? `생성 당시 AI 보고서 · v${detail.latest_ai_report.version}`
                : '생성 당시 AI 보고서'
            }
            onClick={
              detail.latest_ai_report
                ? () =>
                    setModal({ kind: 'ai_report', version: detail.latest_ai_report!.version })
                : undefined
            }
          >
            {detail.ai_status === 'pending' ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin text-[var(--color-primary)]" aria-hidden />
                AI가 보고서를 작성하고 있어요. 완료되면 자동으로 표시돼요.
              </span>
            ) : detail.latest_ai_report ? (
              detail.latest_ai_report.summary || detail.title || '요약 없음'
            ) : detail.ai_status === 'failed' ? (
              <span className="text-[var(--color-danger-text)]">생성된 AI 보고서가 없어요.</span>
            ) : (
              '생성된 AI 보고서가 없어요.'
            )}
          </SideCard>

          {/* 추가 제출 내용 */}
          <SideCard
            title="추가 제출 내용"
            onClick={
              latestResponse
                ? () => setModal({ kind: 'info_response', id: latestResponse.id })
                : undefined
            }
          >
            {latestResponse ? (
              <>
                작업자가 추가한 사진 및 설명 {detail.info_responses.length}건 · 최근{' '}
                {formatMonthDayTime(latestResponse.created_at)}
              </>
            ) : detail.awaiting_info ? (
              '작업자의 추가 정보 답변을 기다리고 있어요.'
            ) : (
              '아직 추가로 제출된 내용이 없어요.'
            )}
          </SideCard>
        </div>
      </div>

      {/* 하단 버튼 */}
      <div className="mt-4 grid grid-cols-[1fr_1fr_1.15fr] gap-4">
        <Button
          variant="soft"
          size="lg"
          onClick={() => navigate(`/reports/${encodedId}/edit`)}
        >
          보고서 수정
        </Button>
        <Button
          variant="soft"
          size="lg"
          disabled={isDone}
          title={isDone ? '조치가 완료된 제보에는 추가 정보를 요청할 수 없어요' : undefined}
          onClick={() => navigate(`/reports/${encodedId}/edit?focus=info-request`)}
        >
          추가 정보 요청
        </Button>
        {isDone ? (
          <Button size="lg" onClick={() => navigate(`/history/${encodedId}`)}>
            완료 보고서 보기
          </Button>
        ) : (
          <Button size="lg" onClick={() => navigate(`/reports/${encodedId}/action`)}>
            현장 확인 · 조치 기록
          </Button>
        )}
      </div>

      <ReportModals
        reportId={detail.id}
        target={modal}
        onChange={setModal}
        infoResponses={detail.info_responses}
      />
    </div>
  );
}

function SideCard({
  title,
  children,
  onClick,
}: {
  title: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[14px] font-bold text-[var(--color-text)]">{title}</p>
        {onClick && (
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[var(--color-text-subtle)] transition group-hover:text-[var(--color-primary)]"
            aria-hidden
          />
        )}
      </div>
      <div className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
        {children}
      </div>
    </>
  );
  const base =
    'min-h-[72px] w-full rounded-2xl border border-[var(--color-border-subtle)] bg-white px-4 py-4 text-left';
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`group ${base} transition hover:border-[#d6e6fd] hover:bg-[#fbfdff]`}
      >
        {inner}
      </button>
    );
  }
  return <div className={base}>{inner}</div>;
}
