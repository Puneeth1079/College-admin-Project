/**
 * Custom operational error class with an explicit HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

/**
 * Fallback handler for unknown routes.
 */
const notFoundHandler = (req, res, _next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Global Express error handling middleware.
 * Maps Mongoose, MongoDB, JSON, and operational errors into safe JSON responses.
 */
const errorHandler = (err, _req, res, _next) => {
  // Handle invalid JSON payloads
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
    });
  }

  // Handle CORS origin rejection
  if (err && err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({
      success: false,
      message: 'Origin is not allowed by CORS policy.',
    });
  }

  // Handle invalid MongoDB ObjectId CastError
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'record'} identifier format.`,
    });
  }

  // Handle Mongoose schema validation errors
  if (err && err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: errors[0] || 'Validation failed.',
      errors,
    });
  }

  // Handle MongoDB duplicate key errors (E11000)
  if (err && err.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabelMap = {
      studentId: 'Student ID',
      facultyId: 'Faculty ID',
      email: 'email address',
    };
    const field = duplicateFields[0];
    const friendlyField = fieldLabelMap[field] || field || 'value';
    return res.status(409).json({
      success: false,
      message: `A record with this ${friendlyField} already exists.`,
      field,
    });
  }

  // Handle known operational errors
  if (err && err.isOperational) {
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message,
    });
  }

  // Log unexpected server errors internally without leaking details to the client
  console.error('Unhandled server error:', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error. Please try again later.',
  });
};

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
