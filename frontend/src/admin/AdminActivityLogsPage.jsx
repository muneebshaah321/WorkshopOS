import { useEffect, useState, useMemo } from "react";
import {
  Activity,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  Shield,
  User,
  Building2,
  Clock,
  Download,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  PlusCircle,
  Edit3,
  Trash2,
  SlidersHorizontal,
  Info,
  Globe,
  Monitor,
  CheckCircle,
} from "lucide-react";
import { useAdmin } from "./AdminContext";

export default function AdminActivityLogsPage() {
  const { api, admin } = useAdmin();
  const isSuperAdmin = admin?.role === "superadmin";

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    login: 0,
    logout: 0,
    create: 0,
    update: 0,
    delete: 0,
  });

  // Filters State
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [resourceFilter, setResourceFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Metadata Filter Options from backend
  const [filterOptions, setFilterOptions] = useState({
    actions: ["login", "logout", "create", "update", "delete"],
    resources: ["auth", "user", "company", "subscription", "security"],
    companies: [],
  });

  // Pagination State
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1,
  });

  // Details Modal State
  const [selectedLog, setSelectedLog] = useState(null);

  // Fetch Filter Metadata once
  useEffect(() => {
    api
      .get("/activity-logs/filters")
      .then((res) => {
        if (res.data) {
          setFilterOptions({
            actions: res.data.actions?.length
              ? res.data.actions
              : ["login", "logout", "create", "update", "delete"],
            resources: res.data.resources?.length
              ? res.data.resources
              : ["auth", "user", "company", "subscription", "security"],
            companies: res.data.companies || [],
          });
        }
      })
      .catch((err) => console.error("Failed to load filter metadata:", err));
  }, [api]);

  // Fetch Logs
  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: pagination.limit,
        search: search.trim(),
        action: actionFilter,
        resource: resourceFilter,
        companyId: companyFilter,
        dateRange,
        startDate: dateRange === "custom" ? startDate : undefined,
        endDate: dateRange === "custom" ? endDate : undefined,
      };

      const res = await api.get("/activity-logs", { params });
      if (res.data) {
        setLogs(res.data.logs || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (error) {
      console.error("Failed to fetch activity logs:", error);
    } finally {
      setLoading(false);
    }
  };

  // Debounced/Filter Change Effect
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLogs(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, actionFilter, resourceFilter, companyFilter, dateRange, startDate, endDate, pagination.limit]);

  // Handle Export CSV
  const handleExportCSV = () => {
    if (!logs.length) return;
    const headers = ["Timestamp", "Admin Name", "Admin Email", "Admin Role", "Action", "Resource", "Company", "IP", "Details"];
    const rows = logs.map((log) => [
      `"${new Date(log.createdAt).toISOString()}"`,
      `"${log.admin?.name || "System"}"`,
      `"${log.admin?.email || ""}"`,
      `"${log.admin?.role || ""}"`,
      `"${log.action || ""}"`,
      `"${log.resource || ""}"`,
      `"${log.workshopId?.workshopName || log.workshopId?.name || "Global"}"`,
      `"${log.ip || ""}"`,
      `"${JSON.stringify(log.details || {}).replace(/"/g, '""')}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `activity_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearch("");
    setActionFilter("all");
    setResourceFilter("all");
    setCompanyFilter("all");
    setDateRange("all");
    setStartDate("");
    setEndDate("");
  };

  // Format Helpers
  const formatDateTime = (dateStr) => {
    if (!dateStr) return "—";
    const date = new Date(dateStr);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const getRelativeTime = (dateStr) => {
    if (!dateStr) return "";
    const delta = Math.floor((new Date() - new Date(dateStr)) / 1000);
    if (delta < 60) return "just now";
    if (delta < 3600) return `${Math.floor(delta / 60)}m ago`;
    if (delta < 86400) return `${Math.floor(delta / 3600)}h ago`;
    return `${Math.floor(delta / 86400)}d ago`;
  };

  const getActionBadge = (action) => {
    const act = String(action || "").toLowerCase();
    switch (act) {
      case "login":
        return {
          bg: "var(--violet-soft)",
          color: "var(--violet-ink)",
          border: "var(--violet-border)",
          icon: <LogIn size={13} />,
          label: "Login",
        };
      case "logout":
        return {
          bg: "var(--surface-3)",
          color: "var(--text-2)",
          border: "var(--border-strong)",
          icon: <LogOut size={13} />,
          label: "Logout",
        };
      case "create":
        return {
          bg: "var(--success-soft)",
          color: "var(--success-ink)",
          border: "var(--success-border)",
          icon: <PlusCircle size={13} />,
          label: "Create",
        };
      case "update":
        return {
          bg: "var(--info-soft)",
          color: "var(--info-ink)",
          border: "var(--info-border)",
          icon: <Edit3 size={13} />,
          label: "Update",
        };
      case "delete":
        return {
          bg: "var(--danger-soft)",
          color: "var(--danger-ink)",
          border: "var(--danger-border)",
          icon: <Trash2 size={13} />,
          label: "Delete",
        };
      default:
        return {
          bg: "var(--surface-2)",
          color: "var(--text-2)",
          border: "var(--border)",
          icon: <Activity size={13} />,
          label: action || "Action",
        };
    }
  };

  const getResourceBadge = (resource) => {
    const res = String(resource || "").toLowerCase();
    switch (res) {
      case "user":
        return { bg: "var(--success-soft)", color: "var(--success-ink)", icon: <User size={13} /> };
      case "company":
        return { bg: "var(--violet-soft)", color: "var(--violet-ink)", icon: <Building2 size={13} /> };
      case "subscription":
        return { bg: "var(--warning-soft)", color: "var(--warning-ink)", icon: <CheckCircle size={13} /> };
      case "auth":
        return { bg: "var(--violet-soft)", color: "var(--violet-ink)", icon: <Shield size={13} /> };
      case "security":
        return { bg: "var(--danger-soft)", color: "var(--danger-ink)", icon: <Shield size={13} /> };
      default:
        return { bg: "var(--surface-3)", color: "var(--text-2)", icon: <Activity size={13} /> };
    }
  };

  return (
    <div className="admin-page-container" style={{ padding: "24px 32px" }}>
      {/* ── Page Header ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "24px",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
                boxShadow: "0 4px 10px rgba(79, 70, 229, 0.25)",
              }}
            >
              <Activity size={22} />
            </div>
            <div>
              <h1
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  color: "var(--text)",
                  margin: 0,
                  letterSpacing: "-0.01em",
                }}
              >
                Admin Activity & Audit Logs
              </h1>
              <p style={{ margin: "2px 0 0", color: "var(--muted)", fontSize: "13px" }}>
                Comprehensive tracking of administrator logins, modifications, and system events.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            onClick={() => fetchLogs(pagination.page)}
            disabled={loading}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--text-2)",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
            title="Refresh logs"
          >
            <RefreshCw size={15} className={loading ? "admin-spin" : ""} />
            Refresh
          </button>

          <button
            onClick={handleExportCSV}
            disabled={!logs.length}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "8px",
              border: "1px solid var(--primary)",
              background: "var(--primary)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: logs.length ? "pointer" : "not-allowed",
              opacity: logs.length ? 1 : 0.6,
              boxShadow: "0 2px 4px rgba(79, 70, 229, 0.2)",
            }}
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* ── Metric Summary Cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Total Activities</span>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>
            {stats.total || pagination.total || 0}
          </span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Logins</span>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#a855f7" }} />
          </div>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--violet-ink)", marginTop: "4px" }}>
            {stats.login || 0}
          </span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Creates</span>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--success)" }} />
          </div>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--success-ink)", marginTop: "4px" }}>
            {stats.create || 0}
          </span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Updates</span>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#3b82f6" }} />
          </div>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--info-ink)", marginTop: "4px" }}>
            {stats.update || 0}
          </span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Deletions</span>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#f43f5e" }} />
          </div>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--danger-ink)", marginTop: "4px" }}>
            {stats.delete || 0}
          </span>
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "20px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          alignItems: "center",
        }}
      >
        {/* Search Input */}
        <div style={{ position: "relative", flex: "1 1 240px" }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--faint)",
            }}
          />
          <input
            type="text"
            placeholder="Search action, admin, resource, IP, details..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "9px 12px 9px 36px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
              outline: "none",
              background: "var(--surface-2)",
            }}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--faint)",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Action Filter */}
        <div style={{ minWidth: "140px" }}>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
              background: "var(--surface)",
              color: "var(--text-2)",
              cursor: "pointer",
            }}
          >
            <option value="all">All Actions</option>
            <option value="login">Login</option>
            <option value="logout">Logout</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="delete">Delete</option>
          </select>
        </div>

        {/* Resource Filter */}
        <div style={{ minWidth: "140px" }}>
          <select
            value={resourceFilter}
            onChange={(e) => setResourceFilter(e.target.value)}
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
              background: "var(--surface)",
              color: "var(--text-2)",
              cursor: "pointer",
            }}
          >
            <option value="all">All Resources</option>
            <option value="user">User</option>
            <option value="company">Company</option>
            <option value="subscription">Subscription</option>
            <option value="auth">Auth</option>
            <option value="security">Security</option>
          </select>
        </div>

        {/* Date Range Filter */}
        <div style={{ minWidth: "140px" }}>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
              background: "var(--surface)",
              color: "var(--text-2)",
              cursor: "pointer",
            }}
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="custom">Custom Date</option>
          </select>
        </div>

        {/* Custom Date Pickers if selected */}
        {dateRange === "custom" && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <input
              type="date"
              value={startDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                padding: "8px 10px",
                borderRadius: "8px",
                border: "1px solid var(--border-strong)",
                fontSize: "12px",
              }}
            />
            <span style={{ color: "var(--faint)", fontSize: "12px" }}>to</span>
            <input
              type="date"
              value={endDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                padding: "8px 10px",
                borderRadius: "8px",
                border: "1px solid var(--border-strong)",
                fontSize: "12px",
              }}
            />
          </div>
        )}

        {/* Company Filter (Super Admin Only) */}
        {isSuperAdmin && filterOptions.companies.length > 0 && (
          <div style={{ minWidth: "160px" }}>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border-strong)",
                fontSize: "13px",
                background: "var(--surface)",
                color: "var(--text-2)",
                cursor: "pointer",
              }}
            >
              <option value="all">All Companies</option>
              {filterOptions.companies.map((comp) => (
                <option key={comp._id} value={comp._id}>
                  {comp.workshopName || comp.name || comp.email}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Reset Button */}
        {(search ||
          actionFilter !== "all" ||
          resourceFilter !== "all" ||
          companyFilter !== "all" ||
          dateRange !== "all") && (
          <button
            onClick={handleResetFilters}
            style={{
              padding: "9px 14px",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              background: "var(--surface-3)",
              color: "var(--text-2)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* ── Logs Table ── */}
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)", color: "var(--muted)", fontWeight: 700, fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                <th style={{ padding: "14px 18px" }}>Timestamp</th>
                <th style={{ padding: "14px 18px" }}>Admin / User</th>
                <th style={{ padding: "14px 18px" }}>Action</th>
                <th style={{ padding: "14px 18px" }}>Resource</th>
                <th style={{ padding: "14px 18px" }}>Company / Scope</th>
                <th style={{ padding: "14px 18px" }}>Details & Changes</th>
                <th style={{ padding: "14px 18px" }}>IP Address</th>
                <th style={{ padding: "14px 18px", textAlign: "right" }}>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ padding: "48px 18px", textAlign: "center", color: "var(--muted)" }}>
                    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
                      <RefreshCw size={24} className="admin-spin" style={{ color: "var(--info-ink)" }} />
                      <span>Loading activity logs...</span>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: "48px 18px", textAlign: "center", color: "var(--muted)" }}>
                    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                      <Activity size={32} style={{ color: "var(--faint)" }} />
                      <span style={{ fontWeight: 600, color: "var(--text)", fontSize: "15px" }}>No activity logs found</span>
                      <span style={{ fontSize: "13px" }}>Try adjusting your search criteria or date filters.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const actionStyle = getActionBadge(log.action);
                  const resourceStyle = getResourceBadge(log.resource);
                  return (
                    <tr
                      key={log._id}
                      style={{
                        borderBottom: "1px solid var(--border)",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      {/* Timestamp */}
                      <td style={{ padding: "14px 18px", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontWeight: 600, color: "var(--text)" }}>{formatDateTime(log.createdAt)}</span>
                          <span style={{ fontSize: "11px", color: "var(--faint)" }}>{getRelativeTime(log.createdAt)}</span>
                        </div>
                      </td>

                      {/* Admin User */}
                      <td style={{ padding: "14px 18px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <div
                            style={{
                              width: "32px",
                              height: "32px",
                              borderRadius: "50%",
                              background: log.admin?.role === "superadmin" ? "var(--primary-soft)" : "var(--surface-3)",
                              color: log.admin?.role === "superadmin" ? "var(--primary-ink)" : "var(--text-2)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 700,
                              fontSize: "12px",
                              flexShrink: 0,
                            }}
                          >
                            {(log.admin?.name || "A").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: "var(--text)", fontSize: "13px" }}>
                              {log.admin?.name || "System"}
                            </div>
                            <div style={{ fontSize: "11px", color: "var(--muted)" }}>{log.admin?.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td style={{ padding: "14px 18px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "4px 10px",
                            borderRadius: "9999px",
                            background: actionStyle.bg,
                            color: actionStyle.color,
                            border: `1px solid ${actionStyle.border}`,
                            fontSize: "11px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          {actionStyle.icon}
                          {actionStyle.label}
                        </span>
                      </td>

                      {/* Resource */}
                      <td style={{ padding: "14px 18px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 8px",
                            borderRadius: "6px",
                            background: resourceStyle.bg,
                            color: resourceStyle.color,
                            fontSize: "12px",
                            fontWeight: 600,
                            textTransform: "capitalize",
                          }}
                        >
                          {resourceStyle.icon}
                          {log.resource}
                        </span>
                      </td>

                      {/* Company / Scope */}
                      <td style={{ padding: "14px 18px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <Building2 size={14} style={{ color: "var(--faint)" }} />
                          <span style={{ fontWeight: 500, color: "var(--text-2)" }}>
                            {log.workshopId?.workshopName || log.workshopId?.name || "Global / Platform"}
                          </span>
                        </div>
                      </td>

                      {/* Details Snippet */}
                      <td style={{ padding: "14px 18px", maxWidth: "260px" }}>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "var(--text-2)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={JSON.stringify(log.details)}
                        >
                          {log.details
                            ? typeof log.details === "object"
                              ? log.details.companyName ||
                                log.details.name ||
                                log.details.email ||
                                log.details.action ||
                                JSON.stringify(log.details)
                              : String(log.details)
                            : "—"}
                        </div>
                      </td>

                      {/* IP Address */}
                      <td style={{ padding: "14px 18px", whiteSpace: "nowrap" }}>
                        <span style={{ fontSize: "12px", color: "var(--muted)", fontFamily: "monospace" }}>
                          {log.ip || "127.0.0.1"}
                        </span>
                      </td>

                      {/* Inspect Button */}
                      <td style={{ padding: "14px 18px", textAlign: "right", whiteSpace: "nowrap" }}>
                        <button
                          onClick={() => setSelectedLog(log)}
                          style={{
                            background: "var(--surface-2)",
                            border: "1px solid var(--border)",
                            borderRadius: "6px",
                            padding: "5px 10px",
                            color: "var(--primary-ink)",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <Eye size={13} />
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination Footer ── */}
        <div
          style={{
            padding: "14px 20px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            background: "var(--surface)",
          }}
        >
          <div style={{ fontSize: "13px", color: "var(--muted)" }}>
            Showing{" "}
            <span style={{ fontWeight: 600, color: "var(--text)" }}>
              {logs.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{" "}
            to{" "}
            <span style={{ fontWeight: 600, color: "var(--text)" }}>
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{" "}
            of <span style={{ fontWeight: 600, color: "var(--text)" }}>{pagination.total}</span> logs
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <select
              value={pagination.limit}
              onChange={(e) => setPagination((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid var(--border-strong)",
                fontSize: "12px",
                background: "var(--surface)",
                cursor: "pointer",
              }}
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>

            <button
              onClick={() => fetchLogs(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid var(--border)",
                background: pagination.page <= 1 ? "var(--surface-2)" : "var(--surface)",
                color: pagination.page <= 1 ? "var(--faint)" : "var(--text-2)",
                fontSize: "12px",
                fontWeight: 600,
                cursor: pagination.page <= 1 ? "not-allowed" : "pointer",
              }}
            >
              <ChevronLeft size={14} />
              Previous
            </button>

            <span style={{ fontSize: "12px", color: "var(--text-2)", fontWeight: 600, padding: "0 4px" }}>
              Page {pagination.page} of {pagination.pages || 1}
            </span>

            <button
              onClick={() => fetchLogs(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages || loading}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid var(--border)",
                background: pagination.page >= pagination.pages ? "var(--surface-2)" : "var(--surface)",
                color: pagination.page >= pagination.pages ? "var(--faint)" : "var(--text-2)",
                fontSize: "12px",
                fontWeight: 600,
                cursor: pagination.page >= pagination.pages ? "not-allowed" : "pointer",
              }}
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Detailed Inspector Modal ── */}
      {selectedLog && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 999,
            padding: "20px",
          }}
          onClick={() => setSelectedLog(null)}
        >
          <div
            style={{
              background: "var(--surface)",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "680px",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
              border: "1px solid var(--border)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "20px 24px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "var(--surface-2)",
                borderTopLeftRadius: "16px",
                borderTopRightRadius: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "8px",
                    background: "var(--primary-soft)",
                    color: "var(--primary-ink)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Activity size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>
                    Audit Log Entry Details
                  </h3>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>ID: {selectedLog._id}</span>
                </div>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--faint)",
                  padding: "4px",
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Timestamp
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px" }}>
                    {formatDateTime(selectedLog.createdAt)}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Action Performed
                  </label>
                  <div style={{ marginTop: "2px" }}>
                    <span
                      style={{
                        padding: "3px 8px",
                        borderRadius: "9999px",
                        fontWeight: 700,
                        fontSize: "11px",
                        textTransform: "uppercase",
                        ...getActionBadge(selectedLog.action),
                      }}
                    >
                      {selectedLog.action}
                    </span>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Admin User
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px" }}>
                    {selectedLog.admin?.name || "System"} ({selectedLog.admin?.email || "N/A"})
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Admin Role
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px", textTransform: "capitalize" }}>
                    {selectedLog.admin?.role || "Admin"}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Target Resource
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px", textTransform: "capitalize" }}>
                    {selectedLog.resource} {selectedLog.resourceId ? `(#${selectedLog.resourceId})` : ""}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    Company / Workshop
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px" }}>
                    {selectedLog.workshopId?.workshopName || selectedLog.workshopId?.name || "Global / System"}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    IP Address
                  </label>
                  <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "2px", fontFamily: "monospace" }}>
                    {selectedLog.ip || "127.0.0.1"}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--faint)", textTransform: "uppercase" }}>
                    User Agent
                  </label>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--muted)",
                      marginTop: "2px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={selectedLog.userAgent}
                  >
                    {selectedLog.userAgent || "Unknown Browser / Client"}
                  </div>
                </div>
              </div>

              {/* Raw Details / JSON */}
              <div>
                <label
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "var(--faint)",
                    textTransform: "uppercase",
                    display: "block",
                    marginBottom: "8px",
                  }}
                >
                  Payload & Details Payload
                </label>
                <pre
                  style={{
                    background: "#0f172a",
                    color: "var(--sky-ink)",
                    padding: "16px",
                    borderRadius: "10px",
                    fontSize: "12px",
                    fontFamily: "Consolas, Monaco, monospace",
                    overflowX: "auto",
                    maxHeight: "240px",
                  }}
                >
                  {JSON.stringify(selectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: "16px 24px",
                borderTop: "1px solid var(--border)",
                display: "flex",
                justifyContent: "flex-end",
                background: "var(--surface-2)",
                borderBottomLeftRadius: "16px",
                borderBottomRightRadius: "16px",
              }}
            >
              <button
                onClick={() => setSelectedLog(null)}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  background: "var(--primary)",
                  color: "#ffffff",
                  border: "none",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
