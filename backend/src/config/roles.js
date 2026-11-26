/**
 * Single Source of Truth for Roles & Action-Based Permissions (Backend)
 *
 * 7 Standard Roles:
 * 1. super_admin  (Super Admin)
 * 2. admin        (Admin)
 * 3. ce_com       (CE COM)
 * 4. clerk1       (Clerk 1)
 * 5. clerk2       (Clerk 2)
 * 6. clerk3       (Clerk 3)
 * 7. procurement  (Procurement)
 */

const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  CE_COM: 'ce_com',
  CLERK1: 'clerk1',
  CLERK2: 'clerk2',
  CLERK3: 'clerk3',
  PROCUREMENT: 'procurement',
  USER: 'procurement' // Backward-compatibility alias
};

const ROLE_DEFINITIONS = {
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
  }
};

/**
 * Normalizes any role input (e.g. 'Super Admin', 'super_admin', 'CECOM', 'clerk 1')
 * into one of the 7 canonical keys:
 * super_admin, admin, ce_com, clerk1, clerk2, clerk3, procurement.
 */
function normalizeRole(role) {
  if (!role) return 'procurement';
  const clean = String(role).trim().toLowerCase();

  for (const [key, def] of Object.entries(ROLE_DEFINITIONS)) {
    if (clean === key) return key;
    if (clean === def.label.toLowerCase()) return key;
    if (def.legacyAliases && def.legacyAliases.includes(clean)) return key;
  }

  // Fallbacks
  if (clean.includes('super')) return 'super_admin';
  if (clean.includes('admin')) return 'admin';
  if (clean.includes('ce') || clean.includes('com')) return 'ce_com';
  if (clean.includes('1')) return 'clerk1';
  if (clean.includes('2')) return 'clerk2';
  if (clean.includes('3') || clean.includes('4')) return 'clerk3';
  if (clean.includes('clerk')) return 'clerk1';
  if (clean.includes('procurement')) return 'procurement';
  if (clean.includes('user')) return 'procurement';

  return 'procurement';
}

/**
 * Action-based Permission Matrix:
 * permissions[role][resource] = ['add', 'view', 'edit', 'delete']
 *
 * Resources:
 * - records (tenders)
 * - suppliers (bidders)
 * - documents (uploads)
 * - users
 * - audits (audit log)
 * - dashboards
 * - reports (exports)
 * - categories
 * - departments
 * - staff
 * - committees
 */
const PERMISSIONS = {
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
    users: ['add', 'view', 'edit', 'delete'], // Cannot touch super_admin (enforced in controller)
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
    records: ['add', 'view', 'edit'], // NO delete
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
    records: ['add', 'view', 'edit'], // NO delete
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
    records: ['add', 'view', 'edit'], // NO delete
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
    records: ['view'], // Basic view only, no export
    suppliers: ['view'],
    documents: ['view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: [], // No export
    categories: ['view'],
    departments: ['view'],
    staff: ['view'],
    committees: ['view']
  },
  user: {
    records: ['view'], // Basic view only, no export
    suppliers: ['view'],
    documents: ['view'],
    users: [],
    audits: [],
    dashboards: ['view'],
    reports: [], // No export
    categories: ['view'],
    departments: ['view'],
    staff: ['view'],
    committees: ['view']
  }
};

/**
 * Checks whether a given role has action permission on a resource.
 * @param {string} role - raw or canonical role string
 * @param {string} resource - resource name ('records', 'users', etc.)
 * @param {string} action - action ('add', 'view', 'edit', 'delete')
 * @returns {boolean}
 */
function can(role, resource, action) {
  if (!role || !resource || !action) return false;
  const canonicalRole = normalizeRole(role);
  const resourcePerms = PERMISSIONS[canonicalRole]?.[resource];
  if (!Array.isArray(resourcePerms)) return false;
  return resourcePerms.includes(action.toLowerCase().trim());
}

/**
 * Returns an array of roles that possess a given permission on a resource.
 * Useful for backwards-compatible route authorization lists.
 */
function getRolesWithPermission(resource, action) {
  const result = [];
  for (const roleKey of Object.keys(PERMISSIONS)) {
    if (can(roleKey, resource, action)) {
      result.push(roleKey);
      // also push legacy display name for compatibility with raw strings
      const def = ROLE_DEFINITIONS[roleKey];
      if (def?.label) result.push(def.label);
      if (def?.legacyAliases) result.push(...def.legacyAliases);
    }
  }
  return [...new Set(result)];
}

// Backward-compatible PERMISSIONS map for legacy routes/tests that import { PERMISSIONS }
const LEGACY_PERMISSIONS = {
  add: ['Admin', 'Super Admin', 'Procurement', 'Clerk', 'Clerk 1', 'Clerk 2', 'Clerk 3', 'Clerk 4'],
  edit: ['Admin', 'Super Admin', 'Procurement', 'Clerk', 'Clerk 1', 'Clerk 2', 'Clerk 3', 'Clerk 4'],
  delete: ['Admin', 'Super Admin'],
  view: ['Admin', 'Super Admin', 'Procurement', 'Clerk', 'Clerk 1', 'Clerk 2', 'Clerk 3', 'Clerk 4', 'CECOM', 'User']
};

module.exports = {
  ROLES,
  ROLE_DEFINITIONS,
  normalizeRole,
  PERMISSIONS,
  can,
  getRolesWithPermission,
  // Backward compatibility exports:
  RESOURCES: Object.keys(PERMISSIONS.super_admin),
  PERMISSIONS: LEGACY_PERMISSIONS,
  ACTION_PERMISSIONS: PERMISSIONS
};
