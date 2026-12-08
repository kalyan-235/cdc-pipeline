
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Admin = require("../models/Admin");

let io;

const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  // Authenticate every Socket.IO connection using JWT.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      if (!process.env.JWT_SECRET) {
        return next(new Error("Authentication service is not configured"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (!decoded.id || !mongoose.isValidObjectId(decoded.id)) {
        return next(new Error("Invalid authentication token"));
      }

      const admin = await Admin.findById(decoded.id)
        .select("_id email role isActive");

      if (!admin || !admin.isActive || admin.role !== "admin") {
        return next(new Error("Admin account is unavailable"));
      }

      socket.admin = {
        id: admin._id.toString(),
        email: admin.email,
        role: admin.role
      };

      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join("admins");

    console.log("Admin Socket Connected:", socket.admin.email);

    socket.emit("pipeline:connected", {
      success: true,
      message: "Connected to CDC Pipeline live monitoring",
      connectedAt: new Date().toISOString()
    });

    socket.on("disconnect", (reason) => {
      console.log(
        "Admin Socket Disconnected:",
        socket.admin.email,
        reason
      );
    });
  });

  console.log("Socket.IO Server Initialized");

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};

const emitToAdmins = (eventName, payload) => {
  if (!io) {
    console.warn(`Socket.IO unavailable. Skipping: ${eventName}`);
    return;
  }

  io.to("admins").emit(eventName, {
    ...payload,
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  initializeSocket,
  getIO,
  emitToAdmins
};
