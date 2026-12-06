
const mongoose = require("mongoose");

const {
  getCheckpoint,
  saveCheckpoint,
  markRecoveryRequired
} = require("./checkpointService");

const {
  runSnapshot
} = require("./snapshotService");

const {
  recordEventCaptured
} = require("./metricsService");

const {
  RECONNECT_BASE_DELAY,
  RECONNECT_MAX_DELAY,
  RECONNECT_MAX_ATTEMPTS
} = require("../config/retryConfig");

const isResumeTokenExpired = (error) => {
  if (!error) return false;

  return (
    error.code === 286 ||
    error.codeName === "ChangeStreamHistoryLost" ||
    error.codeName === "InvalidResumeToken" ||
    /resume token.*(not found|expired|history lost|no longer)/i.test(
      error.message || ""
    ) ||
    /ChangeStreamHistoryLost/i.test(error.message || "")
  );
};

const startChangeStream = async (collectionName, onChange) => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("MongoDB connection is not available");
  }

  let stopped = false;
  let recoveryHalted = false;
  let currentStream = null;
  let reconnectAttempts = 0;
  let activeRun = null;

  const wait = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

  const getReconnectDelay = () => {
    const exponent = Math.min(reconnectAttempts - 1, 10);

    return Math.min(
      RECONNECT_BASE_DELAY * Math.pow(2, exponent),
      RECONNECT_MAX_DELAY
    );
  };

  // Process one live change and checkpoint only after publishing.
  const publishLiveEvent = async (change) => {
    await recordEventCaptured();

    await onChange(change);

    await saveCheckpoint({
      collectionName,
      resumeToken: change._id,
      operationType: change.operationType
    });

    console.log("Live Event Checkpoint Saved:", collectionName);
  };

  // Full snapshot and resynchronization.
  const performSnapshot = async () => {
    console.log(
      `Starting Snapshot / Resynchronization: ${collectionName}`
    );

    return runSnapshot({
      collectionName,
      publishEvent: onChange,
      batchSize: 100
    });
  };

  const runChangeStream = async () => {
    const checkpoint = await getCheckpoint(collectionName);

    const requiresSnapshot =
      !checkpoint ||
      checkpoint.recoveryRequired ||
      checkpoint.snapshotStatus === "failed" ||
      checkpoint.snapshotStatus === "running";

    const options = {
      fullDocument: "updateLookup"
    };

    if (checkpoint?.resumeToken && !requiresSnapshot) {
      options.resumeAfter = checkpoint.resumeToken;

      console.log(
        `Resuming Change Stream for ${collectionName}`
      );
    } else {
      console.log(
        `Opening Fresh Change Stream for ${collectionName}`
      );
    }

    // Open stream BEFORE snapshot to avoid missing new changes.
    const stream = db.collection(collectionName).watch([], options);

    currentStream = stream;

    console.log(`Change Stream opened: ${collectionName}`);

    return new Promise((resolve, reject) => {
      let settled = false;
      let snapshotInProgress = requiresSnapshot;
      let processingBlocked = false;

      const bufferedEvents = [];

      let processingQueue = Promise.resolve();

      const finish = (reason) => {
        if (settled) return;

        settled = true;
        resolve(reason);
      };

      const fail = (error) => {
        if (settled) return;

        settled = true;
        reject(error);
      };

      // Receive changes while snapshot is running.
      stream.on("change", (change) => {
        if (stopped || recoveryHalted || processingBlocked) {
          return;
        }

        if (snapshotInProgress) {
          bufferedEvents.push(change);

          console.log(
            "Live Event Buffered During Snapshot:",
            change.operationType
          );

          return;
        }

        processingQueue = processingQueue
          .then(async () => {
            if (stopped || recoveryHalted || processingBlocked) {
              return;
            }

            await publishLiveEvent(change);
          })
          .catch(async (error) => {
            processingBlocked = true;

            console.error(
              "Live Event Processing Failed:",
              error.message
            );

            finish("processing-error");

            await stream.close().catch(() => {});
          });
      });

      stream.on("error", async (error) => {
        console.error("Change Stream Error:", error.message);

        if (isResumeTokenExpired(error)) {
          try {
            await markRecoveryRequired({
              collectionName,
              reason: error.message
            });

            finish("recovery-required");
          } catch (recoveryError) {
            fail(recoveryError);
          }
        } else {
          finish("error");
        }

        await stream.close().catch(() => {});
      });

      stream.on("close", () => {
        console.log(`Change Stream Closed: ${collectionName}`);
        finish("closed");
      });

      // Snapshot starts only after the stream has been opened.
      const initialize = async () => {
        try {
          if (requiresSnapshot) {
            await performSnapshot();
          }

          snapshotInProgress = false;

          console.log(
            `Processing ${bufferedEvents.length} buffered events`
          );

          // Publish buffered live changes in arrival order.
          for (const change of bufferedEvents) {
            if (stopped || recoveryHalted || processingBlocked) {
              return;
            }

            await publishLiveEvent(change);
          }

          bufferedEvents.length = 0;

          console.log(
            `Snapshot and buffered events completed: ${collectionName}`
          );

        } catch (error) {
          processingBlocked = true;

          console.error(
            "Snapshot Initialization Failed:",
            error.message
          );

          finish("snapshot-error");

          await stream.close().catch(() => {});
        }
      };

      initialize();
    });
  };

  const superviseChangeStream = async () => {
    while (!stopped && !recoveryHalted) {
      try {
        const result = await runChangeStream();

        if (stopped || recoveryHalted) break;

        if (result === "recovery-required") {
          // Attempt a new stream and full snapshot.
          console.log(
            "Resume token recovery detected. Preparing resynchronization."
          );

          continue;
        }

        reconnectAttempts++;

        console.log(
          `Change Stream Reconnection Attempt: ${reconnectAttempts}`
        );

      } catch (error) {
        if (stopped) break;

        console.error(
          "Change Stream Supervisor Error:",
          error.message
        );

        if (isResumeTokenExpired(error)) {
          try {
            await markRecoveryRequired({
              collectionName,
              reason: error.message
            });
          } catch (markError) {
            console.error(markError.message);
            recoveryHalted = true;
            break;
          }
        }

        reconnectAttempts++;
      }

      if (stopped || recoveryHalted) break;

      if (reconnectAttempts > RECONNECT_MAX_ATTEMPTS) {
        console.warn(
          "Reconnect attempt limit reached. Continuing with maximum delay."
        );
      }

      const delay = getReconnectDelay();

      console.log(`Reconnecting in ${delay / 1000} seconds...`);

      await wait(delay);
    }

    console.log(
      `Change Stream Supervisor Stopped: ${collectionName}`
    );
  };

  activeRun = superviseChangeStream();

  activeRun.catch((error) => {
    console.error(
      "Change Stream Supervisor Failed:",
      error.message
    );
  });

  return {
    stop: async () => {
      console.log(`Stopping Change Stream: ${collectionName}`);

      stopped = true;

      if (currentStream) {
        await currentStream.close().catch(() => {});
      }

      await activeRun;
    }
  };
};

module.exports = startChangeStream;
