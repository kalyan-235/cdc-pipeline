const { redisClient } = require("../config/redis");

const {
  STREAM_KEY,
  GROUP_NAME,
  RECOVERY_MIN_IDLE_TIME,
  RECOVERY_BATCH_SIZE
} = require("../config/retryConfig");

const {
  processMessage
} = require("../consumers/eventConsumer");


const recoverPendingEvents = async () => {
  try {
    const consumerName = `consumer-${process.pid}`;

    console.log(
      "\nStarting Pending Event Recovery..."
    );

    const result = await redisClient.xAutoClaim(
      STREAM_KEY,
      GROUP_NAME,
      consumerName,
      RECOVERY_MIN_IDLE_TIME,
      "0-0",
      {
        COUNT: RECOVERY_BATCH_SIZE
      }
    );

    const messages = result.messages || [];

    if (messages.length === 0) {
      console.log("No Pending Events Found");
      return;
    }

    console.log(
      "Pending Events Found:",
      messages.length
    );

    for (const message of messages) {
      console.log(
        "Recovering Message:",
        message.id
      );

      await processMessage(message);
    }

    console.log(
      "Pending Event Recovery Completed"
    );

  } catch (error) {
    console.error(
      "Pending Event Recovery Failed:",
      error.message
    );

    throw error;
  }
};


module.exports = {
  recoverPendingEvents
};