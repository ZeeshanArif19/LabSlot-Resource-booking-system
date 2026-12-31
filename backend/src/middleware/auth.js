const jwt = require('jsonwebtoken');
const { AppError } = require('../utils/AppError');
const User = require('../models/User');

// Bearer-token authentication. Attaches req.user = { id, role }.
const authenticate = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Missing or malformed Authorization header', 401));
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') return next(new AppError('Token expired', 401));
      if (err.name === 'JsonWebTokenError') return next(new AppError('Invalid token', 401));
      throw err;
    }
    const user = await User.findById(decoded.sub);
    if (!user) return next(new AppError('User not found', 401));
    req.user = { id: user._id.toString(), role: user.role };
    next();
  } catch (err) {
    next(err);
  }
};

// Optional bearer-token auth: attaches req.user when a valid token is present,
// otherwise continues silently without failing.
const optionalAuthenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub);
    if (user) {
      req.user = { id: user._id.toString(), role: user.role };
    }
  } catch {
    // Ignore invalid/expired tokens on optional routes.
  }
  next();
};

// Route factory: only allows the given role(s).
const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new AppError('Not authenticated', 401));
  if (!roles.includes(req.user.role)) {
    return next(new AppError('Forbidden: insufficient role', 403));
  }
  next();
};

module.exports = { authenticate, optionalAuthenticate, requireRole };
