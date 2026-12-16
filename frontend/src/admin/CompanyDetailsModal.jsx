import { useState, useEffect } from "react";
import {
  X,
  Building2,
  Users,
  ShieldCheck,
  Clock,
  Key,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Phone,
  Mail,
  Save,
  PlusCircle,
  Slash,
} from "lucide-react";
import { useAdmin } from "./AdminContext";

export default function CompanyDetailsModal({ companyId, onClose, onUpdated }) {
  const { api, admin } = useAdmin();
  const isSuper = admin?.role === "superadmin";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "subscription" | "users" | "usage"

  // Edit form state
  const [editForm, setEditForm] = useState({
    workshopName: "",
    name: "",
    email: "",
    phone: "",
    status: "active",
  });
  const [saving, setSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  // Subscription management state
  const [manualSeats, setManualSeats] = useState(1);
  const [manualMonths, setManualMonths] = useState(1);
  const [manualPrice, setManualPrice] = useState(10);
  const [trialHours, setTrialHours] = useState(24);
  const [subActionLoading, setSubActionLoading] = useState(false);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/companies/${companyId}`);
      setData(res.data);
      if (res.data?.company) {
        setEditForm({
          workshopName: res.data.company.workshopName || "",
          name: res.data.company.name || "",
          email: res.data.company.email || "",
          phone: res.data.company.phone || "",
          status: res.data.company.status || "active",
        });
      }
    } catch (err) {
      console.error("Failed to load company details:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (companyId) {
      fetchDetails();
    }
  }, [companyId]);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setSaving(true);
    setActionMessage("");
    try {
      const payload = { ...editForm };
      if (!isSuper) delete payload.status;
      await api.put(`/companies/${companyId}`, payload);
      setActionMessage("Company profile updated successfully!");
      if (onUpdated) onUpdated();
      fetchDetails();
    } catch (err) {
      setActionMessage(err.response?.data?.message || "Failed to save company profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSubscriptionAction = async (action, payload = {}) => {
    setSubActionLoading(true);
    setActionMessage("");
    try {
      const res = await api.put(`/companies/${companyId}/subscription`, {
        action,
        ...payload,
      });
      setActionMessage(res.data.message || "Subscription updated.");
      if (onUpdated) onUpdated();
      fetchDetails();
    } catch (err) {
      setActionMessage(err.response?.data?.message || "Action failed.");
    } finally {
      setSubActionLoading(false);
    }
  };

  if (!companyId) return null;

  const company = data?.company;
  const users = data?.users || [];
  const subscription = data?.subscription;
  const stats = data?.stats || {};

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" style={{ maxWidth: "760px" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="admin-modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "var(--primary-soft)",
                color: "var(--primary-ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Building2 size={20} />
            </div>

            <div>
              <h2 style={{ fontSize: "17px", fontWeight: 700, color: "var(--text)", margin: 0 }}>
                {loading ? "Loading company..." : company?.workshopName}
              </h2>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                <span className={`admin-pill ${company?.accountStatus || "trial"}`}>
                  {company?.accountStatus || "trial"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
                  Owner: {company?.name} ({company?.email})
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{ background: "none", border: "none", color: "var(--text-2)", cursor: "pointer", padding: "4px" }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Action Message Banner */}
        {actionMessage && (
          <div
            style={{
              padding: "10px 24px",
              background: "rgba(16, 185, 129, 0.1)",
              borderBottom: "1px solid rgba(16, 185, 129, 0.2)",
              color: "var(--success-ink)",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <CheckCircle2 size={15} />
            <span>{actionMessage}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="admin-tabs" style={{ padding: "0 24px" }}>
          <button
            className={`admin-tab ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Company Profile
          </button>
          {isSuper && (
          <button
            className={`admin-tab ${activeTab === "subscription" ? "active" : ""}`}
            onClick={() => setActiveTab("subscription")}
          >
            Subscription & Trial
          </button>
          )}
          <button
            className={`admin-tab ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            Users & Staff ({users.length})
          </button>
          <button
            className={`admin-tab ${activeTab === "usage" ? "active" : ""}`}
            onClick={() => setActiveTab("usage")}
          >
            Workshop Usage
          </button>
        </div>

        {/* Modal Body */}
        <div className="admin-modal-body">
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px", color: "var(--text-2)" }}>
              Loading company details...
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === "overview" && (
                <form onSubmit={handleSaveCompany} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                        Workshop / Company Name
                      </label>
                      <input
                        type="text"
                        className="admin-input"
                        value={editForm.workshopName}
                        onChange={(e) => setEditForm({ ...editForm, workshopName: e.target.value })}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                        Owner Full Name
                      </label>
                      <input
                        type="text"
                        className="admin-input"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                        Owner Email
                      </label>
                      <input
                        type="email"
                        className="admin-input"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                        Phone Number
                      </label>
                      <input
                        type="text"
                        className="admin-input"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        placeholder="+1 (555) 000-0000"
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                      Account Status
                    </label>
                    <select
                      className="admin-select"
                      style={{ width: "100%" }}
                      value={editForm.status}
                      disabled={!isSuper}
                      title={isSuper ? "" : "Only the Super Admin can enable or disable a company"}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    >
                      <option value="active">Active (Normal Access)</option>
                      <option value="inactive">Inactive (Disabled by Admin)</option>
                    </select>
                  </div>

                  <div style={{ background: "var(--surface-3)", padding: "14px 16px", borderRadius: "8px", border: "1px solid var(--border)", fontSize: "12px", color: "var(--text-2)" }}>
                    Registered on: <strong style={{ color: "var(--text)" }}>{new Date(company.createdAt).toLocaleString()}</strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                      <Save size={14} />
                      {saving ? "Saving Changes..." : "Save Company Info"}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: SUBSCRIPTION & TRIAL */}
              {activeTab === "subscription" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                  {/* Current Status Card */}
                  <div style={{ background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "10px", padding: "18px" }}>
                    <h4 style={{ margin: "0 0 12px 0", fontSize: "14px", fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <ShieldCheck size={16} color="var(--primary)" />
                      Current Entitlement
                    </h4>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px" }}>
                      <div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)", textTransform: "uppercase" }}>Status</div>
                        <div style={{ marginTop: "4px" }}>
                          <span className={`admin-pill ${company.accountStatus || "trial"}`}>
                            {company.accountStatus || "trial"}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)", textTransform: "uppercase" }}>Seats Allowed</div>
                        <div style={{ fontSize: "15px", fontWeight: 700, color: "var(--text)", marginTop: "2px" }}>
                          {subscription?.seats || 1} seat{subscription?.seats > 1 ? "s" : ""}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)", textTransform: "uppercase" }}>Expiry Date</div>
                        <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-2)", marginTop: "2px" }}>
                          {subscription?.expiryDate
                            ? new Date(subscription.expiryDate).toLocaleDateString()
                            : company.trialExpiresAt
                            ? new Date(company.trialExpiresAt).toLocaleString()
                            : "No expiry set"}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: "11px", color: "var(--text-2)", textTransform: "uppercase" }}>Total Billed</div>
                        <div style={{ fontSize: "15px", fontWeight: 700, color: "var(--success-ink)", marginTop: "2px" }}>
                          ${subscription?.totalAmount || 0}
                        </div>
                      </div>
                    </div>

                    {subscription?.activationCode && (
                      <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px solid var(--border)", fontSize: "12px" }}>
                        <span style={{ color: "var(--text-2)" }}>Latest Activation Code: </span>
                        <code style={{ background: "rgba(99, 102, 241, 0.1)", color: "var(--info-ink)", padding: "2px 6px", borderRadius: "4px" }}>
                          {subscription.activationCode}
                        </code>
                        <span style={{ marginLeft: "8px", color: subscription.codeUsed ? "var(--success-ink)" : "var(--warning-ink)" }}>
                          ({subscription.codeUsed ? "Redeemed" : "Unused / Pending"})
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Section A: Extend Trial */}
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "10px", padding: "18px" }}>
                    <h4 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <Clock size={16} color="var(--warning-ink)" />
                      Grant / Extend Temporary Trial Access
                    </h4>
                    <p style={{ fontSize: "12px", color: "var(--text-2)", margin: "0 0 14px 0" }}>
                      Add hours to this workshop's temporary access window.
                    </p>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        disabled={subActionLoading}
                        onClick={() => handleSubscriptionAction("extend_trial", { hours: 3 })}
                      >
                        +3 Hours (Standard)
                      </button>

                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        disabled={subActionLoading}
                        onClick={() => handleSubscriptionAction("extend_trial", { hours: 24 })}
                      >
                        +24 Hours (1 Day)
                      </button>

                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        disabled={subActionLoading}
                        onClick={() => handleSubscriptionAction("extend_trial", { hours: 168 })}
                      >
                        +7 Days
                      </button>

                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        disabled={subActionLoading}
                        onClick={() => handleSubscriptionAction("extend_trial", { hours: 720 })}
                      >
                        +30 Days
                      </button>
                    </div>
                  </div>

                  {/* Section B: Manually Activate Paid Subscription */}
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "10px", padding: "18px" }}>
                    <h4 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <PlusCircle size={16} color="var(--success-ink)" />
                      Manually Activate Paid Subscription
                    </h4>
                    <p style={{ fontSize: "12px", color: "var(--text-2)", margin: "0 0 14px 0" }}>
                      Directly grant this workshop a paid subscription without requiring self-service code redemption.
                    </p>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px", marginBottom: "14px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "11px", color: "var(--text-2)", marginBottom: "4px" }}>
                          Seats (Users)
                        </label>
                        <input
                          type="number"
                          className="admin-input"
                          min="1"
                          max="100"
                          value={manualSeats}
                          onChange={(e) => setManualSeats(Number(e.target.value))}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11px", color: "var(--text-2)", marginBottom: "4px" }}>
                          Duration (Months)
                        </label>
                        <select
                          className="admin-select"
                          style={{ width: "100%" }}
                          value={manualMonths}
                          onChange={(e) => setManualMonths(Number(e.target.value))}
                        >
                          <option value="1">1 Month</option>
                          <option value="3">3 Months</option>
                          <option value="6">6 Months</option>
                          <option value="12">12 Months (1 Year)</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11px", color: "var(--text-2)", marginBottom: "4px" }}>
                          Price / User / Month ($)
                        </label>
                        <input
                          type="number"
                          className="admin-input"
                          min="0"
                          value={manualPrice}
                          onChange={(e) => setManualPrice(Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13px", color: "var(--text)" }}>
                        Total Value: <strong style={{ color: "var(--success-ink)" }}>${manualSeats * manualMonths * manualPrice}</strong>
                      </span>

                      <button
                        type="button"
                        className="admin-btn admin-btn-primary"
                        disabled={subActionLoading}
                        onClick={() =>
                          handleSubscriptionAction("activate_subscription", {
                            seats: manualSeats,
                            durationMonths: manualMonths,
                            pricePerUser: manualPrice,
                          })
                        }
                      >
                        Activate Subscription
                      </button>
                    </div>
                  </div>

                  {/* Section C: Expire Access */}
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      disabled={subActionLoading}
                      onClick={() => {
                        if (window.confirm("Are you sure you want to expire access for this workshop immediately?")) {
                          handleSubscriptionAction("expire_access");
                        }
                      }}
                    >
                      <Slash size={14} />
                      Expire & Lock Access Now
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: USERS & STAFF */}
              {activeTab === "users" && (
                <div>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email & Phone</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "20px", color: "var(--text-2)" }}>
                            No users found.
                          </td>
                        </tr>
                      ) : (
                        users.map((u) => (
                          <tr key={u._id}>
                            <td style={{ fontWeight: 600, color: "var(--text)" }}>
                              {u.name}
                              {u.role === "owner" && (
                                <span style={{ marginLeft: "6px", fontSize: "10px", color: "var(--sky-ink)" }}>(Owner)</span>
                              )}
                            </td>
                            <td>
                              <div style={{ fontSize: "12px", color: "var(--text-2)" }}>{u.email}</div>
                              {u.phone && <div style={{ fontSize: "11px", color: "var(--text-2)" }}>{u.phone}</div>}
                            </td>
                            <td>
                              <span className={`admin-pill ${u.role}`}>
                                {u.role}
                              </span>
                            </td>
                            <td>
                              <span className={`admin-pill ${u.status === "active" ? "active" : "expired"}`}>
                                {u.status}
                              </span>
                            </td>
                            <td style={{ fontSize: "12px", color: "var(--text-2)" }}>
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 4: WORKSHOP USAGE */}
              {activeTab === "usage" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div style={{ background: "var(--surface-3)", padding: "18px", borderRadius: "10px", border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", textTransform: "uppercase" }}>Clients Managed</div>
                    <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", marginTop: "4px" }}>
                      {stats.clientCount || 0}
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-3)", padding: "18px", borderRadius: "10px", border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", textTransform: "uppercase" }}>Fleet Vehicles</div>
                    <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", marginTop: "4px" }}>
                      {stats.fleetCount || 0}
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-3)", padding: "18px", borderRadius: "10px", border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", textTransform: "uppercase" }}>Repair Jobs</div>
                    <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", marginTop: "4px" }}>
                      {stats.repairCount || 0}
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-3)", padding: "18px", borderRadius: "10px", border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", textTransform: "uppercase" }}>Invoices Issued</div>
                    <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", marginTop: "4px" }}>
                      {stats.invoiceCount || 0}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="admin-modal-footer">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
