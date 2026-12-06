
const notFoundHandler = (req, res, next) => {
  const error = new Error(
    `Route not found: ${req.method} ${req.originalUrl}`
  );

  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0];

    message = field
      ? `${field} already exists`
      : "Duplicate record";
  }

  // MongoDB validation error
  else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(", ");
  }

  // Invalid MongoDB ObjectId
  else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier";
  }

  // JWT errors
  else if (
    err.name === "JsonWebTokenError" ||
    err.name === "TokenExpiredError"
  ) {
    statusCode = 401;
    message = "Invalid or expired authentication token";
  }

  // Invalid JSON request body
  else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body";
  }

  // Request body too large
  else if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload is too large";
  }

  // Do not expose internal server errors in production
  if (statusCode >= 500) {
    message =
      process.env.NODE_ENV === "production"
        ? "Internal Server Error"
        : message;
  }

  // Keep unexpected errors in server logs
  console.error("API Error:", {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    message: err.message
  });

  if (process.env.NODE_ENV !== "production" && err.stack) {
    console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== "production" && {
      error: err.name || "Error"
    })
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};
