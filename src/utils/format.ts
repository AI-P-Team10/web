import type {
  Certainty,
  EvidenceSource,
  HazardCategory,
  ReportStatus,
  RiskLevel,
} from '../types/api';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  unreviewed: '미확인',
  reviewing: '검토 중',
  in_progress: '처리 중',
  done: '완료',
};

export const HAZARD_CATEGORY_LABEL: Record<HazardCategory, string> = {
  machine: '설비 (Machine)',
  media: '작업환경 (Media)',
  man: '사람 (Man)',
  management: '관리 (Management)',
};

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  high: '높음 (상)',
  medium: '보통 (중)',
  low: '낮음 (하)',
};

export const EVIDENCE_SOURCE_LABEL: Record<EvidenceSource, string> = {
  photo: '사진 근거',
  description: '작업자 설명',
};

export const CERTAINTY_LABEL: Record<Certainty, string> = {
  confirmed: '직접 확인',
  inferred: '추정',
};

/** KST ISO 문자열에서 Date 객체 안전 파싱 */
function parseIso(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** KST 기준 구성 요소 추출 */
function toKstParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  weekday: string;
} {
  const kstMs = date.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  return {
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1,
    day: kst.getUTCDate(),
    hours: kst.getUTCHours(),
    minutes: kst.getUTCMinutes(),
    weekday: WEEKDAYS_KO[kst.getUTCDay()],
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 예: "11.30 10:20" */
export function formatMonthDayTime(iso: string | null | undefined): string {
  const d = parseIso(iso);
  if (!d) return '-';
  const p = toKstParts(d);
  return `${pad2(p.month)}.${pad2(p.day)} ${pad2(p.hours)}:${pad2(p.minutes)}`;
}

/** 예: "10:20" */
export function formatTime(iso: string | null | undefined): string {
  const d = parseIso(iso);
  if (!d) return '--:--';
  const p = toKstParts(d);
  return `${pad2(p.hours)}:${pad2(p.minutes)}`;
}

/** 예: "11.28" */
export function formatMonthDay(iso: string | null | undefined): string {
  const d = parseIso(iso);
  if (!d) return '-';
  const p = toKstParts(d);
  return `${pad2(p.month)}.${pad2(p.day)}`;
}

/** YYYY-MM-DD → "11.24 화" */
export function formatDateCardLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_KO[utc.getUTCDay()];
  return `${pad2(m)}.${pad2(d)} ${weekday}`;
}

/** 오늘 날짜(KST) YYYY-MM-DD */
export function getTodayKstYmd(now = new Date()): string {
  const p = toKstParts(now);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** N일 전 날짜(KST) YYYY-MM-DD */
export function getDaysAgoKstYmd(daysAgo: number, now = new Date()): string {
  const shifted = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return getTodayKstYmd(shifted);
}

/** "A동 / 생산 1구역" → "A동" (위치 필터 칩 그룹핑용) */
export function extractLocationZone(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return '기타';
  const firstSegment = trimmed.split('/')[0]?.trim();
  return firstSegment || trimmed;
}

/** 클라이언트 측 위험성 수준 미리보기 계산 (서버 risk_level 규칙과 동일) */
export function computeRiskLevel(likelihood: RiskLevel, severity: RiskLevel): RiskLevel {
  const scoreMap: Record<RiskLevel, number> = { low: 1, medium: 2, high: 3 };
  const score = scoreMap[likelihood] * scoreMap[severity];
  if (score >= 6) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
}

/** "A동 / 생산 1구역" + "펌프 P-02" → "A동 / 펌프 P-02" (설비가 없으면 위치 전체) */
export function formatPlace(location: string, equipment: string | null | undefined): string {
  if (equipment && equipment.trim()) {
    return `${extractLocationZone(location)} / ${equipment.trim()}`;
  }
  return location;
}

/** 예: "2026.11.30 10:20" */
export function formatFullDateTime(iso: string | null | undefined): string {
  const d = parseIso(iso);
  if (!d) return '-';
  const p = toKstParts(d);
  return `${p.year}.${pad2(p.month)}.${pad2(p.day)} ${pad2(p.hours)}:${pad2(p.minutes)}`;
}

/** ISO → KST 기준 YYYY-MM-DD */
export function toKstYmd(iso: string | null | undefined): string {
  const d = parseIso(iso);
  if (!d) return '';
  return getTodayKstYmd(d);
}

/** YYYY-MM-DD → "11.24" */
export function formatYmdShort(ymd: string): string {
  const [, m, d] = ymd.split('-');
  if (!m || !d) return ymd;
  return `${m}.${d}`;
}

export const AI_STATUS_LABEL: Record<'pending' | 'succeeded' | 'failed', string> = {
  pending: '생성 중',
  succeeded: '생성 완료',
  failed: '생성 실패',
};

export const INFO_REQUEST_STATUS_LABEL: Record<'open' | 'answered' | 'closed', string> = {
  open: '답변 대기',
  answered: '답변 완료',
  closed: '종료',
};
