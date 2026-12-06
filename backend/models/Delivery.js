
const mongoose = require("mongoose");

const deliverySchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true
    },

    destinationName: {
      type: String,
      required: true
    },

    destinationUrl: {
      type: String,
      required: true
    },

    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },

    status: {
      type: String,
      enum: ["pending", "delivered", "failed", "dead"],
      default: "pending",
      index: true
    },

    attempts: {
      type: Number,
      default: 0
    },

    maxAttempts: {
      type: Number,
      default: 5
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
      index: true
    },

    lastAttemptAt: {
      type: Date,
      default: null
    },

    deliveredAt: {
      type: Date,
      default: null
    },

    responseStatus: {
      type: Number,
      default: null
    },

    responseBody: {
      type: String,
      default: null
    },

    lastError: {
      type: String,
      default: null
    }
  },
  { timestamps: true }
);

// One delivery record per event and destination.
deliverySchema.index(
  { eventId: 1, destinationName: 1 },
  { unique: true }
);

deliverySchema.index({
  status: 1,
  nextAttemptAt: 1
});

module.exports = mongoose.model("Delivery", deliverySchema);
