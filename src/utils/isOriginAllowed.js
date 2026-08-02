/**
 * isOriginAllowed.js
 *
 * Extracted as a small, pure function specifically so it can be unit
 * tested directly with arbitrary origin lists, without needing a full
 * app instance or child-process spawning to vary config.cors.origins
 * (which is a frozen, load-time singleton).
 *
 * Requests with no Origin header (server-to-server calls, curl, native
 * mobile apps) are allowed through — CORS is a browser-enforced
 * mechanism and doesn't meaningfully apply to non-browser clients.
 */

/**
 * @param {string|undefined} origin
 * @param {string[]} allowedOrigins
 * @returns {boolean}
 */
export function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  return allowedOrigins.includes(origin);
}

export default isOriginAllowed;
