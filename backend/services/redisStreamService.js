
const { redisClient } = require("../config/redis");

const STREAM_KEY = "cdc:events";

const publishChangeEvent = async (change) => {
  try {
    // Prepare CDC event payload
    const eventPayload = {
      operationType: change.operationType,
      database: change.ns?.db,
      collection: change.ns?.coll,
      documentKey: change.documentKey,
      fullDocument: change.fullDocument || null,
      updateDescription: change.updateDescription || null,
      clusterTime: change.clusterTime?.toString() || null,
      capturedAt: new Date().toISOString()
    };

    // Publish event into Redis Stream
    const streamId = await redisClient.xAdd(
      STREAM_KEY,
      "*",
      {
        data: JSON.stringify(eventPayload)
      }
    );

    console.log("\n========== REDIS EVENT PUBLISHED ==========");
    console.log("Stream:", STREAM_KEY);
    console.log("Stream ID:", streamId);
    console.log("Operation:", eventPayload.operationType);
    console.log("Collection:", eventPayload.collection);
    console.log("===========================================\n");

    return streamId;

  } catch (error) {
    console.error("Redis Publish Failed:", error.message);
    throw error;
  }
};

module.exports = publishChangeEvent;
