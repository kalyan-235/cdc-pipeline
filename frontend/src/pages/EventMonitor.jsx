
import { useEffect, useState } from "react";
import {
  RefreshCw,
  Activity,
  AlertCircle,
  Radio,
  CheckCircle,
  XCircle,
  Clock,
  RotateCcw,
  Trash2,
} from "lucide-react";

import useApiData from "../hooks/useApiData";
import api from "../services/api";
import { getSocket } from "../services/socket";

import "../styles/ManagementPages.css";

const getMetrics = async () => {
  const response = await api.get("/metrics");
  return response.data?.data || response.data;
};

function EventMonitor() {
  const {
    data,
    loading,
    refreshing,
    error,
    refresh,
  } = useApiData(getMetrics);

  const [liveEvents, setLiveEvents] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  const events = data?.events || {};

  const cards = [
    ["Captured", events.captured ?? 0],
    ["Published", events.published ?? 0],
    ["Processed", events.processed ?? 0],
    ["Failed", events.failed ?? 0],
  ];

  // Listen for live Socket.IO events
  useEffect(() => {
    const socket = getSocket();

    if (!socket) return;

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const addEvent = (type, payload = {}) => {
      const newEvent = {
        id: `${Date.now()}-${Math.random()}`,
        type,
        payload,
        timestamp: new Date().toISOString(),
      };

      setLiveEvents((previous) =>
        [newEvent, ...previous].slice(0, 30)
      );
    };

    const handleCDC = (payload) =>
      addEvent("CDC Event", payload);

    const handleProcessed = (payload) =>
      addEvent("Processed", payload);

    const handleFailed = (payload) =>
      addEvent("Failed", payload);

    const handleRetry = (payload) =>
      addEvent("Retry Scheduled", payload);

    const handleDeadLetter = (payload) =>
      addEvent("Dead Letter", payload);

    // Initial connection status
    setIsConnected(socket.connected);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    socket.on("cdc:event", handleCDC);
    socket.on("event:processed", handleProcessed);
    socket.on("event:failed", handleFailed);
    socket.on("event:retry", handleRetry);
    socket.on("event:dead-letter", handleDeadLetter);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);

      socket.off("cdc:event", handleCDC);
      socket.off("event:processed", handleProcessed);
      socket.off("event:failed", handleFailed);
      socket.off("event:retry", handleRetry);
      socket.off("event:dead-letter", handleDeadLetter);
    };
  }, []);

  // Event type icon
  const getEventIcon = (type) => {
    switch (type) {
      case "CDC Event":
        return <Radio size={18} />;

      case "Processed":
        return <CheckCircle size={18} />;

      case "Failed":
        return <XCircle size={18} />;

      case "Retry Scheduled":
        return <RotateCcw size={18} />;

      case "Dead Letter":
        return <Trash2 size={18} />;

      default:
        return <Activity size={18} />;
    }
  };

  // Event description
  const getEventDescription = (event) => {
    const payload = event.payload;

    return (
      payload?.operationType ||
      payload?.failureReason ||
      payload?.message ||
      payload?.collection ||
      payload?.originalMessageId ||
      "Pipeline activity received"
    );
  };

  return (
    <div className="management-page">
      {/* Page Header */}
      <div className="management-heading">
        <div>
          <h2>Event Monitor</h2>
          <p>
            Monitor CDC event processing counters and live pipeline activity.
          </p>
        </div>

        <button onClick={refresh} disabled={refreshing}>
          <RefreshCw
            size={15}
            className={refreshing ? "spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* API Error */}
      {error && (
        <div className="management-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="management-empty">
          Loading event metrics...
        </div>
      ) : (
        <>
          {/* Event Metrics */}
          <div className="management-summary event-summary">
            {cards.map(([label, value]) => (
              <div key={label}>
                <span>{label} Events</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          {/* Pipeline Activity */}
          <div className="management-panel">
            <Activity size={22} />

            <h3>Pipeline Event Activity</h3>

            <p>
              Current pipeline status:{" "}
              <strong>
                {data?.pipelineStatus || "Unknown"}
              </strong>
            </p>

            <p>
              This section displays backend event counters and
              real-time Socket.IO activity.
            </p>
          </div>

          {/* Live Event Feed */}
          <div className="management-panel live-event-panel">
            <div className="management-page-header">
              <div>
                <h3>Live Event Feed</h3>
                <p>
                  Latest CDC pipeline events received in real time.
                </p>
              </div>

              <span className="management-status">
                <span
                  className={`status-dot ${
                    isConnected ? "connected" : "disconnected"
                  }`}
                />
                {isConnected ? "Connected" : "Disconnected"}
              </span>
            </div>

            {liveEvents.length === 0 ? (
              <div className="management-empty">
                <Clock size={25} />
                <p>Waiting for live CDC events...</p>
                <span>
                  Insert, update, or delete a document in MongoDB
                  to see activity here.
                </span>
              </div>
            ) : (
              <div className="live-event-list">
                {liveEvents.map((event) => (
                  <div
                    className="live-event-item"
                    key={event.id}
                  >
                    <div className="live-event-icon">
                      {getEventIcon(event.type)}
                    </div>

                    <div className="live-event-content">
                      <strong>{event.type}</strong>

                      <p>
                        {getEventDescription(event)}
                      </p>

                      <small>
                        {new Date(
                          event.timestamp
                        ).toLocaleString()}
                      </small>
                    </div>

                    <span className="live-event-badge">
                      {event.payload?.operationType ||
                        event.type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default EventMonitor;
