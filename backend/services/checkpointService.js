
const Checkpoint = require("../models/Checkpoint");

// Get saved checkpoint for a collection
const getCheckpoint = async (collectionName) => {
  try {
    const checkpoint = await Checkpoint.findOne({
      collectionName
    }).lean();

    if (!checkpoint) {
      console.log(
        `No checkpoint found for ${collectionName}`
      );

      return null;
    }

    console.log(
      `Checkpoint loaded for ${collectionName}`
    );

    return checkpoint;

  } catch (error) {
    console.error(
      "Get Checkpoint Failed:",
      error.message
    );

    throw error;
  }
};

// Save the latest successfully published resume token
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
          lastSavedAt: new Date()
        }
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    console.log(
      `Checkpoint Saved: ${collectionName}`
    );

    return checkpoint;

  } catch (error) {
    console.error(
      "Save Checkpoint Failed:",
      error.message
    );

    throw error;
  }
};

module.exports = {
  getCheckpoint,
  saveCheckpoint
};
