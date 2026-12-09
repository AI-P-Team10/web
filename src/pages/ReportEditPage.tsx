import { ChevronDown, ChevronLeft, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  createAiReportRevision,
  createInfoRequest,
  getAiReportVersion,
  getAiReportVersions,
  getReportDetail,
  regenerateAiReport,
} from '../api/endpoints';
import { PhotoMismatchWarning, RiskLevelBadge } from '../components/AiReportView';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import {
  Alert,
  Button,
  Card,
  CardTitle,
  EmptyState,
  ErrorState,
  FieldLabel,
  LoadingState,
  PageHeader,
  SoftBox,
  Tag,
  inputClass,
  selectClass,
} from '../components/ui';
import {
  ACCIDENT_TYPES,
  type AccidentType,
  type AiReportContent,
  type AiReportDetail,
  type AiReportVersionItem,
  type Certainty,
  type EvidenceSource,
  type HazardCategory,
  type ReportDetail,
  type RiskLevel,
} from '../types/api';
import { getErrorMessage } from '../utils/errors';
import {
  AI_STATUS_LABEL,
  CERTAINTY_LABEL,
  EVIDENCE_SOURCE_LABEL,
  HAZARD_CATEGORY_LABEL,
  RISK_LEVEL_LABEL,
  computeRiskLevel,
  formatMonthDayTime,
} from '../utils/format';

const AI_POLL_INTERVAL_MS = 4000;
const TITLE_MAX = 40;
const MESSAGE_MAX = 1000;
const LIMITS = {
  observations: { min: 1, max: 5 },
  check_items: { min: 1, max: 5 },
  hazards: { min: 1, max: 4 },
  immediate_actions: { min: 0, max: 3 },
} as const;

const RISK_LEVELS: RiskLevel[] = ['high', 'medium', 'low'];
const HAZARD_CATEGORIES: HazardCategory[] = ['machine', 'media', 'man', 'management'];
const EVIDENCE_SOURCES: EvidenceSource[] = ['photo', 'description'];
const CERTAINTIES: Certainty[] = ['confirmed', 'inferred'];

// ── 보고서 본문 정규화·검증 ─────────────────────────────────

function cloneContent(content: AiReportContent): AiReportContent {
  return JSON.parse(JSON.stringify(content)) as AiReportContent;
}

/** 전송용 AiReportContent 전체 객체 (risk.level 제외, 문자열 trim) */
function normalizeContent(c: AiReportContent): AiReportContent {
  return {
    photo_summary: c.photo_summary.trim(),
    photo_matches: c.photo_matches,
    title: c.title.trim(),
    report_summary: c.report_summary.trim(),
    accident_type: c.accident_type,
    observations: c.observations.map((o) => ({
      text: o.text.trim(),
      source: o.source,
      certainty: o.certainty,
    })),
    hazards: c.hazards.map((h) => ({ category: h.category, text: h.text.trim() })),
    risk: {
      likelihood: c.risk.likelihood,
      severity: c.risk.severity,
      reason: c.risk.reason.trim(),
    },
    immediate_actions: c.immediate_actions.map((a) => a.trim()).filter(Boolean),
    check_items: c.check_items.map((a) => a.trim()),
    limitations: c.limitations?.trim() ? c.limitations.trim() : null,
  };
}

function validateContent(c: AiReportContent): string[] {
  const errors: string[] = [];
  if (!c.title) errors.push('보고서 제목을 입력해 주세요.');
  if (c.title.length > TITLE_MAX) errors.push(`보고서 제목은 ${TITLE_MAX}자 이내로 입력해 주세요.`);
  if (c.observations.length < 1 || c.observations.some((o) => !o.text)) {
    errors.push('관찰 내용을 1개 이상, 빈칸 없이 입력해 주세요.');
  }
  if (c.check_items.length < 1 || c.check_items.some((i) => !i)) {
    errors.push('현장 확인 사항을 1개 이상, 빈칸 없이 입력해 주세요.');
  }
  if (!c.report_summary) errors.push('상세 항목의 제보 요약을 입력해 주세요.');
  if (c.hazards.length < 1 || c.hazards.some((h) => !h.text)) {
    errors.push('4M 유해·위험요인을 1개 이상, 빈칸 없이 입력해 주세요.');
  }
  if (!c.risk.reason) errors.push('위험성 판단 이유를 입력해 주세요.');
  if (!c.photo_summary) errors.push('사진 묘사를 입력해 주세요.');
  return errors;
}

