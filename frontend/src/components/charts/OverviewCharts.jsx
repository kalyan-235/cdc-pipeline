
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import "../../styles/Charts.css";
function ChartPanel({ title, subtitle, children }) {
  return (
    <div className="chart-panel">
      <div className="chart-panel-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="chart-live-label">
          <i />
          LIVE SNAPSHOTS
        </span>
      </div>
      <div className="chart-container">{children}</div>
    </div>
  );
}

const tooltipStyle = {
  background: "#152238",
  border: "1px solid #30425c",
  borderRadius: "8px",
  color: "#e5edf9",
  fontSize: "11px",
};

function OverviewCharts({ history = [] }) {
  const hasData = history.length > 0;

  return (
    <div className="overview-charts-grid">
      <ChartPanel
        title="Event Processing Trends"
        subtitle="Captured, published, processed and failed events"
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="capturedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="processedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#26364e" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: "#8192aa", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                minTickGap={20}
              />
              <YAxis
                tick={{ fill: "#8192aa", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px", color: "#a9b8cc" }} />

              <Area
                type="monotone"
                dataKey="captured"
                name="Captured"
                stroke="#3b82f6"
                fill="url(#capturedFill)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="published"
                name="Published"
                stroke="#a78bfa"
                fill="transparent"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="processed"
                name="Processed"
                stroke="#22c55e"
                fill="url(#processedFill)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="failed"
                name="Failed"
                stroke="#f87171"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty">Waiting for metric snapshots...</div>
        )}
      </ChartPanel>

      <ChartPanel
        title="Pipeline Performance"
        subtitle="Throughput and average processing latency"
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#26364e" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: "#8192aa", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                minTickGap={20}
              />
              <YAxis
                yAxisId="throughput"
                tick={{ fill: "#8192aa", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                yAxisId="latency"
                orientation="right"
                tick={{ fill: "#8192aa", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px", color: "#a9b8cc" }} />

              <Line
                yAxisId="throughput"
                type="monotone"
                dataKey="eventsPerMinute"
                name="Events / Minute"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
              <Line
                yAxisId="latency"
                type="monotone"
                dataKey="latency"
                name="Latency (ms)"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty">Waiting for performance snapshots...</div>
        )}
      </ChartPanel>
    </div>
  );
}

export default OverviewCharts;
