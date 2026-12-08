
import { useState } from "react";
import {
  Workflow,
  Plus,
  Search,
  Eye,
  Settings,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "../styles/ManagementPages.css";

function Pipelines() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  // These are sample UI records, not database records.
  const pipelines = [
    {
      id: 1,
      name: "MongoDB CDC Pipeline",
      source: "MongoDB",
      destination: "Redis Streams",
      status: "Active",
      description: "Captures database changes and publishes events.",
    },
    {
      id: 2,
      name: "Customer Data Pipeline",
      source: "MongoDB",
      destination: "Webhook",
      status: "Draft",
      description: "Processes and delivers customer data.",
    },
  ];

  const filtered = pipelines.filter((pipeline) =>
    pipeline.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="management-page">
      <div className="management-page-header">
        <div>
          <h1>Pipelines</h1>
          <p>Create, configure and monitor your data pipelines.</p>
        </div>

        <button
          className="management-button"
          onClick={() => navigate("/dashboard/pipeline-builder")}
        >
          <Plus size={16} /> Create Pipeline
        </button>
      </div>

      <div className="management-toolbar">
        <div className="management-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pipelines..."
          />
        </div>
      </div>

      <div className="pipeline-cards-grid">
        {filtered.length ? (
          filtered.map((pipeline) => (
            <div className="management-panel pipeline-card" key={pipeline.id}>
              <div className="pipeline-card-top">
                <div className="pipeline-icon">
                  <Workflow size={22} />
                </div>
                <span className={`pipeline-status ${pipeline.status.toLowerCase()}`}>
                  {pipeline.status}
                </span>
              </div>

              <h2>{pipeline.name}</h2>
              <p>{pipeline.description}</p>

              <div className="pipeline-connection">
                <span>{pipeline.source}</span>
                <span>→</span>
                <span>{pipeline.destination}</span>
              </div>

              <div className="pipeline-card-actions">
                <button
                  className="management-button"
                  onClick={() => navigate("/dashboard/pipeline-builder")}
                >
                  <Settings size={15} /> Configure
                </button>
                <button
                  className="management-icon-button"
                  title="Pipeline details"
                  onClick={() => alert("Pipeline details API integration is pending.")}
                >
                  <Eye size={17} />
                </button>
                <button
                  className="management-icon-button"
                  title="Delete pipeline"
                  onClick={() => alert("Pipeline delete API integration is pending.")}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="management-empty">
            <Workflow size={30} />
            <h3>No pipelines found</h3>
            <p>Try another search or create a new pipeline.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Pipelines;
