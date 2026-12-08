
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import authService from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem("cdc_admin_token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await authService.getMe();

        const currentAdmin =
          response.admin ||
          response.data?.admin ||
          response.data?.data?.admin ||
          JSON.parse(localStorage.getItem("cdc_admin") || "null");

        if (!currentAdmin) {
          throw new Error("Admin session not found");
        }

        setAdmin(currentAdmin);
        localStorage.setItem(
          "cdc_admin",
          JSON.stringify(currentAdmin)
        );
      } catch (error) {
        console.error("Session verification failed:", error);
        localStorage.removeItem("cdc_admin_token");
        localStorage.removeItem("cdc_admin");
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  const login = async (email, password) => {
    const response = await authService.login({ email, password });

    console.log("LOGIN API RESPONSE:", response);

    const token =
      response.token ||
      response.data?.token ||
      response.data?.data?.token;

    const loggedInAdmin =
      response.admin ||
      response.data?.admin ||
      response.data?.data?.admin ||
      { email };

    if (!token) {
      throw new Error("JWT token missing in login response");
    }

    localStorage.setItem("cdc_admin_token", token);
    localStorage.setItem(
      "cdc_admin",
      JSON.stringify(loggedInAdmin)
    );

    setAdmin(loggedInAdmin);

    return loggedInAdmin;
  };

  const logout = () => {
    localStorage.removeItem("cdc_admin_token");
    localStorage.removeItem("cdc_admin");
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{ admin, loading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
