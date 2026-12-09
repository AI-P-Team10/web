import { getInfoResponse } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { InfoResponseDetail } from '../../types/api';
import { formatFullDateTime, formatMonthDayTime } from '../../utils/format';
import { Modal } from '../Modal';
import { PhotoGallery } from '../PhotoImage';
import { ErrorState, InfoRow, LoadingState } from '../ui';

interface InfoResponseModalProps {
  open: boolean;
  responseId: number;
  onClose: () => void;
  /** 여러 건일 때 선택 목록 (선택) */
  responseIds?: { id: number; created_at: string }[];
  onSelectResponse?: (id: number) => void;
}

export function InfoResponseBody({ data }: { data: InfoResponseDetail }) {
  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-2 text-[13px] font-bold text-[var(--color-text)]">관리자 요청</h3>
        <p className="whitespace-pre-wrap rounded-[12px] bg-[var(--color-primary-soft)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
          {data.info_request.message}
        </p>
      </section>
      <PhotoGallery
        photos={data.photos}
        altPrefix="추가 제출 사진"
        emptyLabel="추가 사진 없음"
        mainClassName="h-72"
      />
      <dl className="grid gap-x-6 rounded-[12px] border border-[var(--color-border-subtle)] px-4 py-2 sm:grid-cols-2">
        <InfoRow label="제출자">{data.submitted_by.name}</InfoRow>
        <InfoRow label="제출 시각">{formatFullDateTime(data.created_at)}</InfoRow>
      </dl>
      <section>
        <h3 className="mb-2 text-[13px] font-bold text-[var(--color-text)]">추가 설명</h3>
        <p className="whitespace-pre-wrap rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
          {data.description || '추가 설명 없이 사진만 제출했어요.'}
        </p>
      </section>
    </div>
  );
}

/** 추가 제출 내용 (GET /info-responses/{id}) */
export function InfoResponseModal({
  open,
  responseId,
  onClose,
  responseIds,
  onSelectResponse,
}: InfoResponseModalProps) {
  const { data, error, loading, reload } = useAsyncData(
    () => getInfoResponse(responseId),
    [responseId],
    open,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="추가 제출 내용"
      subtitle={data ? `${data.report_id} · ${formatMonthDayTime(data.created_at)}` : undefined}
      maxWidthClassName="max-w-3xl"
    >
      {responseIds && responseIds.length > 1 && onSelectResponse && (
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="추가 제출 선택">
          {responseIds.map((item, i) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === responseId}
              onClick={() => onSelectResponse(item.id)}
              className={`rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition ${item.id === responseId ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'}`}
            >
              {i + 1}차 · {formatMonthDayTime(item.created_at)}
            </button>
          ))}
        </div>
      )}
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && <InfoResponseBody data={data} />}
    </Modal>
  );
}
