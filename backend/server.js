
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

const recoverPendingEvents = require("./services/recoveryService");


const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Test API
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

// Start Server
const PORT = process.env.PORT || 5000;


const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();

    // 2. Connect Redis
    await connectRedis();

    // 3. Start MongoDB Change Stream
    await startChangeStream("cdc_test", async (change) => {
      console.log(
        "Publishing CDC Event:",
        change.operationType
      );

      // Publish must complete before checkpoint is saved
      await publishChangeEvent(change);
    });

    // 4. Start Redis Consumer
    startEventConsumer().catch((error) => {
      console.error(
        "Redis Consumer Failed:",
        error.message
      );
    });

    // 5. Recover pending events
    await recoverPendingEvents().catch((error) => {
      console.error(
        "Startup Recovery Failed:",
        error.message
      );
    });

    // 6. Start Express Server
    app.listen(PORT, () => {
      console.log(
        `CDC Pipeline Backend running on port ${PORT}`
      );
    });

  } catch (error) {
    console.error(
      "Server Startup Failed:",
      error.message
    );

    process.exit(1);
  }
};

startServer();

