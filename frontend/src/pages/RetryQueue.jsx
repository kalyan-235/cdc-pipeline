import { useEffect } from "react";
import { getSocket } from "../services/socket";
import {
  RefreshCw,
  RotateCcw,
  Clock,
  AlertCircle,
  Activity,
  Database
} from "lucide-react";

import managementService from "../services/managementService";
import useApiData from "../hooks/useApiData";
import "../styles/ManagementPages.css";

const formatDate = (value) => {
  if (!value) return "N/A";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "N/A"
    : date.toLocaleString();
};

function RetryQueue() {
  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useApiData(managementService.getRetries);
  
  useEffect(() => {
  const socket = getSocket();
  if (!socket) return;

  const handleRetryUpdate = () => refresh();

  socket.on("event:retry", handleRetryUpdate);
  socket.on("event:processed", handleRetryUpdate);
  socket.on("event:failed", handleRetryUpdate);

  return () => {
    socket.off("event:retry", handleRetryUpdate);
    socket.off("event:processed", handleRetryUpdate);
    socket.off("event:failed", handleRetryUpdate);
  };
}, [refresh]);

  const records = Array.isArray(data)
    ? data
    : data?.data || data?.retries || [];

  const totalRetries = records.length;

  const maxRetryCount = records.length
    ? Math.max(
        ...records.map(({ event }) =>
          Number(event?.retryCount || 0)
        )
      )
    : 0;

  return (
    <div className="management-page">

      <div className="management-heading">
        <div>
          <h2>Retry Queue</h2>
          <p>
            Monitor events scheduled for automatic reprocessing.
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

      <div className="management-stats-grid">

        <div className="management-stat-card">
          <Activity size={19} />
          <span>Scheduled Retry Events</span>
          <strong>{totalRetries}</strong>
        </div>

        <div className="management-stat-card">
          <RotateCcw size={19} />
          <span>Highest Retry Count</span>
          <strong>{maxRetryCount}</strong>
        </div>

      </div>

      {loading ? (
        <div className="management-empty">
          Loading scheduled retries...
        </div>
      ) : records.length === 0 ? (
        <div className="management-empty">
          <Clock size={30} />
          <p>No events are currently waiting for retry.</p>
        </div>
      ) : (
        <div className="management-panel">

          <h3>
            <Database size={19} />
            Scheduled Retry Events
          </h3>

          <div className="management-table-wrap">

            <table className="management-table">

              <thead>
                <tr>
                  <th>Original Message ID</th>
                  <th>Operation</th>
                  <th>Collection</th>
                  <th>Retry Count</th>
                  <th>Last Error</th>
                  <th>Last Failed At</th>
                  <th>Scheduled At</th>
                </tr>
              </thead>

              <tbody>
                {records.map((item, index) => {
                  const event = item.event || {};

                  return (
                    <tr
                      key={
                        event.originalMessageId ||
                        `${item.scheduledAt}-${index}`
                      }
                    >

                      <td>
                        {event.originalMessageId || "N/A"}
                      </td>

                      <td>
                        {event.operationType || "N/A"}
                      </td>

                      <td>
                        {event.collection || "N/A"}
                      </td>

                      <td>
                        {event.retryCount ?? 0}
                      </td>

                      <td>
                        {event.lastError || "N/A"}
                      </td>

                      <td>
                        {formatDate(event.lastFailedAt)}
                      </td>

                      <td>
                        <Clock size={13} />
                        {formatDate(item.scheduledAt)}
                      </td>

                    </tr>
                  );
                })}
              </tbody>

            </table>

          </div>

        </div>
      )}

    </div>
  );
}

export default RetryQueue;
