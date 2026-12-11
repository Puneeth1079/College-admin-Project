const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { isOriginAllowed } = require('../middleware/authMiddleware');

/**
 * Convert a JWT duration string (e.g. '1h', '30m', '7d') to milliseconds for cookie maxAge.
 */
function parseExpiryToMs(expiresIn) {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
    return expiresIn * 1000;
  }
  const match = String(expiresIn || '1h')
    .trim()
    .match(/^(\d+)([smhd])$/i);
  if (!match) {
    return 60 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

function getCookieOptions(maxAge) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge,
  };
}

/**
 * POST /api/auth/login
 * Authenticate an administrator and issue an HttpOnly JWT cookie + CSRF token cookie.
 */
const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden. Administrator role required.',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service is not configured.',
      });
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    const maxAge = parseExpiryToMs(expiresIn);
    const csrfToken = crypto.randomBytes(32).toString('hex');

    res.cookie('ca_token', token, getCookieOptions(maxAge));
    res.cookie('ca_csrf', csrfToken, {
      ...getCookieOptions(maxAge),
      httpOnly: false,
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 * Return the currently authenticated administrator profile and CSRF token.
 */
const getCurrentAdmin = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      createdAt: req.user.createdAt,
    },
    csrfToken: req.csrfToken,
  });
};

/**
 * POST /api/auth/logout
 * Clear authentication and CSRF cookies.
 */
const logoutAdmin = async (req, res) => {
  if (!isOriginAllowed(req)) {
    return res.status(403).json({
      success: false,
      message: 'Request origin is not permitted.',
    });
  }

  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('ca_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  });
  res.clearCookie('ca_csrf', {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};

module.exports = {
  loginAdmin,
  getCurrentAdmin,
  logoutAdmin,
};
