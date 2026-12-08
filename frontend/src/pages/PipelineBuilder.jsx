
import { useState } from "react";
import {
  Workflow,
  Database,
  ArrowRight,
  Save,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import "../styles/ManagementPages.css";

function PipelineBuilder() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("MongoDB");
  const [destination, setDestination] = useState("Redis Streams");
  const [stages, setStages] = useState([
    { id: 1, name: "Capture Changes", type: "CDC Source" },
    { id: 2, name: "Transform Data", type: "ETL Processor" },
    { id: 3, name: "Publish Events", type: "Stream Output" },
  ]);

  const addStage = () => {
    setStages((current) => [
      ...current,
      {
        id: Date.now(),
        name: "New Processing Stage",
        type: "Custom",
      },
    ]);
  };

  const removeStage = (id) => {
    setStages((current) => current.filter((stage) => stage.id !== id));
  };

  const updateStage = (id, value) => {
    setStages((current) =>
      current.map((stage) =>
        stage.id === id ? { ...stage, name: value } : stage
      )
    );
  };

  const handleSave = () => {
    if (!name.trim()) {
      alert("Please enter a pipeline name.");
      return;
    }

    alert(
      "Pipeline configuration prepared. Backend save API integration is pending."
    );
  };

  return (
    <div className="management-page">
      <div className="management-page-header">
        <div>
          <h1>Pipeline Builder</h1>
          <p>Design and configure your real-time data processing workflow.</p>
        </div>

        <button className="management-button" onClick={handleSave}>
          <Save size={16} /> Save Configuration
        </button>
      </div>

      <div className="management-panel">
        <h2>Pipeline Configuration</h2>

        <div className="builder-form-grid">
          <label>
            Pipeline Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. MongoDB to Redis Pipeline"
            />
          </label>

          <label>
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your pipeline"
            />
          </label>

          <label>
            Source
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option>MongoDB</option>
              <option>PostgreSQL</option>
              <option>MySQL</option>
              <option>Webhook</option>
            </select>
          </label>

          <label>
            Destination
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              <option>Redis Streams</option>
              <option>Webhook</option>
              <option>MongoDB</option>
              <option>Kafka</option>
            </select>
          </label>
        </div>
      </div>

      <div className="management-panel">
        <div className="management-panel-header">
          <div>
            <h2><Workflow size={19} /> Workflow Designer</h2>
            <p>Configure the stages in your data pipeline.</p>
          </div>

          <button className="management-button" onClick={addStage}>
            <Plus size={16} /> Add Stage
          </button>
        </div>

        <div className="builder-flow">
          <div className="builder-node">
            <Database size={20} />
            <div>
              <strong>{source}</strong>
              <span>Source</span>
            </div>
          </div>

          {stages.map((stage, index) => (
            <div className="builder-stage-wrapper" key={stage.id}>
              <div className="builder-arrow">
                <ArrowRight size={20} />
              </div>

              <div className="builder-node builder-processing-node">
                <div className="builder-node-content">
                  <span>Stage {index + 1}</span>
                  <input
                    value={stage.name}
                    onChange={(e) => updateStage(stage.id, e.target.value)}
                  />
                  <small>{stage.type}</small>
                </div>

                <button
                  className="builder-delete"
                  onClick={() => removeStage(stage.id)}
                  title="Remove stage"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}

          <div className="builder-arrow">
            <ArrowRight size={20} />
          </div>

          <div className="builder-node">
            <Play size={20} />
            <div>
              <strong>{destination}</strong>
              <span>Destination</span>
            </div>
          </div>
        </div>
      </div>

      <div className="management-panel">
        <h2>Configuration Summary</h2>
        <div className="admin-info-list">
          <div><span>Pipeline</span><strong>{name || "Untitled Pipeline"}</strong></div>
          <div><span>Source</span><strong>{source}</strong></div>
          <div><span>Destination</span><strong>{destination}</strong></div>
          <div><span>Processing Stages</span><strong>{stages.length}</strong></div>
          <div><span>Status</span><strong>Draft</strong></div>
        </div>
      </div>
    </div>
  );
}

export default PipelineBuilder;
