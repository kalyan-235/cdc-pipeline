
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
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Checkpoint", checkpointSchema);
