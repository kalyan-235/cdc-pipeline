
import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import Header from "./Header";
import {
  connectSocket,
  disconnectSocket
} from "../../services/socket";

import "../../styles/DashboardLayout.css";

function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    connectSocket();

    return () => {
      disconnectSocket();
    };
  }, []);

  return (
    <div className="dashboard-shell">
      <Sidebar
        collapsed={collapsed && !mobileOpen}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div
        className={`dashboard-main ${
          collapsed ? "main-sidebar-collapsed" : ""
        }`}
      >
        <Header onMenuClick={() => setMobileOpen(true)} />

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
