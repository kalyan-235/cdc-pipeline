
import { useEffect, useState } from "react";
import {
  ShieldCheck,
  User,
  Server,
  RefreshCw,
  LogOut,
  Database,
  Activity,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function Admin() {
  const { admin, logout } = useAuth();

  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStatus = async () => {
    try {
      setError("");

      const response = await api.get("/metrics");
      setMetrics(response.data?.data ?? response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load system information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const services = metrics?.services || {};

  return (
    <div className="management-page">
      <div className="management-page-header">
        <div>
          <h1>Admin Settings</h1>
          <p>Manage your CDC Pipeline administration and system status.</p>
        </div>

        <button className="management-button" onClick={fetchStatus}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="management-error">
          {error}
        </div>
      )}

      <div className="admin-settings-grid">
        <section className="management-panel">
          <div className="management-panel-header">
            <h2>
              <User size={19} /> Admin Profile
            </h2>
          </div>

          <div className="admin-profile-content">
            <div className="admin-avatar">
              <User size={28} />
            </div>

            <div>
              <h3>{admin?.name || admin?.username || "Administrator"}</h3>
              <p>{admin?.email || "Admin account"}</p>
              <span className="admin-role-badge">
                <ShieldCheck size={14} /> Administrator
              </span>
            </div>
          </div>
        </section>

        <section className="management-panel">
          <div className="management-panel-header">
            <h2>
              <Server size={19} /> System Information
            </h2>
          </div>

          <div className="admin-info-list">
            <div>
              <span>Application</span>
              <strong>Real-Time CDC Pipeline</strong>
            </div>
            <div>
              <span>Backend API</span>
              <strong>localhost:5000</strong>
            </div>
            <div>
              <span>Frontend</span>
              <strong>React + Vite</strong>
            </div>
            <div>
              <span>Database</span>
              <strong>MongoDB</strong>
            </div>
            <div>
              <span>Message Queue</span>
              <strong>Redis Streams</strong>
            </div>
          </div>
        </section>
      </div>

      <section className="management-panel">
        <div className="management-panel-header">
          <h2>
            <Activity size={19} /> Service Status
          </h2>
        </div>

        {loading ? (
          <p>Loading service status...</p>
        ) : (
          <div className="admin-info-list">
            {Object.keys(services).length > 0 ? (
              Object.entries(services).map(([name, status]) => (
                <div key={name}>
                  <span>{name}</span>
                  <strong>
                    {typeof status === "object"
                      ? status.status || status.state || "Available"
                      : String(status)}
                  </strong>
                </div>
              ))
            ) : (
              <p>Service details are not available in the metrics response.</p>
            )}
          </div>
        )}
      </section>

      <section className="management-panel admin-danger-panel">
        <div className="management-panel-header">
          <h2>
            <ShieldCheck size={19} /> Account Actions
          </h2>
        </div>

        <p>Sign out of the CDC Pipeline administrator dashboard.</p>

        <button
          className="management-button admin-logout-button"
          onClick={logout}
        >
          <LogOut size={16} />
          Logout
        </button>
      </section>
    </div>
  );
}

export default Admin;
