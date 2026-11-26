const rolesConfig = require('./roles');

module.exports = {
  RESOURCES: rolesConfig.RESOURCES,
  PERMISSIONS: rolesConfig.PERMISSIONS,
  ACTION_PERMISSIONS: rolesConfig.ACTION_PERMISSIONS,
  can: rolesConfig.can,
  getRolesWithPermission: rolesConfig.getRolesWithPermission,
  normalizeRole: rolesConfig.normalizeRole,
  ROLE_DEFINITIONS: rolesConfig.ROLE_DEFINITIONS,
  ROLES: rolesConfig.ROLES,
  default: {
    RESOURCES: rolesConfig.RESOURCES,
    PERMISSIONS: rolesConfig.PERMISSIONS,
    ACTION_PERMISSIONS: rolesConfig.ACTION_PERMISSIONS,
    can: rolesConfig.can
  }
};
