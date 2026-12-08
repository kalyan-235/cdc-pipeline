
require("dotenv").config();

const validateEnv = require("./config/validateEnv");
validateEnv();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { createServer } = require("http");

const connectDB = require("./config/db");
const { connectRedis } = require("./config/redis");

const {
  notFoundHandler,
  errorHandler
} = require("./middleware/errorMiddleware");

const { apiLimiter } = require("./middleware/rateLimitMiddleware");

const startChangeStream = require("./services/changeStreamService");
const publishChangeEvent = require("./services/redisStreamService");

const { startEventConsumer } = require("./consumers/eventConsumer");
const { recoverPendingEvents } = require("./services/recoveryService");
const { startDownstreamRetryWorker } = require("./services/downstreamRetryService");

const {
  initializeSocket,
  emitToAdmins
} = require("./services/socketService");

const metricsRoutes = require("./routes/metricsRoutes");
const downstreamRoutes = require("./routes/downstreamRoutes");
const authRoutes = require("./routes/authRoutes");
const managementRoutes = require("./routes/managementRoutes");

const { protect } = require("./middleware/authMiddleware");
const { authorizeRoles } = require("./middleware/roleMiddleware");

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173"
}));
app.use(express.json({ limit: "1mb" }));

app.use("/api", apiLimiter);

// Public authentication
app.use("/api/auth", authRoutes);

// Protected admin APIs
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
      downstream: "Active",
      socket: "Enabled"
    }
  });
});

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Create one HTTP server for Express and Socket.IO.
const httpServer = createServer(app);

const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();
    console.log("MongoDB Connection Ready");

    // 2. Connect Redis
    await connectRedis();
    console.log("Redis Connection Ready");

    // 3. Initialize Socket.IO
    initializeSocket(httpServer);

    // 4. Start HTTP server
    httpServer.listen(PORT, () => {
      console.log(`CDC Pipeline Backend running on port ${PORT}`);
    });

    // 5. Start downstream retry worker
    startDownstreamRetryWorker();

    // 6. Recover pending Redis events
    await recoverPendingEvents();

    // 7. Start Redis consumer
    startEventConsumer().catch((error) => {
      console.error("Redis Consumer Failed:", error.message);
    });

    // 8. Start MongoDB Change Stream
    await startChangeStream("cdc_test", async (change) => {
      console.log("Publishing CDC Event:", change.operationType);

      // Notify connected admin dashboards.
      emitToAdmins("cdc:event", {
        operationType: change.operationType,
        collection: change.ns?.coll || "cdc_test",
        documentKey: change.documentKey || null,
        fullDocument: change.fullDocument || null
      });

      // Publish event to Redis.
      await publishChangeEvent(change);
    });

    console.log("CDC Pipeline Services Started Successfully");

  } catch (error) {
    console.error("Server Startup Failed:", error.message);
    process.exit(1);
  }
};

startServer();
