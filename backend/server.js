
require("dotenv").config();

const validateEnv = require("./config/validateEnv");
validateEnv();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const { connectRedis } = require("./config/redis");
const {
  notFoundHandler,
  errorHandler
} = require("./middleware/errorMiddleware");

const {
  apiLimiter
} = require("./middleware/rateLimitMiddleware");

const startChangeStream = require(
  "./services/changeStreamService"
);

const publishChangeEvent = require(
  "./services/redisStreamService"
);

const {
  startEventConsumer
} = require("./consumers/eventConsumer");

const {
  recoverPendingEvents
} = require("./services/recoveryService");

const {
  startDownstreamRetryWorker
} = require("./services/downstreamRetryService");

const metricsRoutes = require("./routes/metricsRoutes");
const downstreamRoutes = require("./routes/downstreamRoutes");
const { protect } = require("./middleware/authMiddleware");

const {
  authorizeRoles
} = require("./middleware/roleMiddleware");
const authRoutes = require("./routes/authRoutes");
const managementRoutes = require("./routes/managementRoutes");

const app = express();
const helmet = require("helmet");

app.use(cors());
app.use(express.json());

// General API rate limiting
app.use("/api", apiLimiter);

// API Routes

// Public authentication routes
app.use("/api/auth", authRoutes);

// Admin-only management APIs
app.use(
  "/api/metrics",
  protect,
  authorizeRoles("admin"),
  metricsRoutes
);

app.use(
  "/api/downstream",
  protect,
  authorizeRoles("admin"),
  downstreamRoutes
);
app.use(
  "/api/management",
  protect,
  authorizeRoles("admin"),
  managementRoutes
);

// Backend health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CDC Pipeline Backend is running!",
    services: {
      mongodb: "Connected",
      redis: "Connected",
      downstream: "Active"
    }
  });
});

// Handle unknown routes
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;


// Start Server
const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();

    console.log(
      "MongoDB Connection Ready"
    );


    // 2. Connect Redis
    await connectRedis();

    console.log(
      "Redis Connection Ready"
    );


    // 3. Start Express API
    const server = app.listen(PORT, () => {
      console.log(
        `CDC Pipeline Backend running on port ${PORT}`
      );
    });


    // 4. Start Downstream Retry Worker
    startDownstreamRetryWorker();


    // 5. Recover pending Redis events
    await recoverPendingEvents();


    // 6. Start Redis Consumer
    startEventConsumer().catch((error) => {
      console.error(
        "Redis Consumer Failed:",
        error.message
      );
    });


    // 7. Start MongoDB Change Stream
    await startChangeStream(
      "cdc_test",
      async (change) => {
        console.log(
          "Publishing CDC Event:",
          change.operationType
        );

        // Publish event to Redis
        await publishChangeEvent(change);
      }
    );


    console.log(
      "CDC Pipeline Services Started Successfully"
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
