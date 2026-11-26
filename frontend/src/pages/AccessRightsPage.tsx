import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck, Save, RefreshCw, X, Info,
  LayoutGrid, List, Lock, Check, Minus, AlertTriangle
} from "lucide-react";
import { apiFetch } from "../utils/api";
import { MODULES, LOCKED_MODULES } from "../config/modules";
import { useAuth } from "../context/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────
type Action = "add" | "view" | "edit" | "delete";
type ActionPerms = Record<Action, boolean>;
type RolePerms = Record<string, ActionPerms>;
type AllPerms = Record<string, RolePerms>;

interface UpdatedBy { name: string; email: string }
interface RoleMeta { updatedBy: UpdatedBy | null; updatedAt: string | null }

const EDITABLE_ROLES = ["admin","ce_com","clerk1","clerk2","clerk3","user"];
const ROLE_LABELS: Record<string, string> = {
  admin: "Admin", ce_com: "CE COM", clerk1: "Clerk 1",
  clerk2: "Clerk 2", clerk3: "Clerk 3", user: "User"
};
const ACTIONS: Action[] = ["add","view","edit","delete"];
const ACTION_LABELS: Record<Action, string> = { add:"Add", view:"View", edit:"Edit", delete:"Delete" };

const EMPTY_PERMS: ActionPerms = { add:false, view:false, edit:false, delete:false };

function emptyRolePerms(): RolePerms {
  const r: RolePerms = {};
  for (const m of MODULES) r[m.key] = { ...EMPTY_PERMS };
  return r;
}

