import { useEffect, useState, useMemo, useRef } from "react";
import {
  Boxes,
  Package,
  Plus,
  Minus,
  Search,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  X,
  TrendingDown,
  DollarSign,
  PackageCheck,
  PackageX,
  Clock,
  Layers,
  FileText,
  Edit,
  ArrowRight,
  ShieldAlert,
  ChevronDown,
} from "lucide-react";
import api from "../services/api";

// Searchable product dropdown that shows the current stock next to each item.
function ProductCombobox({ products, value, onChange, accent = "#059669", stockLabel = "Current" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);

  const selected = products.find((p) => String(p._id) === String(value));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.sku || ""} ${p.category || ""}`.toLowerCase().includes(q));
  }, [products, query]);

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const choose = (p) => {
    onChange(p._id);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (filtered[active]) choose(filtered[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  const stockColor = (p) =>
    p.stockQuantity === 0 ? "#dc2626" : p.stockQuantity <= (p.minimumStockLevel || 0) ? "#d97706" : "#059669";

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <div style={{ position: "relative" }}>
        <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--faint)", pointerEvents: "none" }} />
        <input
          type="text"
          value={open ? query : selected ? selected.name : ""}
          placeholder={selected ? selected.name : "Search product by name, SKU or category..."}
          onFocus={() => { setOpen(true); setActive(0); }}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          style={{ paddingLeft: 32, paddingRight: 30, width: "100%", boxSizing: "border-box" }}
        />
        <ChevronDown size={15} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "var(--faint)", pointerEvents: "none" }} />
      </div>

      {open && (
        <div
          style={{
            position: "absolute", zIndex: 50, top: "calc(100% + 4px)", left: 0, right: 0,
            maxHeight: 260, overflowY: "auto", background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 10, boxShadow: "0 12px 28px rgba(15,23,42,0.14)",
          }}
        >
          {filtered.length === 0 ? (
            <div style={{ padding: "12px 14px", fontSize: 13, color: "var(--muted)" }}>No matching products.</div>
          ) : (
            filtered.map((p, i) => (
              <div
                key={p._id}
                onMouseDown={(e) => { e.preventDefault(); choose(p); }}
                onMouseEnter={() => setActive(i)}
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
                  padding: "9px 14px", cursor: "pointer", fontSize: 13,
                  background: i === active ? "var(--surface-3)" : String(p._id) === String(value) ? "var(--surface-2)" : "var(--surface)",
                  borderLeft: `3px solid ${String(p._id) === String(value) ? accent : "transparent"}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: "var(--faint)" }}>{[p.sku, p.category].filter(Boolean).join(" · ") || "—"}</div>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: stockColor(p), whiteSpace: "nowrap" }}>
                  {stockLabel}: {p.stockQuantity} {p.unit}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const PANEL_REASONS = {
  in: ["Supplier purchase / restock", "Customer return", "Transfer in", "Found during stock check", "Other"],
  out: ["Used on vehicle / repair job", "Damaged or defective", "Expired / scrapped", "Over-the-counter sale", "Transfer out", "Other"],
  adjust: ["Physical count correction", "Damaged / lost stock", "Data entry correction", "Other"],
};

const PANEL_META = {
  in: { title: "Stock In", sub: "Receive stock into inventory", accent: "#059669", tint: "var(--success-soft)", cta: "Confirm Stock In", busy: "Receiving…" },
  out: { title: "Stock Out", sub: "Deduct stock from inventory", accent: "#dc2626", tint: "var(--danger-soft)", cta: "Confirm Stock Out", busy: "Deducting…" },
  adjust: { title: "Adjust Stock", sub: "Set the exact counted quantity", accent: "#2563eb", tint: "var(--info-soft)", cta: "Save Adjustment", busy: "Saving…" },
};

