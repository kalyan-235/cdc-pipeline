
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  Menu,
  Search,
  UserRound,
  LogOut,
  Settings,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const pageTitles = {
  "/dashboard": ["Dashboard", "Monitor your real-time data infrastructure"],
  "/dashboard/analytics": ["Analytics", "Insights into your pipeline performance"],
  "/dashboard/pipelines": ["Pipelines", "Manage your data pipelines"],
  "/dashboard/sources": ["Data Sources", "Manage connected data sources"],
  "/dashboard/transformations": ["Transformations", "Configure event transformations"],
  "/dashboard/consumers": ["Consumers", "Monitor downstream consumers"],
  "/dashboard/events": ["Event Monitor", "Track incoming and processed events"],
  "/dashboard/checkpoints": ["Checkpoints", "Monitor stream recovery checkpoints"],
  "/dashboard/errors": ["Error Logs", "Review failed events and pipeline errors"],
  "/dashboard/settings": ["Settings", "Manage your workspace settings"],
};

function Header({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);

  const [title, description] =
    pageTitles[location.pathname] || ["Dashboard", "CDC Pipeline Control Center"];

  const email = admin?.email || "Administrator";
  const initial = email.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="dashboard-header">
      <div className="header-left">
        <button
          className="header-menu-button"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={21} />
        </button>

        <div className="header-page-info">
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>

      <div className="header-actions">
        <div className="header-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search dashboard..."
            aria-label="Search dashboard"
          />
          <kbd>⌘ K</kbd>
        </div>

        <button
          className="header-icon-button"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={19} />
          <span className="notification-indicator" />
        </button>

        <div className="profile-container">
          <button
            className="header-profile"
            onClick={() => setProfileOpen(!profileOpen)}
          >
            <div className="profile-avatar">{initial}</div>

            <div className="profile-details">
              <strong>{email.split("@")[0]}</strong>
              <span>Administrator</span>
            </div>

            <ChevronDown size={16} />
          </button>

          {profileOpen && (
            <>
              <button
                className="profile-dismiss"
                onClick={() => setProfileOpen(false)}
                aria-label="Close profile menu"
              />

              <div className="profile-dropdown">
                <div className="profile-dropdown-info">
                  <div className="profile-avatar">{initial}</div>
                  <div>
                    <strong>{email.split("@")[0]}</strong>
                    <small>{email}</small>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/dashboard/settings");
                  }}
                >
                  <UserRound size={16} />
                  Account settings
                </button>

                <button onClick={handleLogout} className="logout-action">
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
