import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { AdminProvider } from "./admin/AdminContext";
import { AppSidebar, AppTopbar } from "./ui/Shell";
import { ThemeToggle } from "./ThemeContext";
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminLoginPage = lazy(() => import("./admin/AdminLoginPage"));
const AdminDashboardPage = lazy(() => import("./admin/AdminDashboardPage"));
const AdminCompaniesPage = lazy(() => import("./admin/AdminCompaniesPage"));
const AdminUsersPage = lazy(() => import("./admin/AdminUsersPage"));
const AdminManagementPage = lazy(() => import("./admin/AdminManagementPage"));
const AdminActivityLogsPage = lazy(() => import("./admin/AdminActivityLogsPage"));
const InventoryPage = lazy(() => import("./inventory/InventoryPage"));

import {
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
  X,
  Pencil,
  AlertCircle,
  BarChart3,
  Package,
  Wrench,
  Clock3,
  FileText,
  Play,
  Square,
  Save,
  UserCog,
  ClipboardList,
  Receipt,
  Boxes,
  Shield,
  Eye,
  KeyRound,
  Filter,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  DollarSign,
  CreditCard,
  Trophy,
  Wallet,
  UserCheck,
  Check,
  Copy,
  Sparkles,
  Mail,
  RefreshCw,
  ArrowRight,
  PackagePlus,
  ClipboardCheck,
  ListChecks,
  Warehouse,
  Layers,
  FlaskConical,
  Download,
  Upload,
  FileSpreadsheet,
  Bell,
  LayoutGrid,
  ArrowUpRight,
  History,
  Phone,
  MapPin,
  PackageCheck,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import api from "./services/api";
import { toast as notify, confirmAction, Modal, Skeleton, SkeletonTable, SkeletonCards, EmptyState, useTableState, SortTh, Pager } from "./ui/kit";
import ClientFormPage, { ClientTabs } from "./clients/ClientFormPage";
import { COUNTRIES as GEO_COUNTRIES } from "./data/geoData";
import { AppointmentsPage, InspectionsPage, EstimatesPage, SuppliersPage, PurchasesPage, RemindersPage, TimeTrackingPage, ReportsPage, VehicleExitsPage } from "./NewModules";

const DEFAULT_INITIAL_USER = {
  _id: "usr_owner_1",
  name: "Alex Morgan",
  email: "owner@workshopos.com",
  role: "owner",
  phone: "+1 555-019-2834",
  company: {
    _id: "comp_1",
    name: "Apex Auto Care",
    workshopName: "Apex Auto Care & Diagnostics",
    status: "active",
    plan: "Pro",
  },
  permissions: {},
};

const initialUser = (() => {
  try {
    const stored = localStorage.getItem("workshop_user");
    if (stored) return JSON.parse(stored);
  } catch (_) {}
  return DEFAULT_INITIAL_USER;
})();

const TOKEN_KEY = "workshop_token";

/* =========================================================
   ACCESS CONTROL

   Every workshop has one "owner" account (full access to everything)
   and any number of "staff" accounts. Staff accounts are granted a
   permission level per module: none / view / edit / admin. This mirrors
   the levels enforced by the API, so the UI simply reflects what the
   server will actually allow.
========================================================= */

const PERMISSION_MODULES = [
  { key: "client", label: "Clients" },
  { key: "fleet", label: "Fleet" },
  { key: "product", label: "Products" },
  { key: "inventory", label: "Inventory" },
  { key: "repair", label: "Repairing" },
  { key: "employee", label: "Technicians" },
  { key: "invoice", label: "Invoices" },
  { key: "package", label: "Packages" },
  { key: "workorder", label: "Work Orders" },
  { key: "appointment", label: "Appointments" },
  { key: "inspection", label: "Inspections" },
  { key: "estimate", label: "Estimates" },
  { key: "supplier", label: "Suppliers" },
  { key: "purchase", label: "Purchases" },
  { key: "reminder", label: "Reminders" },
  { key: "timetracking", label: "Time Tracking" },
];

const PERMISSION_LEVEL_WEIGHT = {
  none: 0,
  view: 1,
  edit: 2,
  admin: 3,
};

const PERMISSION_LEVEL_LABELS = {
  none: "No access",
  view: "View",
  edit: "Edit",
  admin: "Admin",
};

function getPermission(user, moduleKey) {
  if (!user) return "none";

  // Owners (and legacy sessions saved before roles existed) get full access.
  if (!user.role || user.role === "owner") return "admin";

  return user.permissions?.[moduleKey] || "none";
}

function hasAtLeast(user, moduleKey, level) {
  return (
    PERMISSION_LEVEL_WEIGHT[getPermission(user, moduleKey)] >=
    PERMISSION_LEVEL_WEIGHT[level]
  );
}

function isOwner(user) {
  return !user?.role || user.role === "owner";
}

/* =========================================================
   ROUTE GUARD

   Wraps a page element and redirects to the dashboard if the current
   user doesn't have at least `level` access to `module`.
========================================================= */

function RequireAccess({ user, module, level = "view", children }) {
  if (!hasAtLeast(user, module, level)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

/* =========================================================
   AUTH
========================================================= */

function useAuth() {
  const [user, setUser] = useState(initialUser);
  const [access, setAccess] = useState(null);

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem("workshop_user", JSON.stringify(data.user));
    setUser(data.user);
    if (data.access) setAccess(data.access);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("workshop_user");
    setUser(null);
    setAccess(null);
  };

  return {
    user,
    access,
    setAccess,
    saveSession,
    logout,
  };
}

/* =========================================================
   COUNTDOWN HELPER — used by the trial sticky banner and the
   dashboard subscription card. Purely cosmetic; the server is always
   the source of truth for whether access is actually still valid.
========================================================= */
function formatCountdown(msRemaining) {
  if (msRemaining <= 0) return "0 minutes";

  const totalMinutes = Math.floor(msRemaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return `${hours} hour${hours === 1 ? "" : "s"} ${minutes} minute${minutes === 1 ? "" : "s"}`;
  }

  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/* =========================================================
   PROTECTED ROUTE
========================================================= */

function Protected({ user, children }) {
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

/* =========================================================
   AUTH PAGE
========================================================= */

const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthPage({ mode, onSuccess }) {
  const navigate = useNavigate();
  const [isForgot, setIsForgot] = useState(false);
  const isSignup = mode === "signup" && !isForgot;

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [forgotForm, setForgotForm] = useState({
    email: "",
    otp: "",
    password: "",
    confirmPassword: "",
  });
  const [forgotStep, setForgotStep] = useState("email"); // "email" | "otp"

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [signupStep, setSignupStep] = useState("details"); // "details" | "otp"
  const [signupOtp, setSignupOtp] = useState("");

  const validateSignup = () => {
    const errors = {};

    if (!form.name.trim()) errors.name = "Name is required.";

    if (!form.email.trim()) {
      errors.email = "Email is required.";
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = "Please enter a valid email address.";
    }

    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
    } else if (!STRONG_PASSWORD_REGEX.test(form.password)) {
      errors.password =
        "Password needs an uppercase letter, a lowercase letter, a number, and a special character.";
    }

    if (!form.confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    return errors;
  };

  const submit = async (e) => {
    e.preventDefault();

    setError("");
    setInfo("");
    setFieldErrors({});

    // ---------------- FORGOT PASSWORD FLOW ----------------
    if (isForgot) {
      if (forgotStep === "email") {
        const cleanEmail = forgotForm.email.trim();
        if (!cleanEmail) {
          setError("Please enter your email address.");
          return;
        }
        if (!EMAIL_REGEX.test(cleanEmail)) {
          setError("Please enter a valid email address.");
          return;
        }

        setLoading(true);
        try {
          const { data } = await api.post("/auth/forgot-password/send-code", {
            email: cleanEmail,
          });
          setForgotStep("otp");
          setInfo(data.message || "We've emailed you a 6-digit verification code.");
        } catch (err) {
          setError(err.response?.data?.message || "Failed to send reset code. Please try again.");
        } finally {
          setLoading(false);
        }
        return;
      }

      if (forgotStep === "otp") {
        const cleanEmail = forgotForm.email.trim();
        const cleanOtp = forgotForm.otp.trim();

        if (!cleanOtp) {
          setError("Please enter the 6-digit verification code sent to your email.");
          return;
        }
        if (!forgotForm.password) {
          setError("New password is required.");
          return;
        }
        if (forgotForm.password.length < 8) {
          setError("Password must be at least 8 characters long.");
          return;
        }
        if (!STRONG_PASSWORD_REGEX.test(forgotForm.password)) {
          setError("Password needs an uppercase letter, a lowercase letter, a number, and a special character.");
          return;
        }
        if (forgotForm.password !== forgotForm.confirmPassword) {
          setError("Passwords do not match.");
          return;
        }

        setLoading(true);
        try {
          const confirmRes = await api.post("/auth/forgot-password/confirm-code", {
            email: cleanEmail,
            code: cleanOtp,
          });

          const resetRes = await api.post("/auth/forgot-password/reset", {
            email: cleanEmail,
            password: forgotForm.password,
            confirmPassword: forgotForm.confirmPassword,
            verificationToken: confirmRes.data.verificationToken,
          });

          onSuccess(resetRes.data);
          navigate("/dashboard");
        } catch (err) {
          setError(err.response?.data?.message || "Failed to reset password. Please try again.");
        } finally {
          setLoading(false);
        }
        return;
      }
    }

    // ---------------- SIGNUP FLOW ----------------
    if (isSignup) {
      const errors = validateSignup();
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setError(Object.values(errors)[0]);
        return;
      }

      setLoading(true);

      try {
        if (signupStep === "details") {
          const { data } = await api.post("/auth/signup/send-code", { email: form.email });
          setSignupStep("otp");
          setInfo(data.message || "We've emailed you a verification code to finish creating your account.");
          return;
        }

        if (signupStep === "otp") {
          if (!signupOtp.trim()) {
            setError("Please enter the 6-digit verification code from your email.");
            return;
          }

          const verifyRes = await api.post("/auth/signup/confirm-code", {
            email: form.email,
            code: signupOtp.trim(),
          });

          const signupRes = await api.post("/auth/signup", {
            name: form.name,
            email: form.email,
            password: form.password,
            confirmPassword: form.confirmPassword,
            verificationToken: verifyRes.data.verificationToken,
          });

          onSuccess(signupRes.data);
          navigate("/dashboard");
          return;
        }
      } catch (err) {
        if (err.response?.data?.field) {
          setFieldErrors({ [err.response.data.field]: err.response.data.message });
        }
        setError(
          err.response?.data?.message ||
          "Something went wrong. Please try again."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // ---------------- LOGIN FLOW ----------------
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", {
        email: form.email,
        password: form.password,
      });

      onSuccess(data);
      navigate("/dashboard");
    } catch (err) {
      if (err.response?.data?.field) {
        setFieldErrors({ [err.response.data.field]: err.response.data.message });
      }
      setError(
        err.response?.data?.message ||
        "Invalid email or password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="brand brand-light brand-clickable" onClick={() => navigate("/")}>
          <div className="brand-mark">
            <Truck size={22} />
          </div>

          <span>WorkshopOS</span>
        </div>

        <div className="auth-copy">
          <span className="eyebrow">WORKSHOP MANAGEMENT</span>

          <h1>
            Run your workshop from one powerful workspace.
          </h1>

          <p>
            Manage clients, vehicles, manufacturers, products and
            services with a clean SaaS workflow designed for modern
            workshops.
          </p>

          <div className="feature-list">
            <div>
              <CheckCircle2 size={18} />
              3 hours of free temporary access
            </div>

            <div>
              <CheckCircle2 size={18} />
              One simple per-user, per-month subscription
            </div>

            <div>
              <CheckCircle2 size={18} />
              Secure JWT authentication
            </div>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-theme-toggle"><ThemeToggle /></div>
        <div className="auth-card">
          <div className="mobile-brand brand-clickable" onClick={() => navigate("/")}>
            <div className="brand-mark">
              <Truck size={20} />
            </div>

            <span>WorkshopOS</span>
          </div>

          <div className="auth-heading">
            <span className="eyebrow">
              {isForgot
                ? "PASSWORD RECOVERY"
                : isSignup
                  ? "GET STARTED"
                  : "WELCOME BACK"}
            </span>

            <h2>
              {isForgot
                ? "Reset your password"
                : isSignup
                  ? "Create your workshop account"
                  : "Sign in to your workspace"}
            </h2>

            <p>
              {isForgot
                ? "Verify your email with a code to set a new password."
                : isSignup
                  ? "Set up your SaaS workspace in less than a minute."
                  : "Enter your credentials to continue."}
            </p>
          </div>

          {error && (
            <div className="alert error">
              <AlertCircle size={17} />
              {error}
            </div>
          )}

          {info && (
            <div className="alert success">
              <CheckCircle2 size={17} />
              {info}
            </div>
          )}

          {isForgot ? (
            <form onSubmit={submit} className="form-stack">
              {forgotStep === "email" ? (
                <>
                  <Field
                    label="Email address"
                    type="email"
                    value={forgotForm.email}
                    onChange={(v) =>
                      setForgotForm({ ...forgotForm, email: v })
                    }
                    placeholder="you@example.com"
                  />

                  <button className="primary-btn full" disabled={loading}>
                    {loading ? "Sending code..." : "Send reset code"}
                  </button>
                </>
              ) : (
                <>
                  <Field
                    label="Email verification code"
                    value={forgotForm.otp}
                    onChange={(v) =>
                      setForgotForm({ ...forgotForm, otp: v })
                    }
                    placeholder="6-digit code from Gmail"
                  />

                  <Field
                    label="New Password"
                    type="password"
                    value={forgotForm.password}
                    onChange={(v) =>
                      setForgotForm({ ...forgotForm, password: v })
                    }
                    placeholder="Minimum 8 characters"
                  />

                  <Field
                    label="Confirm New Password"
                    type="password"
                    value={forgotForm.confirmPassword}
                    onChange={(v) =>
                      setForgotForm({ ...forgotForm, confirmPassword: v })
                    }
                    placeholder="Re-enter your new password"
                  />

                  <p className="auth-hint">
                    Use at least 8 characters, with an uppercase letter, a lowercase letter,
                    a number, and a special character.
                  </p>

                  <button className="primary-btn full" disabled={loading}>
                    {loading ? "Resetting password..." : "Reset password & Sign in"}
                  </button>
                </>
              )}
            </form>
          ) : (
            <form onSubmit={submit} className="form-stack">
              {isSignup && (
                <Field
                  label="Name"
                  value={form.name}
                  onChange={(v) =>
                    setForm({
                      ...form,
                      name: v,
                    })
                  }
                  placeholder="e.g. Mazhar Mehmood"
                  error={fieldErrors.name}
                  disabled={signupStep === "otp"}
                />
              )}

              <Field
                label="Email"
                type="email"
                value={form.email}
                onChange={(v) =>
                  setForm({
                    ...form,
                    email: v,
                  })
                }
                placeholder="you@example.com"
                error={fieldErrors.email}
                disabled={isSignup && signupStep === "otp"}
              />

              {isSignup && signupStep === "otp" && (
                <Field
                  label="Email verification code"
                  value={signupOtp}
                  onChange={setSignupOtp}
                  placeholder="6-digit code from Gmail"
                  error={fieldErrors.otp}
                />
              )}

              <Field
                label="Password"
                type="password"
                value={form.password}
                onChange={(v) =>
                  setForm({
                    ...form,
                    password: v,
                  })
                }
                placeholder={isSignup ? "Minimum 8 characters" : "Your password"}
                error={fieldErrors.password}
                disabled={isSignup && signupStep === "otp"}
              />

              {!isSignup && (
                <div style={{ textAlign: "right", marginTop: "-6px", marginBottom: "4px" }}>
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--info-ink)",
                      fontSize: "12px",
                      cursor: "pointer",
                      padding: 0,
                      fontWeight: 600,
                    }}
                    onClick={() => {
                      setIsForgot(true);
                      setForgotStep("email");
                      setError("");
                      setInfo("");
                      setForgotForm({ ...forgotForm, email: form.email });
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {isSignup && (
                <Field
                  label="Confirm Password"
                  type="password"
                  value={form.confirmPassword}
                  onChange={(v) =>
                    setForm({
                      ...form,
                      confirmPassword: v,
                    })
                  }
                  placeholder="Re-enter your password"
                  error={fieldErrors.confirmPassword}
                  disabled={signupStep === "otp"}
                />
              )}

              {isSignup && (
                <p className="auth-hint">
                  Use at least 8 characters, with an uppercase letter, a lowercase letter,
                  a number, and a special character.
                </p>
              )}

              <button
                className="primary-btn full"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : isSignup
                    ? signupStep === "otp"
                      ? "Verify & Create Account"
                      : "Send verification code"
                    : "Sign in"}
              </button>
            </form>
          )}

          {isForgot ? (
            <div className="auth-switch">
              Remember your password?
              <button
                type="button"
                onClick={() => {
                  setIsForgot(false);
                  setError("");
                  setInfo("");
                }}
              >
                Sign in
              </button>
            </div>
          ) : (
            <div className="auth-switch">
              {isSignup
                ? "Already have an account?"
                : "Don't have an account?"}

              <button
                type="button"
                onClick={() => {
                  setError("");
                  setInfo("");
                  setSignupStep("details");
                  navigate(isSignup ? "/login" : "/signup");
                }}
              >
                {isSignup ? "Sign in" : "Create account"}
              </button>
            </div>
          )}

          <div className="auth-switch">
            Just want to see the subscription?
            <button onClick={() => navigate("/subscription")}>
              View subscription details
            </button>
          </div>

          <div className="auth-switch">
            <button onClick={() => navigate("/")}>
              ← Back to home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   AUTH FIELD
========================================================= */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  disabled = false,
  required = true,
}) {
  return (
    <label className={`field ${error ? "field-error" : ""}`}>
      <span>{label}</span>

      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        disabled={disabled}
      />

      {error && <small className="field-error-msg">{error}</small>}
    </label>
  );
}

/* =========================================================
   LANDING PAGE — "/"
   Public marketing front page. Purely presentational + navigation;
   does not touch dashboard functionality, modules, permissions, or
   business logic in any way.
========================================================= */

const LANDING_FEATURES = [
  { icon: Users, title: "Client Management", desc: "Keep every customer, contact and job history organized in one place." },
  { icon: Truck, title: "Fleet & Vehicles", desc: "Track every vehicle, manufacturer and model tied to your clients." },
  { icon: Wrench, title: "Repairs & Estimates", desc: "Create estimates, job cards and manage repairs from start to finish." },
  { icon: Receipt, title: "Invoices & Payments", desc: "Generate invoices and track payments without leaving the app." },
  { icon: BarChart3, title: "Live Dashboards", desc: "Understand revenue, repairs and performance at a glance." },
  { icon: ShieldCheck, title: "Team Permissions", desc: "Give staff exactly the access they need, module by module." },
];

function LandingPage({ user }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const goTo = (path) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <button className="brand landing-brand" onClick={() => goTo("/")}>
            <div className="brand-mark"><Truck size={20} /></div>
            <span>WorkshopOS</span>
          </button>

          <nav className={`landing-nav-links ${menuOpen ? "open" : ""}`}>
            <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
            <a href="#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>

            <div className="landing-nav-links-mobile-actions">
                <ThemeToggle />
              <button className="subscription-nav-btn full" onClick={() => goTo("/subscription")}>
                <CreditCard size={15} /> View Subscription
              </button>
              {user ? (
                <button className="primary-btn full" onClick={() => goTo("/dashboard")}>Go to Dashboard</button>
              ) : (
                <>
                  <button className="secondary-btn full" onClick={() => goTo("/login")}>Log In</button>
                  <button className="primary-btn full" onClick={() => goTo("/signup")}>Sign Up Free</button>
                </>
              )}
            </div>
          </nav>

          <div className="landing-nav-actions">
            <ThemeToggle />
            <button className="subscription-nav-btn" onClick={() => goTo("/subscription")}>
              <CreditCard size={15} /> View Subscription
            </button>
            {user ? (
              <button className="primary-btn" onClick={() => goTo("/dashboard")}>Go to Dashboard</button>
            ) : (
              <>
                <button className="ghost-btn" onClick={() => goTo("/login")}>Log In</button>
                <button className="primary-btn" onClick={() => goTo("/signup")}>Sign Up Free</button>
              </>
            )}
          </div>

          <button
            className="landing-nav-toggle"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow landing-eyebrow">
            <Sparkles size={13} /> WORKSHOP MANAGEMENT, SIMPLIFIED
          </span>

          <h1>Run your entire workshop from one clean workspace.</h1>

          <p>
            Clients, fleet, repairs, estimates, job cards, invoices and payments —
            all in a single, modern SaaS platform built for busy workshops.
          </p>

          <div className="landing-hero-actions">
            <button className="primary-btn landing-cta" onClick={() => goTo("/signup")}>
              Start Free Trial <ArrowRight size={16} />
            </button>
            <button className="secondary-btn landing-cta" onClick={() => goTo("/subscription")}>
              <CreditCard size={16} /> View Subscription
            </button>
          </div>

          <div className="landing-hero-trust">
            <div><CheckCircle2 size={16} /> 3-hour free trial, no card required</div>
            <div><CheckCircle2 size={16} /> One simple per-user, per-month price</div>
            <div><CheckCircle2 size={16} /> Secure email-verified activation</div>
          </div>
        </div>

        <div className="landing-hero-visual" aria-hidden="true">
          <div className="landing-hero-card landing-hero-card-main">
            <div className="landing-hero-card-header">
              <span>Dashboard Overview</span>
              <span className="tag">Live</span>
            </div>
            <div className="landing-hero-stat-grid">
              <div><span>Active Repairs</span><strong>24</strong></div>
              <div><span>Vehicles</span><strong>132</strong></div>
              <div><span>Revenue (Mo)</span><strong>$18,420</strong></div>
              <div><span>Clients</span><strong>76</strong></div>
            </div>
          </div>

          <div className="landing-hero-card landing-hero-card-float-1">
            <Wrench size={16} /> Repair #1042 closed
          </div>

          <div className="landing-hero-card landing-hero-card-float-2">
            <Receipt size={16} /> Invoice paid — $640
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-section-heading">
          <span className="eyebrow">FEATURES</span>
          <h2>Everything your workshop needs, built in</h2>
          <p>No plugins, no add-ons — every module works together out of the box.</p>
        </div>

        <div className="landing-feature-grid">
          {LANDING_FEATURES.map((f) => (
            <div className="landing-feature-card" key={f.title}>
              <div className="landing-feature-icon"><f.icon size={20} /></div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="landing-section landing-section-muted">
        <div className="landing-section-heading">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>Up and running in minutes</h2>
        </div>

        <div className="landing-steps">
          <div className="landing-step">
            <span className="landing-step-number">1</span>
            <h3>Create your account</h3>
            <p>Sign up and get 3 hours of free temporary access instantly — no card required.</p>
          </div>

          <div className="landing-step">
            <span className="landing-step-number">2</span>
            <h3>Set up your workshop</h3>
            <p>Add clients, vehicles, manufacturers, models and products in minutes.</p>
          </div>

          <div className="landing-step">
            <span className="landing-step-number">3</span>
            <h3>Subscribe &amp; scale</h3>
            <p>Choose your seats and duration, verify your email, and activate your subscription.</p>
          </div>
        </div>
      </section>

      <section id="pricing" className="landing-section landing-pricing-teaser">
        <div className="landing-pricing-teaser-inner">
          <div>
            <span className="eyebrow">PRICING</span>
            <h2>One simple subscription. No tiers.</h2>
            <p>Priced per user, per month — pick your seats and duration and you're set.</p>
          </div>

          <button className="primary-btn landing-cta" onClick={() => goTo("/subscription")}>
            View Subscription <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="brand landing-brand">
            <div className="brand-mark"><Truck size={18} /></div>
            <span>WorkshopOS</span>
          </div>

          <div className="landing-footer-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <button onClick={() => goTo("/subscription")}>Subscription</button>
            <button onClick={() => goTo("/login")}>Log In</button>
            <button onClick={() => goTo("/signup")}>Sign Up</button>
          </div>

          <span className="landing-footer-copy">
            © {new Date().getFullYear()} WorkshopOS. All rights reserved.
          </span>
        </div>
      </footer>
    </div>
  );
}

/* =========================================================
   APP
========================================================= */

function App() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [expiredMessage, setExpiredMessage] = useState("");

  useEffect(() => {
    const expire = () => auth.logout();
    window.addEventListener("auth-expired", expire);
    return () => window.removeEventListener("auth-expired", expire);
  }, []);

  useEffect(() => {
    const onAccessExpired = (e) => {
      auth.logout();
      setExpiredMessage(
        e.detail?.message ||
        "Your access has expired. Please activate a subscription to continue."
      );
      navigate("/subscription");
    };

    window.addEventListener("access-expired", onAccessExpired);
    return () => window.removeEventListener("access-expired", onAccessExpired);
  }, []);

  return (
    <Routes>
      <Route
        path="/"
        element={<LandingPage user={auth.user} />}
      />

      <Route
        path="/login"
        element={
          <AuthPage
            mode="login"
            onSuccess={auth.saveSession}
          />
        }
      />

      <Route
        path="/pricing"
        element={<Navigate to="/subscription" replace />}
      />

      <Route
        path="/subscription"
        element={
          <SubscriptionPage
            user={auth.user}
            expiredMessage={expiredMessage}
            onAuthSuccess={auth.saveSession}
          />
        }
      />

      <Route
        path="/activate"
        element={<ActivationPage user={auth.user} />}
      />

      <Route
        path="/signup"
        element={
          <AuthPage
            mode="signup"
            onSuccess={auth.saveSession}
          />
        }
      />

      {/* ── Super Admin Panel (completely isolated from workshop app) ── */}
      <Route
        path="/admin/*"
        element={
          <AdminProvider>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="login" element={<AdminLoginPage />} />
              <Route element={<AdminLayout />}>
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="admins" element={<AdminManagementPage />} />
                <Route path="companies" element={<AdminCompaniesPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="activity-logs" element={<AdminActivityLogsPage />} />
                <Route index element={<Navigate to="dashboard" replace />} />
              </Route>
              <Route path="*" element={<Navigate to="login" replace />} />
            </Routes>
            </Suspense>
          </AdminProvider>
        }
      />

      <Route
        element={
          <Protected user={auth.user}>
            <AppLayout
              user={auth.user}
              logout={auth.logout}
            />
          </Protected>
        }
      >
            <Route
              path="dashboard"
              element={<Dashboard user={auth.user} />}
            />

            <Route
              path="clients"
              element={
                <RequireAccess user={auth.user} module="client">
                  <ClientsPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="clients/new"
              element={
                <RequireAccess user={auth.user} module="client" level="edit">
                  <ClientFormPage />
                </RequireAccess>
              }
            />

            <Route
              path="clients/:id/edit"
              element={
                <RequireAccess user={auth.user} module="client" level="edit">
                  <ClientFormPage />
                </RequireAccess>
              }
            />

            <Route
              path="clients/dashboard"
              element={
                <RequireAccess user={auth.user} module="client">
                  <ClientDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="clients/:id/invoices"
              element={
                <RequireAccess user={auth.user} module="invoice">
                  <ClientInvoicesPage />
                </RequireAccess>
              }
            />

            <Route
              path="fleet"
              element={<Navigate to="/clients" replace />}
            />
            <Route
              path="fleet/*"
              element={<Navigate to="/clients" replace />}
            />

            {/* NEW PRODUCT ROUTE */}

            <Route
              path="products"
              element={
                <RequireAccess user={auth.user} module="product">
                  <ProductsPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="products/dashboard"
              element={
                <RequireAccess user={auth.user} module="product">
                  <ProductDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />

            {/* SMART INVENTORY ROUTE */}

            <Route
              path="inventory"
              element={
                <RequireAccess user={auth.user} module={hasAtLeast(auth.user, "inventory", "view") ? "inventory" : "product"}>
                  <Suspense fallback={<RouteFallback />}>
                    <InventoryPage user={auth.user} />
                  </Suspense>
                </RequireAccess>
              }
            />

            {/* PACKAGE ROUTES */}

            <Route
              path="packages"
              element={
                <RequireAccess user={auth.user} module="package">
                  <PackagesPage user={auth.user} />
                </RequireAccess>
              }
            />

            {/* WORK ORDER ROUTES */}

            <Route
              path="work-orders"
              element={
                <RequireAccess user={auth.user} module="workorder">
                  <WorkOrdersPage user={auth.user} />
                </RequireAccess>
              }
            />

            {/* Manual work-order creation was removed — WOs are generated from
                inspections/estimates. Old links redirect to the list. */}
            <Route path="work-orders/add" element={<Navigate to="/work-orders" replace />} />

            <Route
              path="work-orders/:id"
              element={
                <RequireAccess user={auth.user} module="workorder">
                  <WorkOrderFormPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="repairing"
              element={
                <RequireAccess user={auth.user} module="repair">
                  <RepairingPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/dashboard"
              element={
                <RequireAccess user={auth.user} module="repair">
                  <RepairingDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/add"
              element={
                <RequireAccess user={auth.user} module="repair" level="edit">
                  <RepairingCreatePage />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/add/estimate"
              element={
                <RequireAccess user={auth.user} module="repair" level="edit">
                  <RepairingEstimatePage />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/view"
              element={
                <RequireAccess user={auth.user} module="repair">
                  <RepairingPage viewOnly user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/:id/estimate"
              element={
                <RequireAccess user={auth.user} module="repair" level="edit">
                  <RepairingAlterEstimatePage />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/:id"
              element={
                <RequireAccess user={auth.user} module="repair">
                  <RepairingDetailPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/:id/jobcard"
              element={
                <RequireAccess user={auth.user} module="repair" level="edit">
                  <JobCardPage />
                </RequireAccess>
              }
            />

            <Route
              path="repairing/:id/invoice"
              element={
                <RequireAccess user={auth.user} module="invoice" level="edit">
                  <GenerateInvoicePage />
                </RequireAccess>
              }
            />

            <Route
              path="employees"
              element={
                <RequireAccess user={auth.user} module="employee">
                  <EmployeesPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="invoices"
              element={
                <RequireAccess user={auth.user} module="invoice">
                  <InvoicesPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="invoices/dashboard"
              element={
                <RequireAccess user={auth.user} module="invoice">
                  <InvoiceDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="invoices/:id"
              element={
                <RequireAccess user={auth.user} module="invoice">
                  <InvoiceDetailPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="billing"
              element={
                isOwner(auth.user) ? (
                  <BillingPage user={auth.user} />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />

            <Route
              path="users"
              element={
                isOwner(auth.user) ? (
                  <UsersPage />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />

            <Route
              path="fleet/dashboard"
              element={<Navigate to="/clients" replace />}
            />

            <Route
              path="employees/dashboard"
              element={
                <RequireAccess user={auth.user} module="employee">
                  <EmployeeDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />

            <Route
              path="work-orders/dashboard"
              element={
                <RequireAccess user={auth.user} module="workorder">
                  <WorkOrderDashboardPage user={auth.user} />
                </RequireAccess>
              }
            />


            <Route path="appointments" element={<RequireAccess user={auth.user} module="appointment"><AppointmentsPage user={auth.user} /></RequireAccess>} />
            <Route path="inspections" element={<RequireAccess user={auth.user} module="inspection"><InspectionsPage user={auth.user} /></RequireAccess>} />
            <Route path="estimates" element={<RequireAccess user={auth.user} module="estimate"><EstimatesPage user={auth.user} /></RequireAccess>} />
            <Route path="vehicle-exits" element={<RequireAccess user={auth.user} module="workorder"><VehicleExitsPage user={auth.user} /></RequireAccess>} />
            <Route path="suppliers" element={<RequireAccess user={auth.user} module="supplier"><SuppliersPage user={auth.user} /></RequireAccess>} />
            <Route path="purchases" element={<RequireAccess user={auth.user} module="purchase"><PurchasesPage user={auth.user} /></RequireAccess>} />
            <Route path="reminders" element={<RequireAccess user={auth.user} module="reminder"><RemindersPage user={auth.user} /></RequireAccess>} />
            <Route path="reports" element={<ReportsPage user={auth.user} />} />
            <Route path="time-tracking" element={<RequireAccess user={auth.user} module="timetracking"><TimeTrackingPage user={auth.user} /></RequireAccess>} />

            <Route
              path="testing"
              element={
                isOwner(auth.user) ? (
                  <TestingPage user={auth.user} />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />

            <Route
              path="*"
              element={
                <Navigate
                  to="/dashboard"
                  replace
                />
              }
            />

      </Route>
    </Routes>
  );
}

function RouteFallback() {
  return (
    <div className="page-content" role="status" aria-label="Loading">
      <Skeleton w="220px" h={22} />
      <div style={{ height: 14 }} />
      <SkeletonTable cols={5} rows={6} />
    </div>
  );
}

/* =========================================================
   APP LAYOUT
========================================================= */

function AppLayout({ user, logout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();

  const moduleSearchItems = [
    { label: "Dashboard", path: "/dashboard", description: "Workspace overview" },
    ...(hasAtLeast(user, "client", "view") ? [{ label: "Client Info", path: "/clients", description: "Customers, contact details and vehicles" }] : []),
    ...(hasAtLeast(user, "product", "view") ? [{ label: "Products", path: "/products", description: "Products and services" }] : []),
    ...(hasAtLeast(user, "inventory", "view") || hasAtLeast(user, "product", "view") ? [{ label: "Inventory", path: "/inventory", description: "Stock, alerts and movements" }] : []),
    ...(hasAtLeast(user, "package", "view") ? [{ label: "Packages", path: "/packages", description: "Fixed-price bundles" }] : []),
    ...(hasAtLeast(user, "repair", "view") ? [{ label: "Repairing", path: "/repairing", description: "Repair jobs and estimates" }] : []),
    ...(hasAtLeast(user, "workorder", "view") ? [{ label: "Work Orders", path: "/work-orders", description: "Work order tracking" }] : []),
    ...(hasAtLeast(user, "employee", "view") ? [{ label: "Technicians", path: "/employees", description: "Technicians and mechanic rates" }] : []),
    ...(hasAtLeast(user, "invoice", "view") ? [{ label: "Invoices", path: "/invoices", description: "Payments and invoice status" }] : []),
    ...(hasAtLeast(user, "appointment", "view") ? [{ label: "Appointments", path: "/appointments", description: "Service appointments" }] : []),
    ...(hasAtLeast(user, "inspection", "view") ? [{ label: "Inspections", path: "/inspections", description: "Vehicle inspections" }] : []),
    ...(hasAtLeast(user, "estimate", "view") ? [{ label: "Estimates", path: "/estimates", description: "Quotes and approvals" }] : []),
    ...(hasAtLeast(user, "workorder", "view") ? [{ label: "Vehicle Exit", path: "/vehicle-exits", description: "Delivery checklist & handover" }] : []),
    ...(hasAtLeast(user, "supplier", "view") ? [{ label: "Suppliers", path: "/suppliers", description: "Parts suppliers" }] : []),
    ...(hasAtLeast(user, "purchase", "view") ? [{ label: "Purchases", path: "/purchases", description: "Purchase orders" }] : []),
    ...(hasAtLeast(user, "reminder", "view") ? [{ label: "Reminders", path: "/reminders", description: "Service reminders" }] : []),
    ...(hasAtLeast(user, "timetracking", "view") ? [{ label: "Time Tracking", path: "/time-tracking", description: "Labour hours" }] : []),
    ...(isOwner(user) ? [{ label: "Billing", path: "/billing", description: "Subscription and seats" }, { label: "Users", path: "/users", description: "Staff and permissions" }] : []),
  ];

  const can = (module) => hasAtLeast(user, module, "view");
  const canSeeStock = can("inventory") || can("product");
  const roleLabel = isOwner(user) ? "Owner" : user.role === "admin" ? "Admin" : "Staff";
  const navGroups = [
    { title: "", items: [{ to: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={17} /> }] },
    {
      title: "Customers",
      items: [
        can("client") && { to: "/clients", label: "Client Info", icon: <Users size={17} /> },
      ],
    },
    {
      title: "Workshop",
      items: [
        can("appointment") && { to: "/appointments", label: "Appointments", icon: <CalendarDays size={17} /> },
        can("inspection") && { to: "/inspections", label: "Inspections", icon: <ClipboardList size={17} /> },
        can("estimate") && { to: "/estimates", label: "Estimates", icon: <FileText size={17} /> },
        can("repair") && { to: "/repairing/dashboard", label: "Job Cards", icon: <Wrench size={17} /> },
        can("workorder") && { to: "/work-orders/dashboard", label: "Work Orders", icon: <ClipboardCheck size={17} /> },
        can("workorder") && { to: "/vehicle-exits", label: "Vehicle Exit", icon: <CheckCircle2 size={17} /> },
        can("package") && { to: "/packages", label: "Packages (legacy)", icon: <PackagePlus size={17} /> },
        can("employee") && { to: "/employees", label: "Technicians", icon: <UserCog size={17} /> },
        can("timetracking") && { to: "/time-tracking", label: "Time Tracking", icon: <Clock3 size={17} /> },
      ],
    },
    {
      title: "Catalog",
      items: [
        can("product") && { to: "/products/dashboard", label: "Products", icon: <Package size={17} /> },
        canSeeStock && { to: "/inventory", label: "Inventory", icon: <Warehouse size={17} /> },
      ],
    },
    {
      title: "Purchasing",
      items: [
        can("supplier") && { to: "/suppliers", label: "Suppliers", icon: <Truck size={17} /> },
        can("purchase") && { to: "/purchases", label: "Purchases", icon: <PackagePlus size={17} /> },
      ],
    },
    {
      title: "Finance",
      items: [
        can("invoice") && { to: "/invoices/dashboard", label: "Invoices", icon: <Receipt size={17} /> },
        can("reminder") && { to: "/reminders", label: "Reminders", icon: <Bell size={17} /> },
        { to: "/reports", label: "Reports", icon: <BarChart3 size={17} /> },
      ],
    },
    {
      title: "Administration",
      items: [
        isOwner(user) && { to: "/billing", label: "Billing", icon: <CreditCard size={17} /> },
        isOwner(user) && { to: "/users", label: "Users", icon: <Shield size={17} /> },
        isOwner(user) && { to: "/testing", label: "Testing", icon: <FlaskConical size={17} /> },
      ],
    },
  ]
    .map((g) => ({ ...g, items: g.items.filter(Boolean) }))
    .filter((g) => g.items.length);

  return (
    <div className="app-shell">
      <AppSidebar
        groups={navGroups}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        roleLabel={roleLabel}
        onLogout={logout}
      />

      {mobileOpen && (
        <div
          className="backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <main className="main">
        <AppTopbar
          pathname={location.pathname}
          workspace={user.workshopName}
          onMenu={() => setMobileOpen(true)}
          searchItems={moduleSearchItems}
          canSeeStock={canSeeStock}
          user={user}
          roleLabel={roleLabel}
          onLogout={logout}
          canBilling={isOwner(user)}
        />

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

/* =========================================================
   NAV ITEM
========================================================= */

function NavItem({
  to,
  icon,
  label,
  onClick,
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `nav-item ${isActive ? "active" : ""}`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}

/* =========================================================
   CLIENTS (list, details, vehicle history)
========================================================= */

const SHOP_STATUS_TONES = {
  "In Shop": "sky",
  "In Service": "violet",
  "Ready for Pickup": "amber",
  "Checked Out": "slate",
};

function flowTone(status) {
  const s = String(status || "").toLowerCase();
  if (["approved", "paid", "completed", "passed"].includes(s)) return "green";
  if (["pending", "partial", "scheduled", "confirmed", "waiting", "ready for pickup"].includes(s)) return "amber";
  if (["declined", "unpaid", "cancelled", "canceled", "no-show", "failed", "overdue"].includes(s)) return "red";
  if (["in progress", "in service", "in shop"].includes(s)) return "blue";
  return "muted";
}

function seqRefLabel(item, prefix) {
  const seq = item?.sequence_number ?? item?.sequence ?? item?.sequenceNumber;
  const m = String(seq ?? "").match(/\d+/);
  return m ? `${prefix}-${String(m[0]).padStart(3, "0")}` : null;
}

function recordClientId(record) {
  return String(getId(record?.client) || record?.client_id || record?.clientId || "");
}

function recordVehicleId(record) {
  return String(getId(record?.fleet) || record?.fleet_id || record?.vehicleId || "");
}

function downloadClientsCsv(clients) {
  const rows = [["Name", "Email", "Phone", "City", "Country", "Vehicles", "Created"]];
  (clients || []).forEach((c) => {
    rows.push([
      c.name || "",
      c.email || "",
      c.phone || "",
      c.city || "",
      c.country || "",
      Array.isArray(c.vehicles) ? c.vehicles.length : 0,
      formatDate(c.createdAt || c.created_at || ""),
    ]);
  });
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ClientDetailsModal({
  client,
  invoices = [],
  appointments = [],
  inspections = [],
  estimates = [],
  workOrders = [],
  canEdit,
  onClose,
  onEdit,
  onVehicleHistory,
}) {
  const navigate = useNavigate();
  if (!client) return null;
  const cid = String(getId(client));
  const vehicles = Array.isArray(client.vehicles) ? client.vehicles : [];
  const clientInvoices = invoices.filter((inv) => recordClientId(inv) === cid);
  const clientAppointments = appointments.filter((a) => recordClientId(a) === cid);
  const clientInspections = inspections.filter((i) => recordClientId(i) === cid);
  const clientEstimates = estimates.filter((e) => recordClientId(e) === cid);
  const clientWorkOrders = workOrders.filter((w) => recordClientId(w) === cid);

  const outstanding = clientInvoices.reduce((sum, inv) => {
    const total = Number(inv.total_amount ?? inv.totalAmount ?? 0);
    const paid = Number(inv.paid_amount ?? 0);
    return sum + Math.max(total - paid, 0);
  }, 0);

  const go = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <Modal title={client.name || "Client"} subtitle="Client profile, vehicles and service activity" size="xl" onClose={onClose}>
      <div style={{ padding: "16px 18px" }}>
        <div className="detail-grid" style={{ marginBottom: 16 }}>
          <div className="detail-item"><span className="detail-label">Email</span><span className="detail-value">{client.email || "—"}</span></div>
          <div className="detail-item"><span className="detail-label">Phone</span><span className="detail-value">{client.phone || "—"}</span></div>
          <div className="detail-item"><span className="detail-label">Location</span><span className="detail-value">{[client.city, client.country].filter(Boolean).join(", ") || "—"}</span></div>
          <div className="detail-item"><span className="detail-label">Outstanding</span><span className="detail-value" style={{ color: outstanding > 0 ? "var(--warning-ink, #b45309)" : undefined }}>{money(outstanding)}</span></div>
        </div>

        {/* Vehicles */}
        <div className="cd-section">
          <h4 className="cd-section-title"><CarFront size={15} /> Vehicles ({vehicles.length})</h4>
          {vehicles.length === 0 ? (
            <p className="cd-empty">No vehicles on file yet — add one when editing this client.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Registration</th>
                    <th>Vehicle</th>
                    <th>Shop status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicles.map((v) => (
                    <tr key={getId(v)}>
                      <td><strong>{v.registrationNumber || v.plate || "—"}</strong></td>
                      <td>{[v.make, v.model, v.year].filter(Boolean).join(" ") || "—"}</td>
                      <td>
                        <span className={`tag tag-${SHOP_STATUS_TONES[v.shopStatus] || "muted"}`}>{v.shopStatus || "—"}</span>
                        {v.entryAt && <div className="cell-sub">In: {formatDate(v.entryAt)}</div>}
                        {v.exitAt && <div className="cell-sub">Out: {formatDate(v.exitAt)}</div>}
                      </td>
                      <td className="actions-col">
                        {onVehicleHistory && (
                          <button className="action-btn" onClick={() => onVehicleHistory(getId(v))} title="Full service history for this vehicle">
                            <History size={14} /> History
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inspections */}
        {clientInspections.length > 0 && (
          <div className="cd-section">
            <h4 className="cd-section-title"><ClipboardCheck size={15} /> Inspections ({clientInspections.length})</h4>
            <div className="cd-list">
              {clientInspections.slice(0, 5).map((ins) => (
                <div key={getId(ins)} className="cd-row">
                  <div className="cd-row-main">
                    <button className="link-btn" onClick={() => go(`/inspections?view=${getId(ins)}`)}>
                      {ins.inspectionNumber || seqRefLabel(ins, "INS") || "Inspection"} <ArrowUpRight size={12} />
                    </button>
                    <span className="cell-sub">{formatDate(ins.createdAt || ins.inspectedAt || ins.date)}</span>
                  </div>
                  <span className={`tag tag-${flowTone(ins.verdict)}`}>{ins.verdict || "Recorded"}</span>
                </div>
              ))}
              {clientInspections.length > 5 && (
                <button className="link-btn" onClick={() => go("/inspections")}>View all inspections <ArrowUpRight size={12} /></button>
              )}
            </div>
          </div>
        )}

        {/* Estimates */}
        {clientEstimates.length > 0 && (
          <div className="cd-section">
            <h4 className="cd-section-title"><FileText size={15} /> Estimates ({clientEstimates.length})</h4>
            <div className="cd-list">
              {clientEstimates.slice(0, 5).map((est) => (
                <div key={getId(est)} className="cd-row">
                  <div className="cd-row-main">
                    <button className="link-btn" onClick={() => go(`/estimates?focus=${getId(est)}`)}>
                      {est.estimateNumber || seqRefLabel(est, "EST") || "Estimate"} <ArrowUpRight size={12} />
                    </button>
                    <span className="cell-sub">{formatDate(est.createdAt)} · {money(Number(est.total ?? 0))}</span>
                  </div>
                  <span className={`tag tag-${flowTone(est.status)}`}>{est.status || "Draft"}</span>
                </div>
              ))}
              {clientEstimates.length > 5 && (
                <button className="link-btn" onClick={() => go("/estimates")}>View all estimates <ArrowUpRight size={12} /></button>
              )}
            </div>
          </div>
        )}

        {/* Work orders */}
        {clientWorkOrders.length > 0 && (
          <div className="cd-section">
            <h4 className="cd-section-title"><Wrench size={15} /> Work orders ({clientWorkOrders.length})</h4>
            <div className="cd-list">
              {clientWorkOrders.slice(0, 5).map((wo) => (
                <div key={getId(wo)} className="cd-row">
                  <div className="cd-row-main">
                    <button className="link-btn" onClick={() => go(`/work-orders/${getId(wo)}`)}>
                      {wo.orderNumber || wo.sequence_number || "Work order"} <ArrowUpRight size={12} />
                    </button>
                    <span className="cell-sub">
                      {Number(wo.total_price ?? wo.totalAmount ?? 0) ? money(Number(wo.total_price ?? wo.totalAmount)) : ""}
                    </span>
                  </div>
                  <span className={`tag tag-${flowTone(wo.status)}`}>{wo.status || "Draft"}</span>
                </div>
              ))}
              {clientWorkOrders.length > 5 && (
                <button className="link-btn" onClick={() => go("/work-orders")}>View all work orders <ArrowUpRight size={12} /></button>
              )}
            </div>
          </div>
        )}

        {/* Invoices */}
        {clientInvoices.length > 0 && (
          <div className="cd-section">
            <h4 className="cd-section-title"><Receipt size={15} /> Invoices ({clientInvoices.length})</h4>
            <div className="cd-list">
              {clientInvoices.slice(0, 5).map((inv) => (
                <div key={getId(inv)} className="cd-row">
                  <div className="cd-row-main">
                    <button className="link-btn" onClick={() => go(`/invoices/${getId(inv)}`)}>
                      {inv.invoice_number || "Invoice"} <ArrowUpRight size={12} />
                    </button>
                    <span className="cell-sub">
                      {formatDate(inv.issued_date || inv.createdAt)} · {money(Number(inv.total_amount ?? 0))}
                    </span>
                  </div>
                  <span className={`tag tag-${flowTone(inv.payment_status)}`}>{inv.payment_status || "—"}</span>
                </div>
              ))}
              {clientInvoices.length > 5 && (
                <button className="link-btn" onClick={() => go(`/clients/${cid}/invoices`)}>View all invoices <ArrowUpRight size={12} /></button>
              )}
            </div>
          </div>
        )}

        {/* Appointments */}
        {clientAppointments.length > 0 && (
          <div className="cd-section">
            <h4 className="cd-section-title"><CalendarDays size={15} /> Appointments ({clientAppointments.length})</h4>
            <div className="cd-list">
              {clientAppointments.slice(0, 5).map((apt) => (
                <div key={getId(apt)} className="cd-row">
                  <div className="cd-row-main">
                    <span className="cd-row-title">{apt.service || "Service appointment"}</span>
                    <span className="cell-sub">{formatDate(apt.scheduledAt || apt.date || apt.createdAt)}</span>
                  </div>
                  <span className={`tag tag-${flowTone(apt.status)}`}>{apt.status || "—"}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="cd-footer">
          {canEdit && (
            <button className="primary-btn" onClick={() => onEdit?.(client)}>
              <Pencil size={15} /> Edit client
            </button>
          )}
          <button className="secondary-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}

function VehicleHistoryModal({ vehicleId, onClose }) {
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const [fleetRes, aptRes, inspRes, estRes, woRes, invRes] = await Promise.all([
        api.get("/fleet").catch(() => ({})),
        api.get("/appointments").catch(() => ({})),
        api.get("/inspections").catch(() => ({})),
        api.get("/estimates").catch(() => ({})),
        api.get("/work-orders").catch(() => ({})),
        api.get("/invoices").catch(() => ({})),
      ]);
      if (!alive) return;
      const vehicles = unwrapList(fleetRes.data, ["fleet"]);
      const veh = vehicles.find((v) => String(getId(v)) === String(vehicleId)) || null;
      setVehicle(veh);
      const match = (x) => recordVehicleId(x) === String(vehicleId);
      const timeline = [];

      unwrapList(aptRes.data, ["appointments"]).filter(match).forEach((a) => {
        timeline.push({
          when: a.scheduledAt || a.date || a.createdAt || "",
          icon: <CalendarDays size={14} />,
          kind: "Appointment",
          title: a.service || a.title || "Service appointment",
          meta: [a.technician, a.durationMinutes ? `${a.durationMinutes} min` : ""].filter(Boolean).join(" • "),
          status: a.status || "",
          to: "/appointments",
        });
      });
      unwrapList(inspRes.data, ["inspections"]).filter(match).forEach((i) => {
        timeline.push({
          when: i.createdAt || i.inspectedAt || i.date || "",
          icon: <ClipboardCheck size={14} />,
          kind: "Inspection",
          title: i.inspectionNumber || seqRefLabel(i, "INS") || "Inspection",
          meta: i.verdict || "",
          status: i.verdict || i.status || "",
          to: `/inspections?view=${getId(i)}`,
        });
      });
      unwrapList(estRes.data, ["estimates"]).filter(match).forEach((e) => {
        const total = Number(e.total ?? e.totalAmount ?? e.total_price ?? 0);
        timeline.push({
          when: e.createdAt || "",
          icon: <FileText size={14} />,
          kind: "Estimate",
          title: e.estimateNumber || seqRefLabel(e, "EST") || "Estimate",
          meta: total ? money(total) : "",
          status: e.status || "Draft",
          to: `/estimates?focus=${getId(e)}`,
        });
      });
      unwrapList(woRes.data, ["workOrders", "items"]).filter(match).forEach((w) => {
        const total = Number(w.total_price ?? w.totalAmount ?? 0);
        timeline.push({
          when: w.createdAt || w.date || "",
          icon: <Wrench size={14} />,
          kind: "Work order",
          title: w.orderNumber || w.sequence_number || "Work order",
          meta: total ? money(total) : "",
          status: w.status || "Draft",
          to: `/work-orders/${getId(w)}`,
        });
      });
      unwrapList(invRes.data, ["invoices"]).filter(match).forEach((inv) => {
        timeline.push({
          when: inv.issued_date || inv.createdAt || "",
          icon: <Receipt size={14} />,
          kind: "Invoice",
          title: inv.invoice_number || "Invoice",
          meta: money(Number(inv.total_amount ?? 0)),
          status: inv.payment_status || "",
          to: `/invoices/${getId(inv)}`,
        });
      });

      timeline.sort((a, b) => (Date.parse(b.when) || 0) - (Date.parse(a.when) || 0));
      setRows(timeline);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [vehicleId]);

  return (
    <Modal
      title={vehicle ? vehicle.registrationNumber || "Vehicle history" : "Vehicle history"}
      subtitle={
        vehicle
          ? [[vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(" "), vehicle.clientName].filter(Boolean).join(" — ")
          : "Complete service history"
      }
      size="lg"
      onClose={onClose}
    >
      <div style={{ padding: "16px 18px" }}>
        {vehicle && (
          <div className="vh-status">
            <span className={`tag tag-${SHOP_STATUS_TONES[vehicle.shopStatus] || "muted"}`}>{vehicle.shopStatus || "No shop status"}</span>
            {vehicle.entryAt && <span className="cell-sub">Entered shop: {formatDate(vehicle.entryAt)}</span>}
            {vehicle.exitAt && <span className="cell-sub">Exited: {formatDate(vehicle.exitAt)}</span>}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner" /> Loading vehicle history...
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<CarFront size={20} />}
            title="No history yet"
            text="Appointments, inspections, estimates, work orders and invoices for this vehicle will appear here as they happen."
          />
        ) : (
          <div className="vh-list">
            {rows.map((r, idx) => (
              <button key={idx} className="vh-row" onClick={() => { onClose(); navigate(r.to); }} title={`Open ${r.kind.toLowerCase()}`}>
                <span className="vh-icon">{r.icon}</span>
                <span className="vh-main">
                  <span className="vh-title-row">
                    <span className="vh-kind">{r.kind}</span>
                    <span className="vh-title">{r.title}</span>
                    {r.status && <span className={`tag tag-${flowTone(r.status)}`}>{r.status}</span>}
                  </span>
                  {r.meta && <span className="vh-meta">{r.meta}</span>}
                </span>
                <span className="vh-when">{formatDate(r.when)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

function ClientInvoicesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const [cRes, iRes] = await Promise.all([api.get("/clients"), api.get("/invoices")]);
        if (!alive) return;
        const clients = unwrapList(cRes.data, ["clients"]);
        setClient(clients.find((c) => String(getId(c)) === String(id)) || null);
        setInvoices(
          unwrapList(iRes.data, ["invoices"])
            .filter((inv) => recordClientId(inv) === String(id))
            .sort((a, b) => (Date.parse(b.issued_date || b.createdAt) || 0) - (Date.parse(a.issued_date || a.createdAt) || 0))
        );
      } catch {
        if (alive) setError("Failed to load invoices.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const totalBilled = invoices.reduce((s, inv) => s + Number(inv.total_amount ?? inv.totalAmount ?? 0), 0);
  const totalOutstanding = invoices.reduce((s, inv) => {
    const total = Number(inv.total_amount ?? inv.totalAmount ?? 0);
    const paid = Number(inv.paid_amount ?? 0);
    return s + Math.max(total - paid, 0);
  }, 0);

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">CLIENT ACCOUNT</span>
          <h2>{client ? client.name : "Client"} — Invoices</h2>
          <p>Billing history for this client's account.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/clients")}>
            <ChevronLeft size={16} /> All clients
          </button>
        </div>
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{invoices.length}</div>
          <div className="metric-label">Invoices</div>
          <div className="metric-note muted">All time</div>
        </div>
        <div className="metric-card metric-card--blue">
          <div className="metric-value">{money(totalBilled)}</div>
          <div className="metric-label">Total billed</div>
          <div className="metric-note muted">Across all invoices</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{money(totalOutstanding)}</div>
          <div className="metric-label">Outstanding</div>
          <div className="metric-note muted">Awaiting payment</div>
        </div>
      </div>

      <section className="panel table-panel">
        {error && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner" /> Loading invoices...
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState icon={<Receipt size={20} />} title="No invoices yet" text="Invoices generated for this client will appear here." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Issued</th>
                  <th>Due</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const total = Number(inv.total_amount ?? inv.totalAmount ?? 0);
                  const paid = Number(inv.paid_amount ?? 0);
                  return (
                    <tr key={getId(inv)} className="row-click" onClick={() => navigate(`/invoices/${getId(inv)}`)}>
                      <td><strong>{inv.invoice_number || "—"}</strong></td>
                      <td>{formatDate(inv.issued_date || inv.createdAt)}</td>
                      <td>{inv.dueDate ? formatDate(inv.dueDate) : "—"}</td>
                      <td>{money(total)}</td>
                      <td>{money(paid)}</td>
                      <td>
                        <span className={`tag tag-${flowTone(inv.payment_status)}`}>{inv.payment_status || "—"}</span>
                      </td>
                      <td className="actions-col">
                        <button className="action-btn" onClick={(e) => { e.stopPropagation(); navigate(`/invoices/${getId(inv)}`); }}>
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function ClientsPage({ user }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = hasAtLeast(user, "client", "edit");

  const [clients, setClients] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [estimates, setEstimates] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [detailsId, setDetailsId] = useState("");
  const [historyVehicleId, setHistoryVehicleId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [cRes, fRes, iRes, aRes, insRes, eRes, wRes] = await Promise.all([
        api.get("/clients"),
        api.get("/fleet").catch(() => ({ data: {} })),
        api.get("/invoices").catch(() => ({ data: {} })),
        api.get("/appointments").catch(() => ({ data: [] })),
        api.get("/inspections").catch(() => ({ data: [] })),
        api.get("/estimates").catch(() => ({ data: [] })),
        api.get("/work-orders").catch(() => ({ data: {} })),
      ]);
      setClients(unwrapList(cRes.data, ["clients"]));
      setFleet(unwrapList(fRes.data, ["fleet"]));
      setInvoices(unwrapList(iRes.data, ["invoices"]));
      setAppointments(unwrapList(aRes.data, ["appointments"]));
      setInspections(unwrapList(insRes.data, ["inspections"]));
      setEstimates(unwrapList(eRes.data, ["estimates"]));
      setWorkOrders(unwrapList(wRes.data, ["workOrders", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load clients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  /* Deep link: /clients?vehicle=<id> opens that vehicle's history modal */
  useEffect(() => {
    const v = searchParams.get("vehicle");
    if (v) setHistoryVehicleId(v);
  }, [searchParams]);

  const closeHistory = () => {
    setHistoryVehicleId("");
    if (searchParams.get("vehicle")) setSearchParams({}, { replace: true });
  };

  const vehiclesOf = (c) => (Array.isArray(c.vehicles) ? c.vehicles : []);
  const platesOf = (c) => vehiclesOf(c).map((v) => v.registrationNumber || v.plate).filter(Boolean);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return clients;
    return clients.filter((c) =>
      [c.name, c.email, c.phone, c.city, c.country, ...platesOf(c)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients, search]);

  const inShopNow = fleet.filter((v) => v.shopStatus === "In Shop" || v.shopStatus === "In Service").length;
  const outstanding = invoices.reduce((sum, inv) => {
    const total = Number(inv.total_amount ?? inv.totalAmount ?? 0);
    const paid = Number(inv.paid_amount ?? 0);
    return sum + Math.max(total - paid, 0);
  }, 0);

  const detailsClient = clients.find((c) => String(getId(c)) === String(detailsId)) || null;

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">WORKSHOP MANAGEMENT</span>
          <h2>
            Clients
            {!canEdit && <span className="tag tag-muted access-badge">View only</span>}
          </h2>
          <p>Client directory with vehicles, service history and account standing in one place.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => downloadClientsCsv(filtered)} title="Export the filtered client list">
            <Download size={17} /> Export CSV
          </button>
          {canEdit && (
            <button className="primary-btn" onClick={() => navigate("/clients/new")}>
              <Plus size={17} /> Add client
            </button>
          )}
        </div>
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{clients.length}</div>
          <div className="metric-label">Total Clients</div>
          <div className="metric-note muted">In your directory</div>
        </div>
        <div className="metric-card metric-card--violet">
          <div className="metric-value">{fleet.length}</div>
          <div className="metric-label">Vehicles on File</div>
          <div className="metric-note muted">Across all clients</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{inShopNow}</div>
          <div className="metric-label">In Workshop Now</div>
          <div className="metric-note muted">Checked in or in service</div>
        </div>
        <div className="metric-card metric-card--orange">
          <div className="metric-value">{money(outstanding)}</div>
          <div className="metric-label">Outstanding Balance</div>
          <div className="metric-note muted">Unpaid &amp; partial invoices</div>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, phone, city or plate..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={15} />
              </button>
            )}
          </div>
          <span className="result-count">
            {filtered.length} of {clients.length} {clients.length === 1 ? "client" : "clients"}
          </span>
        </div>

        {error && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner" /> Loading clients...
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users size={20} />}
            title={search ? "No matching clients" : "No clients yet"}
            text={search ? "Try a different search term." : "Add your first client to start booking appointments and tracking vehicles."}
            action={
              !search && canEdit ? (
                <button className="secondary-btn" onClick={() => navigate("/clients/new")}>
                  <Plus size={17} /> Add client
                </button>
              ) : null
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Contact</th>
                  <th>Vehicles</th>
                  <th>Location</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const plates = platesOf(c);
                  return (
                    <tr key={getId(c)} className="row-click" onClick={() => setDetailsId(getId(c))}>
                      <td>
                        <strong>{c.name || "—"}</strong>
                        {c.email && <div className="cell-sub">{c.email}</div>}
                      </td>
                      <td>{c.phone || "—"}</td>
                      <td>
                        {plates.length ? (
                          <>
                            <span>{plates.length}</span>
                            <div className="cell-sub">{plates.slice(0, 2).join(", ")}{plates.length > 2 ? ` +${plates.length - 2}` : ""}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>{[c.city, c.country].filter(Boolean).join(", ") || "—"}</td>
                      <td className="actions-col">
                        <div className="flex gap-1">
                          <button className="action-btn" onClick={(e) => { e.stopPropagation(); setDetailsId(getId(c)); }} title="View details & history">
                            <Eye size={14} /> View
                          </button>
                          {canEdit && (
                            <button className="action-btn" onClick={(e) => { e.stopPropagation(); navigate(`/clients/${getId(c)}/edit`); }} title="Edit client & vehicles">
                              <Pencil size={14} /> Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailsClient && (
        <ClientDetailsModal
          client={detailsClient}
          invoices={invoices}
          appointments={appointments}
          inspections={inspections}
          estimates={estimates}
          workOrders={workOrders}
          canEdit={canEdit}
          onClose={() => setDetailsId("")}
          onEdit={(c) => {
            setDetailsId("");
            navigate(`/clients/${getId(c)}/edit`);
          }}
          onVehicleHistory={(vid) => setHistoryVehicleId(vid)}
        />
      )}

      {historyVehicleId && <VehicleHistoryModal vehicleId={historyVehicleId} onClose={closeHistory} />}
    </>
  );
}

/* =========================================================
   DASHBOARD
========================================================= */

function Dashboard({ user }) {
  const [loading, setLoading] = useState(true);
  const [trialExpiresAt, setTrialExpiresAt] = useState(null);
  const [store, setStore] = useState({
    clients: [], fleet: [], products: [], invoiceRows: [], appointments: [],
    workOrders: [], purchases: [], reminders: [], timeEntries: [], repairs: [],
    alerts: { outOfStock: [], lowStock: [] },
  });

  useEffect(() => {
    if (!isOwner(user)) return;
    api
      .get("/auth/me")
      .then(({ data }) => {
        if (data.access?.accessType === "trial") {
          setTrialExpiresAt(data.access.trialExpiresAt);
        } else {
          setTrialExpiresAt(null);
        }
      })
      .catch(() => { });
  }, [user]);

  useEffect(() => {
    const can = (m) => hasAtLeast(user, m, "view");
    const results = Promise.allSettled([
      can("client") ? api.get("/clients") : Promise.resolve(null),
      can("fleet") ? api.get("/fleet") : Promise.resolve(null),
      can("product") ? api.get("/products") : Promise.resolve(null),
      can("invoice") ? api.get("/invoices") : Promise.resolve(null),
      can("appointment") ? api.get("/appointments") : Promise.resolve(null),
      can("workorder") ? api.get("/work-orders") : Promise.resolve(null),
      can("purchase") ? api.get("/purchases") : Promise.resolve(null),
      can("reminder") ? api.get("/reminders") : Promise.resolve(null),
      can("timetracking") ? api.get("/time-entries") : Promise.resolve(null),
      can("repair") ? api.get("/repairing") : Promise.resolve(null),
      can("inventory") || can("product") ? api.get("/inventory/alerts") : Promise.resolve(null),
    ]);

    results.then((rs) => {
      const list = (res, keys) =>
        res.status === "fulfilled" && res.value ? unwrapList(res.value.data, keys) : [];
      const [clients, fleet, products, invoices, appointments, workOrders, purchases, reminders, timeEntries, repairs, alerts] = rs;
      const al = alerts.status === "fulfilled" && alerts.value ? (alerts.value.data?.alerts || alerts.value.data || {}) : {};
      setStore({
        clients: list(clients, ["clients", "items"]),
        fleet: list(fleet, ["fleet", "fleets", "vehicles", "items"]),
        products: list(products, ["products", "items"]),
        invoiceRows: list(invoices, ["invoices", "items"]),
        appointments: list(appointments, ["items", "data"]),
        workOrders: list(workOrders, ["workOrders", "items"]),
        purchases: list(purchases, ["purchases", "items"]),
        reminders: list(reminders, ["reminders", "items"]),
        timeEntries: list(timeEntries, ["timeEntries", "items"]),
        repairs: list(repairs, ["repairing", "repairs", "items"]),
        alerts: { outOfStock: al.outOfStock || [], lowStock: al.lowStock || [] },
      });
      setLoading(false);
    });
  }, [user]);

  /* ---------- derived metrics (all live from stored data) ---------- */
  const invObj = (row) => row.invoice || row;

  const revenue = useMemo(() => {
    let sum = 0;
    store.invoiceRows.forEach((row) => {
      const inv = invObj(row);
      (Array.isArray(inv.payments) ? inv.payments : []).forEach((p) => {
        sum += Math.max(Number(p.amount || 0) - Number(p.credit_applied || 0), 0);
      });
    });
    return sum;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.invoiceRows]);

  const outstanding = useMemo(
    () =>
      store.invoiceRows.reduce((s, row) => {
        const inv = invObj(row);
        const total = Number(inv.total_amount ?? inv.total ?? 0);
        const paid = Number(inv.paid_amount ?? 0);
        return s + Math.max(total - paid, 0);
      }, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.invoiceRows]
  );

  const partsSpend = useMemo(
    () => store.purchases.filter((p) => p.status !== "Cancelled").reduce((s, p) => s + Number(p.total || 0), 0),
    [store.purchases]
  );

  const activeJobs = useMemo(
    () => store.workOrders.filter((w) => ["Pending", "In Progress"].includes(w.status)),
    [store.workOrders]
  );
  const activeJobValue = activeJobs.reduce((s, w) => s + Number(w.total_price ?? w.totalAmount ?? 0), 0);

  const todayAppts = useMemo(() => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const t1 = new Date(t0.getTime() + 86400000);
    return store.appointments
      .filter((a) => {
        if (!a.scheduledAt) return false;
        const d = new Date(a.scheduledAt);
        return d >= t0 && d < t1 && !["Cancelled", "No Show"].includes(a.status);
      })
      .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt)));
  }, [store.appointments]);

  const unpaidInvoices = useMemo(
    () => store.invoiceRows.filter((row) => {
      const inv = invObj(row);
      return inv.invoice_number && inv.payment_status !== "paid" && Number(inv.paid_amount ?? 0) < Number(inv.total_amount ?? inv.total ?? 0);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.invoiceRows]
  );

  const overdueReminders = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return store.reminders.filter((r) => {
      const st = r.status || "Pending";
      if (st === "Completed" || st === "Cancelled") return false;
      if (!r.dueDate) return st === "Overdue";
      const due = new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`);
      return !Number.isNaN(due.getTime()) && due < today;
    });
  }, [store.reminders]);

  const shopCounts = useMemo(() => {
    const counts = { "In Shop": 0, "In Service": 0, "Ready for Pickup": 0, "Checked Out": 0, other: 0 };
    store.fleet.forEach((v) => {
      if (counts[v.shopStatus] !== undefined) counts[v.shopStatus] += 1;
      else counts.other += 1;
    });
    return counts;
  }, [store.fleet]);
  const inShopNow = shopCounts["In Shop"] + shopCounts["In Service"];

  const vehiclesDonut = [
    { name: "In Shop", value: shopCounts["In Shop"], color: "#0284c7" },
    { name: "In Service", value: shopCounts["In Service"], color: "#7c3aed" },
    { name: "Ready for Pickup", value: shopCounts["Ready for Pickup"], color: "#d97706" },
    { name: "Checked Out", value: shopCounts["Checked Out"], color: "#64748b" },
    { name: "Not in workshop", value: shopCounts.other, color: "#cbd5e1" },
  ].filter((d) => d.value > 0);

  const cashflow = useMemo(() => {
    const revByMonth = {};
    store.invoiceRows.forEach((row) => {
      const inv = invObj(row);
      (Array.isArray(inv.payments) ? inv.payments : []).forEach((p) => {
        if (!p.paid_at) return;
        const dt = new Date(p.paid_at);
        if (Number.isNaN(dt.getTime())) return;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
        revByMonth[key] = (revByMonth[key] || 0) + Math.max(Number(p.amount || 0) - Number(p.credit_applied || 0), 0);
      });
    });
    const spendByMonth = {};
    store.purchases.filter((p) => p.status !== "Cancelled").forEach((p) => {
      const dt = new Date(p.orderDate || p.createdAt);
      if (Number.isNaN(dt.getTime())) return;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      spendByMonth[key] = (spendByMonth[key] || 0) + Number(p.total || p.grandTotal || p.subtotal || 0);
    });
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({
        month: d.toLocaleDateString(undefined, { month: "short" }),
        revenue: Math.round(revByMonth[key] || 0),
        spend: Math.round(spendByMonth[key] || 0),
      });
    }
    return months;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.invoiceRows, store.purchases]);

  const upcomingReminders = useMemo(
    () =>
      store.reminders
        .filter((r) => !["Completed", "Cancelled"].includes(r.status || "Pending"))
        .sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || "")))
        .slice(0, 5),
    [store.reminders]
  );

  const recentEvents = useMemo(() => {
    const ev = [];
    store.invoiceRows.slice(0, 6).forEach((row) => {
      const inv = invObj(row);
      if (!inv.invoice_number) return;
      ev.push({
        when: inv.issued_date || row.createdAt,
        icon: <Receipt size={16} />,
        tone: "info",
        label: `Invoice ${inv.invoice_number} issued`,
        meta: row.client?.name || inv.clientName || "",
        to: "/invoices",
      });
    });
    store.workOrders.slice(0, 6).forEach((w) => {
      ev.push({
        when: w.updatedAt || w.createdAt,
        icon: <Wrench size={16} />,
        tone: w.status === "Completed" ? "success" : "info",
        label: `${w.orderNumber || w.sequence_number || "Work order"} — ${w.status}`,
        meta: w.vehicleName || w.clientName || "",
        to: "/work-orders",
      });
    });
    store.appointments.slice(0, 5).forEach((a) => {
      ev.push({
        when: a.createdAt,
        icon: <CalendarDays size={16} />,
        tone: "info",
        label: `Appointment booked — ${a.service || "service"}`,
        meta: a.clientName || a.vehicleName || "",
        to: "/appointments",
      });
    });
    store.purchases.slice(0, 5).forEach((p) => {
      ev.push({
        when: p.createdAt || p.orderDate,
        icon: <TrendingDown size={16} />,
        tone: p.status === "Received" ? "success" : "warning",
        label: `Purchase order ${p.poNumber || p.sequence_number || ""} — ${p.status}`,
        meta: p.supplierName || (typeof p.supplier === "object" ? p.supplier?.name : "") || "",
        to: "/purchases",
      });
    });
    store.timeEntries.slice(0, 5).forEach((t) => {
      const hasDuration = t.durationMinutes != null || t.hours != null;
      const hours = t.durationMinutes != null ? Number(t.durationMinutes) / 60 : Number(t.hours || 0);
      const who = t.employeeName || (typeof t.employee === "object" ? t.employee?.name : "") || "Technician";
      const act = typeof t.action === "string" && t.action ? t.action.replace(/_/g, " ") : "";
      ev.push({
        when: t.startedAt || (t.date ? `${t.date}T12:00:00` : null),
        icon: <History size={16} />,
        tone: "muted",
        label: hasDuration
          ? `${who} logged ${hours.toFixed(1)}h`
          : act
            ? `${who} — ${act}`
            : `${who} logged time`,
        meta: t.jobRef || t.description || "",
        to: "/time-tracking",
      });
    });
    return ev
      .filter((e) => e.when)
      .sort((a, b) => String(b.when).localeCompare(String(a.when)))
      .slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.invoiceRows, store.workOrders, store.appointments, store.purchases, store.timeEntries]);

  const firstName = (user.name || "").split(" ")[0] || "there";
  const canEditAny = (m) => hasAtLeast(user, m, "edit");

  const cards = [
    hasAtLeast(user, "invoice", "view") && { label: "Revenue collected", value: money(revenue), icon: DollarSign, href: "/invoices", note: "All recorded payments" },
    hasAtLeast(user, "invoice", "view") && { label: "Outstanding", value: money(outstanding), icon: Wallet, href: "/invoices", note: `${unpaidInvoices.length} unpaid invoice${unpaidInvoices.length === 1 ? "" : "s"}` },
    hasAtLeast(user, "purchase", "view") && { label: "Parts spend", value: money(partsSpend), icon: TrendingDown, href: "/purchases", note: `${store.purchases.filter((p) => p.status !== "Cancelled").length} purchase orders` },
    hasAtLeast(user, "workorder", "view") && { label: "Work in progress", value: money(activeJobValue), icon: Wrench, href: "/work-orders", note: `${activeJobs.length} active job${activeJobs.length === 1 ? "" : "s"}` },
    hasAtLeast(user, "appointment", "view") && { label: "Appointments today", value: todayAppts.length, icon: CalendarDays, href: "/appointments", note: todayAppts.length ? "See today's schedule below" : "Nothing booked today" },
    hasAtLeast(user, "workorder", "view") && { label: "Active jobs", value: activeJobs.length, icon: ClipboardList, href: "/work-orders", note: "Pending + in progress" },
    hasAtLeast(user, "fleet", "view") && { label: "Vehicles in shop", value: inShopNow, icon: CarFront, href: "/clients", note: `${shopCounts["Ready for Pickup"]} ready · ${store.fleet.length} total` },
    (hasAtLeast(user, "inventory", "view") || hasAtLeast(user, "product", "view")) && { label: "Stock alerts", value: store.alerts.outOfStock.length + store.alerts.lowStock.length, icon: Package, href: "/inventory", note: `${store.alerts.outOfStock.length} out · ${store.alerts.lowStock.length} low` },
  ].filter(Boolean);

  const attentionRows = [
    store.repairs.filter((r) => r.status === "in_progress").length > 0 && { to: "/repairing", icon: <Wrench size={16} />, tone: "info", label: "Repairs in progress", count: store.repairs.filter((r) => r.status === "in_progress").length, hide: !hasAtLeast(user, "repair", "view") },
    store.repairs.filter((r) => r.status === "received").length > 0 && { to: "/repairing", icon: <ClipboardList size={16} />, tone: "warning", label: "Repairs waiting to start", count: store.repairs.filter((r) => r.status === "received").length, hide: !hasAtLeast(user, "repair", "view") },
    unpaidInvoices.length > 0 && { to: "/invoices", icon: <Receipt size={16} />, tone: "danger", label: "Invoices not fully paid", count: unpaidInvoices.length, hide: !hasAtLeast(user, "invoice", "view") },
    store.alerts.outOfStock.length > 0 && { to: "/inventory", icon: <Package size={16} />, tone: "danger", label: "Items out of stock", count: store.alerts.outOfStock.length, hide: !(hasAtLeast(user, "inventory", "view") || hasAtLeast(user, "product", "view")) },
    store.alerts.lowStock.length > 0 && { to: "/inventory", icon: <AlertCircle size={16} />, tone: "warning", label: "Items running low", count: store.alerts.lowStock.length, hide: !(hasAtLeast(user, "inventory", "view") || hasAtLeast(user, "product", "view")) },
    overdueReminders.length > 0 && { to: "/reminders", icon: <Bell size={16} />, tone: "danger", label: "Service reminders overdue", count: overdueReminders.length, hide: !hasAtLeast(user, "reminder", "view") },
  ].filter((r) => r && !r.hide);

  const quick = [
    canEditAny("client") && { to: "/clients/new", icon: <Users size={16} />, label: "Add client" },
    canEditAny("fleet") && { to: "/fleet?action=add", icon: <CarFront size={16} />, label: "Add vehicle" },
    canEditAny("appointment") && { to: "/appointments?action=add", icon: <CalendarDays size={16} />, label: "Book appointment" },
    canEditAny("estimate") && { to: "/estimates?action=add", icon: <FileText size={16} />, label: "New estimate → WO" },
    canEditAny("purchase") && { to: "/purchases", icon: <TrendingDown size={16} />, label: "New purchase order" },
    canEditAny("workorder") && { to: "/vehicle-exits", icon: <CheckCircle2 size={16} />, label: "Vehicle exit" },
    canEditAny("product") && { to: "/products?action=add", icon: <Package size={16} />, label: "Add product / bundle" },
    canEditAny("employee") && { to: "/employees?action=add", icon: <UserCog size={16} />, label: "Add technician" },
    canEditAny("reminder") && { to: "/reminders", icon: <Bell size={16} />, label: "Reminders" },
    hasAtLeast(user, "invoice", "view") && { to: "/invoices/dashboard", icon: <Receipt size={16} />, label: "Invoices" },
    hasAtLeast(user, "repair", "view") && { to: "/repairing/dashboard", icon: <BarChart3 size={16} />, label: "Repair dashboard" },
  ].filter(Boolean);

  const timeFmt = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const dayFmt = (iso) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const apptTone = { New: "blue", Scheduled: "blue", Confirmed: "blue", "Checked In": "amber", "In Progress": "amber", Completed: "green" };

  return (
    <>
      {isOwner(user) && trialExpiresAt && (
        <TrialStickyBanner trialExpiresAt={trialExpiresAt} />
      )}

      <section className="page-heading">
        <div>
          <h2>Welcome back, {firstName}</h2>
          <p>
            {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })} · here's what's happening at{" "}
            {user.workshopName || "your workshop"}.
          </p>
        </div>
      </section>

      {loading ? (
        <SkeletonCards count={cards.length || 8} />
      ) : (
        <>
          {cards.length > 0 && (
            <section className="stats-grid">
              {cards.map((card) => (
                <StatCard key={card.label} {...card} loading={false} />
              ))}
            </section>
          )}

          <div className="chart-grid">
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <div className="chart-panel-icon"><TrendingUp size={16} /></div>
                  <div>
                    <h3>Cash flow</h3>
                    <span>Revenue collected vs parts spend — last 6 months</span>
                  </div>
                </div>
              </div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashflow} margin={{ left: -14, right: 12, top: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value, name) => [money(value), name === "revenue" ? "Revenue" : "Parts spend"]} cursor={{ fill: "var(--surface-2)" }} />
                    <Legend formatter={(v) => (v === "revenue" ? "Revenue collected" : "Parts spend")} />
                    <Bar dataKey="revenue" fill="#16a34a" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="spend" fill="#dc2626" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <div className="chart-panel-icon"><CarFront size={16} /></div>
                  <div>
                    <h3>Vehicle status</h3>
                    <span>Where every vehicle on file stands right now</span>
                  </div>
                </div>
              </div>
              {vehiclesDonut.length === 0 ? (
                <div className="chart-empty"><CarFront size={22} /> No vehicles on file yet</div>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={vehiclesDonut} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="82%" paddingAngle={3} strokeWidth={0}>
                        {vehiclesDonut.map((d) => <Cell key={d.name} fill={d.color} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [`${v} vehicle${v === 1 ? "" : "s"}`, n]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <section className="dashboard-grid">
            <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
              <div className="panel">
                <div className="panel-heading">
                  <h3>Today's schedule</h3>
                  {todayAppts.length > 0 && <Link to="/appointments" className="link-btn" style={{ fontSize: 12.5 }}>View all <ArrowUpRight size={13} /></Link>}
                </div>
                {todayAppts.length === 0 ? (
                  <EmptyState icon={<CalendarDays size={20} />} title="No appointments today" text="Booked appointments for today will appear here." />
                ) : (
                  <ul className="attention-list">
                    {todayAppts.map((a) => (
                      <li key={getId(a)}>
                        <Link to="/appointments" className="attention-row">
                          <span className="attention-ico info"><CalendarDays size={16} /></span>
                          <span className="attention-label">
                            {timeFmt(a.scheduledAt)} — {a.service || "Service"}
                            <span className="cell-sub">{a.clientName || a.vehicleName || ""}</span>
                          </span>
                          <span className={`tag tag-${apptTone[a.status] || "slate"}`}>{a.status}</span>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="panel">
                <div className="panel-heading">
                  <h3>Needs attention</h3>
                  {attentionRows.length > 0 && <span className="tag tag-muted">{attentionRows.length} {attentionRows.length === 1 ? "item" : "items"}</span>}
                </div>
                {attentionRows.length === 0 ? (
                  <EmptyState icon={<CheckCircle2 size={20} />} title="All clear" text="No open repairs, unpaid invoices, stock alerts or overdue reminders." />
                ) : (
                  <ul className="attention-list">
                    {attentionRows.map((r) => (
                      <li key={r.label}>
                        <Link to={r.to} className="attention-row">
                          <span className={`attention-ico ${r.tone}`}>{r.icon}</span>
                          <span className="attention-label">{r.label}</span>
                          <strong className="attention-count">{r.count}</strong>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="panel">
                <div className="panel-heading">
                  <h3>Recent activity</h3>
                </div>
                {recentEvents.length === 0 ? (
                  <EmptyState icon={<History size={20} />} title="Nothing yet" text="Invoices, work orders, appointments and purchases will show up here." />
                ) : (
                  <ul className="attention-list">
                    {recentEvents.map((e, i) => (
                      <li key={`${e.when}-${i}`}>
                        <Link to={e.to} className="attention-row">
                          <span className={`attention-ico ${e.tone}`}>{e.icon}</span>
                          <span className="attention-label">
                            {e.label}
                            {e.meta && <span className="cell-sub">{e.meta}</span>}
                          </span>
                          <strong className="attention-count">{dayFmt(e.when)}</strong>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
              {isOwner(user) && <DashboardSubscriptionCard user={user} />}

              <div className="panel">
                <div className="panel-heading">
                  <h3>Inventory alerts</h3>
                  {(store.alerts.outOfStock.length + store.alerts.lowStock.length) > 0 && (
                    <Link to="/inventory" className="link-btn" style={{ fontSize: 12.5 }}>Open inventory <ArrowUpRight size={13} /></Link>
                  )}
                </div>
                {store.alerts.outOfStock.length === 0 && store.alerts.lowStock.length === 0 ? (
                  <EmptyState icon={<PackageCheck size={20} />} title="Stock levels healthy" text="No items are at or below their minimum level." />
                ) : (
                  <ul className="attention-list">
                    {store.alerts.outOfStock.slice(0, 4).map((p) => (
                      <li key={`out-${getId(p)}`}>
                        <Link to="/inventory" className="attention-row">
                          <span className="attention-ico danger"><Package size={16} /></span>
                          <span className="attention-label">
                            {p.name}
                            <span className="cell-sub">Out of stock — reorder now</span>
                          </span>
                          <strong className="attention-count">0</strong>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                    {store.alerts.lowStock.slice(0, 4).map((p) => (
                      <li key={`low-${getId(p)}`}>
                        <Link to="/inventory" className="attention-row">
                          <span className="attention-ico warning"><AlertCircle size={16} /></span>
                          <span className="attention-label">
                            {p.name}
                            <span className="cell-sub">Min level {Number(p.minimumStockLevel ?? 5)}</span>
                          </span>
                          <strong className="attention-count">{Number(p.stockQuantity ?? 0)}</strong>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {upcomingReminders.length > 0 && (
                <div className="panel">
                  <div className="panel-heading">
                    <h3>Service reminders</h3>
                    <Link to="/reminders" className="link-btn" style={{ fontSize: 12.5 }}>View all <ArrowUpRight size={13} /></Link>
                  </div>
                  <ul className="attention-list">
                    {upcomingReminders.map((r) => {
                      const overdue = overdueReminders.some((o) => getId(o) === getId(r));
                      const due = r.dueDate ? new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`) : null;
                      return (
                        <li key={getId(r)}>
                          <Link to="/reminders" className="attention-row">
                            <span className={`attention-ico ${overdue ? "danger" : "info"}`}><Bell size={16} /></span>
                            <span className="attention-label">
                              {r.type || r.reminderType || "Service"} due
                              <span className="cell-sub">{r.vehicleName || r.clientName || ""}</span>
                            </span>
                            <strong className="attention-count">{due && !Number.isNaN(due.getTime()) ? dayFmt(r.dueDate) : "—"}</strong>
                            <ChevronRight size={15} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {quick.length > 0 && (
                <div className="panel quick-panel">
                  <div className="panel-heading">
                    <h3>Quick actions</h3>
                  </div>
                  <div className="quick-actions">
                    {quick.map((q) => (
                      <QuickAction key={q.label} to={q.to} icon={q.icon} label={q.label} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  label,
  value,
  icon: Icon,
  note,
  href,
  loading,
}) {
  const navigate = useNavigate();

  const openCard = () => {
    if (href) navigate(href);
  };

  const handleKeyDown = (event) => {
    if ((event.key === "Enter" || event.key === " ") && href) {
      event.preventDefault();
      openCard();
    }
  };

  return (
    <div
      className="stat-card"
      onClick={openCard}
      onKeyDown={handleKeyDown}
      role={href ? "button" : undefined}
      tabIndex={href ? 0 : undefined}
      title={href ? `Open ${label}` : undefined}
      style={{ cursor: href ? "pointer" : "default" }}
    >
      <div className="stat-top">
        {Icon && (
          <div className="stat-icon">
            <Icon size={20} />
          </div>
        )}

        {href && (
          <span className="stat-arrow">
            ↗
          </span>
        )}
      </div>

      <div className="stat-value">
        {loading ? "—" : value}
      </div>

      <div className="stat-label">
        {label}
      </div>

      <div className="stat-note">
        {note}
      </div>
    </div>
  );
}

/* =========================================================
   QUICK ACTION
========================================================= */

function QuickAction({
  to,
  icon,
  label,
}) {
  const navigate = useNavigate();

  return (
    <button
      className="quick-action"
      onClick={() => navigate(to)}
    >
      <span>{icon}</span>

      {label}

      <ChevronRight size={16} />
    </button>
  );
}

function ProductsPage({ user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const accessLevel = getPermission(user, "product");
  const canEdit = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.edit;
  const canAdmin = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.admin;

  const [items, setItems] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewingOnly, setViewingOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const emptyForm = {
    name: "",
    salePrice: "",
    costPrice: "",
    type: "Storable",
    category: "General",
    stockQuantity: "",
    minimumStockLevel: "5",
    unit: "pcs",
    labourCost: "",
    sku: "",
    components: [],
  };
  const [form, setForm] = useState(emptyForm);

  const load = async (q = search) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/products", { params: q ? { search: q } : {} });
      const list = unwrapList(data, ["products", "items"]);
      setItems(list);
      setAllProducts(list);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(""); }, []);
  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("action") === "add" && canEdit) {
      openCreate();
      params.delete("action");
      const clean = params.toString() ? `${location.pathname}?${params}` : location.pathname;
      navigate(clean, { replace: true });
    }
  }, [location.search]);

  const openCreate = () => {
    if (!canEdit) return;
    setEditing(null);
    setForm(emptyForm);
    setViewingOnly(false);
    setFormError("");
    setModal(true);
  };

  const openEdit = async (item, readOnly = false) => {
    setEditing(item);
    setViewingOnly(readOnly || !canEdit);
    setFormError("");
    let full = item;
    try {
      const { data } = await api.get(`/products/${getId(item)}`);
      full = data.product || data || item;
    } catch (_) { /* use list row */ }
    setForm({
      name: full.name || "",
      salePrice: full.salePrice ?? "",
      costPrice: full.costPrice ?? "",
      type: full.type || "Storable",
      category: full.category || "General",
      stockQuantity: full.stockQuantity ?? "",
      minimumStockLevel: full.minimumStockLevel ?? "5",
      unit: full.unit || "pcs",
      labourCost: full.labourCost ?? "",
      sku: full.sku || "",
      components: (full.components || []).map((c) => ({
        product: getId(c.product) || getId(c),
        quantity: c.quantity ?? 1,
        kind: c.kind || "part",
      })),
    });
    setModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!form.name.trim()) return setFormError("Name is required.");
    if (form.salePrice === "" || Number(form.salePrice) < 0) return setFormError("Enter a valid sale price.");
    if (form.type === "Bundle" && (!form.components || form.components.length === 0)) {
      return setFormError("A bundle needs at least one component product.");
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        name: form.name.trim(),
        salePrice: Number(form.salePrice),
        costPrice: Number(form.costPrice) || 0,
        type: form.type,
        category: form.category || "General",
        sku: form.sku || "",
        unit: form.unit || "pcs",
        isBundle: form.type === "Bundle",
        labourCost: form.type === "Bundle" ? Number(form.labourCost) || 0 : 0,
        components:
          form.type === "Bundle"
            ? form.components
                .filter((c) => c.product)
                .map((c) => ({
                  product: c.product,
                  quantity: Math.max(0.01, Number(c.quantity) || 1),
                  kind: ["part", "service", "labour"].includes(c.kind) ? c.kind : "part",
                }))
            : [],
      };
      if (form.type === "Storable" && !editing) {
        payload.stockQuantity = Number(form.stockQuantity) || 0;
        payload.minimumStockLevel = Number(form.minimumStockLevel) || 5;
      }
      if (form.type === "Storable" && editing) {
        payload.minimumStockLevel = Number(form.minimumStockLevel) || 5;
      }
      if (editing) {
        await api.put(`/products/${getId(editing)}`, payload);
        notify.success("Product updated.");
      } else {
        await api.post("/products", payload);
        notify.success("Product created.");
      }
      setModal(false);
      await load();
    } catch (err) {
      setFormError(err.response?.data?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    if (!canAdmin) return;
    if (!(await confirmAction(`Delete "${item.name}"? This cannot be undone.`))) return;
    try {
      await api.delete(`/products/${getId(item)}`);
      notify.success("Product deleted.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed.");
    }
  };

  const filtered = items.filter((p) => {
    if (typeFilter && p.type !== typeFilter) return false;
    return true;
  });

  const componentOptions = allProducts.filter((p) => p.type !== "Bundle" && !p.isBundle);

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">CATALOG</span>
          <h2>
            Products &amp; Bundles
            {!canEdit && <span className="tag tag-muted access-badge">View only</span>}
          </h2>
          <p>Parts, services, and combo packages. Bundles expand into components on estimates.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="primary-btn" style={{ background: "#0369a1", borderColor: "#0369a1" }} onClick={() => navigate("/inventory")}>
            <Boxes size={17} /> Smart Inventory
          </button>
          <button className="secondary-btn" onClick={() => navigate("/products/dashboard")}>
            <BarChart3 size={17} /> Dashboard
          </button>
          {canEdit && (
            <button className="primary-btn" onClick={openCreate}>
              <Plus size={18} /> Add Product
            </button>
          )}
        </div>
      </section>

      {/* Guided steps */}
      <div className="panel" style={{ marginBottom: 16, padding: 12 }}>
        <strong style={{ fontSize: 13 }}>How bundles work</strong>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, fontSize: 12 }}>
          <span className="tag tag-blue">1. Create parts &amp; services</span>
          <span>→</span>
          <span className="tag tag-amber">2. Create Bundle with components</span>
          <span>→</span>
          <span className="tag tag-green">3. Add Bundle on Estimate (auto-expands)</span>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ maxWidth: 160 }}>
            <option value="">All types</option>
            <option value="Storable">Storable</option>
            <option value="Service">Service</option>
            <option value="Bundle">Bundle</option>
          </select>
          <span className="result-count">{filtered.length} products</span>
        </div>

        {error && <div className="alert error page-alert"><AlertCircle size={17} /> {error}</div>}

        {loading ? (
          <div className="empty-state">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No products found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Sale Price</th>
                  <th>Stock</th>
                  <th>Type</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const isStorable = item.type === "Storable";
                  const isBundle = item.type === "Bundle" || item.isBundle;
                  const isOutOfStock = isStorable && Number(item.stockQuantity || 0) === 0;
                  const isLowStock =
                    isStorable &&
                    Number(item.stockQuantity || 0) <= Number(item.minimumStockLevel ?? 5) &&
                    !isOutOfStock;
                  return (
                    <tr key={getId(item)}>
                      <td>
                        <strong>{item.name}</strong>
                        {item.sku && <div style={{ fontSize: 11, color: "var(--muted)" }}>SKU: {item.sku}</div>}
                        {isBundle && (
                          <div style={{ fontSize: 11, color: "var(--accent)" }}>
                            Bundle · {(item.components || []).length} component(s)
                            {Number(item.labourCost) > 0 ? ` · Labour ${Number(item.labourCost).toFixed(0)}` : ""}
                          </div>
                        )}
                      </td>
                      <td>{item.category || "General"}</td>
                      <td>${Number(item.salePrice || 0).toFixed(2)}</td>
                      <td>
                        {isStorable ? (
                          <strong style={{ color: isOutOfStock ? "var(--danger-ink)" : isLowStock ? "var(--warning-ink)" : "var(--success-ink)" }}>
                            {item.stockQuantity || 0} {item.unit || "pcs"}
                          </strong>
                        ) : (
                          <span style={{ color: "var(--faint)", fontSize: 12 }}>N/A</span>
                        )}
                      </td>
                      <td>
                        <span className={`tag ${isStorable ? "tag-blue" : isBundle ? "tag-amber" : "tag-purple"}`}>{item.type}</span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className="secondary-btn" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => openEdit(item, !canEdit)}>
                            {canEdit ? "Edit" : "View"}
                          </button>
                          {canAdmin && (
                            <button className="secondary-btn" style={{ padding: "4px 10px", fontSize: 12, color: "var(--danger-ink)" }} onClick={() => remove(item)}>
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal && (
        <Modal
          title={viewingOnly ? "View Product" : editing ? "Edit Product" : "Add Product"}
          onClose={() => setModal(false)}
          size="lg"
        >
          <form onSubmit={save} className="form-grid">
            {formError && (
              <div className="alert error form-error">
                <AlertCircle size={17} /> {formError}
              </div>
            )}

            <label className="field">
              <span>Name <em>*</em></span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required disabled={viewingOnly} placeholder="e.g. Engine Oil or Basic Service Package" />
            </label>

            <label className="field">
              <span>Type <em>*</em></span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, components: e.target.value === "Bundle" ? form.components : [] })} disabled={viewingOnly} required>
                <option value="Storable">Storable (Physical Part)</option>
                <option value="Service">Service (Labour / Procedure)</option>
                <option value="Bundle">Bundle / Combo Package</option>
              </select>
            </label>

            <label className="field">
              <span>Category</span>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} disabled={viewingOnly} placeholder="e.g. Fluids, Packages" />
            </label>

            <label className="field">
              <span>SKU</span>
              <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} disabled={viewingOnly} />
            </label>

            <label className="field">
              <span>Sale price <em>*</em></span>
              <input type="number" min="0" step="0.01" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} required disabled={viewingOnly} />
            </label>

            <label className="field">
              <span>Cost price</span>
              <input type="number" min="0" step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} disabled={viewingOnly} />
            </label>

            {form.type === "Storable" && (
              <>
                {!editing && (
                  <label className="field">
                    <span>Initial stock</span>
                    <input type="number" min="0" step="any" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} disabled={viewingOnly} />
                  </label>
                )}
                <label className="field">
                  <span>Min stock alert</span>
                  <input type="number" min="0" step="any" value={form.minimumStockLevel} onChange={(e) => setForm({ ...form, minimumStockLevel: e.target.value })} disabled={viewingOnly} />
                </label>
                <label className="field">
                  <span>Unit</span>
                  <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} disabled={viewingOnly} />
                </label>
              </>
            )}

            {form.type === "Bundle" && (
              <>
                <label className="field">
                  <span>Labour cost</span>
                  <input type="number" min="0" step="0.01" value={form.labourCost} onChange={(e) => setForm({ ...form, labourCost: e.target.value })} disabled={viewingOnly} placeholder="e.g. 500" />
                </label>
                <div className="field full-field">
                  <span>Bundle components <em>*</em></span>
                  <BundleComponentEditor
                    products={componentOptions}
                    components={form.components}
                    onChange={(components) => setForm({ ...form, components })}
                    disabled={viewingOnly}
                  />
                </div>
              </>
            )}

            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setModal(false)}>
                {viewingOnly ? "Close" : "Cancel"}
              </button>
              {!viewingOnly && (
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? "Saving…" : editing ? "Save changes" : "Create"}
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   PACKAGES

   A Package bundles several Products (items/services) together under
   one name and a fixed total price. Uses a custom multi-select
   checkbox dropdown (with its own search box) instead of the generic
   CrudPage field renderer, since none of the other modules need a
   multi-select field.
========================================================= */

function getPackageName(pkg) {
  return pkg?.name || "";
}

// Item picker used to choose a Package's items. It is rendered IN the normal
// document flow (not as an absolutely positioned popup): the Package form lives
// inside a scrolling modal, and an absolute dropdown there was clipped by the
// modal's overflow. An inline panel can never be hidden behind/outside it.
function ItemMultiSelect({ products, selectedIds, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedSet = new Set(selectedIds.map(String));
  const q = query.trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (!q) return true;
    return [getProductName(p), p.sku, p.category, p.type]
      .some((v) => String(v || "").toLowerCase().includes(q));
  });

  const toggle = (id) => {
    if (disabled) return;
    const key = String(id);
    if (selectedSet.has(key)) {
      onChange(selectedIds.filter((x) => String(x) !== key));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const selectedProducts = products.filter((p) => selectedSet.has(String(getId(p))));
  const selectedTotal = selectedProducts.reduce((sum, p) => sum + Number(p.salePrice || 0), 0);

  const stockLabel = (p) => {
    if (p.type !== "Storable") return <span className="pk-muted">Service</span>;
    const qty = Number(p.stockQuantity || 0);
    const cls = qty <= 0 ? "pk-stock out" : qty <= Number(p.minimumStockLevel || 0) ? "pk-stock low" : "pk-stock ok";
    return <span className={cls}>{qty} {p.unit || "pcs"}</span>;
  };

  return (
    <div className="item-picker">
      {!disabled && (
        <button
          type="button"
          className={`item-picker-trigger ${open ? "open" : ""}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <span>
            {selectedProducts.length === 0
              ? "Select items / services..."
              : `${selectedProducts.length} item${selectedProducts.length === 1 ? "" : "s"} selected`}
          </span>
          <ChevronRight size={16} className={`multiselect-caret ${open ? "open" : ""}`} />
        </button>
      )}

      {open && !disabled && (
        <div className="item-picker-panel">
          <div className="item-picker-search">
            <Search size={15} />
            <input
              autoFocus
              placeholder="Search by name, SKU, category or type..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>

          <div className="item-picker-meta">
            Showing {filtered.length} of {products.length} items
          </div>

          <div className="item-picker-list">
            {products.length === 0 ? (
              <div className="multiselect-empty">No items available. Add products first.</div>
            ) : filtered.length === 0 ? (
              <div className="multiselect-empty">No items match "{query}".</div>
            ) : (
              <table className="item-picker-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}></th>
                    <th>Item</th>
                    <th className="ip-hide-sm">Category</th>
                    <th>Type</th>
                    <th>Stock</th>
                    <th style={{ textAlign: "right" }}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const checked = selectedSet.has(String(getId(p)));
                    return (
                      <tr
                        key={getId(p)}
                        className={checked ? "selected" : ""}
                        onClick={() => toggle(getId(p))}
                      >
                        <td>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggle(getId(p))}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </td>
                        <td>
                          <strong>{getProductName(p) || "—"}</strong>
                          {p.sku && <div className="pk-sub">SKU: {p.sku}</div>}
                        </td>
                        <td className="ip-hide-sm">{p.category || "General"}</td>
                        <td>
                          <span className={`tag ${p.type === "Storable" ? "tag-blue" : "tag-purple"}`}>{p.type}</span>
                        </td>
                        <td>{stockLabel(p)}</td>
                        <td style={{ textAlign: "right" }}>{Number(p.salePrice || 0).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="item-picker-footer">
            <span>{selectedProducts.length} selected</span>
            <button type="button" className="secondary-btn" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}

      <div className="item-picker-selected">
        <div className="item-picker-selected-head">
          <strong>Selected items ({selectedProducts.length})</strong>
          {selectedProducts.length > 0 && (
            <span>Items value: {selectedTotal.toFixed(2)}</span>
          )}
        </div>
        {selectedProducts.length === 0 ? (
          <div className="multiselect-empty">No items selected yet.</div>
        ) : (
          <ul>
            {selectedProducts.map((p) => (
              <li key={getId(p)}>
                <div>
                  <strong>{getProductName(p)}</strong>
                  <div className="pk-sub">
                    {p.category || "General"} · {p.type}
                    {p.type === "Storable" ? ` · ${Number(p.stockQuantity || 0)} ${p.unit || "pcs"} in stock` : ""}
                  </div>
                </div>
                <em>{Number(p.salePrice || 0).toFixed(2)}</em>
                {!disabled && (
                  <button type="button" className="action-btn delete" title="Remove" onClick={() => toggle(getId(p))}>
                    <X size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Editor for Product Bundle components: product + quantity + kind */
function BundleComponentEditor({ products, components, onChange, disabled = false }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selectedIds = new Set((components || []).map((c) => String(c.product)));
  const q = query.trim().toLowerCase();
  const available = (products || []).filter((p) => {
    if (selectedIds.has(String(getId(p)))) return false;
    if (!q) return true;
    return [p.name, p.sku, p.category, p.type].some((v) => String(v || "").toLowerCase().includes(q));
  });

  const addProduct = (p) => {
    if (disabled) return;
    const kind = p.type === "Service" ? "service" : "part";
    onChange([...(components || []), { product: getId(p), quantity: 1, kind }]);
    setPickerOpen(false);
    setQuery("");
  };

  const updateRow = (idx, patch) => {
    const next = (components || []).map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange(next);
  };

  const removeRow = (idx) => {
    onChange((components || []).filter((_, i) => i !== idx));
  };

  const productName = (id) => {
    const p = (products || []).find((x) => String(getId(x)) === String(id));
    return p?.name || id || "—";
  };

  return (
    <div className="item-picker">
      {(components || []).length > 0 && (
        <table className="item-picker-table" style={{ marginBottom: 8 }}>
          <thead>
            <tr>
              <th>Component</th>
              <th style={{ width: 90 }}>Qty</th>
              <th style={{ width: 110 }}>Kind</th>
              {!disabled && <th style={{ width: 40 }}></th>}
            </tr>
          </thead>
          <tbody>
            {(components || []).map((c, idx) => (
              <tr key={`${c.product}-${idx}`}>
                <td><strong>{productName(c.product)}</strong></td>
                <td>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={c.quantity}
                    disabled={disabled}
                    onChange={(e) => updateRow(idx, { quantity: e.target.value })}
                    style={{ width: "100%", padding: "4px 6px" }}
                  />
                </td>
                <td>
                  <select
                    value={c.kind || "part"}
                    disabled={disabled}
                    onChange={(e) => updateRow(idx, { kind: e.target.value })}
                    style={{ width: "100%", padding: "4px 6px" }}
                  >
                    <option value="part">Part</option>
                    <option value="service">Service</option>
                    <option value="labour">Labour</option>
                  </select>
                </td>
                {!disabled && (
                  <td>
                    <button type="button" className="action-btn delete" onClick={() => removeRow(idx)} title="Remove">
                      <X size={14} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!disabled && (
        <>
          <button
            type="button"
            className={`item-picker-trigger ${pickerOpen ? "open" : ""}`}
            onClick={() => setPickerOpen((v) => !v)}
          >
            <span>{(components || []).length === 0 ? "Add component products…" : "Add another component…"}</span>
            <ChevronRight size={16} className={`multiselect-caret ${pickerOpen ? "open" : ""}`} />
          </button>
          {pickerOpen && (
            <div className="item-picker-panel">
              <div className="item-picker-search">
                <Search size={15} />
                <input
                  autoFocus
                  placeholder="Search products…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="item-picker-list">
                {available.length === 0 ? (
                  <div className="multiselect-empty">No more products to add (create Storable/Service first).</div>
                ) : (
                  <table className="item-picker-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Type</th>
                        <th style={{ textAlign: "right" }}>Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {available.slice(0, 40).map((p) => (
                        <tr key={getId(p)} style={{ cursor: "pointer" }} onClick={() => addProduct(p)}>
                          <td><strong>{p.name}</strong></td>
                          <td><span className={`tag ${p.type === "Storable" ? "tag-blue" : "tag-purple"}`}>{p.type}</span></td>
                          <td style={{ textAlign: "right" }}>{Number(p.salePrice || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div className="item-picker-footer">
                <button type="button" className="secondary-btn" onClick={() => setPickerOpen(false)}>Done</button>
              </div>
            </div>
          )}
        </>
      )}
      {(components || []).length === 0 && disabled && (
        <div className="multiselect-empty">No components.</div>
      )}
    </div>
  );
}

function PackagesPage({ user }) {
  const accessLevel = getPermission(user, "package");
  const canEdit = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.edit;
  const canAdmin = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.admin;

  const [packages, setPackages] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("list"); // list | kanban
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const setToast = (m) => { if (m) notify.success(m); };

  const emptyForm = { name: "", totalPrice: "", items: [] };
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [viewingOnly, setViewingOnly] = useState(false);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = async (q = search) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/packages", { params: q ? { search: q } : {} });
      setPackages(unwrapList(data, ["packages", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load packages.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load("");
    api
      .get("/products")
      .then(({ data }) => setProducts(unwrapList(data, ["products", "items"])))
      .catch(() => { });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const openCreate = () => {
    if (!canEdit) return;
    setEditing(null);
    setForm(emptyForm);
    setViewingOnly(false);
    setFormError("");
    setModal(true);
  };

  const openEdit = (pkg, readOnly = false) => {
    setEditing(pkg);
    setForm({
      name: pkg.name || "",
      totalPrice: pkg.totalPrice ?? "",
      items: (pkg.items || []).map((it) => getId(it)),
    });
    setViewingOnly(readOnly || !canEdit);
    setFormError("");
    setModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!canEdit) return;

    if (!form.name.trim()) return setFormError("Package name is required.");
    if (form.totalPrice === "" || Number(form.totalPrice) < 0) {
      return setFormError("Enter a valid total price.");
    }
    if (form.items.length === 0) {
      return setFormError("Select at least one item / service.");
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        name: form.name.trim(),
        totalPrice: Number(form.totalPrice),
        items: form.items,
      };
      if (editing) {
        await api.put(`/packages/${getId(editing)}`, payload);
        setToast("Package updated successfully.");
      } else {
        await api.post("/packages", payload);
        setToast("Package created successfully.");
      }
      setModal(false);
      await load();
    } catch (err) {
      setFormError(err.response?.data?.message || "Save failed. Please check your data.");
    } finally {
      setSaving(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  const remove = async (pkg) => {
    if (!canAdmin) return;
    if (!(await confirmAction(`Delete package "${getPackageName(pkg)}"? This cannot be undone.`))) return;
    try {
      await api.delete(`/packages/${getId(pkg)}`);
      setToast("Package deleted successfully.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed.");
    } finally {
      setTimeout(() => setToast(""), 2500);
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">MANAGEMENT · LEGACY</span>
          <h2>
            Packages
            {!canEdit && <span className="tag tag-muted access-badge">View only</span>}
          </h2>
          <p>Legacy fixed-price bundles. Prefer creating a Product of type <strong>Bundle</strong> under Products &amp; Bundles for new work.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canEdit && (
            <button className="secondary-btn" onClick={() => (window.location.href = "/products?action=add")}>
              <PackagePlus size={18} /> New Bundle (Products)
            </button>
          )}
          {canEdit && (
            <button className="primary-btn" onClick={openCreate}>
              <Plus size={18} /> Add Legacy Package
            </button>
          )}
        </div>
      </section>

      <div className="alert" style={{ margin: "0 0 16px", background: "var(--warning-soft)", color: "var(--warning-ink)", border: "1px solid var(--warning-ink)" }}>
        <AlertCircle size={17} /> Packages are retained for existing work orders and estimates. New combo packages should be created as <strong>Product → Type: Bundle</strong>.
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search packages..." />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={15} />
              </button>
            )}
          </div>
          <span className="result-count">
            {packages.length} {packages.length === 1 ? "package" : "packages"}
          </span>
        </div>

        {error && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner" /> Loading packages...
          </div>
        ) : packages.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <PackagePlus size={20} />
            </div>
            <h3>{search ? "No results found" : "No packages yet"}</h3>
            <p>
              {search
                ? "Try a different search term."
                : "Bundle your most popular items and services into a package."}
            </p>
            {!search && canEdit && (
              <button className="secondary-btn" onClick={openCreate}>
                <Plus size={17} /> Add now
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Total Price</th>
                  <th>Items</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((pkg) => (
                  <tr key={getId(pkg)}>
                    <td>
                      <strong>{getPackageName(pkg) || "—"}</strong>
                    </td>
                    <td>{Number(pkg.totalPrice || 0).toFixed(2)}</td>
                    <td>
                      <div className="chip-list chip-list-inline">
                        {(pkg.items || []).slice(0, 3).map((it, idx) => (
                          <span className="tag" key={`${getId(it)}-${idx}`}>
                            {getProductName(it)}
                          </span>
                        ))}
                        {(pkg.items || []).length > 3 && (
                          <span className="tag tag-muted">+{pkg.items.length - 3} more</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        {canEdit ? (
                          <button className="action-btn edit" title="Edit" onClick={() => openEdit(pkg)}>
                            <Pencil size={16} />
                          </button>
                        ) : (
                          <button className="action-btn edit" title="View" onClick={() => openEdit(pkg, true)}>
                            <Eye size={16} />
                          </button>
                        )}
                        {canAdmin && (
                          <button className="action-btn delete" title="Delete" onClick={() => remove(pkg)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


      {modal && (
        <Modal
          title={viewingOnly ? "View Package" : editing ? "Edit Package" : "Add Package"}
          onClose={() => setModal(false)}
          size="lg"
        >
          <form onSubmit={save} className="form-grid">
            {formError && (
              <div className="alert error form-error">
                <AlertCircle size={17} />
                {formError}
              </div>
            )}

            <label className="field">
              <span>
                Package name <em>*</em>
              </span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Basic Service Package"
                required
                disabled={viewingOnly}
              />
            </label>

            <label className="field">
              <span>
                Total price <em>*</em>
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.totalPrice}
                onChange={(e) => setForm({ ...form, totalPrice: e.target.value })}
                placeholder="e.g. 4000"
                required
                disabled={viewingOnly}
              />
            </label>

            <div className="field full-field">
              <span>
                Items / Services <em>*</em>
              </span>
              <ItemMultiSelect
                products={products}
                selectedIds={form.items}
                onChange={(items) => setForm({ ...form, items })}
                disabled={viewingOnly}
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setModal(false)}>
                {viewingOnly ? "Close" : "Cancel"}
              </button>
              {!viewingOnly && (
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Save changes" : "Create"}
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   WORK ORDERS

   Select a Client + Vehicle, optionally pick a Package (which copies
   its items in as an editable, independent snapshot), add/remove/edit
   items manually, then track the order through Draft -> Pending ->
   In Progress -> Completed / Cancelled.
========================================================= */

const WORK_ORDER_STATUSES = ["Draft", "Pending", "In Progress", "Completed", "Cancelled"];

const WORK_ORDER_STATUS_META = {
  Draft: { color: "var(--faint)" },
  Pending: { color: "var(--warning-ink)" },
  "In Progress": { color: "var(--info-ink)" },
  Completed: { color: "var(--primary-ink)" },
  Cancelled: { color: "var(--danger-ink)" },
};

function WorkOrderStatusTag({ status }) {
  const meta = WORK_ORDER_STATUS_META[status] || WORK_ORDER_STATUS_META.Draft;
  return (
    <span className="tag" style={{ background: `${meta.color}1a`, color: meta.color }}>
      {status || "Draft"}
    </span>
  );
}

function WorkOrdersPage({ user }) {
  const navigate = useNavigate();
  const canEdit = hasAtLeast(user, "workorder", "edit");
  const canAdmin = hasAtLeast(user, "workorder", "admin");

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [estRefMap, setEstRefMap] = useState({});
  const [inspRefMap, setInspRefMap] = useState({});
  const [empMap, setEmpMap] = useState({});

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/work-orders");
      setItems(unwrapList(data, ["workOrders", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load work orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  /* Friendly refs for the linked inspection / estimate shown per row */
  useEffect(() => {
    const seqRef = (seq, prefix) => {
      const m = String(seq ?? "").match(/\d+/);
      return m ? `${prefix}-${String(m[0]).padStart(3, "0")}` : null;
    };
    api.get("/estimates")
      .then(({ data }) => {
        const map = {};
        unwrapList(data, ["estimates", "items", "data"]).forEach((e) => {
          map[String(getId(e))] = e.estimateNumber || seqRef(e.sequence_number, "EST") || getId(e);
        });
        setEstRefMap(map);
      })
      .catch(() => {});
    api.get("/inspections")
      .then(({ data }) => {
        const map = {};
        unwrapList(data, ["inspections", "items", "data"]).forEach((i) => {
          map[String(getId(i))] = i.inspectionNumber || seqRef(i.sequence_number, "INS") || getId(i);
        });
        setInspRefMap(map);
      })
      .catch(() => {});
    api.get("/employees")
      .then(({ data }) => {
        const map = {};
        unwrapList(data, ["employees", "items", "data"]).forEach((e) => {
          map[String(getId(e))] = e.name || getId(e);
        });
        setEmpMap(map);
      })
      .catch(() => {});
  }, []);

  const refOf = (w) => w.orderNumber || w.sequence_number || "—";
  const clientOf = (w) => w.clientName || getClientName(w.client) || "—";
  const vehicleOf = (w) => w.vehicleName || getFleetOptionLabel(w.fleet) || "—";
  const totalOf = (w) => Number(w.total_price ?? w.totalAmount ?? 0);
  const techOf = (w) => empMap[String(getId(w.technician))] || (typeof w.technician === "object" ? w.technician?.name : "") || "";

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return items.filter((w) => {
      const matchesQ =
        !q ||
        refOf(w).toLowerCase().includes(q) ||
        (w.clientName || "").toLowerCase().includes(q) ||
        (w.vehicleName || "").toLowerCase().includes(q) ||
        (w.packageName || "").toLowerCase().includes(q);
      const matchesStatus = !statusFilter || w.status === statusFilter;
      return matchesQ && matchesStatus;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, search, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = { Draft: 0, Pending: 0, "In Progress": 0, Completed: 0, Cancelled: 0 };
    items.forEach((w) => {
      if (counts[w.status] !== undefined) counts[w.status] += 1;
    });
    return counts;
  }, [items]);

  const remove = async (item) => {
    if (!canAdmin) return;
    const ok = await confirmAction({
      title: "Delete work order",
      message: `Delete ${refOf(item)}? This cannot be undone.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await api.delete(`/work-orders/${getId(item)}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed.");
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">WORKSHOP MANAGEMENT</span>
          <h2>
            Work Orders
            {!canEdit && <span className="tag tag-muted access-badge">View only</span>}
          </h2>
          <p>
            Work orders are created automatically when an inspection with issues is completed. Approve its estimate to
            release the job to the workshop floor.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canEdit && (
            <button className="primary-btn" onClick={() => navigate("/inspections")} title="Complete an inspection to generate work">
              <ClipboardCheck size={18} /> New Inspection → WO
            </button>
          )}
        </div>
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{items.length}</div>
          <div className="metric-label">Total Work Orders</div>
          <div className="metric-note muted">All jobs on the floor</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{statusCounts.Pending}</div>
          <div className="metric-label">Awaiting Approval</div>
          <div className="metric-note muted">Pending estimate sign-off</div>
        </div>
        <div className="metric-card metric-card--blue">
          <div className="metric-value">{statusCounts["In Progress"]}</div>
          <div className="metric-label">In Progress</div>
          <div className="metric-note muted">Approved &amp; being worked</div>
        </div>
        <div className="metric-card metric-card--success">
          <div className="metric-value">{statusCounts.Completed}</div>
          <div className="metric-label">Completed</div>
          <div className="metric-note muted">Ready for handover</div>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ref, client, vehicle or inspection..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={15} />
              </button>
            )}
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {WORK_ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="result-count">
            {filtered.length} of {items.length} {items.length === 1 ? "work order" : "work orders"}
          </span>
        </div>

        {error && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <div className="spinner" /> Loading work orders...
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck size={20} />}
            title={search || statusFilter ? "No matching work orders" : "No work orders yet"}
            text={
              search || statusFilter
                ? "Try a different search term or clear the status filter."
                : "Work orders are generated automatically when a vehicle inspection finds issues. Complete an inspection to get started."
            }
            action={
              !search && !statusFilter && canEdit ? (
                <button className="secondary-btn" onClick={() => navigate("/inspections")}>
                  <ClipboardCheck size={17} /> Go to Inspections
                </button>
              ) : null
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Client</th>
                  <th>Vehicle</th>
                  <th>Technician</th>
                  <th>Source</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={getId(item)} className="row-click" onClick={() => navigate(`/work-orders/${getId(item)}`)}>
                    <td>
                      <strong>{refOf(item)}</strong>
                      {item.inspectionId && (
                        <div className="cell-sub">
                          <button
                            className="link-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/inspections?view=${item.inspectionId}`);
                            }}
                          >
                            <ArrowUpRight size={12} /> {inspRefMap[String(item.inspectionId)] || item.inspectionId}
                          </button>
                        </div>
                      )}
                    </td>
                    <td>{clientOf(item)}</td>
                    <td>{vehicleOf(item)}</td>
                    <td>
                      {techOf(item) ? (
                        <span className="tag tag-slate">{techOf(item)}</span>
                      ) : (
                        <span className="tag tag-muted">Unassigned</span>
                      )}
                    </td>
                    <td>
                      {item.estimateId ? (
                        <button
                          className="link-btn"
                          title="Open linked estimate"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/estimates?focus=${item.estimateId}`);
                          }}
                        >
                          <FileText size={13} /> Estimate {estRefMap[String(item.estimateId)] || item.estimateId}
                        </button>
                      ) : item.packageName ? (
                        <span className="tag tag-slate">{item.packageName}</span>
                      ) : (
                        <span className="tag tag-muted">Manual</span>
                      )}
                    </td>
                    <td>{totalOf(item).toFixed(2)}</td>
                    <td>
                      <WorkOrderStatusTag status={item.status} />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row-actions">
                        <button
                          className="action-btn edit"
                          title="Open"
                          onClick={() => navigate(`/work-orders/${getId(item)}`)}
                        >
                          <ChevronRight size={16} />
                        </button>
                        {canAdmin && (
                          <button className="action-btn delete" title="Delete" onClick={() => remove(item)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

// Create/Edit page for a single Work Order. When `id` is present (editing
// an existing order) the form loads it and locks read-only fields down to
// the user's permission level; otherwise it's a blank "new work order"
// form. Selecting a Package copies its items into `items` as a fresh,
// independent local array — from that point on, editing quantities/prices
// here only ever changes this Work Order's own snapshot, never the
// Package itself.
function WorkOrderFormPage({ user }) {
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id;
  const isNew = !id;

  const canEdit = hasAtLeast(user, "workorder", "edit");
  const viewingOnly = !isNew && !canEdit;

  const [clients, setClients] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [packages, setPackages] = useState([]);
  const [products, setProducts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    client: "",
    fleet: "",
    package: "",
    items: [],
    consumedParts: [],
    notes: "",
    status: "Draft",
    sequence_number: "",
    orderNumber: "",
    inspectionId: "",
    estimateId: "",
    technician: "",
  });
  const [linkedInsp, setLinkedInsp] = useState(null);
  const [linkedEst, setLinkedEst] = useState(null);

  const [consumeModal, setConsumeModal] = useState(false);
  const [consumePartsList, setConsumePartsList] = useState([]);
  const [consumeLoading, setConsumeLoading] = useState(false);
  const [consumeError, setConsumeError] = useState("");
  const [consumeSearch, setConsumeSearch] = useState("");
  const setConsumeToast = (m) => { if (m) notify.success(m); };

  useEffect(() => {
    Promise.all([
      api.get("/clients"),
      api.get("/fleet"),
      api.get("/packages"),
      api.get("/products"),
      api.get("/employees"),
    ])
      .then(([c, f, p, pr, e]) => {
        setClients(unwrapList(c.data, ["clients", "items"]));
        setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
        setPackages(unwrapList(p.data, ["packages", "items"]));
        setProducts(unwrapList(pr.data, ["products", "items"]));
        setEmployees(unwrapList(e.data, ["employees", "items"]).filter((x) => x.status !== "inactive"));
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load form data."));
  }, []);

  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    api
      .get(`/work-orders/${id}`)
      .then(({ data }) => {
        const wo = data.workOrder || data;
        setForm({
          client: getId(wo.client),
          fleet: getId(wo.fleet),
          package: getId(wo.package) || "",
          items: (wo.items || []).map((it) => ({
            _id: it._id,
            product: getId(it.product) || "",
            name: it.name || "",
            quantity: it.quantity ?? 1,
            price: it.price ?? 0,
            total_price: it.total_price ?? 0,
          })),
          consumedParts: wo.consumedParts || [],
          notes: wo.notes || "",
          status: wo.status || "Draft",
          sequence_number: wo.sequence_number || "",
          orderNumber: wo.orderNumber || "",
          inspectionId: wo.inspectionId || "",
          estimateId: wo.estimateId || "",
          technician: getId(wo.technician) || "",
        });
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load this work order."))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  /* Fetch friendly refs for the linked inspection / estimate chips */
  useEffect(() => {
    const seqRef = (seq, prefix) => {
      const m = String(seq ?? "").match(/\d+/);
      return m ? `${prefix}-${String(m[0]).padStart(3, "0")}` : null;
    };
    if (form?.inspectionId) {
      api.get(`/inspections/${form.inspectionId}`)
        .then(({ data }) => {
          const rec = data.inspection || data;
          setLinkedInsp({
            id: form.inspectionId,
            label: rec.inspectionNumber || seqRef(rec.sequence_number, "INS") || "Inspection",
          });
        })
        .catch(() => {});
    } else {
      setLinkedInsp(null);
    }
    if (form?.estimateId) {
      api.get(`/estimates/${form.estimateId}`)
        .then(({ data }) => {
          const rec = data.estimate || data;
          setLinkedEst({
            id: form.estimateId,
            label: rec.estimateNumber || seqRef(rec.sequence_number, "EST") || "Estimate",
            status: rec.status || "",
          });
        })
        .catch(() => {});
    } else {
      setLinkedEst(null);
    }
  }, [form?.inspectionId, form?.estimateId]);

  const selectedFleet = fleets.find((x) => getId(x) === form.fleet) || null;
  const fleetOptions = form.client
    ? fleets.filter((f) => String(getId(f.client)) === String(form.client))
    : fleets;

  const onClientChange = (clientId) => {
    const stillValid = selectedFleet && String(getId(selectedFleet.client)) === String(clientId);
    setForm({ ...form, client: clientId, fleet: stillValid ? form.fleet : "" });
  };

  const onFleetChange = (fleetId) => {
    const fleet = fleets.find((x) => getId(x) === fleetId);
    const ownerId = fleet ? getId(fleet.client) : form.client;
    setForm({ ...form, fleet: fleetId, client: ownerId || form.client });
  };

  // Selecting a package COPIES its items into the local `items` array as
  // brand-new line objects (no shared references back to the Package's
  // own item list). Nothing from this point on writes back to the
  // Package — editing/removing a line here only changes this Work Order.
  const onPackageChange = (packageId) => {
    if (!packageId) {
      setForm({ ...form, package: "" });
      return;
    }
    const pkg = packages.find((p) => getId(p) === packageId);
    if (!pkg) {
      setForm({ ...form, package: packageId });
      return;
    }
    const pkgItems = (pkg.items || []).map((prod) => {
      const price = Number(prod.salePrice || 0);
      return {
        product: getId(prod),
        name: getProductName(prod),
        quantity: 1,
        price,
        total_price: price,
      };
    });
    setForm({ ...form, package: packageId, items: pkgItems });
  };

  const addItem = () => {
    setForm({
      ...form,
      items: [...form.items, { product: "", name: "", quantity: 1, price: 0, total_price: 0 }],
    });
  };

  const updateItem = (index, key, value) => {
    const items = [...form.items];
    const line = { ...items[index], [key]: value };

    if (key === "product") {
      const p = products.find((x) => getId(x) === value);
      if (p) {
        line.name = getProductName(p);
        line.price = Number(p.salePrice || 0);
      }
    }

    line.total_price = Number(line.quantity || 0) * Number(line.price || 0);
    items[index] = line;
    setForm({ ...form, items });
  };

  const removeItem = (index) => {
    setForm({ ...form, items: form.items.filter((_, i) => i !== index) });
  };

  const grandTotal = form.items.reduce(
    (sum, l) => sum + Number(l.total_price || (Number(l.quantity || 0) * Number(l.price || 0))),
    0
  );

  const save = async () => {
    if (!form.client || !form.fleet) return setError("Client and Vehicle are required.");
    if (form.items.length === 0) return setError("Add at least one item / service.");
    if (form.items.some((l) => !l.name.trim() || Number(l.quantity) <= 0)) {
      return setError("Every item needs a name and a valid quantity.");
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        client: form.client,
        fleet: form.fleet,
        package: form.package || null,
        items: form.items.map((l) => ({
          product: l.product || null,
          name: l.name.trim(),
          quantity: Number(l.quantity),
          price: Number(l.price),
          total_price: Number(l.total_price),
        })),
        notes: form.notes,
        status: form.status,
        technician: form.technician || null,
      };

      if (isNew) {
        const { data } = await api.post("/work-orders", payload);
        const wo = data.workOrder || data;
        navigate(`/work-orders/${getId(wo)}`, { replace: true });
      } else {
        await api.put(`/work-orders/${id}`, payload);
        navigate("/work-orders");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not save this work order.");
    } finally {
      setSaving(false);
    }
  };

  // Storable products that can be consumed, with live stock from /products.
  const consumableProducts = products.filter((p) => p.type === "Storable");
  const findProduct = (pid) => products.find((p) => String(getId(p)) === String(pid));
  const consumeLineError = (line) => {
    const prod = findProduct(line.product);
    const qty = Number(line.quantity);
    const stock = Number(prod?.stockQuantity || 0);
    if (!prod) return "Product no longer available.";
    if (line.quantity === "" || !(qty > 0)) return "Enter a quantity greater than 0.";
    if (qty > stock) return `Only ${stock} ${prod.unit || "pcs"} in stock.`;
    return "";
  };

  const addConsumePart = (prod) => {
    const pid = String(getId(prod));
    if (Number(prod.stockQuantity || 0) <= 0) return;
    setConsumeError("");
    setConsumePartsList((list) =>
      list.some((l) => String(l.product) === pid)
        ? list
        : [...list, { product: pid, quantity: 1, name: getProductName(prod) }]
    );
  };

  const updateConsumeQty = (pid, value) => {
    setConsumePartsList((list) =>
      list.map((l) => (String(l.product) === String(pid) ? { ...l, quantity: value } : l))
    );
  };

  const removeConsumePart = (pid) => {
    setConsumePartsList((list) => list.filter((l) => String(l.product) !== String(pid)));
  };

  const handleConsumeSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    setConsumeError("");

    if (consumePartsList.length === 0) {
      setConsumeError("Please select at least one part to consume.");
      return;
    }
    const firstBad = consumePartsList.find((l) => consumeLineError(l));
    if (firstBad) {
      setConsumeError(`${firstBad.name || "Part"}: ${consumeLineError(firstBad)}`);
      return;
    }

    setConsumeLoading(true);
    try {
      const parts = consumePartsList.map((l) => ({
        product: l.product,
        quantity: Number(l.quantity),
        name: l.name,
      }));
      const { data } = await api.post(`/work-orders/${id}/consume-parts`, { parts });
      const woParts = data.workOrder?.consumedParts;
      setForm((f) => ({
        ...f,
        consumedParts: Array.isArray(woParts) ? woParts : [...f.consumedParts, ...(data.consumedParts || [])],
      }));
      setConsumeModal(false);
      setConsumePartsList([]);
      setConsumeToast(data.message || "Parts consumed successfully.");
      setTimeout(() => setConsumeToast(""), 3500);
      // refresh live stock figures
      api
        .get("/products")
        .then((res) => setProducts(unwrapList(res.data, ["products", "items"])))
        .catch(() => {});
    } catch (err) {
      setConsumeError(err.response?.data?.message || "Failed to consume parts.");
      // stock may have changed – refresh so the figures shown are accurate
      api
        .get("/products")
        .then((res) => setProducts(unwrapList(res.data, ["products", "items"])))
        .catch(() => {});
    } finally {
      setConsumeLoading(false);
    }
  };

  if (loading) {
    return (
      <section className="panel">
        <div className="loading-state">
          <div className="spinner" /> Loading work order...
        </div>
      </section>
    );
  }

  // Manual work-order creation has been removed — orders are generated from
  // inspections/estimates, so this page only ever edits an existing record.
  if (isNew) {
    return <Navigate to="/work-orders" replace />;
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">WORK ORDERS {`/ ${form.sequence_number || form.orderNumber || "WO"}`}</span>
          <h2>{viewingOnly ? "View Work Order" : "Edit Work Order"}</h2>
          <p>Update status, items and consumed parts. Approve the linked estimate to release the job to the floor.</p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          {!isNew && canEdit && (
            <button className="primary-btn" onClick={() => {
              setConsumePartsList([]);
              setConsumeSearch("");
              setConsumeError("");
              setConsumeModal(true);
            }}>
              <Boxes size={17} /> Consume Parts
            </button>
          )}
          <button className="secondary-btn" onClick={() => navigate("/work-orders")}><ChevronLeft size={17} /> Back to list
          </button>
        </div>
      </section>

      {(form.inspectionId || form.estimateId) && (
        <div className="linked-records">
          <span className="linked-records-title">Linked records</span>
          {form.inspectionId && (
            <button
              className="linked-record-chip"
              title="Open the inspection that generated this work order"
              onClick={() => navigate(`/inspections?view=${form.inspectionId}`)}
            >
              <ClipboardCheck size={14} /> Inspection {linkedInsp?.label || form.inspectionId} <ArrowUpRight size={13} />
            </button>
          )}
          {form.estimateId && (
            <button
              className="linked-record-chip"
              title="Open the linked estimate for review or approval"
              onClick={() => navigate(`/estimates?focus=${form.estimateId}`)}
            >
              <FileText size={14} /> Estimate {linkedEst?.label || form.estimateId} <ArrowUpRight size={13} />
            </button>
          )}
          {form.fleet && (
            <button
              className="linked-record-chip"
              title="View this vehicle’s full service history"
              onClick={() => navigate(`/clients?vehicle=${form.fleet}`)}
            >
              <History size={14} /> Vehicle history <ArrowUpRight size={13} />
            </button>
          )}
          {linkedEst?.status && (
            <span className={`tag tag-${{ Approved: "green", Pending: "amber", Declined: "red", Draft: "slate" }[linkedEst.status] || "muted"}`}>
              Estimate {linkedEst.status}
            </span>
          )}
        </div>
      )}

      <section className="panel">
        {error && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        <div className="form-grid">
          <FormField
            field={{
              name: "client",
              label: "Client",
              required: true,
              type: "select",
              empty: "Select client",
              options: clients.map((x) => ({
                value: getId(x),
                label: `${getClientName(x)}${x.phone ? ` — ${x.phone}` : ""}`,
              })),
            }}
            value={form.client}
            onChange={onClientChange}
            disabled={viewingOnly}
          />

          <FormField
            field={{
              name: "fleet",
              label: "Vehicle",
              required: true,
              type: "select",
              empty: form.client ? "Select vehicle" : "Select client first",
              options: fleetOptions.map((x) => ({ value: getId(x), label: getFleetOptionLabel(x) })),
            }}
            value={form.fleet}
            onChange={onFleetChange}
            disabled={viewingOnly}
          />

          <FormField
            field={{
              name: "package",
              label: "Package (optional)",
              type: "select",
              empty: "No package — build manually",
              options: packages.map((p) => ({
                value: getId(p),
                label: `${getPackageName(p)} — ${Number(p.totalPrice || 0).toFixed(2)}`,
              })),
            }}
            value={form.package}
            onChange={onPackageChange}
            disabled={viewingOnly}
          />

          <FormField
            field={{
              name: "status",
              label: "Status",
              required: true,
              type: "select",
              options: WORK_ORDER_STATUSES.map((s) => ({ value: s, label: s })),
            }}
            value={form.status}
            onChange={(v) => setForm({ ...form, status: v })}
            disabled={viewingOnly}
          />

          <FormField
            field={{
              name: "technician",
              label: "Assign technician",
              type: "select",
              empty: "Unassigned",
              options: employees.map((x) => ({
                value: getId(x),
                label: `${x.name}${x.designation ? ` — ${x.designation}` : ""}`,
              })),
            }}
            value={form.technician}
            onChange={(v) => setForm({ ...form, technician: v })}
            disabled={viewingOnly}
          />
        </div>

        {form.package && (
          <div className="alert page-alert">
            <AlertCircle size={17} />
            Items were copied in from the selected package. You can freely add, remove or edit them below —
            this will never change the original package.
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item / Service</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Total Price</th>
                {!viewingOnly && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {form.items.map((line, index) => (
                <tr key={line._id || index}>
                  <td>
                    {viewingOnly ? (
                      line.name || "—"
                    ) : (
                      <select
                        value={line.product || ""}
                        onChange={(e) => updateItem(index, "product", e.target.value)}
                      >
                        <option value="">{line.name ? line.name : "Custom item (type below)"}</option>
                        {products.map((p) => (
                          <option key={getId(p)} value={getId(p)}>
                            {getProductName(p)}
                          </option>
                        ))}
                      </select>
                    )}
                    {!viewingOnly && !line.product && (
                      <input
                        className="item-name-input"
                        placeholder="Custom item name"
                        value={line.name}
                        onChange={(e) => updateItem(index, "name", e.target.value)}
                      />
                    )}
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) => updateItem(index, "quantity", e.target.value)}
                      disabled={viewingOnly}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.price}
                      onChange={(e) => updateItem(index, "price", e.target.value)}
                      disabled={viewingOnly}
                    />
                  </td>
                  <td>
                    <strong>{Number(line.total_price || 0).toFixed(2)}</strong>
                  </td>
                  {!viewingOnly && (
                    <td>
                      <button className="action-btn delete" type="button" onClick={() => removeItem(index)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {form.items.length === 0 && (
                <tr>
                  <td colSpan={viewingOnly ? 4 : 5} className="table-empty-cell">
                    No items yet. Pick a package above or add items manually.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="estimate-footer">
          {!viewingOnly && (
            <button className="secondary-btn" type="button" onClick={addItem}>
              <Plus size={17} /> Add Item
            </button>
          )}
          <div className="estimate-total">
            <span>Grand Total</span>
            <strong>{grandTotal.toFixed(2)}</strong>
          </div>
        </div>

        <label className="field full-field">
          <span>Notes</span>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Any additional notes for this work order..."
            disabled={viewingOnly}
          />
        </label>

        <div className="modal-actions">
          <button className="secondary-btn" type="button" onClick={() => navigate("/work-orders")}>
            {viewingOnly ? "Close" : "Cancel"}
          </button>
          {!viewingOnly && (
            <button className="primary-btn" type="button" disabled={saving} onClick={save}>
              <Save size={17} /> {saving ? "Saving..." : isNew ? "Create Work Order" : "Save changes"}
            </button>
          )}
        </div>
      </section>

      {!isNew && form.consumedParts && form.consumedParts.length > 0 && (
        <section className="panel table-panel" style={{ marginTop: "20px" }}>
          <div className="table-toolbar">
            <div>
              <strong>Consumed Parts History</strong>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Part / Product</th>
                  <th>Quantity Consumed</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {form.consumedParts.map((cp, idx) => (
                  <tr key={idx}>
                    <td>{cp.name}</td>
                    <td>{cp.quantity}</td>
                    <td>{new Date(cp.consumedAt || new Date()).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}


      {consumeModal && (() => {
        const cq = consumeSearch.trim().toLowerCase();
        const pickedIds = new Set(consumePartsList.map((l) => String(l.product)));
        const available = consumableProducts.filter(
          (p) =>
            !cq ||
            [getProductName(p), p.sku, p.category].some((v) => String(v || "").toLowerCase().includes(cq))
        );
        const hasLineErrors = consumePartsList.some((l) => consumeLineError(l));
        return (
          <Modal
            title="Consume Parts"
            size="xl"
            onClose={() => !consumeLoading && setConsumeModal(false)}
          >
            <div className="consume-body">
              {consumeError && (
                <div className="alert error">
                  <AlertCircle size={17} />
                  {consumeError}
                </div>
              )}
              <p className="consume-help">
                Pick parts from inventory and set the quantity used on this work order. Stock is deducted
                permanently when you confirm.
              </p>

              <div className="consume-grid">
                <section className="consume-col">
                  <h4>Available parts <span>({available.length})</span></h4>
                  <div className="item-picker-search">
                    <Search size={15} />
                    <input
                      placeholder="Search by name, SKU or category..."
                      value={consumeSearch}
                      onChange={(e) => setConsumeSearch(e.target.value)}
                    />
                    {consumeSearch && (
                      <button type="button" onClick={() => setConsumeSearch("")} aria-label="Clear search">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <div className="consume-available">
                    {consumableProducts.length === 0 ? (
                      <div className="multiselect-empty">No stock-tracked (Storable) products found.</div>
                    ) : available.length === 0 ? (
                      <div className="multiselect-empty">No parts match "{consumeSearch}".</div>
                    ) : (
                      available.map((p) => {
                        const stock = Number(p.stockQuantity || 0);
                        const picked = pickedIds.has(String(getId(p)));
                        const out = stock <= 0;
                        return (
                          <div className={`consume-part ${out ? "is-out" : ""}`} key={getId(p)}>
                            <div className="consume-part-info">
                              <strong>{getProductName(p)}</strong>
                              <div className="pk-sub">
                                {p.sku ? `SKU: ${p.sku} · ` : ""}{p.category || "General"}
                              </div>
                            </div>
                            <span className={out ? "pk-stock out" : stock <= Number(p.minimumStockLevel || 0) ? "pk-stock low" : "pk-stock ok"}>
                              {out ? "Out of stock" : `${stock} ${p.unit || "pcs"}`}
                            </span>
                            <button
                              type="button"
                              className="secondary-btn consume-add"
                              disabled={out || picked}
                              onClick={() => addConsumePart(p)}
                            >
                              {picked ? "Added" : <><Plus size={14} /> Add</>}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                <section className="consume-col">
                  <h4>Selected parts <span>({consumePartsList.length})</span></h4>
                  {consumePartsList.length === 0 ? (
                    <div className="multiselect-empty consume-empty">
                      No parts selected yet. Use "Add" on a part to start.
                    </div>
                  ) : (
                    <div className="consume-selected">
                      {consumePartsList.map((l) => {
                        const prod = findProduct(l.product);
                        const stock = Number(prod?.stockQuantity || 0);
                        const err = consumeLineError(l);
                        return (
                          <div className={`consume-line ${err ? "invalid-line" : ""}`} key={l.product}>
                            <div className="consume-line-top">
                              <div className="consume-part-info">
                                <strong>{l.name}</strong>
                                <div className="pk-sub">Available: {stock} {prod?.unit || "pcs"}</div>
                              </div>
                              <input
                                type="number"
                                className={err ? "invalid" : ""}
                                min="0.01"
                                max={stock}
                                step="any"
                                value={l.quantity}
                                aria-label={`Quantity for ${l.name}`}
                                onChange={(e) => updateConsumeQty(l.product, e.target.value)}
                              />
                              <button
                                type="button"
                                className="action-btn delete"
                                title="Remove"
                                onClick={() => removeConsumePart(l.product)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                            {err && <div className="consume-line-error">{err}</div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>

            <div className="consume-footer">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setConsumeModal(false)}
                disabled={consumeLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={handleConsumeSubmit}
                disabled={consumeLoading || consumePartsList.length === 0 || hasLineErrors}
              >
                {consumeLoading
                  ? "Consuming..."
                  : `Confirm & Consume${consumePartsList.length ? ` (${consumePartsList.length})` : ""}`}
              </button>
            </div>
          </Modal>
        );
      })()}
    </>
  );
}

/* =========================================================
   EMPLOYEES
========================================================= */

function EmployeesPage({ user }) {
  const navigate = useNavigate();
  const canEdit = hasAtLeast(user, "employee", "edit");
  const canDelete = hasAtLeast(user, "employee", "admin");

  const [items, setItems] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const emptyForm = {
    name: "",
    designation: "Mechanic",
    phone: "",
    email: "",
    speciality: "",
    mechanicHourlyRate: "false",
    hourlyRate: "",
    status: "active",
  };
  const [form, setForm] = useState(emptyForm);

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/employees"), api.get("/work-orders"), api.get("/time-entries")])
      .then(([eRes, wRes, tRes]) => {
        setItems(unwrapList(eRes.data, ["employees", "items"]));
        setWorkOrders(unwrapList(wRes.data, ["workOrders", "items"]));
        setTimeEntries(unwrapList(tRes.data, ["timeEntries", "items"]));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const entryMins = (t) => (t.durationMinutes != null ? Number(t.durationMinutes) : t.hours != null ? Number(t.hours) * 60 : 0);
  const jobsFor = (empId) => workOrders.filter((w) => String(getId(w.technician)) === String(empId));
  const openJobsFor = (empId) => jobsFor(empId).filter((w) => ["Draft", "Pending", "In Progress"].includes(w.status));
  const minsFor = (empId) => timeEntries.filter((t) => String(getId(t.employee)) === String(empId)).reduce((s, t) => s + entryMins(t), 0);
  const hoursFmt = (mins) => (mins ? `${Math.floor(mins / 60)}h ${Math.round(mins % 60) ? `${Math.round(mins % 60)}m` : ""}`.trim() : "—");
  const isHourly = (e) => e.mechanicHourlyRate === true || e.mechanicHourlyRate === "true";
  const designationOf = (e) => e.designation || "—";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((e) => {
      const hay = `${e.name} ${e.designation} ${e.speciality} ${e.phone} ${e.email}`.toLowerCase();
      const matchesQ = !q || hay.includes(q);
      const matchesStatus = !statusFilter || (statusFilter === "active" ? e.status !== "inactive" : e.status === "inactive");
      return matchesQ && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setModal(true);
  };

  const openEdit = (e) => {
    setEditing(e);
    setForm({
      name: e.name || "",
      designation: e.designation || "Mechanic",
      phone: e.phone || "",
      email: e.email || "",
      speciality: e.speciality || "",
      mechanicHourlyRate: isHourly(e) ? "true" : "false",
      hourlyRate: e.hourlyRate != null ? String(e.hourlyRate) : "",
      status: e.status || "active",
    });
    setFormError("");
    setModal(true);
  };

  const save = async (e2) => {
    e2.preventDefault();
    if (!form.name.trim()) { setFormError("Full name is required."); return; }
    if (!form.phone.trim()) { setFormError("Phone number is required."); return; }
    if (form.mechanicHourlyRate === "true" && !(Number(form.hourlyRate) > 0)) {
      setFormError("Enter an hourly rate greater than 0 for hourly-paid technicians.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        name: form.name.trim(),
        designation: form.designation,
        phone: form.phone.trim(),
        email: form.email.trim(),
        speciality: form.speciality.trim(),
        mechanicHourlyRate: form.mechanicHourlyRate === "true",
        hourlyRate: form.mechanicHourlyRate === "true" ? Number(form.hourlyRate) : 0,
        status: form.status,
      };
      if (editing) {
        await api.put(`/employees/${getId(editing)}`, payload);
        notify.success("Technician updated");
      } else {
        await api.post("/employees", payload);
        notify.success("Technician added");
      }
      setModal(false);
      load();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const remove = async (e) => {
    const open = openJobsFor(getId(e)).length;
    if (open > 0) {
      notify.error(`Cannot delete ${e.name} — ${open} open work order${open === 1 ? " is" : "s are"} still assigned. Reassign them first.`);
      return;
    }
    const ok = await confirmAction({
      title: `Delete ${e.name}?`,
      message: "The technician record will be permanently removed. Logged time entries keep their history.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await api.delete(`/employees/${getId(e)}`);
      notify.success("Technician deleted");
      if (detailId === getId(e)) setDetailId(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const DESIGNATIONS = ["Senior Technician", "Junior Technician", "Supervisor", "Mechanic", "Electrician", "Diagnostic Specialist", "Bodywork Specialist", "Apprentice"];

  const detail = detailId ? items.find((e) => getId(e) === String(detailId)) : null;

  return (
    <>
      <section className="page-heading">
        <div>
          <h2>Technicians</h2>
          <p>Team profiles, pay rates, assigned jobs and logged hours</p>
        </div>
        {canEdit && (
          <button className="primary-btn" onClick={openCreate}><UserCog size={17} /> Add Technician</button>
        )}
      </section>

      <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 16 }}>
        <StatCard label="Technicians" value={items.length} />
        <StatCard label="Active" value={items.filter((e) => e.status !== "inactive").length} />
        <StatCard label="Open job assignments" value={items.reduce((s, e) => s + openJobsFor(getId(e)).length, 0)} note="draft + pending + in progress" />
        <StatCard label="Hours logged" value={hoursFmt(timeEntries.reduce((s, t) => s + entryMins(t), 0))} note="all time entries" />
      </div>

      {loading ? <SkeletonTable rows={4} /> : filtered.length === 0 && !search && !statusFilter ? (
        <section className="panel table-panel">
          <EmptyState
            icon={<UserCog size={20} />}
            title="No technicians yet"
            text="Add your team to assign them work orders and track their hours."
            action={canEdit ? (
              <button className="primary-btn" onClick={openCreate}><UserCog size={17} /> Add Technician</button>
            ) : null}
          />
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, designation, speciality or phone..." />
              {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
            </div>
            <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <span className="result-count">{filtered.length} of {items.length} technicians</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Contact</th>
                  <th>Pay</th>
                  <th>Assigned jobs</th>
                  <th>Hours logged</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => {
                  const open = openJobsFor(getId(e)).length;
                  return (
                    <tr key={getId(e)} className="row-click" onClick={() => setDetailId(getId(e))}>
                      <td>
                        <strong>{e.name}</strong>
                        <div className="cell-sub">{[designationOf(e), e.speciality].filter((v) => v && v !== "—").join(" · ")}</div>
                      </td>
                      <td>
                        {e.phone || "—"}
                        {e.email && <div className="cell-sub">{e.email}</div>}
                      </td>
                      <td>
                        {isHourly(e) && Number(e.hourlyRate) > 0 ? (
                          <span className="tag tag-blue">{Number(e.hourlyRate).toFixed(0)}/hr</span>
                        ) : !isHourly(e) && Number(e.hourlyRate) > 0 ? (
                          <span className="tag tag-muted">{Number(e.hourlyRate).toFixed(0)} rate</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <strong>{jobsFor(getId(e)).length}</strong>
                        {open > 0 && <span className="tag tag-amber" style={{ marginLeft: 6 }}>{open} open</span>}
                      </td>
                      <td><strong>{hoursFmt(minsFor(getId(e)))}</strong></td>
                      <td><span className={`tag ${e.status === "inactive" ? "tag-muted" : "tag-green"}`}>{e.status === "inactive" ? "Inactive" : "Active"}</span></td>
                      <td className="actions-col" onClick={(e2) => e2.stopPropagation()}>
                        <div className="row-actions">
                          <button className="action-btn" title="View profile" onClick={() => setDetailId(getId(e))}><Eye size={14} /></button>
                          {canEdit && <button className="action-btn edit" title="Edit" onClick={() => openEdit(e)}><Pencil size={14} /></button>}
                          {canDelete && <button className="action-btn delete" title="Delete" onClick={() => remove(e)}><Trash2 size={14} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modal && (
        <Modal
          title={editing ? `Edit ${editing.name}` : "New technician"}
          subtitle="Profile, designation and mechanic pay rate"
          size="lg"
          onClose={() => !saving && setModal(false)}
        >
          <form onSubmit={save} style={{ padding: "16px 18px" }}>
            {formError && (
              <div className="alert page-alert" style={{ marginBottom: 12 }}>
                <AlertCircle size={17} /> {formError}
              </div>
            )}
            <div className="detail-grid">
              <label className="field" style={{ margin: 0 }}>
                <span>Full name *</span>
                <input required value={form.name} onChange={(e2) => setForm({ ...form, name: e2.target.value })} placeholder="e.g. Bilal Ahmed" />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Designation *</span>
                <select required value={form.designation} onChange={(e2) => setForm({ ...form, designation: e2.target.value })}>
                  {DESIGNATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Speciality</span>
                <input value={form.speciality} onChange={(e2) => setForm({ ...form, speciality: e2.target.value })} placeholder="e.g. Brakes & Suspension" />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Phone *</span>
                <input required value={form.phone} onChange={(e2) => setForm({ ...form, phone: e2.target.value })} placeholder="300 1234567" />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Email</span>
                <input type="email" value={form.email} onChange={(e2) => setForm({ ...form, email: e2.target.value })} />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Paid hourly?</span>
                <select value={form.mechanicHourlyRate} onChange={(e2) => setForm({ ...form, mechanicHourlyRate: e2.target.value })}>
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </label>
              {form.mechanicHourlyRate === "true" && (
                <label className="field" style={{ margin: 0 }}>
                  <span>Hourly rate *</span>
                  <input type="number" min="0" step="0.01" required value={form.hourlyRate} onChange={(e2) => setForm({ ...form, hourlyRate: e2.target.value })} placeholder="e.g. 500" />
                </label>
              )}
              <label className="field" style={{ margin: 0 }}>
                <span>Status</span>
                <select value={form.status} onChange={(e2) => setForm({ ...form, status: e2.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button type="button" className="secondary-btn" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add technician"}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal
          title={detail.name}
          subtitle={`${designationOf(detail)}${detail.speciality ? ` · ${detail.speciality}` : ""}`}
          size="lg"
          onClose={() => setDetailId(null)}
        >
          <div style={{ padding: "16px 18px" }}>
            <div className="detail-grid" style={{ marginBottom: 16 }}>
              <div className="detail-item"><span className="detail-label">Phone</span><span className="detail-value">{detail.phone || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Email</span><span className="detail-value">{detail.email || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Pay</span><span className="detail-value">{isHourly(detail) && Number(detail.hourlyRate) > 0 ? `${Number(detail.hourlyRate).toFixed(2)}/hr (hourly)` : Number(detail.hourlyRate) > 0 ? Number(detail.hourlyRate).toFixed(2) : "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Status</span><span className="detail-value">{detail.status === "inactive" ? "Inactive" : "Active"}</span></div>
            </div>

            <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 16 }}>
              <StatCard label="Assigned jobs" value={jobsFor(getId(detail)).length} note={`${openJobsFor(getId(detail)).length} open`} />
              <StatCard label="Hours logged" value={hoursFmt(minsFor(getId(detail)))} note={`${timeEntries.filter((t) => String(getId(t.employee)) === String(getId(detail))).length} entries`} />
              <StatCard label="Est. labour value" value={isHourly(detail) && Number(detail.hourlyRate) > 0 ? ((minsFor(getId(detail)) / 60) * Number(detail.hourlyRate)).toFixed(0) : "—"} note="hours × rate" />
            </div>

            <strong style={{ fontSize: 13 }}>Assigned work orders</strong>
            {jobsFor(getId(detail)).length === 0 ? (
              <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>
                No work orders assigned — assign one from the work order form's "Assign technician" field.
              </p>
            ) : (
              <div className="table-wrap" style={{ marginTop: 8, border: "1px solid var(--border)", borderRadius: 10 }}>
                <table>
                  <thead>
                    <tr><th>Order</th><th>Vehicle</th><th>Total</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {jobsFor(getId(detail)).slice(0, 6).map((w) => (
                      <tr key={getId(w)} className="row-click" onClick={() => { setDetailId(null); navigate(`/work-orders/${getId(w)}`); }}>
                        <td><strong>{w.orderNumber || w.sequence_number || "—"}</strong></td>
                        <td>{w.vehicleName || w.clientName || "—"}</td>
                        <td>{Number(w.total_price ?? w.totalAmount ?? 0).toFixed(2)}</td>
                        <td><WorkOrderStatusTag status={w.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              {canEdit && (
                <button className="secondary-btn" onClick={() => { setDetailId(null); openEdit(detail); }}>
                  <Pencil size={15} /> Edit profile
                </button>
              )}
              <button className="secondary-btn" onClick={() => setDetailId(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   USERS & ACCESS (OWNER ONLY)
========================================================= */

function emptyPermissions() {
  const result = {};
  PERMISSION_MODULES.forEach((m) => {
    result[m.key] = "none";
  });
  return result;
}

function UsersPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const setToast = (m) => { if (m) notify.success(m); };

  // Seat usage, straight from the subscription — shown so the owner always
  // knows how many seats are used/remaining before they hit the limit.
  const [usage, setUsage] = useState(null);
  const loadUsage = async () => {
    try {
      const { data } = await api.get("/subscriptions/me");
      setUsage(data.usage || null);
    } catch (_) {
      // Non-fatal: the Users list itself still works without this banner.
    }
  };

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [permissions, setPermissions] = useState(emptyPermissions());

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/users");
      setItems(unwrapList(data, ["users", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadUsage();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setEmail("");
    setPassword("");
    setPermissions(emptyPermissions());
    setFormError("");
    setModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setName(item.name || "");
    setEmail(item.email || "");
    setPassword("");
    setPermissions({ ...emptyPermissions(), ...(item.permissions || {}) });
    setFormError("");
    setModal(true);
  };

  const setModulePermission = (key, level) => {
    setPermissions((prev) => ({ ...prev, [key]: level }));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      const payload = { name, email, permissions };
      if (password) payload.password = password;

      if (editing) {
        await api.put(`/users/${editing._id}`, payload);
        setToast("User updated successfully.");
      } else {
        if (!password) {
          setFormError("A password is required to create a new user.");
          setSaving(false);
          return;
        }
        payload.password = password;
        await api.post("/users", payload);
        setToast("User created successfully.");
      }

      setModal(false);
      await load();
      await loadUsage();
    } catch (err) {
      setFormError(err.response?.data?.message || "Save failed. Please check the details.");
      if (err.response?.data?.usage) setUsage(err.response.data.usage);
    } finally {
      setSaving(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  const toggleStatus = async (item) => {
    try {
      await api.put(`/users/${item._id}`, {
        status: item.status === "inactive" ? "active" : "inactive",
      });
      await load();
      await loadUsage();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update status.");
    }
  };

  const remove = async (item) => {
    if (!(await confirmAction(`Remove ${item.name}? They will no longer be able to sign in.`))) return;

    try {
      await api.delete(`/users/${item._id}`);
      setToast("User removed successfully.");
      await load();
      await loadUsage();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed.");
    } finally {
      setTimeout(() => setToast(""), 2500);
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">ACCESS CONTROL</span>
          <h2>Users</h2>
          <p>Invite staff logins and control exactly what each person can view, edit or administer.</p>
        </div>
        <div className="flex gap-2">
          <button className="secondary-btn" onClick={() => navigate("/billing")}>
            <CreditCard size={16} /> Manage Plan
          </button>
          <button
            className="primary-btn"
            onClick={usage && usage.seatsRemaining <= 0 ? () => navigate("/billing") : openCreate}
          >
            <Plus size={18} /> Add User
          </button>
        </div>
      </section>

      {usage && (
        <section className={`seat-usage-banner ${usage.seatsRemaining <= 0 ? "seat-usage-full" : ""}`}>
          <div>
            <strong>{usage.usersUsed}</strong> of <strong>{usage.seats}</strong> seats used
            {" "}&middot;{" "}
            <strong>{usage.seatsRemaining}</strong> remaining
          </div>
          {usage.seatsRemaining <= 0 && (
            <button className="secondary-btn" onClick={() => navigate("/billing")}>
              Upgrade plan
            </button>
          )}
        </section>
      )}

      <section className="panel table-panel">
        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}

        {loading ? (
          <div className="loading-state"><div className="spinner" /> Loading users...</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Shield size={20} /></div>
            <h3>No staff users yet</h3>
            <p>Add a staff login and choose exactly which modules they can access.</p>
            <button className="secondary-btn" onClick={openCreate}><Plus size={17} /> Add now</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Access</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const grantedCount = PERMISSION_MODULES.filter(
                    (m) => (item.permissions?.[m.key] || "none") !== "none"
                  ).length;

                  return (
                    <tr key={item._id}>
                      <td><strong>{item.name}</strong></td>
                      <td>{item.email}</td>
                      <td>
                        <span className="tag">
                          {grantedCount === 0
                            ? "No module access"
                            : `${grantedCount} of ${PERMISSION_MODULES.length} modules`}
                        </span>
                      </td>
                      <td>
                        <span className={`tag ${item.status === "inactive" ? "tag-muted" : ""}`}>
                          {item.status === "inactive" ? "Disabled" : "Active"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="action-btn edit" title="Edit permissions" onClick={() => openEdit(item)}>
                            <Pencil size={16} />
                          </button>
                          <button
                            className="action-btn edit"
                            title={item.status === "inactive" ? "Enable login" : "Disable login"}
                            onClick={() => toggleStatus(item)}
                          >
                            <KeyRound size={16} />
                          </button>
                          <button className="action-btn delete" title="Remove" onClick={() => remove(item)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>


      {modal && (
        <Modal
          title={editing ? `Edit ${editing.name}` : "Add User"}
          onClose={() => setModal(false)}
        >
          <form onSubmit={save} className="form-grid">
            {formError && (
              <div className="alert error form-error">
                <AlertCircle size={17} />
                {formError}
              </div>
            )}

            <FormField
              field={{ name: "name", label: "Full name", required: true, placeholder: "e.g. Sara Ahmed" }}
              value={name}
              onChange={setName}
            />

            <FormField
              field={{ name: "email", label: "Email", type: "email", required: true, placeholder: "staff@example.com" }}
              value={email}
              onChange={setEmail}
            />

            <FormField
              field={{
                name: "password",
                label: editing ? "New password (leave blank to keep current)" : "Password",
                type: "password",
                required: !editing,
                placeholder: "Minimum 6 characters",
              }}
              value={password}
              onChange={setPassword}
            />

            <div className="full-field">
              <span className="permission-grid-label">Module access</span>
              <div className="permission-grid">
                {PERMISSION_MODULES.map((m) => (
                  <div className="permission-row" key={m.key}>
                    <span>{m.label}</span>
                    <select
                      value={permissions[m.key]}
                      onChange={(e) => setModulePermission(m.key, e.target.value)}
                    >
                      {["none", "view", "edit", "admin"].map((level) => (
                        <option key={level} value={level}>
                          {PERMISSION_LEVEL_LABELS[level]}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setModal(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save changes" : "Create user"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   PLAN CARDS (shared by the public Pricing page and in-app Billing page)
========================================================= */

/* =========================================================
   SUBSCRIPTION SUMMARY HELPERS
========================================================= */

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function daysRemaining(expiryDate) {
  if (!expiryDate) return null;
  const ms = new Date(expiryDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

function subscriptionStatusLabel(status) {
  if (status === "active") return "Active";
  if (status === "pending") return "Pending";
  if (status === "expired") return "Expired";
  if (status === "cancelled") return "Cancelled";
  return "—";
}

/* =========================================================
   TRIAL STICKY BANNER (shown on the Dashboard while on the
   3-hour temporary access window)
========================================================= */

function TrialStickyBanner({ trialExpiresAt }) {
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000 * 30);
    return () => clearInterval(id);
  }, []);

  if (!trialExpiresAt) return null;

  const msRemaining = new Date(trialExpiresAt).getTime() - now;
  if (msRemaining <= 0) return null;

  return (
    <div className="trial-sticky-banner">
      <div className="trial-sticky-banner-text">
        <Clock3 size={17} />
        <span>
          You have <strong>{formatCountdown(msRemaining)}</strong> of temporary access remaining.
        </span>
      </div>

      <button className="primary-btn trial-sticky-cta" onClick={() => navigate("/subscription")}>
        Subscribe Now
      </button>
    </div>
  );
}

/* =========================================================
   DASHBOARD SUBSCRIPTION CARD (small panel)
========================================================= */

function DashboardSubscriptionCard({ user }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!isOwner(user)) return;
    api.get("/subscriptions/me").then(({ data }) => setData(data)).catch(() => { });
  }, [user]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000 * 30);
    return () => clearInterval(id);
  }, []);

  if (!isOwner(user) || !data) return null;

  const access = data.access || {};
  const subscription = data.subscription;
  const isSubscriptionActive = access.accessType === "subscription" && subscription;

  return (
    <div className="panel subscription-card">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">SUBSCRIPTION</span>
          <h3>{isSubscriptionActive ? "Current Subscription" : "Trial Access"}</h3>
        </div>
        <CreditCard size={20} />
      </div>

      {isSubscriptionActive ? (
        <div className="subscription-card-body">
          <strong>Workshop Management SaaS</strong>
          <div className="subscription-card-rows">
            <span>Users: <strong>{subscription.seats}</strong></span>
            <span>
              Status: <span className="tag">{subscriptionStatusLabel(subscription.status)}</span>
            </span>
            <span>Expires: <strong>{formatDate(subscription.expiryDate)}</strong></span>
            <span>Remaining: <strong>{daysRemaining(subscription.expiryDate)} Days</strong></span>
          </div>
          <button className="secondary-btn" onClick={() => navigate("/billing")}>
            Manage Subscription
          </button>
        </div>
      ) : access.accessType === "trial" ? (
        <div className="subscription-card-body">
          <strong>
            {formatCountdown(Math.max(0, new Date(access.trialExpiresAt).getTime() - now))} Remaining
          </strong>
          <p className="muted-text">Your 3-hour temporary access is active.</p>
          <button className="primary-btn" onClick={() => navigate("/subscription")}>
            Subscribe Now
          </button>
        </div>
      ) : (
        <div className="subscription-card-body">
          <strong>No active access</strong>
          <button className="primary-btn" onClick={() => navigate("/subscription")}>
            Subscribe Now
          </button>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   STANDALONE SUBSCRIPTION PAGE — /subscription
   Works outside the Workshop Dashboard: reachable pre-login (shows
   pricing) and post-login (lets the owner actually purchase). There is
   only ONE plan — Workshop Management SaaS, priced per user/month.
========================================================= */

const DURATION_OPTIONS = [1, 2, 3, 6, 12];

/* =========================================================
   REDEEM SUBSCRIPTION CODE FLOW — public, no login required.

   Used on the standalone /subscription page for visitors who already
   purchased a subscription code and clicked "View Subscription" from
   the landing page. Gate: verify the email by OTP first, THEN reveal
   the subscription-code field, THEN validate/activate it through the
   existing backend (POST /subscriptions/redeem, which reuses the same
   activation logic as the in-app /activate flow). On success the
   response logs the user straight in, same shape as /auth/login.
========================================================= */

function RedeemSubscriptionFlow({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [step, setStep] = useState("email"); // email -> otp -> code -> success
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [subCode, setSubCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [successData, setSuccessData] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const sendCode = async (isResend) => {
    setError("");
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/subscriptions/verify/send-code", {
        email: email.trim(),
      });
      setDevCode(data.code || "");
      setCooldown(data.resendAfterSeconds || 45);
      if (!isResend) setStep("otp");
    } catch (err) {
      if (err.response?.status === 429 && err.response?.data?.retryAfterSeconds) {
        setCooldown(err.response.data.retryAfterSeconds);
      }
      setError(err.response?.data?.message || "Could not send a verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    if (!otp.trim()) {
      setError("Please enter the verification code sent to your email.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/subscriptions/verify/confirm-code", {
        email: email.trim(),
        code: otp.trim(),
      });
      setVerificationToken(data.verificationToken);
      setError("");
      setStep("code");
    } catch (err) {
      setError(err.response?.data?.message || "Could not verify that code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const redeem = async (e) => {
    e.preventDefault();
    setError("");
    if (!subCode.trim()) {
      setError("Please enter your subscription code.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/subscriptions/redeem", {
        email: email.trim(),
        verificationToken,
        code: subCode.trim(),
      });
      onAuthSuccess?.(data);
      setSuccessData(data.subscription);
      setStep("success");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not activate your subscription. Please check your code and try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel subscription-summary redeem-panel" style={{ maxWidth: 420 }}>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">ALREADY SUBSCRIBED?</span>
          <h3>Activate with your subscription code</h3>
        </div>
        <KeyRound size={20} />
      </div>

      <div className="redeem-steps-indicator">
        <span className={step === "email" ? "active" : "done"}>1. Email</span>
        <span className={step === "otp" ? "active" : ["code", "success"].includes(step) ? "done" : ""}>
          2. Verify
        </span>
        <span className={step === "code" ? "active" : step === "success" ? "done" : ""}>3. Activate</span>
      </div>

      {error && (
        <div className="alert error" style={{ marginTop: 12 }}>
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {step === "email" && (
        <form
          className="form-stack"
          style={{ marginTop: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            sendCode(false);
          }}
        >
          <p className="muted-text">
            Enter the email address you used to purchase your subscription. We'll send a
            verification code before you can activate it.
          </p>
          <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@gmail.com" />
          <button className="primary-btn full" disabled={busy}>
            {busy ? "Sending..." : (
              <>
                <Mail size={16} /> Send Verification Code
              </>
            )}
          </button>
        </form>
      )}

      {step === "otp" && (
        <form className="form-stack" style={{ marginTop: 14 }} onSubmit={verifyOtp}>
          <p className="muted-text">
            Enter the 6-digit code we sent to <strong>{email}</strong>.
          </p>
          <Field label="Verification Code" value={otp} onChange={setOtp} placeholder="123456" />
          {devCode && (
            <p className="muted-text" style={{ fontSize: 11 }}>
              Email delivery isn't configured on this server — your test code is <strong>{devCode}</strong>.
            </p>
          )}
          <button className="primary-btn full" disabled={busy}>
            {busy ? "Verifying..." : "Verify Code"}
          </button>
          <button
            type="button"
            className="secondary-btn full"
            disabled={busy || cooldown > 0}
            onClick={() => sendCode(true)}
          >
            <RefreshCw size={14} /> {cooldown > 0 ? `Resend Code (${cooldown}s)` : "Resend Code"}
          </button>
          <div className="auth-switch" style={{ marginTop: 4, paddingTop: 0, borderTop: "none" }}>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setOtp("");
                setError("");
              }}
            >
              Use a different email
            </button>
          </div>
        </form>
      )}

      {step === "code" && (
        <form className="form-stack" style={{ marginTop: 14 }} onSubmit={redeem}>
          <div className="alert" style={{ background: "var(--success-soft)", color: "var(--success-ink)", border: "1px solid var(--primary-border)" }}>
            <CheckCircle2 size={16} /> Email verified — enter your subscription code to activate.
          </div>
          <Field
            label="Subscription Code"
            value={subCode}
            onChange={setSubCode}
            placeholder="WS-XXXX-XXXX-XX"
          />
          <button className="primary-btn full" disabled={busy}>
            {busy ? "Activating..." : "Activate Subscription"}
          </button>
        </form>
      )}

      {step === "success" && successData && (
        <div className="redeem-success">
          <CheckCircle2 size={32} color="#0f766e" />
          <h4>Subscription activated!</h4>
          <div className="detail-grid" style={{ marginTop: 10 }}>
            <div><span>Users</span><strong>{successData.seats}</strong></div>
            <div><span>Expiry Date</span><strong>{formatDate(successData.expiryDate)}</strong></div>
            <div><span>Status</span><strong className="tag">{subscriptionStatusLabel(successData.status)}</strong></div>
          </div>
          <button className="primary-btn full" style={{ marginTop: 14 }} onClick={() => navigate("/dashboard")}>
            Continue to Dashboard
          </button>
        </div>
      )}
    </div>
  );
}

function SubscriptionPage({ user, expiredMessage, onAuthSuccess }) {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seats, setSeats] = useState(1);
  const [durationMonths, setDurationMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [purchaseResult, setPurchaseResult] = useState(null);
  const [purchaseOtp, setPurchaseOtp] = useState("");

  const isLoggedIn = Boolean(user);

  useEffect(() => {
    const calls = [api.get("/subscriptions/plan")];
    if (isLoggedIn) calls.push(api.get("/subscriptions/me"));

    Promise.all(calls)
      .then(([planRes, meRes]) => {
        setPlan(planRes.data.plan);
        if (meRes) {
          setMe(meRes.data);
          if (meRes.data.subscription?.seats) setSeats(meRes.data.subscription.seats);
          if (meRes.data.subscription?.durationMonths) setDurationMonths(meRes.data.subscription.durationMonths);
        }
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, [isLoggedIn]);

  const pricePerUser = plan?.pricePerUser || 0;
  const totalAmount = Number((pricePerUser * Math.max(1, seats) * durationMonths).toFixed(2));

  const today = new Date();
  const estimatedExpiry = new Date(today);
  estimatedExpiry.setMonth(estimatedExpiry.getMonth() + durationMonths);

  const subscribe = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/subscriptions/purchase", {
        seats: Math.max(1, Number(seats) || 1),
        durationMonths,
      });
      setPurchaseResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not process your subscription. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmPurchase = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/subscriptions/activate-otp", { otp: purchaseOtp });
      setPurchaseResult({ subscription: data.subscription, activated: true });
    } catch (err) {
      setError(err.response?.data?.message || "Could not confirm the subscription OTP.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pricing-page">
      <div className="pricing-page-header">
        <button className="brand" onClick={() => navigate("/")}>
          <div className="brand-mark"><Truck size={21} /></div>
          <span>WorkshopOS</span>
        </button>
        <div className="flex gap-2 pricing-header-actions">
          <ThemeToggle />
          {isLoggedIn ? (
            <button className="secondary-btn" onClick={() => navigate("/dashboard")}>Back to Dashboard</button>
          ) : (
            <>
              <button className="ghost-btn" onClick={() => navigate("/")}>Home</button>
              <button className="secondary-btn" onClick={() => navigate("/login")}>Log In</button>
              <button className="primary-btn" onClick={() => navigate("/signup")}>Get Started</button>
            </>
          )}
        </div>
      </div>

      <div className="pricing-page-hero">
        <Sparkles size={22} />
        <h1>One simple subscription</h1>
        <p>Workshop Management SaaS — priced per user, per month. No tiers, no surprises.</p>
      </div>

      {expiredMessage && (
        <div className="alert error page-alert" style={{ maxWidth: 640, margin: "0 auto 18px" }}>
          <AlertCircle size={17} /> {expiredMessage}
        </div>
      )}

      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading subscription details...</div>
      ) : purchaseResult ? (
        <div className="panel subscription-summary" style={{ maxWidth: 560, margin: "0 auto" }}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SUBSCRIPTION OTP SENT</span>
              <h3>{purchaseResult.activated ? "Subscription active" : "Confirm your subscription"}</h3>
            </div>
            <CheckCircle2 size={22} color="#0f766e" />
          </div>
          <p>
            {purchaseResult.activated
              ? "Your subscription is active and available for the selected duration."
              : `We've sent a confirmation OTP to ${user.email}. Enter it below to activate your subscription.`}
          </p>
          {!purchaseResult.activated && (
            <form className="form-stack" style={{ marginTop: 16 }} onSubmit={confirmPurchase}>
              <Field label="Subscription OTP" value={purchaseOtp} onChange={setPurchaseOtp} placeholder="6-digit code from Gmail" />
              {error && <div className="alert error"><AlertCircle size={16} />{error}</div>}
              <button className="primary-btn full" disabled={busy}>{busy ? "Activating..." : "Verify OTP and Activate"}</button>
            </form>
          )}
          {purchaseResult.activated && <button className="primary-btn" onClick={() => navigate("/dashboard")}>Continue to Dashboard</button>}
        </div>
      ) : (
        <div className="subscription-purchase-grid">
          <div className="panel plan-card plan-card-current" style={{ maxWidth: 420 }}>
            <span className="plan-badge">Workshop Management SaaS</span>
            <h3>{plan?.name}</h3>
            <p className="plan-desc">{plan?.description}</p>
            <div className="plan-price">
              <strong>${pricePerUser}</strong>
              <span>/user/mo</span>
            </div>

            <ul className="plan-features">
              {(plan?.features || []).map((f) => (
                <li key={f}><Check size={14} /> {f}</li>
              ))}
            </ul>

            {isLoggedIn ? (
              <>
                <label className="field plan-seats-field">
                  <span>Number of users</span>
                  <input
                    type="number"
                    min="1"
                    value={seats}
                    onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>

                <label className="field plan-seats-field">
                  <span>Subscription duration</span>
                  <div className="billing-cycle-toggle duration-toggle">
                    {DURATION_OPTIONS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={durationMonths === m ? "toggle-active" : ""}
                        onClick={() => setDurationMonths(m)}
                      >
                        {m} {m === 1 ? "Month" : "Months"}
                      </button>
                    ))}
                  </div>
                </label>
              </>
            ) : (
              <button className="primary-btn full" onClick={() => navigate("/signup")}>
                Create your account to subscribe
              </button>
            )}
          </div>

          {isLoggedIn && (
            <div className="panel subscription-summary" style={{ maxWidth: 420 }}>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">SUBSCRIPTION SUMMARY</span>
                  <h3>Review &amp; Confirm</h3>
                </div>
              </div>

              <div className="detail-grid">
                <div><span>Product</span><strong>Workshop Management SaaS</strong></div>
                <div><span>Users / Seats</span><strong>{seats}</strong></div>
                <div><span>Price per User</span><strong>${pricePerUser}/month</strong></div>
                <div><span>Duration</span><strong>{durationMonths} {durationMonths === 1 ? "Month" : "Months"}</strong></div>
                <div><span>Start Date</span><strong>{formatDate(today)}</strong></div>
                <div><span>Expiry Date</span><strong>{formatDate(estimatedExpiry)}</strong></div>
                <div><span>Total Amount</span><strong>${totalAmount}</strong></div>
                <div><span>Subscription Status</span><strong className="tag tag-muted">Pending</strong></div>
              </div>

              <p className="muted-text" style={{ marginTop: 8 }}>
                {pricePerUser} × {seats} user{seats === 1 ? "" : "s"} × {durationMonths} month{durationMonths === 1 ? "" : "s"} = ${totalAmount}
              </p>

              {error && <div className="alert error" style={{ marginTop: 10 }}><AlertCircle size={16} />{error}</div>}

              <button className="primary-btn full" disabled={busy} onClick={subscribe} style={{ marginTop: 14 }}>
                {busy ? "Please wait..." : "Subscribe and Send OTP"}
              </button>

              <p className="muted-text" style={{ marginTop: 10 }}>
                We will send a verification OTP to {user.email}.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   ACTIVATION PAGE — /activate
========================================================= */

function ActivationPage({ user }) {
  const navigate = useNavigate();

  // step: "verify" (send/confirm email OTP) -> "code" (enter subscription code) -> done via `success`
  const [step, setStep] = useState("verify");
  const [otp, setOtp] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [devCode, setDevCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [otpSent, setOtpSent] = useState(false);

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  // Send (or resend) the OTP to the logged-in account's own email — this
  // is the email a purchased subscription code is always tied to.
  const sendOtp = async () => {
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post("/subscriptions/verify/send-code", {
        email: user.email,
      });
      setDevCode(data.code || "");
      setCooldown(data.resendAfterSeconds || 45);
      setOtpSent(true);
    } catch (err) {
      if (err.response?.status === 429 && err.response?.data?.retryAfterSeconds) {
        setCooldown(err.response.data.retryAfterSeconds);
      }
      setError(err.response?.data?.message || "Could not send a verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    if (!otp.trim()) {
      setError("Please enter the verification code sent to your email.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/subscriptions/verify/confirm-code", {
        email: user.email,
        code: otp.trim(),
      });
      setVerificationToken(data.verificationToken);
      setError("");
      setStep("code");
    } catch (err) {
      setError(err.response?.data?.message || "Could not verify that code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/subscriptions/activate", { code: code.trim() });
      setSuccess(data.subscription);
    } catch (err) {
      setError(err.response?.data?.message || "Could not activate your subscription.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pricing-page">
      <div className="pricing-page-header">
        <button className="brand" onClick={() => navigate("/")}>
          <div className="brand-mark"><Truck size={21} /></div>
          <span>WorkshopOS</span>
        </button>
        <div className="flex gap-2 pricing-header-actions">
          <ThemeToggle />
          <button className="secondary-btn" onClick={() => navigate("/subscription")}>Subscription</button>
        </div>
      </div>

      <div className="activation-page-body">
        {!user ? (
          <div className="panel" style={{ maxWidth: 460, margin: "40px auto" }}>
            <h3>Please log in first</h3>
            <p className="muted-text">You need to be signed in to activate a subscription code.</p>
            <button className="primary-btn full" onClick={() => navigate("/login")}>Log In</button>
          </div>
        ) : success ? (
          <div className="panel subscription-summary" style={{ maxWidth: 460, margin: "40px auto" }}>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SUBSCRIPTION ACTIVATED</span>
                <h3>You're all set!</h3>
              </div>
              <CheckCircle2 size={22} color="#0f766e" />
            </div>
            <div className="detail-grid">
              <div><span>Users</span><strong>{success.seats}</strong></div>
              <div><span>Start Date</span><strong>{formatDate(success.startDate)}</strong></div>
              <div><span>Expiry Date</span><strong>{formatDate(success.expiryDate)}</strong></div>
              <div><span>Status</span><strong className="tag">{subscriptionStatusLabel(success.status)}</strong></div>
            </div>
            <button className="primary-btn full" style={{ marginTop: 16 }} onClick={() => navigate("/dashboard")}>
              Continue to Dashboard
            </button>
          </div>
        ) : (
          <div className="panel" style={{ maxWidth: 460, margin: "40px auto" }}>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">ACTIVATE SUBSCRIPTION</span>
                <h3>{step === "verify" ? "Verify your email" : "Enter your code"}</h3>
              </div>
            </div>

            <div className="redeem-steps-indicator">
              <span className={step === "verify" ? "active" : "done"}>1. Verify Email</span>
              <span className={step === "code" ? "active" : ""}>2. Subscription Code</span>
            </div>

            {error && (
              <div className="alert error" style={{ marginTop: 12 }}>
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            {step === "verify" ? (
              !otpSent ? (
                <>
                  <p className="muted-text" style={{ marginTop: 14 }}>
                    For your security, we'll verify <strong>{user.email}</strong> before you can enter a
                    subscription code.
                  </p>
                  <button className="primary-btn full" style={{ marginTop: 6 }} disabled={busy} onClick={sendOtp}>
                    {busy ? "Sending..." : (
                      <>
                        <Mail size={16} /> Send Verification Code
                      </>
                    )}
                  </button>
                </>
              ) : (
                <form className="form-stack" style={{ marginTop: 14 }} onSubmit={verifyOtp}>
                  <p className="muted-text">
                    Enter the 6-digit code we sent to <strong>{user.email}</strong>.
                  </p>
                  <Field label="Verification Code" value={otp} onChange={setOtp} placeholder="123456" />
                  {devCode && (
                    <p className="muted-text" style={{ fontSize: 11 }}>
                      Email delivery isn't configured on this server — your test code is <strong>{devCode}</strong>.
                    </p>
                  )}
                  <button className="primary-btn full" disabled={busy}>
                    {busy ? "Verifying..." : "Verify Code"}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn full"
                    disabled={busy || cooldown > 0}
                    onClick={sendOtp}
                  >
                    <RefreshCw size={14} /> {cooldown > 0 ? `Resend Code (${cooldown}s)` : "Resend Code"}
                  </button>
                </form>
              )
            ) : (
              <>
                <div
                  className="alert"
                  style={{ marginTop: 14, background: "var(--success-soft)", color: "var(--success-ink)", border: "1px solid var(--primary-border)" }}
                >
                  <CheckCircle2 size={16} /> Email verified — enter your subscription code to activate.
                </div>

                <p className="muted-text" style={{ marginTop: 10 }}>
                  Enter the activation code sent to your email. Codes are valid for 30 minutes.
                </p>

                <form onSubmit={submit} className="form-stack">
                  <Field
                    label="Subscription Code"
                    value={code}
                    onChange={setCode}
                    placeholder="WS-XXXX-XXXX-XX"
                  />
                  <button className="primary-btn full" disabled={busy}>
                    {busy ? "Activating..." : "Activate Subscription"}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   BILLING PAGE (in-app, owner only) — subscription status +
   link out to the standalone /subscription page to purchase/renew.
========================================================= */

function BillingPage({ user }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    api.get("/subscriptions/me")
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Could not load subscription details."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (!isOwner(user)) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><CreditCard size={20} /></div>
        <h3>Owner access only</h3>
        <p>Only the workshop owner can manage billing and subscriptions.</p>
      </div>
    );
  }

  const { access, subscription, usage } = data || {};
  const usagePct = usage && usage.seats > 0 ? Math.min(100, Math.round((usage.usersUsed / usage.seats) * 100)) : 0;

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">BILLING</span>
          <h2>Subscription &amp; Billing</h2>
          <p>Workshop Management SaaS — one plan, priced per user/month.</p>
        </div>
      </section>

      {error && <div className="alert error page-alert" style={{ margin: "0 18px 15px" }}><AlertCircle size={17} />{error}</div>}

      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading subscription...</div>
      ) : (
        <>
          <section className="panel subscription-summary">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">CURRENT STATUS</span>
                <h3>{access?.accessType === "subscription" ? "Active Subscription" : access?.accessType === "trial" ? "Trial Access" : "No Active Access"}</h3>
              </div>
              <span className={`tag ${access?.hasAccess ? "" : "tag-muted"}`}>
                {access?.accessType === "subscription" ? subscriptionStatusLabel(subscription?.status) : access?.accessType === "trial" ? "Trial" : "Expired"}
              </span>
            </div>

            {access?.accessType === "trial" && (
              <p className="muted-text">
                Temporary access expires {access.trialExpiresAt ? formatDate(access.trialExpiresAt) : "—"}. Subscribe any time to keep access after your trial ends.
              </p>
            )}

            {subscription && (
              <div className="detail-grid">
                <div><span>Product</span><strong>{subscription.productName}</strong></div>
                <div><span>Number of Users</span><strong>{subscription.seats}</strong></div>
                <div><span>Price per User</span><strong>${subscription.pricePerUser}/month</strong></div>
                <div><span>Duration</span><strong>{subscription.durationMonths} month(s)</strong></div>
                <div><span>Start Date</span><strong>{subscription.startDate ? formatDate(subscription.startDate) : "—"}</strong></div>
                <div><span>Expiry Date</span><strong>{subscription.expiryDate ? formatDate(subscription.expiryDate) : "—"}</strong></div>
                <div><span>Total Amount</span><strong>${subscription.totalAmount}</strong></div>
                <div><span>Subscription Status</span><strong className={`tag ${subscription.status === "active" ? "" : "tag-muted"}`}>{subscriptionStatusLabel(subscription.status)}</strong></div>
              </div>
            )}

            {usage && (
              <div className="seat-usage-detail">
                <div className="seat-usage-labels">
                  <span>{usage.usersUsed} of {usage.seats} seats used</span>
                  <span>{usage.seatsRemaining} remaining</span>
                </div>
                <div className="seat-usage-bar">
                  <div className="seat-usage-bar-fill" style={{ width: `${usagePct}%` }} />
                </div>
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-btn" onClick={() => navigate("/subscription")}>
                {access?.accessType === "subscription" ? "Buy More Seats / Renew" : "Subscribe Now"}
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}

/* =========================================================
   GENERIC CRUD PAGE
========================================================= */

function CrudPage({
  title,
  description,
  endpoint,
  icon,
  emptyForm,
  fields,
  columns,
  renderRow,
  extraData = null,
  user = null,
  permissionKey = null,
  headerActions = null,
  onCreate = null, // optional: replaces the built-in "add" modal (Clients use a full-page form)
  onEdit = null, // optional: replaces the built-in "edit" modal for users who can edit
}) {
  // If no permissionKey is supplied, default to full access so pages that
  // don't participate in the permission system keep working unchanged.
  const accessLevel = permissionKey ? getPermission(user, permissionKey) : "admin";
  const canView = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.view;
  const canEdit = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.edit;
  const canAdmin = PERMISSION_LEVEL_WEIGHT[accessLevel] >= PERMISSION_LEVEL_WEIGHT.admin;

  const location = useLocation();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);

  const [search, setSearch] = useState("");

  const [form, setForm] =
    useState(emptyForm);

  const [editing, setEditing] =
    useState(null);

  const [viewingOnly, setViewingOnly] =
    useState(false);

  const [modal, setModal] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [importing, setImporting] = useState(false);

  const setToast = (m) => { if (m) notify.success(m); };

  // Auto-open create form when navigated with ?action=add (e.g. dashboard quick actions)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("action") === "add" && canEdit) {
      if (onCreate) {
        onCreate({ replace: true });
        return;
      }
      setEditing(null);
      setForm({ ...emptyForm });
      setViewingOnly(false);
      setError("");
      setModal(true);
      // Clean the URL so refresh doesn't re-open
      params.delete("action");
      const clean = params.toString() ? `${location.pathname}?${params}` : location.pathname;
      navigate(clean, { replace: true });
    }
  }, [location.search]);

  /* =====================================================
     LOAD
  ===================================================== */

  const reqId = useRef(0);

  const load = async (q = search) => {
    const myReq = ++reqId.current;
    setLoading(true);

    try {
      const { data } = await api.get(
        endpoint,
        {
          params: q
            ? {
              search: q,
            }
            : {},
        }
      );

      if (myReq !== reqId.current) return; // a newer request superseded this one

      // Normalize every supported API list shape, including nested
      // responses such as { data: { products: [...] } }.
      setItems(unwrapList(data, ["products", "clients", "fleet", "fleets", "vehicles", "manufacturers", "repairing", "repairs", "employees", "invoices", "items", "data"]));
    } catch (err) {
      if (myReq !== reqId.current) return;
      setError(
        err.response?.data?.message ||
        "Failed to load data."
      );
    } finally {
      if (myReq === reqId.current) setLoading(false);
    }
  };

  /* =====================================================
     INITIAL LOAD
  ===================================================== */

  const firstLoad = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      load(search);
    }, firstLoad.current ? 0 : 300);
    firstLoad.current = false;

    return () => clearTimeout(timer);
  }, [search, endpoint]);

  const table = useTableState(items, { resetKey: search });
  const sortableKeys = new Set(
    columns.map(([key]) => key).filter((key) => items.some((it) => it[key] !== undefined && it[key] !== null))
  );

  /* =====================================================
     CREATE
  ===================================================== */

  const openCreate = () => {
    if (!canEdit) return;

    if (onCreate) {
      onCreate();
      return;
    }

    setEditing(null);

    setForm({
      ...emptyForm,
    });

    setViewingOnly(false);

    setError("");

    setModal(true);
  };

  /* =====================================================
     EDIT / VIEW
  ===================================================== */

  const openEdit = (item, readOnly = false) => {
    if (onEdit && canEdit && !readOnly) {
      onEdit(item);
      return;
    }

    const next = {
      ...emptyForm,
    };

    Object.keys(next).forEach((key) => {
      next[key] = item[key] ?? "";

      if (
        typeof next[key] === "object" &&
        next[key]?._id
      ) {
        next[key] = next[key]._id;
      }

      // Booleans (e.g. Employee's mechanic-hourly flag) need to be
      // strings so they match <select> option values ("true"/"false").
      if (typeof next[key] === "boolean") {
        next[key] = String(next[key]);
      }
    });

    setEditing(item);

    setViewingOnly(readOnly || !canEdit);

    setForm(next);

    setError("");

    setModal(true);
  };

  /* =====================================================
     SAVE
  ===================================================== */

  const save = async (e) => {
    e.preventDefault();

    if (!canEdit) return;

        if (endpoint === "/clients") {
      const email = String(form.email || "").trim();
      const phoneDigits = String(form.phone || "").replace(/\D/g, "");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("Please enter a valid email address.");
        return;
      }
      if (phoneDigits.length < 7 || phoneDigits.length > 15) {
        setError("Please enter a valid phone number with country code.");
        return;
      }
      if (!form.country) {
        setError("Please select a country.");
        return;
      }
    }

    if (endpoint === "/employees") {
      const name = String(form.name || "").trim();
      const designation = String(form.designation || "").trim();
      const phoneDigits = String(form.phone || "").replace(/\D/g, "");
      const email = String(form.email || "").trim();
      if (!name) { setError("Employee name is required."); return; }
      if (!designation) { setError("Designation is required."); return; }
      if (phoneDigits.length < 8 || phoneDigits.length > 15) {
        setError("Please enter a valid phone number with country code (8–15 digits).");
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("Please enter a valid email address.");
        return;
      }
      const isHourly = form.mechanicHourlyRate === true || form.mechanicHourlyRate === "true";
      if (isHourly) {
        const rate = Number(form.hourlyRate);
        if (!Number.isFinite(rate) || rate < 0) {
          setError("Please enter a valid hourly rate (0 or greater).");
          return;
        }
      }
    }

    setSaving(true);

    setError("");

    try {
      /*
        Convert Product sale price
        from string to Number.
      */

      const payload = {
        ...form,
      };

      if (
        endpoint === "/products" &&
        payload.salePrice !== ""
      ) {
        payload.salePrice = Number(
          payload.salePrice
        );
      }
      if (endpoint === "/products") {
        if (payload.type === "Bundle") {
          payload.isBundle = true;
          if (payload.labourCost !== "" && payload.labourCost != null) {
            payload.labourCost = Number(payload.labourCost) || 0;
          }
        } else {
          payload.isBundle = false;
        }
        if (payload.costPrice !== "" && payload.costPrice != null) {
          payload.costPrice = Number(payload.costPrice) || 0;
        }
      }

      /*
        Convert Employee's mechanic-hourly flag
        from string ("true"/"false") to a real
        boolean, and hourly rate to a Number.
      */

      if (endpoint === "/employees") {
        payload.mechanicHourlyRate =
          payload.mechanicHourlyRate === true ||
          payload.mechanicHourlyRate === "true";

        payload.hourlyRate = payload.mechanicHourlyRate
          ? Number(payload.hourlyRate || 0)
          : 0;
      }

      if (editing) {
        await api.put(
          `${endpoint}/${editing._id}`,
          payload
        );

        setToast(
          "Updated successfully."
        );
      } else {
        await api.post(
          endpoint,
          payload
        );

        setToast(
          "Created successfully."
        );
      }

      setModal(false);

      await load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Save failed. Please check your data."
      );
    } finally {
      setSaving(false);

      setTimeout(
        () => setToast(""),
        2500
      );
    }
  };

  /* =====================================================
     DELETE
  ===================================================== */

  const remove = async (item) => {
    if (!canAdmin) return;

    const displayName =
      item.name ||
      item.registrationNumber ||
      "this record";

    const confirmed = await confirmAction({
      title: `Delete ${displayName}?`,
      message: "This cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;

    try {
      await api.delete(
        `${endpoint}/${item._id}`
      );

      notify.success(`${displayName} deleted.`);

      await load();
    } catch (err) {
      notify.error(
        err.response?.data?.message ||
        "Delete failed."
      );
    } finally {
      setTimeout(
        () => setToast(""),
        2500
      );
    }
  };

  /* =====================================================
     CSV EXPORT / IMPORT
  ===================================================== */

  const csvEscape = (val) => {
    const s = val == null ? "" : String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const exportCsv = () => {
    const keys = fields.map((f) => f.name);
    const headers = fields.map((f) => f.label || f.name);
    const rows = items.map((item) =>
      keys.map((k) => {
        let v = item[k];
        if (v && typeof v === "object") v = v.name || v._id || JSON.stringify(v);
        return csvEscape(v);
      }).join(",")
    );
    const csv = [headers.map(csvEscape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify.success(`Exported ${items.length} row(s)`);
  };

  const parseCsvLine = (line) => {
    const out = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQ) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = false;
        } else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };

  const importCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    setError("");
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) throw new Error("CSV must have a header and at least one data row.");
      const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
      const fieldByLabel = {};
      fields.forEach((f) => {
        fieldByLabel[(f.label || f.name).toLowerCase()] = f.name;
        fieldByLabel[f.name.toLowerCase()] = f.name;
      });
      let ok = 0;
      let fail = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const payload = { ...emptyForm };
        headers.forEach((h, idx) => {
          const key = fieldByLabel[h];
          if (key) payload[key] = cols[idx] ?? "";
        });
        // basic required check
        const missing = fields.filter((f) => f.required && !String(payload[f.name] || "").trim());
        if (missing.length) {
          fail++;
          continue;
        }
        try {
          await api.post(endpoint, payload);
          ok++;
        } catch {
          fail++;
        }
      }
      await load();
      if (ok) notify.success(`Imported ${ok} row(s)${fail ? `, ${fail} failed` : ""}`);
      else setError(`Import finished with ${fail} failure(s). Check required fields and data.`);
    } catch (err) {
      setError(err.message || "CSV import failed.");
    } finally {
      setImporting(false);
    }
  };

  /* =====================================================
     BUTTON LABEL
  ===================================================== */

  const addLabel =
    title === "Fleet"
      ? "Vehicle"
      : title === "Products"
        ? "Product"
        : title.slice(0, -1);

  const modalLabel =
    title === "Fleet"
      ? "Vehicle"
      : title === "Products"
        ? "Product"
        : title.slice(0, -1);

  return (
    <>
      {/* PAGE HEADING */}

      <section className="page-heading">
        <div>
          <h2>
            {title}
            {!canEdit && (
              <span className="tag tag-muted access-badge">
                View only
              </span>
            )}
          </h2>

          <p>{description}</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          {headerActions}

          <button
            className="secondary-btn"
            type="button"
            onClick={exportCsv}
            title="Export current list as CSV"
          >
            <Download size={17} /> Export CSV
          </button>

          {canEdit && (
            <>
              <label className="secondary-btn" style={{ cursor: "pointer", margin: 0 }}>
                <Upload size={17} /> Import CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  style={{ display: "none" }}
                  onChange={importCsv}
                  disabled={importing}
                />
              </label>
              <button
                className="primary-btn"
                onClick={openCreate}
              >
                <Plus size={18} />
                Add {addLabel}
              </button>
            </>
          )}
        </div>
      </section>

      {/* TABLE */}

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder={`Search ${title.toLowerCase()}...`}
            />

            {search && (
              <button
                onClick={() =>
                  setSearch("")
                }
              >
                <X size={15} />
              </button>
            )}
          </div>

          <span className="result-count">
            {table.total}{" "}
            {table.total === 1
              ? "record"
              : "records"}
          </span>
        </div>

        {/* ERROR */}

        {error && !modal && (
          <div className="alert error page-alert">
            <AlertCircle size={17} />

            {error}
          </div>
        )}

        {/* LOADING */}

        {loading && items.length === 0 ? (
          <SkeletonTable cols={columns.length + 1} rows={7} />
        ) : items.length === 0 ? (
          /* EMPTY */

          <div className="empty-state">
            <div className="empty-icon">
              {icon}
            </div>

            <h3>
              {search
                ? "No results found"
                : `No ${title.toLowerCase()} yet`}
            </h3>

            <p>
              {search
                ? "Try a different search term."
                : `Start by adding your first ${title === "Fleet"
                  ? "vehicle"
                  : title === "Products"
                    ? "product"
                    : title
                      .slice(0, -1)
                      .toLowerCase()
                }.`}
            </p>

            {!search && canEdit && (
              <button
                className="secondary-btn"
                onClick={openCreate}
              >
                <Plus size={17} />

                Add now
              </button>
            )}
          </div>
        ) : (
          /* DATA TABLE */

          <>
          <div className={`table-wrap${loading ? " is-refreshing" : ""}`}>
            <table>
              <thead>
                <tr>
                  {columns.map(
                    ([key, label]) => (
                      <SortTh
                        key={label}
                        label={label}
                        field={sortableKeys.has(key) ? key : null}
                        sort={table.sort}
                        onSort={table.toggleSort}
                      />
                    )
                  )}

                  <th className="actions-col">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {table.rows.map((item) => (
                  <tr key={item._id}>
                    {renderRow(item, extraData)}

                    <td>
                      <div className="row-actions">
                        {canEdit ? (
                          <button
                            className="action-btn edit"
                            onClick={() =>
                              openEdit(item)
                            }
                            title="Edit"
                          >
                            <Pencil size={16} />
                          </button>
                        ) : (
                          <button
                            className="action-btn edit"
                            onClick={() =>
                              openEdit(item, true)
                            }
                            title="View"
                          >
                            <Eye size={16} />
                          </button>
                        )}

                        {canAdmin && (
                          <button
                            className="action-btn delete"
                            onClick={() =>
                              remove(item)
                            }
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            total={table.total}
            page={table.page}
            pageSize={table.pageSize}
            pageCount={table.pageCount}
            onPage={table.setPage}
            onPageSize={table.setPageSize}
          />
          </>
        )}
      </section>

      {/* TOAST */}


      {/* MODAL */}

      {modal && (
        <Modal
          title={
            viewingOnly
              ? `View ${modalLabel}`
              : editing
                ? `Edit ${modalLabel}`
                : `Add ${modalLabel}`
          }
          onClose={() =>
            setModal(false)
          }
        >
          <form
            onSubmit={save}
            className="form-grid"
          >
            {error && (
              <div className="alert error form-error">
                <AlertCircle size={17} />

                {error}
              </div>
            )}

            {fields.filter((rawField) => {
              if (rawField.hiddenWhen?.(form)) return false;
              if (rawField.showWhen && !rawField.showWhen(form)) return false;
              return true;
            }).map((rawField) => {
              // Fields may compute their options / required flag from the
              // current form (e.g. Fleet: models depend on the manufacturer).
              const field = {
                ...rawField,
                required:
                  typeof rawField.required === "function"
                    ? rawField.required(form)
                    : rawField.required,
                options: rawField.getOptions ? rawField.getOptions(form) : rawField.options,
                hint: rawField.getHint ? rawField.getHint(form) : rawField.hint,
              };

              return (
                <FormField
                  key={field.name}
                  field={field}
                  value={form[field.name]}
                  disabled={viewingOnly || (rawField.disabledWhen ? rawField.disabledWhen(form) : false)}
                  onChange={(value) => {
                    const next = { ...form, [field.name]: value };
                    // Changing a field clears the fields that depend on it.
                    (rawField.resets || []).forEach((key) => {
                      next[key] = "";
                    });
                    setForm(next);
                  }}
                />
              );
            })}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  setModal(false)
                }
              >
                {viewingOnly ? "Close" : "Cancel"}
              </button>

              {!viewingOnly && (
                <button
                  type="submit"
                  className="primary-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Save changes"
                      : "Create"}
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   FORM FIELD
========================================================= */

function FormField({
  field,
  value,
  onChange,
  disabled = false,
}) {
  return (
    <label
      className={`field ${field.textarea
        ? "full-field"
        : ""
        }`}
    >
      <span>
        {field.label}

        {field.required && (
          <em> *</em>
        )}
      </span>

      {/* TEXTAREA */}

      {field.textarea ? (
        <textarea
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          placeholder={
            field.placeholder
          }
          rows={4}
          required={field.required}
          disabled={disabled}
        />
      ) : field.type === "select" ? (
        /* SELECT */

        <select
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          required={field.required}
          disabled={disabled}
        >
          <option value="">
            {field.empty ||
              "Select option"}
          </option>

          {field.options?.map(
            (opt) => (
              <option
                key={opt.value}
                value={opt.value}
              >
                {opt.label}
              </option>
            )
          )}
        </select>
      ) : field.type === "phone" ? (
        <div className="phone-input-group" style={{ display: "flex", gap: 8 }}>
          <select
            aria-label="Country calling code"
            value={String(value || "").match(/^\+\d{1,4}/)?.[0] || "+92"}
            onChange={(e) => {
              const current = String(value || "");
              const rest = current.replace(/^\+\d{1,4}\s*/, "");
              onChange(`${e.target.value} ${rest}`.trimEnd() + (rest ? "" : " "));
            }}
            disabled={disabled}
            style={{ maxWidth: 130 }}
          >
            {[
              { value: "+92", label: "🇵🇰 +92" },
              { value: "+91", label: "🇮🇳 +91" },
              { value: "+971", label: "🇦🇪 +971" },
              { value: "+966", label: "🇸🇦 +966" },
              { value: "+44", label: "🇬🇧 +44" },
              { value: "+1", label: "🇺🇸/🇨🇦 +1" },
              { value: "+61", label: "🇦🇺 +61" },
              { value: "+49", label: "🇩🇪 +49" },
              { value: "+33", label: "🇫🇷 +33" },
              { value: "+90", label: "🇹🇷 +90" },
              { value: "+974", label: "🇶🇦 +974" },
              { value: "+968", label: "🇴🇲 +968" },
              { value: "+965", label: "🇰🇼 +965" },
              { value: "+973", label: "🇧🇭 +973" },
              { value: "+27", label: "🇿🇦 +27" },
              { value: "+81", label: "🇯🇵 +81" },
              { value: "+86", label: "🇨🇳 +86" },
            ].map((code) => <option key={code.value} value={code.value}>{code.label}</option>)}
          </select>
          <input
            type="tel"
            value={String(value || "").replace(/^\+\d{1,4}\s*/, "")}
            onChange={(e) => {
              const code = String(value || "").match(/^\+\d{1,4}/)?.[0] || "+92";
              onChange(`${code} ${e.target.value}`.trimEnd() + (e.target.value ? "" : " "));
            }}
            placeholder={field.placeholder || "Phone number"}
            required={field.required}
            disabled={disabled}
            autoComplete="tel-national"
          />
        </div>
      ) : (
        /* INPUT */

        <input
          type={field.type || "text"}
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          placeholder={
            field.placeholder
          }
          required={field.required}
          disabled={disabled}
          step={field.step}
          min={field.min}
        />
      )}

      {field.hint && <small className="field-hint">{field.hint}</small>}
    </label>
  );
}



/* =========================================================
   REPAIRING MODULE
========================================================= */

const REPAIR_DRAFT_KEY = "workshop_repairing_draft";

function unwrapList(data, keys = []) {
  if (Array.isArray(data)) return data;

  // APIs in the app may return lists in different wrappers, for example:
  // { products: [...] }, { items: [...] }, { data: [...] }, or
  // { data: { products: [...] } }. Keep the dashboard/list pages
  // consistent by unwrapping these common response shapes recursively.
  const preferredKeys = [
    ...keys,
    "items",
    "data",
    "products",
    "clients",
    "fleet",
    "vehicles",
    "manufacturers",
    "repairing",
    "repairs",
    "employees",
    "invoices",
    "results",
  ];

  const seen = new Set();
  const walk = (value, depth = 0) => {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== "object" || depth > 4 || seen.has(value)) {
      return [];
    }

    seen.add(value);

    for (const key of preferredKeys) {
      if (value[key] !== undefined) {
        const result = walk(value[key], depth + 1);
        if (result.length || Array.isArray(value[key])) return result;
      }
    }

    for (const valueItem of Object.values(value)) {
      const result = walk(valueItem, depth + 1);
      if (result.length) return result;
    }

    return [];
  };

  return walk(data);
}

function getId(value) {
  return value?._id || value?.id || value || "";
}

/*
  Payment state now comes straight from the database (invoice.paid_amount /
  invoice.payment_status / invoice.payments), which the backend computes
  authoritatively on every payment (see repairingController.updateInvoice).
  This used to be shadowed by a client-side localStorage ledger, which meant
  payments didn't sync across devices/users and overpayments were silently
  clamped away — both are fixed by trusting the server response instead.

  Overpayment is intentionally NOT clamped to the invoice total here: `paid`
  can legitimately exceed `totalAmount` (the extra becomes client credit,
  shown separately), and `due` never goes below 0.
*/
function getInvoicePaymentState(invoice, _invoiceId, totalAmount) {
  const safeTotal = Number(totalAmount) || 0;
  const rawPaid = Number(invoice?.paid_amount);
  const paid = Number.isFinite(rawPaid) ? rawPaid : 0;
  const due = Math.max(safeTotal - paid, 0);
  const extra = Math.max(paid - safeTotal, 0);
  const status = invoice?.payment_status || (due <= 0 && safeTotal > 0 ? "paid" : paid > 0 ? "partial" : "unpaid");

  return { paid, due, extra, status };
}

// Payment history now lives on invoice.payments (persisted server-side)
// instead of localStorage, so it's consistent for every user viewing this
// invoice, on any device.
function getPaymentHistory(invoice) {
  return Array.isArray(invoice?.payments) ? invoice.payments : [];
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

function RepairingPage({ viewOnly = false, user = null }) {
  const navigate = useNavigate();
  const canEditRepair = hasAtLeast(user, "repair", "edit");
  const canAdminRepair = hasAtLeast(user, "repair", "admin");
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("list"); // list | kanban
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (q = search) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/repairing", {
        params: q ? { search: q } : {},
      });
      setItems(unwrapList(data, ["repairing", "repairs", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Failed to load repairing records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(""); }, []);
  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">WORKSHOP MANAGEMENT</span>
          <h2>Repairing</h2>
          <p>Create repair jobs, prepare estimates and track work from receiving to closing.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/repairing/dashboard")}>
            <BarChart3 size={17} /> Dashboard
          </button>
          <button className="secondary-btn" onClick={() => navigate("/repairing/view")}>
            <FileText size={17} /> View Repairs
          </button>
          <button className={"secondary-btn" + (viewMode === "kanban" ? " active" : "")} onClick={() => setViewMode(viewMode === "kanban" ? "list" : "kanban")}>
            <LayoutGrid size={17} /> {viewMode === "kanban" ? "List" : "Kanban"}
          </button>
          {canEditRepair && (
            <button className="primary-btn" onClick={() => navigate("/repairing/add")}>
              <Plus size={18} /> Add Repairing
            </button>
          )}
        </div>
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search repairing..." />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
          <span className="result-count">{items.length} {items.length === 1 ? "repair" : "repairs"}</span>
        </div>

        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        {loading ? (
          <div className="loading-state"><div className="spinner" /> Loading repairs...</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Wrench size={20} /></div>
            <h3>No repairing records yet</h3>
            <p>Create your first repair job to start the estimate and work flow.</p>
            {canEditRepair && (
              <button className="secondary-btn" onClick={() => navigate("/repairing/add")}><Plus size={17} /> Add now</button>
            )}
          </div>
        ) : viewMode === "kanban" ? (
          <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 8 }}>
            {["New", "Inspection", "Waiting Approval", "Approved", "In Progress", "Waiting Parts", "Completed", "Ready for Delivery", "Closed", "received", "in_progress", "closed"].filter((s, i, arr) => {
              // de-dupe legacy: show modern names primarily
              const modern = ["New", "Inspection", "Waiting Approval", "Approved", "In Progress", "Waiting Parts", "Completed", "Ready for Delivery", "Closed"];
              if (modern.includes(s)) return true;
              // show legacy column only if data exists
              return items.some((it) => (it.status || "") === s);
            }).filter((s, i, a) => a.indexOf(s) === i).map((status) => {
              const col = items.filter((it) => {
                const st = it.status || "New";
                if (status === "New") return ["New", "received", "Draft"].includes(st);
                if (status === "In Progress") return ["In Progress", "in_progress"].includes(st);
                if (status === "Closed") return ["Closed", "closed", "Completed"].includes(st) && status === "Closed";
                return st === status;
              });
              // avoid empty legacy-only columns when modern covers them
              if (!col.length && ["received", "in_progress", "closed"].includes(status)) return null;
              return (
                <div key={status} style={{ minWidth: 220, maxWidth: 260, background: "var(--surface-2, #f8fafc)", borderRadius: 12, padding: 10, flex: "0 0 auto" }}>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, display: "flex", justifyContent: "space-between" }}>
                    <span>{status}</span>
                    <span className="tag">{col.length}</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {col.map((item) => (
                      <div key={getId(item)} className="card" style={{ padding: 10, margin: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, cursor: "pointer" }}
                          onClick={() => navigate(`/repairing/${getId(item)}`)}>{item.sequence_number || "—"}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{getClientName(item.client) || "—"}</div>
                        <div className="muted" style={{ fontSize: 11 }}>{getFleetOptionLabel(item.fleet) || "—"}</div>
                        <div style={{ fontSize: 12, marginTop: 4 }}>{Number(item.estimate_total || 0).toFixed(2)}</div>
                        {canEditRepair && (
                          <select
                            style={{ width: "100%", marginTop: 6, fontSize: 11 }}
                            value={item.status || "New"}
                            onClick={(e) => e.stopPropagation()}
                            onChange={async (e) => {
                              const next = e.target.value;
                              try {
                                await api.put(`/repairing/${getId(item)}`, { status: next });
                                setItems((prev) => prev.map((x) => getId(x) === getId(item) ? { ...x, status: next } : x));
                              } catch (err) {
                                alert(err.response?.data?.message || "Failed to update status");
                              }
                            }}
                          >
                            {["New","Inspection","Waiting Approval","Approved","In Progress","Waiting Parts","Completed","Ready for Delivery","Closed","Cancelled"].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Sequence</th><th>Fleet</th><th>Client</th><th>Receiving</th><th>Status</th><th>Estimate</th><th>Payment</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={getId(item)}>
                    <td><strong>{item.sequence_number || item.sequence || item.number || "—"}</strong></td>
                    <td>{getFleetOptionLabel(item.fleet) || item.fleet_id || "—"}</td>
                    <td>{getClientName(item.client) || item.client_id || "—"}</td>
                    <td>{formatDateTime(item.receiving_datetime || item.receiving_date_time || item.receiving_at)}</td>
                    <td><span className="tag">{item.status || "Estimate"}</span></td>
                    <td>{Number(item.estimate_total || item.total || 0).toFixed(2)}</td>
                    <td>{(() => { const inv = item.invoice || {}; const state = getInvoicePaymentState(inv, getId(item), Number(inv.total_amount || item.estimate_total || 0)); return <span className={`tag ${state.status === "paid" ? "" : "tag-muted"}`}>{state.status}</span>; })()}</td>
                    <td>
                      <div className="row-actions">
                        <button className="action-btn edit" title="Open" onClick={() => navigate(`/repairing/${getId(item)}`)}><ChevronRight size={16} /></button>
                        {canAdminRepair && (
                          <button className="action-btn delete" title="Delete" onClick={async () => {
                            if (!(await confirmAction("Delete this repairing record? This cannot be undone."))) return;
                            try { await api.delete(`/repairing/${getId(item)}`); await load(); } catch (err) { setError(err.response?.data?.message || "Delete failed."); }
                          }}><Trash2 size={16} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/* =========================================================
   REPAIR DASHBOARD

   A dedicated, filterable analytics dashboard for the Repairing
   module: summary metric cards, workload/payment breakdown charts,
   a "most repaired vehicles" chart and a repair trend-over-time
   chart. Everything recalculates client-side as filters change, so
   it stays fully dynamic without any extra API calls per filter.
========================================================= */

const REPAIR_STATUS_META = {
  received: { label: "Received", color: "var(--faint)" },
  in_progress: { label: "In Progress", color: "var(--warning-ink)" },
  closed: { label: "Completed", color: "var(--primary-ink)" },
};

function getRepairRefDate(item) {
  return (
    item.receiving_datetime ||
    item.receiving_date_time ||
    item.receiving_at ||
    item.createdAt ||
    null
  );
}

function RepairingDashboardPage({ user = null }) {
  const navigate = useNavigate();
  const canEditRepair = hasAtLeast(user, "repair", "edit");

  const [repairs, setRepairs] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [fleetFilter, setFleetFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [dateMode, setDateMode] = useState("all"); // all | month | year | custom
  const [monthValue, setMonthValue] = useState(() => new Date().toISOString().slice(0, 7));
  const [yearValue, setYearValue] = useState(() => String(new Date().getFullYear()));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [r, f, c] = await Promise.all([
        api.get("/repairing"),
        api.get("/fleet"),
        api.get("/clients"),
      ]);
      setRepairs(unwrapList(r.data, ["repairing", "repairs", "items"]));
      setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
      setClients(unwrapList(c.data, ["clients", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not load the repair dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const yearsAvailable = useMemo(() => {
    const set = new Set();
    repairs.forEach((item) => {
      const raw = getRepairRefDate(item);
      if (!raw) return;
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) set.add(d.getFullYear());
    });
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [repairs]);

  const filtered = useMemo(() => {
    return repairs.filter((item) => {
      if (fleetFilter) {
        const fid = getId(item.fleet) || item.fleet_id;
        if (String(fid) !== String(fleetFilter)) return false;
      }

      if (clientFilter) {
        const cid = getId(item.client) || item.client_id;
        if (String(cid) !== String(clientFilter)) return false;
      }

      if (dateMode !== "all") {
        const raw = getRepairRefDate(item);
        if (!raw) return false;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return false;

        // Legacy month/year pickers still supported when those modes are chosen
        if (dateMode === "month" && monthValue) {
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          if (key !== monthValue) return false;
        } else if (dateMode === "year" && yearValue) {
          if (String(d.getFullYear()) !== String(yearValue)) return false;
        } else {
          const [start, end] = getProductDateRange(dateMode, fromDate, toDate);
          if (start && d < start) return false;
          if (end && d > end) return false;
        }
      }

      return true;
    });
  }, [repairs, fleetFilter, clientFilter, dateMode, monthValue, yearValue, fromDate, toDate]);

  const stats = useMemo(() => {
    let received = 0, inProgress = 0, done = 0, unpaid = 0, partial = 0, paid = 0;

    filtered.forEach((item) => {
      const status = String(item.status || "received").toLowerCase();
      if (status === "in_progress") inProgress++;
      else if (status === "closed") done++;
      else received++;

      const invoice = item.invoice || {};
      const totalAmount = Number(invoice.total_amount || item.estimate_total || 0);
      const state = getInvoicePaymentState(invoice, getId(item), totalAmount);

      if (state.status === "paid") paid++;
      else if (state.status === "partial") partial++;
      else unpaid++;
    });

    return { total: filtered.length, received, inProgress, done, unpaid, partial, paid };
  }, [filtered]);

  const statusChartData = useMemo(() => ([
    { name: REPAIR_STATUS_META.received.label, value: stats.received, color: REPAIR_STATUS_META.received.color },
    { name: REPAIR_STATUS_META.in_progress.label, value: stats.inProgress, color: REPAIR_STATUS_META.in_progress.color },
    { name: REPAIR_STATUS_META.closed.label, value: stats.done, color: REPAIR_STATUS_META.closed.color },
  ]), [stats]);

  const paymentChartData = useMemo(() => ([
    { name: "Unpaid", value: stats.unpaid, color: "var(--danger-ink)" },
    { name: "Partially Paid", value: stats.partial, color: "var(--warning-ink)" },
    { name: "Fully Paid", value: stats.paid, color: "var(--success-ink)" },
  ]), [stats]);

  const vehicleChartData = useMemo(() => {
    const counts = {};

    filtered.forEach((item) => {
      const label = getFleetOptionLabel(item.fleet) || item.fleet_id || "Unknown vehicle";
      counts[label] = (counts[label] || 0) + 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name: name.length > 16 ? `${name.slice(0, 16)}…` : name,
        count,
      }));
  }, [filtered]);

  const trendChartData = useMemo(() => {
    const buckets = {};

    filtered.forEach((item) => {
      const raw = getRepairRefDate(item);
      if (!raw) return;

      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return;

      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets[key] = (buckets[key] || 0) + 1;
    });

    return Object.entries(buckets)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, count]) => {
        const [y, m] = key.split("-");
        const label = new Date(Number(y), Number(m) - 1, 1).toLocaleString(undefined, { month: "short", year: "2-digit" });
        return { month: label, count };
      });
  }, [filtered]);

  const hasActiveFilters = Boolean(fleetFilter || clientFilter || dateMode !== "all");

  const resetFilters = () => {
    setFleetFilter("");
    setClientFilter("");
    setDateMode("all");
    setFromDate("");
    setToDate("");
  };

  const dateFilterLabel = useMemo(() => {
    if (dateMode === "month") {
      const [y, m] = monthValue.split("-");
      return new Date(Number(y), Number(m) - 1, 1).toLocaleString(undefined, { month: "long", year: "numeric" });
    }
    if (dateMode === "year") return yearValue;
    if (dateMode === "custom") {
      if (fromDate && toDate) return `${fromDate} → ${toDate}`;
      if (fromDate) return `From ${fromDate}`;
      if (toDate) return `Until ${toDate}`;
      return "Custom range";
    }
    return "";
  }, [dateMode, monthValue, yearValue, fromDate, toDate]);

  return (
    <>
      <section className="repair-dash-header">
        <div>
          <span className="eyebrow">REPAIR MODULE</span>
          <h2>Repair Dashboard</h2>
          <p>Live workload, completion and payment overview for every repair job.</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/repairing")}>
            <Wrench size={16} /> All Repairs
          </button>

          {canEditRepair && (
            <button className="primary-btn" onClick={() => navigate("/repairing/add")}>
              <Plus size={18} /> Add Repairing
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="alert error page-alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* FILTERS */}

      <section className="filters-panel">
        <div className="filters-heading">
          <div>
            <Filter size={15} />
            Filters
          </div>

          {hasActiveFilters && (
            <button className="filters-clear" onClick={resetFilters}>
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        <div className="filters-row">
          <label className="field">
            <span>Car / Fleet</span>
            <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value)}>
              <option value="">All vehicles</option>
              {fleets.map((f) => (
                <option key={getId(f)} value={getId(f)}>
                  {getFleetOptionLabel(f) || getId(f)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Client</span>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
              <option value="">All clients</option>
              {clients.map((c) => (
                <option key={getId(c)} value={getId(c)}>
                  {getClientName(c) || getId(c)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Date Range</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="next_week">Next week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {dateMode === "month" && (
            <label className="field">
              <span>Select month</span>
              <input type="month" value={monthValue} onChange={(e) => setMonthValue(e.target.value)} />
            </label>
          )}

          {dateMode === "year" && (
            <label className="field">
              <span>Select year</span>
              <select value={yearValue} onChange={(e) => setYearValue(e.target.value)}>
                {yearsAvailable.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </label>
          )}

          {dateMode === "custom" && (
            <div className="filter-daterange">
              <label className="field">
                <span>From</span>
                <input type="date" value={fromDate} max={maxDateToday()} onChange={(e) => setFromDate(e.target.value)} />
              </label>

              <label className="field">
                <span>To</span>
                <input type="date" value={toDate} max={maxDateToday()} onChange={(e) => setToDate(e.target.value)} />
              </label>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="active-filter-chips">
            {fleetFilter && (
              <span className="filter-chip">
                <CarFront size={12} />
                {getFleetOptionLabel(fleets.find((f) => getId(f) === fleetFilter)) || "Vehicle"}
              </span>
            )}

            {clientFilter && (
              <span className="filter-chip">
                <Users size={12} />
                {getClientName(clients.find((c) => getId(c) === clientFilter)) || "Client"}
              </span>
            )}

            {dateMode !== "all" && (
              <span className="filter-chip">
                <CalendarDays size={12} />
                {dateFilterLabel}
              </span>
            )}
          </div>
        )}
      </section>

      {/* METRIC CARDS */}

      <section className="metric-grid">
        <MetricCard
          icon={<ClipboardList size={19} />}
          label="Total Repairs"
          value={loading ? "—" : stats.total}
          note="Matching current filters"
          variant="primary"
        />

        <MetricCard
          icon={<Clock3 size={19} />}
          label="Work in Progress"
          value={loading ? "—" : stats.inProgress}
          note="Currently being worked on"
          variant="amber"
        />

        <MetricCard
          icon={<CheckCircle2 size={19} />}
          label="Work Done"
          value={loading ? "—" : stats.done}
          note="Closed repair jobs"
          variant="success"
        />

        <MetricCard
          icon={<Receipt size={19} />}
          label="Partially Paid"
          value={loading ? "—" : stats.partial}
          note="Invoices with a balance due"
          variant="orange"
        />

        <MetricCard
          icon={<ShieldCheck size={19} />}
          label="Fully Paid"
          value={loading ? "—" : stats.paid}
          note="Invoices settled in full"
          variant="blue"
        />
      </section>

      {/* CHARTS */}

      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading repair dashboard...</div>
      ) : filtered.length === 0 ? (
        <section className="panel">
          <div className="empty-state">
            <div className="empty-icon"><Wrench size={20} /></div>
            <h3>No repairs match these filters</h3>
            <p>Try a different vehicle, client or date range.</p>
            {hasActiveFilters && (
              <button className="secondary-btn" onClick={resetFilters}><X size={16} /> Clear filters</button>
            )}
          </div>
        </section>
      ) : (
        <section className="chart-grid">
          {/* STATUS BREAKDOWN */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Wrench size={16} /></div>
                <div>
                  <h3>Work Status</h3>
                  <span>In progress vs. completed</span>
                </div>
              </div>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="58%"
                    outerRadius="85%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} repairs`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-legend-row">
              {statusChartData.map((entry) => (
                <span className="chart-legend-item" key={entry.name}>
                  <span className="chart-legend-dot" style={{ background: entry.color }} />
                  {entry.name} · {entry.value}
                </span>
              ))}
            </div>
          </div>

          {/* PAYMENT BREAKDOWN */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Receipt size={16} /></div>
                <div>
                  <h3>Payment Status</h3>
                  <span>Partially paid vs. fully paid</span>
                </div>
              </div>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="58%"
                    outerRadius="85%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {paymentChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} invoices`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-legend-row">
              {paymentChartData.map((entry) => (
                <span className="chart-legend-item" key={entry.name}>
                  <span className="chart-legend-dot" style={{ background: entry.color }} />
                  {entry.name} · {entry.value}
                </span>
              ))}
            </div>
          </div>

          {/* VEHICLES REPAIRED */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><CarFront size={16} /></div>
                <div>
                  <h3>Cars Repaired</h3>
                  <span>Top vehicles by number of repairs</span>
                </div>
              </div>
            </div>

            {vehicleChartData.length === 0 ? (
              <div className="chart-empty">
                <CarFront size={22} />
                No vehicle data for this selection
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vehicleChartData} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [`${value} repairs`, "Repairs"]} />
                    <Bar dataKey="count" fill="var(--primary-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* TREND OVER TIME */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><TrendingUp size={16} /></div>
                <div>
                  <h3>Repair Trend</h3>
                  <span>Jobs received per month</span>
                </div>
              </div>
            </div>

            {trendChartData.length === 0 ? (
              <div className="chart-empty">
                <TrendingUp size={22} />
                No trend data for this selection
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendChartData} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="repairTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value} repairs`, "Repairs"]} />
                    <Area type="monotone" dataKey="count" stroke="var(--primary-ink)" strokeWidth={2.5} fill="url(#repairTrendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

/* =========================================================
   PRODUCT DASHBOARD
========================================================= */

/** ISO date (YYYY-MM-DD) for today — used to block future dates on filters */
function maxDateToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getProductDateRange(mode, fromDate, toDate) {
  const now = new Date();

  if (mode === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return [start, end];
  }

  if (mode === "week" || mode === "this_week") {
    const day = now.getDay();
    const diffToMonday = (day + 6) % 7;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return [start, end];
  }

  if (mode === "next_week") {
    const day = now.getDay();
    const diffToMonday = (day + 6) % 7;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday + 7);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return [start, end];
  }

  if (mode === "month" || mode === "this_month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return [start, end];
  }

  if (mode === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    return [start, end];
  }

  if (mode === "custom") {
    let start = null;
    let end = null;
    if (fromDate) {
      const parts = String(fromDate).split("-");
      if (parts.length === 3) start = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      else start = new Date(fromDate);
      if (Number.isNaN(start.getTime())) start = null;
      else start.setHours(0, 0, 0, 0);
    }
    if (toDate) {
      const parts = String(toDate).split("-");
      if (parts.length === 3) end = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      else end = new Date(toDate);
      if (Number.isNaN(end.getTime())) end = null;
      else end.setHours(23, 59, 59, 999);
    }
    // Clamp future dates to end of today (custom ranges never allow future)
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    if (start && start > todayEnd) start = null;
    if (end && end > todayEnd) end = todayEnd;
    if (start && end && start > end) {
      // invalid range — treat as no match by returning inverted sentinel
      return [new Date(8640000000000000), new Date(-8640000000000000)];
    }
    return [start, end];
  }

  return [null, null];
}

function ProductDashboardPage({ user = null }) {
  const navigate = useNavigate();
  const canEditProduct = hasAtLeast(user, "product", "edit");

  const [products, setProducts] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [clients, setClients] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [productFilter, setProductFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [clientFilter, setClientFilter] = useState("");
  const [fleetFilter, setFleetFilter] = useState("");
  const [dateMode, setDateMode] = useState("all"); // all | today | week | month | year | custom
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Table controls
  const [tableSearch, setTableSearch] = useState("");
  const [sortKey, setSortKey] = useState("totalRevenue");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Which metric card is currently "opened" below the charts
  const [spotlight, setSpotlight] = useState(null); // best | revenue | usage | nosales | lowselling | null
  const [spotlightProduct, setSpotlightProduct] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [p, r, c, f] = await Promise.all([
        api.get("/products"),
        api.get("/repairing"),
        api.get("/clients"),
        api.get("/fleet"),
      ]);
      setProducts(unwrapList(p.data, ["products", "items"]));
      setRepairs(unwrapList(r.data, ["repairing", "repairs", "items"]));
      setClients(unwrapList(c.data, ["clients", "items"]));
      setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not load the product dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const [rangeStart, rangeEnd] = useMemo(
    () => getProductDateRange(dateMode, fromDate, toDate),
    [dateMode, fromDate, toDate]
  );

  const filteredRepairs = useMemo(() => {
    return repairs.filter((r) => {
      if (clientFilter && String(getId(r.client) || r.client_id) !== String(clientFilter)) return false;
      if (fleetFilter && String(getId(r.fleet) || r.fleet_id) !== String(fleetFilter)) return false;

      if (dateMode !== "all") {
        const raw = r.receiving_datetime || r.receiving_date_time;
        if (!raw) return false;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return false;
        if (rangeStart && d < rangeStart) return false;
        if (rangeEnd && d > rangeEnd) return false;
      }

      return true;
    });
  }, [repairs, clientFilter, fleetFilter, dateMode, rangeStart, rangeEnd]);

  // Flatten every estimate line into a "sale row", joined with its already-
  // populated product (see backend populateRepairing fix) and the repair it
  // belongs to. This is the single real-data source for every card, chart
  // and table below — nothing here is hard-coded or sample data.
  const rows = useMemo(() => {
    const out = [];
    filteredRepairs.forEach((r) => {
      const lines = r.estimate_items || [];
      lines.forEach((line) => {
        const prod = line.product;
        const productId = getId(prod);
        if (!productId || typeof prod !== "object") return;
        if (productFilter && String(productId) !== String(productFilter)) return;
        if (typeFilter !== "All" && prod.type !== typeFilter) return;
        out.push({
          productId: String(productId),
          name: getProductName(prod),
          type: prod.type,
          salePrice: prod.salePrice,
          quantity: Number(line.quantity || 0),
          totalPrice: Number(line.total_price ?? line.total ?? 0),
          date: r.receiving_datetime || r.receiving_date_time,
          repairId: getId(r),
          hasInvoice: Boolean(r.invoice?.invoice_number),
        });
      });
    });
    return out;
  }, [filteredRepairs, productFilter, typeFilter]);

  const productStats = useMemo(() => {
    const byProduct = new Map();
    rows.forEach((row) => {
      if (!byProduct.has(row.productId)) {
        byProduct.set(row.productId, {
          productId: row.productId,
          name: row.name,
          type: row.type,
          salePrice: row.salePrice,
          quantitySold: 0,
          totalRevenue: 0,
          numberOfSales: 0,
          repairSet: new Set(),
          invoiceSet: new Set(),
          lastSoldDate: null,
        });
      }
      const entry = byProduct.get(row.productId);
      entry.quantitySold += row.quantity;
      entry.totalRevenue += row.totalPrice;
      entry.numberOfSales += 1;
      entry.repairSet.add(row.repairId);
      if (row.hasInvoice) entry.invoiceSet.add(row.repairId);
      if (!entry.lastSoldDate || new Date(row.date) > new Date(entry.lastSoldDate)) {
        entry.lastSoldDate = row.date;
      }
    });

    return Array.from(byProduct.values()).map((p) => ({
      productId: p.productId,
      name: p.name,
      type: p.type,
      salePrice: p.salePrice,
      quantitySold: p.quantitySold,
      totalRevenue: Number(p.totalRevenue.toFixed(2)),
      numberOfSales: p.numberOfSales,
      numberOfRepairs: p.repairSet.size,
      numberOfInvoices: p.invoiceSet.size,
      averageSellingPrice: p.quantitySold > 0 ? Number((p.totalRevenue / p.quantitySold).toFixed(2)) : 0,
      lastSoldDate: p.lastSoldDate,
    }));
  }, [rows]);

  // Catalog respecting the product/type filters, so totals and "no sales"
  // stay consistent with whatever's selected.
  const filteredCatalog = useMemo(() => {
    return products.filter((p) => {
      if (productFilter && String(getId(p)) !== String(productFilter)) return false;
      if (typeFilter !== "All" && p.type !== typeFilter) return false;
      return true;
    });
  }, [products, productFilter, typeFilter]);

  const soldIds = useMemo(() => new Set(productStats.map((p) => p.productId)), [productStats]);

  const productsWithNoSales = useMemo(
    () => filteredCatalog.filter((p) => !soldIds.has(String(getId(p)))),
    [filteredCatalog, soldIds]
  );

  const summary = useMemo(() => {
    const totalQuantitySold = productStats.reduce((s, p) => s + p.quantitySold, 0);
    const totalProductSales = rows.length;
    const totalProductRevenue = Number(productStats.reduce((s, p) => s + p.totalRevenue, 0).toFixed(2));
    const averageProductSaleValue = totalProductSales > 0 ? Number((totalProductRevenue / totalProductSales).toFixed(2)) : 0;

    const byQuantityDesc = [...productStats].sort((a, b) => b.quantitySold - a.quantitySold);
    const byRevenueDesc = [...productStats].sort((a, b) => b.totalRevenue - a.totalRevenue);
    const byRepairsDesc = [...productStats].sort((a, b) => b.numberOfRepairs - a.numberOfRepairs);
    const lowSelling = [...productStats].filter((p) => p.quantitySold > 0).sort((a, b) => a.quantitySold - b.quantitySold).slice(0, 5);

    return {
      totalProducts: filteredCatalog.length,
      storableProducts: products.filter((p) => p.type === "Storable").length,
      serviceProducts: products.filter((p) => p.type === "Service").length,
      totalQuantitySold,
      totalProductSales,
      totalProductRevenue,
      averageProductSaleValue,
      bestSellingProduct: byQuantityDesc[0] || null,
      highestRevenueProduct: byRevenueDesc[0] || null,
      mostFrequentProduct: byRepairsDesc[0] || null,
      lowSellingProducts: lowSelling,
      byQuantityDesc,
      byRevenueDesc,
      byRepairsDesc,
    };
  }, [productStats, rows, filteredCatalog, products]);

  const typeDistribution = useMemo(() => (
    ["Storable", "Service"].map((t) => {
      const items = productStats.filter((p) => p.type === t);
      return {
        name: t,
        value: items.reduce((s, p) => s + p.totalRevenue, 0),
        color: t === "Storable" ? "var(--primary-ink)" : "var(--violet-ink)",
      };
    })
  ), [productStats]);

  const monthlySales = useMemo(() => {
    const buckets = {};
    rows.forEach((row) => {
      const d = new Date(row.date);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!buckets[key]) buckets[key] = { key, quantity: 0, revenue: 0 };
      buckets[key].quantity += row.quantity;
      buckets[key].revenue += row.totalPrice;
    });
    return Object.values(buckets)
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12)
      .map((b) => {
        const [y, m] = b.key.split("-");
        return {
          month: new Date(Number(y), Number(m) - 1, 1).toLocaleString(undefined, { month: "short", year: "2-digit" }),
          quantity: b.quantity,
          revenue: Number(b.revenue.toFixed(2)),
        };
      });
  }, [rows]);

  const topByQuantity = useMemo(() => summary.byQuantityDesc.slice(0, 10).map((p) => ({
    name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
    quantity: p.quantitySold,
  })), [summary]);

  const topByRevenue = useMemo(() => summary.byRevenueDesc.slice(0, 10).map((p) => ({
    name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
    revenue: p.totalRevenue,
  })), [summary]);

  const topByUsage = useMemo(() => summary.byRepairsDesc.slice(0, 10).map((p) => ({
    name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
    repairs: p.numberOfRepairs,
  })), [summary]);

  const hasActiveFilters = Boolean(productFilter || typeFilter !== "All" || clientFilter || fleetFilter || dateMode !== "all");

  const resetFilters = () => {
    setProductFilter("");
    setTypeFilter("All");
    setClientFilter("");
    setFleetFilter("");
    setDateMode("all");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  // ------------------------------------------------------------
  // SALES TABLE (search + sort + pagination + clickable rows)
  // ------------------------------------------------------------
  const tableRows = useMemo(() => {
    let list = [...productStats];
    if (tableSearch.trim()) {
      const q = tableSearch.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      const av = a[sortKey] ?? 0;
      const bv = b[sortKey] ?? 0;
      if (typeof av === "string") return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortDir === "asc" ? av - bv : bv - av;
    });
    return list;
  }, [productStats, tableSearch, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const pagedRows = tableRows.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
    setPage(1);
  };

  const openSpotlight = (key) => {
    setSpotlightProduct(null);
    setSpotlight((cur) => (cur === key ? null : key));
  };

  return (
    <>
      <section className="repair-dash-header">
        <div>
          <span className="eyebrow">PRODUCT MODULE</span>
          <h2>Product Dashboard</h2>
          <p>Real-time sales, revenue and usage analytics across every product and service.</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/products")}>
            <Package size={16} /> All Products
          </button>
          {canEditProduct && (
            <button className="primary-btn" onClick={() => navigate("/products")}>
              <Plus size={18} /> Add Product
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="alert error page-alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* FILTERS */}
      <section className="filters-panel">
        <div className="filters-heading">
          <div><Filter size={15} /> Filters</div>
          {hasActiveFilters && (
            <button className="filters-clear" onClick={resetFilters}>
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        <div className="filters-row">
          <label className="field">
            <span>Product</span>
            <select value={productFilter} onChange={(e) => { setProductFilter(e.target.value); setPage(1); }}>
              <option value="">All products</option>
              {products.map((p) => (
                <option key={getId(p)} value={getId(p)}>{getProductName(p)}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Product Type</span>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="All">All types</option>
              <option value="Storable">Storable</option>
              <option value="Service">Service</option>
            </select>
          </label>

          <label className="field">
            <span>Client</span>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
              <option value="">All clients</option>
              {clients.map((c) => (
                <option key={getId(c)} value={getId(c)}>{getClientName(c) || getId(c)}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Fleet / Vehicle</span>
            <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value)}>
              <option value="">All vehicles</option>
              {fleets.map((f) => (
                <option key={getId(f)} value={getId(f)}>{getFleetOptionLabel(f) || getId(f)}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Date Range</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="next_week">Next week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {dateMode === "custom" && (
            <div className="filter-daterange">
              <label className="field">
                <span>From</span>
                <input type="date" value={fromDate} max={maxDateToday()} onChange={(e) => setFromDate(e.target.value)} />
              </label>
              <label className="field">
                <span>To</span>
                <input type="date" value={toDate} max={maxDateToday()} onChange={(e) => setToDate(e.target.value)} />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* METRIC CARDS */}
      <section className="metric-grid">
        <MetricCard icon={<Boxes size={19} />} label="Total Products" value={loading ? "—" : summary.totalProducts} variant="primary" />
        <MetricCard icon={<Package size={19} />} label="Storable Products" value={loading ? "—" : summary.storableProducts} variant="blue" />
        <MetricCard icon={<Wrench size={19} />} label="Service Products" value={loading ? "—" : summary.serviceProducts} variant="blue" />
        <MetricCard icon={<TrendingUp size={19} />} label="Total Quantity Sold" value={loading ? "—" : summary.totalQuantitySold} variant="success" />
        <MetricCard icon={<Receipt size={19} />} label="Total Product Sales" value={loading ? "—" : summary.totalProductSales} note="Line-item sales" variant="amber" />
        <MetricCard icon={<DollarSign size={19} />} label="Total Product Revenue" value={loading ? "—" : summary.totalProductRevenue.toFixed(2)} variant="success" />
        <MetricCard
          icon={<Trophy size={19} />}
          label="Best-Selling Product"
          value={loading ? "—" : (summary.bestSellingProduct?.name || "—")}
          note={summary.bestSellingProduct ? `${summary.bestSellingProduct.quantitySold} sold` : "No sales yet"}
          variant="orange"
          onClick={summary.bestSellingProduct ? () => openSpotlight("best") : null}
          active={spotlight === "best"}
        />
        <MetricCard
          icon={<Wallet size={19} />}
          label="Highest Revenue Product"
          value={loading ? "—" : (summary.highestRevenueProduct?.name || "—")}
          note={summary.highestRevenueProduct ? summary.highestRevenueProduct.totalRevenue.toFixed(2) : "No sales yet"}
          variant="orange"
          onClick={summary.highestRevenueProduct ? () => openSpotlight("revenue") : null}
          active={spotlight === "revenue"}
        />
        <MetricCard
          icon={<UserCheck size={19} />}
          label="Most Frequently Used"
          value={loading ? "—" : (summary.mostFrequentProduct?.name || "—")}
          note={summary.mostFrequentProduct ? `${summary.mostFrequentProduct.numberOfRepairs} repairs` : "No usage yet"}
          variant="blue"
          onClick={summary.mostFrequentProduct ? () => openSpotlight("usage") : null}
          active={spotlight === "usage"}
        />
        <MetricCard
          icon={<AlertCircle size={19} />}
          label="Products With No Sales"
          value={loading ? "—" : productsWithNoSales.length}
          variant="amber"
          onClick={productsWithNoSales.length ? () => openSpotlight("nosales") : null}
          active={spotlight === "nosales"}
        />
        <MetricCard
          icon={<TrendingDown size={19} />}
          label="Low-Selling Products"
          value={loading ? "—" : summary.lowSellingProducts.length}
          variant="amber"
          onClick={summary.lowSellingProducts.length ? () => openSpotlight("lowselling") : null}
          active={spotlight === "lowselling"}
        />
        <MetricCard icon={<CreditCard size={19} />} label="Average Sale Value" value={loading ? "—" : summary.averageProductSaleValue.toFixed(2)} variant="primary" />
      </section>

      {/* SPOTLIGHT (clickable card detail) */}
      {spotlight && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">DETAIL</span>
              <h3>
                {spotlight === "best" && "Best-Selling Product"}
                {spotlight === "revenue" && "Highest Revenue Product"}
                {spotlight === "usage" && "Most Frequently Used Product"}
                {spotlight === "nosales" && "Products With No Sales"}
                {spotlight === "lowselling" && "Low-Selling Products"}
              </h3>
            </div>
            <button className="secondary-btn" onClick={() => setSpotlight(null)}><X size={15} /> Close</button>
          </div>

          {spotlight === "nosales" ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Type</th></tr></thead>
                <tbody>
                  {productsWithNoSales.map((p) => (
                    <tr key={getId(p)}><td>{getProductName(p)}</td><td>{p.type}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Type</th><th>Qty Sold</th><th>Sales</th><th>Revenue</th><th>Avg. Price</th></tr></thead>
                <tbody>
                  {(spotlight === "lowselling" ? summary.lowSellingProducts
                    : [
                      spotlight === "best" ? summary.bestSellingProduct :
                        spotlight === "revenue" ? summary.highestRevenueProduct :
                          summary.mostFrequentProduct,
                    ].filter(Boolean)
                  ).map((p) => (
                    <tr key={p.productId}>
                      <td>{p.name}</td>
                      <td>{p.type}</td>
                      <td>{p.quantitySold}</td>
                      <td>{p.numberOfSales}</td>
                      <td>{p.totalRevenue.toFixed(2)}</td>
                      <td>{p.averageSellingPrice.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* CHARTS */}
      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading product dashboard...</div>
      ) : productStats.length === 0 ? (
        <section className="panel">
          <div className="empty-state">
            <div className="empty-icon"><Package size={20} /></div>
            <h3>No product sales match these filters</h3>
            <p>Try a different product, client, vehicle or date range.</p>
            {hasActiveFilters && <button className="secondary-btn" onClick={resetFilters}><X size={16} /> Clear filters</button>}
          </div>
        </section>
      ) : (
        <section className="chart-grid">
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Trophy size={16} /></div>
                <div><h3>Top 10 Best-Selling Products</h3><span>By quantity sold</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topByQuantity} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [`${value} units`, "Quantity"]} />
                  <Bar dataKey="quantity" fill="var(--primary-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><DollarSign size={16} /></div>
                <div><h3>Top Products by Revenue</h3><span>Highest earning products</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topByRevenue} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [Number(value).toFixed(2), "Revenue"]} />
                  <Bar dataKey="revenue" fill="var(--violet-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><TrendingUp size={16} /></div>
                <div><h3>Monthly Product Sales</h3><span>Quantity & revenue over time</span></div>
              </div>
            </div>
            {monthlySales.length === 0 ? (
              <div className="chart-empty"><TrendingUp size={22} /> No trend data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlySales} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value, name) => [name === "revenue" ? Number(value).toFixed(2) : value, name === "revenue" ? "Revenue" : "Quantity"]} />
                    <Legend />
                    <Line type="monotone" dataKey="quantity" name="Quantity" stroke="var(--primary-ink)" strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="revenue" name="Revenue" stroke="var(--violet-ink)" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Boxes size={16} /></div>
                <div><h3>Product Type Distribution</h3><span>Storable vs. Service revenue</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={typeDistribution} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} stroke="none">
                    {typeDistribution.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [Number(value).toFixed(2), name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-legend-row">
              {typeDistribution.map((entry) => (
                <span className="chart-legend-item" key={entry.name}>
                  <span className="chart-legend-dot" style={{ background: entry.color }} />
                  {entry.name} · {entry.value.toFixed(2)}
                </span>
              ))}
            </div>
          </div>

          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Wrench size={16} /></div>
                <div><h3>Top Products Usage</h3><span>Most-used products across repairs</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topByUsage} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [`${value} repairs`, "Used in"]} />
                  <Bar dataKey="repairs" fill="var(--warning-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* SALES TABLE */}
      <section className="panel">
        <div className="panel-heading">
          <div><span className="eyebrow">ANALYTICS</span><h3>Product Sales Performance</h3></div>
          <div className="field" style={{ minWidth: 220 }}>
            <input
              type="text"
              placeholder="Search product…"
              value={tableSearch}
              onChange={(e) => { setTableSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>

        {tableRows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Search size={20} /></div>
            <h3>No products found</h3>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th onClick={() => toggleSort("name")} style={{ cursor: "pointer" }}>Product {sortKey === "name" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("type")} style={{ cursor: "pointer" }}>Type {sortKey === "type" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("quantitySold")} style={{ cursor: "pointer" }}>Qty Sold {sortKey === "quantitySold" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("salePrice")} style={{ cursor: "pointer" }}>Sale Price {sortKey === "salePrice" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("numberOfSales")} style={{ cursor: "pointer" }}>Sales {sortKey === "numberOfSales" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("numberOfInvoices")} style={{ cursor: "pointer" }}>Invoices {sortKey === "numberOfInvoices" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("numberOfRepairs")} style={{ cursor: "pointer" }}>Repairs {sortKey === "numberOfRepairs" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("totalRevenue")} style={{ cursor: "pointer" }}>Revenue {sortKey === "totalRevenue" && (sortDir === "asc" ? "▲" : "▼")}</th>
                    <th onClick={() => toggleSort("lastSoldDate")} style={{ cursor: "pointer" }}>Last Sold {sortKey === "lastSoldDate" && (sortDir === "asc" ? "▲" : "▼")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((p) => (
                    <tr
                      key={p.productId}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSpotlightProduct((cur) => (cur === p.productId ? null : p.productId))}
                    >
                      <td><strong>{p.name}</strong></td>
                      <td><span className="tag">{p.type}</span></td>
                      <td>{p.quantitySold}</td>
                      <td>{Number(p.salePrice || 0).toFixed(2)}</td>
                      <td>{p.numberOfSales}</td>
                      <td>{p.numberOfInvoices}</td>
                      <td>{p.numberOfRepairs}</td>
                      <td>{p.totalRevenue.toFixed(2)}</td>
                      <td>{formatDateTime(p.lastSoldDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex gap-2 flex-wrap" style={{ marginTop: 12 }}>
                <button className="secondary-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span style={{ alignSelf: "center" }}>Page {page} of {totalPages}</span>
                <button className="secondary-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            )}

            {spotlightProduct && (() => {
              const p = productStats.find((x) => x.productId === spotlightProduct);
              const detailRows = rows.filter((r) => r.productId === spotlightProduct).sort((a, b) => new Date(b.date) - new Date(a.date));
              if (!p) return null;
              return (
                <div className="payment-history">
                  <div className="panel-heading"><div><span className="eyebrow">DETAIL</span><h3>{p.name} — Transactions</h3></div></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Date</th><th>Quantity</th><th>Total</th><th>Invoiced?</th></tr></thead>
                      <tbody>
                        {detailRows.map((r, i) => (
                          <tr key={i}>
                            <td>{formatDateTime(r.date)}</td>
                            <td>{r.quantity}</td>
                            <td>{r.totalPrice.toFixed(2)}</td>
                            <td>{r.hasInvoice ? "Yes" : "No"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </section>
    </>
  );
}



function MetricCard({ icon, label, value, note, variant = "primary", onClick = null, active = false }) {
  const clickable = typeof onClick === "function";

  return (
    <div
      className={`metric-card metric-card--${variant} ${clickable ? "metric-card--clickable" : ""} ${active ? "metric-card--active" : ""}`}
      onClick={clickable ? onClick : undefined}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      title={clickable ? "Click to view matching records" : undefined}
      onKeyDown={
        clickable
          ? (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClick();
            }
          }
          : undefined
      }
    >
      <div className="metric-icon">{icon}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
      {note && <div className="metric-note">{note}</div>}
      {clickable && <ChevronRight className="metric-card-arrow" size={14} />}
    </div>
  );
}

function getProductName(product) {
  return product?.name || product?.product_name || product?.productName || product?.title || product?.product?.name || "";
}

function getFleetName(fleet) {
  return fleet?.name || fleet?.vehicle_name || fleet?.registrationNumber || fleet?.registration_number || fleet?.registration || fleet?.vehicleNumber || "";
}

function getClientName(client) {
  return client?.name || client?.client_name || client?.clientName || client?.full_name || client?.client?.name || "";
}

function getFleetOptionLabel(fleet) {
  const primary = getFleetName(fleet);
  const model = fleet?.model?.name || fleet?.model || fleet?.vehicle_model || "";
  if (!primary) return model ? String(model) : "";
  return model && String(model) !== String(primary) ? `${primary} — ${model}` : primary;
}

function RepairingCreatePage() {
  const navigate = useNavigate();
  const [fleets, setFleets] = useState([]);
  const [clients, setClients] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => {
    const saved = sessionStorage.getItem(REPAIR_DRAFT_KEY);
    if (saved) {
      try { return JSON.parse(saved).repair || {}; } catch (_) { }
    }
    return {
      fleet_id: "",
      client_id: "",
      receiving_datetime: new Date().toISOString().slice(0, 16),
      fault: "",
    };
  });

  useEffect(() => {
    Promise.all([api.get("/fleet"), api.get("/clients")])
      .then(([f, c]) => {
        setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
        setClients(unwrapList(c.data, ["clients", "items"]));
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load fleets and clients."));
  }, []);

  const selectedFleet = fleets.find((x) => getId(x) === form.fleet_id) || null;

  // A vehicle belongs to exactly one client, so once a client is picked we
  // only show that client's own vehicles in the Fleet dropdown — no more
  // hunting through every vehicle in the workshop. If a client isn't picked
  // yet, every vehicle is offered (picking the vehicle first auto-fills its
  // owner below instead).
  const fleetOptions = form.client_id
    ? fleets.filter((f) => String(getId(f.client)) === String(form.client_id))
    : fleets;

  // Selecting a client: drop the currently chosen vehicle if it belongs to
  // someone else, so Fleet/Client can never end up mismatched.
  const onClientChange = (clientId) => {
    const stillValid = selectedFleet && String(getId(selectedFleet.client)) === String(clientId);
    setForm({ ...form, client_id: clientId, fleet_id: stillValid ? form.fleet_id : "" });
  };

  // Selecting a vehicle: always auto-fill/lock its owner as the client —
  // this is the single source of truth for who owns the car, so the two
  // fields can never disagree.
  const onFleetChange = (fleetId) => {
    const fleet = fleets.find((x) => getId(x) === fleetId);
    const ownerId = fleet ? getId(fleet.client) : form.client_id;
    setForm({ ...form, fleet_id: fleetId, client_id: ownerId || form.client_id });
  };

  const createEstimate = (e) => {
    e.preventDefault();
    if (!form.fleet_id || !form.client_id || !form.fault.trim()) {
      setError("Fleet, Client and Fault are required.");
      return;
    }
    const draft = {
      repair: form,
      lines: [],
    };
    sessionStorage.setItem(REPAIR_DRAFT_KEY, JSON.stringify(draft));
    navigate("/repairing/add/estimate");
  };

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / ADD</span><h2>New Repairing</h2><p>Receive a vehicle, record the fault and create its estimate.</p></div>
        <button className="secondary-btn" onClick={() => navigate("/repairing")}><ChevronRight size={17} /> View Repairs</button>
      </section>
      <section className="panel">
        <form onSubmit={createEstimate} className="form-grid">
          {error && <div className="alert error form-error"><AlertCircle size={17} />{error}</div>}
          <FormField field={{ name: "client_id", label: "Client", required: true, type: "select", empty: "Select client", options: clients.map(x => ({ value: getId(x), label: `${getClientName(x)}${x.phone ? ` — ${x.phone}` : ""}` })) }} value={form.client_id} onChange={onClientChange} />
          <FormField field={{ name: "fleet_id", label: "Fleet / Vehicle", required: true, type: "select", empty: form.client_id ? "Select vehicle" : "Select fleet / vehicle", options: fleetOptions.map(x => ({ value: getId(x), label: getFleetOptionLabel(x) })) }} value={form.fleet_id} onChange={onFleetChange} />
          {form.client_id && fleetOptions.length === 0 && (
            <div className="alert page-alert full-field">
              <AlertCircle size={17} /> This client has no vehicles on file yet. Add one from the Fleet module first, or pick a different client.
            </div>
          )}

          {/* Auto-filled vehicle & owner summary — appears the moment a
              vehicle is selected, so staff can confirm they have the right
              car and customer before typing out the fault. */}
          {selectedFleet && (
            <div className="estimate-meta full-field">
              <div><span>Registration</span><strong>{selectedFleet.registrationNumber || "—"}</strong></div>
              <div><span>Manufacturer</span><strong>{selectedFleet.manufacturer?.name || "—"}</strong></div>
              <div><span>Model</span><strong>{selectedFleet.model || "—"}</strong></div>
              <div><span>Owner</span><strong>{getClientName(selectedFleet.client) || "—"}{selectedFleet.client?.phone ? ` — ${selectedFleet.client.phone}` : ""}</strong></div>
            </div>
          )}

          <FormField field={{ name: "receiving_datetime", label: "Receiving Date & Time", required: true, type: "datetime-local" }} value={form.receiving_datetime} onChange={(v) => setForm({ ...form, receiving_datetime: v })} />
          <FormField field={{ name: "fault", label: "Fault / Details", required: true, textarea: true, placeholder: "Describe the reported fault or required repair work..." }} value={form.fault} onChange={(v) => setForm({ ...form, fault: v })} />
          <div className="modal-actions full-field">
            <button type="button" className="secondary-btn" onClick={() => navigate("/repairing")}>Cancel</button>
            <button type="submit" className="primary-btn"><FileText size={17} /> Create Estimate</button>
          </div>
        </form>
      </section>
    </>
  );
}

function RepairingEstimatePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [clients, setClients] = useState([]);
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(REPAIR_DRAFT_KEY) || "null") || { repair: {}, lines: [] }; } catch (_) { return { repair: {}, lines: [] }; }
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/products"), api.get("/fleet"), api.get("/clients")])
      .then(([p, f, c]) => {
        setProducts(unwrapList(p.data, ["products", "items"]));
        setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
        setClients(unwrapList(c.data, ["clients", "items"]));
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load estimate data."));
  }, []);

  useEffect(() => { sessionStorage.setItem(REPAIR_DRAFT_KEY, JSON.stringify(draft)); }, [draft]);

  const addLine = () => setDraft({ ...draft, lines: [...draft.lines, { product_id: "", quantity: 1, price: 0, total_price: 0 }] });
  const updateLine = (index, key, value) => {
    const lines = [...draft.lines];
    lines[index] = { ...lines[index], [key]: value };
    if (key === "product_id") {
      const p = products.find(x => getId(x) === value);
      if (p) lines[index].price = Number(p.salePrice ?? p.sale_price ?? p.price ?? 0);
    }
    lines[index].total_price = Number(lines[index].quantity || 0) * Number(lines[index].price || 0);
    setDraft({ ...draft, lines });
  };
  const removeLine = (index) => setDraft({ ...draft, lines: draft.lines.filter((_, i) => i !== index) });
  const grandTotal = draft.lines.reduce((sum, l) => sum + Number(l.total_price || (Number(l.quantity || 0) * Number(l.price || 0))), 0);

  const confirmEstimate = async () => {
    if (!draft.repair?.fleet_id || !draft.repair?.client_id) return setError("Fleet and Client are required.");
    if (!draft.lines.length) return setError("Add at least one product to the estimate.");
    if (draft.lines.some(l => !l.product_id || Number(l.quantity) <= 0)) return setError("Every estimate line needs a product and valid quantity.");
    setSaving(true); setError("");
    try {
      const payload = {
        ...draft.repair,
        receiving_datetime: new Date(draft.repair.receiving_datetime).toISOString(),
        estimate_items: draft.lines.map(l => ({ product_id: l.product_id, quantity: Number(l.quantity), price: Number(l.price), total_price: Number(l.total_price) })),
        estimate_total: grandTotal,
      };
      const { data } = await api.post("/repairing", payload);
      sessionStorage.removeItem(REPAIR_DRAFT_KEY);
      navigate(`/repairing/${getId(data)}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not create the estimate.");
    } finally { setSaving(false); }
  };

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / ESTIMATE</span><h2>Create Estimate</h2><p>Add products, quantities and prices for this repair.</p></div>
        <button className="secondary-btn" onClick={() => navigate("/repairing/add")}><ChevronLeft size={17} /> Back</button>
      </section>
      <section className="panel">
        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        <div className="estimate-meta">
          <div><span>Fleet / Vehicle</span><strong>{getFleetOptionLabel(fleets.find((x) => getId(x) === draft.repair?.fleet_id)) || draft.repair?.fleet_id || "—"}</strong></div>
          <div><span>Client</span><strong>{getClientName(clients.find((x) => getId(x) === draft.repair?.client_id)) || draft.repair?.client_id || "—"}</strong></div>
          <div><span>Receiving</span><strong>{formatDateTime(draft.repair?.receiving_datetime)}</strong></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Quantity</th><th>Price</th><th>Total Price</th><th>Action</th></tr></thead>
            <tbody>
              {draft.lines.map((line, index) => (
                <tr key={index}>
                  <td><select value={line.product_id} onChange={e => updateLine(index, "product_id", e.target.value)}><option value="">Select product</option>{products.map(p => <option key={getId(p)} value={getId(p)}>{getProductName(p)}</option>)}</select></td>
                  <td><input type="number" min="0.01" step="0.01" value={line.quantity} onChange={e => updateLine(index, "quantity", e.target.value)} /></td>
                  <td><input type="number" min="0" step="0.01" value={line.price} onChange={e => updateLine(index, "price", e.target.value)} /></td>
                  <td><strong>{Number(line.total_price || 0).toFixed(2)}</strong></td>
                  <td><button className="action-btn delete" type="button" onClick={() => removeLine(index)}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="estimate-footer">
          <button className="secondary-btn" type="button" onClick={addLine}><Plus size={17} /> Add Product</button>
          <div className="estimate-total"><span>Grand Total</span><strong>{grandTotal.toFixed(2)}</strong></div>
        </div>
        <div className="modal-actions">
          <button className="secondary-btn" onClick={() => { sessionStorage.removeItem(REPAIR_DRAFT_KEY); navigate("/repairing"); }}><Trash2 size={17} /> Delete</button>
          <button className="primary-btn" disabled={saving} onClick={confirmEstimate}><Save size={17} /> {saving ? "Confirming..." : "Confirm"}</button>
        </div>
      </section>
    </>
  );
}

function RepairingAlterEstimatePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [repair, setRepair] = useState(null);
  const [products, setProducts] = useState([]);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get(`/repairing/${id}`), api.get("/products")])
      .then(([r, p]) => {
        const repairData = r.data;
        const estimateLines = repairData.estimate_items || repairData.items || repairData.estimate?.items || [];
        setRepair(repairData);
        setProducts(unwrapList(p.data, ["products", "items"]));
        setLines(estimateLines.map((line) => ({
          product_id: getId(line.product) || line.product_id || "",
          quantity: line.quantity ?? 1,
          price: line.price ?? 0,
          total_price: line.total_price ?? line.total ?? 0,
        })));
      })
      .catch((err) => setError(err.response?.data?.message || err.response?.data?.detail || "Could not load estimate."));
  }, [id]);

  const updateLine = (index, key, value) => {
    const next = [...lines];
    next[index] = { ...next[index], [key]: value };
    if (key === "product_id") {
      const p = products.find((x) => getId(x) === value);
      if (p) next[index].price = Number(p.salePrice ?? p.sale_price ?? p.price ?? 0);
    }
    next[index].total_price = Number(next[index].quantity || 0) * Number(next[index].price || 0);
    setLines(next);
  };

  const addLine = () => setLines([...lines, { product_id: "", quantity: 1, price: 0, total_price: 0 }]);
  const removeLine = (index) => setLines(lines.filter((_, i) => i !== index));
  const total = lines.reduce((sum, l) => sum + Number(l.total_price || 0), 0);

  const saveEstimate = async () => {
    if (!lines.length) return setError("Add at least one product to the estimate.");
    if (lines.some((l) => !l.product_id || Number(l.quantity) <= 0)) return setError("Every estimate line needs a product and valid quantity.");
    setSaving(true);
    setError("");
    try {
      const payload = {
        estimate_items: lines.map((l) => ({
          product_id: l.product_id,
          quantity: Number(l.quantity),
          price: Number(l.price),
          total_price: Number(l.total_price),
        })),
        estimate_total: total,
      };
      const { data } = await api.put(`/repairing/${id}`, payload);
      navigate(`/repairing/${getId(data) || id}`);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not update the estimate.");
    } finally {
      setSaving(false);
    }
  };

  if (!repair) return <div className="loading-state"><div className="spinner" /> Loading estimate...</div>;

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / ALTER ESTIMATE</span><h2>Alter Estimate</h2><p>Update products, quantities and prices before or during the repair workflow.</p></div>
        <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}><ChevronLeft size={17} /> Back to Detail</button>
      </section>
      <section className="panel">
        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Quantity</th><th>Price</th><th>Total Price</th><th>Action</th></tr></thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={index}>
                  <td><select value={line.product_id} onChange={(e) => updateLine(index, "product_id", e.target.value)}><option value="">Select product</option>{products.map((p) => <option key={getId(p)} value={getId(p)}>{getProductName(p)}</option>)}</select></td>
                  <td><input type="number" min="0.01" step="0.01" value={line.quantity} onChange={(e) => updateLine(index, "quantity", e.target.value)} /></td>
                  <td><input type="number" min="0" step="0.01" value={line.price} onChange={(e) => updateLine(index, "price", e.target.value)} /></td>
                  <td><strong>{Number(line.total_price || 0).toFixed(2)}</strong></td>
                  <td><button className="action-btn delete" type="button" onClick={() => removeLine(index)}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="estimate-footer">
          <button className="secondary-btn" type="button" onClick={addLine}><Plus size={17} /> Add Product</button>
          <div className="estimate-total"><span>Grand Total</span><strong>{total.toFixed(2)}</strong></div>
        </div>
        <div className="modal-actions">
          <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}>Cancel</button>
          <button className="primary-btn" disabled={saving} onClick={saveEstimate}><Save size={17} /> {saving ? "Saving..." : "Save Estimate"}</button>
        </div>
      </section>
    </>
  );
}

function RepairingDetailPage({ user = null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const canEditRepair = hasAtLeast(user, "repair", "edit");
  const canEditInvoice = hasAtLeast(user, "invoice", "edit");
  const [repair, setRepair] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentSaving, setPaymentSaving] = useState(false);
  // The "Receive Payment" form only opens by itself for a brand-new
  // (never-paid) invoice. Once at least one payment exists, it stays
  // closed automatically — the person sees the Payment History (with
  // date & time) instead, and can tap "Record Another Payment" to bring
  // the form back if there's still an amount due.
  const [payFormOpen, setPayFormOpen] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/repairing/${id}`);
      setRepair(data);
      const invoice = data.invoice || {};
      const invoiceTotal = Number(invoice.total_amount || 0);
      const paymentState = getInvoicePaymentState(invoice, id, invoiceTotal);
      setPaymentAmount(paymentState.due > 0 ? paymentState.due.toFixed(2) : "");
      setPaymentMethod(invoice.payment_method || "Cash");
      setPayFormOpen(getPaymentHistory(invoice).length === 0);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not load repair details.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const action = async (type) => {
    setWorking(true); setError("");
    try {
      const endpoint = type === "start" ? `/repairing/${id}/start` : `/repairing/${id}/close`;
      const { data } = await api.put(endpoint); setRepair(data);
    } catch (err) { setError(err.response?.data?.message || err.response?.data?.detail || `Could not ${type} work.`); }
    finally { setWorking(false); }
  };

  const payInvoice = async () => {
    const invoice = repair?.invoice || {};
    const amount = Number(paymentAmount || 0);
    if (!invoice.invoice_number) return setError("Generate the invoice before making a payment.");
    if (amount <= 0) return setError("Enter a payment amount greater than 0.");
    setPaymentSaving(true); setError("");
    try {
      // The backend is the source of truth here: it computes the new
      // cumulative paid amount, the payment status, and — if this payment
      // is more than what was due — turns the extra into client credit.
      // We just send the amount being paid right now.
      await api.put(`/repairing/${id}/invoice`, {
        payment_amount: amount,
        payment_method: paymentMethod,
      });
      setPaymentAmount("");
      await load();
    } catch (err) { setError(err.response?.data?.message || err.response?.data?.detail || "Could not record payment."); }
    finally { setPaymentSaving(false); }
  };

  if (loading) return <div className="loading-state"><div className="spinner" /> Loading repair details...</div>;
  if (!repair) return <div className="panel"><div className="alert error"><AlertCircle size={17} />{error || "Repair not found."}</div></div>;

  const lines = repair.estimate_items || repair.items || repair.estimate?.items || [];
  const total = Number(repair.estimate_total ?? repair.estimate?.total ?? lines.reduce((s, l) => s + Number(l.total_price || l.total || 0), 0));
  const status = String(repair.status || "ESTIMATE").toUpperCase();
  const canStart = !repair.start_datetime && !repair.start_date_time && !["CLOSED", "COMPLETED"].includes(status);
  const canClose = (repair.start_datetime || repair.start_date_time) && !repair.close_datetime && !repair.close_date_time && !["CLOSED", "COMPLETED"].includes(status);
  const jobCard = repair.jobCard || {};
  const invoice = repair.invoice || {};
  const hasInvoice = Boolean(invoice.invoice_number);
  const canGenerateInvoice = status === "CLOSED" && !hasInvoice;
  const grandTotal = total + Number(jobCard.laborCost || 0);
  const invoiceTotal = Number(invoice.total_amount || grandTotal);
  const paymentState = getInvoicePaymentState(invoice, id, invoiceTotal);
  const paidAmount = paymentState.paid;
  const dueAmount = paymentState.due;
  const extraAmount = paymentState.extra;
  const paymentStatus = paymentState.status;
  const paymentHistory = getPaymentHistory(invoice);
  const clientCredit = Number(repair.client?.creditBalance || 0);
  const sequence = repair.sequence_number || repair.sequence || repair.number || id;
  const saleOrderNumber = invoice.sale_order_number || repair.sale_order_number || repair.saleOrder?.number || `SO-${String(sequence).replace(/\D/g, "").padStart(6, "0")}`;

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / DETAIL</span><h2>{sequence}</h2><p>Complete repair, estimate, work status and billing information.</p></div>
        <div className="flex gap-2 flex-wrap">
          {canStart && canEditRepair && <button className="primary-btn" disabled={working} onClick={() => action("start")}><Play size={17} /> Start Work</button>}
          {canClose && canEditRepair && <button className="secondary-btn" disabled={working} onClick={() => action("close")}><Square size={16} /> Close / End Work</button>}
          {canEditRepair && <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}/estimate`)}><Pencil size={16} /> Alter Estimate</button>}
          {canEditRepair && <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}/jobcard`)}><ClipboardList size={17} /> Job Card</button>}
          {canGenerateInvoice && canEditInvoice && <button className="primary-btn" onClick={() => navigate(`/repairing/${id}/invoice`)}><Receipt size={17} /> Generate Invoice</button>}
          {hasInvoice && <button className="secondary-btn" onClick={() => navigate(`/invoices/${id}`)}><Receipt size={17} /> View Invoice</button>}
        </div>
      </section>
      {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}

      <section className="panel">
        <div className="repair-status"><span className="tag">{repair.status || "Estimate"}</span><span><Clock3 size={15} /> Receiving: {formatDateTime(repair.receiving_datetime || repair.receiving_date_time)}</span></div>
        <div className="detail-grid">
          <div><span>Fleet</span><strong>{getFleetOptionLabel(repair.fleet) || repair.fleet_id || "—"}</strong></div>
          <div><span>Client</span><strong>{getClientName(repair.client) || repair.client_id || "—"}</strong></div>
          <div><span>Receiving Date & Time</span><strong>{formatDateTime(repair.receiving_datetime || repair.receiving_date_time)}</strong></div>
          <div><span>Start Date & Time</span><strong>{formatDateTime(repair.start_datetime || repair.start_date_time)}</strong></div>
          <div><span>Closing Date & Time</span><strong>{formatDateTime(repair.close_datetime || repair.close_date_time)}</strong></div>
          <div><span>Estimate Total</span><strong>{total.toFixed(2)}</strong></div>
        </div>
        <div className="repair-fault"><span>Fault / Details</span><p>{repair.fault || "—"}</p></div>
        <div className="panel-heading"><div><span className="eyebrow">ESTIMATE</span><h3>Products & Services</h3></div></div>
        <div className="table-wrap"><table><thead><tr><th>Product</th><th>Type</th><th>Quantity</th><th>Unit Price</th><th>Total Price</th></tr></thead><tbody>{lines.map((line, index) => <tr key={line._id || index}><td>{getProductName(line.product) || line.product_name || line.productName || "—"}</td><td>{line.product?.type || "—"}</td><td>{line.quantity}</td><td>{Number(line.price || 0).toFixed(2)}</td><td>{Number(line.total_price ?? line.total ?? 0).toFixed(2)}</td></tr>)}</tbody></table></div>
        <div className="estimate-total"><span>Grand Total</span><strong>{total.toFixed(2)}</strong></div>
        <div className="panel-heading"><div><span className="eyebrow">JOB CARD</span><h3>Assigned Mechanic & Labor</h3></div></div>
        <div className="detail-grid">
          <div><span>Assigned Employee</span><strong>{jobCard.assignedEmployee?.name || "Not assigned"}</strong></div><div><span>Job Card Status</span><strong className="tag">{(jobCard.status || "not_started").replace("_", " ")}</strong></div><div><span>Labor Hours</span><strong>{Number(jobCard.laborHours || 0)}</strong></div><div><span>Labor Rate</span><strong>{Number(jobCard.laborRate || 0).toFixed(2)}</strong></div><div><span>Labor Cost</span><strong>{Number(jobCard.laborCost || 0).toFixed(2)}</strong></div>
        </div>
        {jobCard.notes && <div className="repair-fault"><span>Job Card Notes</span><p>{jobCard.notes}</p></div>}
        <div className="estimate-total"><span>Grand Total (Parts + Labor)</span><strong>{grandTotal.toFixed(2)}</strong></div>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">SALE ORDER</span><h3>Sale Order {saleOrderNumber}</h3></div></div>
        <p>Status: <strong>{hasInvoice ? "confirmed" : "draft"}</strong> · Total: <strong>{invoiceTotal.toFixed(2)}</strong></p>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">BILLING</span><h3>Billing</h3></div>{hasInvoice && <button className="secondary-btn" onClick={() => navigate(`/invoices/${id}`)}><Receipt size={16} /> Open Invoice</button>}</div>
        {!hasInvoice ? (
          <div className="empty-state"><div className="empty-icon"><Receipt size={20} /></div><h3>Invoice not generated</h3><p>Close the repair first, then generate an invoice for this job.</p>{canGenerateInvoice && canEditInvoice && <button className="primary-btn" onClick={() => navigate(`/repairing/${id}/invoice`)}><Receipt size={17} /> Generate Invoice</button>}</div>
        ) : (
          <>
            <p>Invoice <strong>{invoice.invoice_number}</strong> — <span className={`tag ${paymentStatus === "paid" ? "" : "tag-muted"}`}>{paymentStatus}</span></p>
            <p>Total: <strong>{invoiceTotal.toFixed(2)}</strong> · Paid: <strong>{paidAmount.toFixed(2)}</strong> · Remaining: <strong>{dueAmount.toFixed(2)}</strong>{extraAmount > 0 && <> · Extra Paid: <strong>{extraAmount.toFixed(2)}</strong></>}</p>
            {clientCredit > 0 && <p className="tag-muted">Customer Credit Balance: <strong>{clientCredit.toFixed(2)}</strong></p>}
            {dueAmount > 0 && payFormOpen && canEditInvoice && <div className="form-grid">
              <FormField field={{ name: "payment_amount", label: "Amount", type: "number", step: "0.01", min: "0.01", required: true }} value={paymentAmount} onChange={setPaymentAmount} />
              <FormField field={{ name: "payment_method", label: "Payment Method", type: "select", options: [{ value: "Cash", label: "Cash" }, { value: "Card", label: "Card" }, { value: "Online", label: "Online" }, { value: "Other", label: "Other" }] }} value={paymentMethod} onChange={setPaymentMethod} />
              <div className="modal-actions full-field"><button type="button" className="primary-btn" disabled={paymentSaving} onClick={payInvoice}><Receipt size={17} /> {paymentSaving ? "Paying..." : "Pay"}</button></div>
            </div>}
            {dueAmount > 0 && !payFormOpen && canEditInvoice && (
              <button type="button" className="secondary-btn" onClick={() => setPayFormOpen(true)}>
                <Receipt size={16} /> Record Another Payment
              </button>
            )}
            {dueAmount <= 0 && <div className="alert page-alert"><CheckCircle2 size={17} /> Invoice fully paid.</div>}
            {paymentHistory.length > 0 && (() => {
              let running = 0;
              const rows = paymentHistory.map((p) => {
                running += Number(p.amount || 0);
                return { ...p, running_total: running };
              });
              return (
                <div className="payment-history">
                  <div className="panel-heading"><div><span className="eyebrow">HISTORY</span><h3>Payment History</h3></div></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Date &amp; Time</th><th>Total Bill</th><th>Amount Paid</th><th>Method</th><th>Credit Applied</th><th>Paid So Far</th><th>Remaining</th></tr></thead>
                      <tbody>
                        {rows.slice().reverse().map((p, i) => (
                          <tr key={i}>
                            <td>{formatDateTime(p.paid_at)}</td>
                            <td>{invoiceTotal.toFixed(2)}</td>
                            <td>{Number(p.amount || 0).toFixed(2)}</td>
                            <td><span className="tag">{p.method}</span></td>
                            <td>{Number(p.credit_applied || 0).toFixed(2)}</td>
                            <td>{Math.min(p.running_total, invoiceTotal).toFixed(2)}</td>
                            <td>{Math.max(invoiceTotal - Math.min(p.running_total, invoiceTotal), 0).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </section>
    </>
  );
}

/* =========================================================
   JOB CARD PAGE
========================================================= */

function JobCardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [repair, setRepair] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState({ assignedEmployee: "", laborHours: 0, status: "not_started", notes: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get(`/repairing/${id}`), api.get("/employees")])
      .then(([r, e]) => {
        const repairData = r.data;
        setRepair(repairData);
        setEmployees(unwrapList(e.data, ["employees", "items"]));
        const jc = repairData.jobCard || {};
        setForm({
          assignedEmployee: getId(jc.assignedEmployee) || "",
          laborHours: jc.laborHours ?? 0,
          status: jc.status || "not_started",
          notes: jc.notes || "",
        });
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load job card."));
  }, [id]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        assignedEmployee: form.assignedEmployee || null,
        laborHours: Number(form.laborHours || 0),
        status: form.status,
        notes: form.notes,
      };
      const { data } = await api.put(`/repairing/${id}/jobcard`, payload);
      navigate(`/repairing/${getId(data) || id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update the job card.");
    } finally {
      setSaving(false);
    }
  };

  if (!repair) return <div className="loading-state"><div className="spinner" /> Loading job card...</div>;

  const selectedEmployee = employees.find((emp) => getId(emp) === form.assignedEmployee);

  // Don't offer inactive/former employees for a new assignment — but if
  // this job card was already assigned to someone who has since been
  // deactivated, keep them selectable so the existing assignment doesn't
  // silently disappear from the dropdown.
  const assignableEmployees = employees.filter(
    (emp) => emp.status !== "inactive" || getId(emp) === form.assignedEmployee
  );

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / JOB CARD</span><h2>Job Card — {repair.sequence_number}</h2><p>Assign a mechanic, track labor hours and job progress for this repair.</p></div>
        <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}><ChevronLeft size={17} /> Back to Detail</button>
      </section>
      <section className="panel">
        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        <form onSubmit={save} className="form-grid">
          <FormField
            field={{
              name: "assignedEmployee",
              label: "Assigned Employee / Mechanic",
              type: "select",
              empty: "Unassigned",
              options: assignableEmployees.map((emp) => ({
                value: getId(emp),
                label: `${emp.name} — ${emp.designation}${emp.mechanicHourlyRate ? ` (${Number(emp.hourlyRate || 0).toFixed(2)}/hr)` : ""}${emp.status === "inactive" ? " (Inactive)" : ""}`,
              })),
            }}
            value={form.assignedEmployee}
            onChange={(v) => setForm({ ...form, assignedEmployee: v })}
          />

          <FormField
            field={{ name: "laborHours", label: "Labor Hours", type: "number", step: "0.5", min: "0" }}
            value={form.laborHours}
            onChange={(v) => setForm({ ...form, laborHours: v })}
          />

          <FormField
            field={{
              name: "status",
              label: "Job Card Status",
              type: "select",
              options: [
                { value: "not_started", label: "Not Started" },
                { value: "assigned", label: "Assigned" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
              ],
            }}
            value={form.status}
            onChange={(v) => setForm({ ...form, status: v })}
          />

          <FormField
            field={{ name: "notes", label: "Job Card Notes", textarea: true, placeholder: "Work performed, parts used, special instructions..." }}
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />

          {selectedEmployee && !selectedEmployee.mechanicHourlyRate && (
            <div className="alert page-alert full-field">
              <AlertCircle size={17} /> This employee isn't on an hourly mechanic rate, so labor cost will be recorded as 0.
            </div>
          )}

          <div className="modal-actions full-field">
            <button type="button" className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}>Cancel</button>
            <button type="submit" className="primary-btn" disabled={saving}><Save size={17} /> {saving ? "Saving..." : "Save Job Card"}</button>
          </div>
        </form>
      </section>
    </>
  );
}

/* =========================================================
   GENERATE INVOICE PAGE
========================================================= */

function GenerateInvoicePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [repair, setRepair] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ payment_method: "Cash", total_amount: "", notes: "" });

  useEffect(() => {
    api.get(`/repairing/${id}`)
      .then(({ data }) => {
        setRepair(data);
        const suggested = Number(data.estimate_total || 0) + Number(data.jobCard?.laborCost || 0);
        setForm((f) => ({ ...f, total_amount: suggested.toFixed(2) }));
      })
      .catch((err) => setError(err.response?.data?.message || "Could not load repair."));
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const totalAmount = Number(form.total_amount || 0);
      const payload = {
        payment_method: form.payment_method,
        total_amount: totalAmount,
        notes: form.notes,
      };
      // paid_amount/payment_status/payments are set server-side (always 0 /
      // "unpaid" / [] for a brand-new invoice) — no need to send them.
      const { data } = await api.post(`/repairing/${id}/invoice`, payload);

      navigate(`/invoices/${getId(data) || id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate the invoice.");
    } finally {
      setSaving(false);
    }
  };

  if (!repair) return <div className="loading-state"><div className="spinner" /> Loading...</div>;

  if (repair.status !== "closed") {
    return (
      <section className="panel">
        <div className="alert error"><AlertCircle size={17} /> Close this repair job before generating an invoice.</div>
        <div className="modal-actions"><button className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}>Back to Detail</button></div>
      </section>
    );
  }

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">REPAIRING / INVOICE</span><h2>Generate Invoice — {repair.sequence_number}</h2><p>Confirm the amount and payment method to invoice this repair.</p></div>
        <button className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}><ChevronLeft size={17} /> Back to Detail</button>
      </section>
      <section className="panel">
        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        <form onSubmit={submit} className="form-grid">
          <FormField
            field={{ name: "total_amount", label: "Total Amount", type: "number", step: "0.01", min: "0", required: true }}
            value={form.total_amount}
            onChange={(v) => setForm({ ...form, total_amount: v })}
          />

          <FormField
            field={{
              name: "payment_method",
              label: "Payment Method",
              type: "select",
              required: true,
              options: [
                { value: "Cash", label: "Cash" },
                { value: "Card", label: "Card" },
                { value: "Online", label: "Online" },
                { value: "Other", label: "Other" },
              ],
            }}
            value={form.payment_method}
            onChange={(v) => setForm({ ...form, payment_method: v })}
          />

          <FormField
            field={{ name: "notes", label: "Notes", textarea: true, placeholder: "Optional notes for this invoice..." }}
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />

          <div className="modal-actions full-field">
            <button type="button" className="secondary-btn" onClick={() => navigate(`/repairing/${id}`)}>Cancel</button>
            <button type="submit" className="primary-btn" disabled={saving}><Receipt size={17} /> {saving ? "Generating..." : "Generate Invoice"}</button>
          </div>
        </form>
      </section>
    </>
  );
}

/* =========================================================
   INVOICES (LIST + DETAIL)
========================================================= */

function InvoicesPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("list"); // list | kanban
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (q = search) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/invoices", { params: q ? { search: q } : {} });
      setItems(unwrapList(data));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(""); }, []);
  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">WORKSHOP MANAGEMENT</span><h2>Invoices</h2><p>All invoiced repairs, amounts and payment status in one place.</p></div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/invoices/dashboard")}>
            <BarChart3 size={17} /> Dashboard
          </button>
        </div>
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice number or repair..." />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
          <span className="result-count">{items.length} {items.length === 1 ? "invoice" : "invoices"}</span>
        </div>

        {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}
        {loading ? (
          <div className="loading-state"><div className="spinner" /> Loading invoices...</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Receipt size={20} /></div>
            <h3>No invoices yet</h3>
            <p>Invoices appear here once a closed repair job is invoiced.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Invoice #</th><th>Repair</th><th>Client</th><th>Total Amount</th><th>Payment Method</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={getId(item)}>
                    <td><strong>{item.invoice?.invoice_number}</strong></td>
                    <td>{item.sequence_number}</td>
                    <td>{item.client?.name || "—"}</td>
                    <td>{Number(item.invoice?.total_amount || 0).toFixed(2)}</td>
                    <td><span className="tag">{item.invoice?.payment_method}</span></td>
                    <td><span className={`tag ${item.invoice?.payment_status === "paid" ? "" : "tag-muted"}`}>{item.invoice?.payment_status}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="action-btn edit" title="Open" onClick={() => navigate(`/invoices/${getId(item)}`)}><ChevronRight size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function InvoiceDetailPage({ user = null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const canEditInvoice = hasAtLeast(user, "invoice", "edit");
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  // Same rule as the Repairing Detail page: the pay-form auto-opens only
  // when there is no payment yet. Once a payment exists it stays closed,
  // and the Payment History (with date & time) is shown instead.
  const [payFormOpen, setPayFormOpen] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get(`/invoices/${id}`);
      setItem(data);
      const inv = data.invoice || data;
      const total = Number(inv.total_amount || 0);
      const paymentState = getInvoicePaymentState(inv, id, total);
      setPaymentAmount(paymentState.due > 0 ? paymentState.due.toFixed(2) : "");
      setPaymentMethod(inv.payment_method || "Cash");
      setPayFormOpen(getPaymentHistory(inv).length === 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load invoice.");
    }
  };

  useEffect(() => { load(); }, [id]);

  const recordPayment = async () => {
    const amount = Number(paymentAmount || 0);
    if (amount <= 0) return setError("Enter a payment amount greater than 0.");
    setSaving(true);
    setError("");
    try {
      // The backend computes the new cumulative paid amount, status, and
      // any overpayment → client credit conversion. We just send the
      // amount being paid right now.
      await api.put(`/repairing/${id}/invoice`, {
        payment_amount: amount,
        payment_method: paymentMethod,
      });
      setPaymentAmount("");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || "Could not record payment.");
    } finally {
      setSaving(false);
    }
  };

  if (!item) return <div className="loading-state"><div className="spinner" /> Loading invoice...</div>;

  const invoice = item.invoice || item;
  const jobCard = item.jobCard || {};
  const total = Number(invoice.total_amount || 0);
  const paymentState = getInvoicePaymentState(invoice, id, total);
  const paid = paymentState.paid;
  const due = paymentState.due;
  const extra = paymentState.extra;
  const status = paymentState.status;
  const paymentHistory = getPaymentHistory(invoice);
  const clientCredit = Number(item.client?.creditBalance || 0);

  return (
    <>
      <section className="page-heading">
        <div><span className="eyebrow">INVOICE</span><h2>{invoice.invoice_number}</h2><p>Full invoice details for repair {item.sequence_number || item.sequence || "—"}.</p></div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate(`/repairing/${getId(item)}`)}><ChevronRight size={17} /> View Repair</button>
        </div>
      </section>
      {error && <div className="alert error page-alert"><AlertCircle size={17} />{error}</div>}

      <section className="panel">
        <div className="detail-grid">
          <div><span>Client</span><strong>{getClientName(item.client) || "—"}</strong></div>
          <div><span>Fleet</span><strong>{getFleetOptionLabel(item.fleet) || "—"}</strong></div>
          <div><span>Total Amount</span><strong>{total.toFixed(2)}</strong></div>
          <div><span>Paid Amount</span><strong>{paid.toFixed(2)}</strong></div>
          <div><span>Remaining Due</span><strong>{due.toFixed(2)}</strong></div>
          {extra > 0 && <div><span>Extra Paid</span><strong>{extra.toFixed(2)}</strong></div>}
          <div><span>Payment Method</span><strong className="tag">{invoice.payment_method || "—"}</strong></div>
          <div><span>Payment Status</span><strong className={`tag ${status === "paid" ? "" : "tag-muted"}`}>{status}</strong></div>
          <div><span>Issued Date</span><strong>{formatDateTime(invoice.issued_date)}</strong></div>
          <div><span>Estimate Total</span><strong>{Number(item.estimate_total || 0).toFixed(2)}</strong></div>
          <div><span>Labor Cost</span><strong>{Number(jobCard.laborCost || 0).toFixed(2)}</strong></div>
          <div><span>Customer Credit Balance</span><strong>{clientCredit.toFixed(2)}</strong></div>
        </div>
        {invoice.notes && <div className="repair-fault"><span>Notes</span><p>{invoice.notes}</p></div>}
      </section>

      {due > 0 && canEditInvoice ? (
        <section className="panel">
          <div className="panel-heading"><div><span className="eyebrow">PAYMENT</span><h3>Receive Payment</h3></div></div>
          {payFormOpen ? (
            <div className="form-grid">
              <FormField field={{ name: "payment_amount", label: "Amount", type: "number", step: "0.01", min: "0.01", required: true }} value={paymentAmount} onChange={setPaymentAmount} />
              <FormField field={{ name: "payment_method", label: "Payment Method", type: "select", options: [{ value: "Cash", label: "Cash" }, { value: "Card", label: "Card" }, { value: "Online", label: "Online" }, { value: "Other", label: "Other" }] }} value={paymentMethod} onChange={setPaymentMethod} />
              <div className="modal-actions full-field"><button className="primary-btn" disabled={saving} onClick={recordPayment}><Receipt size={17} /> {saving ? "Saving..." : `Pay ${Number(paymentAmount || 0).toFixed(2)}`}</button></div>
            </div>
          ) : (
            <button type="button" className="secondary-btn" onClick={() => setPayFormOpen(true)}>
              <Receipt size={16} /> Record Another Payment
            </button>
          )}
        </section>
      ) : due > 0 ? (
        <section className="panel"><div className="alert page-alert"><Receipt size={17} /> Payment due. Ask an admin to record this payment.</div></section>
      ) : (
        <section className="panel"><div className="alert page-alert"><CheckCircle2 size={17} /> Invoice fully paid. Remaining due: 0.00</div></section>
      )}

      {paymentHistory.length > 0 && (
        <section className="panel">
          <div className="panel-heading"><div><span className="eyebrow">HISTORY</span><h3>Payment History</h3></div></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date &amp; Time</th><th>Total Bill</th><th>Amount Paid</th><th>Method</th><th>Credit Applied</th><th>Paid So Far</th><th>Status</th></tr></thead>
              <tbody>
                {(() => { let run = 0; const billed = Number(total ?? 0); return paymentHistory.map((p) => { run += Number(p.amount || 0); return { ...p, running_total: Math.min(run, billed || run), status: run >= billed && billed > 0 ? "paid" : "partial" }; }); })().reverse().map((p, i) => (
                  <tr key={i}>
                    <td>{formatDateTime(p.paid_at)}</td>
                    <td>{Number(p.total_amount ?? total ?? 0).toFixed(2)}</td>
                    <td>{Number(p.amount || 0).toFixed(2)}</td>
                    <td><span className="tag">{p.method}</span></td>
                    <td>{Number(p.credit_applied || 0).toFixed(2)}</td>
                    <td>{Number(p.running_total || 0).toFixed(2)}</td>
                    <td><span className={`tag ${p.status === "paid" ? "" : "tag-muted"}`}>{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}


/* =========================================================
   SHARED DASHBOARD DATE-FILTER HELPERS
========================================================= */

function dashStartOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function dashStartOfWeek() {
  const d = dashStartOfToday();
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1; // Monday-start week
  d.setDate(d.getDate() - diff);
  return d;
}

function dashStartOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function dashStartOfYear() {
  const now = new Date();
  return new Date(now.getFullYear(), 0, 1);
}

function matchesQuickDateMode(rawDate, mode, fromDate, toDate) {
  if (mode === "all") return true;
  if (!rawDate) return false;

  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return false;

  const [start, end] = getProductDateRange(mode, fromDate, toDate);
  if (start && d < start) return false;
  if (end && d > end) return false;
  // If both null (unknown mode) keep the row
  if (!start && !end && mode !== "all") return true;
  return true;
}

function monthBucketKey(rawDate) {
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthBucketLabel(key) {
  const [y, m] = key.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString(undefined, { month: "short", year: "2-digit" });
}

const CURRENCY_FORMAT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

function money(value) {
  return CURRENCY_FORMAT.format(Number(value) || 0);
}

/* =========================================================
   INVOICE DASHBOARD
========================================================= */

function InvoiceDashboardPage() {
  const navigate = useNavigate();
  const listRef = useRef(null);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [clientFilter, setClientFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState(""); // '', paid, partial, unpaid
  const [methodFilter, setMethodFilter] = useState(""); // '', Cash, Card, Online, Other
  const [dateMode, setDateMode] = useState("all"); // all, today, week, month, year, custom
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/invoices");
      setItems(unwrapList(data, ["invoices", "items", "data"]));
    } catch (err) {
      setError(err.response?.data?.message || "Could not load the invoice dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const scrollToList = () => {
    setTimeout(() => {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  };

  const clientOptions = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const cid = getId(item.client);
      if (!cid || map.has(cid)) return;
      map.set(cid, getClientName(item.client) || "Unnamed client");
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  const enriched = useMemo(() => {
    return items.map((item) => {
      const invoice = item.invoice || {};
      const total = Number(invoice.total_amount || 0);
      const id = getId(item);
      const paymentState = getInvoicePaymentState(invoice, id, total);
      return {
        raw: item,
        id,
        invoiceNumber: invoice.invoice_number || "—",
        clientId: getId(item.client),
        clientName: getClientName(item.client) || "Unknown client",
        method: invoice.payment_method || "Other",
        total,
        paid: paymentState.paid,
        due: paymentState.due,
        status: paymentState.status,
        refDate: invoice.issued_date || item.createdAt,
      };
    });
  }, [items]);

  const filtered = useMemo(() => {
    return enriched.filter((row) => {
      if (clientFilter && String(row.clientId) !== clientFilter) return false;
      if (statusFilter && row.status !== statusFilter) return false;
      if (methodFilter && row.method !== methodFilter) return false;
      if (!matchesQuickDateMode(row.refDate, dateMode, fromDate, toDate)) return false;
      return true;
    });
  }, [enriched, clientFilter, statusFilter, methodFilter, dateMode, fromDate, toDate]);

  const stats = useMemo(() => {
    let totalAmount = 0, received = 0, remaining = 0, paid = 0, partial = 0, unpaid = 0;
    const creditByClient = new Map();
    filtered.forEach((row) => {
      totalAmount += row.total;
      received += row.paid;
      remaining += row.due;
      if (row.status === "paid") paid++;
      else if (row.status === "partial") partial++;
      else unpaid++;
      if (row.clientId && !creditByClient.has(row.clientId)) {
        creditByClient.set(row.clientId, Number(row.raw?.client?.creditBalance || 0));
      }
    });
    const totalCredit = Array.from(creditByClient.values()).reduce((s, v) => s + v, 0);
    return { total: filtered.length, totalAmount, received, remaining, paid, partial, unpaid, totalCredit };
  }, [filtered]);

  const paymentChartData = useMemo(() => ([
    { name: "Fully Paid", value: stats.paid, color: "var(--success-ink)" },
    { name: "Partially Paid", value: stats.partial, color: "var(--warning-ink)" },
    { name: "Unpaid", value: stats.unpaid, color: "var(--danger-ink)" },
  ]), [stats]);

  const receivedVsRemainingData = useMemo(() => ([
    { name: "Received", amount: stats.received, color: "var(--success-ink)" },
    { name: "Remaining", amount: stats.remaining, color: "var(--danger-ink)" },
  ]), [stats]);

  const monthlyData = useMemo(() => {
    const buckets = {};
    filtered.forEach((row) => {
      const key = monthBucketKey(row.refDate);
      if (!key) return;
      if (!buckets[key]) buckets[key] = { count: 0, amount: 0, received: 0 };
      buckets[key].count++;
      buckets[key].amount += row.total;
      buckets[key].received += row.paid;
    });
    return Object.entries(buckets)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, v]) => ({ month: monthBucketLabel(key), ...v }));
  }, [filtered]);

  const topClientsData = useMemo(() => {
    const totals = {};
    filtered.forEach((row) => {
      const label = row.clientName || "Unknown client";
      totals[label] = (totals[label] || 0) + row.total;
    });
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, amount]) => ({
        name: name.length > 16 ? `${name.slice(0, 16)}…` : name,
        amount,
      }));
  }, [filtered]);

  const highestInvoice = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.reduce((max, row) => (row.total > (max?.total || 0) ? row : max), null);
  }, [filtered]);

  const hasActiveFilters = Boolean(clientFilter || statusFilter || methodFilter || dateMode !== "all");

  const resetFilters = () => {
    setClientFilter("");
    setStatusFilter("");
    setMethodFilter("");
    setDateMode("all");
    setFromDate("");
    setToDate("");
  };

  const applyStatusCard = (status) => {
    setStatusFilter((prev) => (prev === status ? "" : status));
    scrollToList();
  };

  const showAllCard = () => {
    resetFilters();
    scrollToList();
  };

  const dateFilterLabel = useMemo(() => {
    if (dateMode === "today") return "Today";
    if (dateMode === "week") return "This Week";
    if (dateMode === "month") return "This Month";
    if (dateMode === "year") return "This Year";
    if (dateMode === "custom") {
      if (fromDate && toDate) return `${fromDate} → ${toDate}`;
      if (fromDate) return `From ${fromDate}`;
      if (toDate) return `Until ${toDate}`;
      return "Custom range";
    }
    return "";
  }, [dateMode, fromDate, toDate]);

  return (
    <>
      <section className="repair-dash-header">
        <div>
          <span className="eyebrow">INVOICE MODULE</span>
          <h2>Invoice Dashboard</h2>
          <p>Real-time revenue, collections and payment-status overview for every invoice.</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/invoices")}>
            <Receipt size={16} /> All Invoices
          </button>
        </div>
      </section>

      {error && (
        <div className="alert error page-alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* FILTERS */}
      <section className="filters-panel">
        <div className="filters-heading">
          <div><Filter size={15} /> Filters</div>
          {hasActiveFilters && (
            <button className="filters-clear" onClick={resetFilters}>
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        <div className="filters-row">
          <label className="field">
            <span>Client</span>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
              <option value="">All clients</option>
              {clientOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Payment Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="paid">Fully Paid</option>
              <option value="partial">Partially Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>

          <label className="field">
            <span>Payment Method</span>
            <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
              <option value="">All methods</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Online">Online</option>
              <option value="Other">Other</option>
            </select>
          </label>

          <label className="field">
            <span>Date</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="next_week">Next week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {dateMode === "custom" && (
            <div className="filter-daterange">
              <label className="field">
                <span>From</span>
                <input type="date" value={fromDate} max={maxDateToday()} onChange={(e) => setFromDate(e.target.value)} />
              </label>
              <label className="field">
                <span>To</span>
                <input type="date" value={toDate} max={maxDateToday()} onChange={(e) => setToDate(e.target.value)} />
              </label>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="active-filter-chips">
            {clientFilter && (
              <span className="filter-chip"><Users size={12} /> {clientOptions.find((c) => c.id === clientFilter)?.name || "Client"}</span>
            )}
            {statusFilter && (
              <span className="filter-chip"><ShieldCheck size={12} /> {statusFilter === "paid" ? "Fully Paid" : statusFilter === "partial" ? "Partially Paid" : "Unpaid"}</span>
            )}
            {methodFilter && (
              <span className="filter-chip"><CreditCard size={12} /> {methodFilter}</span>
            )}
            {dateMode !== "all" && (
              <span className="filter-chip"><CalendarDays size={12} /> {dateFilterLabel}</span>
            )}
          </div>
        )}
      </section>

      {/* METRIC CARDS */}
      <section className="metric-grid">
        <MetricCard icon={<Receipt size={19} />} label="Total Invoices" value={loading ? "—" : stats.total} note="Matching current filters" variant="primary" onClick={showAllCard} active={!hasActiveFilters} />
        <MetricCard icon={<DollarSign size={19} />} label="Total Amount" value={loading ? "—" : money(stats.totalAmount)} note="Sum of invoiced amounts" variant="blue" onClick={showAllCard} />
        <MetricCard icon={<ShieldCheck size={19} />} label="Fully Paid" value={loading ? "—" : stats.paid} note="Invoices settled in full" variant="success" onClick={() => applyStatusCard("paid")} active={statusFilter === "paid"} />
        <MetricCard icon={<Clock3 size={19} />} label="Partially Paid" value={loading ? "—" : stats.partial} note="Invoices with a balance due" variant="amber" onClick={() => applyStatusCard("partial")} active={statusFilter === "partial"} />
        <MetricCard icon={<AlertCircle size={19} />} label="Unpaid" value={loading ? "—" : stats.unpaid} note="No payment received yet" variant="orange" onClick={() => applyStatusCard("unpaid")} active={statusFilter === "unpaid"} />
        <MetricCard icon={<Wallet size={19} />} label="Total Received" value={loading ? "—" : money(stats.received)} note="Collected so far" variant="success" onClick={showAllCard} />
        <MetricCard icon={<TrendingDown size={19} />} label="Total Remaining" value={loading ? "—" : money(stats.remaining)} note="Still due from clients" variant="orange" onClick={showAllCard} />
        <MetricCard icon={<CreditCard size={19} />} label="Total Customer Credit" value={loading ? "—" : money(stats.totalCredit)} note="Advance balance owed to clients" variant="primary" onClick={showAllCard} />
      </section>

      {/* CHARTS */}
      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading invoice dashboard...</div>
      ) : filtered.length === 0 ? (
        <section className="panel">
          <div className="empty-state">
            <div className="empty-icon"><Receipt size={20} /></div>
            <h3>No invoices match these filters</h3>
            <p>Try a different client, status or date range.</p>
            {hasActiveFilters && <button className="secondary-btn" onClick={resetFilters}><X size={16} /> Clear filters</button>}
          </div>
        </section>
      ) : (
        <section className="chart-grid">
          {/* PAYMENT STATUS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><ShieldCheck size={16} /></div>
                <div><h3>Payment Status</h3><span>Fully paid vs. partially paid vs. unpaid</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentChartData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} stroke="none">
                    {paymentChartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} invoices`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-legend-row">
              {paymentChartData.map((entry) => (
                <span className="chart-legend-item" key={entry.name}><span className="chart-legend-dot" style={{ background: entry.color }} />{entry.name} · {entry.value}</span>
              ))}
            </div>
          </div>

          {/* REVENUE TREND */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><TrendingUp size={16} /></div>
                <div><h3>Invoice Amount Trend</h3><span>Total invoiced value per month</span></div>
              </div>
            </div>
            {monthlyData.length === 0 ? (
              <div className="chart-empty"><TrendingUp size={22} />No trend data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyData} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="invoiceAmountFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [money(value), "Amount"]} />
                    <Area type="monotone" dataKey="amount" stroke="var(--info-ink)" strokeWidth={2.5} fill="url(#invoiceAmountFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* RECEIVED VS REMAINING */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Wallet size={16} /></div>
                <div><h3>Received vs. Remaining</h3><span>Collected amount vs. amount still due</span></div>
              </div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={receivedVsRemainingData} margin={{ left: 4, right: 18, top: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [money(value), "Amount"]} />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={70}>
                    {receivedVsRemainingData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* MONTHLY INVOICE TRENDS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Receipt size={16} /></div>
                <div><h3>Monthly Invoice Trends</h3><span>Number of invoices raised per month</span></div>
              </div>
            </div>
            {monthlyData.length === 0 ? (
              <div className="chart-empty"><Receipt size={22} />No trend data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value} invoices`, "Count"]} />
                    <Bar dataKey="count" fill="var(--primary-ink)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* PAYMENT COLLECTION TRENDS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><CreditCard size={16} /></div>
                <div><h3>Payment Collection Trends</h3><span>Amount actually collected per month</span></div>
              </div>
            </div>
            {monthlyData.length === 0 ? (
              <div className="chart-empty"><CreditCard size={22} />No trend data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [money(value), "Collected"]} />
                    <Line type="monotone" dataKey="received" stroke="var(--success-ink)" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* TOP CLIENTS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Users size={16} /></div>
                <div><h3>Top Clients by Invoice Amount</h3><span>Highest-billed clients in this selection</span></div>
              </div>
            </div>
            {topClientsData.length === 0 ? (
              <div className="chart-empty"><Users size={22} />No client data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topClientsData} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [money(value), "Invoiced"]} />
                    <Bar dataKey="amount" fill="var(--primary-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* HIGHEST SALE INVOICE */}
          <div className="chart-panel highlight-panel">
            <div className="chart-panel-heading">
              <div>
                <div className="chart-panel-icon"><Trophy size={16} /></div>
                <div><h3>Highest Sale Invoice</h3><span>Largest single invoice in this selection</span></div>
              </div>
            </div>
            {highestInvoice ? (
              <div className="highlight-content">
                <div className="highlight-amount">{money(highestInvoice.total)}</div>
                <div className="highlight-meta">
                  <span className="tag">{highestInvoice.invoiceNumber}</span>
                  <span>{highestInvoice.clientName}</span>
                </div>
                <button className="secondary-btn" onClick={() => navigate(`/invoices/${highestInvoice.id}`)}>
                  <ChevronRight size={15} /> View Invoice
                </button>
              </div>
            ) : (
              <div className="chart-empty"><Trophy size={22} />No invoices for this selection</div>
            )}
          </div>
        </section>
      )}

      {/* FILTERED INVOICE LIST */}
      <section className="panel table-panel" ref={(el) => { listRef.current = el; }}>
        <div className="table-toolbar">
          <div><strong>Filtered Invoices</strong></div>
          <span className="result-count">{filtered.length} {filtered.length === 1 ? "invoice" : "invoices"}</span>
        </div>

        {loading ? (
          <div className="loading-state"><div className="spinner" /> Loading invoices...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Receipt size={20} /></div>
            <h3>No invoices to show</h3>
            <p>Try adjusting or clearing the filters above.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Invoice #</th><th>Client</th><th>Amount</th><th>Received</th><th>Remaining</th><th>Method</th><th>Status</th><th>Date</th><th>Action</th></tr>
              </thead>
              <tbody>
                {filtered
                  .slice()
                  .sort((a, b) => new Date(b.refDate || 0) - new Date(a.refDate || 0))
                  .map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.invoiceNumber}</strong></td>
                      <td>{row.clientName}</td>
                      <td>{money(row.total)}</td>
                      <td>{money(row.paid)}</td>
                      <td>{money(row.due)}</td>
                      <td><span className="tag">{row.method}</span></td>
                      <td><span className={`tag ${row.status === "paid" ? "" : "tag-muted"}`}>{row.status === "paid" ? "Fully Paid" : row.status === "partial" ? "Partially Paid" : "Unpaid"}</span></td>
                      <td>{row.refDate ? new Date(row.refDate).toLocaleDateString() : "—"}</td>
                      <td><button className="action-btn edit" title="Open invoice" onClick={() => navigate(`/invoices/${row.id}`)}><ChevronRight size={16} /></button></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/* =========================================================
   CLIENT DASHBOARD
========================================================= */

function ClientDashboardPage({ user }) {
  const navigate = useNavigate();
  const listRef = useRef(null);

  const [clients, setClients] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [clientFilter, setClientFilter] = useState("");
  const [fleetFilter, setFleetFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState(""); // '', paid, partial, unpaid
  const [repairStatusFilter, setRepairStatusFilter] = useState(""); // '', closed, wip
  const [activeOnly, setActiveOnly] = useState(false);
  const [dateMode, setDateMode] = useState("all"); // all, month, year, custom
  const [monthValue, setMonthValue] = useState(() => new Date().toISOString().slice(0, 7));
  const [yearValue, setYearValue] = useState(() => String(new Date().getFullYear()));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [c, r, f] = await Promise.all([
        api.get("/clients"),
        api.get("/repairing"),
        api.get("/fleet"),
      ]);
      setClients(unwrapList(c.data, ["clients", "items"]));
      setRepairs(unwrapList(r.data, ["repairing", "repairs", "items"]));
      setFleets(unwrapList(f.data, ["fleet", "fleets", "vehicles", "items"]));
    } catch (err) {
      setError(err.response?.data?.message || "Could not load the client dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const scrollToList = () => {
    setTimeout(() => {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  };

  const yearsAvailable = useMemo(() => {
    const set = new Set();
    repairs.forEach((item) => {
      const raw = getRepairRefDate(item);
      if (!raw) return;
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) set.add(d.getFullYear());
    });
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [repairs]);

  // Step 1: repair-level filters (fleet / client / repair status / date)
  const filteredRepairs = useMemo(() => {
    return repairs.filter((item) => {
      if (fleetFilter && String(getId(item.fleet)) !== fleetFilter) return false;
      if (clientFilter && String(getId(item.client)) !== clientFilter) return false;

      if (repairStatusFilter === "closed" && item.status !== "closed") return false;
      if (repairStatusFilter === "wip" && item.status === "closed") return false;

      if (dateMode !== "all") {
        const raw = getRepairRefDate(item);
        if (!raw) return false;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return false;

        if (dateMode === "month") {
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          if (key !== monthValue) return false;
        } else if (dateMode === "year") {
          if (String(d.getFullYear()) !== String(yearValue)) return false;
        } else if (dateMode === "custom") {
          if (fromDate && d < new Date(fromDate)) return false;
          if (toDate) {
            const to = new Date(toDate);
            to.setHours(23, 59, 59, 999);
            if (d > to) return false;
          }
        }
      }

      return true;
    });
  }, [repairs, fleetFilter, clientFilter, repairStatusFilter, dateMode, monthValue, yearValue, fromDate, toDate]);

  // Step 2: aggregate by client
  const aggByClient = useMemo(() => {
    const map = {};
    filteredRepairs.forEach((item) => {
      const cid = getId(item.client);
      if (!cid) return;
      if (!map[cid]) {
        map[cid] = { totalRepairs: 0, completed: 0, wip: 0, totalAmount: 0, received: 0, remaining: 0, invoicedCount: 0 };
      }
      const agg = map[cid];
      agg.totalRepairs++;
      if (item.status === "closed") agg.completed++; else agg.wip++;

      const invoice = item.invoice || {};
      if (invoice.invoice_number) {
        const total = Number(invoice.total_amount || 0);
        const state = getInvoicePaymentState(invoice, getId(item), total);
        agg.totalAmount += total;
        agg.received += state.paid;
        agg.remaining += state.due;
        agg.invoicedCount++;
      }
    });

    Object.values(map).forEach((agg) => {
      if (agg.invoicedCount === 0) agg.paymentStatus = "none";
      else if (agg.remaining <= 0.0001) agg.paymentStatus = "paid";
      else if (agg.received > 0) agg.paymentStatus = "partial";
      else agg.paymentStatus = "unpaid";
    });

    return map;
  }, [filteredRepairs]);

  const otherFiltersActive = Boolean(fleetFilter || repairStatusFilter || dateMode !== "all");

  // Step 3 + 4: build client rows, then apply payment-status / active-only filters
  const clientRows = useMemo(() => {
    let rows = clients
      .filter((c) => !clientFilter || String(getId(c)) === clientFilter)
      .map((c) => {
        const cid = getId(c);
        const agg = aggByClient[cid] || { totalRepairs: 0, completed: 0, wip: 0, totalAmount: 0, received: 0, remaining: 0, paymentStatus: "none" };
        return { client: c, id: cid, name: getClientName(c) || "Unnamed client", ...agg };
      });

    if (otherFiltersActive) rows = rows.filter((r) => r.totalRepairs > 0);
    if (activeOnly) rows = rows.filter((r) => r.totalRepairs > 0);
    if (paymentStatusFilter) rows = rows.filter((r) => r.paymentStatus === paymentStatusFilter);

    return rows;
  }, [clients, clientFilter, aggByClient, otherFiltersActive, activeOnly, paymentStatusFilter]);

  // Repairs belonging only to the clients left after all client-level filtering,
  // so repair-level charts stay perfectly in sync with the cards/table below.
  const finalFilteredRepairs = useMemo(() => {
    const idSet = new Set(clientRows.map((r) => r.id));
    return filteredRepairs.filter((item) => idSet.has(String(getId(item.client))));
  }, [filteredRepairs, clientRows]);

  const stats = useMemo(() => {
    let totalRepairs = 0, completed = 0, wip = 0, totalAmount = 0, received = 0, remaining = 0, fullyPaid = 0, partiallyPaid = 0, totalCredit = 0;
    clientRows.forEach((r) => {
      totalRepairs += r.totalRepairs;
      completed += r.completed;
      wip += r.wip;
      totalAmount += r.totalAmount;
      received += r.received;
      remaining += r.remaining;
      totalCredit += Number(r.client?.creditBalance || 0);
      if (r.paymentStatus === "paid") fullyPaid++;
      else if (r.paymentStatus === "partial") partiallyPaid++;
    });
    const active = clientRows.filter((r) => r.totalRepairs > 0).length;
    return { totalClients: clientRows.length, activeClients: active, totalRepairs, completed, wip, totalAmount, received, remaining, fullyPaid, partiallyPaid, totalCredit };
  }, [clientRows]);

  const paymentStatusChartData = useMemo(() => ([
    { name: "Fully Paid", value: stats.fullyPaid, color: "var(--success-ink)" },
    { name: "Partially Paid", value: stats.partiallyPaid, color: "var(--warning-ink)" },
    { name: "Unpaid", value: clientRows.filter((r) => r.paymentStatus === "unpaid").length, color: "var(--danger-ink)" },
  ]), [stats, clientRows]);

  const repairStatusChartData = useMemo(() => {
    let completed = 0, wip = 0;
    finalFilteredRepairs.forEach((item) => {
      if (item.status === "closed") completed++; else wip++;
    });
    return [
      { name: "Work in Progress", value: wip, color: "var(--warning-ink)" },
      { name: "Completed", value: completed, color: "var(--primary-ink)" },
    ];
  }, [finalFilteredRepairs]);

  const mostRepairsData = useMemo(() => {
    return clientRows
      .slice()
      .sort((a, b) => b.totalRepairs - a.totalRepairs)
      .slice(0, 6)
      .map((r) => ({ name: r.name.length > 16 ? `${r.name.slice(0, 16)}…` : r.name, count: r.totalRepairs }));
  }, [clientRows]);

  const topSpendingData = useMemo(() => {
    return clientRows
      .slice()
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, 6)
      .map((r) => ({ name: r.name.length > 16 ? `${r.name.slice(0, 16)}…` : r.name, amount: r.totalAmount }));
  }, [clientRows]);

  const monthlyTrendData = useMemo(() => {
    const buckets = {};
    finalFilteredRepairs.forEach((item) => {
      const raw = getRepairRefDate(item);
      const key = monthBucketKey(raw);
      if (!key) return;
      buckets[key] = (buckets[key] || 0) + 1;
    });
    return Object.entries(buckets)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, count]) => ({ month: monthBucketLabel(key), count }));
  }, [finalFilteredRepairs]);

  const amountVsReceivedData = useMemo(() => ([
    { name: "Total Amount", value: stats.totalAmount, color: "var(--info-ink)" },
    { name: "Received", value: stats.received, color: "var(--success-ink)" },
    { name: "Remaining", value: stats.remaining, color: "var(--danger-ink)" },
  ]), [stats]);

  const hasActiveFilters = Boolean(clientFilter || fleetFilter || paymentStatusFilter || repairStatusFilter || activeOnly || dateMode !== "all");

  const resetFilters = () => {
    setClientFilter("");
    setFleetFilter("");
    setPaymentStatusFilter("");
    setRepairStatusFilter("");
    setActiveOnly(false);
    setDateMode("all");
    setFromDate("");
    setToDate("");
  };

  const showAllCard = () => { resetFilters(); scrollToList(); };
  const applyRepairStatusCard = (status) => { setRepairStatusFilter((prev) => (prev === status ? "" : status)); scrollToList(); };
  const applyPaymentStatusCard = (status) => { setPaymentStatusFilter((prev) => (prev === status ? "" : status)); scrollToList(); };
  const applyActiveCard = () => { setActiveOnly((prev) => !prev); scrollToList(); };

  const dateFilterLabel = useMemo(() => {
    if (dateMode === "month") {
      const [y, m] = monthValue.split("-");
      return new Date(Number(y), Number(m) - 1, 1).toLocaleString(undefined, { month: "long", year: "numeric" });
    }
    if (dateMode === "year") return yearValue;
    if (dateMode === "custom") {
      if (fromDate && toDate) return `${fromDate} → ${toDate}`;
      if (fromDate) return `From ${fromDate}`;
      if (toDate) return `Until ${toDate}`;
      return "Custom range";
    }
    return "";
  }, [dateMode, monthValue, yearValue, fromDate, toDate]);

  return (
    <>
      <section className="repair-dash-header">
        <div>
          <span className="eyebrow">CLIENT INFO MODULE</span>
          <h2>Client Info Dashboard</h2>
          <p>Live client workload, registered vehicles, repair progress and payment overview.</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={() => navigate("/clients")}>
            <Users size={16} /> All Client Info
          </button>
          {hasAtLeast(user, "client", "edit") && (
            <button className="primary-btn" onClick={() => navigate("/clients/new")}>
              <Plus size={16} /> Add Client Info
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="alert error page-alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* FILTERS */}
      <section className="filters-panel">
        <div className="filters-heading">
          <div><Filter size={15} /> Filters</div>
          {hasActiveFilters && (
            <button className="filters-clear" onClick={resetFilters}>
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        <div className="filters-row">
          <label className="field">
            <span>Client</span>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
              <option value="">All clients</option>
              {clients.map((c) => (
                <option key={getId(c)} value={getId(c)}>{getClientName(c) || getId(c)}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Car / Fleet</span>
            <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value)}>
              <option value="">All vehicles</option>
              {fleets.map((f) => (
                <option key={getId(f)} value={getId(f)}>{getFleetOptionLabel(f) || getId(f)}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Payment Status</span>
            <select value={paymentStatusFilter} onChange={(e) => setPaymentStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="paid">Fully Paid</option>
              <option value="partial">Partially Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>

          <label className="field">
            <span>Repair Status</span>
            <select value={repairStatusFilter} onChange={(e) => setRepairStatusFilter(e.target.value)}>
              <option value="">All repairs</option>
              <option value="wip">Work in Progress</option>
              <option value="closed">Completed</option>
            </select>
          </label>

          <label className="field">
            <span>Date Range</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="next_week">Next week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {dateMode === "month" && (
            <label className="field">
              <span>Select month</span>
              <input type="month" value={monthValue} onChange={(e) => setMonthValue(e.target.value)} />
            </label>
          )}

          {dateMode === "year" && (
            <label className="field">
              <span>Select year</span>
              <select value={yearValue} onChange={(e) => setYearValue(e.target.value)}>
                {yearsAvailable.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
          )}

          {dateMode === "custom" && (
            <div className="filter-daterange">
              <label className="field"><span>From</span><input type="date" value={fromDate} max={maxDateToday()} onChange={(e) => setFromDate(e.target.value)} /></label>
              <label className="field"><span>To</span><input type="date" value={toDate} max={maxDateToday()} onChange={(e) => setToDate(e.target.value)} /></label>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="active-filter-chips">
            {clientFilter && <span className="filter-chip"><Users size={12} />{getClientName(clients.find((c) => getId(c) === clientFilter)) || "Client"}</span>}
            {fleetFilter && <span className="filter-chip"><CarFront size={12} />{getFleetOptionLabel(fleets.find((f) => getId(f) === fleetFilter)) || "Vehicle"}</span>}
            {paymentStatusFilter && <span className="filter-chip"><ShieldCheck size={12} />{paymentStatusFilter === "paid" ? "Fully Paid" : paymentStatusFilter === "partial" ? "Partially Paid" : "Unpaid"}</span>}
            {repairStatusFilter && <span className="filter-chip"><Wrench size={12} />{repairStatusFilter === "closed" ? "Completed" : "Work in Progress"}</span>}
            {activeOnly && <span className="filter-chip"><UserCheck size={12} />Active clients only</span>}
            {dateMode !== "all" && <span className="filter-chip"><CalendarDays size={12} />{dateFilterLabel}</span>}
          </div>
        )}
      </section>

      {/* METRIC CARDS */}
      <section className="metric-grid">
        <MetricCard icon={<Users size={19} />} label="Total Clients" value={loading ? "—" : stats.totalClients} note="Matching current filters" variant="primary" onClick={showAllCard} active={!hasActiveFilters} />
        <MetricCard icon={<UserCheck size={19} />} label="Active Clients" value={loading ? "—" : stats.activeClients} note="Have at least one repair" variant="blue" onClick={applyActiveCard} active={activeOnly} />
        <MetricCard icon={<ClipboardList size={19} />} label="Total Repairs" value={loading ? "—" : stats.totalRepairs} note="Across matching clients" variant="primary" onClick={showAllCard} />
        <MetricCard icon={<CheckCircle2 size={19} />} label="Completed Repairs" value={loading ? "—" : stats.completed} note="Closed repair jobs" variant="success" onClick={() => applyRepairStatusCard("closed")} active={repairStatusFilter === "closed"} />
        <MetricCard icon={<Clock3 size={19} />} label="Work in Progress" value={loading ? "—" : stats.wip} note="Currently being worked on" variant="amber" onClick={() => applyRepairStatusCard("wip")} active={repairStatusFilter === "wip"} />
        <MetricCard icon={<ShieldCheck size={19} />} label="Fully Paid" value={loading ? "—" : stats.fullyPaid} note="Clients settled in full" variant="success" onClick={() => applyPaymentStatusCard("paid")} active={paymentStatusFilter === "paid"} />
        <MetricCard icon={<Receipt size={19} />} label="Partially Paid" value={loading ? "—" : stats.partiallyPaid} note="Clients with a balance due" variant="orange" onClick={() => applyPaymentStatusCard("partial")} active={paymentStatusFilter === "partial"} />
        <MetricCard icon={<DollarSign size={19} />} label="Total Amount" value={loading ? "—" : money(stats.totalAmount)} note="Sum of invoiced amounts" variant="blue" onClick={showAllCard} />
        <MetricCard icon={<Wallet size={19} />} label="Total Received" value={loading ? "—" : money(stats.received)} note="Collected from clients" variant="success" onClick={showAllCard} />
        <MetricCard icon={<TrendingDown size={19} />} label="Total Remaining" value={loading ? "—" : money(stats.remaining)} note="Still outstanding" variant="orange" onClick={showAllCard} />
        <MetricCard icon={<CreditCard size={19} />} label="Total Customer Credit" value={loading ? "—" : money(stats.totalCredit)} note="Advance balance owed to clients" variant="primary" onClick={showAllCard} />
      </section>

      {/* CHARTS */}
      {loading ? (
        <div className="loading-state"><div className="spinner" /> Loading client dashboard...</div>
      ) : clientRows.length === 0 ? (
        <section className="panel">
          <div className="empty-state">
            <div className="empty-icon"><Users size={20} /></div>
            <h3>No clients match these filters</h3>
            <p>Try a different vehicle, status or date range.</p>
            {hasActiveFilters && <button className="secondary-btn" onClick={resetFilters}><X size={16} /> Clear filters</button>}
          </div>
        </section>
      ) : (
        <section className="chart-grid">
          {/* MOST REPAIRS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><Wrench size={16} /></div><div><h3>Clients with Most Repairs</h3><span>Top clients by number of repair jobs</span></div></div>
            </div>
            {mostRepairsData.length === 0 ? (
              <div className="chart-empty"><Wrench size={22} />No repair data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mostRepairsData} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [`${value} repairs`, "Repairs"]} />
                    <Bar dataKey="count" fill="var(--primary-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* TOP SPENDING */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><DollarSign size={16} /></div><div><h3>Top Clients by Total Spending</h3><span>Highest total invoiced amount</span></div></div>
            </div>
            {topSpendingData.length === 0 ? (
              <div className="chart-empty"><DollarSign size={22} />No spending data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topSpendingData} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [money(value), "Spent"]} />
                    <Bar dataKey="amount" fill="var(--info-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* PAYMENT STATUS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><ShieldCheck size={16} /></div><div><h3>Client Payment Status</h3><span>Fully paid vs. partially paid vs. unpaid</span></div></div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentStatusChartData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} stroke="none">
                    {paymentStatusChartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} clients`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-legend-row">
              {paymentStatusChartData.map((entry) => (
                <span className="chart-legend-item" key={entry.name}><span className="chart-legend-dot" style={{ background: entry.color }} />{entry.name} · {entry.value}</span>
              ))}
            </div>
          </div>

          {/* MONTHLY TRENDS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><TrendingUp size={16} /></div><div><h3>Monthly Repair Trends</h3><span>Repair jobs received per month</span></div></div>
            </div>
            {monthlyTrendData.length === 0 ? (
              <div className="chart-empty"><TrendingUp size={22} />No trend data for this selection</div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyTrendData} margin={{ left: -18, right: 18, top: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="clientTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value} repairs`, "Repairs"]} />
                    <Area type="monotone" dataKey="count" stroke="var(--primary-ink)" strokeWidth={2.5} fill="url(#clientTrendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* TOTAL VS RECEIVED VS REMAINING */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><Wallet size={16} /></div><div><h3>Amount vs. Received vs. Remaining</h3><span>Overall financial position</span></div></div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={amountVsReceivedData} margin={{ left: 4, right: 18, top: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(value) => [money(value), "Amount"]} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={70}>
                    {amountVsReceivedData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* REPAIR STATUS */}
          <div className="chart-panel">
            <div className="chart-panel-heading">
              <div><div className="chart-panel-icon"><Wrench size={16} /></div><div><h3>Repair Status</h3><span>Work in progress vs. completed</span></div></div>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={repairStatusChartData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} stroke="none">
                    {repairStatusChartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} repairs`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-legend-row">
              {repairStatusChartData.map((entry) => (
                <span className="chart-legend-item" key={entry.name}><span className="chart-legend-dot" style={{ background: entry.color }} />{entry.name} · {entry.value}</span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FILTERED CLIENT LIST */}
      <section className="panel table-panel" ref={(el) => { listRef.current = el; }}>
        <div className="table-toolbar">
          <div><strong>Filtered Clients</strong></div>
          <span className="result-count">{clientRows.length} {clientRows.length === 1 ? "client" : "clients"}</span>
        </div>

        {loading ? (
          <div className="loading-state"><div className="spinner" /> Loading clients...</div>
        ) : clientRows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Users size={20} /></div>
            <h3>No clients to show</h3>
            <p>Try adjusting or clearing the filters above.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Client</th><th>Phone</th><th>Repairs</th><th>Completed</th><th>In Progress</th><th>Total Amount</th><th>Received</th><th>Remaining</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {clientRows
                  .slice()
                  .sort((a, b) => b.totalAmount - a.totalAmount)
                  .map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.client?.phone || "—"}</td>
                      <td>{r.totalRepairs}</td>
                      <td>{r.completed}</td>
                      <td>{r.wip}</td>
                      <td>{money(r.totalAmount)}</td>
                      <td>{money(r.received)}</td>
                      <td>{money(r.remaining)}</td>
                      <td>
                        {r.paymentStatus === "none" ? (
                          <span className="tag tag-muted">No invoices</span>
                        ) : (
                          <span className={`tag ${r.paymentStatus === "paid" ? "" : "tag-muted"}`}>
                            {r.paymentStatus === "paid" ? "Fully Paid" : r.paymentStatus === "partial" ? "Partially Paid" : "Unpaid"}
                          </span>
                        )}
                      </td>
                      <td><button className="action-btn edit" title="View client invoices" onClick={() => navigate(`/clients/${r.id}/invoices`)}><ChevronRight size={16} /></button></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/* =========================================================
   SIMPLE MODULE DASHBOARDS (Fleet / Employee / Work Order)
========================================================= */

function SimpleModuleDashboard({
  title,
  description,
  listPath,
  addPath,
  addLabel,
  icon,
  stats = [],
  recent = [],
  recentColumns = [],
  loading,
  error,
  user,
  permissionKey,
}) {
  const navigate = useNavigate();
  const canEdit = hasAtLeast(user, permissionKey, "edit");

  return (
    <>
      <section className="page-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <div className="page-heading-actions">
          <button className="secondary-btn" onClick={() => navigate(listPath)}>
            <ListChecks size={17} /> View all
          </button>
          {canEdit && addPath && (
            <button className="primary-btn" onClick={() => navigate(addPath)}>
              <Plus size={17} /> {addLabel || "Add new"}
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <SkeletonCards count={4} />
      ) : (
        <section className="stats-grid">
          {stats.map((s) => (
            <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} note={s.note} href={s.href} />
          ))}
        </section>
      )}

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-heading">
          <h3>Recent records</h3>
          <button className="secondary-btn" onClick={() => navigate(listPath)}>See all</button>
        </div>
        {loading ? (
          <div className="table-wrap"><Skeleton w="100%" h={120} /></div>
        ) : recent.length === 0 ? (
          <EmptyState icon={icon} title="No records yet" text="Create your first record to get started." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {recentColumns.map((c) => <th key={c}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id}>
                    {row.cells.map((cell, i) => <td key={i}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function FleetDashboardPage({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/fleet")
      .then(({ data }) => setItems(unwrapList(data, ["fleet", "fleets", "vehicles", "items"])))
      .catch((err) => setError(err.response?.data?.message || "Failed to load fleet."))
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: "Total vehicles", value: items.length, icon: CarFront },
    { label: "With client", value: items.filter((v) => v.client || v.client_id).length, icon: Users },
    { label: "This month", value: items.filter((v) => {
      const d = new Date(v.createdAt || 0);
      const now = new Date();
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length, icon: CalendarDays },
  ];

  const recent = items.slice(0, 8).map((v) => ({
    id: getId(v),
    cells: [
      <strong key="p">{v.plateNumber || v.plate || v.registration || "—"}</strong>,
      v.make || v.manufacturer?.name || v.manufacturer || "—",
      v.model || v.modelName || "—",
      v.client?.name || v.clientName || "—",
      v.year || "—",
    ],
  }));

  return (
    <SimpleModuleDashboard
      title="Fleet Dashboard"
      description="Overview of vehicles registered in your workshop."
      listPath="/fleet"
      addPath="/fleet?action=add"
      icon={<CarFront size={20} />}
      stats={stats}
      recent={recent}
      recentColumns={["Plate", "Make", "Model", "Client", "Year"]}
      loading={loading}
      error={error}
      user={user}
      permissionKey="fleet"
    />
  );
}

function EmployeeDashboardPage({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/employees")
      .then(({ data }) => setItems(unwrapList(data, ["employees", "items"])))
      .catch((err) => setError(err.response?.data?.message || "Failed to load employees."))
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: "Total staff", value: items.length, icon: UserCog },
    { label: "Mechanics", value: items.filter((e) => e.isMechanic || e.role === "mechanic" || e.mechanic).length, icon: Wrench },
    { label: "Active", value: items.filter((e) => e.status !== "inactive" && e.active !== false).length, icon: UserCheck },
  ];

  const recent = items.slice(0, 8).map((e) => ({
    id: getId(e),
    cells: [
      <strong key="n">{e.name || "—"}</strong>,
      e.phone || "—",
      e.email || "—",
      e.role || e.jobTitle || "—",
      e.hourlyRate != null ? money(e.hourlyRate) : "—",
    ],
  }));

  return (
    <SimpleModuleDashboard
      title="Employee Dashboard"
      description="Staff overview and recent team members."
      listPath="/employees"
      addPath="/employees?action=add"
      icon={<UserCog size={20} />}
      stats={stats}
      recent={recent}
      recentColumns={["Name", "Phone", "Email", "Role", "Rate"]}
      loading={loading}
      error={error}
      user={user}
      permissionKey="employee"
    />
  );
}

function WorkOrderDashboardPage({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/work-orders")
      .then(({ data }) => setItems(unwrapList(data, ["workOrders", "workorders", "items", "data"])))
      .catch((err) => setError(err.response?.data?.message || "Failed to load work orders."))
      .finally(() => setLoading(false));
  }, []);

  const open = items.filter((w) => w.status !== "completed" && w.status !== "closed" && w.status !== "cancelled");
  const stats = [
    { label: "Total work orders", value: items.length, icon: ClipboardCheck },
    { label: "Open", value: open.length, icon: Clock3 },
    { label: "Completed", value: items.filter((w) => w.status === "completed" || w.status === "closed").length, icon: CheckCircle2 },
  ];

  const recent = items.slice(0, 8).map((w) => ({
    id: getId(w),
    cells: [
      <strong key="n">{w.orderNumber || w.number || getId(w)?.slice(-6) || "—"}</strong>,
      w.client?.name || w.clientName || "—",
      w.vehicle?.plateNumber || w.fleet?.plateNumber || w.vehiclePlate || "—",
      <span key="s" className="tag">{w.status || "—"}</span>,
      w.createdAt ? new Date(w.createdAt).toLocaleDateString() : "—",
    ],
  }));

  return (
    <SimpleModuleDashboard
      title="Work Orders Dashboard"
      description="Track open and completed work orders."
      listPath="/work-orders"
      addPath="/inspections"
      addLabel="New Inspection → WO"
      icon={<ClipboardCheck size={20} />}
      stats={stats}
      recent={recent}
      recentColumns={["Order #", "Client", "Vehicle", "Status", "Created"]}
      loading={loading}
      error={error}
      user={user}
      permissionKey="workorder"
    />
  );
}

/* =========================================================
   TESTING / DEMO DATA PAGE
========================================================= */

function TestingPage({ user }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [log, setLog] = useState([]);

  const append = (line) => setLog((prev) => [...prev, `${new Date().toLocaleTimeString()} — ${line}`]);

  const generateDemo = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    setLog([]);
    const append = (line) => setLog((prev) => [...prev, `${new Date().toLocaleTimeString()} — ${line}`]);
    try {
      append("Creating demo clients...");
      const clients = [];
      for (const c of [
        { name: "Ahmed Ali", phone: "+92 300 1111111", email: "ahmed.demo@example.com", city: "Lahore" },
        { name: "Sara Khan", phone: "+92 301 2222222", email: "sara.demo@example.com", city: "Karachi" },
        { name: "Bilal Hussain", phone: "+92 302 3333333", email: "bilal.demo@example.com", city: "Islamabad" },
      ]) {
        const { data } = await api.post("/clients", { ...c, notes: "DEMO_DATA", address: "Demo Street" });
        clients.push(data.client || data);
        append("Client: " + c.name);
      }

      append("Creating manufacturers & models...");
      let mfrId, modelId;
      try {
        const { data: m } = await api.post("/manufacturers", { name: "Demo Motors", notes: "DEMO_DATA" });
        mfrId = getId(m.manufacturer || m);
      } catch {
        const { data } = await api.get("/manufacturers");
        mfrId = getId(unwrapList(data, ["manufacturers", "items"])[0]);
      }
      try {
        const { data: mod } = await api.post("/models", { name: "Demo Sedan", manufacturer: mfrId, notes: "DEMO_DATA" });
        modelId = getId(mod.model || mod);
      } catch {
        const { data } = await api.get("/models");
        modelId = getId(unwrapList(data, ["models", "items"])[0]);
      }

      append("Creating vehicles...");
      const vehicles = [];
      for (let i = 0; i < clients.length; i++) {
        const { data } = await api.post("/fleet", {
          registrationNumber: `DEMO-${100 + i}`, manufacturer: mfrId, modelRef: modelId, model: "Demo Sedan",
          year: 2020 + i, client: getId(clients[i]), color: ["White", "Black", "Silver"][i],
          vehicleType: "Car", fuelType: "Gasoline", notes: "DEMO_DATA",
        });
        vehicles.push(data.fleet || data.vehicle || data);
        append("Vehicle: DEMO-" + (100 + i));
      }

      append("Creating products...");
      const products = [];
      for (const p of [
        { name: "Demo Oil Filter", sku: "DEMO-OF-01", salePrice: 450, costPrice: 280, stockQuantity: 50, type: "Storable", minimumStockLevel: 10 },
        { name: "Demo Engine Oil 5W-30", sku: "DEMO-EO-01", salePrice: 1200, costPrice: 800, stockQuantity: 3, type: "Storable", minimumStockLevel: 10 },
        { name: "Demo Brake Pads", sku: "DEMO-BP-01", salePrice: 3500, costPrice: 2200, stockQuantity: 0, type: "Storable", minimumStockLevel: 5 },
        { name: "Demo Labour Hour", sku: "DEMO-LAB-01", salePrice: 500, costPrice: 0, type: "Service" },
      ]) {
        try {
          const { data } = await api.post("/products", { ...p, unit: "pcs" });
          products.push(data.product || data);
          append("Product: " + p.name);
        } catch (e) { append("Product skip: " + p.name); }
      }

      append("Creating employee...");
      let empId = null;
      try {
        const { data: emp } = await api.post("/employees", {
          name: "Demo Mechanic", designation: "Senior Technician", phone: "+92 333 9999999",
          mechanicHourlyRate: true, hourlyRate: 500, status: "active",
        });
        empId = getId(emp);
        append("Employee: Demo Mechanic");
      } catch {
        const { data } = await api.get("/employees");
        empId = getId((Array.isArray(data) ? data : [])[0]);
        append("Employee: existing");
      }

      append("Supplier + Purchase Order + Receive...");
      try {
        const { data: sup } = await api.post("/suppliers", {
          name: "Demo Auto Parts Co", company: "Demo Auto Parts", phone: "+92 321 5555555",
          email: "parts.demo@example.com", isDemo: true,
        });
        const supplierId = getId(sup);
        append("Supplier created");
        if (products[0]) {
          const { data: po } = await api.post("/purchases", {
            supplier: supplierId, isDemo: true, status: "Ordered",
            lines: [{ product: getId(products[0]), name: products[0].name, quantity: 25, unitCost: 280 }],
          });
          append("PO: " + po.sequence_number);
          await api.post(`/purchases/${getId(po)}/receive`, {});
          append("PO received — stock increased");
        }
      } catch (e) { append("Supplier/PO: " + (e.response?.data?.message || e.message)); }

      append("Appointments...");
      const appointments = [];
      for (let i = 0; i < 2; i++) {
        try {
          const when = new Date(); when.setDate(when.getDate() + i + 1); when.setHours(10 + i, 0, 0, 0);
          const { data: apt } = await api.post("/appointments", {
            client: getId(clients[i]), fleet: getId(vehicles[i]),
            service: i === 0 ? "Oil Change" : "Brake Service",
            scheduledAt: when.toISOString(), technician: empId,
            status: i === 0 ? "Confirmed" : "Scheduled", isDemo: true,
          });
          appointments.push(apt);
          append("Appointment: " + apt.sequence_number);
        } catch (e) { append("Appointment: " + (e.response?.data?.message || e.message)); }
      }

      append("Inspection...");
      try {
        const { data: ins } = await api.post("/inspections", {
          client: getId(clients[0]), fleet: getId(vehicles[0]),
          appointment: appointments[0] ? getId(appointments[0]) : null,
          technician: empId, mileage: 45200, overallStatus: "warning", isDemo: true,
          checklist: [
            { label: "Brakes", status: "warning", notes: "Pads worn" },
            { label: "Tires / Tread", status: "pass" },
            { label: "Engine Oil", status: "failed", notes: "Due" },
            { label: "Coolant", status: "pass" },
            { label: "Battery", status: "pass" },
            { label: "Lights", status: "pass" },
          ],
        });
        append("Inspection: " + ins.sequence_number);
      } catch (e) { append("Inspection: " + (e.response?.data?.message || e.message)); }

      append("Estimate + Approve → Job Card...");
      try {
        const lines = products.filter((p) => p.type !== "Service").slice(0, 2).map((p) => ({
          product: getId(p), description: p.name, quantity: 1, unitPrice: p.salePrice || 0, kind: "part",
        }));
        const lab = products.find((p) => p.type === "Service");
        if (lab) lines.push({ product: getId(lab), description: lab.name, quantity: 1.5, unitPrice: lab.salePrice || 500, kind: "labour" });
        const { data: est } = await api.post("/estimates", {
          client: getId(clients[0]), fleet: getId(vehicles[0]), lines, taxPercent: 5, status: "Sent", isDemo: true, notes: "DEMO_DATA",
        });
        append("Estimate: " + est.sequence_number);
        const { data: approved } = await api.post(`/estimates/${getId(est)}/approve`);
        append("Job Card: " + (approved.repairing?.sequence_number || "created"));
      } catch (e) { append("Estimate/Job: " + (e.response?.data?.message || e.message)); }

      append("Legacy repair (In Progress)...");
      try {
        await api.post("/repairing", {
          client: getId(clients[1]), fleet: getId(vehicles[1]),
          fault: "Demo brake service — DEMO_DATA", status: "In Progress",
          estimate_items: products[0] ? [{ product: getId(products[0]), description: products[0].name, quantity: 1, price: products[0].salePrice || 450 }] : [],
        });
        append("Repair created");
      } catch (e) { append("Repair: " + (e.response?.data?.message || e.message)); }

      append("Service reminders...");
      try {
        for (let i = 0; i < 2; i++) {
          const due = new Date(); due.setDate(due.getDate() + (i === 0 ? -3 : 30));
          await api.post("/reminders", {
            client: getId(clients[i]), fleet: getId(vehicles[i]),
            type: i === 0 ? "Oil Change" : "General Service",
            dueDate: due.toISOString(), status: i === 0 ? "Overdue" : "Upcoming", isDemo: true,
          });
          append("Reminder: " + (i === 0 ? "Overdue" : "Upcoming"));
        }
      } catch (e) { append("Reminder: " + (e.response?.data?.message || e.message)); }

      append("Time entry...");
      try {
        if (empId) {
          await api.post("/time-entries", { employee: empId, action: "clock_in", startedAt: new Date().toISOString(), isDemo: true });
          append("Time: clock_in");
        }
      } catch (e) { append("Time: " + (e.response?.data?.message || e.message)); }

      setMessage("Full demo chain created: Customer → Vehicle → Appointment → Inspection → Estimate → Job → Supplier → PO → Stock → Reminder → Time.");
      append("Done.");
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to generate demo data.");
      append("Error: " + (err.response?.data?.message || err.message));
    } finally {
      setBusy(false);
    }
  };

  const clearDemo = async () => {
    if (!window.confirm("This will delete records marked as DEMO_DATA. Continue?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    setLog([]);
    try {
      const endpoints = [
        ["/time-entries"],
        ["/reminders"],
        ["/purchases"],
        ["/suppliers"],
        ["/estimates"],
        ["/inspections"],
        ["/appointments"],
        ["/repairing", "repairing", "repairs"],
        ["/fleet", "fleet", "fleets", "vehicles"],
        ["/products", "products"],
        ["/clients", "clients"],
        ["/employees", "employees"],
        ["/manufacturers", "manufacturers"],
        ["/models", "models"],
      ];
      for (const [ep, ...keys] of endpoints) {
        append(`Scanning ${ep}...`);
        const { data } = await api.get(ep);
        const list = unwrapList(data, keys);
        for (const item of list) {
          const notes = (item.notes || item.note || item.fault || "").toString();
          const name = (item.name || item.registrationNumber || item.sequence_number || "").toString();
          const isDemo = item.isDemo === true || notes.includes("DEMO_DATA") || name.startsWith("Demo ") || name.startsWith("DEMO-");
          if (isDemo) {
            try {
              await api.delete(`${ep}/${getId(item)}`);
              append(`Deleted ${ep}/${getId(item)}`);
            } catch (e) {
              append(`Skip delete ${ep}/${getId(item)}: ${e.response?.data?.message || e.message}`);
            }
          }
        }
      }
      setMessage("Demo data cleared (records tagged DEMO_DATA or Demo* names).");
      append("Clear finished.");
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to clear demo data.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <h2>Testing & Demo Data</h2>
          <p>Generate or clear realistic demo data for end-to-end testing. Only records tagged DEMO_DATA are removed on clear.</p>
        </div>
      </section>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="panel">
        <div className="panel-heading"><h3>Actions</h3></div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", padding: "8px 0" }}>
          <button className="primary-btn" disabled={busy} onClick={generateDemo}>
            <Sparkles size={17} /> {busy ? "Working…" : "Generate Demo Data"}
          </button>
          <button className="secondary-btn" disabled={busy} onClick={clearDemo}>
            <Trash2 size={17} /> Clear Demo Data
          </button>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          Demo data creates linked Client → Vehicle → Product → Repair records so you can test invoices and workflows.
        </p>
      </section>

      {log.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panel-heading"><h3>Log</h3></div>
          <pre style={{ maxHeight: 320, overflow: "auto", fontSize: 13, padding: 12, margin: 0 }}>
            {log.join("\n")}
          </pre>
        </section>
      )}
    </>
  );
}

export default App;