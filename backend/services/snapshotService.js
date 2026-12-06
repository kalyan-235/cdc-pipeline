
const mongoose = require("mongoose");

const {
  startSnapshot,
  updateSnapshotProgress,
  completeSnapshot,
  failSnapshot
} = require("./checkpointService");

// Perform initial snapshot or full resynchronization.
const runSnapshot = async ({
  collectionName,
  publishEvent,
  batchSize = 100
}) => {
  if (!collectionName) {
    throw new Error("Collection name is required");
  }

  if (typeof publishEvent !== "function") {
    throw new Error("Snapshot publisher function is required");
  }

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("MongoDB connection is unavailable");
  }

  const snapshotId =
    `snapshot-${collectionName}-${Date.now()}`;

  let count = 0;

  try {
    console.log("\n========== SNAPSHOT STARTED ==========");
    console.log("Collection:", collectionName);
    console.log("Snapshot ID:", snapshotId);

    await startSnapshot({
      collectionName,
      snapshotId
    });

    const collection = db.collection(collectionName);

    const cursor = collection
      .find({})
      .sort({ _id: 1 })
      .batchSize(batchSize);

    for await (const document of cursor) {
      const snapshotEvent = {
        operationType: "snapshot",
        ns: {
          db: db.databaseName,
          coll: collectionName
        },
        documentKey: {
          _id: document._id
        },
        fullDocument: document,
        updateDescription: null,
        clusterTime: null
      };

      // Publish through the existing ETL pipeline.
      await publishEvent(snapshotEvent);

      count++;

      // Save progress after successful publishing.
      await updateSnapshotProgress({
        collectionName,
        lastId: document._id,
        count
      });

      if (count % 100 === 0) {
        console.log(
          `Snapshot Progress: ${count} documents`
        );
      }
    }

    await completeSnapshot({
      collectionName,
      count
    });

    console.log("Snapshot Completed Successfully");
    console.log("Total Documents:", count);
    console.log("======================================\n");

    return {
      success: true,
      collectionName,
      snapshotId,
      totalDocuments: count
    };

  } catch (error) {
    console.error(
      "Snapshot Processing Failed:",
      error.message
    );

    await failSnapshot({
      collectionName,
      error
    });

    throw error;
  }
};

module.exports = {
  runSnapshot
};
