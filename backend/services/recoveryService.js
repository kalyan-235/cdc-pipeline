
const { redisClient } = require("../config/redis");

const retryConfig = require("../config/retryConfig");

const {
  processMessage
} = require("../consumers/eventConsumer");

const recoverPendingEvents = async (
  consumerName = `recovery-${process.pid}`
) => {
  try {
    console.log("\nStarting Pending Event Recovery...");

    const result = await redisClient.xAutoClaim(
      retryConfig.STREAM_KEY,
      retryConfig.GROUP_NAME,
      consumerName,
      retryConfig.RECOVERY_MIN_IDLE_TIME,
      "0-0",
      {
        COUNT: retryConfig.RECOVERY_BATCH_SIZE
      }
    );

    const messages = result.messages || [];

    if (messages.length === 0) {
      console.log("No Pending Events Found");
      return 0;
    }

    console.log(
      `Recovered ${messages.length} Pending Events`
    );

    for (const message of messages) {
      // Use the same processing and retry logic
      await processMessage(message);
    }

    return messages.length;

  } catch (error) {
    console.error(
      "Pending Event Recovery Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = recoverPendingEvents;