// ── 작은 편집 컴포넌트 ──────────────────────────────────────

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-[42px] w-9 shrink-0 items-center justify-center rounded-[12px] text-[var(--color-text-subtle)] transition hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-text)] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--color-text-subtle)]"
    >
      {children}
    </button>
  );
}

function AddButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] transition hover:underline disabled:cursor-not-allowed disabled:text-[var(--color-text-subtle)] disabled:no-underline"
    >
      <Plus className="h-3.5 w-3.5" aria-hidden />
      {children}
    </button>
  );
}

function StringListEditor({
  idPrefix,
  label,
  values,
  min,
  max,
  placeholder,
  onChange,
  emptyHint,
}: {
  idPrefix: string;
  label: string;
  values: string[];
  min: number;
  max: number;
  placeholder: string;
  onChange: (values: string[]) => void;
  emptyHint?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={`${idPrefix}-0`} hint={`${values.length}/${max}`}>
        {label}
      </FieldLabel>
      {values.length === 0 && emptyHint && (
        <p className="rounded-[12px] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--color-text-subtle)]">
          {emptyHint}
        </p>
      )}
      <div className="space-y-2">
        {values.map((value, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input
              id={`${idPrefix}-${i}`}
              className={inputClass}
              value={value}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
              onChange={(e) => onChange(values.map((v, j) => (j === i ? e.target.value : v)))}
            />
            <IconButton
              label={`${label} ${i + 1} 삭제`}
              disabled={values.length <= min}
              onClick={() => onChange(values.filter((_, j) => j !== i))}
            >
              <Trash2 className="h-4 w-4" />
            </IconButton>
          </div>
        ))}
      </div>
      <AddButton disabled={values.length >= max} onClick={() => onChange([...values, ''])}>
        {label} 추가
      </AddButton>
    </div>
  );
}

// ── 페이지 ──────────────────────────────────────────────────

