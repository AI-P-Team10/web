import { ChevronLeft, ImagePlus, Loader2, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  getReportDetail,
  getReportTimeline,
  saveReportAction,
  uploadFile,
} from '../api/endpoints';
import { PhotoImage } from '../components/PhotoImage';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { ReportModals, type ReportModalTarget } from '../components/modals/ReportModals';
import {
  Alert,
  Button,
  Card,
  CardTitle,
  ErrorState,
  FieldLabel,
  LoadingState,
  PageHeader,
  inputClass,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { ReportDetail } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { REPORT_STATUS_LABEL, formatMonthDayTime, formatPlace } from '../utils/format';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PHOTOS = 10;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const DRAFT_KEY_PREFIX = 'safelog_action_draft_';

interface PhotoItem {
  key: string;
  name: string;
  /** 미리보기 URL (blob: 또는 서버 서명 URL) */
  preview: string;
  isObjectUrl: boolean;
  status: 'uploading' | 'done' | 'error';
  fileId?: number;
  serverUrl?: string;
  error?: string;
}

interface LocalDraft {
  finding: string;
  action_taken: string;
  photos: { id: number; url: string; name: string }[];
  saved_at: string;
}

function readLocalDraft(reportId: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY_PREFIX + reportId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalDraft;
    if (typeof parsed.finding !== 'string' || !Array.isArray(parsed.photos)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalDraft(reportId: string, draft: LocalDraft | null): void {
  try {
    if (draft) window.localStorage.setItem(DRAFT_KEY_PREFIX + reportId, JSON.stringify(draft));
    else window.localStorage.removeItem(DRAFT_KEY_PREFIX + reportId);
  } catch {
    // 저장소를 쓸 수 없는 환경이면 무시
  }
}

function isAllowedImage(file: File): boolean {
  if (ALLOWED_MIME.includes(file.type)) return true;
  return /\.(heic|heif|jpe?g|png|webp)$/i.test(file.name);
}

let photoKeySeq = 0;

export function ActionRecordPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [hasServerDraft, setHasServerDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState<ReportModalTarget | null>(null);

  const [finding, setFinding] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState<'draft' | 'complete' | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ finding?: string; action?: string }>({});

  const photosRef = useRef<PhotoItem[]>([]);
  photosRef.current = photos;

  // 언마운트 시 blob URL 정리
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => p.isObjectUrl && URL.revokeObjectURL(p.preview));
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const [d, tl] = await Promise.all([
          getReportDetail(id),
          getReportTimeline(id).catch(() => null),
        ]);
        if (cancelled) return;
        setDetail(d);
        setHasServerDraft(
          d.status === 'in_progress' &&
            Boolean(tl?.items.some((item) => item.type === 'ACTION_RECORDED')),
        );
        if (d.status !== 'done') {
          const draft = readLocalDraft(d.id);
          if (draft) {
            setFinding(draft.finding);
            setActionTaken(draft.action_taken);
            setPhotos(
              draft.photos.map((p) => ({
                key: `restored-${p.id}`,
                name: p.name,
                preview: p.url,
                isObjectUrl: false,
                status: 'done',
                fileId: p.id,
                serverUrl: p.url,
              })),
            );
            setRestoredAt(draft.saved_at);
          }
        } else {
          writeLocalDraft(d.id, null);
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

  const uploadOne = useCallback(async (item: PhotoItem, file: File) => {
    try {
      const res = await uploadFile(file);
      setPhotos((prev) =>
        prev.map((p) =>
          p.key === item.key ? { ...p, status: 'done', fileId: res.id, serverUrl: res.url } : p,
        ),
      );
    } catch (err) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.key === item.key ? { ...p, status: 'error', error: getErrorMessage(err) } : p,
        ),
      );
    }
  }, []);

  const pendingFiles = useRef(new Map<string, File>());

  const addFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const errors: string[] = [];
    const remaining = MAX_PHOTOS - photosRef.current.length;
    const accepted: { item: PhotoItem; file: File }[] = [];

    for (const file of files) {
      if (!isAllowedImage(file)) {
        errors.push(`${file.name}: JPG, PNG, WebP, HEIC 사진만 첨부할 수 있어요.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: 10MB 이하 사진만 첨부할 수 있어요.`);
        continue;
      }
      if (accepted.length >= remaining) {
        errors.push(`조치 사진은 최대 ${MAX_PHOTOS}장까지 첨부할 수 있어요.`);
        break;
      }
      const item: PhotoItem = {
        key: `new-${++photoKeySeq}`,
        name: file.name,
        preview: URL.createObjectURL(file),
        isObjectUrl: true,
        status: 'uploading',
      };
      accepted.push({ item, file });
    }

    setUploadErrors(errors);
    if (accepted.length === 0) return;
    setPhotos((prev) => [...prev, ...accepted.map((a) => a.item)]);
    accepted.forEach(({ item, file }) => {
      pendingFiles.current.set(item.key, file);
      void uploadOne(item, file);
    });
  };

  const retryUpload = (item: PhotoItem) => {
    const file = pendingFiles.current.get(item.key);
    if (!file) return;
    setPhotos((prev) =>
      prev.map((p) => (p.key === item.key ? { ...p, status: 'uploading', error: undefined } : p)),
    );
    void uploadOne(item, file);
  };

  const removePhoto = (item: PhotoItem) => {
    if (item.isObjectUrl) URL.revokeObjectURL(item.preview);
    pendingFiles.current.delete(item.key);
    setPhotos((prev) => prev.filter((p) => p.key !== item.key));
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (isDone) return;
    addFiles(e.dataTransfer.files);
  };

  if (loading && !detail) {
    return <LoadingState label="제보 정보를 불러오는 중..." className="py-24" />;
  }
  if (loadError || !detail) {
    return (
      <div>
        <PageHeader title="현장 확인 · 조치 기록" />
        <ErrorState
          message={loadError ?? '제보를 찾을 수 없습니다.'}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </div>
    );
  }

  const encodedId = encodeURIComponent(detail.id);
  const isDone = detail.status === 'done';
  const assigneeName = detail.assignee?.name ?? user?.name ?? '-';
  const assigneeId = detail.assignee?.id ?? user?.id ?? null;
  const uploading = photos.some((p) => p.status === 'uploading');
  const failedUploads = photos.filter((p) => p.status === 'error');
  const fileIds = photos
    .filter((p) => p.status === 'done' && p.fileId != null)
    .map((p) => p.fileId as number);
  const busy = saving !== null || uploading;

  const persistLocalDraft = () => {
    writeLocalDraft(detail.id, {
      finding,
      action_taken: actionTaken,
      photos: photos
        .filter((p) => p.status === 'done' && p.fileId != null)
        .map((p) => ({ id: p.fileId as number, url: p.serverUrl ?? '', name: p.name })),
      saved_at: new Date().toISOString(),
    });
  };

  const handleSave = async (isDraft: boolean) => {
    setSaveError(null);
    const f = finding.trim();
    const a = actionTaken.trim();

    if (!isDraft) {
      const errors: { finding?: string; action?: string } = {};
      if (!f) errors.finding = '현장에서 확인한 내용을 입력해 주세요.';
      if (!a) errors.action = '수행한 조치 내용을 입력해 주세요.';
      setFieldErrors(errors);
      if (errors.finding || errors.action) return;
      if (assigneeId == null) {
        setSaveError('담당자 정보를 확인할 수 없어요. 다시 로그인해 주세요.');
        return;
      }
      if (failedUploads.length > 0) {
        setSaveError('업로드에 실패한 사진이 있어요. 다시 시도하거나 삭제한 뒤 저장해 주세요.');
        return;
      }
      if (
        !window.confirm(
          '조치 완료로 저장하면 제보가 완료 처리되고 더 이상 조치 기록을 수정할 수 없어요. 저장할까요?',
        )
      ) {
        return;
      }
    } else {
      setFieldErrors({});
    }

    setSaving(isDraft ? 'draft' : 'complete');
    try {
      const res = await saveReportAction(detail.id, {
        finding: f || null,
        action_taken: a || null,
        file_ids: fileIds,
        assignee_id: assigneeId,
        is_draft: isDraft,
      });
      if (isDraft) {
        persistLocalDraft();
        setRestoredAt(null);
        setHasServerDraft(true);
        setDetail((prev) => (prev ? { ...prev, status: res.status } : prev));
        showToast(`임시 저장했어요 · ${formatMonthDayTime(res.updated_at)}`);
      } else {
        writeLocalDraft(detail.id, null);
        showToast('조치 완료로 저장했어요. 처리 이력을 확인하세요.');
        navigate(`/history/${encodedId}`);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="현장 확인 · 조치 기록"
        description="관리자가 확인한 결과와 조치 내용을 기록합니다."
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

      {isDone && (
        <Alert
          tone="success"
          className="mb-4"
          title="이미 조치가 완료된 제보예요"
          action={
            <Button size="sm" onClick={() => navigate(`/history/${encodedId}`)}>
              완료 보고서 보기 (A06)
            </Button>
          }
        >
          완료된 제보의 조치 기록은 수정할 수 없어요.
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {/* ── 확인 대상 ── */}
        <Card className="!px-5">
          <CardTitle>확인 대상</CardTitle>
          <button
            type="button"
            onClick={() => setModal({ kind: 'submission' })}
            className="block w-full overflow-hidden rounded-2xl text-left"
            aria-label="제보 원본 사진 및 제출 보고서 보기"
          >
            <PhotoImage
              url={detail.photo?.url}
              alt="제보 원본 사진"
              placeholderLabel="제보 원본 사진"
              className="h-[188px] w-full rounded-2xl"
            />
          </button>

          <div className="mt-3 rounded-2xl border border-[var(--color-border-subtle)] px-4 py-3.5">
            <p className="text-[13px] font-bold text-[var(--color-text)]">보고서 요약</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
              {detail.latest_ai_report?.summary || detail.title || 'AI 보고서 요약이 없어요.'}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
              {formatPlace(detail.location, detail.equipment)}
              {' · '}제보자 {detail.reporter.name} · {formatMonthDayTime(detail.times.submitted_at)}
            </p>
            {detail.latest_ai_report && (
              <button
                type="button"
                className="mt-2 text-xs font-semibold text-[var(--color-primary)] hover:underline"
                onClick={() =>
                  setModal({ kind: 'ai_report', version: detail.latest_ai_report!.version })
                }
              >
                AI 보고서 v{detail.latest_ai_report.version} 전체 보기 →
              </button>
            )}
          </div>

          <div className="mt-4">
            <FieldLabel htmlFor="action-assignee" hint="같은 사업장 관리자">
              담당자
            </FieldLabel>
            <input
              id="action-assignee"
              className={inputClass}
              value={assigneeName}
              readOnly
              aria-readonly="true"
            />
            {!detail.assignee && (
              <p className="mt-1 text-[11px] text-[var(--color-text-subtle)]">
                저장하면 현재 로그인한 관리자로 담당자가 지정돼요.
              </p>
            )}
          </div>
        </Card>

        {/* ── 현장 확인 결과 ── */}
        <Card className="!px-5">
          <CardTitle>현장 확인 결과</CardTitle>

          {restoredAt && !isDone && (
            <Alert tone="info" className="mb-4">
              {formatMonthDayTime(restoredAt)}에 임시 저장한 내용을 불러왔어요.
            </Alert>
          )}
          {hasServerDraft && !restoredAt && !isDone && (
            <Alert tone="warning" className="mb-4">
              이 제보에는 이전에 임시 저장된 조치 기록이 있어요. 다시 저장하면 입력한 내용과
              사진으로 대체돼요.
            </Alert>
          )}

          <fieldset disabled={isDone} className="min-w-0 space-y-4">
            <legend className="sr-only">현장 확인 결과 입력</legend>
            <div>
              <FieldLabel htmlFor="action-status">처리 상태</FieldLabel>
              <div
                id="action-status"
                className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5"
              >
                <span className="flex items-center gap-2 text-[13px] text-[var(--color-text)]">
                  <StatusBadge status={detail.status} />
                  {REPORT_STATUS_LABEL[detail.status]}
                </span>
                <span className="text-[11px] text-[var(--color-text-subtle)]">
                  임시 저장 → 처리 중 · 조치 완료로 저장 → 완료
                </span>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="action-finding" required>
                확인 내용
              </FieldLabel>
              <textarea
                id="action-finding"
                rows={3}
                className={`${inputClass} resize-y ${fieldErrors.finding ? '!border-[var(--color-danger-text)]' : ''}`}
                placeholder="현장에서 확인한 사실을 입력하세요"
                value={finding}
                aria-invalid={Boolean(fieldErrors.finding)}
                aria-describedby={fieldErrors.finding ? 'action-finding-error' : undefined}
                onChange={(e) => {
                  setFinding(e.target.value);
                  if (fieldErrors.finding) setFieldErrors((p) => ({ ...p, finding: undefined }));
                }}
              />
              {fieldErrors.finding && (
                <p id="action-finding-error" className="mt-1 text-xs text-[var(--color-danger-text)]">
                  {fieldErrors.finding}
                </p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="action-taken" required>
                조치 내용
              </FieldLabel>
              <textarea
                id="action-taken"
                rows={3}
                className={`${inputClass} resize-y ${fieldErrors.action ? '!border-[var(--color-danger-text)]' : ''}`}
                placeholder="수행한 조치와 후속 계획을 입력하세요"
                value={actionTaken}
                aria-invalid={Boolean(fieldErrors.action)}
                aria-describedby={fieldErrors.action ? 'action-taken-error' : undefined}
                onChange={(e) => {
                  setActionTaken(e.target.value);
                  if (fieldErrors.action) setFieldErrors((p) => ({ ...p, action: undefined }));
                }}
              />
              {fieldErrors.action && (
                <p id="action-taken-error" className="mt-1 text-xs text-[var(--color-danger-text)]">
                  {fieldErrors.action}
                </p>
              )}
            </div>

            {/* 조치 사진 */}
            <div>
              <div
                role="button"
                tabIndex={isDone ? -1 : 0}
                aria-label="조치 사진 첨부 · 선택"
                aria-disabled={isDone}
                onClick={() => !isDone && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (!isDone && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isDone) setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={`flex min-h-[118px] flex-col items-center justify-center gap-2 rounded-2xl px-4 py-5 text-center transition ${isDone ? 'cursor-not-allowed bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)]' : `cursor-pointer text-[var(--color-primary)] ${dragOver ? 'bg-[var(--color-primary-soft-hover)] ring-2 ring-[var(--color-primary)]/40' : 'bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft-hover)]'}`}`}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[8px] border-2 border-current">
                  <ImagePlus className="h-4 w-4" aria-hidden />
                </span>
                <span className="text-xs font-semibold">조치 사진 첨부 · 선택</span>
                <span className="text-[11px] text-[var(--color-text-subtle)]">
                  JPG · PNG · WebP · HEIC, 장당 10MB 이하 · 최대 {MAX_PHOTOS}장 · 끌어다 놓아도 돼요
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                multiple
                className="hidden"
                aria-hidden
                tabIndex={-1}
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {uploadErrors.length > 0 && (
                <Alert tone="error" className="mt-2">
                  <ul className="list-disc pl-4">
                    {uploadErrors.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              {photos.length > 0 && (
                <ul className="mt-3 grid grid-cols-4 gap-2" aria-label="첨부한 조치 사진">
                  {photos.map((photo) => (
                    <li key={photo.key} className="relative">
                      <PhotoImage
                        url={photo.preview}
                        alt={photo.name}
                        placeholderLabel="미리보기 없음"
                        className="aspect-square w-full rounded-[12px]"
                      />
                      {photo.status === 'uploading' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[12px] bg-white/75 text-[11px] font-semibold text-[var(--color-primary)]">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          업로드 중
                        </div>
                      )}
                      {photo.status === 'error' && (
                        <div
                          className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[12px] bg-[var(--color-danger-bg)]/90 px-1 text-center text-[10px] font-semibold text-[var(--color-danger-text)]"
                          title={photo.error}
                        >
                          업로드 실패
                          {pendingFiles.current.has(photo.key) && (
                            <button
                              type="button"
                              onClick={() => retryUpload(photo)}
                              className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[10px]"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden />
                              재시도
                            </button>
                          )}
                        </div>
                      )}
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => removePhoto(photo)}
                          className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
                          aria-label={`${photo.name} 삭제`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </fieldset>

          {saveError && (
            <Alert tone="error" className="mt-4">
              {saveError}
            </Alert>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button
              variant="soft"
              size="lg"
              loading={saving === 'draft'}
              disabled={isDone || busy}
              onClick={() => handleSave(true)}
            >
              임시 저장
            </Button>
            <Button
              size="lg"
              loading={saving === 'complete'}
              disabled={isDone || busy}
              onClick={() => handleSave(false)}
            >
              조치 완료로 저장
            </Button>
          </div>
          {uploading && (
            <p className="mt-2 text-center text-[11px] text-[var(--color-text-subtle)]">
              사진 업로드가 끝나면 저장할 수 있어요.
            </p>
          )}
        </Card>
      </div>

      <ReportModals
        reportId={detail.id}
        target={modal}
        onChange={setModal}
        infoResponses={detail.info_responses}
      />
    </div>
  );
}
