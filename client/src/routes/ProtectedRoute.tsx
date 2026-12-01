import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { GlassPanel } from '../components/ui/Glass';
import { useAuth } from '../contexts/AuthContext';
import type { Gender, UserRole } from '../types/auth';

export function ProtectedRoute({
  allowedRoles,
  allowedGenders,
}: {
  allowedRoles?: UserRole[];
  allowedGenders?: Gender[];
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center tm-ambient-canvas px-4">
        <div className="glass-panel rounded-2xl px-6 py-4 animate-pulse text-[#8B2452] font-semibold">
          Loading...
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (allowedGenders && !allowedGenders.includes(user.gender)) {
    const authorizedPortal = user.gender === 'MALE' ? '/dashboard/male' : '/dashboard/female';
    const portalLabel = user.gender === 'MALE' ? 'Male Member Dashboard' : 'Female Member Dashboard';
    return (
      <div className="max-w-lg mx-auto my-16 px-4">
        <GlassPanel className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#8B2452]/10 text-[#8B2452] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
            Portal Access Restricted
          </h1>
          <p className="text-sm text-[#77717D] leading-relaxed">
            Your account is registered as a{' '}
            <strong className="text-[#28232A]">
              {user.gender === 'MALE' ? 'Male (Groom)' : 'Female (Bride)'}
            </strong>{' '}
            member and cannot access the{' '}
            {allowedGenders[0] === 'MALE' ? 'Male' : 'Female'} portal.
          </p>
          <div className="pt-2">
            <Link to={authorizedPortal}>
              <Button variant="primary" size="md">
                Go to {portalLabel}
              </Button>
            </Link>
          </div>
        </GlassPanel>
      </div>
    );
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center tm-ambient-canvas px-4">
        <div className="glass-panel rounded-2xl px-6 py-4 animate-pulse text-[#8B2452] font-semibold">
          Loading...
        </div>
      </div>
    );
  }

  if (isAuthenticated && user) {
    if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
      return <Navigate to="/admin" replace />;
    }
    return (
      <Navigate
        to={user.gender === 'MALE' ? '/dashboard/male' : '/dashboard/female'}
        replace
      />
    );
  }

  return <Outlet />;
}
