import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  DollarSign,
  TrendingUp,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Activity
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";

const COLORS = ["#11786f", "#10b981", "#f59e0b", "#ef4444", "#0284c7"];

export default function AdminDashboardPage() {
  const { api, admin } = useAdmin();
  const isSuperAdmin = admin?.role === "superadmin";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      setRefreshing(true);
      const res = await api.get("/dashboard/stats");
      setData(res.data);
    } catch (err) {
      console.error("Failed to load dashboard stats:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [api]);

  const stats = data?.stats || {};
  const recentCompanies = data?.recentCompanies || [];
  const recentSubscriptions = data?.recentSubscriptions || [];

  // Real data from the API: signups per month, and subscription mix.
  const growthData = data?.growth || [];
  const newThisMonth = growthData.length ? growthData[growthData.length - 1].companies : 0;
  const subStatusData = [
    { name: "Paid", value: stats.activeSubscriptions || 0 },
    { name: "Trial", value: stats.trialCompanies || 0 },
    { name: "Expired", value: stats.expiredSubscriptions || 0 },
  ].filter((d) => d.value > 0);
  const SUB_COLORS = { Paid: "var(--success)", Trial: "var(--sky)", Expired: "var(--danger)" };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", padding: "12px", borderRadius: "8px", boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.5)" }}>
          <p style={{ margin: "0 0 8px 0", color: "var(--text)", fontWeight: 600 }}>{label}</p>
          {payload.map((entry, index) => (
            <div key={index} style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: entry.color }} />
              <span style={{ color: "var(--text-2)", fontSize: "12px" }}>{entry.name}:</span>
              <span style={{ color: "var(--text)", fontSize: "12px", fontWeight: 700 }}>{entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div>
      {/* Header */}
      <div className="admin-toolbar">
        <div>
          <h1 style={{ fontSize: "20px", fontWeight: 700, color: "var(--text)", margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: "10px" }}>
            <Activity size={20} color="var(--primary)" />
            Platform Overview
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "14px", margin: "6px 0 0 0" }}>
            Live metrics, health status, and growth trends across all tenants.
          </p>
        </div>

        <button
          onClick={fetchStats}
          className="admin-btn admin-btn-secondary"
          disabled={refreshing}
          title="Refresh statistics"
          style={{ padding: "10px 16px", borderRadius: "10px", fontWeight: 600 }}
        >
          <RefreshCw size={16} className={refreshing ? "spin-animation" : ""} />
          {refreshing ? "Syncing..." : "Sync Metrics"}
        </button>
      </div>

      {/* 6 Key Stat Cards */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-card-header">
            <span className="admin-stat-label">Total Companies</span>
            <div className="admin-stat-icon" style={{ background: "rgba(59, 130, 246, 0.12)", color: "var(--sky-ink)" }}>
              <Building2 size={18} />
            </div>
          </div>
          <div className="admin-stat-value">{loading ? "..." : stats.totalCompanies || 0}</div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
            <TrendingUp size={14} color="var(--success-ink)" />
            <span className="admin-stat-subtext" style={{ color: newThisMonth ? "var(--success-ink)" : "var(--muted)", fontWeight: 500 }}>{loading ? "…" : newThisMonth ? `+${newThisMonth} new this month` : "No new companies this month"}</span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-card-header">
            <span className="admin-stat-label">Active Companies</span>
            <div className="admin-stat-icon" style={{ background: "rgba(16, 185, 129, 0.12)", color: "var(--success-ink)" }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="admin-stat-value">{loading ? "..." : stats.activeCompanies || 0}</div>
          <span className="admin-stat-subtext">Currently active or in trial</span>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-card-header">
            <span className="admin-stat-label">Total Users</span>
            <div className="admin-stat-icon" style={{ background: "rgba(14, 165, 233, 0.12)", color: "var(--sky-ink)" }}>
              <Users size={18} />
            </div>
          </div>
          <div className="admin-stat-value">{loading ? "..." : stats.totalUsers || 0}</div>
          <span className="admin-stat-subtext">Platform owners and staff</span>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-card-header">
            <span className="admin-stat-label">Active Subscriptions</span>
            <div className="admin-stat-icon" style={{ background: "rgba(14, 165, 233, 0.12)", color: "var(--sky-ink)" }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="admin-stat-value">{loading ? "..." : stats.activeSubscriptions || 0}</div>
          <span className="admin-stat-subtext">Paid active SaaS plans</span>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-card-header">
            <span className="admin-stat-label">Expired Access</span>
            <div className="admin-stat-icon" style={{ background: "rgba(239, 68, 68, 0.12)", color: "var(--danger-ink)" }}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="admin-stat-value">{loading ? "..." : stats.expiredSubscriptions || 0}</div>
          <span className="admin-stat-subtext">Expired trials or plans</span>
        </div>

        {isSuperAdmin && (
          <div className="admin-stat-card" style={{ background: "linear-gradient(145deg, var(--primary-soft) 0%, var(--surface) 100%)", borderColor: "rgba(17, 120, 111, 0.24)", boxShadow: "0 8px 20px -6px rgba(17, 120, 111, 0.16)" }}>
            <div className="admin-stat-card-header">
              <span className="admin-stat-label" style={{ color: "var(--muted)" }}>Platform Revenue</span>
              <div className="admin-stat-icon" style={{ background: "rgba(17, 120, 111, 0.12)", color: "var(--primary-ink)" }}>
                <DollarSign size={18} />
              </div>
            </div>
            <div className="admin-stat-value" style={{ color: "var(--text)", textShadow: "0 2px 10px rgba(255,255,255,0.1)" }}>
              ${loading ? "..." : Number(stats.totalRevenue || 0).toLocaleString()}
            </div>
            <span className="admin-stat-subtext" style={{ color: "var(--muted)" }}>Total accumulated billing</span>
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="admin-grid-2">
        <div className="admin-card">
          <div className="admin-card-header" style={{ borderBottom: "none", paddingBottom: "0" }}>
            <div>
              <h3 className="admin-card-title">Platform Growth</h3>
              <p className="admin-card-subtitle">New companies and users per month</p>
            </div>
          </div>
          <div className="admin-chart-container" style={{ padding: "10px 20px 20px 0" }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCom" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#11786f" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#11786f" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorUsr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip content={<CustomTooltip />} />
                <Area isAnimationActive={false} type="monotone" dataKey="companies" name="Companies" stroke="var(--primary-ink)" strokeWidth={3} fillOpacity={1} fill="url(#colorCom)" />
                <Area isAnimationActive={false} type="monotone" dataKey="users" name="Users" stroke="var(--success-ink)" strokeWidth={3} fillOpacity={1} fill="url(#colorUsr)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="admin-card">
          <div className="admin-card-header" style={{ borderBottom: "none", paddingBottom: "0" }}>
            <div>
              <h3 className="admin-card-title">Subscription Status</h3>
              <p className="admin-card-subtitle">Paid, trial and expired companies</p>
            </div>
          </div>
          {subStatusData.length === 0 ? (
            <div className="admin-chart-container" style={{ display: "grid", placeItems: "center", color: "var(--muted)", fontSize: 13 }}>
              No subscriptions yet
            </div>
          ) : (
          <>
          <div className="admin-chart-container" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false} data={subStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={95} paddingAngle={3} dataKey="value" stroke="none">
                  {subStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={SUB_COLORS[entry.name]} />
                  ))}
                </Pie>
                <RechartsTooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 16, padding: "0 0 14px", flexWrap: "wrap" }}>
            {subStatusData.map((d) => (
              <span key={d.name} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
                <i style={{ width: 9, height: 9, borderRadius: 3, background: SUB_COLORS[d.name] }} />{d.name} <b style={{ color: "var(--text)" }}>{d.value}</b>
              </span>
            ))}
          </div>
          </>
          )}
        </div>
      </div>

      {/* Two Columns: Recent Registrations & Recent Subscriptions */}
      <div className="admin-grid-2">
        {/* Recent Companies */}
        <div className="admin-card" style={{ marginBottom: 0 }}>
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Recent Workspaces</h3>
              <p className="admin-card-subtitle">Latest tenants added to the platform</p>
            </div>
            <Link to="/admin/companies" className="admin-btn admin-btn-secondary admin-btn-sm" style={{ borderRadius: "6px" }}>
              View All <ArrowRight size={13} />
            </Link>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Workshop Name</th>
                  <th>Owner</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentCompanies.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: "center", padding: "36px", color: "var(--text-2)" }}>
                      No companies registered yet.
                    </td>
                  </tr>
                ) : (
                  recentCompanies.slice(0, 5).map((c) => (
                    <tr key={c._id}>
                      <td style={{ fontWeight: 600, color: "var(--text)" }}>
                        {c.workshopName}
                      </td>
                      <td>
                        <div style={{ fontSize: "12px", color: "var(--text-2)", fontWeight: 500 }}>{c.name}</div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)" }}>{c.email}</div>
                      </td>
                      <td>
                        <span className={`admin-pill ${c.accountStatus || "trial"}`}>
                          {c.accountStatus || "trial"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Subscriptions */}
        <div className="admin-card" style={{ marginBottom: 0 }}>
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Recent Transactions</h3>
              <p className="admin-card-subtitle">Latest SaaS purchases</p>
            </div>
            <Link to="/admin/companies" className="admin-btn admin-btn-secondary admin-btn-sm" style={{ borderRadius: "6px" }}>
              Manage <ArrowRight size={13} />
            </Link>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Plan</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentSubscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "36px", color: "var(--text-2)" }}>
                      No subscriptions recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentSubscriptions.slice(0, 5).map((s) => (
                    <tr key={s._id}>
                      <td>
                        <div style={{ fontWeight: 600, color: "var(--text)" }}>
                          {s.owner?.workshopName || "Workshop"}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)" }}>
                          {s.customerEmail}
                        </div>
                      </td>
                      <td style={{ fontSize: "12px" }}>
                        <span style={{ color: "var(--text-2)" }}>{s.seats} seats</span><br/>
                        <span style={{ color: "var(--text-2)", fontSize: "11px" }}>{s.durationMonths} mo</span>
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--success-ink)" }}>${s.totalAmount}</td>
                      <td>
                        <span className={`admin-pill ${s.status}`}>
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
