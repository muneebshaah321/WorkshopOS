import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Bell, ChevronRight, CreditCard, LogOut, Menu, PackageX, Truck, X } from "lucide-react";
import api from "../services/api";
import ModuleSearch from "../ModuleSearch";
import { ThemeToggle } from "../ThemeContext";

/* ---------------- breadcrumbs ---------------- */
const id = "[^/]+";
const RULES = [
  [/^\/dashboard\/?$/, () => [["Dashboard"]]],

  // Customers (Client Info & Registered Vehicles)
  [/^\/clients\/dashboard/, () => [["Customers", "/clients/dashboard"], ["Client Info", "/clients"], ["Dashboard"]]],
  [new RegExp(`^/clients/(${id})/invoices`), () => [["Customers"], ["Client Info", "/clients"], ["Invoice history"]]],
  [/^\/clients\/new/, () => [["Customers"], ["Client Info", "/clients"], ["Add Client Info"]]],
  [new RegExp(`^/clients/(${id})/edit`), () => [["Customers"], ["Client Info", "/clients"], ["Edit Client Info"]]],
  [/^\/clients/, () => [["Customers"], ["Client Info", "/clients"]]],
  [/^\/fleet/, () => [["Customers"], ["Client Info", "/clients"]]],

  // Workshop
  [/^\/appointments/, () => [["Workshop"], ["Appointments", "/appointments"]]],
  [/^\/inspections/, () => [["Workshop"], ["Inspections", "/inspections"]]],
  [/^\/estimates/, () => [["Workshop"], ["Estimates", "/estimates"]]],
  [/^\/repairing\/dashboard/, () => [["Workshop"], ["Job Cards", "/repairing"], ["Dashboard"]]],
  [/^\/repairing\/add\/estimate/, () => [["Workshop"], ["Job Cards", "/repairing"], ["New repair", "/repairing/add"], ["Estimate"]]],
  [/^\/repairing\/add/, () => [["Workshop"], ["Job Cards", "/repairing"], ["New repair"]]],
  [/^\/repairing\/view/, () => [["Workshop"], ["Job Cards", "/repairing"], ["All repairs"]]],
  [new RegExp(`^/repairing/(${id})/estimate`), (m) => [["Workshop"], ["Job Cards", "/repairing"], ["Repair", `/repairing/${m[1]}`], ["Estimate"]]],
  [new RegExp(`^/repairing/(${id})/jobcard`), (m) => [["Workshop"], ["Job Cards", "/repairing"], ["Repair", `/repairing/${m[1]}`], ["Job card"]]],
  [new RegExp(`^/repairing/(${id})/invoice`), (m) => [["Workshop"], ["Job Cards", "/repairing"], ["Repair", `/repairing/${m[1]}`], ["Generate invoice"]]],
  [new RegExp(`^/repairing/(${id})`), (m) => [["Workshop"], ["Job Cards", "/repairing"], ["Repair details", `/repairing/${m[1]}`]]],
  [/^\/repairing/, () => [["Workshop"], ["Job Cards", "/repairing"]]],
  [/^\/work-orders\/dashboard/, () => [["Workshop"], ["Work orders", "/work-orders"], ["Dashboard"]]],
  [/^\/work-orders\/add/, () => [["Workshop"], ["Work orders", "/work-orders"], ["New work order"]]],
  [new RegExp(`^/work-orders/(${id})`), (m) => [["Workshop"], ["Work orders", "/work-orders"], ["Work order", `/work-orders/${m[1]}`]]],
  [/^\/work-orders/, () => [["Workshop"], ["Work orders", "/work-orders"]]],
  [/^\/packages/, () => [["Workshop"], ["Packages", "/packages"]]],
  [/^\/employees\/dashboard/, () => [["Workshop"], ["Employees", "/employees"], ["Dashboard"]]],
  [/^\/employees/, () => [["Workshop"], ["Employees", "/employees"]]],
  [/^\/time-tracking/, () => [["Workshop"], ["Time Tracking", "/time-tracking"]]],

  // Catalog
  [/^\/products\/dashboard/, () => [["Catalog"], ["Products", "/products"], ["Dashboard"]]],
  [/^\/products/, () => [["Catalog"], ["Products", "/products"]]],
  [/^\/inventory/, () => [["Catalog"], ["Inventory", "/inventory"]]],

  // Purchasing
  [/^\/suppliers/, () => [["Purchasing"], ["Suppliers", "/suppliers"]]],
  [/^\/purchases/, () => [["Purchasing"], ["Purchases", "/purchases"]]],

  // Finance
  [/^\/invoices\/dashboard/, () => [["Finance"], ["Invoices", "/invoices"], ["Dashboard"]]],
  [new RegExp(`^/invoices/(${id})`), (m) => [["Finance"], ["Invoices", "/invoices"], ["Invoice details", `/invoices/${m[1]}`]]],
  [/^\/invoices/, () => [["Finance"], ["Invoices", "/invoices"]]],
  [/^\/reminders/, () => [["Finance"], ["Reminders", "/reminders"]]],
  [/^\/reports/, () => [["Finance"], ["Reports", "/reports"]]],

  // Administration
  [/^\/billing/, () => [["Administration"], ["Billing", "/billing"]]],
  [/^\/users/, () => [["Administration"], ["Users", "/users"]]],
  [/^\/testing/, () => [["Administration"], ["Testing", "/testing"]]],
];

