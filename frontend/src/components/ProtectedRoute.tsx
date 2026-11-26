import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MainLayout } from './layout/MainLayout';
import { normalizeRole } from '../config/roles';

interface ProtectedRouteProps {
  allowedRoles?: string[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { token, user } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const canonicalUserRole = normalizeRole(user.role);
    const allowedCanonicalRoles = allowedRoles.map(r => normalizeRole(r));

    // super_admin has access wherever admin has access
    const hasAccess = allowedCanonicalRoles.includes(canonicalUserRole) ||
      (canonicalUserRole === 'super_admin' && allowedCanonicalRoles.includes('admin'));

    if (!hasAccess) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return (
    <MainLayout>
      <Outlet />
    </MainLayout>
  );
}
