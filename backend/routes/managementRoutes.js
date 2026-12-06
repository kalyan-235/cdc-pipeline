
const express = require("express");

const {
  getOverview,
  getCheckpoints,
  getDeadLetterEvents,
  getScheduledRetries,
  retryDeadLetterEvent
} = require("../controllers/managementController");

const {
  validateLimitQuery
} = require("../middleware/validationMiddleware");

const router = express.Router();

router.get("/overview", getOverview);

router.get("/checkpoints", getCheckpoints);

router.get(
  "/dead-letter",
  validateLimitQuery,
  getDeadLetterEvents
);

router.get(
  "/retries",
  validateLimitQuery,
  getScheduledRetries
);

router.post(
  "/dead-letter/:id/retry",
  retryDeadLetterEvent
);

module.exports = router;
