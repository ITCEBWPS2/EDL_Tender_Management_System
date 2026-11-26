import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { can, Resource, Action } from '../../config/permissions';

/**
 * Hook to check if the current logged-in user can perform an action on a resource.
 */
export function useCan(resource: Resource, action: Action): boolean {
  const { user } = useAuth();
  return can(user?.role, resource, action);
}

interface CanProps {
  resource: Resource;
  action: Action;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Declarative component for conditional rendering based on action permission.
 */
export function Can({ resource, action, children, fallback = null }: CanProps) {
  const allowed = useCan(resource, action);
  if (!allowed) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
