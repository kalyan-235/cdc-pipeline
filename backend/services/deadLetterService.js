
const { redisClient } = require("../config/redis");

const retryConfig = require("../config/retryConfig");

const moveToDeadLetterQueue = async ({
  messageId,
  event,
  error
}) => {
  try {
    const deadLetterEvent = {
      originalMessageId:
        event.originalMessageId || messageId,

      operationType: event.operationType || null,

      database: event.database || null,

      collection: event.collection || null,

      documentKey: event.documentKey || null,

      fullDocument: event.fullDocument || null,

      retryCount: Number(event.retryCount || 0),

      failureReason: error.message,

      failedAt: new Date().toISOString(),

      originalEvent: event
    };

    const dlqMessageId = await redisClient.xAdd(
      retryConfig.DLQ_STREAM_KEY,
      "*",
      {
        data: JSON.stringify(deadLetterEvent)
      }
    );

    console.log("Event Moved to Dead Letter Queue");
    console.log("DLQ Message ID:", dlqMessageId);

    return dlqMessageId;

  } catch (error) {
    console.error(
      "Dead Letter Queue Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = moveToDeadLetterQueue;
