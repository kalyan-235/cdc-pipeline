
import { RefreshCw, Database, AlertCircle } from "lucide-react";
import managementService from "../services/managementService";
import useApiData from "../hooks/useApiData";
import "../styles/ManagementPages.css";

function Checkpoints() {
  const {
    data,
    loading,
    refreshing,
    error,
    refresh,
  } = useApiData(managementService.getCheckpoints);

  const records = Array.isArray(data)
    ? data
    : data?.checkpoints || data?.data || [];

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <h2>Checkpoints</h2>
          <p>Monitor Change Stream recovery checkpoints.</p>
        </div>
        <button onClick={refresh} disabled={refreshing}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="management-error"><AlertCircle size={17}/>{error}</div>}

      <div className="management-summary">
        <div><span>Total Checkpoints</span><strong>{records.length}</strong></div>
        <div><span>Source</span><strong>MongoDB CDC</strong></div>
      </div>

      {loading ? (
        <div className="management-empty">Loading checkpoints...</div>
      ) : records.length === 0 ? (
        <div className="management-empty">No checkpoint records found.</div>
      ) : (
        <div className="management-table-wrap">
          <table className="management-table">
            <thead>
              <tr>
                <th>Collection</th>
                <th>Operation</th>
                <th>Last Event</th>
                <th>Last Saved</th>
              </tr>
            </thead>
            <tbody>
              {records.map((item, index) => (
                <tr key={item._id || item.id || index}>
                  <td>{item.collectionName || item.collection || "N/A"}</td>
                  <td>{item.operationType || item.operation || "N/A"}</td>
                  <td>{item.lastEventAt ? new Date(item.lastEventAt).toLocaleString() : "N/A"}</td>
                  <td>{item.lastSavedAt ? new Date(item.lastSavedAt).toLocaleString() : "N/A"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Checkpoints;
