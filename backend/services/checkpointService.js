
const Checkpoint = require("../models/Checkpoint");

// Load checkpoint
const getCheckpoint = async (collectionName) => {
  try {
    const checkpoint = await Checkpoint.findOne({
      collectionName
    }).lean();

    if (!checkpoint) {
      console.log(`No checkpoint found for ${collectionName}`);
      return null;
    }

    return checkpoint;
  } catch (error) {
    console.error("Get Checkpoint Failed:", error.message);
    throw error;
  }
};

// Save Change Stream checkpoint
const saveCheckpoint = async ({
  collectionName,
  resumeToken,
  operationType
}) => {
  try {
    if (!resumeToken) {
      throw new Error("Resume token is required");
    }

    return await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          resumeToken,
          operationType,
          lastEventAt: new Date(),
          lastSavedAt: new Date(),
          recoveryRequired: false,
          recoveryReason: null,
          recoveryDetectedAt: null
        }
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );
  } catch (error) {
    console.error("Save Checkpoint Failed:", error.message);
    throw error;
  }
};

// Mark full recovery as required
const markRecoveryRequired = async ({
  collectionName,
  reason
}) => {
  try {
    const checkpoint = await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          recoveryRequired: true,
          recoveryReason: reason,
          recoveryDetectedAt: new Date()
        }
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    console.error(
      `Recovery Required for ${collectionName}: ${reason}`
    );

    return checkpoint;
  } catch (error) {
    console.error("Mark Recovery Required Failed:", error.message);
    throw error;
  }
};

// Step 22: Start snapshot
const startSnapshot = async ({
  collectionName,
  snapshotId
}) => {
  try {
    return await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          snapshotId,
          snapshotStatus: "running",
          snapshotStartedAt: new Date(),
          snapshotCompletedAt: null,
          snapshotLastId: null,
          snapshotCount: 0,
          snapshotError: null
        }
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );
  } catch (error) {
    console.error("Start Snapshot Failed:", error.message);
    throw error;
  }
};

// Step 22: Save snapshot progress
const updateSnapshotProgress = async ({
  collectionName,
  lastId,
  count
}) => {
  try {
    return await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          snapshotLastId: lastId,
          snapshotCount: count
        }
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    );
  } catch (error) {
    console.error("Snapshot Progress Update Failed:", error.message);
    throw error;
  }
};

// Step 22: Mark snapshot completed
const completeSnapshot = async ({
  collectionName,
  count
}) => {
  try {
    return await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          snapshotStatus: "completed",
          snapshotCompletedAt: new Date(),
          snapshotCount: count,
          snapshotError: null,
          recoveryRequired: false,
          recoveryReason: null,
          recoveryDetectedAt: null
        }
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    );
  } catch (error) {
    console.error("Complete Snapshot Failed:", error.message);
    throw error;
  }
};

// Step 22: Mark snapshot failed
const failSnapshot = async ({
  collectionName,
  error
}) => {
  try {
    return await Checkpoint.findOneAndUpdate(
      { collectionName },
      {
        $set: {
          snapshotStatus: "failed",
          snapshotError: error.message || String(error),
          recoveryRequired: true,
          recoveryReason: error.message || String(error)
        }
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    );
  } catch (updateError) {
    console.error(
      "Snapshot Failure Status Update Failed:",
      updateError.message
    );

    throw updateError;
  }
};

module.exports = {
  getCheckpoint,
  saveCheckpoint,
  markRecoveryRequired,
  startSnapshot,
  updateSnapshotProgress,
  completeSnapshot,
  failSnapshot
};
