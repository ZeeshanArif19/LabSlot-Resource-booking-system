const { AppError } = require('../utils/AppError');

// 404 handler for unmatched routes.
const notFound = (req, res, next) => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
};

// Central error handler: AppError, Mongoose validation/cast errors, duplicate keys.
const errorHandler = (err, _req, res, _next) => {
  // Duplicate key from a unique index (e.g. activeSlotKey or email).
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    const message = field === 'activeSlotKey'
      ? 'This slot is already booked or pending for this resource.'
      : `Duplicate value for ${field}.`;
    return res.status(409).json({ message });
  }

  // Invalid ObjectId in params.
  if (err && err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid ${err.path}.` });
  }

  // Mongoose schema validation.
  if (err && err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details.join(' ') || 'Validation failed.' });
  }

  // JWT errors.
  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return res.status(401).json({ message: 'Not authenticated.' });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({ message: 'Internal server error.' });
};

module.exports = { notFound, errorHandler };
