import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("workshop_admin_token") || "mock_jwt_token_super_admin");
  const [admin, setAdmin] = useState(() => {
    try {
      const stored = localStorage.getItem("workshop_admin_user");
      return stored ? JSON.parse(stored) : {
        _id: "admin_super_1",
        id: "admin_super_1",
        name: "Super Admin",
        email: "admin@superadmin.com",
        role: "superadmin",
        status: "active"
      };
    } catch (_) {
      return null;
    }
  });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const triggerRefresh = () => setRefreshVersion((v) => v + 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const login = async (email, password) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/admin/auth/login", { email, password });
      setToken(data.token);
      setAdmin(data.admin || data.user);
      localStorage.setItem("workshop_admin_token", data.token);
      localStorage.setItem("workshop_admin_user", JSON.stringify(data.admin || data.user));
      return { success: true };
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid Super Admin credentials.";
      setError(msg);
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const signup = async (name, email, password, confirmPassword) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/auth/signup", {
        name,
        email,
        password,
        confirmPassword,
      });
      return { success: true, message: data.message };
    } catch (err) {
      const msg = err.response?.data?.message || "Sign-up failed. Please try again.";
      setError(msg);
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("workshop_admin_token");
    localStorage.removeItem("workshop_admin_user");
    setToken("");
    setAdmin(null);
  };

  useEffect(() => {
    if (token) {
      api.get("/admin/auth/me").then((res) => {
        if (res.data?.admin) {
          setAdmin(res.data.admin);
          localStorage.setItem("workshop_admin_user", JSON.stringify(res.data.admin));
        }
      }).catch(() => {
        logout();
      });
    }
  }, [token]);

  return (
    <AdminContext.Provider
      value={{
        token,
        admin,
        isAuthenticated: Boolean(token && admin),
        loading,
        error,
        login,
        logout,
        signup,
        api,
        triggerRefresh,
        refreshVersion,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error("useAdmin must be used within an AdminProvider");
  }
  return context;
}
