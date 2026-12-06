
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      // Authentication middleware must run first
      if (!req.admin) {
        return res.status(401).json({
          success: false,
          message: "Authentication required"
        });
      }

      // Check whether the user's role is permitted
      if (!allowedRoles.includes(req.admin.role)) {
        return res.status(403).json({
          success: false,
          message: "Access denied. Insufficient permissions."
        });
      }

      next();
    } catch (error) {
      console.error("Role Middleware Error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Authorization failed"
      });
    }
  };
};

module.exports = { authorizeRoles };
