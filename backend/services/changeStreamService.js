
const mongoose = require("mongoose");

const {
  getCheckpoint,
  saveCheckpoint,
  markRecoveryRequired
} = require("./checkpointService");

const {
  recordEventCaptured
} = require("./metricsService");

const {
  RECONNECT_BASE_DELAY,
  RECONNECT_MAX_DELAY,
  RECONNECT_MAX_ATTEMPTS
} = require("../config/retryConfig");


// Identify expired or unavailable resume token errors
const isResumeTokenExpired = (error) => {
  if (!error) return false;

  return (
    error.code === 286 ||
    error.codeName === "ChangeStreamHistoryLost" ||
    error.codeName === "InvalidResumeToken" ||
    /resume token.*(not found|expired|history lost|no longer)/i.test(
      error.message || ""
    ) ||
    /ChangeStreamHistoryLost/i.test(
      error.message || ""
    )
  );
};


const startChangeStream = async (
  collectionName,
  onChange
) => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error(
      "MongoDB connection is not available"
    );
  }

  let stopped = false;
  let recoveryHalted = false;
  let currentStream = null;
  let reconnectAttempts = 0;


  const wait = (milliseconds) =>
    new Promise((resolve) =>
      setTimeout(resolve, milliseconds)
    );


  const getReconnectDelay = () => {
    const exponent = Math.min(
      reconnectAttempts - 1,
      10
    );

    return Math.min(
      RECONNECT_BASE_DELAY *
        Math.pow(2, exponent),
      RECONNECT_MAX_DELAY
    );
  };


  // Handle expired resume token
  const handleHistoryLost = async (error) => {
    recoveryHalted = true;

    const reason =
      error.message ||
      "MongoDB resume token is no longer available. Full resynchronization is required.";

    console.error(
      "\n========== RESUME TOKEN RECOVERY REQUIRED =========="
    );

    console.error(`Collection: ${collectionName}`);
    console.error(`Reason: ${reason}`);

    console.error(
      "Automatic reconnect stopped."
    );

    console.error(
      "A full snapshot/resynchronization is required."
    );

    console.error(
      "=====================================================\n"
    );

    await markRecoveryRequired({
      collectionName,
      reason
    });
  };


  // Start one Change Stream instance
  const runChangeStream = async () => {
    const checkpoint = await getCheckpoint(
      collectionName
    );

    if (checkpoint?.recoveryRequired) {
      recoveryHalted = true;

      console.error(
        `Recovery is already required for ${collectionName}.`
      );

      return "recovery-required";
    }

    const options = {
      fullDocument: "updateLookup"
    };

    if (checkpoint?.resumeToken) {
      options.resumeAfter = checkpoint.resumeToken;

      console.log(
        `Resuming Change Stream for ${collectionName}`
      );

    } else {
      console.log(
        `Starting New Change Stream for ${collectionName}`
      );
    }

    const stream = db
      .collection(collectionName)
      .watch([], options);

    currentStream = stream;

    console.log(
      `Change Stream started: ${collectionName}`
    );


    return new Promise((resolve) => {
      let settled = false;
      let processingBlocked = false;

      let processingQueue = Promise.resolve();


      const finish = (reason) => {
        if (settled) return;

        settled = true;
        resolve(reason);
      };


      // Listen for MongoDB changes
      stream.on("change", (change) => {
        processingQueue = processingQueue
          .then(async () => {
            if (
              processingBlocked ||
              stopped ||
              recoveryHalted
            ) {
              return;
            }

            try {
              console.log(
                "CDC Event Captured:",
                change.operationType
              );

              // Step 19: Record captured event
              await recordEventCaptured();

              // Publish event to Redis
              await onChange(change);

              // Save checkpoint only after successful publish
              await saveCheckpoint({
                collectionName,
                resumeToken: change._id,
                operationType: change.operationType
              });

              console.log(
                "Checkpoint Saved:",
                collectionName
              );

            } catch (error) {
              processingBlocked = true;

              console.error(
                "Event Processing Failed:",
                error.message
              );

              console.error(
                "Checkpoint NOT advanced."
              );

              finish("processing-error");

              await stream.close().catch(() => {});
            }
          })
          .catch((error) => {
            console.error(
              "Change Processing Queue Error:",
              error.message
            );

            processingBlocked = true;
            finish("processing-error");

            stream.close().catch(() => {});
          });
      });


      // Handle Change Stream errors
      stream.on("error", async (error) => {
        console.error(
          "Change Stream Error:",
          error.message
        );

        if (isResumeTokenExpired(error)) {
          try {
            await handleHistoryLost(error);

          } catch (recoveryError) {
            console.error(
              "Could not save recovery status:",
              recoveryError.message
            );

            recoveryHalted = true;
          }

          finish("recovery-required");

        } else {
          finish("error");
        }

        await stream.close().catch(() => {});
      });


      // Handle stream closure
      stream.on("close", () => {
        console.log(
          `Change Stream Closed: ${collectionName}`
        );

        finish("closed");
      });
    });
  };


  // Automatic reconnection supervisor
  const superviseChangeStream = async () => {
    while (!stopped && !recoveryHalted) {
      try {
        const result = await runChangeStream();

        if (
          stopped ||
          recoveryHalted ||
          result === "recovery-required"
        ) {
          break;
        }

        reconnectAttempts++;

        console.log(
          `Change Stream Reconnection Attempt: ${reconnectAttempts}`
        );

      } catch (error) {
        if (stopped) break;

        console.error(
          "Change Stream Startup Failed:",
          error.message
        );

        if (isResumeTokenExpired(error)) {
          try {
            await handleHistoryLost(error);

          } catch (recoveryError) {
            recoveryHalted = true;

            console.error(
              "Recovery Status Update Failed:",
              recoveryError.message
            );
          }

          break;
        }

        reconnectAttempts++;
      }

      if (stopped || recoveryHalted) break;

      const delay = getReconnectDelay();

      if (
        reconnectAttempts > RECONNECT_MAX_ATTEMPTS
      ) {
        console.warn(
          "Reconnect attempt limit reached. Continuing with maximum delay."
        );
      }

      console.log(
        `Reconnecting in ${delay / 1000} seconds...`
      );

      await wait(delay);
    }

    if (recoveryHalted) {
      console.error(
        `Change Stream halted. Full recovery required for ${collectionName}.`
      );
    }

    console.log(
      `Change Stream Supervisor Stopped: ${collectionName}`
    );
  };


  superviseChangeStream().catch((error) => {
    console.error(
      "Change Stream Supervisor Failed:",
      error.message
    );
  });


  return {
    stop: async () => {
      console.log(
        `Stopping Change Stream: ${collectionName}`
      );

      stopped = true;

      if (currentStream) {
        await currentStream.close().catch(() => {});
      }
    }
  };
};


module.exports = startChangeStream;
