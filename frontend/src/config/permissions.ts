import { CanonicalRole, normalizeRole } from './roles';

/**
 * Action-based Permission Matrix (Frontend)
 * permissions[role][resource] = ['add', 'view', 'edit', 'delete']
 */

export type Action = 'add' | 'view' | 'edit' | 'delete';
export type Resource =
  | 'records'
  | 'suppliers'
  | 'documents'
  | 'users'
  | 'audits'
  | 'dashboards'
  | 'reports'
  | 'categories'
  | 'departments'
  | 'staff'
  | 'committees';

export const PERMISSIONS: Record<CanonicalRole, Record<Resource, Action[]>> = {
  super_admin: {
    records: ['add', 'view', 'edit', 'delete'],
    suppliers: ['add', 'view', 'edit', 'delete'],
    documents: ['add', 'view', 'edit', 'delete'],
    users: ['add', 'view', 'edit', 'delete'],
    audits: ['view'],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['add', 'view', 'edit', 'delete'],
    departments: ['add', 'view', 'edit', 'delete'],
    staff: ['add', 'view', 'edit', 'delete'],
    committees: ['add', 'view', 'edit', 'delete']
  },
  admin: {
    records: ['add', 'view', 'edit', 'delete'],
    suppliers: ['add', 'view', 'edit', 'delete'],
    documents: ['add', 'view', 'edit', 'delete'],
    users: ['add', 'view', 'edit', 'delete'],
    audits: ['view'],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['add', 'view', 'edit', 'delete'],
    departments: ['add', 'view', 'edit', 'delete'],
    staff: ['add', 'view', 'edit', 'delete'],
    committees: ['add', 'view', 'edit', 'delete']
  },
  ce_com: {
    records: ['view'],
    suppliers: ['view'],
    documents: ['view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['view'],
    departments: ['view'],
    staff: ['view'],
    committees: ['view']
  },
  clerk1: {
    records: ['add', 'view', 'edit'],
    suppliers: ['add', 'view'],
    documents: ['add', 'view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['add', 'view', 'edit'],
    departments: ['add', 'view', 'edit'],
    staff: ['add', 'view', 'edit'],
    committees: ['add', 'view']
  },
  clerk2: {
    records: ['add', 'view', 'edit'],
    suppliers: ['add', 'view'],
    documents: ['add', 'view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['add', 'view', 'edit'],
    departments: ['add', 'view', 'edit'],
    staff: ['add', 'view', 'edit'],
    committees: ['add', 'view']
  },
  clerk3: {
    records: ['add', 'view', 'edit'],
    suppliers: ['add', 'view'],
    documents: ['add', 'view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: ['view'],
    categories: ['add', 'view', 'edit'],
    departments: ['add', 'view', 'edit'],
    staff: ['add', 'view', 'edit'],
    committees: ['add', 'view']
  },
  procurement: {
    records: ['view'],
    suppliers: ['view'],
    documents: ['view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: [],
    categories: ['view'],
    departments: ['view'],
    staff: ['view'],
    committees: ['view']
  },
  user: {
    records: ['view'],
    suppliers: ['view'],
    documents: ['view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: [],
    categories: ['view'],
    departments: ['view'],
    staff: ['view'],
    committees: ['view']
  }
};

/**
 * Checks whether a role can perform an action on a resource.
 */
export function can(role: string | null | undefined, resource: Resource, action: Action): boolean {
  if (!role) return false;
  const canonical = normalizeRole(role);
  const resourcePerms = PERMISSIONS[canonical]?.[resource];
  if (!resourcePerms) return false;
  return resourcePerms.includes(action);
}
