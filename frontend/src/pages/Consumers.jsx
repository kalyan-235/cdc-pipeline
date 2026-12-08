
import { useCallback, useEffect, useState } from "react";
import { getSocket } from "../services/socket";

import {
  RefreshCw,
  AlertCircle,
  Radio,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Activity,
} from "lucide-react";

import managementService from "../services/managementService";
import "../styles/ManagementPages.css";

function Consumers() {
  // =====================================
  // STATE
  // =====================================

  const [deliveries, setDeliveries] = useState([]);

  const [stats, setStats] = useState({
    pending: 0,
    delivered: 0,
    failed: 0,
    dead: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // =====================================
  // FETCH DELIVERY DATA
  // =====================================

  const fetchData = useCallback(async (manual = false) => {
    try {
      if (manual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const [deliveryResponse, statsResponse] = await Promise.all([
        managementService.getDownstream(page, 20),
        managementService.getDownstreamStats(),
      ]);

      const deliveryRecords = Array.isArray(
        deliveryResponse?.deliveries
      )
        ? deliveryResponse.deliveries
        : [];

      setDeliveries(deliveryRecords);

      setTotal(deliveryResponse?.total ?? 0);
      setTotalPages(deliveryResponse?.pages ?? 1);

      setStats(
        statsResponse?.summary || {
          pending: 0,
          delivered: 0,
          failed: 0,
          dead: 0,
        }
      );
    } catch (err) {
      console.error("Downstream API error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load downstream delivery data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page]);

  // =====================================
  // INITIAL DATA LOAD + PAGE CHANGES
  // =====================================

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // =====================================
  // SOCKET.IO LIVE DELIVERY UPDATES
  // =====================================

  useEffect(() => {
    const socket = getSocket();

    if (!socket) {
      console.warn(
        "Consumers: Socket connection is not available."
      );
      return;
    }

    const handleDeliveryUpdate = () => {
      console.log(
        "Consumers: New downstream delivery update received."
      );

      fetchData(true);
    };

    socket.on("delivery:updated", handleDeliveryUpdate);

    return () => {
      socket.off("delivery:updated", handleDeliveryUpdate);
    };
  }, [fetchData]);

  // =====================================
  // MANUAL DELIVERY RETRY
  // =====================================

  const handleRetry = async (id) => {
    try {
      setRetryingId(id);
      setError("");

      await managementService.retryDownstreamDelivery(id);

      await fetchData(true);
    } catch (err) {
      console.error("Delivery retry error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to retry this delivery."
      );
    } finally {
      setRetryingId(null);
    }
  };

  // =====================================
  // DATE FORMAT
  // =====================================

  const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString();
  };

  // =====================================
  // DELIVERY STATUS
  // =====================================

  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "delivered":
        return "delivered";

      case "pending":
        return "pending";

      case "failed":
        return "failed";

      case "dead":
        return "dead";

      default:
        return "unknown";
    }
  };

  // =====================================
  // UI
  // =====================================

  return (
    <div className="management-page">

      {/* PAGE HEADER */}

      <div className="management-page-header">
        <div>
          <h1>Downstream Consumers</h1>

          <p>
            Monitor webhook destinations, delivery attempts and
            downstream event status.
          </p>
        </div>

        <button
          className="management-button"
          onClick={() => fetchData(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "consumer-spin" : ""}
          />

          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className="management-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* DELIVERY STATISTICS */}

      <div className="management-stats-grid">

        <div className="management-stat-card">
          <div className="management-stat-icon">
            <Activity size={21} />
          </div>

          <div>
            <p>Total Deliveries</p>
            <h2>{total}</h2>
          </div>
        </div>

        <div className="management-stat-card">
          <div className="management-stat-icon">
            <CheckCircle2 size={21} />
          </div>

          <div>
            <p>Delivered</p>
            <h2>{stats.delivered ?? 0}</h2>
          </div>
        </div>

        <div className="management-stat-card">
          <div className="management-stat-icon">
            <Clock size={21} />
          </div>

          <div>
            <p>Pending</p>
            <h2>{stats.pending ?? 0}</h2>
          </div>
        </div>

        <div className="management-stat-card">
          <div className="management-stat-icon">
            <XCircle size={21} />
          </div>

          <div>
            <p>Failed</p>
            <h2>{stats.failed ?? 0}</h2>
          </div>
        </div>

        <div className="management-stat-card">
          <div className="management-stat-icon">
            <AlertCircle size={21} />
          </div>

          <div>
            <p>Dead Deliveries</p>
            <h2>{stats.dead ?? 0}</h2>
          </div>
        </div>

      </div>

      {/* DELIVERY RECORDS */}

      <div className="management-panel">

        <div className="management-panel-header">
          <div>
            <h2>
              <Radio size={19} />
              Delivery Records
            </h2>

            <p>
              Latest downstream delivery attempts and their status.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="management-empty">
            Loading delivery records...
          </div>
        ) : deliveries.length === 0 ? (
          <div className="management-empty">
            <Radio size={28} />

            <h3>No delivery records found</h3>

            <p>
              Downstream delivery records will appear here when
              events are sent to configured destinations.
            </p>
          </div>
        ) : (
          <>

            <div className="management-table-wrapper">

              <table className="management-table">

                <thead>
                  <tr>
                    <th>Destination</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Next Attempt</th>
                    <th>Created At</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>

                  {deliveries.map((item) => (
                    <tr key={item._id}>

                      <td>
                        <strong>
                          {item.destinationName ||
                            item.destinationUrl ||
                            item.destination ||
                            "Unknown Destination"}
                        </strong>
                      </td>

                      <td>
                        <span
                          className={`consumer-status ${getStatusClass(
                            item.status
                          )}`}
                        >
                          {item.status || "Unknown"}
                        </span>
                      </td>

                      <td>
                        {item.attempts ?? 0}
                      </td>

                      <td>
                        {formatDate(item.nextAttemptAt)}
                      </td>

                      <td>
                        {formatDate(item.createdAt)}
                      </td>

                      <td>
                        <button
                          className="management-icon-button"
                          title="Retry delivery"
                          disabled={
                            retryingId === item._id ||
                            ["delivered", "dead"].includes(
                              item.status?.toLowerCase()
                            )
                          }
                          onClick={() => handleRetry(item._id)}
                        >
                          <RotateCcw
                            size={16}
                            className={
                              retryingId === item._id
                                ? "consumer-spin"
                                : ""
                            }
                          />
                        </button>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}

            <div className="consumer-pagination">

              <span>
                Showing {deliveries.length} of {total} deliveries
              </span>

              <div>

                <button
                  className="management-button"
                  disabled={page <= 1 || refreshing}
                  onClick={() =>
                    setPage((current) => current - 1)
                  }
                >
                  Previous
                </button>

                <span>
                  Page {page} of {totalPages}
                </span>

                <button
                  className="management-button"
                  disabled={
                    page >= totalPages || refreshing
                  }
                  onClick={() =>
                    setPage((current) => current + 1)
                  }
                >
                  Next
                </button>

              </div>

            </div>

          </>
        )}

      </div>

    </div>
  );
}

export default Consumers;
