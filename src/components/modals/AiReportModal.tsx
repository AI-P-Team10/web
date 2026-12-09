import { getAiReportVersion } from '../../api/endpoints';
import { useAsyncData } from '../../hooks/useAsyncData';
import { formatMonthDayTime } from '../../utils/format';
import { AiReportView } from '../AiReportView';
import { Modal } from '../Modal';
import { ErrorState, LoadingState, Tag } from '../ui';

interface AiReportModalProps {
  open: boolean;
  reportId: string;
  version: number;
  onClose: () => void;
}

/** AI 보고서 · vN (GET /reports/{id}/ai-reports/{version}) */
export function AiReportModal({ open, reportId, version, onClose }: AiReportModalProps) {
  const { data, error, loading, reload } = useAsyncData(
    () => getAiReportVersion(reportId, version),
    [reportId, version],
    open,
  );

  const subtitle = data
    ? [
        data.report_id,
        formatMonthDayTime(data.created_at),
        data.source === 'ai'
          ? `AI 생성${data.model ? ` (${data.model})` : ''}`
          : `관리자 수정 · ${data.created_by?.name ?? '-'}${data.based_on_version ? ` (v${data.based_on_version} 기반)` : ''}`,
      ].join(' · ')
    : reportId;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`AI 보고서 · v${version}`}
      subtitle={subtitle}
      maxWidthClassName="max-w-3xl"
      headerActions={
        data && (
          <Tag tone={data.source === 'ai' ? 'blue' : 'amber'}>
            {data.source === 'ai' ? 'AI 초안' : '관리자 수정본'}
          </Tag>
        )
      }
    >
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && <AiReportView content={data.content} photo={data.photo} showPhoto />}
    </Modal>
  );
}
