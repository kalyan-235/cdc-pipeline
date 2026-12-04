const { redisClient } = require("../config/redis");

const {
  MAX_RETRIES,
  BASE_RETRY_DELAY,
  MAX_RETRY_DELAY,
  STREAM_KEY,
  RETRY_QUEUE_KEY,
  RETRY_BATCH_SIZE
} = require("../config/retryConfig");

const {
  recordRetryScheduled
} = require("./metricsService");

// Schedule failed event for future retry
const scheduleRetry = async ({
  messageId,
  event,
  error
}) => {
  const currentRetryCount = Number(
    event?.retryCount || 0
  );

  const nextRetryCount = currentRetryCount + 1;

  // Exponential backoff: 5s, 10s, 20s
  const retryDelay = Math.min(
    BASE_RETRY_DELAY *
      Math.pow(2, currentRetryCount),
    MAX_RETRY_DELAY
  );

  const retryEvent = {
    ...event,

    retryCount: nextRetryCount,

    lastError:
      error?.message || String(error),

    lastFailedAt: new Date().toISOString(),

    originalMessageId:
      event.originalMessageId || messageId
  };

  const scheduledAt = Date.now() + retryDelay;

  await redisClient.zAdd(
    RETRY_QUEUE_KEY,
    [
      {
        score: scheduledAt,
        value: JSON.stringify(retryEvent)
      }
    ]
  );
  await recordRetryScheduled();

  console.log(
    `Retry ${nextRetryCount}/${MAX_RETRIES} scheduled for ${messageId}`
  );

  console.log(
    `Retry delay: ${retryDelay / 1000} seconds`
  );
};


// Publish retries whose scheduled time has arrived
const processDueRetries = async () => {
  try {
    const dueRetries = await redisClient.zRangeByScore(
      RETRY_QUEUE_KEY,
      0,
      Date.now(),
      {
        LIMIT: {
          offset: 0,
          count: RETRY_BATCH_SIZE
        }
      }
    );

    for (const retryData of dueRetries) {
      const event = JSON.parse(retryData);

      const newMessageId = await redisClient.xAdd(
        STREAM_KEY,
        "*",
        {
          data: JSON.stringify(event)
        }
      );

      await redisClient.zRem(
        RETRY_QUEUE_KEY,
        retryData
      );

      console.log(
        "Scheduled Retry Published:",
        newMessageId
      );
    }

  } catch (error) {
    console.error(
      "Retry Scheduler Error:",
      error.message
    );

    throw error;
  }
};


module.exports = {
  scheduleRetry,
  processDueRetries
};