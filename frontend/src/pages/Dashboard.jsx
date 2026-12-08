
import { useCallback, useEffect, useState } from "react";

import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Clock3,
  Database,
  RefreshCw,
  Radio,
  Server,
  ShieldAlert,
  Timer,
  Workflow,
  Zap,
} from "lucide-react";

import api from "../services/api";
import OverviewCharts from "../components/charts/OverviewCharts";

import "../styles/Dashboard.css";

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "blue",
}) {
  return (
    <article className="metric-card">
      <div className="metric-card-top">
        <span>{title}</span>

        <div className={`metric-icon ${tone}`}>
          <Icon size={19} />
        </div>
      </div>

      <strong className="metric-value">
        {value ?? 0}
      </strong>

      <p>{subtitle}</p>
    </article>
  );
}

function ServiceStatus({ name, status }) {
  const statusText = String(status || "Unknown").toLowerCase();

  const healthy = [
    "connected",
    "running",
    "healthy",
    "active",
  ].includes(statusText);

  return (
    <div className="service-status-row">
      <div className="service-status-name">
        <span
          className={`service-indicator ${
            healthy ? "healthy" : "unhealthy"
          }`}
        />

        <span>{name}</span>
      </div>

      <span
        className={`service-status-badge ${
          healthy ? "healthy" : "unhealthy"
        }`}
      >
        {status || "Unknown"}
      </span>
    </div>
  );
}

