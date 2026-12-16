import { useEffect, useState } from "react";
import {
  Users,
  Search,
  Plus,
  Pencil,
  Trash2,
  Power,
  RefreshCw,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAdmin } from "./AdminContext";

// Modules a staff member / company admin can be given access to, and the
// admin-portal areas a company admin can be given.
const MODULES = [
  ["client", "Clients"],
  ["fleet", "Fleet"],
  ["manufacturer", "Manufacturers"],
  ["model", "Models"],
  ["product", "Products"],
  ["inventory", "Smart Inventory"],
  ["package", "Packages"],
  ["workorder", "Work Orders"],
  ["repair", "Repairing"],
  ["invoice", "Invoices"],
  ["employee", "Employees"],
];
const LEVELS = [
  ["none", "No access"],
  ["view", "View"],
  ["edit", "Edit"],
  ["admin", "Full (delete)"],
];
const SCOPES = [
  ["companies", "Company profile"],
  ["users", "Company staff"],
  ["activity", "Activity logs"],
];
const emptyPerms = () => MODULES.reduce((acc, [key]) => ({ ...acc, [key]: "none" }), {});

export default function AdminUsersPage() {
  const { api, admin: currentAdmin, triggerRefresh } = useAdmin();
  const isSuper = currentAdmin?.role === "superadmin";
  const [companies, setCompanies] = useState([]);

  // Super Admin picks the company staff/admins belong to.
  useEffect(() => {
    if (!isSuper) return;
    api
      .get("/companies", { params: { limit: 100 } })
      .then((res) => setCompanies(res.data?.companies || []))
      .catch(() => setCompanies([]));
  }, [isSuper, api]);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  // ---------------------------------------------------------
  // MODAL STATE
  // ---------------------------------------------------------

  const [modalMode, setModalMode] = useState(null);
  // "create" | "edit" | null

  const [editingUser, setEditingUser] = useState(null);

  const [formState, setFormState] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "staff",
    workshopName: "",
    workshopOwner: "",
    permissions: emptyPerms(),
    adminScopes: SCOPES.map(([k]) => k),
    status: "active",
  });

  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  // ---------------------------------------------------------
  // FETCH USERS
  // ---------------------------------------------------------

  const fetchUsers = async (page = 1) => {
    try {
      setLoading(true);

      const params = {
        search: search.trim(),
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 20,
      };

      const res = await api.get("/users", { params });

      // Backend may return an array directly or an object with a 'users' field.
      let fetchedUsers = [];
      if (Array.isArray(res.data)) {
        fetchedUsers = res.data;
      } else if (Array.isArray(res.data?.users)) {
        fetchedUsers = res.data.users;
      }

      setUsers(fetchedUsers);

      // Determine pagination information. If backend supplies it, use it; otherwise compute simple pagination.
      const paginationData = res.data?.pagination || {
        page,
        pages: Math.ceil((res.data?.total || fetchedUsers.length) / (params.limit || 20)),
        total: res.data?.total || fetchedUsers.length,
      };

      setPagination(paginationData);

      return {
        success: true,
        users: fetchedUsers,
        data: res.data,
      };
    } catch (err) {
      console.error("Failed to load users:", err);

      return {
        success: false,
        users: [],
        error: err,
      };
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------------------
  // INITIAL LOAD / FILTER CHANGE
  // ---------------------------------------------------------

  useEffect(() => {
    fetchUsers(1);
  }, [search, roleFilter, statusFilter]);

  // ---------------------------------------------------------
  // TOAST
  // ---------------------------------------------------------

  const showToast = (msg) => {
    setToastMessage(msg);

    setTimeout(() => {
      setToastMessage("");
    }, 4000);
  };

  // ---------------------------------------------------------
  // CREATE USER MODAL
  // ---------------------------------------------------------

  const handleOpenCreate = () => {
    setEditingUser(null);

    setFormState({
      name: "",
      email: "",
      phone: "",
      password: "",
      role: isSuper ? "owner" : "staff",
      workshopName: "",
      workshopOwner: "",
      permissions: emptyPerms(),
      adminScopes: SCOPES.map(([k]) => k),
      status: "active",
    });

    setModalError("");
    setModalMode("create");
  };

  // ---------------------------------------------------------
  // EDIT USER MODAL
  // ---------------------------------------------------------

  const handleOpenEdit = (u) => {
    setEditingUser(u);

    setFormState({
      name: u.name || "",
      email: u.email || "",
      phone: u.phone || "",
      password: "",
      role: u.role || "staff",
      workshopName: u.workshopName || "",
      workshopOwner: u.workshopOwner?._id || u.workshopOwner || "",
      permissions: { ...emptyPerms(), ...(u.permissions || {}) },
      adminScopes: Array.isArray(u.adminScopes) ? u.adminScopes : SCOPES.map(([k]) => k),
      status: u.status || "active",
    });

    setModalError("");
    setModalMode("edit");
  };

  // ---------------------------------------------------------
  // SAVE CREATE / EDIT
  // ---------------------------------------------------------

  const handleSaveModal = async (e) => {
    e.preventDefault();

    setModalSaving(true);
    setModalError("");

    try {
      // =====================================================
      // CREATE USER
      // =====================================================

      const needsCompany = ["staff", "admin"].includes(formState.role);
      if (needsCompany && isSuper && !formState.workshopOwner) {
        setModalError("Select the company this user belongs to.");
        setModalSaving(false);
        return;
      }
      const payload = { ...formState };
      if (!payload.password) delete payload.password;
      if (!isSuper) {
        delete payload.role;
        delete payload.workshopOwner;
        delete payload.adminScopes;
      }

      if (modalMode === "create") {
        const res = await api.post("/users", { ...payload, role: formState.role });

        
        /*
         * Different backends return created user in different
         * formats. We support the common formats here.
         */
        const createdUser =
          res.data?.user ||
          res.data?.data?.user ||
          res.data?.data ||
          null;

        // ---------------------------------------------------
        // Immediately add newly created user to table
        // ---------------------------------------------------

        if (createdUser && createdUser._id) {
          setUsers((prevUsers) => {
            /*
             * Prevent duplicate user in case API refresh also
             * returns the same user.
             */
            const alreadyExists = prevUsers.some(
              (u) => String(u._id) === String(createdUser._id)
            );

            if (alreadyExists) {
              return prevUsers;
            }

            return [createdUser, ...prevUsers];
          });

          setPagination((prev) => ({
            ...prev,
            total: Number(prev.total || 0) + 1,
          }));
        }

        showToast("User created successfully!");

        // Close modal
        setModalMode(null);

        // ---------------------------------------------------
        // Refresh actual database list
        // ---------------------------------------------------

        await fetchUsers(1);
        // Trigger a refresh for companies list if a new company (owner) was added
        triggerRefresh();
      }

      // =====================================================
      // EDIT USER
      // =====================================================

      else {
        const res = await api.put(
          `/users/${editingUser._id}`,
          payload
        );

        
        showToast("User updated successfully!");

        setModalMode(null);

        // Refresh current list
        await fetchUsers(pagination.page);
      }
    } catch (err) {
      console.error("Save user error:", err);

    setModalError(
      err.response?.data?.message ||
      err.response?.data?.error ||
      err.response?.data?.detail ||
      err.message ||
      "Operation failed."
    );
    } finally {
      setModalSaving(false);
    }
  };

  // ---------------------------------------------------------
  // TOGGLE STATUS
  // ---------------------------------------------------------

  const handleToggleStatus = async (user) => {
    try {
      const res = await api.patch(`/users/${user._id}/status`);

      showToast(res.data?.message || "Status updated.");

      await fetchUsers(pagination.page);
    } catch (err) {
      console.error("Status update error:", err);

      alert(
        err.response?.data?.message ||
        "Failed to change user status."
      );
    }
  };

  // ---------------------------------------------------------
  // DELETE USER
  // ---------------------------------------------------------

  const handleDeleteUser = async (user) => {
    const isOwner = user.role === "owner";

    const confirmText = isOwner
      ? `WARNING: This will permanently delete company owner "${user.name}" (${user.workshopName}) and revoke access for its staff. Continue?`
      : `Are you sure you want to permanently delete user "${user.name}"?`;

    if (!window.confirm(confirmText)) return;

    try {
      await api.delete(`/users/${user._id}`);

      showToast("User deleted successfully.");

      /*
       * If deleting the last user from a page, go back one page.
       */
      const currentPage = pagination.page;

      if (
        users.length === 1 &&
        currentPage > 1
      ) {
        await fetchUsers(currentPage - 1);
      } else {
        await fetchUsers(currentPage);
      }
    } catch (err) {
      console.error("Delete user error:", err);

      alert(
        err.response?.data?.message ||
        "Failed to delete user."
      );
    }
  };

  // ---------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------

  return (
    <div>
      {/* =====================================================
          HEADER
      ===================================================== */}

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
            <Users size={20} color="var(--primary)" />
            Platform Users
          </h1>

          <p
            style={{
              color: "var(--text-2)",
              fontSize: "14px",
              margin: "6px 0 0 0",
            }}
          >
            Create, view, edit, activate/deactivate, and manage
            users across all workshops and administration.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <button
            onClick={handleOpenCreate}
            className="admin-btn admin-btn-primary"
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              fontWeight: 600,
            }}
          >
            <Plus size={16} />
            Create User
          </button>

          <button
            onClick={() => fetchUsers(pagination.page)}
            className="admin-btn admin-btn-secondary"
            title="Refresh table"
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              fontWeight: 600,
            }}
          >
            <RefreshCw
              size={16}
              className={loading ? "spin-animation" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* =====================================================
          TOAST
      ===================================================== */}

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

      {/* =====================================================
          SEARCH & FILTERS
      ===================================================== */}

      <div
        className="admin-card"
        style={{
          padding: "20px",
          marginBottom: "24px",
        }}
      >
        <div
          className="admin-toolbar"
          style={{ margin: 0 }}
        >
          <div className="admin-search-box">
            <Search size={16} />

            <input
              type="text"
              placeholder="Search by name, email, workshop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="admin-filters">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "var(--text-2)",
                  fontWeight: 600,
                }}
              >
                Role:
              </span>

              <select
                className="admin-select"
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                }}
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value)
                }
              >
                <option value="all">All Roles</option>
                <option value="owner">
                  Company Owner
                </option>
                <option value="staff">Staff</option>
                <option value="superadmin">
                  Super Admin
                </option>
              </select>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "var(--text-2)",
                  fontWeight: 600,
                }}
              >
                Status:
              </span>

              <select
                className="admin-select"
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                }}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="all">
                  All Statuses
                </option>
                <option value="active">
                  Active
                </option>
                <option value="inactive">
                  Inactive
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================
          USERS TABLE
      ===================================================== */}

      <div className="admin-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Workshop / Company</th>
                <th>Status</th>
                <th>Joined</th>
                <th style={{ textAlign: "right" }}>
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "40px",
                      color: "var(--text-2)",
                    }}
                  >
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "40px",
                      color: "var(--text-2)",
                    }}
                  >
                    No users match the current search or
                    filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf =
                    String(u._id) ===
                    String(
                      currentAdmin?.id ||
                      currentAdmin?._id
                    );

                  return (
                    <tr key={u._id}>
                      {/* USER */}
                      <td>
                        <div
                          style={{
                            fontWeight: 600,
                            color: "var(--text)",
                          }}
                        >
                          {u.name}{" "}
                          {isSelf && (
                            <span
                              style={{
                                fontSize: "10px",
                                color: "var(--primary-ink)",
                              }}
                            >
                              (You)
                            </span>
                          )}
                        </div>

                        <div
                          style={{
                            fontSize: "12px",
                            color: "var(--text-2)",
                          }}
                        >
                          {u.email}
                        </div>

                        {u.phone && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "var(--text-2)",
                            }}
                          >
                            {u.phone}
                          </div>
                        )}
                      </td>

                      {/* ROLE */}
                      <td>
                        <span
                          className={`admin-pill ${u.role}`}
                        >
                          {u.role}
                        </span>
                      </td>

                      {/* WORKSHOP */}
                      <td>
                        <div
                          style={{
                            fontSize: "13px",
                            color: "var(--text)",
                          }}
                        >
                          {u.workshopOwner
                            ?.workshopName ||
                            u.workshopName ||
                            "—"}
                        </div>

                        {u.role === "staff" &&
                          u.workshopOwner && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "var(--text-2)",
                              }}
                            >
                              Owner:{" "}
                              {u.workshopOwner.name}
                            </div>
                          )}
                      </td>

                      {/* STATUS */}
                      <td>
                        <span
                          className={`admin-pill ${u.status === "active"
                            ? "active"
                            : "expired"
                            }`}
                        >
                          {u.status}
                        </span>
                      </td>

                      {/* JOINED */}
                      <td
                        style={{
                          fontSize: "12px",
                          color: "var(--text-2)",
                        }}
                      >
                        {u.createdAt
                          ? new Date(
                            u.createdAt
                          ).toLocaleDateString()
                          : "—"}
                      </td>

                      {/* ACTIONS */}
                      <td
                        style={{
                          textAlign: "right",
                        }}
                      >
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          {/* EDIT */}
                          <button
                            onClick={() =>
                              handleOpenEdit(u)
                            }
                            className="admin-btn admin-btn-secondary admin-btn-sm"
                            title="Edit user"
                          >
                            <Pencil size={12} />
                          </button>

                          {/* STATUS */}
                          {!isSelf && (
                            <button
                              onClick={() =>
                                handleToggleStatus(u)
                              }
                              className={`admin-btn admin-btn-sm ${u.status === "active"
                                ? "admin-btn-secondary"
                                : "admin-btn-primary"
                                }`}
                              title={
                                u.status === "active"
                                  ? "Deactivate user"
                                  : "Activate user"
                              }
                            >
                              <Power size={12} />
                            </button>
                          )}

                          {/* DELETE */}
                          {!isSelf && (
                            <button
                              onClick={() =>
                                handleDeleteUser(u)
                              }
                              className="admin-btn admin-btn-danger admin-btn-sm"
                              title="Delete user"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ===================================================
            PAGINATION
        =================================================== */}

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
              Showing page{" "}
              <strong>{pagination.page}</strong>{" "}
              of{" "}
              <strong>{pagination.pages}</strong>{" "}
              ({pagination.total} total users)
            </span>

            <div
              style={{
                display: "flex",
                gap: "8px",
              }}
            >
              <button
                className="admin-btn admin-btn-secondary admin-btn-sm"
                disabled={pagination.page <= 1}
                onClick={() =>
                  fetchUsers(
                    pagination.page - 1
                  )
                }
              >
                Previous
              </button>

              <button
                className="admin-btn admin-btn-secondary admin-btn-sm"
                disabled={
                  pagination.page >=
                  pagination.pages
                }
                onClick={() =>
                  fetchUsers(
                    pagination.page + 1
                  )
                }
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================
          CREATE / EDIT USER MODAL
      ===================================================== */}

      {modalMode && (
        <div
          className="admin-modal-overlay"
          onClick={() => {
            if (!modalSaving) {
              setModalMode(null);
            }
          }}
        >
          <div
            className="admin-modal"
            style={{ maxWidth: "560px" }}
            onClick={(e) =>
              e.stopPropagation()
            }
          >
            {/* MODAL HEADER */}
            <div className="admin-modal-header">
              <h3
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  color: "var(--text)",
                  margin: 0,
                }}
              >
                {modalMode === "create"
                  ? "Create New Platform User"
                  : `Edit User: ${editingUser?.name}`}
              </h3>

              <button
                onClick={() => {
                  if (!modalSaving) {
                    setModalMode(null);
                  }
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-2)",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* ERROR */}
            {modalError && (
              <div
                style={{
                  padding: "10px 24px",
                  background:
                    "rgba(239, 68, 68, 0.1)",
                  borderBottom:
                    "1px solid rgba(239, 68, 68, 0.2)",
                  color: "var(--danger-ink)",
                  fontSize: "12px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <AlertCircle size={15} />
                <span>{modalError}</span>
              </div>
            )}

            {/* FORM */}
            <form onSubmit={handleSaveModal}>
              <div
                className="admin-modal-body"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                }}
              >
                {/* NAME */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "var(--text-2)",
                      marginBottom: "6px",
                    }}
                  >
                    Full Name
                  </label>

                  <input
                    type="text"
                    className="admin-input"
                    value={formState.name}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        name: e.target.value,
                      })
                    }
                    required
                  />
                </div>

                {/* EMAIL + PHONE */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "1fr 1fr",
                    gap: "14px",
                  }}
                >
                  {/* EMAIL */}
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--text-2)",
                        marginBottom: "6px",
                      }}
                    >
                      Email Address
                    </label>

                    <input
                      type="email"
                      className="admin-input"
                      value={formState.email}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          email:
                            e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  {/* PHONE */}
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--text-2)",
                        marginBottom: "6px",
                      }}
                    >
                      Phone
                    </label>

                    <input
                      type="text"
                      className="admin-input"
                      value={formState.phone}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          phone:
                            e.target.value,
                        })
                      }
                      placeholder="+1 (555) 000-0000"
                    />
                  </div>
                </div>

                {/* PASSWORD */}
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "var(--text-2)",
                      marginBottom: "6px",
                    }}
                  >
                    {modalMode === "create"
                      ? "Password"
                      : "Reset Password (leave empty to keep current)"}
                  </label>

                  <input
                    type="password"
                    className="admin-input"
                    value={formState.password}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        password:
                          e.target.value,
                      })
                    }
                    placeholder={
                      modalMode === "create"
                        ? "Minimum 6 characters"
                        : "New password if changing"
                    }
                    required={
                      modalMode === "create"
                    }
                  />
                </div>

                {/* ROLE + STATUS */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "1fr 1fr",
                    gap: "14px",
                  }}
                >
                  {/* ROLE */}
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--text-2)",
                        marginBottom: "6px",
                      }}
                    >
                      Role
                    </label>

                    <select
                      className="admin-select"
                      style={{
                        width: "100%",
                      }}
                      value={formState.role}
                      disabled={!isSuper || modalMode === "edit" && editingUser?._id === currentAdmin?.id}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          role: e.target.value,
                        })
                      }
                    >
                      {isSuper ? (
                        <>
                          <option value="owner">Company Owner (Workshop)</option>
                          <option value="staff">Staff (assigned to a company)</option>
                          <option value="admin">Company Admin (portal access)</option>
                          <option value="superadmin">Super Admin</option>
                        </>
                      ) : (
                        <option value="staff">Staff</option>
                      )}
                    </select>
                  </div>

                  {/* STATUS */}
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--text-2)",
                        marginBottom: "6px",
                      }}
                    >
                      Status
                    </label>

                    <select
                      className="admin-select"
                      style={{
                        width: "100%",
                      }}
                      value={formState.status}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          status:
                            e.target.value,
                        })
                      }
                    >
                      <option value="active">
                        Active
                      </option>

                      <option value="inactive">
                        Inactive
                      </option>
                    </select>
                  </div>
                </div>

                {/* WORKSHOP */}
                {formState.role === "owner" && (
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--text-2)",
                        marginBottom: "6px",
                      }}
                    >
                      Workshop / Company Name
                    </label>

                    <input
                      type="text"
                      className="admin-input"
                      value={
                        formState.workshopName
                      }
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          workshopName:
                            e.target.value,
                        })
                      }
                      placeholder="e.g. Acme Auto Repair"
                    />
                  </div>
                )}

                {/* COMPANY ASSIGNMENT (Super Admin) */}
                {isSuper && ["staff", "admin"].includes(formState.role) && (
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-2)", marginBottom: "6px" }}>
                      Company *
                    </label>
                    <select
                      className="admin-select"
                      style={{ width: "100%" }}
                      value={formState.workshopOwner}
                      onChange={(e) => setFormState({ ...formState, workshopOwner: e.target.value })}
                      required
                    >
                      <option value="">Select company…</option>
                      {companies.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.workshopName} — {c.email}
                        </option>
                      ))}
                    </select>
                    <p className="perm-hint">
                      This user can only ever see data from the selected company.
                    </p>
                  </div>
                )}

                {/* MODULE ACCESS */}
                {["staff", "admin"].includes(formState.role) && (
                  <div className="perm-box">
                    <div className="perm-box-head">
                      <strong>Module access</strong>
                      <span className="perm-quick">
                        <button type="button" onClick={() => setFormState({ ...formState, permissions: emptyPerms() })}>None</button>
                        <button type="button" onClick={() => setFormState({ ...formState, permissions: MODULES.reduce((a, [k]) => ({ ...a, [k]: "view" }), {}) })}>View all</button>
                        <button type="button" onClick={() => setFormState({ ...formState, permissions: MODULES.reduce((a, [k]) => ({ ...a, [k]: "edit" }), {}) })}>Edit all</button>
                        <button type="button" onClick={() => setFormState({ ...formState, permissions: MODULES.reduce((a, [k]) => ({ ...a, [k]: "admin" }), {}) })}>Full</button>
                      </span>
                    </div>
                    <div className="perm-grid">
                      {MODULES.map(([key, label]) => (
                        <label key={key} className="perm-row">
                          <span>{label}</span>
                          <select
                            className="admin-select"
                            value={formState.permissions?.[key] || "none"}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                permissions: { ...formState.permissions, [key]: e.target.value },
                              })
                            }
                          >
                            {LEVELS.map(([value, text]) => (
                              <option key={value} value={value}>{text}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    <p className="perm-hint">
                      Enforced by the server on every request, not just hidden in the menu.
                    </p>
                  </div>
                )}

                {/* ADMIN PORTAL SCOPES */}
                {isSuper && formState.role === "admin" && (
                  <div className="perm-box">
                    <div className="perm-box-head"><strong>Admin portal access</strong></div>
                    <div className="perm-grid">
                      {SCOPES.map(([key, label]) => (
                        <label key={key} className="perm-row perm-check">
                          <input
                            type="checkbox"
                            checked={formState.adminScopes.includes(key)}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                adminScopes: e.target.checked
                                  ? [...formState.adminScopes, key]
                                  : formState.adminScopes.filter((x) => x !== key),
                              })
                            }
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* MODAL FOOTER */}
              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => {
                    if (!modalSaving) {
                      setModalMode(null);
                    }
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-btn admin-btn-primary"
                  disabled={modalSaving}
                >
                  {modalSaving
                    ? "Saving..."
                    : modalMode === "create"
                      ? "Create User"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}