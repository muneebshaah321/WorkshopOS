import { useEffect, useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Shield,
  UserCheck,
  UserX,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Lock,
  ArrowRight,
} from "lucide-react";
import { useAdmin } from "./AdminContext";

export default function AdminManagementPage() {
  const { api, admin: currentAdmin } = useAdmin();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleTab, setRoleTab] = useState("all"); // "all" | "admins" | "eligible"
  const [toastMessage, setToastMessage] = useState("");
  const [actionModal, setActionModal] = useState(null); // { user, targetRole, action: "promote" | "revoke" }
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const isSuperAdmin = currentAdmin?.role === "superadmin";

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.get("/users", {
        params: {
          search: search.trim(),
          limit: 100,
        },
      });
      setUsers(res.data.users || []);
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const handleRoleChangeConfirm = async () => {
    if (!actionModal?.user) return;
    setActionLoading(true);
    setActionError("");

    try {
      const { user, targetRole } = actionModal;
      const res = await api.patch(`/users/${user._id}/role`, {
        role: targetRole,
      });

      showToast(res.data?.message || "User role updated successfully.");
      setActionModal(null);
      fetchUsers();
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to update user role.");
    } finally {
      setActionLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleTab === "admins") {
      return u.role === "admin" || u.role === "superadmin";
    }
    if (roleTab === "eligible") {
      return u.role !== "admin" && u.role !== "superadmin";
    }
    return true;
  });

  const totalSuperAdmins = users.filter((u) => u.role === "superadmin").length;
  const totalAdmins = users.filter((u) => u.role === "admin").length;
  const totalEligible = users.filter((u) => u.role !== "admin" && u.role !== "superadmin").length;

  if (!isSuperAdmin) {
    return (
      <div style={{ padding: "40px 20px", maxWidth: "600px", margin: "0 auto", textAlign: "center" }}>
        <div
          style={{
            width: "60px",
            height: "60px",
            borderRadius: "16px",
            background: "rgba(239,68,68,0.1)",
            color: "var(--danger-ink)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px auto",
          }}
        >
          <Lock size={30} />
        </div>
        <h2 style={{ fontSize: "20px", fontWeight: 700, color: "var(--text)", marginBottom: "8px" }}>
          Super Admin Access Required
        </h2>
        <p style={{ color: "var(--muted)", fontSize: "14px", lineHeight: "1.6" }}>
          Only the Super Admin has permission to access Admin Management and assign or revoke admin roles.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="admin-toolbar">
        <div>
          <h1
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "var(--text)",
              margin: 0,
              letterSpacing: "-0.01em",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <ShieldCheck size={20} color="var(--primary)" />
            Admin Management
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "14px", margin: "6px 0 0 0" }}>
            Promote eligible SaaS users to Admins so they can access the Admin Panel, or revoke existing admin privileges.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          className="admin-btn admin-btn-secondary"
          title="Refresh users"
          style={{ padding: "10px 16px", borderRadius: "10px", fontWeight: 600 }}
        >
          <RefreshCw size={16} className={loading ? "spin-animation" : ""} />
          Refresh
        </button>
      </div>

      {/* Toast */}
      {toastMessage && (
        <div
          style={{
            padding: "12px 18px",
            background: "rgba(16, 185, 129, 0.12)",
            border: "1px solid rgba(16, 185, 129, 0.25)",
            color: "var(--success-ink)",
            borderRadius: "8px",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "20px",
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div className="admin-card" style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase" }}>
            Super Admins
          </div>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--primary-ink)", marginTop: "4px" }}>
            {totalSuperAdmins}
          </div>
          <div style={{ fontSize: "12px", color: "var(--faint)", marginTop: "2px" }}>Full system control</div>
        </div>

        <div className="admin-card" style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase" }}>
            Promoted Admins
          </div>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--sky-ink)", marginTop: "4px" }}>
            {totalAdmins}
          </div>
          <div style={{ fontSize: "12px", color: "var(--faint)", marginTop: "2px" }}>Admin Panel access</div>
        </div>

        <div className="admin-card" style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase" }}>
            Eligible SaaS Users
          </div>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--success-ink)", marginTop: "4px" }}>
            {totalEligible}
          </div>
          <div style={{ fontSize: "12px", color: "var(--faint)", marginTop: "2px" }}>Can be promoted to Admin</div>
        </div>
      </div>

      {/* Controls & Filter Tabs */}
      <div className="admin-card" style={{ padding: "16px 20px", marginBottom: "20px" }}>
        <div className="admin-toolbar" style={{ margin: 0 }}>
          <div className="admin-search-box" style={{ maxWidth: "340px" }}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Search user name, email, workshop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={() => setRoleTab("all")}
              className={`admin-btn ${roleTab === "all" ? "admin-btn-primary" : "admin-btn-secondary"}`}
              style={{ fontSize: "12px", padding: "8px 14px", borderRadius: "8px" }}
            >
              All Users ({users.length})
            </button>

            <button
              onClick={() => setRoleTab("admins")}
              className={`admin-btn ${roleTab === "admins" ? "admin-btn-primary" : "admin-btn-secondary"}`}
              style={{ fontSize: "12px", padding: "8px 14px", borderRadius: "8px" }}
            >
              Admins Only ({totalAdmins + totalSuperAdmins})
            </button>

            <button
              onClick={() => setRoleTab("eligible")}
              className={`admin-btn ${roleTab === "eligible" ? "admin-btn-primary" : "admin-btn-secondary"}`}
              style={{ fontSize: "12px", padding: "8px 14px", borderRadius: "8px" }}
            >
              Eligible Users ({totalEligible})
            </button>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Workshop / Company</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Admin Privileges</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "40px", color: "var(--muted)" }}>
                    Loading users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "40px", color: "var(--muted)" }}>
                    No users found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = String(u._id) === String(currentAdmin?.id || currentAdmin?._id);
                  const isSuper = u.role === "superadmin";
                  const isAdmin = u.role === "admin";
                  const isEligible = !isSuper && !isAdmin;

                  return (
                    <tr key={u._id}>
                      <td>
                        <div style={{ fontWeight: 600, color: "var(--text)" }}>
                          {u.name} {isSelf && <span style={{ fontSize: "11px", color: "var(--primary-ink)" }}>(You)</span>}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--muted)" }}>{u.email}</div>
                        {u.phone && <div style={{ fontSize: "11px", color: "var(--faint)" }}>{u.phone}</div>}
                      </td>

                      <td>
                        <span
                          className="admin-pill"
                          style={{
                            background: isSuper
                              ? "rgba(17,120,111,0.12)"
                              : isAdmin
                              ? "rgba(14,165,233,0.12)"
                              : "var(--surface-3)",
                            color: isSuper ? "var(--primary-ink)" : isAdmin ? "var(--sky-ink)" : "var(--text-2)",
                            fontWeight: 700,
                            textTransform: "capitalize",
                          }}
                        >
                          {u.role === "superadmin" ? "Super Admin" : u.role}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontSize: "13px", color: "var(--text)" }}>
                          {u.workshopOwner?.workshopName || u.workshopName || "—"}
                        </div>
                      </td>

                      <td>
                        <span className={`admin-pill ${u.status === "active" ? "active" : "expired"}`}>
                          {u.status}
                        </span>
                      </td>

                      <td style={{ textAlign: "right" }}>
                        {isSuper ? (
                          <span
                            style={{
                              fontSize: "12px",
                              color: "var(--primary-ink)",
                              fontWeight: 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <Shield size={14} /> Full Access
                          </span>
                        ) : isAdmin ? (
                          <button
                            onClick={() =>
                              setActionModal({
                                user: u,
                                targetRole: u.workshopOwner ? "staff" : "owner",
                                action: "revoke",
                              })
                            }
                            className="admin-btn admin-btn-danger admin-btn-sm"
                            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                            title="Revoke Admin Access"
                          >
                            <UserX size={13} />
                            Revoke Admin
                          </button>
                        ) : isEligible ? (
                          <button
                            onClick={() =>
                              setActionModal({
                                user: u,
                                targetRole: "admin",
                                action: "promote",
                              })
                            }
                            className="admin-btn admin-btn-primary admin-btn-sm"
                            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                            title="Make this user an Admin"
                          >
                            <UserCheck size={13} />
                            Make Admin
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONFIRMATION MODAL */}
      {actionModal && (
        <div className="admin-modal-overlay" onClick={() => setActionModal(null)}>
          <div
            className="admin-modal"
            style={{ maxWidth: "480px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background:
                      actionModal.action === "promote"
                        ? "rgba(99,102,241,0.12)"
                        : "rgba(239,68,68,0.12)",
                    color: actionModal.action === "promote" ? "var(--primary-ink)" : "var(--danger-ink)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {actionModal.action === "promote" ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
                </div>
                <div>
                  <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)", margin: 0 }}>
                    {actionModal.action === "promote" ? "Make User an Admin" : "Revoke Admin Role"}
                  </h3>
                  <p style={{ fontSize: "12px", color: "var(--muted)", margin: "2px 0 0 0" }}>
                    {actionModal.user.name} ({actionModal.user.email})
                  </p>
                </div>
              </div>
            </div>

            {actionError && (
              <div
                style={{
                  padding: "10px 18px",
                  background: "rgba(239, 68, 68, 0.1)",
                  borderBottom: "1px solid rgba(239, 68, 68, 0.2)",
                  color: "var(--danger-ink)",
                  fontSize: "12px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <AlertCircle size={15} />
                <span>{actionError}</span>
              </div>
            )}

            <div className="admin-modal-body" style={{ fontSize: "13px", color: "var(--text-2)", lineHeight: "1.6" }}>
              {actionModal.action === "promote" ? (
                <>
                  <p style={{ margin: "0 0 12px 0" }}>
                    Are you sure you want to promote <strong>{actionModal.user.name}</strong> to an{" "}
                    <strong style={{ color: "var(--primary-ink)" }}>Admin</strong>?
                  </p>
                  <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <li>This user will immediately be able to log in at <code>/admin/login</code>.</li>
                    <li>They will use their existing email and password.</li>
                    <li>They will have access to the Admin Panel.</li>
                  </ul>
                </>
              ) : (
                <>
                  <p style={{ margin: "0 0 12px 0" }}>
                    Are you sure you want to revoke Admin privileges from{" "}
                    <strong>{actionModal.user.name}</strong>?
                  </p>
                  <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <li>Their role will revert to normal SaaS user (<code>{actionModal.targetRole}</code>).</li>
                    <li>They will no longer be able to log into <code>/admin/login</code>.</li>
                    <li>Any active admin session will be immediately invalidated.</li>
                  </ul>
                </>
              )}
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setActionModal(null)}
                disabled={actionLoading}
              >
                Cancel
              </button>

              <button
                type="button"
                className={`admin-btn ${
                  actionModal.action === "promote" ? "admin-btn-primary" : "admin-btn-danger"
                }`}
                onClick={handleRoleChangeConfirm}
                disabled={actionLoading}
              >
                {actionLoading
                  ? "Processing..."
                  : actionModal.action === "promote"
                  ? "Confirm & Make Admin"
                  : "Confirm & Revoke Admin"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
