const { redisClient } = require("../config/redis");

const { DLQ_STREAM_KEY } = require("../config/retryConfig");

const {
  recordDeadLetter
} = require("./metricsService");

const moveToDeadLetterQueue = async ({
  messageId,
  event,
  error
}) => {
  try {
    const deadLetterPayload = {
      originalMessageId:
        messageId || event.originalMessageId || null,

      operationType: event.operationType || null,

      database: event.database || null,

      collection: event.collection || null,

      documentKey: JSON.stringify(
        event.documentKey || null
      ),

      fullDocument: JSON.stringify(
        event.fullDocument || null
      ),

      retryCount: String(event.retryCount || 0),

      failureReason:
        error ||
        event.lastError ||
        "Maximum retries exceeded",

      failedAt: new Date().toISOString(),

      originalEvent: JSON.stringify(event)
    };

    const dlqId = await redisClient.xAdd(
      DLQ_STREAM_KEY,
      "*",
      deadLetterPayload
    );
    await recordDeadLetter();

    console.log("Event Moved To Dead Letter Queue:", dlqId);

    console.log("Original Message ID:", messageId);

    return dlqId;

  } catch (error) {
    console.error(
      "Dead Letter Queue Error:",
      error.message
    );

    throw error;
  }
};

module.exports = moveToDeadLetterQueue;