// Toast
let _toastTimer: ReturnType<typeof setTimeout>;
function Toast({ msg, type, onClose }: { msg: string; type: "success"|"error"; onClose: () => void }) {
  const bg = type === "success" ? "bg-green-600" : "bg-red-600";
  return (
    <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-white text-sm font-medium animate-in slide-in-from-top-2 duration-300 ${bg}`}>
      {type === "success" ? <Check className="w-4 h-4 shrink-0"/> : <AlertTriangle className="w-4 h-4 shrink-0"/>}
      <span>{msg}</span>
      <button onClick={onClose} className="ml-2 opacity-70 hover:opacity-100"><X className="w-4 h-4"/></button>
    </div>
  );
}

// Confirm modal
function ConfirmModal({ title, body, onConfirm, onCancel }: { title: string; body: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-amber-600"/>
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-500 mt-0.5">{body}</p>
          </div>
        </div>
        <div className="flex gap-3 justify-end pt-2">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-2 text-sm font-medium text-white bg-[#bd5d2a] rounded-lg hover:bg-[#a04e22] transition-colors">Confirm</button>
        </div>
      </div>
    </div>
  );
}

// Skeleton row
function SkeletonRow({ cols }: { cols: number }) {
  return (
    <tr className="border-b border-slate-100">
      <td className="px-4 py-3"><div className="h-4 bg-slate-200 rounded w-40 animate-pulse"/></td>
      {Array.from({length: cols}).map((_,i) => (
        <td key={i} className="px-4 py-3 text-center"><div className="h-5 w-5 bg-slate-200 rounded mx-auto animate-pulse"/></td>
      ))}
    </tr>
  );
}

// Checkbox toggle
function Perm({ checked, onChange, locked }: { checked: boolean; onChange: (v: boolean) => void; locked?: boolean }) {
  return (
    <button
      type="button"
      disabled={locked}
      onClick={() => !locked && onChange(!checked)}
      className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all mx-auto ${
        locked ? "bg-slate-100 border-slate-200 cursor-not-allowed opacity-60" :
        checked ? "bg-[#bd5d2a] border-[#bd5d2a] hover:bg-[#a04e22] hover:border-[#a04e22]" :
        "bg-white border-slate-300 hover:border-[#bd5d2a]"
      }`}
      title={locked ? "Locked" : checked ? "Revoke" : "Grant"}
    >
      {checked && <Check className="w-3.5 h-3.5 text-white"/>}
    </button>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
export function AccessRightsPage() {
  const { user, refreshPermissions } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [allPerms, setAllPerms] = useState<AllPerms>({});
  const [metaByRole, setMetaByRole] = useState<Record<string, RoleMeta>>({});
  const [selectedRole, setSelectedRole] = useState<string>("admin");
  const [editedPerms, setEditedPerms] = useState<RolePerms>(emptyRolePerms());
  const [savedPerms, setSavedPerms] = useState<RolePerms>(emptyRolePerms());
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"single"|"matrix">("single");
  const [toast, setToast] = useState<{msg: string; type: "success"|"error"} | null>(null);
  const [confirm, setConfirm] = useState<{title: string; body: string; onConfirm: () => void} | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const showToast = (msg: string, type: "success"|"error" = "success") => {
    setToast({ msg, type });
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => setToast(null), 4000);
  };

  // Warn on unsaved changes via beforeunload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Load all permissions
  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiFetch("/api/access-rights");
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to load access rights (HTTP ${res.status})`);
      }
      const data = await res.json();
      const rawPermissions = (data && data.permissions) ? data.permissions : {};
      const rolesList = (data && Array.isArray(data.roles)) ? data.roles : EDITABLE_ROLES;

      // Normalize permissions per role: each role should map moduleKey -> ActionPerms
      const permsMap: AllPerms = {};
      const meta: Record<string, RoleMeta> = {};

      for (const role of rolesList) {
        const roleEntry = rawPermissions[role] || {};
        const rolePerms = roleEntry.permissions || roleEntry;
        permsMap[role] = rolePerms || emptyRolePerms();
        meta[role] = {
          updatedBy: roleEntry.updatedBy || null,
          updatedAt: roleEntry.updatedAt || null
        };
      }

      setAllPerms(permsMap);
      setMetaByRole(meta);

      // Init edited state for selected role
      const currentRolePerms = permsMap[selectedRole] || emptyRolePerms();
      setEditedPerms(JSON.parse(JSON.stringify(currentRolePerms)));
      setSavedPerms(JSON.parse(JSON.stringify(currentRolePerms)));
      setIsDirty(false);
    } catch (e: any) {
      console.error("AccessRights loadAll error:", e);
      setFetchError(e.message || "Failed to load access rights configuration");
    } finally {
      setIsLoading(false);
    }
  }, [selectedRole]);

  useEffect(() => { loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Switch role — warn if dirty
  const switchRole = (role: string) => {
    if (isDirty) {
      setConfirm({
        title: "Unsaved Changes",
        body: "You have unsaved changes for this role. Discard them?",
        onConfirm: () => {
          setSelectedRole(role);
          const rp = allPerms[role] as RolePerms || emptyRolePerms();
          setEditedPerms(JSON.parse(JSON.stringify(rp)));
          setSavedPerms(JSON.parse(JSON.stringify(rp)));
          setIsDirty(false);
          setConfirm(null);
        },
      });
    } else {
      setSelectedRole(role);
      const rp = allPerms[role] as RolePerms || emptyRolePerms();
      setEditedPerms(JSON.parse(JSON.stringify(rp)));
      setSavedPerms(JSON.parse(JSON.stringify(rp)));
    }
  };

  const togglePerm = (moduleKey: string, action: Action, value: boolean) => {
    setEditedPerms(prev => {
      const next = JSON.parse(JSON.stringify(prev)) as RolePerms;
      if (!next[moduleKey]) next[moduleKey] = { ...EMPTY_PERMS };
      next[moduleKey][action] = value;
      // add/edit/delete implies view
      if ((action === "add" || action === "edit" || action === "delete") && value) {
        next[moduleKey].view = true;
      }
      setIsDirty(JSON.stringify(next) !== JSON.stringify(savedPerms));
      return next;
    });
  };

  const setRowPreset = (moduleKey: string, preset: "full"|"view"|"none") => {
    setEditedPerms(prev => {
      const next = JSON.parse(JSON.stringify(prev)) as RolePerms;
      if (!next[moduleKey]) next[moduleKey] = { ...EMPTY_PERMS };
      if (preset === "full")  next[moduleKey] = { add:true,  view:true,  edit:true,  delete:true  };
      if (preset === "view")  next[moduleKey] = { add:false, view:true,  edit:false, delete:false };
      if (preset === "none")  next[moduleKey] = { add:false, view:false, edit:false, delete:false };
      setIsDirty(JSON.stringify(next) !== JSON.stringify(savedPerms));
      return next;
    });
  };

  const toggleColumn = (action: Action, value: boolean) => {
    setEditedPerms(prev => {
      const next = JSON.parse(JSON.stringify(prev)) as RolePerms;
      for (const m of MODULES) {
        if (LOCKED_MODULES.includes(m.key)) continue;
        if (!next[m.key]) next[m.key] = { ...EMPTY_PERMS };
        next[m.key][action] = value;
        if ((action === "add" || action === "edit" || action === "delete") && value) {
          next[m.key].view = true;
        }
      }
      setIsDirty(JSON.stringify(next) !== JSON.stringify(savedPerms));
      return next;
    });
  };

  const doSave = async () => {
    setIsSaving(true);
    try {
      const res = await apiFetch(`/api/access-rights/${selectedRole}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: editedPerms })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to save");
      }
      await res.json().catch(() => ({}));
      setSavedPerms(JSON.parse(JSON.stringify(editedPerms)));
      setIsDirty(false);
      setAllPerms(prev => ({ ...prev, [selectedRole]: editedPerms }));
      setMetaByRole(prev => ({ ...prev, [selectedRole]: { updatedBy: { name: user?.name || "", email: user?.email || "" }, updatedAt: new Date().toISOString() } }));
      showToast(`Permissions for ${ROLE_LABELS[selectedRole]} saved successfully!`);
      refreshPermissions();
    } catch (e: any) {
      showToast(e.message || "Failed to save", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    // Check if any perms were REMOVED to trigger confirm
    let removedAccess = false;
    for (const m of MODULES) {
      const old = savedPerms[m.key] || EMPTY_PERMS;
      const nw = editedPerms[m.key] || EMPTY_PERMS;
      for (const a of ACTIONS) {
        if (old[a] && !nw[a]) { removedAccess = true; break; }
      }
      if (removedAccess) break;
    }
    if (removedAccess) {
      setConfirm({
        title: "Remove Access?",
        body: `You are removing some permissions from ${ROLE_LABELS[selectedRole]}. Users with this role will lose access immediately on next request. Confirm?`,
        onConfirm: () => { setConfirm(null); doSave(); }
      });
    } else {
      doSave();
    }
  };

  const handleReset = () => {
    setConfirm({
      title: "Reset to Default?",
      body: `This will reset ${ROLE_LABELS[selectedRole]}'s permissions to the original system defaults. Are you sure?`,
      onConfirm: async () => {
        setConfirm(null);
        setIsSaving(true);
        try {
          const res = await apiFetch(`/api/access-rights/${selectedRole}/reset`, { method: "POST" });
          if (!res.ok) throw new Error("Reset failed");
          const data = await res.json();
          const rp = data.permissions as RolePerms;
          setEditedPerms(JSON.parse(JSON.stringify(rp)));
          setSavedPerms(JSON.parse(JSON.stringify(rp)));
          setAllPerms(prev => ({ ...prev, [selectedRole]: rp }));
          setIsDirty(false);
          showToast(`${ROLE_LABELS[selectedRole]} reset to defaults.`);
          refreshPermissions();
        } catch (e: any) {
          showToast(e.message || "Reset failed", "error");
        } finally {
          setIsSaving(false);
        }
      }
    });
  };

  const handleCancel = () => {
    const rp = allPerms[selectedRole] as RolePerms || emptyRolePerms();
    setEditedPerms(JSON.parse(JSON.stringify(rp)));
    setIsDirty(false);
  };

  // Plain-language summary
  const buildSummary = () => {
    const canFull: string[] = [], canView: string[] = [], canAdd: string[] = [], noAccess: string[] = [];
    for (const m of MODULES) {
      if (LOCKED_MODULES.includes(m.key)) continue;
      const p = editedPerms[m.key] || EMPTY_PERMS;
      if (p.add && p.view && p.edit && p.delete) canFull.push(m.label);
      else if (p.add && p.view && p.edit) canAdd.push(m.label);
      else if (p.view && !p.add && !p.edit) canView.push(m.label);
      else if (!p.view) noAccess.push(m.label);
    }
    const parts: string[] = [];
    if (canFull.length) parts.push(`Full access: ${canFull.join(", ")}`);
    if (canAdd.length) parts.push(`Add & Edit: ${canAdd.join(", ")}`);
    if (canView.length) parts.push(`View only: ${canView.join(", ")}`);
    if (noAccess.length) parts.push(`No access: ${noAccess.join(", ")}`);
    return parts.length ? parts.join(" · ") : "No permissions assigned.";
  };

  const meta = metaByRole[selectedRole];

  // ─── All-roles matrix ─────────────────────────────────────────────────────
  const MatrixView = () => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200">
            <th className="px-4 py-3 text-left font-semibold text-slate-600 w-44 sticky left-0 bg-slate-50 z-10">Module</th>
            {EDITABLE_ROLES.map(role => (
              <th key={role} colSpan={4} className="px-2 py-3 text-center font-semibold text-slate-700 border-l border-slate-200">
                {ROLE_LABELS[role]}
              </th>
            ))}
          </tr>
          <tr className="bg-slate-50/70 border-b border-slate-200">
            <th className="px-4 py-2 text-left sticky left-0 bg-slate-50/70 z-10"></th>
            {EDITABLE_ROLES.map(role =>
              ACTIONS.map(a => (
                <th key={`${role}-${a}`} className="px-1 py-2 text-center font-medium text-slate-500 border-l border-slate-100 first:border-l-slate-200">
                  {ACTION_LABELS[a][0]}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody>
          {MODULES.map((m, idx) => (
            <tr key={m.key} className={`border-b border-slate-100 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}`}>
              <td className="px-4 py-2.5 font-medium text-slate-800 sticky left-0 bg-inherit z-10">
                <div>{m.label}</div>
                {LOCKED_MODULES.includes(m.key) && <div className="flex items-center gap-1 mt-0.5"><Lock className="w-3 h-3 text-slate-400"/><span className="text-[10px] text-slate-400">Locked</span></div>}
              </td>
              {EDITABLE_ROLES.map(role =>
                ACTIONS.map(a => {
                  const locked = LOCKED_MODULES.includes(m.key);
                  const checked = Boolean((allPerms[role] as RolePerms)?.[m.key]?.[a as Action]);
                  return (
                    <td key={`${role}-${a}`} className="px-1 py-2 text-center border-l border-slate-100 first:border-l-slate-200">
                      {locked ? (
                        <div className="w-5 h-5 rounded mx-auto flex items-center justify-center bg-slate-100">
                          <Lock className="w-3 h-3 text-slate-300"/>
                        </div>
                      ) : checked ? (
                        <div className="w-5 h-5 rounded bg-[#bd5d2a]/15 mx-auto flex items-center justify-center">
                          <Check className="w-3 h-3 text-[#bd5d2a]"/>
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded bg-slate-100/60 mx-auto flex items-center justify-center">
                          <Minus className="w-3 h-3 text-slate-300"/>
                        </div>
                      )}
                    </td>
                  );
                })
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  // ─── Column "Select All" state ─────────────────────────────────────────────
  const colAllChecked = (action: Action) => MODULES.filter(m => !LOCKED_MODULES.includes(m.key)).every(m => editedPerms[m.key]?.[action]);
  const colSomeChecked = (action: Action) => MODULES.filter(m => !LOCKED_MODULES.includes(m.key)).some(m => editedPerms[m.key]?.[action]);

  // ─── JSX ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)}/>}
      {/* Confirm modal */}
      {confirm && <ConfirmModal title={confirm.title} body={confirm.body} onConfirm={confirm.onConfirm} onCancel={() => setConfirm(null)}/>}

      {/* Page title */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{textShadow:"0 1px 6px rgba(0,0,0,0.55)"}}>Access Rights</h1>
          <p className="text-white/70 text-sm mt-1" style={{textShadow:"0 1px 4px rgba(0,0,0,0.4)"}}>
            Manage role-based permissions for each module
          </p>
        </div>
        {/* View toggle */}
        <div className="flex bg-white/20 backdrop-blur-sm rounded-lg p-1 gap-1 shrink-0">
          <button onClick={() => setViewMode("single")} className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === "single" ? "bg-white text-slate-800 shadow-sm" : "text-white/80 hover:text-white"}`}>
            <List className="w-4 h-4"/> Role view
          </button>
          <button onClick={() => setViewMode("matrix")} className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === "matrix" ? "bg-white text-slate-800 shadow-sm" : "text-white/80 hover:text-white"}`}>
            <LayoutGrid className="w-4 h-4"/> All roles
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-5 py-4 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            onClick={() => loadAll()}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg text-xs font-semibold transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* ─── MATRIX VIEW ─────────────────────────────────────────────────────── */}
      {viewMode === "matrix" && (
        <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-lg border border-white/20 p-6 space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="p-2 bg-[#bd5d2a]/10 rounded-lg"><ShieldCheck className="w-5 h-5 text-[#bd5d2a]"/></div>
            <div><h2 className="text-lg font-bold text-slate-900">All Roles Matrix</h2>
              <p className="text-xs text-slate-500">Read-only overview of all current permissions</p></div>
          </div>
          {isLoading ? (
            <div className="h-64 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#bd5d2a]"/></div>
          ) : <MatrixView/>}
        </div>
      )}

      {/* ─── SINGLE ROLE VIEW ────────────────────────────────────────────────── */}
      {viewMode === "single" && (
        <>
          {/* Super Admin info card */}
          <div className="bg-gradient-to-r from-slate-800/80 to-slate-700/80 backdrop-blur-sm rounded-xl border border-white/10 px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-[#bd5d2a] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-white"/>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Super Admin — Full Access (Locked)</p>
              <p className="text-xs text-white/60 mt-0.5">Super Admin has unrestricted access to all modules. This cannot be changed.</p>
            </div>
          </div>

          {/* Role tabs */}
          <div className="flex flex-wrap gap-2">
            {EDITABLE_ROLES.map(role => (
              <button
                key={role}
                onClick={() => switchRole(role)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                  selectedRole === role
                    ? "bg-[#bd5d2a] text-white border-[#bd5d2a] shadow-md"
                    : "bg-white/90 text-slate-700 border-slate-200 hover:border-[#bd5d2a] hover:text-[#bd5d2a]"
                }`}
              >
                {ROLE_LABELS[role]}
                {selectedRole === role && isDirty && <span className="ml-2 w-2 h-2 bg-amber-300 rounded-full inline-block"/>}
              </button>
            ))}
          </div>

          {/* Permissions card */}
          <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-lg border border-white/20">
            {/* Card header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#bd5d2a]/10 rounded-lg"><ShieldCheck className="w-5 h-5 text-[#bd5d2a]"/></div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{ROLE_LABELS[selectedRole]} Permissions</h2>
                  {meta?.updatedBy && (
                    <p className="text-xs text-slate-500">
                      Last updated by <strong>{meta.updatedBy.name}</strong>
                      {meta.updatedAt && <> on {new Date(meta.updatedAt).toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</>}
                    </p>
                  )}
                </div>
              </div>
              {isDirty && <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200"><AlertTriangle className="w-3.5 h-3.5"/>Unsaved changes</span>}
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-6 py-3 text-left font-semibold text-slate-600">Module</th>
                    {ACTIONS.map(a => (
                      <th key={a} className="px-4 py-3 text-center font-semibold text-slate-600 w-24">
                        <div className="flex flex-col items-center gap-1.5">
                          <span>{ACTION_LABELS[a]}</span>
                          <button
                            className={`w-5 h-5 rounded border-2 flex items-center justify-center mx-auto transition-all ${
                              colAllChecked(a) ? "bg-[#bd5d2a] border-[#bd5d2a]" :
                              colSomeChecked(a) ? "bg-[#bd5d2a]/30 border-[#bd5d2a]/50" :
                              "bg-white border-slate-300 hover:border-[#bd5d2a]"
                            }`}
                            title={colAllChecked(a) ? "Revoke all" : "Grant all"}
                            onClick={() => toggleColumn(a, !colAllChecked(a))}
                          >
                            {colAllChecked(a) && <Check className="w-3 h-3 text-white"/>}
                            {!colAllChecked(a) && colSomeChecked(a) && <Minus className="w-3 h-3 text-[#bd5d2a]"/>}
                          </button>
                        </div>
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center font-semibold text-slate-600 w-36">Quick Preset</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading
                    ? Array.from({length: 8}).map((_, i) => <SkeletonRow key={i} cols={5}/>)
                    : MODULES.map((m, idx) => {
                        const locked = LOCKED_MODULES.includes(m.key);
                        const p = editedPerms[m.key] || EMPTY_PERMS;
                        const rowAll = ACTIONS.every(a => p[a]);
                        return (
                          <tr key={m.key} className={`border-b border-slate-100 transition-colors ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"} ${!locked ? "hover:bg-[#bd5d2a]/5" : ""}`}>
                            <td className="px-6 py-3">
                              <div className="flex items-start gap-2">
                                {locked && <Lock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0"/>}
                                <div>
                                  <div className="font-medium text-slate-800">{m.label}</div>
                                  <div className="text-xs text-slate-400 mt-0.5">{m.description}</div>
                                </div>
                              </div>
                            </td>
                            {ACTIONS.map(a => (
                              <td key={a} className="px-4 py-3 text-center">
                                <Perm checked={locked ? true : Boolean(p[a as Action])} onChange={v => togglePerm(m.key, a as Action, v)} locked={locked}/>
                              </td>
                            ))}
                            <td className="px-4 py-3">
                              {locked ? (
                                <div className="flex items-center justify-center gap-1 text-xs text-slate-400"><Lock className="w-3 h-3"/>Locked</div>
                              ) : (
                                <select
                                  className="w-full text-xs border border-slate-200 rounded-md px-2 py-1.5 text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-[#bd5d2a]"
                                  value={rowAll ? "full" : (p.view && !p.add && !p.edit && !p.delete) ? "view" : (!p.view && !p.add && !p.edit && !p.delete) ? "none" : "custom"}
                                  onChange={e => { if (e.target.value !== "custom") setRowPreset(m.key, e.target.value as any); }}
                                >
                                  <option value="custom">Custom</option>
                                  <option value="full">Full access</option>
                                  <option value="view">View only</option>
                                  <option value="none">No access</option>
                                </select>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>

            {/* Summary */}
            {!isLoading && (
              <div className="px-6 py-4 border-t border-slate-100 bg-blue-50/50">
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0"/>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">{ROLE_LABELS[selectedRole]}</strong>: {buildSummary()}
                  </p>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white rounded-b-xl">
              <button
                onClick={handleReset}
                disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSaving ? "animate-spin" : ""}`}/> Reset to Default
              </button>
              <div className="flex gap-3">
                <button
                  onClick={handleCancel}
                  disabled={!isDirty || isSaving}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40"
                >
                  <X className="w-4 h-4"/> Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={!isDirty || isSaving}
                  className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#bd5d2a] rounded-lg hover:bg-[#a04e22] transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/> : <Save className="w-4 h-4"/>}
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AccessRightsPage;
