
const mongoose = require("mongoose");

const { redisClient } = require("../config/redis");

const Checkpoint = require("../models/Checkpoint");
const Delivery = require("../models/Delivery");

const {
  STREAM_KEY,
  GROUP_NAME,
  RETRY_QUEUE_KEY,
  DLQ_STREAM_KEY
} = require("../config/retryConfig");

const {
  getConsumerStatus
} = require("./workerStatusService");

const {
  isDownstreamRetryWorkerRunning
} = require("./downstreamRetryService");

const METRICS_KEY = "cdc:metrics";
const PROCESSED_TIMELINE_KEY =
  "cdc:metrics:processed:timeline";

const processStartedAt = Date.now();

let timelineSequence = 0;


// Safely increment a Redis metric
const incrementMetric = async (field, amount = 1) => {
  try {
    if (!redisClient.isReady) return;

    await redisClient.hIncrBy(
      METRICS_KEY,
      field,
      amount
    );
  } catch (error) {
    console.error("Metrics Update Failed:", error.message);
  }
};


// Event captured
const recordEventCaptured = async () => {
  await incrementMetric("eventsCaptured");
};


// Event published
const recordEventPublished = async () => {
  await incrementMetric("eventsPublished");
};


// Event successfully processed
const recordEventProcessed = async () => {
  await incrementMetric("eventsProcessed");

  try {
    if (!redisClient.isReady) return;

    timelineSequence += 1;

    const member =
      `${Date.now()}-${process.pid}-${timelineSequence}`;

    await redisClient.zAdd(
      PROCESSED_TIMELINE_KEY,
      [{
        score: Date.now(),
        value: member
      }]
    );

    // Retain latest 24 hours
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


// Event failed
const recordEventFailed = async () => {
  await incrementMetric("eventsFailed");
};


// Retry scheduled
const recordRetryScheduled = async () => {
  await incrementMetric("retryAttempts");
};


// Event moved to DLQ
const recordDeadLetter = async () => {
  await incrementMetric("deadLetterEvents");
};


// Processing latency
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

  await incrementMetric("processingLatencySamples");
};


// Redis stream length
const getStreamLength = async (streamKey) => {
  try {
    if (!redisClient.isReady) return 0;

    return await redisClient.xLen(streamKey);
  } catch {
    return 0;
  }
};


// Redis pending count
const getPendingCount = async () => {
  try {
    if (!redisClient.isReady) return 0;

    const result = await redisClient.xPending(
      STREAM_KEY,
      GROUP_NAME
    );

    return result.pending || 0;
  } catch {
    return 0;
  }
};


// Retry queue count
const getRetryQueueCount = async () => {
  try {
    if (!redisClient.isReady) return 0;

    return await redisClient.zCard(RETRY_QUEUE_KEY);
  } catch {
    return 0;
  }
};


// Events processed in the last minute
const getEventsPerMinute = async () => {
  try {
    if (!redisClient.isReady) return 0;

    return await redisClient.zCount(
      PROCESSED_TIMELINE_KEY,
      Date.now() - 60000,
      "+inf"
    );
  } catch {
    return 0;
  }
};


// Latest checkpoint
const getLatestCheckpoint = async () => {
  try {
    const checkpoint = await Checkpoint.findOne()
      .sort({ lastSavedAt: -1 })
      .lean();

    if (!checkpoint) return null;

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


// Downstream delivery statistics
const getDeliveryMetrics = async () => {
  const emptyStats = {
    total: 0,
    pending: 0,
    delivered: 0,
    failed: 0,
    dead: 0
  };

  try {
    const results = await Delivery.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);

    const stats = { ...emptyStats };

    for (const item of results) {
      if (Object.prototype.hasOwnProperty.call(stats, item._id)) {
        stats[item._id] = item.count;
      }
    }

    stats.total =
      stats.pending +
      stats.delivered +
      stats.failed +
      stats.dead;

    return stats;
  } catch (error) {
    console.error(
      "Delivery Metrics Error:",
      error.message
    );

    return {
      ...emptyStats,
      unavailable: true
    };
  }
};


// Format uptime
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
};


// Main pipeline metrics
const getPipelineMetrics = async () => {
  const mongoStatus =
    mongoose.connection.readyState === 1
      ? "connected"
      : "disconnected";

  let redisStatus = "disconnected";

  try {
    if (redisClient.isReady) {
      await redisClient.ping();
      redisStatus = "connected";
    }
  } catch {
    redisStatus = "disconnected";
  }

  const consumerStatus = getConsumerStatus();

  const downstreamWorkerStatus =
    isDownstreamRetryWorkerRunning()
      ? "running"
      : "stopped";

  const [
    storedMetrics,
    streamLength,
    pendingMessages,
    retryQueueSize,
    deadLetterCount,
    eventsPerMinute,
    latestCheckpoint,
    deliveryMetrics
  ] = await Promise.all([
    redisStatus === "connected"
      ? redisClient.hGetAll(METRICS_KEY).catch(() => ({}))
      : Promise.resolve({}),

    getStreamLength(STREAM_KEY),
    getPendingCount(),
    getRetryQueueCount(),
    getStreamLength(DLQ_STREAM_KEY),
    getEventsPerMinute(),
    getLatestCheckpoint(),
    mongoStatus === "connected"
      ? getDeliveryMetrics()
      : Promise.resolve({
          total: 0,
          pending: 0,
          delivered: 0,
          failed: 0,
          dead: 0,
          unavailable: true
        })
  ]);

  const eventsCaptured =
    Number(storedMetrics.eventsCaptured || 0);

  const eventsPublished =
    Number(storedMetrics.eventsPublished || 0);

  const eventsProcessed =
    Number(storedMetrics.eventsProcessed || 0);

  const eventsFailed =
    Number(storedMetrics.eventsFailed || 0);

  const retryAttempts =
    Number(storedMetrics.retryAttempts || 0);

  const deadLetterEvents =
    Number(storedMetrics.deadLetterEvents || 0);

  const totalLatency =
    Number(storedMetrics.processingLatencyTotalMs || 0);

  const latencySamples =
    Number(storedMetrics.processingLatencySamples || 0);

  const averageLatency =
    latencySamples > 0
      ? Number((totalLatency / latencySamples).toFixed(2))
      : 0;

  const uptimeSeconds = Math.floor(
    (Date.now() - processStartedAt) / 1000
  );

  const pipelineStatus =
    mongoStatus === "connected" &&
    redisStatus === "connected" &&
    consumerStatus === "running"
      ? "running"
      : "degraded";

  return {
    pipelineStatus,

    services: {
      mongodb: mongoStatus,
      redis: redisStatus,
      consumer: consumerStatus,
      downstreamRetryWorker: downstreamWorkerStatus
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

    downstream: deliveryMetrics,

    performance: {
      eventsPerMinute,
      eventsPerSecond: Number(
        (eventsPerMinute / 60).toFixed(2)
      ),
      averageProcessingLatencyMs: averageLatency,
      latencySamples
    },

    uptime: {
      seconds: uptimeSeconds,
      formatted: formatUptime(uptimeSeconds)
    },

    checkpoint: latestCheckpoint,

    lastUpdatedAt: new Date().toISOString()
  };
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