function humanizeSegment(seg) {
  return String(seg || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getCrumbs(pathname) {
  const path = (pathname || "/").split("?")[0];
  for (const [re, build] of RULES) {
    const m = path.match(re);
    if (m) return build(m).map(([label, to]) => ({ label, to }));
  }
  // Fallback: derive from path segments instead of always showing "Dashboard"
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return [{ label: "Dashboard", to: "/dashboard" }];
  return parts.map((seg, i) => ({
    label: humanizeSegment(seg),
    to: i < parts.length - 1 ? "/" + parts.slice(0, i + 1).join("/") : undefined,
  }));
}

/** Parent path for hierarchical back (last linked crumb, or /dashboard). */
export function getParentPath(pathname) {
  const crumbs = getCrumbs(pathname);
  for (let i = crumbs.length - 1; i >= 0; i--) {
    if (crumbs[i].to && crumbs[i].to !== pathname) return crumbs[i].to;
  }
  return "/dashboard";
}

export function Breadcrumbs({ pathname, workspace }) {
  const navigate = useNavigate();
  const crumbs = useMemo(() => getCrumbs(pathname), [pathname]);
  const parentPath = useMemo(() => getParentPath(pathname), [pathname]);
  const isDashboard = /^\/dashboard\/?$/.test((pathname || "").split("?")[0]);

  const goBack = () => {
    // Hierarchical parent first (reliable in SPA). Fall back to history, then dashboard.
    if (parentPath && parentPath !== pathname) {
      navigate(parentPath);
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/dashboard");
  };

  return (
    <div className="breadcrumb-bar">
      {!isDashboard && (
        <button
          type="button"
          className="icon-btn breadcrumb-back"
          onClick={goBack}
          aria-label="Go back"
          title="Go back"
        >
          <ArrowLeft size={18} />
        </button>
      )}
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          {workspace && (
            <li className="crumb-root">
              <Link to="/dashboard" title={workspace}>{workspace}</Link>
              <ChevronRight size={13} aria-hidden="true" />
            </li>
          )}
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <li key={`${c.label}-${i}`} className={last ? "crumb-current" : ""} aria-current={last ? "page" : undefined}>
                {c.to && !last ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
                {!last && <ChevronRight size={13} aria-hidden="true" />}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}

/* ---------------- sidebar ---------------- */
/* ---------------- sidebar ---------------- */
export function AppSidebar({ groups, open, onClose, user, roleLabel, onLogout }) {
  return (
    <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main navigation">
      <div className="sidebar-top">
        <NavLink to="/dashboard" className="brand" onClick={onClose}>
          <span className="brand-mark"><Truck size={18} /></span>
          <span>WorkshopOS</span>
        </NavLink>
        <button type="button" className="icon-btn mobile-close" onClick={onClose} aria-label="Close menu">
          <X size={18} />
        </button>
      </div>

      <nav className="nav">
        {groups.map((g) => (
          <div className="nav-group" key={g.title}>
            {g.title && <div className="nav-group-title">{g.title}</div>}
            {g.items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                onClick={onClose}
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                end={it.to === "/dashboard"}
              >
                {it.icon}
                <span>{it.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="user-mini">
          <div className="avatar" aria-hidden="true">{user.name?.slice(0, 1).toUpperCase()}</div>
          <div className="user-info">
            <strong>{user.name}</strong>
            <span>{roleLabel}</span>
          </div>
          <button type="button" className="icon-btn" onClick={onLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}

/* ---------------- popover helper ---------------- */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return { open, setOpen, ref };
}

/* ---------------- notifications (low stock) ---------------- */
export function NotificationBell({ enabled }) {
  const { open, setOpen, ref } = usePopover();
  const [data, setData] = useState({ out: [], low: [] });
  const [state, setState] = useState("idle"); // idle | loading | error
  const navigate = useNavigate();

  const load = async () => {
    if (!enabled) return;
    setState("loading");
    try {
      const { data: d } = await api.get("/inventory/alerts");
      const al = d.alerts || d;
      setData({ out: al.outOfStock || [], low: al.lowStock || [] });
      setState("idle");
    } catch {
      setState("error");
    }
  };

  useEffect(() => {
    load();
    if (!enabled) return undefined;
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  const count = data.out.length + data.low.length;
  const go = () => { setOpen(false); navigate("/inventory"); };

  return (
    <div className="popover-wrap" ref={ref}>
      <button
        type="button"
        className="icon-btn topbar-icon"
        onClick={() => { setOpen((o) => !o); if (!open) load(); }}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={count ? `Notifications, ${count} need attention` : "Notifications"}
        title="Notifications"
      >
        <Bell size={18} />
        {count > 0 && <span className="badge-dot">{count > 9 ? "9+" : count}</span>}
      </button>
      {open && (
        <div className="popover notif-popover" role="dialog" aria-label="Notifications">
          <div className="popover-head">
            <strong>Notifications</strong>
            {count > 0 && <span className="tag tag-muted">{count} to review</span>}
          </div>
          <div className="popover-body">
            {!enabled ? (
              <p className="popover-empty">Stock alerts are available to users with inventory access.</p>
            ) : state === "error" ? (
              <p className="popover-empty">Couldn’t load alerts. <button type="button" className="link-btn" onClick={load}>Try again</button></p>
            ) : count === 0 ? (
              <p className="popover-empty">You’re all caught up. No stock alerts right now.</p>
            ) : (
              <ul className="notif-list">
                {data.out.slice(0, 5).map((p) => (
                  <li key={p._id}>
                    <button type="button" onClick={go}>
                      <span className="notif-ico danger"><PackageX size={15} /></span>
                      <span><strong>{p.name}</strong><small>Out of stock · minimum {p.minimumStockLevel}</small></span>
                    </button>
                  </li>
                ))}
                {data.low.slice(0, 6).map((p) => (
                  <li key={p._id}>
                    <button type="button" onClick={go}>
                      <span className="notif-ico warning"><AlertTriangle size={15} /></span>
                      <span><strong>{p.name}</strong><small>Low stock · {p.stockQuantity} left (min {p.minimumStockLevel})</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {enabled && count > 0 && (
            <button type="button" className="popover-foot" onClick={go}>Open inventory</button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- profile menu ---------------- */
export function ProfileMenu({ user, roleLabel, workspaceName, onLogout, canBilling }) {
  const { open, setOpen, ref } = usePopover();
  const navigate = useNavigate();
  return (
    <div className="popover-wrap" ref={ref}>
      <button type="button" className="profile-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar sm" aria-hidden="true">{user.name?.slice(0, 1).toUpperCase()}</span>
        <span className="profile-name">{user.name}</span>
      </button>
      {open && (
        <div className="popover profile-popover" role="menu">
          <div className="profile-card">
            <span className="avatar" aria-hidden="true">{user.name?.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
              <span className="tag">{roleLabel}</span>
            </div>
          </div>
          {workspaceName && <div className="profile-workspace"><span>Workspace</span><strong>{workspaceName}</strong></div>}
          {canBilling && (
            <button type="button" role="menuitem" className="menu-item" onClick={() => { setOpen(false); navigate("/billing"); }}>
              <CreditCard size={16} /> Subscription &amp; billing
            </button>
          )}
          <div className="menu-item menu-theme"><ThemeToggle className="menu-theme-btn" /></div>
          <button type="button" role="menuitem" className="menu-item danger" onClick={onLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- topbar ---------------- */
export function AppTopbar({ pathname, workspace, onMenu, searchItems, canSeeStock, user, roleLabel, onLogout, canBilling }) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn mobile-menu" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} />
      </button>
      <Breadcrumbs pathname={pathname} workspace={workspace} />
      <div className="topbar-spacer" />
      <ModuleSearch items={searchItems} placeholder="Search modules…" />
      <div className="topbar-actions">
        <NotificationBell enabled={canSeeStock} />
        <ThemeToggle className="icon-only topbar-icon" />
        <ProfileMenu user={user} roleLabel={roleLabel} workspaceName={workspace} onLogout={onLogout} canBilling={canBilling} />
      </div>
    </header>
  );
}
