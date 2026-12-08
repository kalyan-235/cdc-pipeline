
import { Navigate, Route, Routes } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Analytics from "./pages/Analytics";
import PipelineBuilder from "./pages/PipelineBuilder";
import Pipelines from "./pages/Pipelines";
import Sources from "./pages/Sources";
import Transformations from "./pages/Transformations";
import Consumers from "./pages/Consumers";
import EventMonitor from "./pages/EventMonitor";
import Checkpoints from "./pages/Checkpoints";
import ErrorLogs from "./pages/ErrorLogs";
import Admin from "./pages/Admin";
import RetryQueue from "./pages/RetryQueue";

import ProtectedRoute from "./components/common/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import { useAuth } from "./context/AuthContext";

function App() {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner" />
        <p>Loading CDC Pipeline...</p>
      </div>
    );
  }

  return (
    <Routes>
      {/* Default Route */}
      <Route
        path="/"
        element={
          <Navigate
            to={admin ? "/dashboard" : "/login"}
            replace
          />
        }
      />

      {/* Login */}
      <Route
        path="/login"
        element={
          admin
            ? <Navigate to="/dashboard" replace />
            : <Login />
        }
      />

      {/* Protected Dashboard Routes */}
      <Route
  path="/dashboard"
  element={
    <ProtectedRoute>
      <DashboardLayout />
    </ProtectedRoute>
  }
>
  <Route index element={<Dashboard />} />
  <Route path="analytics" element={<Analytics />} />
  <Route path="pipeline-builder" element={<PipelineBuilder />} />
  <Route path="pipelines" element={<Pipelines />} />
  <Route path="sources" element={<Sources />} />
  <Route path="transformations" element={<Transformations />} />
  <Route path="consumers" element={<Consumers />} />
  <Route path="events" element={<EventMonitor />} />
  <Route path="checkpoints" element={<Checkpoints />} />
  <Route path="errors" element={<ErrorLogs />} />
  <Route path="settings" element={<Admin />} />
  <Route path="retries" element={<RetryQueue />} />
</Route>
      {/* Invalid Routes */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default App;
