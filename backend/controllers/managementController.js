
const mongoose = require("mongoose");

const Checkpoint = require("../models/Checkpoint");
const { redisClient } = require("../config/redis");

const {
  STREAM_KEY,
  RETRY_QUEUE_KEY,
  DLQ_STREAM_KEY
} = require("../config/retryConfig");

// Keep management list responses bounded
const getLimit = (value) => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return 50;
  }

  return Math.min(parsed, 100);
};

// Safely parse JSON stored in Redis
const parseJSON = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

// GET /api/management/overview
const getOverview = async (req, res) => {
  try {
    const [
      checkpointCount,
      streamLength,
      retryQueueSize,
      deadLetterCount
    ] = await Promise.all([
      Checkpoint.countDocuments(),
      redisClient.xLen(STREAM_KEY),
      redisClient.zCard(RETRY_QUEUE_KEY),
      redisClient.xLen(DLQ_STREAM_KEY)
    ]);

    return res.status(200).json({
      success: true,
      message: "Pipeline management overview fetched successfully",
      data: {
        services: {
          mongodb:
            mongoose.connection.readyState === 1
              ? "connected"
              : "disconnected",
          redis: redisClient.isReady
            ? "connected"
            : "disconnected"
        },
        resources: {
          checkpointCount,
          streamLength,
          retryQueueSize,
          deadLetterCount
        },
        checkedAt: new Date()
      }
    });
  } catch (error) {
    console.error("Management Overview Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch management overview"
    });
  }
};

// GET /api/management/checkpoints
const getCheckpoints = async (req, res) => {
  try {
    const checkpoints = await Checkpoint.find()
      .select(
        [
          "collectionName",
          "operationType",
          "lastEventAt",
          "lastSavedAt",
          "recoveryRequired",
          "recoveryReason",
          "recoveryDetectedAt",
          "snapshotId",
          "snapshotStatus",
          "snapshotStartedAt",
          "snapshotCompletedAt",
          "snapshotLastId",
          "snapshotCount",
          "snapshotError",
          "createdAt",
          "updatedAt"
        ].join(" ")
      )
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Checkpoints fetched successfully",
      count: checkpoints.length,
      data: checkpoints
    });
  } catch (error) {
    console.error("Get Checkpoints Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch checkpoints"
    });
  }
};

// GET /api/management/dead-letter?limit=50
const getDeadLetterEvents = async (req, res) => {
  try {
    const limit = getLimit(req.query.limit);

    const entries = await redisClient.xRange(
      DLQ_STREAM_KEY,
      "-",
      "+",
      { COUNT: limit }
    );

    const events = entries.map((entry) => ({
      id: entry.id,
      originalMessageId:
        entry.message.originalMessageId || null,
      operationType:
        entry.message.operationType || null,
      database:
        entry.message.database || null,
      collection:
        entry.message.collection || null,
      retryCount:
        Number(entry.message.retryCount || 0),
      failureReason:
        entry.message.failureReason || null,
      failedAt:
        entry.message.failedAt || null,
      event: parseJSON(entry.message.originalEvent)
    }));

    return res.status(200).json({
      success: true,
      message: "Dead-letter events fetched successfully",
      count: events.length,
      data: events
    });
  } catch (error) {
    console.error("Get Dead Letter Events Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dead-letter events"
    });
  }
};

// GET /api/management/retries?limit=50
const getScheduledRetries = async (req, res) => {
  try {
    const limit = getLimit(req.query.limit);

    const retries = await redisClient.zRangeWithScores(
      RETRY_QUEUE_KEY,
      0,
      limit - 1
    );

    const data = retries.map((item) => ({
      scheduledAt: new Date(item.score),
      event: parseJSON(item.value)
    }));

    return res.status(200).json({
      success: true,
      message: "Scheduled retries fetched successfully",
      count: data.length,
      data
    });
  } catch (error) {
    console.error("Get Scheduled Retries Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch scheduled retries"
    });
  }
};

// POST /api/management/dead-letter/:id/retry
const retryDeadLetterEvent = async (req, res) => {
  try {
    const { id } = req.params;

    if (
      typeof id !== "string" ||
      !/^\d+-\d+$/.test(id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid dead-letter event ID"
      });
    }

    // Find the exact DLQ entry
    const entries = await redisClient.xRange(
      DLQ_STREAM_KEY,
      id,
      id,
      { COUNT: 1 }
    );

    if (!entries.length) {
      return res.status(404).json({
        success: false,
        message: "Dead-letter event not found"
      });
    }

    const entry = entries[0];
    const event = parseJSON(entry.message.originalEvent);

    if (
      !event ||
      typeof event !== "object" ||
      Array.isArray(event)
    ) {
      return res.status(422).json({
        success: false,
        message: "Original event is missing or invalid"
      });
    }

    // Publish the original event back to the main stream
    const retryEvent = {
    ...event,
    retryCount: 0,
    lastError: null,
    lastFailedAt: null,
    manualRetryAt: new Date().toISOString()
    };

    const newMessageId = await redisClient.xAdd(
    STREAM_KEY,
    "*",
    {
        data: JSON.stringify(retryEvent)
    }
    );

    // Remove from DLQ only after successful publication
    await redisClient.xDel(DLQ_STREAM_KEY, id);

    return res.status(200).json({
      success: true,
      message: "Dead-letter event requeued successfully",
      data: {
        originalDeadLetterId: id,
        newStreamMessageId: newMessageId,
        collection: event.collection || null,
        operationType: event.operationType || null
      }
    });
  } catch (error) {
    console.error("Retry Dead Letter Event Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retry dead-letter event"
    });
  }
};

module.exports = {
  getOverview,
  getCheckpoints,
  getDeadLetterEvents,
  getScheduledRetries,
  retryDeadLetterEvent
};