export function ReportEditPage() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const focusInfoRequest = searchParams.get('focus') === 'info-request';
  const { showToast } = useToast();

  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [versions, setVersions] = useState<AiReportVersionItem[]>([]);
  const [loaded, setLoaded] = useState<AiReportDetail | null>(null);
  const [form, setForm] = useState<AiReportContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [versionLoading, setVersionLoading] = useState<number | null>(null);
  const [versionError, setVersionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [showDetails, setShowDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveErrors, setSaveErrors] = useState<string[]>([]);

  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  const detailRef = useRef<ReportDetail | null>(null);
  detailRef.current = detail;

  const loadVersion = useCallback(
    async (version: number) => {
      setVersionLoading(version);
      setVersionError(null);
      try {
        const res = await getAiReportVersion(id, version);
        setLoaded(res);
        setForm(cloneContent(res.content));
        setSaveErrors([]);
      } catch (err) {
        setVersionError(getErrorMessage(err));
      } finally {
        setVersionLoading(null);
      }
    },
    [id],
  );

  const refreshVersions = useCallback(async () => {
    const res = await getAiReportVersions(id);
    setVersions(res.items);
    return res.items;
  }, [id]);

  // 최초 로드
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const [d, v] = await Promise.all([getReportDetail(id), getAiReportVersions(id)]);
        if (cancelled) return;
        setDetail(d);
        setVersions(v.items);
        const latest = v.items[v.items.length - 1];
        if (latest) {
          const res = await getAiReportVersion(id, latest.version);
          if (cancelled) return;
          setLoaded(res);
          setForm(cloneContent(res.content));
        } else {
          setLoaded(null);
          setForm(null);
        }
      } catch (err) {
        if (!cancelled) setLoadError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  // ?focus=info-request 진입 시 요청 입력란 포커스
  useEffect(() => {
    if (!loading && detail && focusInfoRequest && messageRef.current) {
      messageRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
      messageRef.current.focus({ preventScroll: true });
    }
  }, [loading, detail, focusInfoRequest]);

  // AI 재생성 중 폴링
  const aiPending = detail?.ai_status === 'pending';
  useEffect(() => {
    if (!aiPending) return;
    let cancelled = false;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const next = await getReportDetail(id);
        if (cancelled) return;
        if (next.ai_status !== 'pending') {
          // setDetail 로 aiPending 이 false 가 되면 이 effect 가 정리되므로,
          // 최신 버전을 먼저 불러온 뒤 상세를 갱신한다.
          if (next.ai_status === 'succeeded') {
            try {
              const items = await refreshVersions();
              const latest = items[items.length - 1];
              if (latest && !cancelled) await loadVersion(latest.version);
            } catch (err) {
              if (!cancelled) setVersionError(getErrorMessage(err));
            }
            if (cancelled) return;
            setDetail(next);
            showToast('AI 보고서를 새로 생성했어요. 최신 버전을 불러왔어요.');
          } else {
            setDetail(next);
            showToast('AI 보고서 생성에 실패했어요.', 'error');
          }
          return;
        }
        setDetail(next);
      } catch {
        // 다음 주기에 재시도
      }
      if (!cancelled) timer = window.setTimeout(tick, AI_POLL_INTERVAL_MS);
    };
    timer = window.setTimeout(tick, AI_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id, aiPending, refreshVersions, loadVersion, showToast]);

  const normalizedForm = useMemo(() => (form ? normalizeContent(form) : null), [form]);
  const isDirty = useMemo(() => {
    if (!normalizedForm || !loaded) return false;
    return JSON.stringify(normalizedForm) !== JSON.stringify(normalizeContent(loaded.content));
  }, [normalizedForm, loaded]);

  // 저장하지 않은 수정 내용 이탈 경고
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  if (loading && !detail) {
    return <LoadingState label="보고서를 불러오는 중..." className="py-24" />;
  }
  if (loadError || !detail) {
    return (
      <div>
        <PageHeader title="보고서 수정 · 추가 정보 요청" />
        <ErrorState
          message={loadError ?? '제보를 찾을 수 없습니다.'}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </div>
    );
  }

  const encodedId = encodeURIComponent(detail.id);
  const isDone = detail.status === 'done';
  const latestVersion = versions[versions.length - 1]?.version ?? null;
  const editDisabledReason = isDone
    ? '조치가 완료된 제보는 보고서를 수정할 수 없어요.'
    : aiPending
      ? 'AI 보고서를 다시 생성하는 중이라 수정할 수 없어요. 완료되면 자동으로 최신 버전을 불러와요.'
      : null;
  const canEdit = Boolean(form && loaded) && !editDisabledReason;
  // 읽기 전용일 때는 상세 항목을 펼쳐서 보여준다 (fieldset 비활성화로 토글 불가)
  const detailsOpen = showDetails || !canEdit;

  const update = (patch: Partial<AiReportContent>) =>
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleSelectVersion = (version: number) => {
    if (loaded?.version === version) return;
    if (isDirty && !window.confirm('저장하지 않은 수정 내용이 사라져요. 다른 버전을 불러올까요?')) {
      return;
    }
    void loadVersion(version);
  };

  const handleSave = async () => {
    if (!form || !loaded || !canEdit) return;
    const content = normalizeContent(form);
    const errors = validateContent(content);
    setSaveErrors(errors);
    if (errors.length > 0) {
      if (errors.some((e) => e.includes('상세 항목') || e.includes('4M') || e.includes('위험성') || e.includes('사진 묘사'))) {
        setShowDetails(true);
      }
      return;
    }
    setSaving(true);
    try {
      const created = await createAiReportRevision(detail.id, loaded.version, { content });
      showToast(`수정사항을 v${created.version}으로 저장했어요.`);
      const [d] = await Promise.all([getReportDetail(detail.id), refreshVersions()]);
      setDetail(d);
      await loadVersion(created.version);
    } catch (err) {
      setSaveErrors([getErrorMessage(err)]);
    } finally {
      setSaving(false);
    }
  };

  const handleSendRequest = async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      setRequestError('작업자에게 요청할 내용을 입력해 주세요.');
      messageRef.current?.focus();
      return;
    }
    if (trimmed.length > MESSAGE_MAX) {
      setRequestError(`요청 내용은 ${MESSAGE_MAX}자 이내로 입력해 주세요.`);
      return;
    }
    setSending(true);
    setRequestError(null);
    try {
      await createInfoRequest(detail.id, { message: trimmed });
      setMessage('');
      showToast(`${detail.reporter.name}님에게 추가 정보를 요청했어요.`);
      setDetail(await getReportDetail(detail.id));
    } catch (err) {
      setRequestError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleRegenerate = async () => {
    const warn = isDirty ? '\n저장하지 않은 수정 내용은 사라져요.' : '';
    if (!window.confirm(`AI 보고서를 다시 생성할까요? 생성에는 몇 분 걸릴 수 있어요.${warn}`)) return;
    setRegenerating(true);
    setRegenError(null);
    try {
      const res = await regenerateAiReport(detail.id);
      setDetail((prev) => (prev ? { ...prev, ai_status: res.ai_status, ai_error: null } : prev));
      showToast('AI 보고서 생성을 시작했어요. 완료되면 자동으로 불러와요.');
    } catch (err) {
      setRegenError(getErrorMessage(err));
    } finally {
      setRegenerating(false);
    }
  };

  const riskPreview = form ? computeRiskLevel(form.risk.likelihood, form.risk.severity) : null;
  const requestDisabledReason = isDone
    ? '조치가 완료된 제보에는 추가 정보를 요청할 수 없어요.'
    : detail.awaiting_info
      ? '이미 작업자의 추가 정보 답변을 기다리고 있습니다.'
      : null;

  return (
    <div>
      <PageHeader
        title="보고서 수정 · 추가 정보 요청"
        description="보고서 내용을 수정하고 필요한 정보를 작업자에게 요청하세요."
        meta={
          <>
            <span className="text-sm font-bold text-[var(--color-primary)]">{detail.id}</span>
            <StatusBadge status={detail.status} />
          </>
        }
        actions={
          <Link
            to={`/reports/${encodedId}`}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--color-text-muted)] transition hover:text-[var(--color-primary)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            상세로 돌아가기
          </Link>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* ── 보고서 편집 ── */}
        <Card className="!px-5">
          <CardTitle
            aside={
              loaded && (
                <span className="text-xs text-[var(--color-text-subtle)]">
                  v{loaded.version} 기준 편집
                  {latestVersion !== null && loaded.version !== latestVersion && ' (이전 버전)'}
                  {isDirty && <span className="ml-1.5 text-[var(--color-primary)]">· 수정됨</span>}
                </span>
              )
            }
          >
            보고서 편집
          </CardTitle>

          {editDisabledReason && (
            <Alert tone={aiPending ? 'info' : 'warning'} className="mb-4">
              {editDisabledReason}
            </Alert>
          )}
          {versionError && (
            <ErrorState
              className="mb-4"
              message={versionError}
              onRetry={latestVersion !== null ? () => void loadVersion(loaded?.version ?? latestVersion) : undefined}
            />
          )}

          {!form || !loaded ? (
            <EmptyState
              title={aiPending ? 'AI가 보고서를 작성하고 있어요' : '아직 AI 보고서가 없어요'}
              description={
                aiPending
                  ? '생성이 끝나면 자동으로 불러와요.'
                  : detail.ai_status === 'failed'
                    ? `생성 실패: ${detail.ai_error ?? '알 수 없는 오류'} · 오른쪽에서 다시 생성할 수 있어요.`
                    : '보고서가 생성되면 이곳에서 수정할 수 있어요.'
              }
              icon={aiPending ? <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" /> : undefined}
            />
          ) : (
            <fieldset disabled={!canEdit || saving} className="min-w-0 space-y-4">
              <legend className="sr-only">AI 보고서 편집</legend>
              {!form.photo_matches && <PhotoMismatchWarning />}

              <div>
                <FieldLabel htmlFor="edit-title" hint={`${form.title.length}/${TITLE_MAX}`} required>
                  보고서 제목
                </FieldLabel>
                <input
                  id="edit-title"
                  className={inputClass}
                  maxLength={TITLE_MAX}
                  value={form.title}
                  onChange={(e) => update({ title: e.target.value })}
                  placeholder="예) 배관 연결부 아래 액체 흔적 제보"
                />
              </div>

              {/* 관찰 내용 */}
              <div>
                <FieldLabel
                  htmlFor="edit-obs-0"
                  hint={`${form.observations.length}/${LIMITS.observations.max}`}
                  required
                >
                  관찰 내용
                </FieldLabel>
                <div className="space-y-2.5">
                  {form.observations.map((obs, i) => (
                    <div key={i} className="rounded-[12px] border border-[var(--color-border-subtle)] p-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`edit-obs-${i}`}
                          className={inputClass}
                          value={obs.text}
                          aria-label={`관찰 내용 ${i + 1}`}
                          placeholder="관찰한 사실 한 가지 (~있음, ~보임)"
                          onChange={(e) =>
                            update({
                              observations: form.observations.map((o, j) =>
                                j === i ? { ...o, text: e.target.value } : o,
                              ),
                            })
                          }
                        />
                        <IconButton
                          label={`관찰 내용 ${i + 1} 삭제`}
                          disabled={form.observations.length <= LIMITS.observations.min}
                          onClick={() =>
                            update({ observations: form.observations.filter((_, j) => j !== i) })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </IconButton>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 pr-10">
                        <select
                          aria-label={`관찰 내용 ${i + 1} 근거`}
                          className={`${selectClass} !w-auto !py-1.5 text-xs`}
                          value={obs.source}
                          onChange={(e) =>
                            update({
                              observations: form.observations.map((o, j) =>
                                j === i ? { ...o, source: e.target.value as EvidenceSource } : o,
                              ),
                            })
                          }
                        >
                          {EVIDENCE_SOURCES.map((s) => (
                            <option key={s} value={s}>
                              근거 · {EVIDENCE_SOURCE_LABEL[s]}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`관찰 내용 ${i + 1} 확실성`}
                          className={`${selectClass} !w-auto !py-1.5 text-xs`}
                          value={obs.certainty}
                          onChange={(e) =>
                            update({
                              observations: form.observations.map((o, j) =>
                                j === i ? { ...o, certainty: e.target.value as Certainty } : o,
                              ),
                            })
                          }
                        >
                          {CERTAINTIES.map((c) => (
                            <option key={c} value={c}>
                              확실성 · {CERTAINTY_LABEL[c]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
                <AddButton
                  disabled={form.observations.length >= LIMITS.observations.max}
                  onClick={() =>
                    update({
                      observations: [
                        ...form.observations,
                        { text: '', source: 'photo', certainty: 'confirmed' },
                      ],
                    })
                  }
                >
                  관찰 내용 추가
                </AddButton>
              </div>

              <StringListEditor
                idPrefix="edit-check"
                label="현장 확인 사항"
                values={form.check_items}
                min={LIMITS.check_items.min}
                max={LIMITS.check_items.max}
                placeholder="관리자가 현장에서 확인할 사항"
                onChange={(check_items) => update({ check_items })}
              />

              {/* 상세 항목 (접기/펼치기) */}
              <div className="rounded-2xl border border-[var(--color-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  aria-expanded={detailsOpen}
                  aria-controls="edit-details"
                  className="flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left transition hover:bg-[var(--color-surface-subtle)]"
                >
                  <span>
                    <span className="block text-[13px] font-bold text-[var(--color-text)]">
                      상세 항목 편집
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[var(--color-text-subtle)]">
                      요약 · 사고유형 · 4M 위험요인 · 위험성 판단 · 즉시 조치 · 판단 한계
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {riskPreview && <RiskLevelBadge level={riskPreview} />}
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--color-text-subtle)] transition ${detailsOpen ? 'rotate-180' : ''}`}
                      aria-hidden
                    />
                  </span>
                </button>

                {detailsOpen && (
                  <div id="edit-details" className="space-y-4 border-t border-[var(--color-border-subtle)] px-4 py-4">
                    <div>
                      <FieldLabel htmlFor="edit-summary" required>
                        제보 요약
                      </FieldLabel>
                      <textarea
                        id="edit-summary"
                        rows={2}
                        className={`${inputClass} resize-y`}
                        value={form.report_summary}
                        placeholder="현상 · 위치 / 설비"
                        onChange={(e) => update({ report_summary: e.target.value })}
                      />
                    </div>

                    <div>
                      <FieldLabel htmlFor="edit-accident">예상 사고 유형</FieldLabel>
                      <select
                        id="edit-accident"
                        className={selectClass}
                        value={form.accident_type}
                        onChange={(e) => update({ accident_type: e.target.value as AccidentType })}
                      >
                        {ACCIDENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* 4M 위험요인 */}
                    <div>
                      <FieldLabel
                        htmlFor="edit-hazard-0"
                        hint={`${form.hazards.length}/${LIMITS.hazards.max}`}
                        required
                      >
                        4M 유해·위험요인
                      </FieldLabel>
                      <div className="space-y-2">
                        {form.hazards.map((hazard, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <select
                              aria-label={`위험요인 ${i + 1} 분류`}
                              className={`${selectClass} !w-[150px] shrink-0`}
                              value={hazard.category}
                              onChange={(e) =>
                                update({
                                  hazards: form.hazards.map((h, j) =>
                                    j === i ? { ...h, category: e.target.value as HazardCategory } : h,
                                  ),
                                })
                              }
                            >
                              {HAZARD_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {HAZARD_CATEGORY_LABEL[c]}
                                </option>
                              ))}
                            </select>
                            <input
                              id={`edit-hazard-${i}`}
                              className={inputClass}
                              aria-label={`위험요인 ${i + 1} 내용`}
                              value={hazard.text}
                              placeholder="무엇이 어떤 사고로 이어질 수 있는지"
                              onChange={(e) =>
                                update({
                                  hazards: form.hazards.map((h, j) =>
                                    j === i ? { ...h, text: e.target.value } : h,
                                  ),
                                })
                              }
                            />
                            <IconButton
                              label={`위험요인 ${i + 1} 삭제`}
                              disabled={form.hazards.length <= LIMITS.hazards.min}
                              onClick={() => update({ hazards: form.hazards.filter((_, j) => j !== i) })}
                            >
                              <Trash2 className="h-4 w-4" />
                            </IconButton>
                          </div>
                        ))}
                      </div>
                      <AddButton
                        disabled={form.hazards.length >= LIMITS.hazards.max}
                        onClick={() =>
                          update({ hazards: [...form.hazards, { category: 'machine', text: '' }] })
                        }
                      >
                        위험요인 추가
                      </AddButton>
                    </div>

                    {/* 위험성 판단 */}
                    <div>
                      <p className="mb-1.5 text-[13px] font-semibold text-[var(--color-text)]">위험성 판단</p>
                      <div className="rounded-[12px] bg-[var(--color-surface-subtle)] p-3">
                        <div className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-2">
                          <div>
                            <label htmlFor="edit-likelihood" className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                              발생 가능성
                            </label>
                            <select
                              id="edit-likelihood"
                              className={`${selectClass} bg-white`}
                              value={form.risk.likelihood}
                              onChange={(e) =>
                                update({ risk: { ...form.risk, likelihood: e.target.value as RiskLevel } })
                              }
                            >
                              {RISK_LEVELS.map((l) => (
                                <option key={l} value={l}>
                                  {RISK_LEVEL_LABEL[l]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <span className="pb-3 text-sm text-[var(--color-text-subtle)]">×</span>
                          <div>
                            <label htmlFor="edit-severity" className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                              중대성
                            </label>
                            <select
                              id="edit-severity"
                              className={`${selectClass} bg-white`}
                              value={form.risk.severity}
                              onChange={(e) =>
                                update({ risk: { ...form.risk, severity: e.target.value as RiskLevel } })
                              }
                            >
                              {RISK_LEVELS.map((l) => (
                                <option key={l} value={l}>
                                  {RISK_LEVEL_LABEL[l]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="pb-2.5">{riskPreview && <RiskLevelBadge level={riskPreview} />}</div>
                        </div>
                        <label htmlFor="edit-risk-reason" className="mt-3 mb-1 block text-[11px] text-[var(--color-text-muted)]">
                          판단 이유 *
                        </label>
                        <textarea
                          id="edit-risk-reason"
                          rows={2}
                          className={`${inputClass} resize-y bg-white`}
                          value={form.risk.reason}
                          onChange={(e) => update({ risk: { ...form.risk, reason: e.target.value } })}
                        />
                        <p className="mt-1.5 text-[11px] text-[var(--color-text-subtle)]">
                          위험성 수준은 저장 시 서버가 가능성 × 중대성으로 다시 계산해요.
                        </p>
                      </div>
                    </div>

                    <StringListEditor
                      idPrefix="edit-immediate"
                      label="즉시 조치 권고"
                      values={form.immediate_actions}
                      min={LIMITS.immediate_actions.min}
                      max={LIMITS.immediate_actions.max}
                      placeholder="관리자 확인 전이라도 즉시 할 조치"
                      emptyHint="즉시 조치 권고가 없어요. 필요하면 추가하세요."
                      onChange={(immediate_actions) => update({ immediate_actions })}
                    />

                    <div>
                      <FieldLabel htmlFor="edit-limitations">판단 한계</FieldLabel>
                      <textarea
                        id="edit-limitations"
                        rows={2}
                        className={`${inputClass} resize-y`}
                        value={form.limitations ?? ''}
                        placeholder="사진·설명만으로 판단할 수 없는 것 (없으면 비워 두세요)"
                        onChange={(e) => update({ limitations: e.target.value })}
                      />
                    </div>

                    <div>
                      <FieldLabel htmlFor="edit-photo-summary" required>
                        사진 묘사
                      </FieldLabel>
                      <textarea
                        id="edit-photo-summary"
                        rows={3}
                        className={`${inputClass} resize-y`}
                        value={form.photo_summary}
                        onChange={(e) => update({ photo_summary: e.target.value })}
                      />
                      <label className="mt-2 flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-primary)]"
                          checked={form.photo_matches}
                          onChange={(e) => update({ photo_matches: e.target.checked })}
                        />
                        사진과 작업자 설명이 일치함
                        {!form.photo_matches && <Tag tone="amber">불일치 경고 표시 중</Tag>}
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
          )}

          {/* 수정 이력 */}
          <SoftBox title="수정 이력" className="mt-4">
            {versions.length === 0 ? (
              <p>관리자가 수정한 내용과 시간을 기록합니다.</p>
            ) : (
              <>
                <p>관리자가 수정한 내용과 시간을 기록합니다. 버전을 누르면 해당 내용을 불러와요.</p>
                <ul className="mt-2.5 space-y-1.5">
                  {versions.map((v) => {
                    const active = loaded?.version === v.version;
                    return (
                      <li key={v.version}>
                        <button
                          type="button"
                          onClick={() => handleSelectVersion(v.version)}
                          disabled={versionLoading !== null}
                          aria-current={active ? 'true' : undefined}
                          className={`flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-xs transition ${active ? 'bg-white text-[var(--color-text)] shadow-[0_1px_0_rgba(0,0,0,0.03)] ring-1 ring-[var(--color-primary)]/30' : 'text-[var(--color-text-secondary)] hover:bg-white/70'}`}
                        >
                          <span className="font-bold text-[var(--color-primary)]">v{v.version}</span>
                          <span className="min-w-0 flex-1 truncate">
                            {v.source === 'ai'
                              ? `AI 초안${v.model ? ` (${v.model})` : ''}`
                              : `관리자 수정 · ${v.created_by?.name ?? '-'}${v.based_on_version ? ` · v${v.based_on_version} 기반` : ''}`}
                          </span>
                          <span className="shrink-0 text-[var(--color-text-subtle)]">
                            {formatMonthDayTime(v.created_at)}
                          </span>
                          {v.version === latestVersion && <Tag tone="blue">최신</Tag>}
                          {versionLoading === v.version && (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </SoftBox>

          {saveErrors.length > 0 && (
            <Alert tone="error" className="mt-4" title="저장할 수 없어요">
              <ul className="list-disc pl-4">
                {saveErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Alert>
          )}

          <Button
            size="lg"
            block
            className="mt-4"
            loading={saving}
            disabled={!canEdit || !isDirty}
            onClick={handleSave}
          >
            수정사항 저장
          </Button>
          {canEdit && !isDirty && (
            <p className="mt-2 text-center text-[11px] text-[var(--color-text-subtle)]">
              내용을 수정하면 새 버전으로 저장할 수 있어요.
            </p>
          )}
        </Card>

        {/* ── 작업자에게 요청 ── */}
        <Card className="!px-5">
          <CardTitle>작업자에게 요청</CardTitle>

          <div className="rounded-2xl border border-[var(--color-border-subtle)] px-4 py-3.5">
            <p className="text-[13px] font-bold text-[var(--color-text)]">요청 대상</p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {detail.reporter.name} / {detail.id}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              {detail.location} / {detail.equipment || '설비 미지정'}
            </p>
          </div>

          <div className="mt-4">
            <FieldLabel htmlFor="info-request-message" hint={`${message.length}/${MESSAGE_MAX}`}>
              요청 내용
            </FieldLabel>
            <textarea
              id="info-request-message"
              ref={messageRef}
              rows={4}
              maxLength={MESSAGE_MAX}
              className={`${inputClass} resize-y`}
              placeholder="예) 연결부와 설비를 식별할 수 있는 사진을 추가해주세요."
              value={message}
              disabled={Boolean(requestDisabledReason) || sending}
              onChange={(e) => {
                setMessage(e.target.value);
                if (requestError) setRequestError(null);
              }}
            />
          </div>

          {requestDisabledReason && (
            <Alert tone="info" className="mt-3">
              {requestDisabledReason}
            </Alert>
          )}
          {requestError && (
            <Alert tone="error" className="mt-3">
              {requestError}
            </Alert>
          )}

          <Button
            size="lg"
            block
            className="mt-3"
            loading={sending}
            disabled={Boolean(requestDisabledReason) || !message.trim()}
            onClick={handleSendRequest}
          >
            추가 정보 요청 보내기
          </Button>

          <SoftBox title="보고서 생성 안내" className="mt-4">
            <p>추가 제출 내용이 있는 경우 다시 생성할 수 있어요.</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Tag
                tone={
                  detail.ai_status === 'succeeded'
                    ? 'green'
                    : detail.ai_status === 'failed'
                      ? 'red'
                      : 'blue'
                }
              >
                {detail.ai_status === 'pending' && (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                )}
                AI 보고서 {AI_STATUS_LABEL[detail.ai_status]}
              </Tag>
              <Tag tone="gray">추가 제출 {detail.info_responses.length}건</Tag>
              {latestVersion !== null && <Tag tone="gray">최신 v{latestVersion}</Tag>}
            </div>
            {detail.ai_status === 'failed' && detail.ai_error && (
              <p className="mt-2 text-[var(--color-danger-text)]">실패 사유 · {detail.ai_error}</p>
            )}
          </SoftBox>

          {regenError && (
            <Alert tone="error" className="mt-3">
              {regenError}
            </Alert>
          )}

          <Button
            variant="soft"
            size="lg"
            block
            className="mt-4"
            loading={regenerating}
            disabled={aiPending || isDone}
            onClick={handleRegenerate}
          >
            {aiPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                AI 보고서 생성 중...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden />
                AI 보고서 다시 생성
              </>
            )}
          </Button>
        </Card>
      </div>
    </div>
  );
}
