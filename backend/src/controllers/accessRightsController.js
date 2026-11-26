const RolePermission = require("../models/RolePermission");
const AuditLog = require("../models/AuditLog");
const { MODULES, LOCKED_MODULES, MODULE_KEYS } = require("../config/modules");
const { normalizeRole } = require("../config/roles");

const VALID_ROLES = ["super_admin","admin","ce_com","clerk1","clerk2","clerk3","user"];

// ─── In-memory cache (60-second TTL) ────────────────────────────────────────
const _cache = { data: null, ts: 0 };
const CACHE_TTL = 60 * 1000;

async function getPermissionsFromDB() {
  const now = Date.now();
  if (_cache.data && (now - _cache.ts) < CACHE_TTL) return _cache.data;
  const docs = await RolePermission.find({}).lean();
  const map = {};
  for (const doc of docs) {
    const perms = {};
    for (const [mod, actions] of Object.entries(doc.permissions instanceof Map ? Object.fromEntries(doc.permissions) : doc.permissions)) {
      perms[mod] = actions;
    }
    map[doc.role] = perms;
  }
  _cache.data = map;
  _cache.ts = now;
  return map;
}

function invalidateCache() { _cache.data = null; _cache.ts = 0; }

/** Used by authorize() middleware — exported for middleware use */
async function canDynamic(role, moduleKey, action) {
  const canonical = normalizeRole(role);
  if (canonical === "super_admin") return true;

  // Resource alias mapping between route resources and DB module keys
  const RESOURCE_TO_MODULE_MAP = {
    records: "tender_records",
    suppliers: "suppliers",
    documents: "documents",
    users: "user_management",
    audits: "audit_log",
    dashboards: "dashboard",
    reports: "reports"
  };

  const dbModuleKey = RESOURCE_TO_MODULE_MAP[moduleKey] || moduleKey;

  const all = await getPermissionsFromDB();
  const perms = all[canonical]?.[dbModuleKey] || all[canonical]?.[moduleKey];

  if (perms && typeof perms[action] === 'boolean') {
    return Boolean(perms[action]);
  }

  // Fallback to static permissions config if DB doesn't have custom overrides
  const { can: staticCan } = require("../config/roles");
  return staticCan(canonical, moduleKey, action);
}

// ─── GET /api/access-rights ─────────────────────────────────────────────────
exports.getAll = async (req, res, next) => {
  try {
    let docs = await RolePermission.find({}).populate("updatedBy","name email").lean();
    if (!docs || docs.length === 0) {
      const DEFAULTS = require("../config/accessRightsDefaults");
      const seedRoles = ["super_admin", "admin", "ce_com", "clerk1", "clerk2", "clerk3", "user"];
      for (const role of seedRoles) {
        const perms = DEFAULTS[role] || {};
        await RolePermission.findOneAndUpdate(
          { role },
          { role, permissions: perms, updatedAt: new Date() },
          { upsert: true, new: true }
        );
      }
      docs = await RolePermission.find({}).populate("updatedBy","name email").lean();
    }
    const byRole = {};
    for (const d of docs) {
      const perms = {};
      const rawPerms = d.permissions instanceof Map ? Object.fromEntries(d.permissions) : d.permissions;
      for (const [mod, actions] of Object.entries(rawPerms)) {
        perms[mod] = actions;
      }
      byRole[d.role] = {
        permissions: perms,
        updatedBy: d.updatedBy ? { name: d.updatedBy.name, email: d.updatedBy.email } : null,
        updatedAt: d.updatedAt
      };
    }
    res.json({ modules: MODULES, roles: VALID_ROLES, permissions: byRole });
  } catch (err) { next(err); }
};

// ─── GET /api/access-rights/me ──────────────────────────────────────────────
exports.getMe = async (req, res, next) => {
  try {
    const role = normalizeRole(req.user.role);
    if (role === "super_admin") {
      const full = {};
      for (const m of MODULES) {
        full[m.key] = { add: true, view: true, edit: true, delete: true };
      }
      return res.json({ role, permissions: full });
    }
    const doc = await RolePermission.findOne({ role }).lean();
    if (!doc) {
      return res.json({ role, permissions: {} });
    }
    const rawPerms = doc.permissions instanceof Map ? Object.fromEntries(doc.permissions) : doc.permissions;
    const perms = {};
    for (const [mod, actions] of Object.entries(rawPerms)) {
      perms[mod] = actions;
    }
    res.json({ role, permissions: perms });
  } catch (err) { next(err); }
};