export default function InventoryPage({ user }) {
  // Mirrors the server rule: inventory OR product permission, "edit" or higher.
  const levelOf = (key) => (!user?.role || user.role === "owner" ? "admin" : user.permissions?.[key] || "none");
  const canEdit = ["inventory", "product"].some((k) => ["edit", "admin"].includes(levelOf(k)));
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "movements" | "alerts"

  // Dashboard stats
  const [stats, setStats] = useState({
    totalProducts: 0,
    storableProducts: 0,
    serviceProducts: 0,
    totalStockUnits: 0,
    totalStockValue: 0,
    totalSaleValue: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [movements, setMovements] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [movementTypeFilter, setMovementTypeFilter] = useState("all");

  // Pagination
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, pages: 1 });
  const [movementPagination, setMovementPagination] = useState({ page: 1, limit: 25, total: 0, pages: 1 });

  // Inline Stock In / Stock Out / Adjust panel: null | "in" | "out" | "adjust"
  const [stockPanel, setStockPanel] = useState(null);
  const stockPanelRef = useRef(null);
  const [historyModal, setHistoryModal] = useState({ open: false, product: null });
  const [productMovements, setProductMovements] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Inline panel form
  const [panelForm, setPanelForm] = useState({ productId: "", quantity: "", newCount: "", reason: "", note: "", reference: "" });
  const [fieldErrors, setFieldErrors] = useState({});

  // Full list of Storable products used by the Stock In / Out / Adjust pickers
  // (independent of the table's current page, search and filters).
  const [allProducts, setAllProducts] = useState([]);

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
  };

  const getErrorMessage = (err, fallback) =>
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    (err?.request && !err?.response ? "Cannot reach the server. Please check your connection." : "") ||
    err?.message ||
    fallback;

  // Fetch every Storable product (all pages) for the modal product pickers
  const fetchAllProducts = async () => {
    try {
      const collected = [];
      let page = 1;
      let pages = 1;
      do {
        const res = await api.get("/inventory/products", {
          params: { page, limit: 100, type: "Storable" },
        });
        collected.push(...(res.data?.products || []));
        pages = res.data?.pagination?.pages || 1;
        page += 1;
      } while (page <= pages);
      setAllProducts(collected);
    } catch (err) {
      console.error("Failed to load product list:", err);
      showToast(getErrorMessage(err, "Failed to load product list."), "error");
    }
  };

  // Fetch Dashboard Stats
  const fetchDashboardStats = async () => {
    try {
      const res = await api.get("/inventory/dashboard");
      if (res.data?.success) {
        setStats(res.data.stats || {});
        setLowStockItems(res.data.lowStockItems || []);
      }
    } catch (err) {
      console.error("Failed to load inventory stats:", err);
      showToast(getErrorMessage(err, "Failed to load inventory dashboard."), "error");
    }
  };

  // Fetch Products
  const fetchProducts = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get("/inventory/products", {
        params: {
          page,
          limit: pagination.limit,
          search: search.trim(),
          category: categoryFilter,
          status: statusFilter,
        },
      });

      if (res.data?.success) {
        setProducts(res.data.products || []);
        setCategories(res.data.categories || []);
        if (res.data.pagination) setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error("Failed to load inventory products:", err);
      showToast(getErrorMessage(err, "Failed to load inventory products."), "error");
    } finally {
      setLoading(false);
    }
  };

  // Fetch Stock Movements
  const fetchMovements = async (page = 1) => {
    try {
      const res = await api.get("/inventory/movements", {
        params: {
          page,
          limit: movementPagination.limit,
          type: movementTypeFilter,
          search: search.trim(),
        },
      });

      if (res.data?.success) {
        setMovements(res.data.movements || []);
        if (res.data.pagination) setMovementPagination(res.data.pagination);
      }
    } catch (err) {
      console.error("Failed to load stock movements:", err);
      showToast(getErrorMessage(err, "Failed to load stock movements."), "error");
    }
  };

  // Fetch single product movement history
  const fetchProductHistory = async (productId) => {
    try {
      setHistoryLoading(true);
      const res = await api.get("/inventory/movements", {
        params: { productId, limit: 50 },
      });
      if (res.data?.success) {
        setProductMovements(res.data.movements || []);
      }
    } catch (err) {
      console.error("Failed to load product history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Refresh everything that depends on stock levels so the dashboard cards,
  // product table, alerts, movement history and pickers update immediately.
  const refreshAll = async (productIdForHistory = null) => {
    await Promise.all([
      fetchDashboardStats(),
      fetchProducts(pagination.page),
      fetchMovements(1),
      fetchAllProducts(),
      productIdForHistory && historyModal.open ? fetchProductHistory(productIdForHistory) : null,
    ]);
  };

  useEffect(() => {
    fetchDashboardStats();
    fetchAllProducts();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === "overview" || activeTab === "alerts") {
        fetchProducts(1);
      } else if (activeTab === "movements") {
        fetchMovements(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, statusFilter, movementTypeFilter, activeTab]);

  // Storable products available to the pickers (falls back to the table's page
  // if the full list hasn't loaded yet).
  const storableList = (allProducts.length ? allProducts : products).filter((p) => p.type === "Storable");

  const openPanel = (mode, product = null) => {
    if (!canEdit) return;
    // Clicking the active header button again closes the panel.
    if (!product && stockPanel === mode) {
      setStockPanel(null);
      return;
    }
    setFormError("");
    setFieldErrors({});
    setPanelForm({
      productId: product ? product._id : "",
      quantity: "",
      newCount: product ? String(product.stockQuantity) : "",
      reason: PANEL_REASONS[mode][0],
      note: "",
      reference: "",
    });
    setStockPanel(mode);
  };
  const openStockIn = (product = null) => openPanel("in", product);
  const openStockOut = (product = null) => openPanel("out", product);
  const openAdjust = (product = null) => openPanel("adjust", product);

  // Bring the inline panel into view when opened (e.g. from a table row button)
  useEffect(() => {
    if (stockPanel && stockPanelRef.current) {
      stockPanelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [stockPanel]);

  const switchPanel = (mode) => {
    const keep = storableList.find((p) => String(p._id) === String(panelForm.productId));
    setFormError("");
    setFieldErrors({});
    setPanelForm({
      productId: panelForm.productId,
      quantity: "",
      newCount: keep ? String(keep.stockQuantity) : "",
      reason: PANEL_REASONS[mode][0],
      note: "",
      reference: "",
    });
    setStockPanel(mode);
  };

  const submitPanel = async (e) => {
    e.preventDefault();
    const mode = stockPanel;
    const f = panelForm;
    const product = storableList.find((p) => String(p._id) === String(f.productId));
    const qty = Number(f.quantity);
    const newCount = Number(f.newCount);
    const errs = {};

    if (!product) errs.productId = "Select a product.";

    if (mode === "adjust") {
      if (f.newCount === "" || Number.isNaN(newCount) || newCount < 0) errs.newCount = "Enter the counted quantity (0 or more).";
      else if (product && newCount === Number(product.stockQuantity)) errs.newCount = "That is already the current stock.";
    } else if (!(qty > 0)) {
      errs.quantity = "Enter a quantity greater than 0.";
    } else if (mode === "out" && product && qty > Number(product.stockQuantity)) {
      errs.quantity = `Only ${product.stockQuantity} ${product.unit || "units"} available.`;
    }

    if (!f.reason.trim()) errs.reason = "Choose a reason.";
    if (f.reason === "Other" && !f.note.trim()) errs.note = "Add a short note for “Other”.";

    setFieldErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    const reason = f.reason === "Other" ? f.note.trim() : [f.reason.trim(), f.note.trim()].filter(Boolean).join(" — ");

    try {
      setFormSubmitting(true);
      let res;
      if (mode === "in") {
        res = await api.post("/inventory/stock-in", { productId: f.productId, quantity: qty, reason, referenceId: f.reference.trim() || undefined });
      } else if (mode === "out") {
        res = await api.post("/inventory/stock-out", { productId: f.productId, quantity: qty, reason, referenceId: f.reference.trim() || undefined });
      } else {
        res = await api.post("/inventory/adjust", { productId: f.productId, newStockQuantity: newCount, reason });
      }
      showToast(res.data?.message || "Stock updated.");
      setStockPanel(null);
      await refreshAll(f.productId);
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to update stock."));
    } finally {
      setFormSubmitting(false);
    }
  };

  const openHistory = (product) => {
    setHistoryModal({ open: true, product });
    fetchProductHistory(product._id);
  };

  // Format Helpers
  const formatMoney = (val) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatDateTime = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div className="crud-page inventory-page-shell" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Toast Notification */}
      {toast.show && (
        <div
          className={`alert ${toast.type === "error" ? "error" : "success"}`}
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 9999,
            boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "14px 20px",
            borderRadius: "10px",
          }}
        >
          {toast.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── Page Header & Quick Stock Actions ── */}
      <div
        className="page-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          background: "var(--surface)",
          padding: "20px 24px",
          borderRadius: "14px",
          border: "1px solid var(--border)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, var(--sky) 0%, #2563eb 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              boxShadow: "0 4px 10px rgba(14, 165, 233, 0.3)",
            }}
          >
            <Boxes size={24} />
          </div>
          <div>
            <h2 style={{ fontSize: "20px", fontWeight: 800, color: "var(--text)", margin: 0 }}>
              Smart Inventory Management
            </h2>
            <p style={{ margin: "2px 0 0", color: "var(--muted)", fontSize: "13px" }}>
              Real-time stock levels, movement history, and automated low-stock warnings.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {canEdit ? (
            <div className="inv-actions" role="group" aria-label="Stock actions">
              <button type="button" className={`inv-action in ${stockPanel === "in" ? "on" : ""}`} onClick={() => openStockIn()} aria-expanded={stockPanel === "in"}>
                <Plus size={16} /> Stock In
              </button>
              <button type="button" className={`inv-action out ${stockPanel === "out" ? "on" : ""}`} onClick={() => openStockOut()} aria-expanded={stockPanel === "out"}>
                <Minus size={16} /> Stock Out
              </button>
              <button type="button" className={`inv-action adj ${stockPanel === "adjust" ? "on" : ""}`} onClick={() => openAdjust()} aria-expanded={stockPanel === "adjust"}>
                <SlidersHorizontal size={15} /> Adjust Stock
              </button>
            </div>
          ) : (
            <span className="tag tag-muted">View only</span>
          )}

          <button
            className="icon-btn"
            onClick={() => {
              fetchDashboardStats();
              fetchProducts(pagination.page);
              if (activeTab === "movements") fetchMovements(1);
            }}
            title="Refresh inventory"
          >
            <RefreshCw size={16} className={loading ? "admin-spin" : ""} />
          </button>
        </div>
      </div>

      {/* ── INLINE PANEL: STOCK IN / STOCK OUT / ADJUST ── */}
      {stockPanel && canEdit && (() => {
        const mode = stockPanel;
        const meta = PANEL_META[mode];
        const f = panelForm;
        const selected = storableList.find((p) => String(p._id) === String(f.productId));
        const unit = selected?.unit || "units";
        const qty = Number(f.quantity) || 0;
        const current = selected ? Number(selected.stockQuantity) : null;
        const newCount = f.newCount === "" ? null : Number(f.newCount);
        const after =
          selected == null ? null
          : mode === "in" ? current + qty
          : mode === "out" ? current - qty
          : newCount;
        const delta = selected && mode === "adjust" && newCount != null && !Number.isNaN(newCount) ? newCount - current : null;
        const setF = (patch) => setPanelForm({ ...f, ...patch });
        const err = (key) => (fieldErrors[key] ? <small className="sp-error">{fieldErrors[key]}</small> : null);

        return (
          <form ref={stockPanelRef} onSubmit={submitPanel} className="stock-panel" style={{ "--sp-accent": meta.accent, "--sp-tint": meta.tint }} noValidate>
            <div className="sp-head">
              <div className="sp-title">
                <span className="sp-icon">{mode === "in" ? <Plus size={17} /> : mode === "out" ? <Minus size={17} /> : <SlidersHorizontal size={16} />}</span>
                <div>
                  <h3>{meta.title}</h3>
                  <p>{meta.sub}</p>
                </div>
              </div>
              <div className="sp-tabs" role="tablist">
                {["in", "out", "adjust"].map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} onClick={() => switchPanel(m)}>
                    {PANEL_META[m].title}
                  </button>
                ))}
              </div>
              <button type="button" className="icon-btn" onClick={() => setStockPanel(null)} title="Close" aria-label="Close panel">
                <X size={16} />
              </button>
            </div>

            {formError && <div className="alert error" style={{ marginBottom: 12 }}><AlertCircle size={16} /> {formError}</div>}

            <div className="sp-grid">
              <div className="sp-field sp-wide">
                <label>Product *</label>
                <ProductCombobox
                  products={storableList}
                  value={f.productId}
                  onChange={(id) => {
                    const p = storableList.find((x) => String(x._id) === String(id));
                    setF({ productId: id, newCount: p ? String(p.stockQuantity) : "" });
                  }}
                  accent={meta.accent}
                  stockLabel={mode === "out" ? "Available" : "Current"}
                />
                {err("productId")}
              </div>

              <div className="sp-stock" aria-live="polite">
                <span>Current stock</span>
                <strong>{selected ? `${current} ${unit}` : "—"}</strong>
                {selected && Number(selected.minimumStockLevel) > 0 && <em>Minimum level: {selected.minimumStockLevel}</em>}
              </div>

              {mode === "adjust" ? (
                <div className="sp-field">
                  <label>Counted quantity *</label>
                  <input type="number" min="0" step="any" inputMode="decimal" value={f.newCount} onChange={(e) => setF({ newCount: e.target.value })} placeholder="Exact quantity on the shelf" className={fieldErrors.newCount ? "invalid" : ""} />
                  {err("newCount")}
                </div>
              ) : (
                <div className="sp-field">
                  <label>{mode === "in" ? "Quantity received *" : "Quantity to deduct *"}</label>
                  <input type="number" min="0" step="any" inputMode="decimal" value={f.quantity} onChange={(e) => setF({ quantity: e.target.value })} placeholder="e.g. 10" className={fieldErrors.quantity ? "invalid" : ""} />
                  {err("quantity")}
                </div>
              )}

              <div className="sp-field">
                <label>Reason *</label>
                <select value={f.reason} onChange={(e) => setF({ reason: e.target.value })} className={fieldErrors.reason ? "invalid" : ""}>
                  {PANEL_REASONS[mode].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                {err("reason")}
              </div>

              {mode !== "adjust" && (
                <div className="sp-field">
                  <label>{mode === "in" ? "PO / Invoice # (optional)" : "Work order # (optional)"}</label>
                  <input type="text" value={f.reference} onChange={(e) => setF({ reference: e.target.value })} placeholder={mode === "in" ? "e.g. PO-98421" : "e.g. WO-00045"} />
                </div>
              )}

              <div className="sp-field sp-wide">
                <label>Notes {f.reason === "Other" ? "*" : "(optional)"}</label>
                <input type="text" value={f.note} onChange={(e) => setF({ note: e.target.value })} placeholder="Add details for the audit trail" maxLength={200} className={fieldErrors.note ? "invalid" : ""} />
                {err("note")}
              </div>
            </div>

            <div className="sp-foot">
              <div className="sp-summary">
                {selected && after != null && !Number.isNaN(after) && (mode === "adjust" ? newCount != null : qty > 0) ? (
                  <>
                    <span>Stock after</span>
                    <strong className={after < 0 ? "bad" : ""}>{after} {unit}</strong>
                    <em>
                      {mode === "adjust" ? (delta === 0 ? "no change" : `${delta > 0 ? "+" : ""}${delta}`) : `${mode === "in" ? "+" : "−"}${qty}`}
                    </em>
                  </>
                ) : (
                  <span className="sp-muted">Pick a product and enter a quantity to preview the result.</span>
                )}
              </div>
              <div className="sp-buttons">
                <button type="button" className="secondary-btn" onClick={() => setStockPanel(null)} disabled={formSubmitting}>Cancel</button>
                <button type="submit" className="primary-btn" style={{ background: meta.accent, borderColor: meta.accent }} disabled={formSubmitting}>
                  {formSubmitting ? meta.busy : meta.cta}
                </button>
              </div>
            </div>
          </form>
        );
      })()}

      {/* ── Low Stock Alert Banner (Prominent Warning) ── */}
      {(stats.lowStockCount > 0 || stats.outOfStockCount > 0) && (
        <div
          style={{
            background: stats.outOfStockCount > 0 ? "var(--danger-soft)" : "var(--warning-soft)",
            border: `1px solid ${stats.outOfStockCount > 0 ? "var(--danger-border)" : "var(--warning-border)"}`,
            borderRadius: "12px",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: stats.outOfStockCount > 0 ? "var(--danger-soft)" : "var(--warning-soft)",
                color: stats.outOfStockCount > 0 ? "var(--danger-ink)" : "var(--warning-ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <div>
              <strong style={{ color: stats.outOfStockCount > 0 ? "var(--danger-ink)" : "var(--warning-ink)", fontSize: "14px" }}>
                {stats.outOfStockCount > 0
                  ? `Attention: ${stats.outOfStockCount} item(s) are completely Out of Stock!`
                  : `Attention: ${stats.lowStockCount} item(s) have reached their Low Stock Threshold!`}
              </strong>
              <div style={{ fontSize: "12px", color: stats.outOfStockCount > 0 ? "var(--danger-ink)" : "var(--warning-ink)", marginTop: "2px" }}>
                Restock needed to avoid service delays.
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={() => {
                setActiveTab("alerts");
                setStatusFilter("all");
              }}
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                border: "none",
                background: stats.outOfStockCount > 0 ? "var(--danger)" : "var(--warning)",
                color: "#ffffff",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <ShieldAlert size={14} /> View Items ({stats.outOfStockCount + stats.lowStockCount})
            </button>
          </div>
        </div>
      )}

      {/* ── Inventory Metric Cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "14px",
        }}
      >
        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            padding: "16px 18px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Total Products</span>
            <Package size={17} style={{ color: "var(--sky-ink)" }} />
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", marginTop: "6px" }}>
            {stats.totalProducts}
          </div>
          <span style={{ fontSize: "11px", color: "var(--muted)" }}>
            {stats.storableProducts} Storable · {stats.serviceProducts} Services
          </span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            padding: "16px 18px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Healthy In-Stock</span>
            <PackageCheck size={17} style={{ color: "var(--success-ink)" }} />
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--success-ink)", marginTop: "6px" }}>
            {stats.inStockCount}
          </div>
          <span style={{ fontSize: "11px", color: "var(--success-ink)" }}>Stock &gt; Min threshold</span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: `1px solid ${stats.lowStockCount > 0 ? "var(--warning-border)" : "var(--border)"}`,
            padding: "16px 18px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Low Stock Alerts</span>
            <AlertTriangle size={17} style={{ color: "var(--warning-ink)" }} />
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--warning-ink)", marginTop: "6px" }}>
            {stats.lowStockCount}
          </div>
          <span style={{ fontSize: "11px", color: "var(--warning-ink)" }}>&le; Min threshold level</span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: `1px solid ${stats.outOfStockCount > 0 ? "var(--danger-border)" : "var(--border)"}`,
            padding: "16px 18px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Out of Stock</span>
            <PackageX size={17} style={{ color: "var(--danger-ink)" }} />
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--danger-ink)", marginTop: "6px" }}>
            {stats.outOfStockCount}
          </div>
          <span style={{ fontSize: "11px", color: "var(--danger-ink)" }}>0 quantity available</span>
        </div>

        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            padding: "16px 18px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted)" }}>Total Stock Value</span>
            <DollarSign size={17} style={{ color: "var(--info-ink)" }} />
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--info-ink)", marginTop: "6px" }}>
            {formatMoney(stats.totalStockValue)}
          </div>
          <span style={{ fontSize: "11px", color: "var(--muted)" }}>
            {stats.totalStockUnits} total stock units
          </span>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div
        style={{
          display: "flex",
          borderBottom: "1px solid var(--border)",
          gap: "8px",
          background: "var(--surface)",
          padding: "8px 16px 0",
          borderRadius: "12px 12px 0 0",
        }}
      >
        <button
          onClick={() => setActiveTab("overview")}
          style={{
            padding: "10px 16px",
            background: "none",
            border: "none",
            borderBottom: activeTab === "overview" ? "3px solid var(--sky)" : "3px solid transparent",
            color: activeTab === "overview" ? "var(--sky-ink)" : "var(--muted)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Boxes size={16} /> Stock Overview ({products.length})
        </button>

        <button
          onClick={() => setActiveTab("movements")}
          style={{
            padding: "10px 16px",
            background: "none",
            border: "none",
            borderBottom: activeTab === "movements" ? "3px solid var(--sky)" : "3px solid transparent",
            color: activeTab === "movements" ? "var(--sky-ink)" : "var(--muted)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <History size={16} /> Movement History & Audit Log
        </button>

        <button
          onClick={() => setActiveTab("alerts")}
          style={{
            padding: "10px 16px",
            background: "none",
            border: "none",
            borderBottom: activeTab === "alerts" ? "3px solid var(--sky)" : "3px solid transparent",
            color: activeTab === "alerts" ? "var(--sky-ink)" : "var(--muted)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertTriangle size={16} /> Low & Out of Stock Center ({lowStockItems.length})
        </button>
      </div>

      {/* ── Filters Bar ── */}
      <div
        className="filter-bar"
        style={{
          background: "var(--surface)",
          padding: "16px",
          borderRadius: "0 0 12px 12px",
          border: "1px solid var(--border)",
          borderTop: "none",
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          alignItems: "center",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
        }}
      >
        <div style={{ position: "relative", flex: "1 1 240px" }}>
          <Search
            size={16}
            style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--faint)" }}
          />
          <input
            type="text"
            placeholder="Search by product name, SKU, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "9px 12px 9px 36px",
              borderRadius: "8px",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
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

        {activeTab !== "movements" && (
          <>
            <div style={{ minWidth: "150px" }}>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-strong)",
                  fontSize: "13px",
                  background: "var(--surface)",
                  cursor: "pointer",
                }}
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: "150px" }}>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-strong)",
                  fontSize: "13px",
                  background: "var(--surface)",
                  cursor: "pointer",
                }}
              >
                <option value="all">All Stock Statuses</option>
                <option value="in_stock">Healthy (In Stock)</option>
                <option value="low_stock">Low Stock (Alert)</option>
                <option value="out_of_stock">Out of Stock (0)</option>
                <option value="storable">Storable Parts Only</option>
                <option value="service">Services Only</option>
              </select>
            </div>
          </>
        )}

        {activeTab === "movements" && (
          <div style={{ minWidth: "150px" }}>
            <select
              value={movementTypeFilter}
              onChange={(e) => setMovementTypeFilter(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border-strong)",
                fontSize: "13px",
                background: "var(--surface)",
                cursor: "pointer",
              }}
            >
              <option value="all">All Movement Types</option>
              <option value="in">Stock In (+)</option>
              <option value="out">Stock Out (-)</option>
              <option value="adjustment">Adjustments</option>
            </select>
          </div>
        )}

        {(search || categoryFilter !== "all" || statusFilter !== "all" || movementTypeFilter !== "all") && (
          <button
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
              setStatusFilter("all");
              setMovementTypeFilter("all");
            }}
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

      {/* ── TAB 1: STOCK OVERVIEW TABLE ── */}
      {activeTab === "overview" && (
        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)", color: "var(--muted)", fontWeight: 700, fontSize: "11px", textTransform: "uppercase" }}>
                  <th style={{ padding: "14px 18px" }}>Product & Code</th>
                  <th style={{ padding: "14px 18px" }}>Category</th>
                  <th style={{ padding: "14px 18px" }}>Type</th>
                  <th style={{ padding: "14px 18px" }}>Sale Price</th>
                  <th style={{ padding: "14px 18px" }}>Stock Level</th>
                  <th style={{ padding: "14px 18px" }}>Status</th>
                  <th style={{ padding: "14px 18px" }}>Stock Value</th>
                  <th style={{ padding: "14px 18px", textAlign: "right" }}>Quick Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "48px 18px", textAlign: "center", color: "var(--muted)" }}>
                      <RefreshCw size={24} className="admin-spin" style={{ color: "var(--sky-ink)" }} />
                      <div style={{ marginTop: "8px" }}>Loading inventory stock...</div>
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "48px 18px", textAlign: "center", color: "var(--muted)" }}>
                      <Package size={32} style={{ color: "var(--faint)" }} />
                      <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "8px" }}>No inventory products found</div>
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const isStorable = p.type === "Storable";
                    return (
                      <tr
                        key={p._id}
                        style={{ borderBottom: "1px solid var(--border)", transition: "background 0.15s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        {/* Product Name & SKU */}
                        <td style={{ padding: "14px 18px" }}>
                          <div style={{ fontWeight: 700, color: "var(--text)" }}>{p.name}</div>
                          {p.sku && (
                            <span style={{ fontSize: "11px", color: "var(--muted)", fontFamily: "monospace" }}>
                              SKU: {p.sku}
                            </span>
                          )}
                        </td>

                        {/* Category */}
                        <td style={{ padding: "14px 18px" }}>
                          <span style={{ background: "var(--surface-3)", padding: "3px 8px", borderRadius: "6px", fontSize: "12px", color: "var(--text-2)" }}>
                            {p.category}
                          </span>
                        </td>

                        {/* Type */}
                        <td style={{ padding: "14px 18px" }}>
                          <span className={`tag ${isStorable ? "tag-blue" : "tag-purple"}`}>
                            {p.type}
                          </span>
                        </td>

                        {/* Sale Price */}
                        <td style={{ padding: "14px 18px", fontWeight: 600, color: "var(--text)" }}>
                          ${formatMoney(p.salePrice)}
                        </td>

                        {/* Stock Level with Progress Bar */}
                        <td style={{ padding: "14px 18px" }}>
                          {isStorable ? (
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                <strong
                                  style={{
                                    fontSize: "14px",
                                    color: p.stockQuantity === 0 ? "var(--danger-ink)" : p.stockQuantity <= p.minimumStockLevel ? "var(--warning-ink)" : "var(--success-ink)",
                                  }}
                                >
                                  {p.stockQuantity}
                                </strong>
                                <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                                  {p.unit} (Min: {p.minimumStockLevel})
                                </span>
                              </div>

                              {/* Visual threshold bar */}
                              <div
                                style={{
                                  width: "100px",
                                  height: "5px",
                                  borderRadius: "3px",
                                  background: "var(--surface-3)",
                                  marginTop: "4px",
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    width: `${Math.min(100, (p.stockQuantity / (p.minimumStockLevel * 2 || 10)) * 100)}%`,
                                    height: "100%",
                                    background:
                                      p.stockQuantity === 0
                                        ? "#dc2626"
                                        : p.stockQuantity <= p.minimumStockLevel
                                          ? "#d97706"
                                          : "#059669",
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: "var(--faint)", fontSize: "12px" }}>N/A (Service)</span>
                          )}
                        </td>

                        {/* Status Badge */}
                        <td style={{ padding: "14px 18px" }}>
                          {p.stockStatus === "out_of_stock" && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 9px",
                                borderRadius: "9999px",
                                background: "var(--danger-soft)",
                                color: "var(--danger-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <PackageX size={12} /> Out of Stock
                            </span>
                          )}

                          {p.stockStatus === "low_stock" && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 9px",
                                borderRadius: "9999px",
                                background: "var(--warning-soft)",
                                color: "var(--warning-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <AlertTriangle size={12} /> Low Stock
                            </span>
                          )}

                          {p.stockStatus === "in_stock" && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 9px",
                                borderRadius: "9999px",
                                background: "var(--success-soft)",
                                color: "var(--success-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <CheckCircle2 size={12} /> In Stock
                            </span>
                          )}

                          {p.stockStatus === "service" && (
                            <span style={{ fontSize: "12px", color: "var(--muted)" }}>Unlimited</span>
                          )}
                        </td>

                        {/* Stock Value */}
                        <td style={{ padding: "14px 18px", color: "var(--text-2)" }}>
                          {isStorable ? `$${formatMoney(p.stockValue)}` : "—"}
                        </td>

                        {/* Quick Actions */}
                        <td style={{ padding: "14px 18px", textAlign: "right", whiteSpace: "nowrap" }}>
                          {isStorable ? (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              {canEdit && (<>
                              <button
                                onClick={() => openStockIn(p)}
                                title="Stock In"
                                style={{
                                  background: "var(--success-soft)",
                                  border: "1px solid var(--success-border)",
                                  color: "var(--success-ink)",
                                  borderRadius: "6px",
                                  padding: "5px 8px",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "3px",
                                }}
                              >
                                <Plus size={13} /> In
                              </button>

                              <button
                                onClick={() => openStockOut(p)}
                                disabled={p.stockQuantity === 0}
                                title="Stock Out"
                                style={{
                                  background: p.stockQuantity === 0 ? "var(--surface-2)" : "var(--danger-soft)",
                                  border: `1px solid ${p.stockQuantity === 0 ? "var(--border)" : "var(--danger-border)"}`,
                                  color: p.stockQuantity === 0 ? "var(--faint)" : "var(--danger-ink)",
                                  borderRadius: "6px",
                                  padding: "5px 8px",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  cursor: p.stockQuantity === 0 ? "not-allowed" : "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "3px",
                                }}
                              >
                                <Minus size={13} /> Out
                              </button>

                              <button
                                onClick={() => openAdjust(p)}
                                title="Adjust Stock"
                                style={{
                                  background: "var(--surface-3)",
                                  border: "1px solid var(--border-strong)",
                                  color: "var(--text-2)",
                                  borderRadius: "6px",
                                  padding: "5px 8px",
                                  fontSize: "12px",
                                  cursor: "pointer",
                                }}
                              >
                                <SlidersHorizontal size={13} />
                              </button>
                              </>)}

                              <button
                                onClick={() => openHistory(p)}
                                title="Movement History"
                                style={{
                                  background: "var(--surface-2)",
                                  border: "1px solid var(--border)",
                                  color: "var(--sky-ink)",
                                  borderRadius: "6px",
                                  padding: "5px 8px",
                                  fontSize: "12px",
                                  cursor: "pointer",
                                }}
                              >
                                <History size={13} />
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: "var(--faint)", fontSize: "12px" }}>Service Item</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div
            style={{
              padding: "14px 20px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div style={{ fontSize: "13px", color: "var(--muted)" }}>
              Showing {products.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} to{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} products
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                className="secondary-btn"
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchProducts(pagination.page - 1)}
              >
                Previous
              </button>
              <span style={{ fontSize: "12px", fontWeight: 700, padding: "0 6px" }}>
                {pagination.page} / {pagination.pages || 1}
              </span>
              <button
                className="secondary-btn"
                disabled={pagination.page >= pagination.pages || loading}
                onClick={() => fetchProducts(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: STOCK MOVEMENT AUDIT TRAIL ── */}
      {activeTab === "movements" && (
        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)", color: "var(--muted)", fontWeight: 700, fontSize: "11px", textTransform: "uppercase" }}>
                  <th style={{ padding: "14px 18px" }}>Timestamp</th>
                  <th style={{ padding: "14px 18px" }}>Product</th>
                  <th style={{ padding: "14px 18px" }}>Type</th>
                  <th style={{ padding: "14px 18px" }}>Quantity</th>
                  <th style={{ padding: "14px 18px" }}>Stock Change</th>
                  <th style={{ padding: "14px 18px" }}>Reason & Reference</th>
                  <th style={{ padding: "14px 18px" }}>User</th>
                </tr>
              </thead>
              <tbody>
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: "48px 18px", textAlign: "center", color: "var(--muted)" }}>
                      <History size={32} style={{ color: "var(--faint)" }} />
                      <div style={{ fontWeight: 600, color: "var(--text)", marginTop: "8px" }}>No stock movements recorded yet</div>
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => {
                    const isStockIn = m.type === "in";
                    const isStockOut = m.type === "out";
                    return (
                      <tr key={m._id} style={{ borderBottom: "1px solid var(--border)" }}>
                        {/* Date */}
                        <td style={{ padding: "14px 18px", whiteSpace: "nowrap", color: "var(--text-2)" }}>
                          {formatDateTime(m.createdAt)}
                        </td>

                        {/* Product */}
                        <td style={{ padding: "14px 18px" }}>
                          <strong style={{ color: "var(--text)" }}>{m.product?.name || "Product"}</strong>
                          {m.product?.sku && (
                            <span style={{ fontSize: "11px", color: "var(--muted)", marginLeft: "6px" }}>
                              ({m.product.sku})
                            </span>
                          )}
                        </td>

                        {/* Movement Type */}
                        <td style={{ padding: "14px 18px" }}>
                          {isStockIn && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 8px",
                                borderRadius: "9999px",
                                background: "var(--success-soft)",
                                color: "var(--success-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <ArrowDownLeft size={13} /> Stock In
                            </span>
                          )}

                          {isStockOut && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 8px",
                                borderRadius: "9999px",
                                background: "var(--danger-soft)",
                                color: "var(--danger-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <ArrowUpRight size={13} /> Stock Out
                            </span>
                          )}

                          {!isStockIn && !isStockOut && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 8px",
                                borderRadius: "9999px",
                                background: "var(--info-soft)",
                                color: "var(--info-ink)",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              <SlidersHorizontal size={13} /> Adjustment
                            </span>
                          )}
                        </td>

                        {/* Quantity */}
                        <td style={{ padding: "14px 18px" }}>
                          <strong style={{ color: isStockIn ? "var(--success-ink)" : isStockOut ? "var(--danger-ink)" : "var(--info-ink)" }}>
                            {isStockIn ? `+${m.quantity}` : isStockOut ? `-${m.quantity}` : m.quantity}{" "}
                            {m.product?.unit || "units"}
                          </strong>
                        </td>

                        {/* Before / After */}
                        <td style={{ padding: "14px 18px" }}>
                          <span style={{ color: "var(--muted)" }}>{m.previousStock}</span>
                          <span style={{ margin: "0 6px", color: "var(--faint)" }}>&rarr;</span>
                          <strong style={{ color: "var(--text)" }}>{m.newStock}</strong>
                        </td>

                        {/* Reason / Reference */}
                        <td style={{ padding: "14px 18px" }}>
                          <div style={{ color: "var(--text-2)" }}>{m.reason || "—"}</div>
                          {m.referenceId && (
                            <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                              Ref: {m.referenceId} ({m.referenceType})
                            </span>
                          )}
                        </td>

                        {/* User */}
                        <td style={{ padding: "14px 18px", color: "var(--text-2)" }}>
                          {m.createdBy?.name || "System"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              padding: "14px 20px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: "13px", color: "var(--muted)" }}>
              Total Movements: {movementPagination.total}
            </span>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                className="secondary-btn"
                disabled={movementPagination.page <= 1}
                onClick={() => fetchMovements(movementPagination.page - 1)}
              >
                Previous
              </button>
              <button
                className="secondary-btn"
                disabled={movementPagination.page >= movementPagination.pages}
                onClick={() => fetchMovements(movementPagination.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: LOW STOCK REORDER CENTER ── */}
      {activeTab === "alerts" && (
        <div
          style={{
            background: "var(--surface)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            padding: "24px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ marginBottom: "20px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "var(--text)" }}>
              Low Stock & Out of Stock Reorder Center
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--muted)" }}>
              Products that have dropped to or below their safe minimum threshold level.
            </p>
          </div>

          {lowStockItems.length === 0 ? (
            <div
              style={{
                padding: "48px 24px",
                textAlign: "center",
                background: "var(--surface-2)",
                borderRadius: "10px",
                border: "1px dashed var(--border-strong)",
              }}
            >
              <CheckCircle2 size={36} style={{ color: "var(--success-ink)" }} />
              <h4 style={{ margin: "10px 0 4px", fontSize: "16px", color: "var(--text)" }}>All Inventory Levels Healthy!</h4>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: "13px" }}>
                No items currently require restocking or emergency ordering.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {lowStockItems.map((item) => (
                <div
                  key={item._id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "16px 20px",
                    borderRadius: "10px",
                    border: `1px solid ${item.status === "out_of_stock" ? "var(--danger-border)" : "var(--warning-border)"}`,
                    background: item.status === "out_of_stock" ? "var(--danger-soft)" : "var(--warning-soft)",
                    flexWrap: "wrap",
                    gap: "14px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <strong style={{ fontSize: "15px", color: "var(--text)" }}>{item.name}</strong>
                      {item.status === "out_of_stock" ? (
                        <span style={{ background: "var(--danger)", color: "#fff", fontSize: "10px", fontWeight: 800, padding: "2px 6px", borderRadius: "4px" }}>
                          OUT OF STOCK (0)
                        </span>
                      ) : (
                        <span style={{ background: "var(--warning)", color: "#fff", fontSize: "10px", fontWeight: 800, padding: "2px 6px", borderRadius: "4px" }}>
                          LOW STOCK ({item.stockQuantity})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-2)", marginTop: "4px" }}>
                      Category: {item.category || "General"} · Min Threshold: {item.minimumStockLevel} {item.unit} · Recommended Reorder: <strong>{item.deficit + 5} {item.unit}</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <button
                      className="primary-btn"
                      style={{ background: "var(--success)", borderColor: "var(--success)", fontSize: "12px", padding: "8px 14px" }}
                      onClick={() => openStockIn(item)}
                    >
                      <Plus size={14} /> Quick Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MODAL: PRODUCT MOVEMENT HISTORY ── */}
      {historyModal.open && (
        <div className="modal-overlay" onClick={() => setHistoryModal({ open: false, product: null })}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "680px" }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>
                  Stock Movement History: {historyModal.product?.name}
                </h3>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Current Stock: <strong>{historyModal.product?.stockQuantity} {historyModal.product?.unit}</strong>
                </span>
              </div>
              <button className="icon-btn" onClick={() => setHistoryModal({ open: false, product: null })}>
                <X size={18} />
              </button>
            </div>

            <div style={{ maxHeight: "400px", overflowY: "auto", padding: "16px 0" }}>
              {historyLoading ? (
                <div style={{ padding: "32px", textAlign: "center", color: "var(--muted)" }}>
                  <RefreshCw size={20} className="admin-spin" />
                  <div style={{ marginTop: "6px" }}>Loading movement logs...</div>
                </div>
              ) : productMovements.length === 0 ? (
                <div style={{ padding: "32px", textAlign: "center", color: "var(--muted)" }}>
                  No stock movements recorded for this item yet.
                </div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                  <thead>
                    <tr style={{ background: "var(--surface-2)", color: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "10px 14px" }}>Date</th>
                      <th style={{ padding: "10px 14px" }}>Type</th>
                      <th style={{ padding: "10px 14px" }}>Quantity</th>
                      <th style={{ padding: "10px 14px" }}>Change</th>
                      <th style={{ padding: "10px 14px" }}>Reason / Ref</th>
                      <th style={{ padding: "10px 14px" }}>User</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productMovements.map((m) => (
                      <tr key={m._id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "10px 14px", color: "var(--muted)" }}>{formatDateTime(m.createdAt)}</td>
                        <td style={{ padding: "10px 14px" }}>
                          <span
                            style={{
                              padding: "2px 6px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              background: m.type === "in" ? "var(--success-soft)" : m.type === "out" ? "var(--danger-soft)" : "var(--info-soft)",
                              color: m.type === "in" ? "var(--success-ink)" : m.type === "out" ? "var(--danger-ink)" : "var(--info-ink)",
                            }}
                          >
                            {m.type}
                          </span>
                        </td>
                        <td style={{ padding: "10px 14px", fontWeight: 700 }}>
                          {m.type === "in" ? `+${m.quantity}` : m.type === "out" ? `-${m.quantity}` : m.quantity}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          {m.previousStock} &rarr; <strong>{m.newStock}</strong>
                        </td>
                        <td style={{ padding: "10px 14px" }}>{m.reason || "—"}</td>
                        <td style={{ padding: "10px 14px", color: "var(--muted)" }}>{m.createdBy?.name || "User"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", padding: "12px 20px 0", borderTop: "1px solid var(--border)" }}>
              <button className="primary-btn" onClick={() => setHistoryModal({ open: false, product: null })}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}