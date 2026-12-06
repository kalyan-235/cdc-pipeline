
const Delivery = require("../models/Delivery");
const {
  deliverToDestination
} = require("./downstreamDeliveryService");

const RETRY_INTERVAL = 10000;
const BATCH_SIZE = 20;

let retryTimer = null;
let retryRunning = false;

const processDownstreamRetries = async () => {
  if (retryRunning) return;

  retryRunning = true;

  try {
    const now = new Date();

    const dueDeliveries = await Delivery.find({
      status: { $in: ["pending", "failed"] },
  nextAttemptAt: { $lte: now }
    })
      .sort({ nextAttemptAt: 1 })
      .limit(BATCH_SIZE);

    for (const delivery of dueDeliveries) {
      try {
        await deliverToDestination(delivery);
      } catch (error) {
        console.error(
          "Downstream Retry Error:",
          error.message
        );
      }
    }

    if (dueDeliveries.length > 0) {
      console.log(
        `Downstream Retry Worker Processed: ${dueDeliveries.length}`
      );
    }
  } catch (error) {
    console.error(
      "Downstream Retry Worker Failed:",
      error.message
    );
  } finally {
    retryRunning = false;
  }
};

const startDownstreamRetryWorker = () => {
  if (retryTimer) {
    console.log("Downstream Retry Worker Already Running");
    return;
  }

  console.log("Downstream Retry Worker Started");

  // Process already-due deliveries at startup.
  processDownstreamRetries();

  retryTimer = setInterval(
    processDownstreamRetries,
    RETRY_INTERVAL
  );
};

const stopDownstreamRetryWorker = () => {
  if (retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }

  console.log("Downstream Retry Worker Stopped");
};

const isDownstreamRetryWorkerRunning = () => {
  return Boolean(retryTimer);
};

module.exports = {
  startDownstreamRetryWorker,
  stopDownstreamRetryWorker,
  processDownstreamRetries,
  isDownstreamRetryWorkerRunning
};
