import { getInfoRequest } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { InfoRequestStatus } from '../../types/api';
import { INFO_REQUEST_STATUS_LABEL, formatFullDateTime, formatMonthDayTime } from '../../utils/format';
import { Modal } from '../Modal';
import { Button, ErrorState, InfoRow, LoadingState, Tag } from '../ui';

const STATUS_TONE: Record<InfoRequestStatus, 'blue' | 'green' | 'gray'> = {
  open: 'blue',
  answered: 'green',
  closed: 'gray',
};

interface InfoRequestModalProps {
  open: boolean;
  requestId: number;
  onClose: () => void;
  onShowResponse: (responseId: number) => void;
}

/** 추가 정보 요청 (GET /info-requests/{id}) */
export function InfoRequestModal({ open, requestId, onClose, onShowResponse }: InfoRequestModalProps) {
  const { data, error, loading, reload } = useAsyncData(
    () => getInfoRequest(requestId),
    [requestId],
    open,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="추가 정보 요청"
      subtitle={data ? `${data.report_id} · ${formatMonthDayTime(data.created_at)}` : undefined}
      footer={
        data?.response_id ? (
          <Button block variant="soft" onClick={() => onShowResponse(data.response_id as number)}>
            추가 제출 내용 보기
          </Button>
        ) : undefined
      }
    >
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-4">
          <section>
            <h3 className="mb-2 text-[13px] font-bold text-[var(--color-text)]">요청 내용</h3>
            <p className="whitespace-pre-wrap rounded-[12px] bg-[var(--color-primary-soft)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
              {data.message}
            </p>
          </section>
          <dl className="rounded-[12px] border border-[var(--color-border-subtle)] px-4 py-2">
            <InfoRow label="상태">
              <Tag tone={STATUS_TONE[data.status]}>{INFO_REQUEST_STATUS_LABEL[data.status]}</Tag>
            </InfoRow>
            <InfoRow label="요청자">{data.requested_by.name}</InfoRow>
            <InfoRow label="요청 시각">{formatFullDateTime(data.created_at)}</InfoRow>
            <InfoRow label="답변 시각">
              {data.answered_at ? formatFullDateTime(data.answered_at) : '아직 답변 전'}
            </InfoRow>
          </dl>
          {data.status === 'closed' && !data.response_id && (
            <p className="text-xs text-[var(--color-text-subtle)]">
              조치 완료로 답변 없이 닫힌 요청입니다.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
