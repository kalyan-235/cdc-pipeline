
const { redisClient } = require("../config/redis");

const Checkpoint = require("../models/Checkpoint");

const {
  STREAM_KEY,
  GROUP_NAME,
  RETRY_QUEUE_KEY,
  DLQ_STREAM_KEY
} = require("../config/retryConfig");

const METRICS_KEY = "cdc:metrics";
const PROCESSED_TIMELINE_KEY = "cdc:metrics:processed:timeline";

const processStartedAt = Date.now();

let timelineSequence = 0;


// Safely increment a Redis metric
const incrementMetric = async (field, amount = 1) => {
  try {
    await redisClient.hIncrBy(
      METRICS_KEY,
      field,
      amount
    );
  } catch (error) {
    console.error(
      "Metrics Update Failed:",
      error.message
    );
  }
};


// Event captured by MongoDB Change Stream
const recordEventCaptured = async () => {
  await incrementMetric("eventsCaptured");
};


// Event published to Redis Stream
const recordEventPublished = async () => {
  await incrementMetric("eventsPublished");
};


// Event successfully processed
const recordEventProcessed = async () => {
  await incrementMetric("eventsProcessed");

  try {
    timelineSequence += 1;

    const member =
      `${Date.now()}-${process.pid}-${timelineSequence}`;

    await redisClient.zAdd(
      PROCESSED_TIMELINE_KEY,
      [
        {
          score: Date.now(),
          value: member
        }
      ]
    );

    // Keep only the latest 24 hours of timeline data
    await redisClient.zRemRangeByScore(
      PROCESSED_TIMELINE_KEY,
      0,
      Date.now() - 24 * 60 * 60 * 1000
    );

  } catch (error) {
    console.error(
      "Processing Timeline Update Failed:",
      error.message
    );
  }
};


// Event processing failed
const recordEventFailed = async () => {
  await incrementMetric("eventsFailed");
};


// Retry scheduled
const recordRetryScheduled = async () => {
  await incrementMetric("retryAttempts");
};


// Event moved to Dead Letter Queue
const recordDeadLetter = async () => {
  await incrementMetric("deadLetterEvents");
};


// Record processing latency
const recordProcessingLatency = async (latencyMs) => {
  if (
    typeof latencyMs !== "number" ||
    !Number.isFinite(latencyMs) ||
    latencyMs < 0
  ) {
    return;
  }

  await incrementMetric(
    "processingLatencyTotalMs",
    Math.round(latencyMs)
  );
};


// Safely get Redis stream length
const getStreamLength = async (streamKey) => {
  try {
    return await redisClient.xLen(streamKey);
  } catch {
    return 0;
  }
};


// Get pending messages count
const getPendingCount = async () => {
  try {
    const result = await redisClient.xPending(
      STREAM_KEY,
      GROUP_NAME
    );

    return result.pending || 0;
  } catch {
    return 0;
  }
};


// Get retry queue count
const getRetryQueueCount = async () => {
  try {
    return await redisClient.zCard(
      RETRY_QUEUE_KEY
    );
  } catch {
    return 0;
  }
};


// Get processed events in the last 60 seconds
const getEventsPerMinute = async () => {
  try {
    const oneMinuteAgo = Date.now() - 60000;

    return await redisClient.zCount(
      PROCESSED_TIMELINE_KEY,
      oneMinuteAgo,
      "+inf"
    );
  } catch {
    return 0;
  }
};


// Get latest checkpoint
const getLatestCheckpoint = async () => {
  try {
    const checkpoint = await Checkpoint.findOne()
      .sort({ lastSavedAt: -1 })
      .lean();

    if (!checkpoint) {
      return null;
    }

    return {
      collectionName: checkpoint.collectionName,
      operationType: checkpoint.operationType,
      lastEventAt: checkpoint.lastEventAt,
      lastSavedAt: checkpoint.lastSavedAt,
      recoveryRequired: checkpoint.recoveryRequired
    };
  } catch (error) {
    console.error(
      "Checkpoint Metrics Error:",
      error.message
    );

    return null;
  }
};


// Main metrics function
const getPipelineMetrics = async () => {
  const [
    storedMetrics,
    streamLength,
    pendingMessages,
    retryQueueSize,
    deadLetterCount,
    eventsPerMinute,
    latestCheckpoint
  ] = await Promise.all([
    redisClient.hGetAll(METRICS_KEY).catch(() => ({})),
    getStreamLength(STREAM_KEY),
    getPendingCount(),
    getRetryQueueCount(),
    getStreamLength(DLQ_STREAM_KEY),
    getEventsPerMinute(),
    getLatestCheckpoint()
  ]);

  const eventsCaptured = Number(
    storedMetrics.eventsCaptured || 0
  );

  const eventsPublished = Number(
    storedMetrics.eventsPublished || 0
  );

  const eventsProcessed = Number(
    storedMetrics.eventsProcessed || 0
  );

  const eventsFailed = Number(
    storedMetrics.eventsFailed || 0
  );

  const retryAttempts = Number(
    storedMetrics.retryAttempts || 0
  );

  const deadLetterEvents = Number(
    storedMetrics.deadLetterEvents || 0
  );

  const totalLatency = Number(
    storedMetrics.processingLatencyTotalMs || 0
  );

  const averageLatency =
    eventsProcessed > 0
      ? Number(
          (totalLatency / eventsProcessed).toFixed(2)
        )
      : 0;

  let redisStatus = "disconnected";

  try {
    await redisClient.ping();
    redisStatus = "connected";
  } catch {
    redisStatus = "disconnected";
  }

  const uptimeSeconds = Math.floor(
    (Date.now() - processStartedAt) / 1000
  );

  return {
    pipelineStatus:
      redisStatus === "connected" ? "running" : "degraded",

    services: {
      redis: redisStatus,
      worker: "running"
    },

    events: {
      captured: eventsCaptured,
      published: eventsPublished,
      processed: eventsProcessed,
      failed: eventsFailed,
      retryAttempts,
      deadLetter: deadLetterEvents
    },

    queues: {
      streamLength,
      pendingMessages,
      retryQueueSize,
      deadLetterCount
    },

    performance: {
      eventsPerMinute,
      averageProcessingLatencyMs: averageLatency
    },

    uptime: {
      seconds: uptimeSeconds,
      formatted: formatUptime(uptimeSeconds)
    },

    checkpoint: latestCheckpoint,

    lastUpdatedAt: new Date().toISOString()
  };
};


// Format uptime
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
};


module.exports = {
  recordEventCaptured,
  recordEventPublished,
  recordEventProcessed,
  recordEventFailed,
  recordRetryScheduled,
  recordDeadLetter,
  recordProcessingLatency,
  getPipelineMetrics
};
