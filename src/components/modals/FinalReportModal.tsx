import { Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { getFinalReport } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import { formatFullDateTime } from '../../utils/format';
import { AiReportView } from '../AiReportView';
import { Modal } from '../Modal';
import { PhotoGrid } from '../PhotoImage';
import { Button, ErrorState, InfoRow, LoadingState, Tag } from '../ui';

interface FinalReportModalProps {
  open: boolean;
  reportId: string;
  onClose: () => void;
}

function ReportSection({
  index,
  title,
  aside,
  children,
}: {
  index: number;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[var(--color-border-subtle)] pt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-[var(--color-text)]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-xs text-[var(--color-primary)]">
            {index}
          </span>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function TextBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="print-avoid-break">
      <p className="mb-1.5 text-xs font-semibold text-[var(--color-text-muted)]">{label}</p>
      <p className="whitespace-pre-wrap rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
        {children}
      </p>
    </div>
  );
}

/** 완료 보고서 (GET /reports/{id}/final-report) — 통합 조회 + 인쇄 */
export function FinalReportModal({ open, reportId, onClose }: FinalReportModalProps) {
  const { data, error, loading, reload } = useAsyncData(
    () => getFinalReport(reportId),
    [reportId],
    open,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      printable
      title="완료 보고서"
      subtitle={
        data ? `${data.id} · 조치 완료 ${formatFullDateTime(data.completed_at)}` : reportId
      }
      maxWidthClassName="max-w-4xl"
      headerActions={
        data && (
          <Button size="sm" variant="primary" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden />
            인쇄 / PDF 저장
          </Button>
        )
      }
    >
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <article className="space-y-6">
          {/* 보고 개요 */}
          <header className="print-avoid-break rounded-2xl bg-[var(--color-primary-soft)] px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--color-primary)]">{data.id}</span>
              <Tag tone="green">완료</Tag>
            </div>
            <p className="mt-1.5 text-lg font-bold text-[var(--color-text)]">
              {data.title || data.ai_report?.content.title || '제목 없는 제보'}
            </p>
            <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
              <InfoRow label="위치">{data.location}</InfoRow>
              <InfoRow label="설비">{data.equipment || '설비 미지정'}</InfoRow>
              <InfoRow label="제보자">{data.submission.reporter.name}</InfoRow>
              <InfoRow label="제보 일시">{formatFullDateTime(data.submission.submitted_at)}</InfoRow>
              <InfoRow label="담당자">{data.assignee?.name || '-'}</InfoRow>
              <InfoRow label="완료 일시">{formatFullDateTime(data.completed_at)}</InfoRow>
            </dl>
          </header>

          <ReportSection index={1} title="작업자 제출 원본">
            <div className="space-y-3">
              <PhotoGrid photos={data.submission.photos} altPrefix="작업자 제출 원본 사진" />
              <TextBlock label="상황 설명">
                {data.submission.description || '작성된 설명이 없습니다.'}
              </TextBlock>
            </div>
          </ReportSection>

          <ReportSection
            index={2}
            title={data.ai_report ? `최종 AI 보고서 · v${data.ai_report.version}` : '최종 AI 보고서'}
            aside={
              data.ai_report && (
                <span className="text-xs text-[var(--color-text-subtle)]">
                  {data.ai_report.source === 'ai'
                    ? 'AI 생성'
                    : `관리자 수정 · ${data.ai_report.created_by?.name ?? '-'}`}{' '}
                  · {formatFullDateTime(data.ai_report.created_at)}
                </span>
              )
            }
          >
            {data.ai_report ? (
              <AiReportView content={data.ai_report.content} />
            ) : (
              <p className="rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] text-[var(--color-text-subtle)]">
                생성된 AI 보고서가 없습니다.
              </p>
            )}
          </ReportSection>

          <ReportSection
            index={3}
            title="추가 제출 내용"
            aside={
              <span className="text-xs text-[var(--color-text-subtle)]">
                {data.info_responses.length}건
              </span>
            }
          >
            {data.info_responses.length === 0 ? (
              <p className="rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] text-[var(--color-text-subtle)]">
                추가로 제출된 내용이 없습니다.
              </p>
            ) : (
              <div className="space-y-4">
                {data.info_responses.map((response, i) => (
                  <div
                    key={response.id}
                    className="space-y-3 rounded-2xl border border-[var(--color-border-subtle)] p-4"
                  >
                    <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                      {i + 1}차 추가 제출 · {response.submitted_by.name} ·{' '}
                      {formatFullDateTime(response.created_at)}
                    </p>
                    <TextBlock label="관리자 요청">{response.info_request.message}</TextBlock>
                    <PhotoGrid
                      photos={response.photos}
                      altPrefix={`${i + 1}차 추가 제출 사진`}
                      emptyLabel="추가 사진 없음"
                    />
                    <TextBlock label="추가 설명">
                      {response.description || '추가 설명 없이 사진만 제출했어요.'}
                    </TextBlock>
                  </div>
                ))}
              </div>
            )}
          </ReportSection>

          <ReportSection
            index={4}
            title="최종 현장 확인 · 조치"
            aside={
              data.action.recorded_by && (
                <span className="text-xs text-[var(--color-text-subtle)]">
                  기록자 · {data.action.recorded_by.name}
                </span>
              )
            }
          >
            <div className="space-y-3">
              <TextBlock label="확인 내용">{data.action.finding || '-'}</TextBlock>
              <TextBlock label="조치 내용">{data.action.action_taken || '-'}</TextBlock>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
                  조치 사진
                </p>
                <PhotoGrid
                  photos={data.action.photos}
                  altPrefix="조치 사진"
                  emptyLabel="첨부된 조치 사진이 없어요"
                />
              </div>
            </div>
          </ReportSection>
        </article>
      )}
    </Modal>
  );
}
