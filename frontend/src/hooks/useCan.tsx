/**
 * useCan hook & <Can> component
 * Reads effective permissions from AuthContext (loaded from /api/access-rights/me on login).
 * Falls back to the static config while permissions are loading.
 *
 * Usage:
 *   const canDelete = useCan("tender_records", "delete");
 *   <Can module="tender_records" action="delete"><button>Delete</button></Can>
 */
import React from "react";
import { useAuth } from "../context/AuthContext";
import { normalizeRole } from "../config/roles";
import { can as staticCan, Resource, Action } from "../config/permissions";
import type { ModuleKey } from "../config/modules";

// Support both old Resource keys and new module keys
export type PermModule = ModuleKey | Resource;
export type PermAction = Action;

export function useCan(moduleOrResource: PermModule, action: PermAction): boolean {
  const { user, effectivePermissions, permissionsLoaded } = useAuth();
  if (!user) return false;

  const canonical = normalizeRole(user.role);

  // super_admin always has full access
  if (canonical === "super_admin") return true;

  // While loading, use static fallback so UI is not blank
  if (!permissionsLoaded) {
    return staticCan(user.role, moduleOrResource as Resource, action);
  }

  const modPerms = effectivePermissions[moduleOrResource];
  if (!modPerms) {
    // Try old-style resource key as fallback
    return staticCan(user.role, moduleOrResource as Resource, action);
  }
  return Boolean(modPerms[action]);
}

// Component
export interface CanProps {
  module?: PermModule;
  resource?: Resource;
  action: PermAction;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function Can({ module, resource, action, children, fallback = null }: CanProps) {
  const target = (resource || module) as PermModule;
  const allowed = useCan(target, action);
  return <>{allowed ? children : fallback}</>;
}

// Backward-compatible default export of useCan
export default useCan;
