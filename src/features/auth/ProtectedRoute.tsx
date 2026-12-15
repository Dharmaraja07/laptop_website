import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import { UnauthorizedPage } from '@/features/auth/UnauthorizedPage';
import type { PermissionCode, RoleSlug } from '@/types/auth';

interface ProtectedRouteProps {
  allowedRoles?: RoleSlug[];
  requiredPermission?: PermissionCode;
  children?: ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requiredPermission,
  children,
}: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, user, can, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container py-12 space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const redirectTarget = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectTarget}`} replace />;
  }

  if (!user.isActive) {
    return <UnauthorizedPage reason="Your account has been deactivated by an administrator." />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <UnauthorizedPage
        reason={`Your role (${user.roleName}) does not have permission to access this route.`}
      />
    );
  }

  if (requiredPermission && !can(requiredPermission)) {
    return (
      <UnauthorizedPage
        reason={`Missing required RBAC permission (${requiredPermission}) for this action.`}
      />
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
