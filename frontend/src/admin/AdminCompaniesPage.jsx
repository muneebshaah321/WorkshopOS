import { useEffect, useState } from "react";
import {
  Building2,
  Search,
  Filter,
  Users,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  Phone,
  Mail,
  Calendar,
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import CompanyDetailsModal from "./CompanyDetailsModal";

export default function AdminCompaniesPage() {
  const { api, refreshVersion } = useAdmin();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);

  const fetchCompanies = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        search: search.trim(),
        status: statusFilter,
        page,
        limit: 15,
      };
      const res = await api.get("/companies", { params });
      setCompanies(res.data.companies || []);
      setPagination(res.data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      console.error("Failed to load companies:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies(1);
  }, [search, statusFilter, refreshVersion]);

  return (
    <div>
      {/* Header */}
      <div className="admin-toolbar">
        <div>
          <h1 style={{ fontSize: "20px", fontWeight: 700, color: "var(--text)", margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: "10px" }}>
            <Building2 size={20} color="var(--primary)" />
            Companies Management
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "14px", margin: "6px 0 0 0" }}>
            View, inspect, and manage all registered workshop tenants, subscriptions, and staff.
          </p>
        </div>

        <button
          onClick={() => fetchCompanies(pagination.page)}
          className="admin-btn admin-btn-secondary"
          title="Refresh table"
          style={{ padding: "10px 16px", borderRadius: "10px", fontWeight: 600 }}
        >
          <RefreshCw size={16} className={loading ? "spin-animation" : ""} />
          Refresh
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="admin-card" style={{ padding: "20px", marginBottom: "24px" }}>
        <div className="admin-toolbar" style={{ margin: 0 }}>
          <div className="admin-search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search by company, owner, email, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Status Filter Tabs */}
          <div className="admin-filters">
            <span style={{ fontSize: "12px", color: "var(--text-2)", fontWeight: 600 }}>Filter:</span>
            <div style={{ display: "flex", gap: "6px", background: "var(--surface-3)", padding: "4px", borderRadius: "10px", border: "1px solid var(--border)" }}>
              {["all", "active", "trial", "expired"].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`admin-btn admin-btn-sm`}
                  onClick={() => setStatusFilter(st)}
                  style={{
                    textTransform: "capitalize",
                    background: statusFilter === st ? "var(--primary)" : "transparent",
                    color: statusFilter === st ? "#fff" : "var(--faint)",
                    border: "none",
                    borderRadius: "6px",
                    padding: "6px 12px",
                    fontWeight: statusFilter === st ? 700 : 500,
                    boxShadow: statusFilter === st ? "0 2px 8px rgba(79,70,229,0.35)" : "none",
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Companies Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Company / Workshop</th>
                <th>Owner & Contact</th>
                <th>Status</th>
                <th>Subscription / Expiry</th>
                <th>Users</th>
                <th>Registered</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "var(--text-2)" }}>
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "var(--text-2)" }}>
                    No companies match the current search / filter.
                  </td>
                </tr>
              ) : (
                companies.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: "var(--text)", fontSize: "14px" }}>
                        {c.workshopName}
                      </div>
                      <span style={{ fontSize: "11px", color: "var(--text-2)" }}>ID: {c._id.slice(-6)}</span>
                    </td>

                    <td>
                      <div style={{ fontWeight: 600, color: "var(--text-2)" }}>{c.name}</div>
                      <div style={{ fontSize: "12px", color: "var(--text-2)", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Mail size={11} color="var(--muted)" /> {c.email}
                      </div>
                      {c.phone && (
                        <div style={{ fontSize: "11px", color: "var(--text-2)", display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                          <Phone size={11} /> {c.phone}
                        </div>
                      )}
                    </td>

                    <td>
                      <span className={`admin-pill ${c.accountStatus || "trial"}`}>
                        {c.accountStatus || "trial"}
                      </span>
                    </td>

                    <td>
                      {c.subscription && c.subscription.status === "active" ? (
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--success-ink)", fontSize: "12px" }}>
                            Paid ({c.subscription.seats} seats)
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--text-2)" }}>
                            Expires: {new Date(c.subscription.expiryDate).toLocaleDateString()}
                          </div>
                        </div>
                      ) : c.trialExpiresAt ? (
                        <div>
                          <div style={{ fontSize: "12px", color: "var(--warning-ink)", fontWeight: 600 }}>
                            Trial Access
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--text-2)" }}>
                            Expires: {new Date(c.trialExpiresAt).toLocaleString()}
                          </div>
                        </div>
                      ) : (
                        <span style={{ fontSize: "12px", color: "var(--danger-ink)" }}>No access</span>
                      )}
                    </td>

                    <td>
                      <span
                        style={{
                          background: "rgba(0, 0, 0, 0.05)",
                          padding: "3px 8px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "var(--text)",
                        }}
                      >
                        {c.totalUsers || 1} user{c.totalUsers > 1 ? "s" : ""}
                      </span>
                    </td>

                    <td style={{ fontSize: "12px", color: "var(--text-2)" }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>

                    <td style={{ textAlign: "right" }}>
                      <button
                        onClick={() => setSelectedCompanyId(c._id)}
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                      >
                        <Eye size={13} />
                        View & Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div
            style={{
              padding: "14px 20px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "12px",
              color: "var(--text-2)",
            }}
          >
            <span>
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.pages}</strong> ({pagination.total} total companies)
            </span>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                className="admin-btn admin-btn-secondary admin-btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchCompanies(pagination.page - 1)}
              >
                Previous
              </button>

              <button
                className="admin-btn admin-btn-secondary admin-btn-sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchCompanies(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details Slide-Over / Modal */}
      {selectedCompanyId && (
        <CompanyDetailsModal
          companyId={selectedCompanyId}
          onClose={() => setSelectedCompanyId(null)}
          onUpdated={() => fetchCompanies(pagination.page)}
        />
      )}
    </div>
  );
}
