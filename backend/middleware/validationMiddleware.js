
const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  const errors = [];

  if (typeof email !== "string" || !email.trim()) {
    errors.push("Email is required");
  } else {
    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      errors.push("Please provide a valid email address");
    }

    if (normalizedEmail.length > 254) {
      errors.push("Email must not exceed 254 characters");
    }

    req.body.email = normalizedEmail;
  }

  if (typeof password !== "string" || !password) {
    errors.push("Password is required");
  } else if (password.length > 128) {
    errors.push("Password must not exceed 128 characters");
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Request validation failed",
      errors
    });
  }

  next();
};


const validateLimitQuery = (req, res, next) => {
  const { limit } = req.query;

  if (limit === undefined) {
    req.query.limit = "50";
    return next();
  }

  const parsedLimit = Number(limit);

  if (
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid request parameters",
      errors: [
        "Limit must be an integer between 1 and 100"
      ]
    });
  }

  req.query.limit = String(parsedLimit);
  next();
};

module.exports = {
  validateLogin,
  validateLimitQuery
};

