
import { useState } from "react";
import {
  Database,
  Plus,
  Search,
  Server,
  Activity,
  Settings,
} from "lucide-react";
import "../styles/ManagementPages.css";

function Sources() {
  const [search, setSearch] = useState("");

  // Sample UI data until source-management APIs are connected.
  const sources = [
    {
      id: 1,
      name: "Primary MongoDB",
      type: "MongoDB",
      host: "localhost:27017",
      database: "cdc_pipeline",
      status: "Connected",
    },
    {
      id: 2,
      name: "Customer Database",
      type: "MongoDB",
      host: "localhost:27017",
      database: "customers",
      status: "Configured",
    },
  ];

  const filtered = sources.filter((source) =>
    source.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="management-page">
      <div className="management-page-header">
        <div>
          <h1>Data Sources</h1>
          <p>Manage database connections and CDC source configurations.</p>
        </div>

        <button
          className="management-button"
          onClick={() => alert("Source creation API integration is pending.")}
        >
          <Plus size={16} /> Add Source
        </button>
      </div>

      <div className="management-toolbar">
        <div className="management-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search data sources..."
          />
        </div>
      </div>

      <div className="management-stats-grid">
        <div className="management-stat-card">
          <Database size={22} />
          <div><p>Total Sources</p><h2>{sources.length}</h2></div>
        </div>
        <div className="management-stat-card">
          <Activity size={22} />
          <div><p>Connected</p><h2>{sources.filter(s => s.status === "Connected").length}</h2></div>
        </div>
        <div className="management-stat-card">
          <Server size={22} />
          <div><p>Configured</p><h2>{sources.filter(s => s.status === "Configured").length}</h2></div>
        </div>
      </div>

      <div className="management-panel">
        <div className="management-panel-header">
          <h2>Configured Sources</h2>
        </div>

        <div className="management-table-wrapper">
          <table className="management-table">
            <thead>
              <tr>
                <th>Source Name</th>
                <th>Type</th>
                <th>Host</th>
                <th>Database</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((source) => (
                <tr key={source.id}>
                  <td><strong>{source.name}</strong></td>
                  <td>{source.type}</td>
                  <td>{source.host}</td>
                  <td>{source.database}</td>
                  <td>
                    <span className={`pipeline-status ${source.status.toLowerCase()}`}>
                      {source.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="management-icon-button"
                      title="Configure source"
                      onClick={() => alert("Source configuration API integration is pending.")}
                    >
                      <Settings size={16} />
                    </button>
                  </td>
                </tr>
              ))}

              {!filtered.length && (
                <tr>
                  <td colSpan="6">No sources found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Sources;
