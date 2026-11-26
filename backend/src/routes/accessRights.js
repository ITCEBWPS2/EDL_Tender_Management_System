const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth");
const ctrl = require("../controllers/accessRightsController");

// All routes require super_admin
const superAdminOnly = authorize("super_admin");

// GET /api/access-rights        - all roles + all permissions (super_admin only)
router.get("/", protect, superAdminOnly, ctrl.getAll);

// GET /api/access-rights/me     - effective permissions for logged-in user (any role)
router.get("/me", protect, ctrl.getMe);

// PUT /api/access-rights/:role  - update a role's permissions (super_admin only)
router.put("/:role", protect, superAdminOnly, ctrl.update);

// POST /api/access-rights/:role/reset - reset to defaults (super_admin only)
router.post("/:role/reset", protect, superAdminOnly, ctrl.reset);

module.exports = router;
