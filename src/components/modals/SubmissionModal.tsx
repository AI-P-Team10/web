import { getReportSubmission } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import { formatFullDateTime, formatMonthDayTime } from '../../utils/format';
import { Modal } from '../Modal';
import { PhotoGallery } from '../PhotoImage';
import { ErrorState, InfoRow, LoadingState } from '../ui';

interface SubmissionModalProps {
  open: boolean;
  reportId: string;
  onClose: () => void;
}

/** 작업자 제출 보고서 (GET /reports/{id}/submission) */
export function SubmissionModal({ open, reportId, onClose }: SubmissionModalProps) {
  const { data, error, loading, reload } = useAsyncData(
    () => getReportSubmission(reportId),
    [reportId],
    open,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="작업자 제출 보고서"
      subtitle={data ? `${data.report_id} · ${formatMonthDayTime(data.submitted_at)}` : reportId}
      maxWidthClassName="max-w-3xl"
    >
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-5">
          <PhotoGallery photos={data.photos} altPrefix="작업자 제출 원본 사진" mainClassName="h-80" />
          <dl className="grid gap-x-6 rounded-[12px] border border-[var(--color-border-subtle)] px-4 py-2 sm:grid-cols-2">
            <InfoRow label="위치">{data.location}</InfoRow>
            <InfoRow label="설비">{data.equipment || '설비 미지정'}</InfoRow>
            <InfoRow label="제보자">{data.reporter.name}</InfoRow>
            <InfoRow label="제출 시각">{formatFullDateTime(data.submitted_at)}</InfoRow>
          </dl>
          <section>
            <h3 className="mb-2 text-[13px] font-bold text-[var(--color-text)]">제출 내용</h3>
            <p className="whitespace-pre-wrap rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
              {data.description || '작성된 설명이 없습니다.'}
            </p>
          </section>
        </div>
      )}
    </Modal>
  );
}
