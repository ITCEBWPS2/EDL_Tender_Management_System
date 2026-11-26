const AuditLog = require('../models/AuditLog');
const { getClientIp, getUserAgent } = require('./ipHelper');

exports.create = async function(data, req = null) {
  try {
    const payload = Array.isArray(data) ? data : [data];

    const rows = payload.map(item => {
      // If req is passed either as second arg, inside item.req, or through user object
      const requestObj = req || item.req || (item.user && item.user._req) || (item.userObject && item.userObject._req) || null;
      const detectedIp = requestObj ? getClientIp(requestObj) : '';
      const detectedUa = requestObj ? getUserAgent(requestObj) : '';

      const finalIp = item.ipAddress || item.ip_address || detectedIp || '';
      const finalUa = item.userAgent || item.user_agent || detectedUa || '';

      return {
        user: item.user || item.username || 'System',
        type: item.type || 'action',
        message: item.message || '',
        ip_address: finalIp,
        ipAddress: finalIp,
        userAgent: finalUa
      };
    });

    const inserted = await AuditLog.insertMany(rows);

    return inserted.length > 0 ? inserted[0] : null;
  } catch (err) {
    console.error('[MongoDB AuditLog] Error creating audit log:', err.message);
    return null;
  }
};

exports.getClientIp = getClientIp;
exports.getUserAgent = getUserAgent;
