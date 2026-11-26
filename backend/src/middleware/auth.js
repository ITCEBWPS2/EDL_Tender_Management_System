const jwt = require("jsonwebtoken");
const User = require("../models/User");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET not set in environment");
  process.exit(1);
}

const protect = async function (req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "No token provided" });
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") return res.status(401).json({ message: "Token error" });
  const token = parts[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded._id;
    if (!userId) return res.status(401).json({ message: "Invalid token" });
    const currentUser = await User.findById(userId).select("_id name email epf_number role status must_change_password");
    if (!currentUser) return res.status(401).json({ message: "User account not found" });
    if (currentUser.status !== "Active") return res.status(403).json({ message: "This user account is inactive. Please contact the system administrator." });
    req.user = {
      id: currentUser._id.toString(),
      _id: currentUser._id.toString(),
      name: currentUser.name,
      email: currentUser.email,
      epfNumber: currentUser.epf_number,
      role: currentUser.role,
      status: currentUser.status,
      mustChangePassword: Boolean(currentUser.must_change_password),
      _req: req
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};

const { can, normalizeRole, ROLE_DEFINITIONS } = require("../config/roles");

const authorize = (...args) => {
  return async (req, res, next) => {
    if (!req.user) return res.status(403).json({ message: "Access denied. User session context not discovered." });

    const userRawRole = req.user.role || "user";
    const userRoleKey = normalizeRole(userRawRole);
    const roleDef = ROLE_DEFINITIONS[userRoleKey];
    const displayLabel = roleDef ? roleDef.label : userRawRole;

    // super_admin always passes
    if (userRoleKey === "super_admin") return next();

    // Mode 1: Action-based check: authorize(resource, action)
    if (args.length === 2 && typeof args[0] === "string" && typeof args[1] === "string" && !args[0].includes(" ") && !args[1].includes(" ")) {
      const [resource, action] = args;
      const validActions = ["add", "view", "edit", "delete"];
      if (validActions.includes(action.toLowerCase())) {
        try {
          const { canDynamic } = require("../controllers/accessRightsController");
          const allowed = await canDynamic(userRoleKey, resource, action);
          if (allowed) return next();
        } catch (e) {
          // Fallback to static check if DB unavailable
          if (can(userRoleKey, resource, action)) return next();
        }
        return res.status(403).json({ message: `Access denied. Your role '${displayLabel}' is not authorized to ${action} ${resource}.` });
      }
    }

    // Mode 2: Role list check: authorize('admin', 'super_admin')
    const flattenedRoles = args.flat();
    const allowedCanonicalRoles = new Set();
    flattenedRoles.forEach(r => {
      if (!r) return;
      const cleanRaw = String(r).trim().toLowerCase();
      const normalized = normalizeRole(r);
      allowedCanonicalRoles.add(normalized);
      if (normalized === "admin") allowedCanonicalRoles.add("super_admin");
      if (cleanRaw === "clerk") { allowedCanonicalRoles.add("clerk1"); allowedCanonicalRoles.add("clerk2"); allowedCanonicalRoles.add("clerk3"); }
    });
    const userRawClean = String(userRawRole).trim().toLowerCase();
    const hasDirectMatch = flattenedRoles.some(r => String(r).trim().toLowerCase() === userRawClean);
    if (allowedCanonicalRoles.has(userRoleKey) || hasDirectMatch) return next();

    return res.status(403).json({ message: `Access denied. Your role '${displayLabel}' is not authorized to access this function.` });
  };
};

module.exports = {
  protect,
  authorize,
  requirePasswordChanged: require("./requirePasswordChanged")
};
