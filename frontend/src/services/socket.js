
import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

let socket;

export const connectSocket = () => {
  const token = localStorage.getItem("cdc_admin_token");

  if (!token) {
    console.error("Socket connection cancelled: Admin token missing");
    return null;
  }

  if (socket?.connected) {
    return socket;
  }

  if (!socket) {
    // 1. Create socket first.
    socket = io(SOCKET_URL, {
      autoConnect: false,
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });

    // 2. Connection events.
    socket.on("connect", () => {
      console.log("Socket Connected:", socket.id);
    });

    socket.on("pipeline:connected", (data) => {
      console.log("CDC Pipeline Live:", data);
    });

    socket.on("connect_error", (error) => {
      console.error("Socket Connection Error:", error.message);
    });

    socket.on("disconnect", (reason) => {
      console.log("Socket Disconnected:", reason);
    });

    // 3. CDC events.
    socket.on("cdc:event", (event) => {
      console.log("Live CDC Event:", event);
    });

    // 4. Processing events.
    socket.on("event:processed", (event) => {
      console.log("Event Processed:", event);
    });

    socket.on("event:failed", (event) => {
      console.log("Event Failed:", event);
    });

    socket.on("event:retry", (event) => {
      console.log("Event Retry Scheduled:", event);
    });

    socket.on("event:dead-letter", (event) => {
      console.log("Event Moved to DLQ:", event);
    });

    // 5. Downstream delivery events.
    socket.on("delivery:updated", (delivery) => {
      console.log("Downstream Delivery Updated:", delivery);
    });

  } else {
    // Refresh token before reconnecting.
    socket.auth = { token };
  }

  // 6. Connect socket.
  socket.connect();

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = () => socket;
