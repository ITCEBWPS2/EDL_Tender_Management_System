// Utility functions for extracting client IP address and User-Agent from an Express request.
// This module is used by the audit logger to record who performed an action.
//
// getClientIp(req):
//   - Checks the "x-forwarded-for" header (takes first address if list).
//   - Falls back to "x-real-ip" header.
//   - Then falls back to req.ip (Express's remote IP handling).
//   - Finally falls back to req.socket.remoteAddress.
//   - Normalizes the IP via normalizeIp.
//
// normalizeIp(ip):
//   - Converts IPv4‑mapped IPv6 addresses like "::ffff:1.2.3.4" to "1.2.3.4".
//   - Converts the IPv6 loopback "::1" to "127.0.0.1" (localhost).
//   - Returns the original string if no transformation is needed.
//
// getUserAgent(req):
//   - Returns the value of the "user-agent" header if present, otherwise an empty string.
//
// Exported as:
//   module.exports = { getClientIp, normalizeIp, getUserAgent };

/**
 * Normalize IP address strings.
 * Handles IPv4‑mapped IPv6 and IPv6 loopback conversion.
 * @param {string} ip Raw IP address.
 * @returns {string} Normalized IP address.
 */
function normalizeIp(ip) {
  if (!ip) return '';
  // IPv4‑mapped IPv6 e.g., ::ffff:192.168.0.1
  const ipv4Mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (ipv4Mapped) {
    return ipv4Mapped[1];
  }
  // IPv6 loopback
  if (ip === '::1') {
    return '127.0.0.1';
  }
  return ip;
}

/**
 * Extract client IP address from an Express request.
 * @param {object} req Express request object.
 * @returns {string} Normalized client IP.
 */
function getClientIp(req) {
  if (!req) return '';
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    // Header may contain a list of IPs; the first is the client.
    const first = Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0];
    return normalizeIp(first.trim());
  }
  const realIp = req.headers['x-real-ip'];
  if (realIp) {
    return normalizeIp(realIp);
  }
  // Express may set req.ip (already respects proxy settings).
  if (req.ip) {
    return normalizeIp(req.ip);
  }
  // Fallback to socket remote address.
  if (req.socket && req.socket.remoteAddress) {
    return normalizeIp(req.socket.remoteAddress);
  }
  return '';
}

/**
 * Retrieve the User-Agent string from request headers.
 * @param {object} req Express request object.
 * @returns {string} User-Agent header or empty string.
 */
function getUserAgent(req) {
  if (!req) return '';
  const ua = req.headers['user-agent'];
  return ua || '';
}

module.exports = { getClientIp, normalizeIp, getUserAgent };

