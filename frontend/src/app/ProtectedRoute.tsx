import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ErrorState, LoadingState } from '@/components/ui/StateBlocks';

/**
 * Route guards preserve strict separation between Member and Admin portals.
 * - When Firebase is configured (VITE_FIREBASE_* set), strict Firebase Auth,
 *   Custom Claims, active account status, and admins/{uid} verification apply.
 * - When Firebase is not yet configured, UI preview mode remains available.
 */
export const RequireMember: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, accountStatus, loading, isFirebaseConfigured } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState />;

  if (isFirebaseConfigured) {
    if (!user) {
      return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }
    if (accountStatus && accountStatus !== 'ACTIVE') {
      return (
        <div className="mx-auto max-w-md px-4 py-12">
          <ErrorState message={`Account is ${accountStatus.toLowerCase()}. Access denied.`} />
        </div>
      );
    }
    if (role === 'ADMIN') {
      return <Navigate to="/admin" replace />;
    }
    if (role !== 'BRIDE' && role !== 'GROOM') {
      return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }
  }

  return <>{children}</>;
};

export const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, adminActive, accountStatus, loading, isFirebaseConfigured } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState />;

  if (isFirebaseConfigured) {
    if (!user || role !== 'ADMIN' || !adminActive || accountStatus !== 'ACTIVE') {
      return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
    }
  }

  return <>{children}</>;
};
