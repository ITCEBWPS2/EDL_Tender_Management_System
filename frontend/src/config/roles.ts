/**
 * Single Source of Truth for Roles (Frontend)
 *
 * 7 Standard Roles:
 * 1. super_admin (Super Admin)
 * 2. admin       (Admin)
 * 3. ce_com      (CE COM)
 * 4. clerk1      (Clerk 1)
 * 5. clerk2      (Clerk 2)
 * 6. clerk3      (Clerk 3)
 * 7. user        (User)
 */

export type CanonicalRole =
  | 'super_admin'
  | 'admin'
  | 'ce_com'
  | 'clerk1'
  | 'clerk2'
  | 'clerk3'
  | 'procurement'
  | 'user';

export interface RoleDefinition {
  key: CanonicalRole;
  label: string;
  badge: string;
  homeRoute: string;
  legacyAliases: string[];
}

export const ROLE_DEFINITIONS: Record<CanonicalRole, RoleDefinition> = {
  super_admin: {
    key: 'super_admin',
    label: 'Super Admin',
    badge: 'Super Admin',
    homeRoute: '/admin/dashboard',
    legacyAliases: ['super admin']
  },
  admin: {
    key: 'admin',
    label: 'Admin',
    badge: 'Admin',
    homeRoute: '/admin/dashboard',
    legacyAliases: ['admin']
  },
  ce_com: {
    key: 'ce_com',
    label: 'CE COM',
    badge: 'CE COM',
    homeRoute: '/cecom/dashboard',
    legacyAliases: ['cecom', 'c.com user', 'c.com', 'ce-com']
  },
  clerk1: {
    key: 'clerk1',
    label: 'Clerk 1',
    badge: 'Clerk 1',
    homeRoute: '/clerk/dashboard',
    legacyAliases: ['clerk 1', 'clerk', 'commercial user']
  },
  clerk2: {
    key: 'clerk2',
    label: 'Clerk 2',
    badge: 'Clerk 2',
    homeRoute: '/clerk/clerk2/tenders',
    legacyAliases: ['clerk 2']
  },
  clerk3: {
    key: 'clerk3',
    label: 'Clerk 3',
    badge: 'Clerk 3',
    homeRoute: '/clerk/clerk3/tenders',
    legacyAliases: ['clerk 3', 'clerk 4']
  },
  procurement: {
    key: 'procurement',
    label: 'Procurement',
    badge: 'Procurement',
    homeRoute: '/procurement/dashboard',
    legacyAliases: ['procurement', 'user', 'standard user']
  },
  user: {
    key: 'procurement',
    label: 'Procurement',
    badge: 'Procurement',
    homeRoute: '/procurement/dashboard',
    legacyAliases: ['procurement', 'user', 'standard user']
  }
};

/**
 * Normalizes any role input (e.g. 'Super Admin', 'super_admin', 'CECOM', 'clerk 1', 'user', 'procurement')
 * into one of the canonical keys.
 */
export function normalizeRole(role?: string | null): CanonicalRole {
  if (!role) return 'procurement';
  const clean = role.trim().toLowerCase();

  for (const [key, def] of Object.entries(ROLE_DEFINITIONS)) {
    if (clean === key) return (key === 'user' ? 'procurement' : key) as CanonicalRole;
    if (clean === def.label.toLowerCase()) return (key === 'user' ? 'procurement' : key) as CanonicalRole;
    if (def.legacyAliases && def.legacyAliases.includes(clean)) return (key === 'user' ? 'procurement' : key) as CanonicalRole;
  }

  if (clean.includes('super')) return 'super_admin';
  if (clean.includes('admin')) return 'admin';
  if (clean.includes('ce') || clean.includes('com')) return 'ce_com';
  if (clean.includes('1')) return 'clerk1';
  if (clean.includes('2')) return 'clerk2';
  if (clean.includes('3') || clean.includes('4')) return 'clerk3';
  if (clean.includes('procurement') || clean.includes('user')) return 'procurement';
  if (clean.includes('clerk')) return 'clerk1';

  return 'procurement';
}

/**
 * Returns the formatted display label for the role badge.
 */
export function getRoleBadgeLabel(role?: string | null): string {
  const canonical = normalizeRole(role);
  return ROLE_DEFINITIONS[canonical]?.badge || 'Procurement';
}
