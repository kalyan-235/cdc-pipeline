
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  Database,
  RefreshCw,
  Radio,
  TrendingUp,
  XCircle,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import api from "../services/api";
import { getSocket } from "../services/socket";

import "../styles/Analytics.css";

// ------------------------------------
// HELPERS
// ------------------------------------

const unwrap = (response) =>
  response?.data?.data ?? response?.data ?? {};

const getDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getInitialStartDate = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return getDateValue(date);
};

const getInitialEndDate = () => getDateValue(new Date());

const formatNumber = (value) =>
  Number(value || 0).toLocaleString();

const formatDateTime = (value) => {
  if (!value) return "N/A";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "N/A"
    : date.toLocaleString();
};

const getDeliveryRecords = (data) => {
  if (Array.isArray(data)) return data;

  return (
    data?.deliveries ||
    data?.data ||
    []
  );
};

// ------------------------------------
// COMPONENT
// ------------------------------------

function Analytics() {
  const [metrics, setMetrics] = useState({});
  const [deliveryStats, setDeliveryStats] = useState({});
  const [deliveries, setDeliveries] = useState([]);

  const [liveEvents, setLiveEvents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [isConnected, setIsConnected] = useState(false);

  const [startDate, setStartDate] = useState(
    getInitialStartDate
  );

  const [endDate, setEndDate] = useState(
    getInitialEndDate
  );

  // ------------------------------------
  // FETCH ANALYTICS DATA
  // ------------------------------------

  const loadAnalytics = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setRefreshing(true);
    }

    setError("");

    try {
      const results = await Promise.allSettled([
        api.get("/metrics"),
        api.get("/downstream/stats"),
        api.get("/downstream/deliveries", {
          params: {
            page: 1,
            limit: 100,
          },
        }),
      ]);

      const [metricsResult, statsResult, deliveriesResult] =
        results;

      if (metricsResult.status === "fulfilled") {
        setMetrics(unwrap(metricsResult.value) || {});
      } else {
        setError("Unable to load pipeline metrics.");
      }

      if (statsResult.status === "fulfilled") {
        const statsData = unwrap(statsResult.value);
        setDeliveryStats(statsData?.summary || {});
      }

      if (deliveriesResult.status === "fulfilled") {
        const deliveryData = unwrap(deliveriesResult.value);
        setDeliveries(getDeliveryRecords(deliveryData));
      }
    } catch (err) {
      console.error("Analytics loading error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // ------------------------------------
  // SOCKET.IO LIVE EVENTS
  // ------------------------------------

  useEffect(() => {
    const socket = getSocket();

    if (!socket) return;

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const addLiveEvent = (type, payload = {}) => {
      const event = {
        id: `${Date.now()}-${Math.random()}`,
        type,
        payload,
        timestamp: payload?.timestamp || new Date().toISOString(),
      };

      setLiveEvents((previous) =>
        [event, ...previous].slice(0, 200)
      );
    };

    const handleCDC = (data) =>
      addLiveEvent("CDC Event", data);

    const handleProcessed = (data) =>
      addLiveEvent("Processed", data);

    const handleFailed = (data) =>
      addLiveEvent("Failed", data);

    const handleRetry = (data) =>
      addLiveEvent("Retry Scheduled", data);

    const handleDeadLetter = (data) =>
      addLiveEvent("Dead Letter", data);

    const handleDelivery = (data) => {
      addLiveEvent("Delivery Updated", data);
      loadAnalytics();
    };

    setIsConnected(socket.connected);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    socket.on("cdc:event", handleCDC);
    socket.on("event:processed", handleProcessed);
    socket.on("event:failed", handleFailed);
    socket.on("event:retry", handleRetry);
    socket.on("event:dead-letter", handleDeadLetter);
    socket.on("delivery:updated", handleDelivery);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);

      socket.off("cdc:event", handleCDC);
      socket.off("event:processed", handleProcessed);
      socket.off("event:failed", handleFailed);
      socket.off("event:retry", handleRetry);
      socket.off("event:dead-letter", handleDeadLetter);
      socket.off("delivery:updated", handleDelivery);
    };
  }, [loadAnalytics]);

  // ------------------------------------
  // DATE FILTER
  // ------------------------------------

  const filteredEvents = useMemo(() => {
    const start = startDate
      ? new Date(`${startDate}T00:00:00`)
      : null;

    const end = endDate
      ? new Date(`${endDate}T23:59:59.999`)
      : null;

    return liveEvents.filter((event) => {
      const date = new Date(event.timestamp);

      if (Number.isNaN(date.getTime())) return false;
      if (start && date < start) return false;
      if (end && date > end) return false;

      return true;
    });
  }, [liveEvents, startDate, endDate]);

  const filteredDeliveries = useMemo(() => {
    const start = startDate
      ? new Date(`${startDate}T00:00:00`)
      : null;

    const end = endDate
      ? new Date(`${endDate}T23:59:59.999`)
      : null;

    return deliveries.filter((delivery) => {
      const value =
        delivery.createdAt ||
        delivery.updatedAt ||
        delivery.timestamp;

      if (!value) return false;

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) return false;
      if (start && date < start) return false;
      if (end && date > end) return false;

      return true;
    });
  }, [deliveries, startDate, endDate]);

  // ------------------------------------
  // METRIC VALUES
  // ------------------------------------

  const events = metrics?.events || {};

  const captured = Number(events.captured || 0);
  const published = Number(events.published || 0);
  const processed = Number(events.processed || 0);
  const failed = Number(events.failed || 0);

  const processingTotal = processed + failed;

  const processingSuccessRate = processingTotal
    ? ((processed / processingTotal) * 100).toFixed(1)
    : "0.0";

  const deliveredCount = filteredDeliveries.filter(
    (item) => item.status === "delivered"
  ).length;

  const pendingCount = filteredDeliveries.filter(
    (item) => item.status === "pending"
  ).length;

  const failedCount = filteredDeliveries.filter(
    (item) => item.status === "failed"
  ).length;

  const deadCount = filteredDeliveries.filter(
    (item) => item.status === "dead"
  ).length;

  const deliveryTotal = filteredDeliveries.length;

  const deliverySuccessRate = deliveryTotal
    ? ((deliveredCount / deliveryTotal) * 100).toFixed(1)
    : "0.0";

  // ------------------------------------
  // EVENT ACTIVITY CHART
  // ------------------------------------

  const activityChartData = useMemo(() => {
    const grouped = {};

    filteredEvents.forEach((event) => {
      const date = new Date(event.timestamp);
      const key = date.toLocaleString();

      if (!grouped[key]) {
        grouped[key] = {
          time: key,
          CDC: 0,
          Processed: 0,
          Failed: 0,
        };
      }

      if (event.type === "CDC Event") {
        grouped[key].CDC += 1;
      }

      if (event.type === "Processed") {
        grouped[key].Processed += 1;
      }

      if (event.type === "Failed") {
        grouped[key].Failed += 1;
      }
    });

    return Object.values(grouped).slice(-30);
  }, [filteredEvents]);

  // ------------------------------------
  // OPERATION BREAKDOWN
  // ------------------------------------

  const operationChartData = useMemo(() => {
    const counts = {};

    filteredEvents
      .filter((event) => event.type === "CDC Event")
      .forEach((event) => {
        const operation =
          event.payload?.operationType || "Unknown";

        counts[operation] = (counts[operation] || 0) + 1;
      });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredEvents]);

  // ------------------------------------
  // DELIVERY CHART
  // ------------------------------------

  const deliveryChartData = [
    { name: "Delivered", value: deliveredCount },
    { name: "Pending", value: pendingCount },
    { name: "Failed", value: failedCount },
    { name: "Dead", value: deadCount },
  ];

  const deliveryColors = [
    "#16a34a",
    "#eab308",
    "#ef4444",
    "#64748b",
  ];

  // ------------------------------------
  // KPI CARDS
  // ------------------------------------

  const kpiCards = [
    {
      title: "Captured Events",
      value: captured,
      icon: <Radio />,
      description: "Total events captured",
    },
    {
      title: "Published Events",
      value: published,
      icon: <Database />,
      description: "Total events published",
    },
    {
      title: "Processed Events",
      value: processed,
      icon: <CheckCircle />,
      description: "Successfully processed",
    },
    {
      title: "Failed Events",
      value: failed,
      icon: <XCircle />,
      description: "Processing failures",
    },
  ];

  // ------------------------------------
  // QUICK DATE FILTERS
  // ------------------------------------

  const applyLastSevenDays = () => {
    setStartDate(getInitialStartDate());
    setEndDate(getInitialEndDate());
  };

  const applyToday = () => {
    const today = getDateValue(new Date());

    setStartDate(today);
    setEndDate(today);
  };

  const clearDateFilter = () => {
    setStartDate("");
    setEndDate("");
  };

  // ------------------------------------
  // RENDER
  // ------------------------------------

  if (loading) {
    return (
      <div className="analytics-page">
        <div className="analytics-loading">
          <RefreshCw className="analytics-spin" size={25} />
          <p>Loading analytics dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-page">

      {/* HEADER */}

      <div className="analytics-header">
        <div>
          <h2>Analytics Dashboard</h2>
          <p>
            Monitor CDC pipeline performance and downstream delivery.
          </p>
        </div>

        <div className="analytics-header-actions">
          <span className={`analytics-connection ${
            isConnected ? "online" : "offline"
          }`}>
            <span className="analytics-status-dot" />
            {isConnected ? "Live Connected" : "Disconnected"}
          </span>

          <button
            className="analytics-refresh"
            onClick={() => loadAnalytics(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "analytics-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="analytics-error">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* DATE FILTER */}

      <section className="analytics-filter">
        <div>
          <h3>Analytics Date Range</h3>
          <p>Filter live activity and loaded delivery records.</p>
        </div>

        <div className="analytics-filter-controls">
          <label>
            From
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>

          <button onClick={applyToday}>Today</button>
          <button onClick={applyLastSevenDays}>Last 7 Days</button>
          <button onClick={clearDateFilter}>Clear</button>
        </div>
      </section>

      {/* KPI CARDS */}

      <section className="analytics-kpi-grid">
        {kpiCards.map((card) => (
          <div className="analytics-kpi-card" key={card.title}>
            <div className="analytics-kpi-top">
              <span>{card.title}</span>
              <div className="analytics-kpi-icon">
                {card.icon}
              </div>
            </div>

            <h2>{formatNumber(card.value)}</h2>
            <p>{card.description}</p>
          </div>
        ))}
      </section>

      {/* PROCESSING PERFORMANCE */}

      <section className="analytics-performance-grid">
        <div className="analytics-performance-card">
          <div className="analytics-card-heading">
            <Activity size={20} />
            <h3>Processing Success Rate</h3>
          </div>

          <strong>{processingSuccessRate}%</strong>

          <p>
            {formatNumber(processed)} processed out of{" "}
            {formatNumber(processingTotal)} processed or failed events.
          </p>
        </div>

        <div className="analytics-performance-card">
          <div className="analytics-card-heading">
            <TrendingUp size={20} />
            <h3>Delivery Success Rate</h3>
          </div>

          <strong>{deliverySuccessRate}%</strong>

          <p>
            {formatNumber(deliveredCount)} successful deliveries
            out of {formatNumber(deliveryTotal)} loaded records
            in the selected date range.
          </p>
        </div>

        <div className="analytics-performance-card">
          <div className="analytics-card-heading">
            <Clock size={20} />
            <h3>Scheduled Retries</h3>
          </div>

          <strong>
            {formatNumber(deliveryStats.pending ?? 0)}
          </strong>

          <p>Pending downstream deliveries reported by the API.</p>
        </div>
      </section>

      {/* LIVE EVENT CHART */}

      <section className="analytics-chart-grid">
        <div className="analytics-chart-card analytics-chart-wide">
          <div className="analytics-card-heading">
            <Activity size={20} />
            <div>
              <h3>Live Event Activity</h3>
              <p>Events received during this browser session</p>
            </div>
          </div>

          {activityChartData.length === 0 ? (
            <div className="analytics-empty">
              Waiting for live events to build the chart.
            </div>
          ) : (
            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activityChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 11 }}
                    hide={activityChartData.length > 10}
                  />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="CDC"
                    stroke="#6366f1"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="Processed"
                    stroke="#16a34a"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="Failed"
                    stroke="#ef4444"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* OPERATION BREAKDOWN */}

        <div className="analytics-chart-card">
          <div className="analytics-card-heading">
            <Database size={20} />
            <div>
              <h3>Operation Breakdown</h3>
              <p>Live CDC operations</p>
            </div>
          </div>

          {operationChartData.length === 0 ? (
            <div className="analytics-empty">
              No operation data received yet.
            </div>
          ) : (
            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={operationChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="value"
                    fill="#6366f1"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* DOWNSTREAM DELIVERY ANALYTICS */}

      <section className="analytics-chart-grid">
        <div className="analytics-chart-card">
          <div className="analytics-card-heading">
            <TrendingUp size={20} />
            <div>
              <h3>Downstream Delivery Status</h3>
              <p>Loaded delivery records in selected range</p>
            </div>
          </div>

          {deliveryTotal === 0 ? (
            <div className="analytics-empty">
              No delivery records available for this date range.
            </div>
          ) : (
            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deliveryChartData.filter(
                      (item) => item.value > 0
                    )}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label
                  >
                    {deliveryChartData.map((item, index) => (
                      <Cell
                        key={item.name}
                        fill={deliveryColors[index]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* DELIVERY SUMMARY */}

        <div className="analytics-chart-card">
          <div className="analytics-card-heading">
            <Database size={20} />
            <div>
              <h3>Delivery Summary</h3>
              <p>Filtered delivery records</p>
            </div>
          </div>

          <div className="analytics-delivery-summary">
            <div>
              <span className="delivery-dot delivered" />
              <span>Delivered</span>
              <strong>{deliveredCount}</strong>
            </div>

            <div>
              <span className="delivery-dot pending" />
              <span>Pending</span>
              <strong>{pendingCount}</strong>
            </div>

            <div>
              <span className="delivery-dot failed" />
              <span>Failed</span>
              <strong>{failedCount}</strong>
            </div>

            <div>
              <span className="delivery-dot dead" />
              <span>Dead</span>
              <strong>{deadCount}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE ACTIVITY FEED */}

      <section className="analytics-chart-card analytics-activity-panel">
        <div className="analytics-card-heading">
          <Radio size={20} />
          <div>
            <h3>Recent Pipeline Activity</h3>
            <p>
              {filteredEvents.length} events in the selected date range
              · Latest 200 events retained in this browser session
            </p>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="analytics-empty">
            No live activity for the selected date range.
            Insert a document into MongoDB to see events.
          </div>
        ) : (
          <div className="analytics-activity-list">
            {filteredEvents.slice(0, 20).map((event) => (
              <div
                className="analytics-activity-item"
                key={event.id}
              >
                <div>
                  <strong>{event.type}</strong>
                  <p>
                    {event.payload?.operationType ||
                      event.payload?.failureReason ||
                      event.payload?.message ||
                      event.payload?.collection ||
                      "Pipeline event received"}
                  </p>
                  <small>
                    {formatDateTime(event.timestamp)}
                  </small>
                </div>

                <span className="analytics-activity-badge">
                  {event.payload?.operationType || event.type}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* DATA SCOPE NOTE */}

      <p className="analytics-footnote">
        Pipeline KPI cards show cumulative backend counters.
        Live charts show events received during this browser session.
        Delivery analytics use up to 100 records fetched from the
        downstream deliveries API.
      </p>
    </div>
  );
}

export default Analytics;
