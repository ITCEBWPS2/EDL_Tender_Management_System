/**
 * requirePasswordChanged Middleware
 * Blocks access to all protected API endpoints with 403 PASSWORD_CHANGE_REQUIRED
 * while mustChangePassword is true on req.user.
 * Exempt routes: /api/auth/change-password, /api/auth/me, /api/auth/verify, /api/auth/logout.
 */
module.exports = function requirePasswordChanged(req, res, next) {
  // If user is not authenticated yet or password change is not required, continue
  if (!req.user || !req.user.mustChangePassword) {
    return next();
  }

  // Exempt routes needed during password change or session inspection
  const path = req.originalUrl || req.path || '';
  const isExempt =
    path.startsWith('/api/auth/change-password') ||
    path.startsWith('/api/auth/me') ||
    path.startsWith('/api/auth/verify') ||
    path.startsWith('/api/auth/logout');

  if (isExempt) {
    return next();
  }

  return res.status(403).json({
    code: 'PASSWORD_CHANGE_REQUIRED',
    message: 'You must change your temporary password first.'
  });
};
