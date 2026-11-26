import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getStoredToken, clearStoredAuth, apiFetch } from "../utils/api";
import { normalizeRole, ROLE_DEFINITIONS } from "../config/roles";

export interface User {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  role: string;
  epfNumber?: string;
  status?: string;
  mustChangePassword?: boolean;
}

export type ActionPerms = { add: boolean; view: boolean; edit: boolean; delete: boolean };
export type EffectivePermissions = Record<string, ActionPerms>;

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  effectivePermissions: EffectivePermissions;
  permissionsLoaded: boolean;
  login: (token: string, user: User) => void;
  updateUser: (updatedUser: Partial<User>) => void;
  logout: () => void;
  getRoleHomeRoute: (role?: string) => string;
  refreshPermissions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const getRoleHomeRoute = (role?: string): string => {
  if (!role) return "/admin/dashboard";
  const canonical = normalizeRole(role);
  return ROLE_DEFINITIONS[canonical]?.homeRoute || "/admin/dashboard";
};

// Super admin always has full access on everything
function superAdminFullPerms(): EffectivePermissions {
  const modules = [
    "dashboard","tender_records","tender_information","bidder_details","manage_tender",
    "bonds","remarks_status","suppliers","documents","reports","user_management","audit_log","access_rights"
  ];
  const perms: EffectivePermissions = {};
  for (const m of modules) perms[m] = { add: true, view: true, edit: true, delete: true };
  return perms;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(() => {
    const s = sessionStorage.getItem("user");
    if (s) { try { return JSON.parse(s); } catch { return null; } }
    return null;
  });
  const [effectivePermissions, setEffectivePermissions] = useState<EffectivePermissions>({});
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);

  const loadPermissions = useCallback(async (currentUser?: User | null) => {
    const u = currentUser ?? user;
    if (!u || !getStoredToken()) { setEffectivePermissions({}); setPermissionsLoaded(true); return; }
    const canonical = normalizeRole(u.role);
    if (canonical === "super_admin") {
      setEffectivePermissions(superAdminFullPerms());
      setPermissionsLoaded(true);
      return;
    }
    try {
      const res = await apiFetch("/api/access-rights/me");
      if (res.ok) {
        const data = await res.json();
        setEffectivePermissions(data.permissions || {});
      } else {
        setEffectivePermissions({});
      }
    } catch {
      setEffectivePermissions({});
    } finally {
      setPermissionsLoaded(true);
    }
  }, [user]);

  // Load permissions on mount if already logged in
  useEffect(() => {
    if (user && token) { loadPermissions(user); }
    else { setPermissionsLoaded(true); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    sessionStorage.setItem("authToken", newToken);
    sessionStorage.setItem("user", JSON.stringify(newUser));
    // Load permissions immediately after login
    setTimeout(() => loadPermissions(newUser), 0);
  };

  const updateUser = (updatedFields: Partial<User>) => {
    setUser(prev => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      sessionStorage.setItem("user", JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
    setEffectivePermissions({});
    setPermissionsLoaded(false);
    clearStoredAuth();
  };

  const refreshPermissions = useCallback(() => loadPermissions(), [loadPermissions]);

  return (
    <AuthContext.Provider value={{
      user, token,
      isAuthenticated: Boolean(token && user),
      effectivePermissions, permissionsLoaded,
      login, updateUser, logout, getRoleHomeRoute,
      refreshPermissions
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
