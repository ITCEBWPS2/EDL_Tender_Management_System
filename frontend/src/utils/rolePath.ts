import { useAuth } from '../context/AuthContext';

/**
 * Checks whether a given role is part of the clerk-family.
 * Returns true for 'clerk', 'clerk 1', 'clerk 2', 'clerk 3', 'clerk 4', 'commercial user'
 * (case-insensitive and trimmed).
 */
export function isClerkRole(role?: string | null): boolean {
  if (!role) return false;
  const normalized = role.trim().toLowerCase();
  return (
    normalized === 'clerk' ||
    normalized === 'clerk 1' ||
    normalized === 'clerk 2' ||
    normalized === 'clerk 3' ||
    normalized === 'clerk 4' ||
    normalized === 'commercial user'
  );
}

/**
 * Extracts the clerk level (1, 2, 3, 4) from a clerk role.
 * Returns null if not a specific clerk level or not a clerk.
 */
export function getClerkLevel(role?: string | null): 1 | 2 | 3 | 4 | null {
  if (!role) return null;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'clerk 1' || normalized === 'clerk1') return 1;
  if (normalized === 'clerk 2' || normalized === 'clerk2') return 2;
  if (normalized === 'clerk 3' || normalized === 'clerk3') return 3;
  if (normalized === 'clerk 4' || normalized === 'clerk4') return 4;
  return null;
}

/**
 * Returns the URL path prefix corresponding to a user role.
 * Mapping (case-insensitive, trimmed):
 * - 'admin', 'super admin', 'super_admin' -> '/admin'
 * - 'cecom', 'c.com user', 'ce_com' -> '/cecom'
 * - clerk-family ('clerk', 'clerk1', 'clerk 1', 'clerk2', 'clerk 2', etc.) -> '/clerk'
 * - 'user' -> '/user'
 * - default -> '/admin'
 */
export function getRolePrefix(role?: string): string {
  if (!role) return '/admin';
  const normalized = role.trim().toLowerCase();
  if (normalized === 'admin' || normalized === 'super admin' || normalized === 'super_admin') {
    return '/admin';
  }
  if (normalized === 'procurement' || normalized === 'user') {
    return '/procurement';
  }
  if (normalized === 'cecom' || normalized === 'c.com user' || normalized === 'ce_com') {
    return '/cecom';
  }
  if (isClerkRole(role) || normalized.startsWith('clerk')) {
    return '/clerk';
  }
  return '/admin';
}

/**
 * React hook that returns the active user's role prefix and a helper function
 * to prefix any sub-path with the user's role.
 */
export function useRolePath() {
  const { user } = useAuth();
  const prefix = getRolePrefix(user?.role);

  const path = (sub: string): string => {
    if (!sub) return prefix;
    const cleanSub = sub.startsWith('/') ? sub : `/${sub}`;
    return `${prefix}${cleanSub}`;
  };

  return { prefix, path };
}
