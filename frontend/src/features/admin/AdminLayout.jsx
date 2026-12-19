import { NavLink, Outlet } from 'react-router';
import {
  BarChart3,
  Building2,
  CalendarClock,
  Film,
  Tag,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext.jsx';

export default function AdminLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const links = [
    { to: '/admin', label: 'Thống kê', icon: BarChart3, end: true },
    { to: '/admin/showtimes', label: 'Suất chiếu', icon: CalendarClock },
    { to: '/admin/cinemas', label: 'Cụm rạp & Phòng', icon: Building2 },
    ...(isAdmin
      ? [
          { to: '/admin/movies', label: 'Phim', icon: Film },
          { to: '/admin/pricing', label: 'Bảng giá & Combo', icon: Tag },
          { to: '/admin/users', label: 'Người dùng', icon: Users },
        ]
      : []),
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {isAdmin ? 'Quản trị hệ thống' : 'Quản lý cụm rạp'}
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Điều hướng quản trị">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-rose-50 text-rose-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}
