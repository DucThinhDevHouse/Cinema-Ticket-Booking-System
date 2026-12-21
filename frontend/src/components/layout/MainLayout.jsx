import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { Film, LogOut, Menu, ShieldCheck, Ticket, User, X } from 'lucide-react';
import { SearchAutocomplete } from '@/components/common/SearchAutocomplete.jsx';
import { useAuth } from '@/contexts/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/movies', label: 'Phim' },
  { to: '/showtimes', label: 'Lịch chiếu' },
  { to: '/bookings/lookup', label: 'Tra cứu vé' },
];

export function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white">
              <Film className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>CineViet</span>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-rose-50 text-rose-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden w-72 lg:block">
            <SearchAutocomplete />
          </div>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {(user?.role === 'admin' || user?.role === 'manager') && (
                  <Link
                    to="/admin"
                    className="hidden items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 sm:inline-flex"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Quản trị</span>
                  </Link>
                )}
                <Link
                  to="/profile"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  <User className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <span className="max-w-28 truncate">{user?.fullName}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  className="hidden items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="hidden rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700 sm:inline-flex"
                >
                  Đăng ký
                </Link>
              </>
            )}
            <Link
              to="/my-tickets"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 lg:inline-flex"
            >
              <Ticket className="h-4 w-4 text-rose-600" aria-hidden="true" />
              <span>Vé của tôi</span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 md:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 md:hidden">
            <SearchAutocomplete className="mb-3" onSelect={() => setMenuOpen(false)} />
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-rose-50 text-rose-700' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {isAuthenticated && (
                <NavLink
                  to="/my-tickets"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-rose-50 text-rose-700' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  Vé của tôi
                </NavLink>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; 2026 CineViet — Hệ thống đặt vé xem phim trực tuyến.</p>
          <p>Hotline hỗ trợ: 1900 6017 · Mở cửa 08:00 - 23:00 hằng ngày</p>
        </div>
      </footer>
    </div>
  );
}
