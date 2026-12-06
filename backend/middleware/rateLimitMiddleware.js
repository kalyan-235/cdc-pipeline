
const { rateLimit } = require("express-rate-limit");

// Login protection: maximum 5 failed attempts per IP in 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes."
  }
});

// General API protection: maximum 100 requests per IP in 15 minutes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many API requests. Please try again later."
  }
});

module.exports = {
  loginLimiter,
  apiLimiter
};
