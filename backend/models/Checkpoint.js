
const mongoose = require("mongoose");

const checkpointSchema = new mongoose.Schema(
  {
    collectionName: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    resumeToken: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },

    operationType: {
      type: String,
      default: null
    },

    lastEventAt: {
      type: Date,
      default: Date.now
    },

    lastSavedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "Checkpoint",
  checkpointSchema
);
