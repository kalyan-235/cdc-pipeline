
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "../styles/Login.css";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setSubmitting(true);
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand">
          <div className="brand-icon">
            <Activity size={25} />
          </div>
          <span>CDC<span className="brand-highlight">FLOW</span></span>
        </div>

        <div className="visual-content">
          <div className="visual-tag">
            <span className="live-dot" />
            REAL-TIME DATA INFRASTRUCTURE
          </div>

          <h1>
            Observe your data.
            <br />
            <span>Control your pipeline.</span>
          </h1>

          <p>
            Monitor change data capture, track event streams,
            and manage your entire data pipeline from one
            centralized workspace.
          </p>

          <div className="visual-features">
            <div>
              <Zap size={18} />
              <span>Real-time event processing</span>
            </div>
            <div>
              <ShieldCheck size={18} />
              <span>Secure infrastructure monitoring</span>
            </div>
            <div>
              <Activity size={18} />
              <span>Live pipeline observability</span>
            </div>
          </div>
        </div>

        <div className="visual-footer">
          <span>REAL-TIME CDC PIPELINE & ETL STREAM</span>
          <span>VERSION 1.0</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-form-wrapper">
          <div className="mobile-brand">
            <div className="brand-icon">
              <Activity size={22} />
            </div>
            <span>CDC<span className="brand-highlight">FLOW</span></span>
          </div>

          <div className="form-heading">
            <div className="form-icon">
              <LockKeyhole size={22} />
            </div>

            <p className="form-eyebrow">ADMINISTRATOR ACCESS</p>
            <h2>Welcome back</h2>
            <p className="form-description">
              Sign in to access your pipeline dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="email">Email address</label>
              <div className="input-wrapper">
                <Mail size={18} />
                <input
                  id="email"
                  type="email"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <div className="password-label">
                <label htmlFor="password">Password</label>
              </div>

              <div className="input-wrapper">
                <LockKeyhole size={18} />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button
              className="login-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Authenticating..." : "Sign in to dashboard"}
              {!submitting && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="secure-note">
            <ShieldCheck size={16} />
            <span>Your connection is protected with secure authentication.</span>
          </div>

          <div className="login-copyright">
            © 2026 CDCFlow. Real-time data infrastructure.
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
