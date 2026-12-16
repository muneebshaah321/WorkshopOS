import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
  Info,
  X,
  XCircle,
} from "lucide-react";

/* =========================================================
   TOASTS — imperative API: toast.success("Saved"), toast.error(...)
   <ToastHost /> is mounted once in main.jsx.
========================================================= */
const bus = new EventTarget();
let toastSeq = 0;

function emitToast(tone, message, ms) {
  if (!message) return;
  bus.dispatchEvent(
    new CustomEvent("toast", { detail: { id: ++toastSeq, tone, message: String(message), ms } })
  );
}

export const toast = {
  success: (m, ms = 3200) => emitToast("success", m, ms),
  error: (m, ms = 6000) => emitToast("error", m, ms),
  info: (m, ms = 3800) => emitToast("info", m, ms),
};

const TOAST_ICON = { success: CheckCircle2, error: XCircle, info: Info };

export function ToastHost() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onToast = (e) => {
      const t = e.detail;
      setItems((cur) => [...cur.slice(-3), t]);
      setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== t.id)), t.ms);
    };
    bus.addEventListener("toast", onToast);
    return () => bus.removeEventListener("toast", onToast);
  }, []);

  const dismiss = (id) => setItems((cur) => cur.filter((x) => x.id !== id));

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {items.map((t) => {
        const Icon = TOAST_ICON[t.tone] || Info;
        return (
          <div key={t.id} className={`toast-item toast-${t.tone}`} role={t.tone === "error" ? "alert" : "status"}>
            <Icon size={18} className="toast-icon" aria-hidden="true" />
            <span className="toast-msg">{t.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* =========================================================
   CONFIRM DIALOG — const ok = await confirmAction("Delete X? This cannot be undone.")
========================================================= */
export function confirmAction(input) {
  const opts = typeof input === "string" ? parseConfirmText(input) : input || {};
  return new Promise((resolve) => {
    bus.dispatchEvent(new CustomEvent("confirm", { detail: { ...opts, resolve } }));
  });
}

function parseConfirmText(text) {
  const i = text.indexOf("? ");
  const title = i > -1 ? text.slice(0, i + 1) : text;
  const message = i > -1 ? text.slice(i + 2) : "";
  const destructive = /delete|remove|expire|revoke|cannot be undone/i.test(text);
  return {
    title,
    message,
    tone: destructive ? "danger" : "primary",
    confirmLabel: /^remove/i.test(text) ? "Remove" : /^delete/i.test(text) ? "Delete" : /expire/i.test(text) ? "Expire access" : "Confirm",
  };
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);
  const confirmRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const onConfirm = (e) => setReq(e.detail);
    bus.addEventListener("confirm", onConfirm);
    return () => bus.removeEventListener("confirm", onConfirm);
  }, []);

  const close = useCallback(
    (result) => {
      req?.resolve(result);
      setReq(null);
    },
    [req]
  );

  useEffect(() => {
    if (!req) return;
    const prev = document.activeElement;
    confirmRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(false); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("keydown", onKey, true); prev?.focus?.(); };
  }, [req, close]);

  if (!req) return null;
  const danger = req.tone === "danger";

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false); }}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={`dialog-icon ${danger ? "danger" : ""}`}>
          <AlertTriangle size={20} aria-hidden="true" />
        </div>
        <div className="dialog-body">
          <h3 id={titleId}>{req.title || "Are you sure?"}</h3>
          {req.message && <p>{req.message}</p>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="secondary-btn" onClick={() => close(false)}>
            {req.cancelLabel || "Cancel"}
          </button>
          <button
            type="button"
            ref={confirmRef}
            data-confirm
            className={danger ? "danger-btn" : "primary-btn"}
            onClick={() => close(true)}
          >
            {req.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   MODAL — accessible: Esc to close, focus management, scroll lock,
   closes on backdrop click only when the press also STARTED on the
   backdrop (so selecting text and releasing outside keeps your data).
========================================================= */
export function Modal({ title, onClose, children, size = "", subtitle = "" }) {
  const titleId = useId();
  const pressedOnBackdrop = useRef(false);
  const panelRef = useRef(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector("input:not([disabled]), select:not([disabled]), textarea:not([disabled])");
    (first || panel?.querySelector(".modal-close"))?.focus();

    const onKey = (e) => {
      if (e.key === "Escape" && !document.querySelector(".dialog-backdrop")) {
        e.stopPropagation();
        onClose?.();
      }
      if (e.key === "Tab" && panel) {
        const f = [...panel.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")].filter((el) => el.offsetParent !== null);
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => { pressedOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pressedOnBackdrop.current && e.target === e.currentTarget) onClose?.(); pressedOnBackdrop.current = false; }}
    >
      <div ref={panelRef} className={`modal${size ? ` modal-${size}` : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-header">
          <div>
            <h3 id={titleId}>{title}</h3>
            {subtitle && <p className="modal-sub">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* =========================================================
   SKELETONS & EMPTY STATE
========================================================= */
export function Skeleton({ w = "100%", h = 14, r = 6, style }) {
  return <span className="skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
}

export function SkeletonTable({ cols = 5, rows = 6 }) {
  return (
    <div className="table-wrap" role="status" aria-label="Loading data">
      <table className="skeleton-table">
        <thead>
          <tr>{Array.from({ length: cols }).map((_, i) => <th key={i}><Skeleton w={60} h={10} /></th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }).map((__, c) => (
                <td key={c}><Skeleton w={c === 0 ? "70%" : `${45 + ((r * 7 + c * 13) % 40)}%`} h={12} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonCards({ count = 4 }) {
  return (
    <div className="stats-grid" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div className="stat-card" key={i}>
          <Skeleton w={34} h={34} r={8} />
          <Skeleton w={70} h={26} style={{ marginTop: 14 }} />
          <Skeleton w="60%" h={11} style={{ marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

/* =========================================================
   SORTING + PAGINATION (client-side)
========================================================= */
function defaultValue(v) {
  if (v && typeof v === "object") return v.name ?? v.title ?? v.label ?? "";
  return v;
}

function compare(a, b) {
  const x = defaultValue(a), y = defaultValue(b);
  if (x == null || x === "") return y == null || y === "" ? 0 : 1; // blanks last
  if (y == null || y === "") return -1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  if (typeof x === "boolean" || typeof y === "boolean") return Number(x) - Number(y);
  const dx = Date.parse(x), dy = Date.parse(y);
  if (typeof x === "string" && /^\d{4}-\d{2}-\d{2}T/.test(x) && !Number.isNaN(dx) && !Number.isNaN(dy)) return dx - dy;
  return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
}

/**
 * useTableState(items, { accessors: { key: (item) => value }, pageSize })
 * Returns the current page slice plus the controls for <SortTh/> and <Pager/>.
 */
export function useTableState(items, { accessors = {}, pageSize: initialSize = 15, resetKey = "" } = {}) {
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);

  const sorted = useMemo(() => {
    if (!sort.key) return items;
    const get = accessors[sort.key] || ((it) => it?.[sort.key]);
    const list = [...items].sort((a, b) => compare(get(a), get(b)));
    return sort.dir === "desc" ? list.reverse() : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount);

  useEffect(() => { setPage(1); }, [resetKey, pageSize]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const toggleSort = (key) =>
    setSort((s) => (s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : { key: null, dir: "asc" }));

  const rows = useMemo(
    () => sorted.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sorted, safePage, pageSize]
  );

  return { rows, total: sorted.length, sort, toggleSort, page: safePage, setPage, pageSize, setPageSize, pageCount };
}

export function SortTh({ label, field, sort, onSort, className = "", align }) {
  if (!field) return <th className={className}>{label}</th>;
  const active = sort.key === field;
  const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ChevronUp : ChevronDown;
  return (
    <th className={`${className} sortable`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} style={align ? { textAlign: align } : undefined}>
      <button type="button" className={`sort-btn${active ? " active" : ""}`} onClick={() => onSort(field)} title={`Sort by ${label}`}>
        {label}
        <Icon size={13} aria-hidden="true" />
      </button>
    </th>
  );
}

export function Pager({ total, page, pageSize, pageCount, onPage, onPageSize, sizes = [10, 15, 25, 50, 100], noun = "records" }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  if (total <= sizes[0] && pageCount === 1) {
    return <div className="pager"><span className="pager-info">{total} {total === 1 ? noun.replace(/s$/, "") : noun}</span></div>;
  }
  return (
    <div className="pager">
      <span className="pager-info">{from}–{to} of {total}</span>
      <div className="pager-controls">
        <label className="pager-size">
          Rows
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label="Rows per page">
            {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" className="pager-btn" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={16} /></button>
        <span className="pager-page">{page} / {pageCount}</span>
        <button type="button" className="pager-btn" onClick={() => onPage(page + 1)} disabled={page >= pageCount} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}
