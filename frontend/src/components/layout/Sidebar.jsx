
import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CircleGauge,
  Database,
  FileClock,
  GitBranch,
  Layers3,
  Radio,
  Settings,
  ShieldCheck,
  X,
  RotateCcw,
} from "lucide-react";

const navigation = [
  {
    label: "OVERVIEW",
    items: [
      { name: "Dashboard", path: "/dashboard", icon: CircleGauge },
      { name: "Analytics", path: "/dashboard/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "PIPELINE",
    items: [
      { name: "Pipelines", path: "/dashboard/pipelines", icon: GitBranch },
      { name: "Data Sources", path: "/dashboard/sources", icon: Database },
      { name: "Transformations", path: "/dashboard/transformations", icon: Layers3 },
      { name: "Consumers", path: "/dashboard/consumers", icon: Radio },
    ],
  },
  {
    label: "MONITORING",
    items: [
        { name: "Event Monitor", path: "/dashboard/events", icon: Activity },
        { name: "Retry Queue", path: "/dashboard/retries", icon: RotateCcw },
        { name: "Checkpoints", path: "/dashboard/checkpoints", icon: FileClock },
        { name: "Error Logs", path: "/dashboard/errors", icon: ShieldCheck },
    ],
  },
];

function Sidebar({ collapsed, onToggle, mobileOpen, onClose }) {
  return (
    <>
      {mobileOpen && (
        <button
          className="sidebar-overlay"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={[
          "dashboard-sidebar",
          collapsed ? "sidebar-collapsed" : "",
          mobileOpen ? "sidebar-mobile-open" : "",
        ].join(" ")}
      >
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">
            <Activity size={23} />
          </div>

          {!collapsed && (
            <div className="sidebar-brand-text">
              <strong>CDC<span>FLOW</span></strong>
              <small>PIPELINE CONTROL</small>
            </div>
          )}

          <button
            className="sidebar-mobile-close"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-workspace">
          {!collapsed && (
            <>
              <span className="workspace-label">WORKSPACE</span>
              <div className="workspace-info">
                <div className="workspace-avatar">C</div>
                <div>
                  <strong>CDC Infrastructure</strong>
                  <small>Production Environment</small>
                </div>
              </div>
            </>
          )}
          {collapsed && <div className="workspace-avatar">C</div>}
        </div>

        <nav className="sidebar-navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              {!collapsed && (
                <p className="nav-group-label">{group.label}</p>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/dashboard"}
                    title={collapsed ? item.name : undefined}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `sidebar-link ${isActive ? "active" : ""}`
                    }
                  >
                    <Icon size={19} />
                    {!collapsed && <span>{item.name}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/dashboard/settings"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
            title={collapsed ? "Settings" : undefined}
            onClick={onClose}
          >
            <Settings size={19} />
            {!collapsed && <span>Settings</span>}
          </NavLink>

          <div className="sidebar-version">
            {!collapsed && (
              <>
                <span className="version-dot" />
                <span>CDCFlow v1.0.0</span>
              </>
            )}
            {collapsed && <Boxes size={18} />}
          </div>
        </div>

        <button
          className="sidebar-collapse"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </aside>
    </>
  );
}

export default Sidebar;
