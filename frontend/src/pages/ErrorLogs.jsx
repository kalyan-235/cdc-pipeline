
import { useState, useEffect } from "react";
import { getSocket } from "../services/socket";
import {
  RefreshCw,
  RotateCcw,
  AlertCircle,
  Trash2,
  Clock,
  Database
} from "lucide-react";

import managementService from "../services/managementService";
import useApiData from "../hooks/useApiData";
import "../styles/ManagementPages.css";

function ErrorLogs() {
  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useApiData(managementService.getDeadLetters);
  useEffect(() => {
  const socket = getSocket();
  if (!socket) return;

  const handleDeadLetterUpdate = () => refresh();

  socket.on("event:dead-letter", handleDeadLetterUpdate);

  return () => {
    socket.off("event:dead-letter", handleDeadLetterUpdate);
  };
}, [refresh]);

  const [retryingId, setRetryingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState(false);

  const records = Array.isArray(data)
    ? data
    : data?.data || data?.deadLetters || [];

  const retryEvent = async (item) => {
    const id = item.id;

    if (!id) {
      setActionMessage("Dead-letter entry ID is missing.");
      setActionError(true);
      return;
    }

    try {
      setRetryingId(id);
      setActionMessage("");
      setActionError(false);

      await managementService.retryDeadLetter(id);

      setActionMessage(
        `Event ${item.originalMessageId || id} successfully requeued.`
      );

      await refresh();

    } catch (err) {
      setActionMessage(
        err.response?.data?.message ||
        "Unable to retry this event."
      );

      setActionError(true);

    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="management-page">

      <div className="management-heading">
        <div>
          <h2>Dead Letter Queue</h2>
          <p>
            Inspect permanently failed events and manually
            requeue them for processing.
          </p>
        </div>

        <button onClick={refresh} disabled={refreshing}>
          <RefreshCw size={15} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="management-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {actionMessage && (
        <div className={
          actionError
            ? "management-error"
            : "management-notice"
        }>
          {actionError
            ? <AlertCircle size={17} />
            : <RotateCcw size={17} />
          }
          {actionMessage}
        </div>
      )}

      <div className="management-stats-grid">

        <div className="management-stat-card">
          <span>Total DLQ Events</span>
          <strong>{records.length}</strong>
        </div>

        <div className="management-stat-card">
          <span>Maximum Retry Count</span>
          <strong>
            {records.length
              ? Math.max(...records.map(
                  item => Number(item.retryCount || 0)
                ))
              : 0}
          </strong>
        </div>

      </div>

      {loading ? (
        <div className="management-empty">
          Loading dead-letter events...
        </div>
      ) : records.length === 0 ? (
        <div className="management-empty">
          <Trash2 size={28} />
          <p>No dead-letter events found.</p>
        </div>
      ) : (
        <div className="management-panel">

          <h3>
            <Database size={19} />
            Failed Event Records
          </h3>

          <div className="management-table-wrap">
            <table className="management-table">

              <thead>
                <tr>
                  <th>DLQ Entry ID</th>
                  <th>Operation</th>
                  <th>Collection</th>
                  <th>Retry Count</th>
                  <th>Failure Reason</th>
                  <th>Failed At</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {records.map((item) => (
                  <tr key={item.id}>

                    <td title={item.id}>
                      {item.id || "N/A"}
                    </td>

                    <td>
                      {item.operationType || "N/A"}
                    </td>

                    <td>
                      {item.collection || "N/A"}
                    </td>

                    <td>
                      {item.retryCount ?? 0}
                    </td>

                    <td>
                      {item.failureReason || "Unknown error"}
                    </td>

                    <td>
                      <Clock size={13} />
                      {item.failedAt
                        ? new Date(item.failedAt).toLocaleString()
                        : "N/A"}
                    </td>

                    <td>
                      <button
                        className="management-action"
                        disabled={
                          !item.id || retryingId === item.id
                        }
                        onClick={() => retryEvent(item)}
                      >
                        <RotateCcw size={14} />

                        {retryingId === item.id
                          ? "Retrying..."
                          : "Retry"}
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>

        </div>
      )}

    </div>
  );
}

export default ErrorLogs;
