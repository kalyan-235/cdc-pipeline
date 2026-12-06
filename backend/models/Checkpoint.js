
const mongoose = require("mongoose");

const checkpointSchema = new mongoose.Schema(
  {
    collectionName: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    // Change Stream checkpoint
    resumeToken: {
      type: mongoose.Schema.Types.Mixed,
      default: null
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
    },

    // Recovery information
    recoveryRequired: {
      type: Boolean,
      default: false
    },

    recoveryReason: {
      type: String,
      default: null
    },

    recoveryDetectedAt: {
      type: Date,
      default: null
    },

    // Step 22: Snapshot information
    snapshotId: {
      type: String,
      default: null
    },

    snapshotStatus: {
      type: String,
      enum: ["pending", "running", "completed", "failed"],
      default: "pending"
    },

    snapshotStartedAt: {
      type: Date,
      default: null
    },

    snapshotCompletedAt: {
      type: Date,
      default: null
    },

    snapshotLastId: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    snapshotCount: {
      type: Number,
      default: 0
    },

    snapshotError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Checkpoint", checkpointSchema);
