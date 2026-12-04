
const { redisClient } = require("../config/redis");

const retryConfig = require("../config/retryConfig");
const moveToDeadLetterQueue = require("./deadLetterService");

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const retryFailedEvent = async ({
  messageId,
  event,
  error
}) => {
  try {
    const currentRetryCount = Number(event?.retryCount || 0);

    // Check maximum retry attempts
    if (currentRetryCount >= retryConfig.MAX_RETRIES) {
      console.log("Maximum retries exceeded:", messageId);

      await moveToDeadLetterQueue({
        messageId,
        event,
        error
      });

      // Acknowledge original only after DLQ publish succeeds
      await redisClient.xAck(
        retryConfig.STREAM_KEY,
        retryConfig.GROUP_NAME,
        messageId
      );

      return;
    }

    // Calculate exponential backoff
    const nextRetryCount = currentRetryCount + 1;

    const retryDelay = Math.min(
      retryConfig.BASE_RETRY_DELAY *
        Math.pow(2, currentRetryCount),
      retryConfig.MAX_RETRY_DELAY
    );

    console.log(
      `Retry ${nextRetryCount}/${retryConfig.MAX_RETRIES} for ${messageId}`
    );

    console.log(`Retry delay: ${retryDelay / 1000} seconds`);

    await sleep(retryDelay);

    const retryEvent = {
      ...event,
      retryCount: nextRetryCount,
      lastError: error.message,
      lastFailedAt: new Date().toISOString(),
      originalMessageId: event.originalMessageId || messageId
    };

    // Publish retry event back to the main stream
    const newMessageId = await redisClient.xAdd(
      retryConfig.STREAM_KEY,
      "*",
      {
        data: JSON.stringify(retryEvent)
      }
    );

    console.log("Retry Event Published:", newMessageId);

    // Acknowledge original after successful re-publishing
    await redisClient.xAck(
      retryConfig.STREAM_KEY,
      retryConfig.GROUP_NAME,
      messageId
    );

    console.log("Original Failed Event Acknowledged:", messageId);

  } catch (retryError) {
    console.error(
      "Retry Service Failed:",
      retryError.message
    );

    // Original message remains pending if re-publishing or
    // DLQ publishing fails before acknowledgement.
    throw retryError;
  }
};

module.exports = retryFailedEvent;
