
const Delivery = require("../models/Delivery");

const {
  getDownstreamDestinations
} = require("../config/downstreamConfig");

const {
  emitToAdmins
} = require("./socketService");

const MAX_ATTEMPTS = 5;
const BASE_RETRY_DELAY = 5000;
const MAX_RETRY_DELAY = 300000;

const getRetryDelay = (attempts) => {
  return Math.min(
    BASE_RETRY_DELAY * Math.pow(2, Math.max(0, attempts - 1)),
    MAX_RETRY_DELAY
  );
};

// Send delivery status updates to connected admin dashboards.
const emitDeliveryUpdate = (delivery) => {
  emitToAdmins("delivery:updated", {
    eventId: delivery.eventId,
    deliveryId: delivery._id?.toString(),
    destinationName: delivery.destinationName,
    status: delivery.status,
    attempts: delivery.attempts,
    maxAttempts: delivery.maxAttempts,
    responseStatus: delivery.responseStatus,
    lastError: delivery.lastError,
    deliveredAt: delivery.deliveredAt,
    nextAttemptAt: delivery.nextAttemptAt
  });
};

const sendWebhook = async (destination, payload) => {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  try {
    const response = await fetch(destination.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...destination.headers
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const responseBody = await response.text();

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status}: ${responseBody.slice(0, 1000)}`
      );
    }

    return {
      status: response.status,
      body: responseBody.slice(0, 5000)
    };
  } finally {
    clearTimeout(timeout);
  }
};

const deliverToDestination = async (delivery) => {
  if (
    delivery.status === "delivered" ||
    delivery.status === "dead"
  ) {
    return delivery;
  }

  const now = new Date();

  delivery.attempts += 1;
  delivery.lastAttemptAt = now;

  try {
    const destination = {
      name: delivery.destinationName,
      url: delivery.destinationUrl,
      headers: delivery.headers || {}
    };

    const result = await sendWebhook(
      destination,
      delivery.payload
    );

    delivery.status = "delivered";
    delivery.responseStatus = result.status;
    delivery.responseBody = result.body;
    delivery.deliveredAt = new Date();
    delivery.nextAttemptAt = null;
    delivery.lastError = null;

    await delivery.save();

    // Notify dashboard about successful delivery.
    emitDeliveryUpdate(delivery);

    console.log(
      `Downstream Delivered: ${delivery.destinationName}`
    );

    return delivery;
  } catch (error) {
    delivery.lastError = error.message;

    if (delivery.attempts >= delivery.maxAttempts) {
      delivery.status = "dead";
      delivery.nextAttemptAt = null;
    } else {
      delivery.status = "failed";

      delivery.nextAttemptAt = new Date(
        Date.now() + getRetryDelay(delivery.attempts)
      );
    }

    await delivery.save();

    // Notify dashboard about failed/dead delivery.
    emitDeliveryUpdate(delivery);

    console.error(
      `Downstream Delivery Failed: ${delivery.destinationName}`,
      error.message
    );

    return delivery;
  }
};

// Called by the existing Redis event consumer.
const dispatchToDownstream = async ({ eventId, event }) => {
  if (!eventId || !event) {
    throw new Error("eventId and event are required");
  }

  const destinations = getDownstreamDestinations();

  if (destinations.length === 0) {
    console.log("No downstream destinations configured");
    return [];
  }

  const deliveries = [];

  for (const destination of destinations) {
    // Idempotent record creation.
    const delivery = await Delivery.findOneAndUpdate(
      {
        eventId,
        destinationName: destination.name
      },
      {
        $setOnInsert: {
          eventId,
          destinationName: destination.name,
          destinationUrl: destination.url,
          payload: event,
          status: "pending",
          attempts: 0,
          maxAttempts: MAX_ATTEMPTS,
          nextAttemptAt: new Date()
        }
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true
      }
    );

    if (
      delivery.status === "pending" ||
      delivery.status === "failed"
    ) {
      await deliverToDestination(delivery);
    }

    deliveries.push(delivery);
  }

  return deliveries;
};

module.exports = {
  dispatchToDownstream,
  deliverToDestination,
  getRetryDelay
};
