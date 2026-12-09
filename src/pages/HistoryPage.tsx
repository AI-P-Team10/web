import { ChevronRight, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getReportDetail, getReportTimeline, getReports } from '../api/endpoints';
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
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  selectClass,
} from '../components/ui';
import { useAsyncData } from '../hooks/useAsyncData';
import type { TimelineItem } from '../types/api';
import { formatMonthDay, formatPlace } from '../utils/format';

const DONE_LIST_SIZE = 50;

export function HistoryPage() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const [modal, setModal] = useState<ReportModalTarget | null>(null);

  const doneList = useAsyncData(
    () => getReports({ status: 'done', page: 1, size: DONE_LIST_SIZE }),
    [],
  );

  // :id 가 없으면 첫 번째 완료 제보 자동 선택
  useEffect(() => {
    if (!routeId && doneList.data && doneList.data.items.length > 0) {
      navigate(`/history/${encodeURIComponent(doneList.data.items[0].id)}`, { replace: true });
    }
  }, [routeId, doneList.data, navigate]);

  const selectedId = routeId ?? '';

  const detail = useAsyncData(() => getReportDetail(selectedId), [selectedId], Boolean(selectedId));
  const timeline = useAsyncData(
    () => getReportTimeline(selectedId),
    [selectedId],
    Boolean(selectedId),
  );

  useEffect(() => {
    setModal(null);
  }, [selectedId]);

  const items = doneList.data?.items ?? [];
  const inList = items.some((item) => item.id === selectedId);
  const d = detail.data;
  const isDone = d?.status === 'done';

  const handleTimelineSelect = (item: TimelineItem) => {
    if (!d) return;
    const target = resolveTimelineRef(item.ref, d.status);
    if (target === 'action-page') {
      navigate(`/reports/${encodeURIComponent(d.id)}/action`);
    } else if (target) {
      setModal(target);
    }
  };

  return (
    <div>
      <PageHeader
        title="처리 이력 · 타임라인"
        description="완료된 제보의 진행 이력과 결과를 조회합니다."
      />

      {/* 완료 제보 선택 */}
      <Card className="mb-4 !px-5 !py-4">
        {doneList.loading && !doneList.data ? (
          <LoadingState className="!py-3" label="완료된 제보를 불러오는 중..." />
        ) : doneList.error ? (
          <ErrorState message={doneList.error} onRetry={doneList.reload} />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="history-select" className="text-[13px] font-bold text-[var(--color-text)]">
              완료 제보
            </label>
            <span className="text-xs text-[var(--color-text-muted)]">
              {doneList.data?.total ?? 0}건
              {doneList.data && doneList.data.total > items.length && ` · 최근 ${items.length}건 표시`}
            </span>
            {items.length > 0 && (
              <select
                id="history-select"
                className={`${selectClass} !w-auto min-w-[320px] flex-1`}
                value={inList ? selectedId : ''}
                onChange={(e) => navigate(`/history/${encodeURIComponent(e.target.value)}`)}
              >
                {!inList && (
                  <option value="" disabled>
                    {selectedId ? `${selectedId} (목록 밖의 제보)` : '제보를 선택하세요'}
                  </option>
                )}
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} · {item.title || '제목 없음'} · {formatMonthDay(item.created_at)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </Card>

      {doneList.data && items.length === 0 && !selectedId ? (
        <EmptyState
          title="아직 완료된 제보가 없어요"
          description="현장 확인 · 조치 기록에서 조치 완료로 저장하면 이곳에서 이력을 볼 수 있어요."
          action={
            <Button variant="soft" onClick={() => navigate('/reports?status=in_progress')}>
              처리 중인 제보 보기
            </Button>
          }
          className="py-16"
        />
      ) : selectedId ? (
        <>
          {d && !isDone && (
            <Alert
              tone="warning"
              className="mb-4"
              title="아직 완료되지 않은 제보예요"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/reports/${encodeURIComponent(d.id)}`)}
                >
                  제보 상세로 이동
                </Button>
              }
            >
              완료 보고서는 조치 완료 후에 볼 수 있어요. 현재까지의 진행 이력만 표시합니다.
            </Alert>
          )}

          {detail.error && (
            <ErrorState message={detail.error} onRetry={detail.reload} className="mb-4" />
          )}

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)]">
            <Card className="min-h-[480px] !px-5">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[var(--color-text)]">
                  {selectedId} · {isDone ? '처리 완료' : '진행 이력'}
                </h2>
                {d && <StatusBadge status={d.status} className="min-w-[60px]" />}
              </div>
              {timeline.loading && !timeline.data && <LoadingState />}
              {timeline.error && <ErrorState message={timeline.error} onRetry={timeline.reload} />}
              {timeline.data && (
                <Timeline items={timeline.data.items} onSelect={handleTimelineSelect} />
              )}
            </Card>

            <div className="flex flex-col gap-3">
              <Card className="!rounded-[16px] !px-4 !py-4">
                <h2 className="text-[14px] font-bold text-[var(--color-text)]">완료 제보 정보</h2>
                {detail.loading && !d ? (
                  <LoadingState className="!py-4" />
                ) : d ? (
                  <div className="mt-2 space-y-1 text-xs text-[var(--color-text-muted)]">
                    <p className="font-semibold text-[var(--color-text-secondary)]">
                      {d.title || '제목 없음'}
                    </p>
                    <p>
                      {d.id} / {formatMonthDay(d.times.submitted_at)}
                    </p>
                    <p>
                      {isDone ? '조치 완료' : '조치 진행 중'} / {d.assignee?.name || '-'}
                    </p>
                    <p>
                      {d.location} / {d.equipment || '-'}
                    </p>
                    <Link
                      to={`/reports/${encodeURIComponent(d.id)}`}
                      className="mt-2 inline-flex items-center gap-0.5 font-semibold text-[var(--color-primary)] hover:underline"
                    >
                      제보 상세 보기 <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </div>
                ) : null}
              </Card>

              <Button
                variant="soft"
                size="lg"
                block
                disabled={!isDone}
                onClick={() => setModal({ kind: 'final_report' })}
              >
                <FileText className="h-4 w-4" aria-hidden />
                완료 보고서 보기
              </Button>
              {d && (
                <p className="px-1 text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
                  {formatPlace(d.location, d.equipment)} 제보의 원본 제출, 최종 AI 보고서, 추가
                  제출, 현장 조치를 한 번에 확인하고 인쇄할 수 있어요.
                </p>
              )}
            </div>
          </div>

          {d && (
            <ReportModals
              reportId={d.id}
              target={modal}
              onChange={setModal}
              infoResponses={d.info_responses}
            />
          )}
        </>
      ) : null}
    </div>
  );
}
