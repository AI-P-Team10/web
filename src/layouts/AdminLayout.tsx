import { Clock, LayoutGrid, ListChecks, UserCircle } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const MAIN_NAV = [
  { to: '/dashboard', label: '대시보드', icon: LayoutGrid },
  { to: '/reports', label: '제보 관리', icon: ListChecks },
  { to: '/history', label: '처리 이력', icon: Clock },
] as const;

export function AdminLayout() {
  const { user } = useAuth();
  const orgLabel = [user?.site || 'A사업장', user?.team || '안전관리'].join(' / ');

  return (
    <div className="flex min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      {/* 좌측 사이드바 (Figma ⭐⭐⭐디자인⭐⭐⭐ 관리자 · 데스크톱 웹 기준) */}
      <aside className="no-print flex w-[var(--sidebar-width)] shrink-0 flex-col border-r border-[var(--color-border)] bg-white px-4 py-6">
        <NavLink to="/dashboard" className="mb-8 flex items-center gap-2 px-2">
          <img
            src="/assets/safelog_wordmark.png"
            alt="세이프로그"
            className="h-7 w-auto object-contain"
          />
        </NavLink>

        <div className="px-2 text-xs font-medium text-[var(--color-text-subtle)]">
          현장 안전 관리
        </div>

        <nav className="mt-3 flex flex-col gap-1" aria-label="관리자 주 메뉴">
          {MAIN_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
                  isActive
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="my-6 border-t border-[var(--color-border-subtle)]" />

        <NavLink
          to="/profile"
          className={({ isActive }) =>
            [
              'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
              isActive
                ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]',
            ].join(' ')
          }
        >
          <UserCircle className="h-4 w-4 shrink-0" />
          <span>내 정보</span>
        </NavLink>

        <div className="mt-auto px-2 pt-6 text-xs text-[var(--color-text-subtle)]">{orgLabel}</div>
      </aside>

      {/* 우측 본문 영역 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-[var(--topbar-height)] items-center justify-between border-b border-[var(--color-border)] bg-white px-8">
          <span className="text-sm font-medium text-[var(--color-text-muted)]">{orgLabel}</span>
          <NavLink
            to="/profile"
            className="text-sm font-semibold text-[var(--color-text)] transition hover:text-[var(--color-primary)]"
          >
            현장관리자 · {user?.name ?? '관리자'}
          </NavLink>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
