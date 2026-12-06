
const { redisClient } = require("../config/redis");

const {
  recordEventPublished
} = require("./metricsService");

const {
  transformEvent
} = require("./dataTransformationService");

const {
  sanitizeEvent
} = require("./dataSanitizationService");

const STREAM_KEY = "cdc:events";

const publishChangeEvent = async (change) => {
  try {
    // Step 1: Build original CDC event.
    const eventPayload = {
      operationType: change.operationType,
      database: change.ns?.db,
      collection: change.ns?.coll,
      documentKey: change.documentKey,
      fullDocument: change.fullDocument || null,
      updateDescription: change.updateDescription || null,
      clusterTime: change.clusterTime,
      capturedAt: new Date().toISOString()
    };

    // Step 2: Transform the event.
    const transformedEvent = transformEvent(eventPayload);

    // Step 3: Sanitize the transformed event.
    const sanitizedEvent = sanitizeEvent(transformedEvent);

    // Step 4: Publish to Redis.
    const streamId = await redisClient.xAdd(
      STREAM_KEY,
      "*",
      {
        data: JSON.stringify(sanitizedEvent)
      }
    );

    // Step 5: Update publishing metrics.
    await recordEventPublished();

    console.log(
      "Transformed and Sanitized Event Published:",
      streamId
    );

    return streamId;

  } catch (error) {
    console.error(
      "CDC Event Processing Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = publishChangeEvent;
