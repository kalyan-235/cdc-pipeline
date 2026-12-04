
const mongoose = require("mongoose");

const {
  getCheckpoint,
  saveCheckpoint
} = require("./checkpointService");

const startChangeStream = async (
  collectionName,
  onChange
) => {
  try {
    const db = mongoose.connection.db;

    if (!db) {
      throw new Error("MongoDB connection is not available");
    }

    // Ensure source collection exists
    const collections = await db
      .listCollections(
        { name: collectionName },
        { nameOnly: true }
      )
      .toArray();

    if (collections.length === 0) {
      await db.createCollection(collectionName);
    }

    // Load previously saved checkpoint
    const checkpoint = await getCheckpoint(collectionName);

    const watchOptions = {
      fullDocument: "updateLookup"
    };

    // Resume from saved position when available
    if (checkpoint?.resumeToken) {
      watchOptions.resumeAfter = checkpoint.resumeToken;

      console.log(
        `Resuming Change Stream for ${collectionName}`
      );
    } else {
      console.log(
        `Starting New Change Stream for ${collectionName}`
      );
    }

    const collection = db.collection(collectionName);

    const changeStream = collection.watch(
      [],
      watchOptions
    );

    console.log(
      `Change Stream started: ${collectionName}`
    );

    // Sequential event processing queue

    let processingQueue = Promise.resolve();
    let processingBlocked = false;

    changeStream.on("change", (change) => {
    processingQueue = processingQueue.then(async () => {
        if (processingBlocked) {
        return;
        }

        try {
        console.log(
            "CDC Event Captured:",
            change.operationType
        );

        await onChange(change);

        await saveCheckpoint({
            collectionName,
            resumeToken: change._id,
            operationType: change.operationType
        });

        } catch (error) {
        processingBlocked = true;

        console.error(
            "Event Processing Failed. Checkpoint not advanced:",
            error.message
        );

        // Stop this stream so later events cannot advance
        // the checkpoint beyond the failed event.
        await changeStream.close().catch((closeError) => {
            console.error(
            "Change Stream Close Failed:",
            closeError.message
            );
        });
        }
    });
    });

    changeStream.on("error", (error) => {
      console.error(
        "Change Stream Error:",
        error.message
      );
    });

    changeStream.on("close", () => {
      console.log(
        `Change Stream Closed: ${collectionName}`
      );
    });

    return changeStream;

  } catch (error) {
    console.error(
      "Change Stream Startup Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = startChangeStream;