// ─── PUT /api/access-rights/:role ───────────────────────────────────────────
exports.update = async (req, res, next) => {
  try {
    const { role } = req.params;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: `Invalid role: ${role}` });
    }
    if (role === "super_admin") {
      return res.status(403).json({ message: "Super Admin permissions are locked and cannot be modified." });
    }
    const incomingPerms = req.body.permissions;
    if (!incomingPerms || typeof incomingPerms !== "object") {
      return res.status(400).json({ message: "permissions object is required." });
    }

    // Validate all module keys and boolean values
    for (const [modKey, actions] of Object.entries(incomingPerms)) {
      if (!MODULE_KEYS.has(modKey)) {
        return res.status(400).json({ message: `Unknown module: ${modKey}` });
      }
      if (typeof actions !== "object" || actions === null) {
        return res.status(400).json({ message: `permissions.${modKey} must be an object.` });
      }
      for (const [action, val] of Object.entries(actions)) {
        if (!["add","view","edit","delete"].includes(action)) {
          return res.status(400).json({ message: `Unknown action '${action}' on ${modKey}.` });
        }
        if (typeof val !== "boolean") {
          return res.status(400).json({ message: `permissions.${modKey}.${action} must be boolean.` });
        }
      }
    }

    // Lock access_rights to false for non-super_admin
    if (incomingPerms.access_rights) {
      incomingPerms.access_rights = { add: false, view: false, edit: false, delete: false };
    }

    // Rule: add/edit/delete implies view
    const sanitized = {};
    for (const [modKey, actions] of Object.entries(incomingPerms)) {
      const a = { ...actions };
      if (a.add || a.edit || a.delete) a.view = true;
      sanitized[modKey] = a;
    }

    // Fetch old for audit
    const oldDoc = await RolePermission.findOne({ role }).lean();
    const oldPerms = oldDoc ? (oldDoc.permissions instanceof Map ? Object.fromEntries(oldDoc.permissions) : oldDoc.permissions) : {};

    const doc = await RolePermission.findOneAndUpdate(
      { role },
      { role, permissions: sanitized, updatedBy: req.user._id, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    invalidateCache();

    // Audit log
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "";
    await AuditLog.create({
      user: `${req.user.name} (${req.user.email})`,
      type: "access_rights_change",
      message: `Access rights updated for role '${role}' by ${req.user.name}. Old: ${JSON.stringify(oldPerms)} -> New: ${JSON.stringify(sanitized)}`,
      ip_address: ip,
      ipAddress: ip,
      userAgent: req.headers["user-agent"] || ""
    });

    res.json({ message: `Permissions for '${role}' saved.`, role, permissions: sanitized, updatedAt: doc.updatedAt });
  } catch (err) { next(err); }
};

// ─── POST /api/access-rights/:role/reset ────────────────────────────────────
exports.reset = async (req, res, next) => {
  try {
    const { role } = req.params;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: `Invalid role: ${role}` });
    }
    if (role === "super_admin") {
      return res.status(403).json({ message: "Super Admin permissions cannot be reset." });
    }

    // Import defaults from seed data
    const { DEFAULTS } = require("../config/accessRightsDefaults");
    const defaultPerms = DEFAULTS[role];
    if (!defaultPerms) {
      return res.status(404).json({ message: `No defaults found for role: ${role}` });
    }

    await RolePermission.findOneAndUpdate(
      { role },
      { role, permissions: defaultPerms, updatedBy: req.user._id, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    invalidateCache();

    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "";
    await AuditLog.create({
      user: `${req.user.name} (${req.user.email})`,
      type: "access_rights_reset",
      message: `Access rights for role '${role}' reset to defaults by ${req.user.name}.`,
      ip_address: ip,
      ipAddress: ip,
      userAgent: req.headers["user-agent"] || ""
    });

    res.json({ message: `Permissions for '${role}' reset to defaults.`, role, permissions: defaultPerms });
  } catch (err) { next(err); }
};

exports.canDynamic = canDynamic;
exports.getPermissionsFromDB = getPermissionsFromDB;
exports.invalidateCache = invalidateCache;
