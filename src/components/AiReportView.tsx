import { CheckSquare, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AiReportContent, HazardCategory, PhotoRef, RiskLevel } from '../types/api';
import {
  CERTAINTY_LABEL,
  EVIDENCE_SOURCE_LABEL,
  HAZARD_CATEGORY_LABEL,
  RISK_LEVEL_LABEL,
  computeRiskLevel,
} from '../utils/format';
import { PhotoImage } from './PhotoImage';
import { Tag } from './ui';

const RISK_TONE: Record<RiskLevel, 'red' | 'amber' | 'green'> = {
  high: 'red',
  medium: 'amber',
  low: 'green',
};

const HAZARD_ORDER: HazardCategory[] = ['machine', 'media', 'man', 'management'];

export function RiskLevelBadge({ level }: { level: RiskLevel }) {
  return <Tag tone={RISK_TONE[level]}>위험성 {RISK_LEVEL_LABEL[level]}</Tag>;
}

export function PhotoMismatchWarning() {
  return (
    <div className="flex items-start gap-2.5 rounded-[12px] border border-[#fde7b0] bg-[var(--color-warning-bg)] px-4 py-3 text-[13px] text-[var(--color-warning-text)]">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">사진과 작업자 설명이 다를 수 있어요</p>
        <p className="mt-0.5 text-xs opacity-90">
          AI가 사진에서 설명한 상황을 확인하지 못했습니다. 현장에서 직접 확인하거나 사진을 다시
          요청해 주세요.
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="print-avoid-break">
      <h3 className="mb-2 text-[13px] font-bold text-[var(--color-text)]">{title}</h3>
      {children}
    </section>
  );
}

function Box({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
      {children}
    </div>
  );
}

interface AiReportViewProps {
  content: AiReportContent;
  photo?: PhotoRef | null;
  showPhoto?: boolean;
}

/** AI 보고서 본문 (「현장 유해·위험요인 보고서」 양식 순서) */
export function AiReportView({ content, photo, showPhoto = false }: AiReportViewProps) {
  const level = content.risk.level ?? computeRiskLevel(content.risk.likelihood, content.risk.severity);
  const hazards = [...content.hazards].sort(
    (a, b) => HAZARD_ORDER.indexOf(a.category) - HAZARD_ORDER.indexOf(b.category),
  );

  return (
    <div className="space-y-5">
      {!content.photo_matches && <PhotoMismatchWarning />}

      <Section title="제보 요약">
        <div className="rounded-[12px] border border-[var(--color-border-subtle)] px-4 py-3.5">
          <p className="text-[15px] font-bold text-[var(--color-text)]">{content.title}</p>
          <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
            {content.report_summary}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Tag tone="blue">예상 사고 유형 · {content.accident_type}</Tag>
            <RiskLevelBadge level={level} />
          </div>
        </div>
      </Section>

      <div className={showPhoto ? 'grid gap-4 sm:grid-cols-[200px_1fr]' : ''}>
        {showPhoto && (
          <PhotoImage
            url={photo?.url}
            alt="대표 사진"
            placeholderLabel="대표 사진 없음"
            className="h-40 w-full rounded-[12px]"
          />
        )}
        <Section title="사진 묘사">
          <Box>{content.photo_summary || '사진 묘사가 없습니다.'}</Box>
        </Section>
      </div>

      <Section title="관찰 내용">
        <ul className="space-y-1.5">
          {content.observations.map((obs, i) => (
            <li
              key={i}
              className="flex flex-wrap items-start gap-2 rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-2.5 text-[13px]"
            >
              <span className="min-w-0 flex-1 text-[var(--color-text-secondary)]">{obs.text}</span>
              <span className="flex shrink-0 gap-1">
                <Tag tone={obs.source === 'photo' ? 'blue' : 'gray'}>
                  {EVIDENCE_SOURCE_LABEL[obs.source]}
                </Tag>
                <Tag tone={obs.certainty === 'confirmed' ? 'green' : 'amber'}>
                  {CERTAINTY_LABEL[obs.certainty]}
                </Tag>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="4M 유해·위험요인">
        <ul className="space-y-1.5">
          {hazards.map((hazard, i) => (
            <li
              key={i}
              className="flex items-start gap-3 rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-2.5 text-[13px]"
            >
              <span className="w-[120px] shrink-0 text-xs font-semibold text-[var(--color-primary)]">
                {HAZARD_CATEGORY_LABEL[hazard.category]}
              </span>
              <span className="min-w-0 flex-1 text-[var(--color-text-secondary)]">
                {hazard.text}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="위험성 판단">
        <div className="rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--color-text-secondary)]">
            <span>
              가능성 <b className="text-[var(--color-text)]">{RISK_LEVEL_LABEL[content.risk.likelihood]}</b>
            </span>
            <span className="text-[var(--color-text-subtle)]">×</span>
            <span>
              중대성 <b className="text-[var(--color-text)]">{RISK_LEVEL_LABEL[content.risk.severity]}</b>
            </span>
            <span className="text-[var(--color-text-subtle)]">→</span>
            <RiskLevelBadge level={level} />
          </div>
          {content.risk.reason && (
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
              {content.risk.reason}
            </p>
          )}
        </div>
      </Section>

      <Section title="즉시 조치 권고">
        {content.immediate_actions.length > 0 ? (
          <ol className="list-decimal space-y-1 rounded-[12px] bg-[var(--color-surface-subtle)] py-3 pr-4 pl-8 text-[13px] text-[var(--color-text-secondary)]">
            {content.immediate_actions.map((action, i) => (
              <li key={i}>{action}</li>
            ))}
          </ol>
        ) : (
          <Box>즉시 필요한 조치가 없습니다.</Box>
        )}
      </Section>

      <Section title="현장 확인 사항">
        <ul className="space-y-1.5">
          {content.check_items.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-[12px] bg-[var(--color-primary-soft)] px-4 py-2.5 text-[13px] text-[var(--color-text-secondary)]"
            >
              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="판단 한계">
        <Box>{content.limitations || '특이사항 없음'}</Box>
      </Section>
    </div>
  );
}
