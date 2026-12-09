import { LogOut } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyProfile, updateMyProfile } from '../api/endpoints';
import { useToast } from '../components/Toast';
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
import { useAsyncData } from '../hooks/useAsyncData';
import type { UserNotify } from '../types/api';
import { getErrorMessage } from '../utils/errors';

const PHONE_RE = /^[0-9+(). -]*[0-9][0-9+(). -]*$/;

const NOTIFY_OPTIONS: { key: keyof UserNotify; label: string; description: string }[] = [
  {
    key: 'status_change',
    label: '상태 변경 알림',
    description: '담당 제보의 처리 상태가 바뀌면 알려드려요.',
  },
  {
    key: 'info_request',
    label: '추가 정보 알림',
    description: '추가 정보 요청에 작업자가 답변하면 알려드려요.',
  },
];

function Toggle({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-[var(--color-primary)]' : 'bg-[#d1d6db]'}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
  );
}

export function ProfilePage() {
  const navigate = useNavigate();
  const { logout, setUser } = useAuth();
  const { showToast } = useToast();
  const profile = useAsyncData(() => getMyProfile(), []);

  const [phone, setPhone] = useState('');
  const [notify, setNotify] = useState<UserNotify>({ status_change: true, info_request: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (profile.data) {
      setPhone(profile.data.phone ?? '');
      setNotify({ ...profile.data.notify });
    }
  }, [profile.data]);

  if (profile.loading && !profile.data) {
    return <LoadingState label="내 정보를 불러오는 중..." className="py-24" />;
  }
  if (profile.error || !profile.data) {
    return (
      <div>
        <PageHeader title="내 정보" />
        <ErrorState message={profile.error ?? '정보를 불러오지 못했어요.'} onRetry={profile.reload} />
      </div>
    );
  }

  const p = profile.data;
  const isDirty =
    phone.trim() !== (p.phone ?? '') ||
    notify.status_change !== p.notify.status_change ||
    notify.info_request !== p.notify.info_request;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = phone.trim();
    if (trimmed && (!PHONE_RE.test(trimmed) || trimmed.length > 20)) {
      setError('연락처는 숫자와 + ( ) - . 공백만 사용해 20자 이내로 입력해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // notify는 생략 시 서버 기본값(true)으로 바뀌므로 항상 전체 값을 보낸다
      const updated = await updateMyProfile({ phone: trimmed || null, notify });
      profile.setData(() => updated);
      setUser(updated);
      showToast('변경사항을 저장했어요.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="max-w-[720px]">
      <PageHeader title="내 정보" description="연락처와 알림 설정을 관리할 수 있어요." />

      <Card>
        <div className="flex items-center gap-4">
          <img
            src="/assets/safelog_monogram.png"
            alt=""
            className="h-14 w-14 rounded-2xl bg-[var(--color-primary-soft)] object-contain p-2"
          />
          <div className="min-w-0">
            <p className="text-lg font-bold text-[var(--color-text)]">{p.name}</p>
            <p className="mt-0.5 text-[13px] text-[var(--color-text-muted)]">
              {p.role === 'manager' ? '현장관리자' : '작업자'} ·{' '}
              {[p.team, p.site].filter(Boolean).join(' / ') || '소속 정보 없음'}
            </p>
          </div>
        </div>
      </Card>

      <form onSubmit={handleSubmit}>
        <Card className="mt-4">
          <CardTitle>연락처</CardTitle>
          <FieldLabel htmlFor="profile-phone" hint="선택">
            전화번호
          </FieldLabel>
          <input
            id="profile-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            className={inputClass}
            placeholder="010-0000-0000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />

          <div className="mt-6">
            <CardTitle className="!mb-2">알림 설정</CardTitle>
            <ul className="divide-y divide-[var(--color-border-subtle)]">
              {NOTIFY_OPTIONS.map((opt) => (
                <li key={opt.key} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <label
                      htmlFor={`notify-${opt.key}`}
                      className="text-[13px] font-semibold text-[var(--color-text)]"
                    >
                      {opt.label}
                    </label>
                    <p className="mt-0.5 text-xs text-[var(--color-text-subtle)]">{opt.description}</p>
                  </div>
                  <Toggle
                    id={`notify-${opt.key}`}
                    label={opt.label}
                    checked={notify[opt.key]}
                    onChange={(next) => setNotify((prev) => ({ ...prev, [opt.key]: next }))}
                  />
                </li>
              ))}
            </ul>
          </div>

          {error && (
            <Alert tone="error" className="mt-4">
              {error}
            </Alert>
          )}

          <Button type="submit" size="lg" block className="mt-5" loading={saving} disabled={!isDirty}>
            변경사항 저장
          </Button>
        </Card>
      </form>

      <Button
        variant="outline"
        size="lg"
        block
        className="mt-4"
        loading={loggingOut}
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4" aria-hidden />
        로그아웃
      </Button>
    </div>
  );
}
