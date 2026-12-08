
import { useState } from "react";
import {
  Workflow,
  Plus,
  Code,
  Filter,
  ArrowRight,
  Trash2,
} from "lucide-react";
import "../styles/ManagementPages.css";

function Transformations() {
  const [rules, setRules] = useState([
    {
      id: 1,
      name: "Remove Sensitive Fields",
      type: "Data Sanitization",
      description: "Removes sensitive information before publishing events.",
      enabled: true,
    },
    {
      id: 2,
      name: "Normalize Event Data",
      type: "Data Transformation",
      description: "Normalizes event payload structure.",
      enabled: true,
    },
    {
      id: 3,
      name: "Add Event Timestamp",
      type: "Field Mapping",
      description: "Adds processing timestamp to event metadata.",
      enabled: false,
    },
  ]);

  const toggleRule = (id) => {
    setRules((current) =>
      current.map((rule) =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  };

  const addRule = () => {
    setRules((current) => [
      ...current,
      {
        id: Date.now(),
        name: "New Transformation Rule",
        type: "Custom",
        description: "Configure your transformation logic.",
        enabled: false,
      },
    ]);
  };

  const deleteRule = (id) => {
    setRules((current) => current.filter((rule) => rule.id !== id));
  };

  return (
    <div className="management-page">
      <div className="management-page-header">
        <div>
          <h1>Transformations</h1>
          <p>Configure data sanitization, mapping and transformation rules.</p>
        </div>

        <button className="management-button" onClick={addRule}>
          <Plus size={16} /> Add Rule
        </button>
      </div>

      <div className="management-stats-grid">
        <div className="management-stat-card">
          <Workflow size={22} />
          <div><p>Total Rules</p><h2>{rules.length}</h2></div>
        </div>

        <div className="management-stat-card">
          <Filter size={22} />
          <div><p>Active Rules</p><h2>{rules.filter(r => r.enabled).length}</h2></div>
        </div>

        <div className="management-stat-card">
          <Code size={22} />
          <div><p>Inactive Rules</p><h2>{rules.filter(r => !r.enabled).length}</h2></div>
        </div>
      </div>

      <div className="management-panel">
        <div className="management-panel-header">
          <div>
            <h2>Transformation Rules</h2>
            <p>Enable or disable individual processing rules.</p>
          </div>
        </div>

        <div className="transformation-list">
          {rules.map((rule) => (
            <div className="transformation-item" key={rule.id}>
              <div className="transformation-icon">
                <Workflow size={20} />
              </div>

              <div className="transformation-details">
                <h3>{rule.name}</h3>
                <span>{rule.type}</span>
                <p>{rule.description}</p>
              </div>

              <div className="transformation-actions">
                <label className="transformation-toggle">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => toggleRule(rule.id)}
                  />
                  <span />
                </label>

                <button
                  className="management-icon-button"
                  title="Delete rule"
                  onClick={() => deleteRule(rule.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="management-panel">
        <h2>ETL Processing Flow</h2>
        <div className="builder-flow">
          <div className="builder-node">
            <Code size={20} />
            <div><strong>Extract</strong><span>Capture CDC Events</span></div>
          </div>
          <ArrowRight size={20} />
          <div className="builder-node">
            <Filter size={20} />
            <div><strong>Transform</strong><span>Sanitize & Map</span></div>
          </div>
          <ArrowRight size={20} />
          <div className="builder-node">
            <Workflow size={20} />
            <div><strong>Load</strong><span>Publish to Redis</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Transformations;
