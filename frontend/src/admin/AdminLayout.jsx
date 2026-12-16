import { useState } from "react";
import { Navigate, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Users,
  LogOut,
  Shield,
  ShieldCheck,
  ExternalLink,
  Menu,
  X,
  Activity, ChevronRight
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import ModuleSearch from "../ModuleSearch";
import { ThemeToggle } from "../ThemeContext";

import "./admin.css";

export default function AdminLayout() {
  const { isAuthenticated, admin, logout, api } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    try {
      if (api) {
        await api.post("/auth/logout").catch(() => { });
      }
    } catch (_) { }
    logout();
    navigate("/admin/login");
  };

  const isSuperAdmin = admin?.role === "superadmin";
  // Company admins only see the parts of the portal the Super Admin granted.
  const can = (scope) =>
    isSuperAdmin || !Array.isArray(admin?.adminScopes) || admin.adminScopes.includes(scope);
  const moduleSearchItems = [
    { label: "Dashboard", path: "/admin/dashboard", description: "Platform overview" },
    ...(isSuperAdmin ? [{ label: "Admin Management", path: "/admin/admins", description: "Manage Super Admin roles" }] : []),
    ...(can("companies") ? [{ label: "Companies", path: "/admin/companies", description: "Workshop companies" }] : []),
    ...(can("users") ? [{ label: "Users", path: "/admin/users", description: "Platform users and staff" }] : []),
    ...(can("activity") ? [{ label: "Activity Logs", path: "/admin/activity-logs", description: "Admin audit history" }] : []),
  ];
  const guarded = [
    ["/admin/companies", "companies"],
    ["/admin/users", "users"],
    ["/admin/activity-logs", "activity"],
  ].find(([path]) => location.pathname.startsWith(path));
  if (location.pathname.startsWith("/admin/admins") && !isSuperAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (guarded && !can(guarded[1])) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const getPageTitle = () => {
    if (location.pathname.includes("/admin/admins")) return "Admin Management";
    if (location.pathname.includes("/admin/companies")) return "Companies & Workshops";
    if (location.pathname.includes("/admin/users")) return "Platform User Management";
    if (location.pathname.includes("/admin/activity-logs")) return "Admin Activity Logs";
    return isSuperAdmin ? "Super Admin Dashboard" : "Admin Dashboard";
  };

  return (
    <div className="admin-root">
      <div className="admin-layout">
        {mobileMenuOpen && (
          <button
            type="button"
            className="admin-mobile-backdrop"
            aria-label="Close admin navigation"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        <aside className={`admin-sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
          <div className="admin-sidebar-header">
            <NavLink to="/admin/dashboard" className="admin-brand" onClick={() => setMobileMenuOpen(false)}>
              <div className="admin-brand-icon">
                <Shield size={18} />
              </div>
              <div>
                <span>WorkshopOS</span>
                <span
                  style={{
                    display: "block",
                    fontSize: "10px",
                    color: isSuperAdmin ? "var(--primary-ink)" : "var(--sky-ink)",
                    fontWeight: 700,
                    letterSpacing: "1px",
                    textTransform: "uppercase",
                  }}
                >
                  {isSuperAdmin ? "Super Admin" : "Admin"}
                </span>
              </div>
            </NavLink>
          </div>

          <nav
            className="admin-sidebar-nav"
            onClick={(event) => {
              if (event.target.closest("a")) setMobileMenuOpen(false);
            }}
          >
            <span className="admin-nav-section-title">Main Navigation</span>

            <NavLink
              to="/admin/dashboard"
              end
              className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
            >
              <LayoutDashboard size={18} />
              Dashboard Overview
            </NavLink>

            {isSuperAdmin && (
              <NavLink
                to="/admin/admins"
                className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
              >
                <ShieldCheck size={18} />
                Admin Management
              </NavLink>
            )}

            {can("companies") && (
              <NavLink
                to="/admin/companies"
                className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
              >
                <Building2 size={18} />
                Companies (Workshops)
              </NavLink>
            )}

            {can("users") && (
              <NavLink
                to="/admin/users"
                className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
              >
                <Users size={18} />
                {isSuperAdmin ? "All Users" : "Company Staff"}
              </NavLink>
            )}

            {can("activity") && (
              <NavLink
                to="/admin/activity-logs"
                className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
              >
                <Activity size={18} />
                Activity Logs
              </NavLink>
            )}

            <span className="admin-nav-section-title" style={{ marginTop: "16px" }}>
              Platform Links
            </span>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="admin-nav-item"
            >
              <ExternalLink size={16} />
              Public Landing Page
            </a>

            <a
              href="/dashboard"
              target="_blank"
              rel="noreferrer"
              className="admin-nav-item"
            >
              <ExternalLink size={16} />
              Workshop Dashboard
            </a>
          </nav>


          <div className="admin-sidebar-footer">
            <div className="admin-profile-pill">
              <div className="admin-profile-info">
                <span className="admin-profile-name">{admin?.name || "Admin User"}</span>
                <span className="admin-profile-email">{admin?.email}</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button
                  onClick={handleLogout}
                  className="admin-logout-btn"
                  title="Sign out of Admin Panel"
                >
                  <LogOut size={15} />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Header & Main Content */}
        <div className="admin-main">
          <header className="admin-topbar">
            <div className="admin-topbar-title">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text)",
                  cursor: "pointer",
                }}
                className="admin-mobile-toggle"
                aria-label={mobileMenuOpen ? "Close admin navigation" : "Open admin navigation"}
                title={mobileMenuOpen ? "Close navigation" : "Open navigation"}
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>

              <nav aria-label="Breadcrumb" className="admin-crumbs"><span>{isSuperAdmin ? "Platform" : "Company"}</span><ChevronRight size={14} aria-hidden="true" /><b>{getPageTitle()}</b></nav>
            </div>

            <ModuleSearch items={moduleSearchItems} placeholder="Search admin pages..." />

            <div className="admin-topbar-actions">
              <ThemeToggle />
              <span className={`admin-pill ${admin?.role || "admin"}`}>
                <Shield size={12} />
                {isSuperAdmin ? "Global Super Admin" : "Admin"}
              </span>
            </div>
          </header>

          <main className="admin-content-body">
            <Outlet />
          </main>
        </div>
      </div>

    </div>
  );
}
