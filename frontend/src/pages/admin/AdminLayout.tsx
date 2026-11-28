import React from 'react';
import {
  BarChart3,
  CheckSquare,
  Compass,
  CreditCard,
  Flag,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react';
import { DashboardShell, type SidebarNavItem } from '@/components/layout/DashboardShell';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';

export const AdminLayout: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const items: SidebarNavItem[] = [
    { to: '/admin', label: t.admin.overview, icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/admin/approvals', label: t.admin.approvals, icon: <CheckSquare className="h-4 w-4" /> },
    { to: '/admin/members', label: t.admin.members, icon: <Users className="h-4 w-4" /> },
    { to: '/admin/payments', label: t.admin.payments, icon: <CreditCard className="h-4 w-4" /> },
    { to: '/admin/complaints', label: t.admin.complaints, icon: <Flag className="h-4 w-4" /> },
    { to: '/admin/reports', label: t.admin.reports, icon: <BarChart3 className="h-4 w-4" /> },
    { to: '/admin/horoscope-rules', label: t.admin.horoscopeRules, icon: <Compass className="h-4 w-4" /> },
    { to: '/admin/settings', label: t.admin.settings, icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      title={t.admin.title}
      subtitle="Protected Admin Portal"
      items={items}
      accent="admin"
      bannerMessage={!isFirebaseConfigured ? t.admin.sampleModeBanner : undefined}
    />
  );
};
