
const { redisClient } = require("../config/redis");

const {
  recordEventPublished
} = require("./metricsService");

const STREAM_KEY = "cdc:events";

const publishChangeEvent = async (change) => {
  try {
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

    const streamId = await redisClient.xAdd(
      STREAM_KEY,
      "*",
      {
        data: JSON.stringify(eventPayload)
      }
    );

    await recordEventPublished();

    console.log("Redis Event Published:", streamId);

    return streamId;

  } catch (error) {
    console.error(
      "Redis Publishing Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = publishChangeEvent;
