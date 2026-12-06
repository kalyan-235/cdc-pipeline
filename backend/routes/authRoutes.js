
const express = require("express");

const {
  login,
  getMe
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const {
  validateLogin
} = require("../middleware/validationMiddleware");

const {
  loginLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post(
  "/login",
  loginLimiter,
  validateLogin,
  login
);

router.get("/me", protect, getMe);

module.exports = router;
