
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

    console.log(`Checkpoint loaded for ${collectionName}`);

    return checkpoint;
  } catch (error) {
    console.error("Get Checkpoint Failed:", error.message);
    throw error;
  }
};

// Save successfully published event checkpoint
const saveCheckpoint = async ({
  collectionName,
  resumeToken,
  operationType
}) => {
  try {
    if (!resumeToken) {
      throw new Error("Resume token is required");
    }

    const checkpoint = await Checkpoint.findOneAndUpdate(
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

    console.log(`Checkpoint Saved: ${collectionName}`);

    return checkpoint;
  } catch (error) {
    console.error("Save Checkpoint Failed:", error.message);
    throw error;
  }
};

// Mark checkpoint as requiring full recovery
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
        returnDocument: "after",
        runValidators: true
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

module.exports = {
  getCheckpoint,
  saveCheckpoint,
  markRecoveryRequired
};
