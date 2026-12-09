import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, FieldLabel, inputClass } from '../components/ui';
import { ManagerRoleRequiredError, useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/errors';

const DEV_MANAGER = { email: 'manager@a-site.kr', password: 'team10-dev-only' };

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { login, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as LocationState | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof ManagerRoleRequiredError
          ? err.message
          : getErrorMessage(err, '로그인에 실패했습니다. 다시 시도해 주세요.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="rounded-[24px] border border-[var(--color-border-subtle)] bg-white px-8 py-10 shadow-[0_8px_30px_rgba(25,31,40,0.04)]">
          <div className="mb-8 flex flex-col items-center text-center">
            <img
              src="/assets/safelog_wordmark.png"
              alt="세이프로그"
              className="h-9 w-auto object-contain"
            />
            <h1 className="mt-6 text-xl font-bold text-[var(--color-text)]">관리자 로그인</h1>
            <p className="mt-1.5 text-[13px] text-[var(--color-text-muted)]">
              현장 제보를 확인하고 조치 이력을 관리하세요.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <FieldLabel htmlFor="login-email">이메일</FieldLabel>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                className={inputClass}
                placeholder="manager@company.kr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <FieldLabel htmlFor="login-password">비밀번호</FieldLabel>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                placeholder="비밀번호"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <Alert tone="error">{error}</Alert>}

            <Button type="submit" size="lg" block loading={submitting}>
              로그인
            </Button>
          </form>
        </div>

        <div className="mt-4 rounded-2xl bg-[var(--color-primary-soft)] px-5 py-4 text-xs text-[var(--color-text-muted)]">
          <p className="font-semibold text-[var(--color-text-secondary)]">개발용 관리자 계정</p>
          <p className="mt-1">
            {DEV_MANAGER.email} / {DEV_MANAGER.password}
          </p>
          <button
            type="button"
            className="mt-2 font-semibold text-[var(--color-primary)] hover:underline"
            onClick={() => {
              setEmail(DEV_MANAGER.email);
              setPassword(DEV_MANAGER.password);
              setError(null);
            }}
          >
            입력란에 채우기
          </button>
        </div>
        <p className="mt-4 text-center text-[11px] text-[var(--color-text-subtle)]">
          작업자는 세이프로그 모바일 앱을 이용해 주세요.
        </p>
      </div>
    </div>
  );
}
