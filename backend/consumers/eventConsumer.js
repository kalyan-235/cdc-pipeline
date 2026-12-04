
const { redisClient } = require("../config/redis");

const {
  STREAM_KEY,
  GROUP_NAME,
  MAX_RETRIES,
  RETRY_CHECK_INTERVAL
} = require("../config/retryConfig");

const {
  scheduleRetry,
  processDueRetries
} = require("../services/retryService");

const moveToDeadLetterQueue = require(
  "../services/deadLetterService"
);

const {
  recordEventProcessed,
  recordEventFailed,
  recordProcessingLatency
} = require("../services/metricsService");


// Event processing logic
const processEvent = async (event) => {
  console.log(
    "Processing Event:",
    event.operationType,
    event.collection
  );

  // Failure simulation for testing
  if (
    process.env.ENABLE_CDC_FAILURE_TESTS === "true" &&
    event.simulateFailure === true
  ) {
    throw new Error(
      "Simulated Event Processing Failure"
    );
  }

  console.log(
    "Event Processing Logic Completed"
  );
};


// Process individual Redis message
const processMessage = async (message) => {
  const messageId = message.id;

  try {
    const event = JSON.parse(
      message.message.data
    );

    // Process event
    await processEvent(event);

    // Acknowledge successfully processed event
    await redisClient.xAck(
      STREAM_KEY,
      GROUP_NAME,
      messageId
    );

    // Step 19: Record successful processing
    await recordEventProcessed();

    // Step 19: Calculate processing latency
    if (event.capturedAt) {
      const latency =
        Date.now() -
        new Date(event.capturedAt).getTime();

      await recordProcessingLatency(latency);
    }

    console.log(
      "Event Processed Successfully:",
      messageId
    );

  } catch (error) {
    console.error(
      "Event Processing Failed:",
      messageId,
      error.message
    );

    // Step 19: Record failed processing attempt
    await recordEventFailed();

    try {
      const event = JSON.parse(
        message.message.data
      );

      const retryCount = Number(
        event.retryCount || 0
      );

      // Maximum retries reached
      if (retryCount >= MAX_RETRIES) {
        console.log(
          "Maximum Retries Reached. Moving to DLQ..."
        );

        await moveToDeadLetterQueue({
          messageId,
          event,
          error: error.message
        });

        // ACK only after DLQ publishing succeeds
        await redisClient.xAck(
          STREAM_KEY,
          GROUP_NAME,
          messageId
        );

        console.log(
          "Failed Event Acknowledged After DLQ:",
          messageId
        );

        return;
      }

      // Schedule retry
      await scheduleRetry({
        messageId,
        event,
        error
      });

      // ACK original only after retry is scheduled
      await redisClient.xAck(
        STREAM_KEY,
        GROUP_NAME,
        messageId
      );

      console.log(
        "Original Failed Event Acknowledged:",
        messageId
      );

    } catch (retryError) {
      console.error(
        "Retry Handling Failed:",
        retryError.message
      );

      // Original message remains pending
    }
  }
};


// Start Redis Consumer
const startEventConsumer = async () => {
  const consumerName = `consumer-${process.pid}`;

  try {
    // Create Consumer Group
    try {
      await redisClient.xGroupCreate(
        STREAM_KEY,
        GROUP_NAME,
        "0",
        {
          MKSTREAM: true
        }
      );

      console.log(
        "Consumer Group Created"
      );

    } catch (error) {
      if (error.message.includes("BUSYGROUP")) {
        console.log(
          "Consumer Group Already Exists"
        );
      } else {
        throw error;
      }
    }

    console.log(
      "Consumer Started:",
      consumerName
    );


    // Retry Scheduler
    setInterval(async () => {
      try {
        await processDueRetries();

      } catch (error) {
        console.error(
          "Retry Scheduler Loop Failed:",
          error.message
        );
      }
    }, RETRY_CHECK_INTERVAL);


    // Continuously read messages
    while (true) {
      const response = await redisClient.xReadGroup(
        GROUP_NAME,
        consumerName,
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
    }

  } catch (error) {
    console.error(
      "Consumer Error:",
      error.message
    );

    throw error;
  }
};


module.exports = {
  startEventConsumer,
  processMessage
};
