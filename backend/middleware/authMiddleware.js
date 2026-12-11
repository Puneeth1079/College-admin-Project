const jwt = require('jsonwebtoken');
const User = require('../models/user');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Parse a raw Cookie header into a key/value map without extra dependencies.
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawVal = pair.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

/**
 * Parse allowed origins from environment configuration.
 */
function getAllowedOrigins() {
  const raw =
    process.env.ALLOWED_ORIGINS ||
    'http://127.0.0.1:5500,http://localhost:5500,http://127.0.0.1:5001,http://localhost:5001';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Validate Origin or Referer header on state-changing requests to mitigate CSRF.
 */
function isOriginAllowed(req) {
  const allowedOrigins = getAllowedOrigins();
  const origin = req.get('Origin');
  if (origin) {
    return allowedOrigins.includes(origin);
  }

  const referer = req.get('Referer');
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return allowedOrigins.includes(refOrigin);
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Authenticate administrator requests via HttpOnly JWT cookie (or Bearer token).
 * Also enforces CSRF protection for cookie-authenticated state-changing requests.
 */
const protectAdmin = async (req, res, next) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    let token = cookies.ca_token || null;
    let authSource = token ? 'cookie' : null;

    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
        authSource = 'bearer';
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service is not configured.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          message: 'Your session has expired. Please log in again.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid authentication token. Please log in again.',
      });
    }

    // Confirm user still exists and holds the administrator role
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Administrator account no longer exists.',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden. Administrator privileges required.',
      });
    }

    // Enforce Origin and double-submit CSRF token validation on mutating cookie requests
    if (authSource === 'cookie' && MUTATING_METHODS.has(req.method)) {
      if (!isOriginAllowed(req)) {
        return res.status(403).json({
          success: false,
          message: 'Request origin is not permitted.',
        });
      }

      const csrfCookie = cookies.ca_csrf;
      const csrfHeader = req.get('X-CSRF-Token');
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        return res.status(403).json({
          success: false,
          message: 'CSRF token missing or invalid. Please refresh and try again.',
        });
      }
    }

    req.user = user;
    req.csrfToken = cookies.ca_csrf || null;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  protectAdmin,
  parseCookies,
  getAllowedOrigins,
  isOriginAllowed,
};
