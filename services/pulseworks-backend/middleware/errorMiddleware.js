function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  let statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500
  let message = statusCode < 500 ? error.message : 'Internal server error.'

  if (error.code === 11000) {
    statusCode = 409
    message = 'A user with that email address already exists.'
  } else if (error.name === 'ValidationError') {
    statusCode = 400
    message = 'Request validation failed.'
  } else if (error.name === 'CastError' || error.name === 'BSONError') {
    statusCode = 400
    message = 'A supplied identifier or value is invalid.'
  } else if (error.name === 'MulterError') {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Image must be 5 MB or smaller.'
      : 'Invalid image upload request.'
  } else if (
    error.name === 'MongoServerSelectionError' ||
    error.name === 'MongoNetworkError' ||
    error.name === 'MongooseServerSelectionError'
  ) {
    statusCode = 503
    message = 'Database is temporarily unavailable.'
  } else if (error.type === 'entity.too.large') {
    statusCode = 413
    message = 'Request body is too large.'
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400
    message = 'Request body must contain valid JSON.'
  }

  if (statusCode >= 500) {
    console.error(error)
  }

  const code = error.code && typeof error.code === 'string'
    ? error.code
    : statusCode >= 500
      ? 'INTERNAL_ERROR'
      : statusCode === 401
        ? 'UNAUTHORIZED'
        : statusCode === 404
          ? 'NOT_FOUND'
          : statusCode === 409
            ? 'CONFLICT'
            : statusCode === 422
              ? 'VALIDATION_ERROR'
              : 'BAD_REQUEST'

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
    },
  })
}

module.exports = errorMiddleware