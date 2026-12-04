
const { redisClient } = require("../config/redis");

const retryConfig = require("../config/retryConfig");
const retryFailedEvent = require("../services/retryService");

const STREAM_KEY = retryConfig.STREAM_KEY;
const GROUP_NAME = retryConfig.GROUP_NAME;

const CONSUMER_NAME = `consumer-${process.pid}`;

// Actual event processing
const processEvent = async (event) => {
  console.log("\n========== PROCESSING EVENT ==========");
  console.log("Operation:", event.operationType);
  console.log("Database:", event.database);
  console.log("Collection:", event.collection);
  console.log("Retry Count:", event.retryCount || 0);
  console.log("Event Data:", event);
  console.log("======================================\n");

  // Add your actual downstream processing logic here.
  // If processing fails, throw an error.
};

// Common function used by both normal consumer and recovery worker
const processMessage = async (message) => {
  let event;

  try {
    event = JSON.parse(message.message.data);

    await processEvent(event);

    // ACK only after successful processing
    await redisClient.xAck(
      STREAM_KEY,
      GROUP_NAME,
      message.id
    );

    console.log("Event Processed Successfully:", message.id);

  } catch (error) {
    console.error(
      "Event Processing Failed:",
      message.id,
      error.message
    );

    // Send failed event to retry service
    await retryFailedEvent({
      messageId: message.id,
      event: event || {
        rawData: message.message.data,
        retryCount: 0
      },
      error
    });
  }
};

const startEventConsumer = async () => {
  try {
    try {
      await redisClient.xGroupCreate(
        STREAM_KEY,
        GROUP_NAME,
        "0",
        {
          MKSTREAM: true
        }
      );

      console.log("Consumer Group Created:", GROUP_NAME);

    } catch (error) {
      if (error.message.includes("BUSYGROUP")) {
        console.log("Consumer Group Already Exists:", GROUP_NAME);
      } else {
        throw error;
      }
    }

    console.log("Consumer Started:", CONSUMER_NAME);

    while (true) {
      try {
        const response = await redisClient.xReadGroup(
          GROUP_NAME,
          CONSUMER_NAME,
          [
            {
              key: STREAM_KEY,
              id: ">"
            }
          ],
          {
            COUNT: 10,
            BLOCK: 5000
          }
        );

        if (!response) {
          continue;
        }

        for (const stream of response) {
          for (const message of stream.messages) {
            await processMessage(message);
          }
        }

      } catch (error) {
        console.error(
          "Consumer Read Error:",
          error.message
        );

        await new Promise((resolve) =>
          setTimeout(resolve, 2000)
        );
      }
    }

  } catch (error) {
    console.error("Consumer Startup Failed:", error.message);
    throw error;
  }
};

module.exports = {
  startEventConsumer,
  processMessage
};
