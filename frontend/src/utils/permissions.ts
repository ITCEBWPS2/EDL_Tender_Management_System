import { can as configCan, Resource, Action, PERMISSIONS as MATRIX_PERMISSIONS } from '../config/permissions';
import { normalizeRole } from '../config/roles';

export const PERMISSIONS = MATRIX_PERMISSIONS;

export type PermissionAction = Action;

/**
 * Flexible can helper:
 * Supports:
 * - can(role, resource, action) -> e.g. can(user.role, 'records', 'delete')
 * - can(action, role) -> legacy e.g. can('delete', user.role) (defaults to 'records' resource)
 */
export function can(
  arg1: string | null | undefined,
  arg2?: string | null | undefined,
  arg3?: string | null | undefined
): boolean {
  if (!arg1) return false;

  // If 3 arguments: can(role, resource, action)
  if (arg2 && arg3) {
    return configCan(arg1, arg2 as Resource, arg3 as Action);
  }

  // If 2 arguments: can(action, role) -> legacy format
  const action = arg1.toLowerCase() as Action;
  const role = arg2;
  const canonical = normalizeRole(role);

  // In legacy checks, resource defaults to 'records'
  return configCan(canonical, 'records', action);
}

