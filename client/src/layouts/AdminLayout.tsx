import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function AdminLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const navItems = [
    { to: '/admin', label: t('admin.nav.overview'), icon: LayoutDashboard, end: true },
    { to: '/admin/members', label: t('admin.nav.members'), icon: Users, end: true },
    { to: '/admin/approvals', label: t('admin.nav.approvals'), icon: Clock },
    { to: '/admin/members?status=APPROVED', label: t('admin.nav.approved'), icon: CheckCircle2 },
    { to: '/admin/members?status=REJECTED', label: t('admin.nav.rejected'), icon: XCircle },
    { to: '/admin/members?status=SUSPENDED', label: t('admin.nav.suspended'), icon: Ban },
    { to: '/admin/verification', label: t('admin.nav.verification'), icon: ShieldCheck },
    { to: '/admin/reports', label: t('admin.nav.reports'), icon: Flag },
    { to: '/admin/payments', label: t('admin.nav.payments'), icon: CreditCard },
    ...(user?.role === 'SUPER_ADMIN'
      ? [{ to: '/admin/administrators', label: t('admin.nav.admins'), icon: Shield }]
      : []),
    { to: '/admin/logs', label: t('admin.nav.logs'), icon: Activity },
    { to: '/dashboard/settings', label: t('admin.nav.settings'), icon: Settings },
  ];

  const renderLinks = (onClick?: () => void) => (
    <nav className="space-y-1" aria-label="Admin navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive && !item.to.includes('?')
                  ? 'bg-[#6B1D2F] text-white shadow-sm'
                  : 'text-[#221F1F]/80 hover:bg-[#FAF6F0] hover:text-[#6B1D2F]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
      <button
        type="button"
        onClick={() => void logout()}
        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>{t('dash.nav.logout')}</span>
      </button>
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="lg:hidden flex items-center justify-between bg-white rounded-xl border border-[#D4AF37]/30 p-4 mb-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold text-[#6B1D2F]">{user?.role}</p>
          <p className="text-sm font-serif font-bold">{user?.fullName}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          aria-label="Toggle admin menu"
          className="p-2 rounded-lg border border-[#D4AF37]/40 text-[#6B1D2F] cursor-pointer"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden bg-white rounded-2xl border border-[#D4AF37]/30 p-4 mb-6 shadow-sm">
          {renderLinks(() => setOpen(false))}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm sticky top-24 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#6B1D2F] text-white">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
              {user?.role}
            </p>
            <p className="font-serif font-bold truncate">{user?.fullName}</p>
          </div>
          {renderLinks()}
        </aside>

        <section className="lg:col-span-9 min-w-0">
          <Outlet />
        </section>
      </div>
    </div>
  );
}
