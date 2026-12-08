
const { redisClient } = require("../config/redis");

const {
  STREAM_KEY,
  GROUP_NAME,
  MAX_RETRIES,
  RETRY_CHECK_INTERVAL
} = require("../config/retryConfig");

const {
  dispatchToDownstream
} = require("../services/downstreamDeliveryService");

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

const {
  setConsumerStatus
} = require("../services/workerStatusService");

const {
  emitToAdmins
} = require("../services/socketService");


// Process individual CDC event.
const processEvent = async (event, messageId) => {
  console.log(
    "Processing Event:",
    event.operationType,
    event.collection || event.ns?.coll
  );

  // Failure simulation for testing.
  if (
    process.env.ENABLE_CDC_FAILURE_TESTS === "true" &&
    event.simulateFailure === true
  ) {
    throw new Error(
      "Simulated Event Processing Failure"
    );
  }

  // Dispatch event to downstream destinations.
  await dispatchToDownstream({
    eventId: messageId,
    event
  });

  console.log(
    "Downstream Dispatch Completed:",
    messageId
  );

  console.log(
    "Event Processing Logic Completed"
  );
};


// Process individual Redis message.
const processMessage = async (message) => {
  const messageId = message.id;

  let event;

  try {
    // Parse Redis message.
    event = JSON.parse(
      message.message.data
    );

    // Process event and downstream delivery.
    await processEvent(event, messageId);

    // Acknowledge only after processing completes.
    await redisClient.xAck(
      STREAM_KEY,
      GROUP_NAME,
      messageId
    );

    // Record successful processing.
    await recordEventProcessed();

    // Calculate processing latency.
    if (event.capturedAt) {
      const capturedAt = new Date(
        event.capturedAt
      ).getTime();

      if (Number.isFinite(capturedAt)) {
        const latency = Date.now() - capturedAt;

        if (latency >= 0) {
          await recordProcessingLatency(latency);
        }
      }
    }

    // Notify connected dashboards.
    emitToAdmins("event:processed", {
      messageId,
      operationType: event.operationType,
      collection: event.collection || event.ns?.coll,
      documentKey: event.documentKey,
      processedAt: new Date().toISOString()
    });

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

    // Record failed processing attempt.
    await recordEventFailed();

    // Notify dashboards about processing failure.
    emitToAdmins("event:failed", {
      messageId,
      operationType: event?.operationType,
      collection: event?.collection || event?.ns?.coll,
      error: error.message
    });

    try {
      // Parse event if parsing failed earlier.
      if (!event) {
        event = JSON.parse(
          message.message.data
        );
      }

      const retryCount = Number(
        event.retryCount || 0
      );

      // Maximum retries reached.
      if (retryCount >= MAX_RETRIES) {
        console.log(
          "Maximum Retries Reached. Moving to DLQ..."
        );

        await moveToDeadLetterQueue({
          messageId,
          event,
          error: error.message
        });

        // ACK only after DLQ publishing succeeds.
        await redisClient.xAck(
          STREAM_KEY,
          GROUP_NAME,
          messageId
        );

        // Notify dashboards about DLQ movement.
        emitToAdmins("event:dead-letter", {
          messageId,
          operationType: event.operationType,
          collection: event.collection || event.ns?.coll,
          retryCount,
          error: error.message
        });

        console.log(
          "Failed Event Acknowledged After DLQ:",
          messageId
        );

        return;
      }

      // Schedule retry.
      await scheduleRetry({
        messageId,
        event,
        error
      });

      // Notify dashboards after retry scheduling succeeds.
      emitToAdmins("event:retry", {
        messageId,
        operationType: event.operationType,
        collection: event.collection || event.ns?.coll,
        retryCount: retryCount + 1,
        error: error.message
      });

      // ACK original only after retry is scheduled.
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

      // Original message remains pending.
    }
  }
};


// Start Redis Consumer.
const startEventConsumer = async () => {
  const consumerName = `consumer-${process.pid}`;

  // Update worker status.
  setConsumerStatus("starting");

  try {
    // Create Consumer Group.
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

    // Consumer is ready.
    setConsumerStatus("running");

    console.log(
      "Consumer Started:",
      consumerName
    );

    // Existing Redis Retry Scheduler.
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

    // Continuously read messages.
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
    // Update actual worker status.
    setConsumerStatus("error");

    console.error(
      "Consumer Error:",
      error.message
    );

    throw error;
  }
};


module.exports = {
  startEventConsumer,
  processMessage,
  processEvent
};
