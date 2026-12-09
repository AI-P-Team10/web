import type { InfoResponseRef, ReportStatus, TimelineRef } from '../../types/api';
import { AiReportModal } from './AiReportModal';
import { FinalReportModal } from './FinalReportModal';
import { InfoRequestModal } from './InfoRequestModal';
import { InfoResponseModal } from './InfoResponseModal';
import { SubmissionModal } from './SubmissionModal';

export type ReportModalTarget =
  | { kind: 'submission' }
  | { kind: 'ai_report'; version: number }
  | { kind: 'info_request'; id: number }
  | { kind: 'info_response'; id: number }
  | { kind: 'final_report' };

/**
 * 타임라인 ref → 열어야 할 모달.
 * action ref는 완료된 제보면 완료 보고서, 아니면 'action-page'(A05 이동)을 돌려준다.
 */
export function resolveTimelineRef(
  ref: TimelineRef | null,
  status: ReportStatus,
): ReportModalTarget | 'action-page' | null {
  if (!ref) return null;
  switch (ref.kind) {
    case 'submission':
      return { kind: 'submission' };
    case 'ai_report':
      return ref.version != null ? { kind: 'ai_report', version: ref.version } : null;
    case 'info_request':
      return ref.id != null ? { kind: 'info_request', id: ref.id } : null;
    case 'info_response':
      return ref.id != null ? { kind: 'info_response', id: ref.id } : null;
    case 'action':
      return status === 'done' ? { kind: 'final_report' } : 'action-page';
    default:
      return null;
  }
}

interface ReportModalsProps {
  reportId: string;
  target: ReportModalTarget | null;
  onChange: (target: ReportModalTarget | null) => void;
  /** 추가 제출 모달에서 여러 건을 전환할 수 있게 전달 (선택) */
  infoResponses?: InfoResponseRef[];
}

/** 제보 상세 보조 모달을 한 곳에서 관리한다 (A03, A05, A06 공용). */
export function ReportModals({ reportId, target, onChange, infoResponses }: ReportModalsProps) {
  const close = () => onChange(null);
  if (!target) return null;

  switch (target.kind) {
    case 'submission':
      return <SubmissionModal open reportId={reportId} onClose={close} />;
    case 'ai_report':
      return (
        <AiReportModal open reportId={reportId} version={target.version} onClose={close} />
      );
    case 'info_request':
      return (
        <InfoRequestModal
          open
          requestId={target.id}
          onClose={close}
          onShowResponse={(id) => onChange({ kind: 'info_response', id })}
        />
      );
    case 'info_response':
      return (
        <InfoResponseModal
          open
          responseId={target.id}
          onClose={close}
          responseIds={infoResponses}
          onSelectResponse={(id) => onChange({ kind: 'info_response', id })}
        />
      );
    case 'final_report':
      return <FinalReportModal open reportId={reportId} onClose={close} />;
    default:
      return null;
  }
}
