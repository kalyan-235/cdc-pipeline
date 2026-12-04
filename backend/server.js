
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const { connectRedis } = require("./config/redis");

const startChangeStream = require("./services/changeStreamService");
const publishChangeEvent = require("./services/redisStreamService");

const {
  startEventConsumer
} = require("./consumers/eventConsumer");

const {
  recoverPendingEvents
} = require("./services/recoveryService");
const metricsRoutes = require("./routes/metricsRoutes");


const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/metrics", metricsRoutes);

// Backend health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CDC Pipeline Backend is running!",
    services: {
      mongodb: "Connected",
      redis: "Connected"
    }
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();

    // 2. Connect Redis
    await connectRedis();

    // 3. Start Express API
    app.listen(PORT, () => {
      console.log(
        `CDC Pipeline Backend running on port ${PORT}`
      );
    });

    // 4. Start Redis Consumer
    startEventConsumer().catch((error) => {
      console.error(
        "Redis Consumer Failed:",
        error.message
      );
    });

    // 5. Recover pending Redis events
    await recoverPendingEvents();

    // 6. Start MongoDB Change Stream
    await startChangeStream(
      "cdc_test",
      async (change) => {
        console.log(
          "Publishing CDC Event:",
          change.operationType
        );

        // Publish event before checkpoint save
        await publishChangeEvent(change);
      }
    );

  } catch (error) {
    console.error(
      "Server Startup Failed:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