function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastRefresh, setLastRefresh] = useState(null);

  // Fetch backend metrics
  const fetchMetrics = useCallback(async (manual = false) => {
    try {
      if (manual) {
        setRefreshing(true);
      }

      const response = await api.get("/metrics");

      const result =
        response.data?.data || response.data;

      if (!result || typeof result !== "object") {
        throw new Error("Invalid metrics response.");
      }

      setMetrics(result);

      // Store latest snapshot for charts
      setHistory((previous) => [
        ...previous.slice(-19),
        {
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),

          captured:
            Number(result.events?.captured) || 0,

          published:
            Number(result.events?.published) || 0,

          processed:
            Number(result.events?.processed) || 0,

          failed:
            Number(result.events?.failed) || 0,

          eventsPerMinute:
            Number(result.performance?.eventsPerMinute) || 0,

          latency:
            Number(
              result.performance?.averageProcessingLatencyMs
            ) || 0,
        },
      ]);

      setError("");
      setLastRefresh(new Date());
    } catch (err) {
      console.error("Dashboard metrics error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to fetch pipeline metrics."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load and automatic refresh every 10 seconds
  useEffect(() => {
    fetchMetrics();

    const interval = setInterval(() => {
      fetchMetrics();
    }, 10000);

    return () => clearInterval(interval);
  }, [fetchMetrics]);

  // Metrics sections
  const events = metrics?.events || {};
  const queues = metrics?.queues || {};
  const services = metrics?.services || {};
  const downstream = metrics?.downstream || {};
  const performance = metrics?.performance || {};
  const checkpoint = metrics?.checkpoint || {};

  const pipelineRunning =
    String(metrics?.pipelineStatus || "").toLowerCase() ===
    "running";

  const formatDate = (value) => {
    if (!value) return "No data available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Invalid date";
    }

    return date.toLocaleString();
  };

  if (loading) {
    return (
      <div className="overview-loading">
        <div className="auth-spinner" />
        <p>Loading pipeline metrics...</p>
      </div>
    );
  }

  return (
    <div className="overview-page">

      {/* PAGE HEADER */}
      <div className="overview-heading">
        <div>
          <div className="overview-eyebrow">
            SYSTEM OVERVIEW
          </div>

          <h2>Pipeline Overview</h2>

          <p>
            Monitor your CDC infrastructure and event
            processing activity.
          </p>
        </div>

        <div className="overview-heading-actions">
          <span className="refresh-time">
            <Clock3 size={14} />

            {lastRefresh
              ? `Updated ${lastRefresh.toLocaleTimeString()}`
              : "Waiting for update"}
          </span>

          <button
            className="refresh-button"
            onClick={() => fetchMetrics(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={15}
              className={
                refreshing ? "refresh-spinning" : ""
              }
            />

            Refresh
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="overview-error">
          <AlertCircle size={18} />

          <div>
            <strong>Metrics request failed</strong>
            <p>{error}</p>
          </div>

          <button onClick={() => fetchMetrics(true)}>
            Retry
          </button>
        </div>
      )}

      {/* PIPELINE STATUS */}
      <section className="pipeline-status-banner">
        <div className="pipeline-status-left">
          <div
            className={`pipeline-status-icon ${
              pipelineRunning ? "online" : "offline"
            }`}
          >
            <Activity size={23} />
          </div>

          <div>
            <span className="status-caption">
              PIPELINE STATUS
            </span>

            <h3>
              {pipelineRunning
                ? "Pipeline is running"
                : "Pipeline is not running"}
            </h3>

            <p>
              {pipelineRunning
                ? "Your data infrastructure is reporting its current status."
                : "Check backend services and pipeline configuration."}
            </p>
          </div>
        </div>

        <span
          className={`pipeline-status-pill ${
            pipelineRunning ? "online" : "offline"
          }`}
        >
          <span />

          {metrics?.pipelineStatus || "Unknown"}
        </span>
      </section>

      {/* EVENT PROCESSING METRICS */}
      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h3>Event Processing</h3>
            <p>
              Real-time event activity across the pipeline
            </p>
          </div>

          <span className="section-label">
            EVENT METRICS
          </span>
        </div>

        <div className="metrics-grid">
          <MetricCard
            title="Events Captured"
            value={events.captured}
            subtitle="Changes captured from MongoDB"
            icon={ArrowDownToLine}
            tone="blue"
          />

          <MetricCard
            title="Events Published"
            value={events.published}
            subtitle="Events published to Redis"
            icon={Radio}
            tone="purple"
          />

          <MetricCard
            title="Events Processed"
            value={events.processed}
            subtitle="Successfully processed events"
            icon={CheckCircle2}
            tone="green"
          />

          <MetricCard
            title="Failed Events"
            value={events.failed}
            subtitle="Events with processing failures"
            icon={ShieldAlert}
            tone="red"
          />
        </div>
      </section>

      {/* 26.5 CHARTS */}
      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h3>Pipeline Analytics</h3>
            <p>
              Live event activity and processing performance
            </p>
          </div>

          <span className="section-label">
            REAL-TIME CHARTS
          </span>
        </div>

        <OverviewCharts history={history} />
      </section>

      {/* INFRASTRUCTURE HEALTH */}
      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h3>Infrastructure Health</h3>
            <p>
              Current status of connected pipeline services
            </p>
          </div>

          <span className="section-label">
            SERVICE HEALTH
          </span>
        </div>

        <div className="overview-panel service-panel">
          <ServiceStatus
            name="MongoDB"
            status={services.mongodb}
          />

          <ServiceStatus
            name="Redis"
            status={services.redis}
          />

          <ServiceStatus
            name="Event Consumer"
            status={services.consumer}
          />

          <ServiceStatus
            name="Downstream Retry Worker"
            status={services.downstreamRetryWorker}
          />
        </div>
      </section>

      {/* QUEUE AND DOWNSTREAM */}
      <div className="overview-two-column">

        {/* QUEUE MONITORING */}
        <section className="overview-section">
          <div className="section-heading">
            <div>
              <h3>Queue Monitoring</h3>
              <p>
                Current stream and message queue status
              </p>
            </div>

            <span className="section-label">
              REDIS STREAMS
            </span>
          </div>

          <div className="overview-panel queue-panel">

            <div className="queue-stat">
              <div className="queue-stat-icon blue">
                <Database size={17} />
              </div>

              <div>
                <span>Stream Length</span>
                <strong>{queues.streamLength ?? 0}</strong>
              </div>
            </div>

            <div className="queue-stat">
              <div className="queue-stat-icon purple">
                <Activity size={17} />
              </div>

              <div>
                <span>Pending Messages</span>
                <strong>{queues.pendingMessages ?? 0}</strong>
              </div>
            </div>

            <div className="queue-stat">
              <div className="queue-stat-icon orange">
                <RefreshCw size={17} />
              </div>

              <div>
                <span>Retry Queue</span>
                <strong>{queues.retryQueueSize ?? 0}</strong>
              </div>
            </div>

            <div className="queue-stat">
              <div className="queue-stat-icon red">
                <AlertCircle size={17} />
              </div>

              <div>
                <span>Dead Letter Queue</span>
                <strong>{queues.deadLetterCount ?? 0}</strong>
              </div>
            </div>

          </div>
        </section>

        {/* DOWNSTREAM DELIVERY */}
        <section className="overview-section">
          <div className="section-heading">
            <div>
              <h3>Downstream Delivery</h3>
              <p>Webhook delivery overview</p>
            </div>

            <span className="section-label">
              CONSUMERS
            </span>
          </div>

          <div className="overview-panel downstream-panel">
            <div className="downstream-total">
              <span>Total Deliveries</span>

              <strong>{downstream.total ?? 0}</strong>
            </div>

            <div className="downstream-row">
              <span>
                <i className="delivery-dot delivered" />
                Delivered
              </span>

              <strong>{downstream.delivered ?? 0}</strong>
            </div>

            <div className="downstream-row">
              <span>
                <i className="delivery-dot failed" />
                Failed
              </span>

              <strong>{downstream.failed ?? 0}</strong>
            </div>

            <div className="downstream-row">
              <span>
                <i className="delivery-dot dead" />
                Dead
              </span>

              <strong>{downstream.dead ?? 0}</strong>
            </div>

            <div className="downstream-row">
              <span>
                <i className="delivery-dot pending" />
                Pending
              </span>

              <strong>{downstream.pending ?? 0}</strong>
            </div>
          </div>
        </section>
      </div>

      {/* PERFORMANCE */}
      <section className="overview-section">
        <div className="section-heading">
          <div>
            <h3>Performance & Recovery</h3>
            <p>
              Processing performance and checkpoint information
            </p>
          </div>

          <span className="section-label">
            SYSTEM DETAILS
          </span>
        </div>

        <div className="metrics-grid performance-grid">
          <MetricCard
            title="Events / Minute"
            value={performance.eventsPerMinute ?? 0}
            subtitle="Current processing rate"
            icon={Zap}
            tone="blue"
          />

          <MetricCard
            title="Events / Second"
            value={performance.eventsPerSecond ?? 0}
            subtitle="Current throughput"
            icon={ArrowUpFromLine}
            tone="purple"
          />

          <MetricCard
            title="Average Latency"
            value={`${
              performance.averageProcessingLatencyMs ?? 0
            } ms`}
            subtitle={`${
              performance.latencySamples ?? 0
            } latency samples`}
            icon={Timer}
            tone="orange"
          />

          <MetricCard
            title="System Uptime"
            value={metrics?.uptime?.formatted || "N/A"}
            subtitle="Backend process uptime"
            icon={Server}
            tone="green"
          />
        </div>

        {/* CHECKPOINT */}
        <div className="overview-panel checkpoint-panel">
          <div className="checkpoint-heading">
            <div className="checkpoint-icon">
              <Workflow size={19} />
            </div>

            <div>
              <h4>Latest Checkpoint</h4>
              <p>
                Change stream recovery information
              </p>
            </div>

            <span
              className={`recovery-badge ${
                checkpoint.recoveryRequired
                  ? "required"
                  : "safe"
              }`}
            >
              {checkpoint.recoveryRequired
                ? "Recovery Required"
                : "Recovery Not Required"}
            </span>
          </div>

          <div className="checkpoint-grid">
            <div>
              <span>Collection</span>
              <strong>
                {checkpoint.collectionName || "N/A"}
              </strong>
            </div>

            <div>
              <span>Last Operation</span>
              <strong>
                {checkpoint.operationType || "N/A"}
              </strong>
            </div>

            <div>
              <span>Last Event</span>
              <strong>
                {formatDate(checkpoint.lastEventAt)}
              </strong>
            </div>

            <div>
              <span>Last Saved</span>
              <strong>
                {formatDate(checkpoint.lastSavedAt)}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <div className="overview-footer">
        <span>CDCFlow Monitoring</span>

        <span>
          Last backend update:{" "}
          {formatDate(metrics?.lastUpdatedAt)}
        </span>
      </div>

    </div>
  );
}

export default Dashboard;
