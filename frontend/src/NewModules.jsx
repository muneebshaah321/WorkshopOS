import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Download, Upload, CalendarDays, LayoutGrid, List, ChevronLeft, ChevronRight, Eye, Pencil, Trash2, X, AlertCircle, ClipboardList, FileText, ClipboardCheck, Check, Ban, Search, ArrowUpRight, TrendingUp, DollarSign, Package, Users, Clock, Bell } from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import api from "./services/api";
import { toast as notify, SkeletonTable, EmptyState, Modal, confirmAction, useTableState, SortTh, Pager } from "./ui/kit";

function getId(obj) {
  if (!obj) return "";
  return obj._id || obj.id || obj;
}
function unwrapList(data, keys = []) {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (data && Array.isArray(data[k])) return data[k];
  if (data && Array.isArray(data.data)) return data.data;
  return [];
}
function hasAtLeast(user, module, level) {
  if (!user) return false;
  if (!user.role || user.role === "owner") return true;
  const order = { none: 0, view: 1, edit: 2, admin: 3 };
  const perms = user.permissions || {};
  const val = typeof perms.get === "function" ? perms.get(module) : perms[module];
  return (order[val] || 0) >= (order[level] || 0);
}
function StatusBadge({ status }) {
  const tone = {
    Scheduled: "blue", Confirmed: "blue", "Checked In": "amber", "In Progress": "amber",
    Completed: "green", Cancelled: "slate", "No Show": "red",
    Draft: "slate", Sent: "blue", Approved: "green", Rejected: "red", Expired: "slate",
    Upcoming: "blue", Due: "amber", Overdue: "red",
    Ordered: "blue", Received: "green", "Partially Received": "amber",
    pass: "green", warning: "amber", failed: "red", pending: "slate",
    New: "blue", Pending: "amber", Inspection: "blue", "Waiting Approval": "amber", "Waiting Parts": "amber",
    "Ready for Delivery": "green", Delivered: "green", Closed: "slate",
  }[status] || "slate";
  return <span className={`tag tag-${tone}`}>{status || "—"}</span>;
}

function StatCard({ label, value, note }) {
  return (
    <div className="metric-card">
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
      {note && <div className="metric-note muted">{note}</div>}
    </div>
  );
}

function csvEscape(v) {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function downloadCsv(filename, rows) {
  if (!rows.length) { notify.error("Nothing to export"); return; }
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")].concat(rows.map((r) => headers.map((h) => csvEscape(r[h])).join(",")));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  notify.success("CSV exported");
}
function parseCsv(text) {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = [];
    let cur = "", inQ = false;
    for (let j = 0; j < lines[i].length; j++) {
      const ch = lines[i][j];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === "," && !inQ) { cols.push(cur); cur = ""; continue; }
      cur += ch;
    }
    cols.push(cur);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (cols[idx] || "").trim(); });
    rows.push(obj);
  }
  return { headers, rows };
}

/* ===================== APPOINTMENTS ===================== */
const APPT_STATUSES = ["New", "Scheduled", "Confirmed", "Checked In", "In Progress", "Completed", "Cancelled", "No Show"];
const APPT_PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const APPT_SERVICES = [
  "General Service", "Oil Change", "Brake Service", "Engine Diagnostics", "Transmission Service",
  "AC / HVAC Service", "Tire Service", "Wheel Alignment & Balancing", "Battery / Electrical",
  "Scheduled Maintenance", "Pre-Purchase Inspection", "Body & Paint Work", "Other (specify)",
];
const APPT_DURATIONS = [30, 45, 60, 90, 120, 180, 240];

function refOf(item, prefix) {
  const seq = String(item?.sequence_number ?? "").match(/\d+/);
  if (seq) return `${prefix}-${String(seq[0]).padStart(3, "0")}`;
  const idm = String(item?._id || item?.id || "").match(/(\d+)/);
  return idm ? `${prefix}-${String(idm[1]).padStart(3, "0")}` : "—";
}

function PrioBadge({ priority }) {
  const tone = { Low: "slate", Medium: "sky", High: "amber", Urgent: "red" }[priority] || "slate";
  return (
    <span className={`tag tag-${tone}`}>
      <span className={`prio-dot prio-${(priority || "medium").toLowerCase()}`} style={{ marginRight: 5 }} />
      {priority || "Medium"}
    </span>
  );
}

export function AppointmentsPage({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("list"); // list | calendar
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [clients, setClients] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [prioFilter, setPrioFilter] = useState("");
  const [techFilter, setTechFilter] = useState("");
  const [dateMode, setDateMode] = useState("all");
  const [search, setSearch] = useState("");
  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const canEdit = hasAtLeast(user, "appointment", "edit");
  const canAdmin = hasAtLeast(user, "appointment", "admin");

  const emptyForm = () => ({
    client: "", fleet: "", service: "", serviceCustom: "",
    date: new Date().toISOString().slice(0, 10), time: "", durationMinutes: 60,
    technician: "", priority: "Medium", status: "New", problem: "", notes: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/appointments"), api.get("/clients"), api.get("/fleet"), api.get("/employees")])
      .then(([aRes, cRes, fRes, eRes]) => {
        setItems(Array.isArray(aRes.data) ? aRes.data : unwrapList(aRes.data, ["items", "data"]));
        setClients(unwrapList(cRes.data, ["clients", "items"]));
        setFleet(Array.isArray(fRes.data) ? fRes.data : unwrapList(fRes.data, ["fleet", "fleets", "items"]));
        setEmployees(Array.isArray(eRes.data) ? eRes.data : unwrapList(eRes.data, ["employees", "items"]));
      })
      .catch(() => notify.error("Could not load appointments."))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  /* ---------- lookup maps for resolving stored ids ---------- */
  const clientMap = useMemo(() => {
    const m = {};
    clients.forEach((c) => { m[getId(c)] = c; });
    return m;
  }, [clients]);
  const fleetMap = useMemo(() => {
    const m = {};
    fleet.forEach((v) => { m[getId(v)] = v; });
    return m;
  }, [fleet]);
  const empMap = useMemo(() => {
    const m = {};
    employees.forEach((e) => { m[getId(e)] = e; });
    return m;
  }, [employees]);

  const clientNameOf = (a) => {
    const c = clientMap[getId(a.client)];
    return c?.name || a.clientName || a.client?.name || "—";
  };
  const vehicleOf = (a) => {
    const v = fleetMap[getId(a.fleet)];
    if (v) return `${v.registrationNumber || v.plate || ""} ${[v.make || v.manufacturer, v.model].filter(Boolean).join(" ")}`.trim() || "—";
    if (typeof a.fleet === "string" && fleetMap[a.fleet]) return `${fleetMap[a.fleet].registrationNumber || ""} ${fleetMap[a.fleet].make || ""} ${fleetMap[a.fleet].model || ""}`.trim();
    return a.vehicleName || "—";
  };
  const techNameOf = (a) => {
    const t = a.technician;
    if (!t || (typeof t === "object" && !Object.keys(t).length)) return "Unassigned";
    const e = empMap[getId(t)];
    return e?.name || (typeof t === "string" ? t : t?.name) || "Unassigned";
  };

  /* ---------- stats ---------- */
  const stats = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const s = { total: items.length, today: 0, scheduled: 0, inShop: 0, completed: 0, cancelled: 0 };
    items.forEach((a) => {
      const st = (a.status || "").toLowerCase();
      if (a.scheduledAt) {
        const d = new Date(a.scheduledAt); d.setHours(0, 0, 0, 0);
        if (d.getTime() === today.getTime()) s.today++;
      }
      if (["new", "scheduled", "confirmed"].includes(st)) s.scheduled++;
      else if (["checked in", "in progress"].includes(st)) s.inShop++;
      else if (st === "completed") s.completed++;
      else if (["cancelled", "no show"].includes(st)) s.cancelled++;
    });
    return s;
  }, [items]);

  /* ---------- form ---------- */
  const openCreate = (prefillDate = "", prefillClient = "", prefillFleet = "", prefillService = "") => {
    setEditingId(null);
    const f = emptyForm();
    if (prefillDate) f.date = prefillDate;
    if (prefillClient) f.client = prefillClient;
    if (prefillFleet) f.fleet = prefillFleet;
    if (prefillService) {
      if (APPT_SERVICES.includes(prefillService)) f.service = prefillService;
      else { f.service = "Other (specify)"; f.serviceCustom = prefillService; }
    }
    setForm(f);
    setError("");
    setShowForm(true);
  };

  /* Deep-link support: /appointments?action=add&client=..&fleet=..&service=..
     (used by Reminders "Book appointment" and dashboard quick actions) */
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("action") === "add") {
      openCreate(
        searchParams.get("date") || "",
        searchParams.get("client") || "",
        searchParams.get("fleet") || "",
        searchParams.get("service") || ""
      );
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEdit = (a) => {
    setEditingId(getId(a));
    const dt = a.scheduledAt ? new Date(a.scheduledAt) : null;
    setForm({
      client: getId(a.client) || "",
      fleet: getId(a.fleet) || "",
      service: APPT_SERVICES.includes(a.service) ? a.service : (a.service ? "Other (specify)" : ""),
      serviceCustom: APPT_SERVICES.includes(a.service) ? "" : (a.service || ""),
      date: dt && !Number.isNaN(dt.getTime()) ? dt.toISOString().slice(0, 10) : "",
      time: dt && !Number.isNaN(dt.getTime()) ? dt.toTimeString().slice(0, 5) : "",
      durationMinutes: a.durationMinutes || 60,
      technician: getId(a.technician) || "",
      priority: APPT_PRIORITIES.includes(a.priority) ? a.priority : "Medium",
      status: APPT_STATUSES.includes(a.status) ? a.status : "New",
      problem: a.problem || a.problemDescription || "",
      notes: a.notes || "",
    });
    setError("");
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.client) { setError("Please select a client."); return; }
    if (!form.fleet) { setError("Please select a vehicle."); return; }
    if (!form.date || !form.time) { setError("Please set the appointment date and time."); return; }
    const service = form.service === "Other (specify)" ? (form.serviceCustom || "").trim() : form.service;
    if (!service) { setError(form.service === "Other (specify)" ? "Please describe the custom service." : "Please choose a service type."); return; }
    setSaving(true);
    try {
      const clientObj = clientMap[form.client];
      const vehObj = fleetMap[form.fleet];
      const scheduledAt = new Date(`${form.date}T${form.time}`).toISOString();
      const payload = {
        client: form.client,
        clientName: clientObj?.name || "",
        fleet: form.fleet,
        vehicleName: vehObj ? `${vehObj.registrationNumber || ""} (${[vehObj.make || vehObj.manufacturer, vehObj.model].filter(Boolean).join(" ")})`.trim() : "",
        service,
        scheduledAt,
        durationMinutes: Number(form.durationMinutes) || 60,
        technician: form.technician || null,
        priority: form.priority || "Medium",
        status: form.status || "New",
        problem: form.problem.trim(),
        notes: form.notes,
      };
      if (editingId) {
        await api.put(`/appointments/${editingId}`, payload);
        notify.success("Appointment updated");
      } else {
        await api.post("/appointments", { ...payload, sequence_number: `APT-${String(items.length + 1).padStart(3, "0")}` });
        notify.success("Appointment created");
      }
      setShowForm(false);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const setStatus = async (id, status) => {
    setBusyId(id);
    try {
      await api.put(`/appointments/${id}`, { status });
      notify.success(`Marked as ${status}`);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const remove = async (a) => {
    const ok = await confirmAction({
      title: `Delete appointment ${refOf(a, "APT")}?`,
      message: "This appointment will be permanently removed from the schedule.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    setBusyId(getId(a));
    try {
      await api.delete(`/appointments/${getId(a)}`);
      notify.success("Appointment deleted");
      if (viewing && getId(viewing) === getId(a)) setViewing(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const filteredFleet = form?.client
    ? fleet.filter((v) => String(getId(v.client) || v.clientId || v.client_id) === String(form.client))
    : [];

  /* ---------- filtering ---------- */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter && String(a.status || "").toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (prioFilter && (a.priority || "Medium") !== prioFilter) return false;
      if (techFilter) {
        const tid = getId(a.technician);
        if (String(tid) !== techFilter) return false;
      }
      if (q) {
        const hay = [
          refOf(a, "APT"), a.service, a.problem, a.notes, clientNameOf(a), vehicleOf(a), techNameOf(a),
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateMode !== "all" && a.scheduledAt) {
        const d = new Date(a.scheduledAt);
        const now = new Date();
        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (dateMode === "today") {
          if (d < startToday || d >= new Date(startToday.getTime() + 86400000)) return false;
        } else if (dateMode === "week") {
          const day = startToday.getDay();
          const mon = new Date(startToday); mon.setDate(mon.getDate() + (day === 0 ? -6 : 1 - day));
          const sun = new Date(mon); sun.setDate(sun.getDate() + 7);
          if (d < mon || d >= sun) return false;
        } else if (dateMode === "next_week") {
          const day = startToday.getDay();
          const mon = new Date(startToday); mon.setDate(mon.getDate() + (day === 0 ? -6 : 1 - day) + 7);
          const sun = new Date(mon); sun.setDate(sun.getDate() + 7);
          if (d < mon || d >= sun) return false;
        }
      }
      return true;
    });
  }, [items, statusFilter, prioFilter, techFilter, search, dateMode, clientMap, fleetMap, empMap]);

  const table = useTableState(filtered, {
    accessors: {
      ref: (a) => a.sequence_number || getId(a),
      client: (a) => clientNameOf(a),
      service: (a) => a.service,
      scheduledAt: (a) => a.scheduledAt,
      technician: (a) => techNameOf(a),
      priority: (a) => APPT_PRIORITIES.indexOf(a.priority || "Medium"),
    },
    resetKey: `${search}|${statusFilter}|${prioFilter}|${techFilter}|${dateMode}`,
  });

  const filtersActive = Boolean(search || statusFilter || prioFilter || techFilter || dateMode !== "all");

  /* ---------- calendar ---------- */
  const byDay = useMemo(() => {
    const map = {};
    filtered.forEach((a) => {
      if (!a.scheduledAt) return;
      const d = new Date(a.scheduledAt);
      if (Number.isNaN(d.getTime())) return;
      const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      (map[k] = map[k] || []).push(a);
    });
    return map;
  }, [filtered]);

  const calDays = useMemo(() => {
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const first = new Date(y, m, 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));
    return cells;
  }, [calMonth]);

  const fmtWhen = (a) => {
    if (!a.scheduledAt) return { date: "—", time: "" };
    const d = new Date(a.scheduledAt);
    if (Number.isNaN(d.getTime())) return { date: "—", time: "" };
    return {
      date: d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }),
      time: `${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}${a.durationMinutes ? ` · ${a.durationMinutes} min` : ""}`,
    };
  };

  const exportCsv = () => {
    downloadCsv("appointments.csv", filtered.map((a) => ({
      ref: refOf(a, "APT"), customer: clientNameOf(a), vehicle: vehicleOf(a),
      service: a.service, priority: a.priority || "Medium", status: a.status || "New",
      date: fmtWhen(a).date, time: fmtWhen(a).time,
      technician: techNameOf(a), problem: a.problem || a.notes || "",
    })));
  };

  const quickActionFor = (a) => {
    const st = a.status;
    if (st === "New" || st === "Pending" || st === "Scheduled") return { label: "Confirm", status: "Confirmed" };
    if (st === "Confirmed") return { label: "Check in", status: "Checked In" };
    if (st === "Checked In") return { label: "Start", status: "In Progress" };
    if (st === "In Progress") return { label: "Complete", status: "Completed" };
    return null;
  };

  const todayKey = `${new Date().getFullYear()}-${new Date().getMonth()}-${new Date().getDate()}`;

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Appointments</h2>
          <p className="muted">Book service visits, assign technicians and track every car from arrival to handover</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="secondary-btn" onClick={exportCsv}><Download size={16} /> Export CSV</button>
          <button type="button" className={`secondary-btn ${view === "list" ? "active" : ""}`} onClick={() => setView("list")}><List size={16} /> List</button>
          <button type="button" className={`secondary-btn ${view === "calendar" ? "active" : ""}`} onClick={() => setView("calendar")}><CalendarDays size={16} /> Calendar</button>
          {canEdit && (
            <button type="button" className="primary-btn" onClick={() => openCreate()}><Plus size={16} /> Add New Appointment</button>
          )}
        </div>
      </section>

      <div className="metrics-row">
        <div className={`metric-card metric-card--blue${dateMode === "today" ? " metric-card--active" : ""}${canEdit ? " metric-card--clickable" : ""}`}
          onClick={() => canEdit && setDateMode(dateMode === "today" ? "all" : "today")} role={canEdit ? "button" : undefined} tabIndex={canEdit ? 0 : undefined}>
          <div className="metric-value">{stats.today}</div>
          <div className="metric-label">Today</div>
          <div className="metric-note muted">{dateMode === "today" ? "Showing today only — click to clear" : "Click to show today's schedule"}</div>
        </div>
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{stats.scheduled}</div>
          <div className="metric-label">Upcoming</div>
          <div className="metric-note muted">New, scheduled & confirmed</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{stats.inShop}</div>
          <div className="metric-label">In Workshop</div>
          <div className="metric-note muted">Checked in / in progress</div>
        </div>
        <div className="metric-card metric-card--success">
          <div className="metric-value">{stats.completed}</div>
          <div className="metric-label">Completed</div>
          <div className="metric-note muted">Finished services</div>
        </div>
        <div className="metric-card">
          <div className="metric-value">{stats.cancelled}</div>
          <div className="metric-label">Cancelled</div>
          <div className="metric-note muted">Cancelled & no-shows</div>
        </div>
      </div>

      <div className="filters-panel" style={{ marginBottom: 16 }}>
        <div className="filters-row">
          <label className="field">
            <span>Search</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ref, customer, plate, service, technician…" />
          </label>
          <label className="field">
            <span>Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {APPT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Priority</span>
            <select value={prioFilter} onChange={(e) => setPrioFilter(e.target.value)}>
              <option value="">All priorities</option>
              {APPT_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Technician</span>
            <select value={techFilter} onChange={(e) => setTechFilter(e.target.value)}>
              <option value="">All technicians</option>
              {employees.map((e) => <option key={getId(e)} value={getId(e)}>{e.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>When</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="next_week">Next week</option>
            </select>
          </label>
          {filtersActive && (
            <button type="button" className="secondary-btn sm" style={{ alignSelf: "flex-end" }}
              onClick={() => { setSearch(""); setStatusFilter(""); setPrioFilter(""); setTechFilter(""); setDateMode("all"); }}>
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ------------- COMPLETE APPOINTMENT FORM ------------- */}
      {showForm && form && (
        <Modal
          title={editingId ? `Edit appointment ${refOf({ _id: editingId, sequence_number: items.find((x) => getId(x) === editingId)?.sequence_number }, "APT")}` : "New Appointment"}
          subtitle="Book a customer visit — client, vehicle, schedule, service and assigned technician"
          onClose={() => { setShowForm(false); setEditingId(null); }}
          size="lg"
        >
          <form onSubmit={submit} className="form-grid" style={{ paddingBottom: 16 }}>
            {error && <div className="alert error">{error}</div>}

            <label className="field">
              <span>Client <em>*</em></span>
              <select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value, fleet: "" })}>
                <option value="">Select client</option>
                {clients.map((c) => <option key={getId(c)} value={getId(c)}>{c.name}{c.phone ? ` — ${c.phone}` : ""}</option>)}
              </select>
            </label>

            <label className="field">
              <span>Vehicle <em>*</em></span>
              <select required value={form.fleet} onChange={(e) => setForm({ ...form, fleet: e.target.value })} disabled={!form.client}>
                <option value="">{form.client ? "Select vehicle" : "Select client first"}</option>
                {filteredFleet.map((v) => (
                  <option key={getId(v)} value={getId(v)}>
                    {[v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ")}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Date <em>*</em></span>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>

            <label className="field">
              <span>Time <em>*</em></span>
              <input type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </label>

            <label className="field">
              <span>Service Type <em>*</em></span>
              <select required value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>
                <option value="">Select service type</option>
                {APPT_SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>

            {form.service === "Other (specify)" && (
              <label className="field">
                <span>Custom service <em>*</em></span>
                <input required value={form.serviceCustom} onChange={(e) => setForm({ ...form, serviceCustom: e.target.value })} placeholder="e.g. Suspension bushings replacement" />
              </label>
            )}

            <label className="field">
              <span>Technician</span>
              <select value={form.technician} onChange={(e) => setForm({ ...form, technician: e.target.value })}>
                <option value="">Unassigned</option>
                {employees.filter((e) => e.status !== "inactive").map((e) => (
                  <option key={getId(e)} value={getId(e)}>{e.name}{e.designation ? ` — ${e.designation}` : ""}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Priority</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {APPT_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>

            <label className="field">
              <span>Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {APPT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>

            <label className="field">
              <span>Duration</span>
              <select value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}>
                {APPT_DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
              </select>
            </label>

            <label className="field full">
              <span>Problem Description <em>*</em></span>
              <textarea required rows={3} value={form.problem} onChange={(e) => setForm({ ...form, problem: e.target.value })}
                placeholder="Describe the customer's complaint or the work requested, e.g. squealing noise when braking, check engine light on…" />
            </label>

            <label className="field full">
              <span>Internal notes</span>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Loaner car needed, customer waits on site, parts to pre-pick…" />
            </label>

            <div className="form-actions full">
              <button type="button" className="secondary-btn" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? "Saving…" : editingId ? "Save changes" : "Create appointment"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {view === "calendar" ? (
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <button type="button" className="secondary-btn sm" onClick={() => setCalMonth((d) => { const n = new Date(d); n.setMonth(n.getMonth() - 1); return n; })}><ChevronLeft size={16} /></button>
            <strong>{calMonth.toLocaleString(undefined, { month: "long", year: "numeric" })}</strong>
            <button type="button" className="secondary-btn sm" onClick={() => setCalMonth((d) => { const n = new Date(d); n.setMonth(n.getMonth() + 1); return n; })}><ChevronRight size={16} /></button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 }}>
            {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => <div key={d} className="muted" style={{ textAlign: "center", fontSize: 12, padding: 4 }}>{d}</div>)}
            {calDays.map((day, i) => {
              if (!day) return <div key={i} className="appt-cal-cell cal-empty" />;
              const k = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
              const dayAppts = (byDay[k] || []).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
              const isToday = k === todayKey;
              return (
                <div key={i} className={`appt-cal-cell${isToday ? " cal-today" : ""}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 12, fontWeight: isToday ? 800 : 600 }}>{day.getDate()}</span>
                    {canEdit && (
                      <button type="button" className="cal-day-add" title="Add appointment on this day"
                        onClick={() => {
                          const pref = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
                          openCreate(pref);
                        }}>
                        <Plus size={12} />
                      </button>
                    )}
                  </div>
                  {dayAppts.slice(0, 3).map((a) => {
                    const st = (a.status || "").toLowerCase();
                    return (
                      <div key={getId(a)}
                        className={`appt-cal-event prio-${(a.priority || "medium").toLowerCase()}${st === "completed" ? " ev-done" : ""}${st === "cancelled" || st === "no show" ? " ev-cancelled" : ""}`}
                        title={`${fmtWhen(a).time} — ${clientNameOf(a)} — ${a.service}`}
                        onClick={() => setViewing(a)}>
                        {new Date(a.scheduledAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} {clientNameOf(a) !== "—" ? clientNameOf(a) : a.service}
                      </div>
                    );
                  })}
                  {dayAppts.length > 3 && (
                    <span style={{ fontSize: 10, color: "var(--muted)" }}>+{dayAppts.length - 3} more</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="card">
          {loading ? <SkeletonTable rows={5} cols={9} /> : filtered.length === 0 ? (
            <EmptyState
              title={items.length ? "No appointments match your filters" : "No appointments yet"}
              description={items.length ? "Try different search terms or clear the filters." : "Book your first service visit — click Add New Appointment."}
              action={canEdit && !items.length ? <button type="button" className="secondary-btn" onClick={() => openCreate()}><Plus size={16} /> Add New Appointment</button> : null}
            />
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortTh label="Ref" field="ref" sort={table.sort} onSort={table.toggleSort} />
                      <SortTh label="Customer" field="client" sort={table.sort} onSort={table.toggleSort} />
                      <th>Vehicle</th>
                      <SortTh label="Service" field="service" sort={table.sort} onSort={table.toggleSort} />
                      <SortTh label="When" field="scheduledAt" sort={table.sort} onSort={table.toggleSort} />
                      <SortTh label="Technician" field="technician" sort={table.sort} onSort={table.toggleSort} />
                      <SortTh label="Priority" field="priority" sort={table.sort} onSort={table.toggleSort} />
                      <th>Status</th>
                      {canEdit && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((a) => {
                      const when = fmtWhen(a);
                      const qa = quickActionFor(a);
                      return (
                        <tr key={getId(a)} style={{ cursor: "pointer" }} onClick={() => setViewing(a)}>
                          <td style={{ fontWeight: 600 }}>{refOf(a, "APT")}</td>
                          <td>
                            <div className="cell-main">{clientNameOf(a)}</div>
                            <div className="cell-sub">{clientMap[getId(a.client)]?.phone || ""}</div>
                          </td>
                          <td>{vehicleOf(a)}</td>
                          <td>
                            <div className="cell-main">{a.service}</div>
                            {(a.problem || a.notes) && <div className="cell-sub" title={a.problem || a.notes}>{a.problem || a.notes}</div>}
                          </td>
                          <td>
                            <div className="apt-when">
                              <span className="apt-date">{when.date}</span>
                              <span className="apt-time">{when.time}</span>
                            </div>
                          </td>
                          <td>{techNameOf(a)}</td>
                          <td><PrioBadge priority={a.priority} /></td>
                          <td><StatusBadge status={a.status} /></td>
                          {canEdit && (
                            <td onClick={(e) => e.stopPropagation()}>
                              <div className="flex gap-1 flex-wrap" style={{ alignItems: "center" }}>
                                {qa && (
                                  <button type="button" className="secondary-btn sm" disabled={busyId === getId(a)}
                                    onClick={() => setStatus(getId(a), qa.status)}>{qa.label}</button>
                                )}
                                <button type="button" className="action-btn view" title="View details" onClick={() => setViewing(a)}><Eye size={15} /></button>
                                <button type="button" className="action-btn edit" title="Edit" onClick={() => openEdit(a)}><Pencil size={15} /></button>
                                {canAdmin && (
                                  <button type="button" className="action-btn delete" title="Delete" disabled={busyId === getId(a)} onClick={() => remove(a)}><Trash2 size={15} /></button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager total={table.total} page={table.page} pageSize={table.pageSize} pageCount={table.pageCount} onPage={table.setPage} onPageSize={table.setPageSize} noun="appointments" />
            </>
          )}
        </div>
      )}

      {/* ------------- APPOINTMENT DETAILS ------------- */}
      {viewing && (
        <Modal
          title={`Appointment ${refOf(viewing, "APT")}`}
          subtitle="Full booking details"
          onClose={() => setViewing(null)}
          size="lg"
        >
          <div style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              <StatusBadge status={viewing.status} />
              <PrioBadge priority={viewing.priority} />
              <span className="tag tag-slate">{viewing.durationMinutes || 60} min</span>
            </div>
            <div className="detail-grid">
              <div className="detail-item"><span className="detail-label">Client</span><span className="detail-value">{clientNameOf(viewing)}</span></div>
              <div className="detail-item"><span className="detail-label">Phone</span><span className="detail-value">{clientMap[getId(viewing.client)]?.phone || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Vehicle</span><span className="detail-value">{vehicleOf(viewing)}</span></div>
              <div className="detail-item"><span className="detail-label">Service Type</span><span className="detail-value">{viewing.service || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Date</span><span className="detail-value">{fmtWhen(viewing).date}</span></div>
              <div className="detail-item"><span className="detail-label">Time</span><span className="detail-value">{fmtWhen(viewing).time || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Technician</span><span className="detail-value">{techNameOf(viewing)}</span></div>
              <div className="detail-item"><span className="detail-label">Created</span><span className="detail-value">{viewing.createdAt ? new Date(viewing.createdAt).toLocaleString() : "—"}</span></div>
            </div>
            <div className="detail-section">
              <h4><AlertCircle size={15} /> Problem description</h4>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>
                {viewing.problem || viewing.problemDescription || viewing.notes || "No description recorded."}
              </p>
            </div>
            {viewing.notes && viewing.problem && (
              <div className="detail-section">
                <h4><ClipboardList size={15} /> Internal notes</h4>
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{viewing.notes}</p>
              </div>
            )}
          </div>
          <div className="modal-actions">
            {canEdit && quickActionFor(viewing) && (
              <button type="button" className="secondary-btn" disabled={busyId === getId(viewing)}
                onClick={() => { setStatus(getId(viewing), quickActionFor(viewing).status); setViewing(null); }}>
                {quickActionFor(viewing).label}
              </button>
            )}
            {canEdit && (
              <button type="button" className="secondary-btn" onClick={() => { const v = viewing; setViewing(null); openEdit(v); }}>
                <Pencil size={15} /> Edit
              </button>
            )}
            <button type="button" className="primary-btn" onClick={() => setViewing(null)}>Close</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ===================== INSPECTIONS ===================== */
const INSP_CATALOG = [
  { category: "Engine & Fluids", items: ["Engine oil level & condition", "Oil leaks", "Coolant level & condition", "Brake fluid level & condition", "Transmission fluid", "Power steering fluid", "Air filter", "Cabin filter", "Drive belts & hoses"] },
  { category: "Brakes, Steering & Suspension", items: ["Front brake pads", "Rear brake pads", "Brake discs / drums", "Parking brake", "Brake lines & hoses", "Steering linkage & rack", "Shock absorbers / struts", "CV joints & boots"] },
  { category: "Tires & Wheels", items: ["Front tires tread & pressure", "Rear tires tread & pressure", "Tire age & sidewall condition", "Spare tire & jack", "Wheel bearings", "Wheel alignment"] },
  { category: "Electrical & Battery", items: ["Battery health & terminals", "Alternator charging output", "Starter motor", "Horn", "Wiper blades & washer", "Power windows & locks", "Dashboard warning lights"] },
  { category: "Lights & Visibility", items: ["Headlights (low / high beam)", "Brake lights", "Turn signals", "Fog lights", "Interior lights", "Windshield glass & mirrors"] },
  { category: "Undercarriage & Exhaust", items: ["Exhaust pipes & muffler", "Exhaust mounts & hangers", "Fuel lines & tank", "Driveshaft / axles", "Frame & underbody rust"] },
  { category: "Safety & Body", items: ["Seatbelts", "Airbag indicator", "Body panels & paint damage", "Bumpers & trim", "License plates & lighting", "Safety triangle / first-aid kit"] },
];

const INSP_STATUS_OPTIONS = [
  { value: "pass", label: "Pass" },
  { value: "attention", label: "Attention" },
  { value: "fail", label: "Fail" },
  { value: "na", label: "N/A" },
];

function makeBlankChecklist() {
  return INSP_CATALOG.flatMap((g) => g.items.map((label) => ({ label, category: g.category, status: "", notes: "" })));
}

function normalizeInspStatus(s) {
  const v = String(s || "").toLowerCase().trim();
  if (["green", "pass", "ok", "good"].includes(v)) return "pass";
  if (["yellow", "attention", "needs attention", "warning"].includes(v)) return "attention";
  if (["red", "fail", "failed"].includes(v)) return "fail";
  if (["na", "n/a", "-"].includes(v)) return "na";
  return ["pass", "attention", "fail", "na"].includes(v) ? v : "";
}

function normalizeInspectionChecklist(raw) {
  const src = Array.isArray(raw?.checklist) && raw.checklist.length
    ? raw.checklist
    : (Array.isArray(raw?.items) ? raw.items : []);
  return src.map((c) => ({
    label: c.label || c.name || "Item",
    category: c.category || "General",
    status: normalizeInspStatus(c.status),
    notes: c.notes || "",
  }));
}

function computeOverall(checklist) {
  const assessed = (checklist || []).filter((c) => ["pass", "attention", "fail"].includes(c.status));
  if (assessed.some((c) => c.status === "fail")) return "fail";
  if (assessed.some((c) => c.status === "attention")) return "attention";
  if (assessed.length && assessed.every((c) => c.status === "pass")) return "pass";
  return "pending";
}

function inspCounts(checklist) {
  const counts = { pass: 0, attention: 0, fail: 0, na: 0, blank: 0 };
  (checklist || []).forEach((c) => { counts[c.status || "blank"] = (counts[c.status || "blank"] || 0) + 1; });
  return counts;
}

/* =========================================================
   INSPECTION → ESTIMATE → WORK ORDER WORKFLOW
   Maps failed / attention checklist items to priced service
   and part lines. Prices are workshop estimates the service
   advisor can adjust before sending to the customer.
========================================================= */

const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;

const ISSUE_PRICING = {
  /* Engine & Fluids */
  "engine oil level & condition": { service: "Engine oil & filter change", servicePrice: 89, parts: [{ description: "Full synthetic motor oil 5W-30 (5 QT)", unitPrice: 49.99 }, { description: "Oil filter (OEM)", unitPrice: 12.5 }] },
  "oil leaks": { service: "Diagnose & repair oil leak (gasket / seal)", servicePrice: 180, parts: [{ description: "Valve cover gasket set", unitPrice: 38 }] },
  "coolant level & condition": { service: "Cooling system flush & refill", servicePrice: 110, parts: [{ description: "OEM coolant (2 gal)", unitPrice: 32 }] },
  "brake fluid level & condition": { service: "Brake fluid flush & bleed", servicePrice: 95, parts: [{ description: "DOT 4 brake fluid (1 L)", unitPrice: 14 }] },
  "transmission fluid": { service: "Transmission fluid & filter service", servicePrice: 160, parts: [{ description: "ATF fluid (4 QT)", unitPrice: 48 }] },
  "power steering fluid": { service: "Power steering fluid exchange", servicePrice: 85, parts: [{ description: "Power steering fluid (1 QT)", unitPrice: 12 }] },
  "air filter": { service: "Engine air filter replacement", servicePrice: 25, parts: [{ description: "Engine air filter (OEM)", unitPrice: 22 }] },
  "cabin filter": { service: "Cabin air filter replacement", servicePrice: 25, parts: [{ description: "Cabin air filter (activated charcoal)", unitPrice: 24 }] },
  "drive belts & hoses": { service: "Serpentine belt replacement & hose inspection", servicePrice: 95, parts: [{ description: "Serpentine belt", unitPrice: 35 }] },
  /* Brakes, Steering & Suspension */
  "front brake pads": { service: "Front brake pads replacement", servicePrice: 120, parts: [{ description: "Ceramic brake pads (front set)", unitPrice: 85 }] },
  "rear brake pads": { service: "Rear brake pads replacement", servicePrice: 110, parts: [{ description: "Ceramic brake pads (rear set)", unitPrice: 75 }] },
  "brake discs / drums": { service: "Brake disc / drum replacement", servicePrice: 140, parts: [{ description: "Vented brake rotor (each)", unitPrice: 110 }] },
  "parking brake": { service: "Parking brake adjustment & repair", servicePrice: 90 },
  "brake lines & hoses": { service: "Brake line / hose replacement & system bleed", servicePrice: 150, parts: [{ description: "Brake hose (per side)", unitPrice: 28 }] },
  "steering linkage & rack": { service: "Steering linkage inspection & repair", servicePrice: 160, parts: [{ description: "Tie rod end", unitPrice: 45 }] },
  "shock absorbers / struts": { service: "Shock / strut replacement", servicePrice: 150, parts: [{ description: "Gas shock absorber (each)", unitPrice: 95 }] },
  "cv joints & boots": { service: "CV joint / boot replacement", servicePrice: 185, parts: [{ description: "CV axle assembly", unitPrice: 120 }] },
  /* Tires & Wheels */
  "front tires tread & pressure": { service: "Front tire replacement, mount & balance", servicePrice: 60, parts: [{ description: "All-season tire (each)", unitPrice: 125 }] },
  "rear tires tread & pressure": { service: "Rear tire replacement, mount & balance", servicePrice: 60, parts: [{ description: "All-season tire (each)", unitPrice: 125 }] },
  "tire age & sidewall condition": { service: "Tire replacement & road-force balance", servicePrice: 60, parts: [{ description: "Tire (each)", unitPrice: 125 }] },
  "spare tire & jack": { service: "Spare tire / jack kit service", servicePrice: 40, parts: [{ description: "Compact spare tire", unitPrice: 110 }] },
  "wheel bearings": { service: "Wheel bearing replacement", servicePrice: 170, parts: [{ description: "Wheel bearing & hub assembly", unitPrice: 105 }] },
  "wheel alignment": { service: "4-wheel laser alignment", servicePrice: 99 },
  /* Electrical & Battery */
  "battery health & terminals": { service: "Battery replacement & terminal service", servicePrice: 35, parts: [{ description: "AGM battery 70Ah", unitPrice: 165 }] },
  "alternator charging output": { service: "Alternator replacement", servicePrice: 195, parts: [{ description: "Alternator (OEM remanufactured)", unitPrice: 285 }] },
  "starter motor": { service: "Starter motor replacement", servicePrice: 160, parts: [{ description: "Starter motor (remanufactured)", unitPrice: 195 }] },
  "horn": { service: "Horn diagnosis & repair", servicePrice: 55, parts: [{ description: "Horn assembly", unitPrice: 35 }] },
  "wiper blades & washer": { service: "Wiper blade replacement & washer system check", servicePrice: 20, parts: [{ description: "Wiper blade pair", unitPrice: 32 }] },
  "power windows & locks": { service: "Power window / lock actuator repair", servicePrice: 130, parts: [{ description: "Door lock actuator", unitPrice: 68 }] },
  "dashboard warning lights": { service: "Full system diagnostic scan & fault clearing", servicePrice: 110 },
  /* Lights & Visibility */
  "headlights (low / high beam)": { service: "Headlight bulb replacement & beam aim", servicePrice: 30, parts: [{ description: "Headlight bulb (pair)", unitPrice: 40 }] },
  "brake lights": { service: "Brake light bulb replacement", servicePrice: 25, parts: [{ description: "Brake light bulb", unitPrice: 12 }] },
  "turn signals": { service: "Turn signal bulb / relay replacement", servicePrice: 30, parts: [{ description: "Turn signal bulb", unitPrice: 12 }] },
  "fog lights": { service: "Fog light repair", servicePrice: 45, parts: [{ description: "Fog light assembly", unitPrice: 75 }] },
  "interior lights": { service: "Interior light bulb replacement", servicePrice: 25, parts: [{ description: "Interior bulb kit", unitPrice: 15 }] },
  "windshield glass & mirrors": { service: "Windshield / mirror glass replacement", servicePrice: 120, parts: [{ description: "Mirror glass (per side)", unitPrice: 55 }] },
  /* Undercarriage & Exhaust */
  "exhaust pipes & muffler": { service: "Exhaust / muffler replacement", servicePrice: 150, parts: [{ description: "Muffler assembly", unitPrice: 185 }] },
  "exhaust mounts & hangers": { service: "Exhaust mount & hanger replacement", servicePrice: 70, parts: [{ description: "Rubber exhaust hanger kit", unitPrice: 22 }] },
  "fuel lines & tank": { service: "Fuel line / tank inspection & repair", servicePrice: 190, parts: [{ description: "Fuel line section", unitPrice: 40 }] },
  "driveshaft / axles": { service: "Driveshaft / axle service", servicePrice: 200, parts: [{ description: "Axle assembly", unitPrice: 175 }] },
  "frame & underbody rust": { service: "Underbody rust treatment & underseal", servicePrice: 220, parts: [{ description: "Rust converter & underseal kit", unitPrice: 65 }] },
  /* Safety & Body */
  "seatbelts": { service: "Seatbelt retractor repair", servicePrice: 110, parts: [{ description: "Seatbelt assembly (per seat)", unitPrice: 95 }] },
  "airbag indicator": { service: "SRS airbag system diagnostics", servicePrice: 120 },
  "body panels & paint damage": { service: "Body panel repair & paint refinishing", servicePrice: 240 },
  "bumpers & trim": { service: "Bumper / trim repair", servicePrice: 160 },
  "license plates & lighting": { service: "License plate light replacement", servicePrice: 20, parts: [{ description: "License plate lamp", unitPrice: 10 }] },
  "safety triangle / first-aid kit": { service: "Safety equipment restock", servicePrice: 15, parts: [{ description: "Warning triangle & first-aid kit", unitPrice: 35 }] },
};

const DEFAULT_ISSUE_PRICE = { servicePrice: 95 };

/** Build estimate lines from failed / attention checklist items. */
function issueLinesFromChecklist(checklist) {
  const lines = [];
  (checklist || []).forEach((c) => {
    if (c.status !== "fail" && c.status !== "attention") return;
    const key = String(c.label || "").toLowerCase().trim();
    const hit = ISSUE_PRICING[key] || DEFAULT_ISSUE_PRICE;
    const prefix = c.status === "fail" ? "Required" : "Recommended";
    lines.push({
      description: `${prefix}: ${hit.service || `Corrective service — ${c.label}`}${c.notes ? ` (${c.notes})` : ""}`,
      quantity: 1,
      unitPrice: round2(hit.servicePrice),
      kind: "service",
      sourceItem: c.label,
      severity: c.status,
    });
    (hit.parts || []).forEach((p) => {
      lines.push({
        description: p.description,
        quantity: 1,
        unitPrice: round2(p.unitPrice),
        kind: "part",
        sourceItem: c.label,
        severity: c.status,
      });
    });
  });
  return lines;
}

function estimateTotals(lines, taxPercent = 0, discountPercent = 0) {
  const subtotal = round2((lines || []).reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unitPrice || 0), 0));
  const discountAmount = round2(subtotal * (Number(discountPercent) || 0) / 100);
  const taxAmount = round2((subtotal - discountAmount) * (Number(taxPercent) || 0) / 100);
  return { subtotal, discountAmount, taxAmount, total: round2(subtotal - discountAmount + taxAmount) };
}

/** Normalize any estimate record (legacy seed or new) to common line/totals shape. */
function estimateView(e) {
  const rawLines = Array.isArray(e?.lines) && e.lines.length
    ? e.lines
    : (Array.isArray(e?.items) ? e.items.map((i) => ({ description: i.description || i.name, quantity: i.quantity ?? 1, unitPrice: i.unitPrice ?? i.price ?? 0, kind: i.kind || "part" })) : []);
  const lines = rawLines.map((l) => ({ ...l, quantity: Number(l.quantity) || 1, unitPrice: Number(l.unitPrice) || 0 }));
  const totals = estimateTotals(lines, e.taxPercent, e.discountPercent);
  return {
    lines,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    taxAmount: totals.taxAmount,
    total: Number(e.total) > 0 ? Number(e.total) : totals.total,
  };
}

/** Unified status tag for estimates & work orders across the workflow. */
function FlowStatusTag({ status }) {
  const s = String(status || "").toLowerCase();
  const map = {
    draft: { tone: "slate", label: "Draft" },
    pending: { tone: "amber", label: "Pending" },
    sent: { tone: "sky", label: "Sent" },
    approved: { tone: "green", label: "Approved" },
    declined: { tone: "red", label: "Declined" },
    "in progress": { tone: "sky", label: "In Progress" },
    completed: { tone: "green", label: "Completed" },
    cancelled: { tone: "red", label: "Cancelled" },
  };
  const m = map[s] || { tone: "slate", label: status || "—" };
  return <span className={`tag tag-${m.tone}`}>{m.label}</span>;
}

function ResultBadge({ result }) {  const meta = {
    pass: { tone: "green", label: "Pass" },
    attention: { tone: "amber", label: "Needs Attention" },
    fail: { tone: "red", label: "Fail" },
    pending: { tone: "slate", label: "Pending" },
  }[result] || { tone: "slate", label: result || "Pending" };
  return <span className={`tag tag-${meta.tone}`}>{meta.label}</span>;
}

/** Resize + compress an image file to a compact JPEG data URL for localStorage. */
function fileToCompressedDataUrl(file, maxDim = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load image"));
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (err) { reject(err); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function InspectionsPage({ user }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [estimates, setEstimates] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [form, setForm] = useState(null); // null = closed
  const [editingId, setEditingId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [photoZoom, setPhotoZoom] = useState(null);
  const [wfResult, setWfResult] = useState(null); // {inspRef, estimate, workOrder} after auto-generation
  const [generating, setGenerating] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [busyId, setBusyId] = useState(null);
  const canEdit = hasAtLeast(user, "inspection", "edit");
  const canAdmin = hasAtLeast(user, "inspection", "admin");

  const emptyForm = () => ({
    client: "", fleet: "", mileage: "", inspector: "",
    date: new Date().toISOString().slice(0, 10),
    checklist: makeBlankChecklist(),
    photos: [], notes: "", recommendations: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/inspections"), api.get("/clients"), api.get("/fleet"), api.get("/employees"), api.get("/estimates"), api.get("/work-orders")])
      .then(([iRes, cRes, fRes, eRes, estRes, woRes]) => {
        setItems(Array.isArray(iRes.data) ? iRes.data : unwrapList(iRes.data, ["items", "data"]));
        setClients(unwrapList(cRes.data, ["clients", "items"]));
        setFleet(Array.isArray(fRes.data) ? fRes.data : unwrapList(fRes.data, ["fleet", "fleets", "items"]));
        setEmployees(Array.isArray(eRes.data) ? eRes.data : unwrapList(eRes.data, ["employees", "items"]));
        setEstimates(Array.isArray(estRes.data) ? estRes.data : []);
        setWorkOrders(unwrapList(woRes.data, ["workOrders", "workorders", "items", "data"]));
      })
      .catch(() => notify.error("Could not load inspections."))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  /* Deep link: /inspections?view=<id> opens the inspection report directly */
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const vid = params.get("view");
      if (!vid) return;
      api.get(`/inspections/${vid}`).then(({ data }) => {
        const rec = data && (data._id || data.id) ? data : null;
        if (rec) setViewing(rec);
      }).catch(() => {});
      params.delete("view");
      const clean = params.toString() ? `${window.location.pathname}?${params}` : window.location.pathname;
      window.history.replaceState({}, "", clean);
    } catch (_) {}
  }, []);

  const clientMap = useMemo(() => {
    const m = {}; clients.forEach((c) => { m[getId(c)] = c; }); return m;
  }, [clients]);
  const fleetMap = useMemo(() => {
    const m = {}; fleet.forEach((v) => { m[getId(v)] = v; }); return m;
  }, [fleet]);

  const clientNameOf = (i) => clientMap[getId(i.client)]?.name || i.clientName || i.client?.name || "—";
  const vehicleOf = (i) => {
    const v = fleetMap[getId(i.fleet)];
    if (v) return [v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ") || "—";
    return i.vehicleName || "—";
  };
  const inspectorOf = (i) => {
    const t = i.inspector;
    if (!t) return "—";
    if (typeof t === "object") return t.name || "—";
    const e = employees.find((x) => getId(x) === String(t));
    return e?.name || t;
  };
  const overallOf = (i) => {
    if (i.overallStatus) return normalizeInspStatus(i.overallStatus) || "pending";
    const legacyScore = String(i.overallScore || "").toLowerCase();
    if (["green", "pass"].includes(legacyScore)) return "pass";
    if (["yellow", "attention"].includes(legacyScore)) return "attention";
    if (["red", "fail"].includes(legacyScore)) return "fail";
    return computeOverall(normalizeInspectionChecklist(i));
  };
  const checklistOf = (i) => normalizeInspectionChecklist(i);
  const dateOf = (i) => {
    const d = i.inspectedAt || i.date || i.createdAt;
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };
  const photosOf = (i) => (Array.isArray(i.photos) ? i.photos : []);

  const stats = useMemo(() => {
    const s = { total: items.length, pass: 0, attention: 0, fail: 0, pending: 0 };
    items.forEach((i) => { s[overallOf(i)] = (s[overallOf(i)] || 0) + 1; });
    return s;
  }, [items, clientMap, fleetMap, employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (resultFilter && overallOf(i) !== resultFilter) return false;
      if (q) {
        const hay = [refOf(i, "INS"), clientNameOf(i), vehicleOf(i), i.notes, i.recommendations, inspectorOf(i)]
          .join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, resultFilter, clientMap, fleetMap, employees]);

  const table = useTableState(filtered, {
    accessors: {
      ref: (i) => i.sequence_number || getId(i),
      client: (i) => clientNameOf(i),
      overall: (i) => ["pass", "attention", "fail", "pending"].indexOf(overallOf(i)),
      date: (i) => i.inspectedAt || i.date || i.createdAt,
      inspector: (i) => inspectorOf(i),
    },
    resetKey: `${search}|${resultFilter}`,
  });

  /* ---------- form helpers ---------- */
  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setFormError("");
  };

  const openEdit = (i) => {
    setEditingId(getId(i));
    const existing = checklistOf(i);
    // Merge stored results into the full catalog so new checklist items appear too
    const byLabel = {};
    existing.forEach((c) => { if (c.label) byLabel[c.label.toLowerCase()] = c; });
    const merged = makeBlankChecklist().map((c) => {
      const hit = byLabel[c.label.toLowerCase()];
      return hit ? { ...c, status: hit.status, notes: hit.notes } : c;
    });
    const extra = existing.filter((c) => c.label && !byLabel[c.label.toLowerCase()] && !merged.some((m) => m.label.toLowerCase() === c.label.toLowerCase()));
    const d = i.inspectedAt || i.date;
    setForm({
      client: getId(i.client) || "",
      fleet: getId(i.fleet) || "",
      mileage: i.mileage != null ? String(i.mileage) : "",
      inspector: typeof i.inspector === "object" ? getId(i.inspector) : (i.inspector || ""),
      date: d ? new Date(d).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      checklist: [...merged, ...extra],
      photos: photosOf(i),
      notes: i.notes || "",
      recommendations: i.recommendations || "",
    });
    setFormError("");
  };

  const filteredFleet = form?.client
    ? fleet.filter((v) => String(getId(v.client) || v.clientId || v.client_id) === String(form.client))
    : [];

  const setItem = (idx, field, val) => {
    setForm((f) => ({ ...f, checklist: f.checklist.map((c, i) => (i === idx ? { ...c, [field]: val } : c)) }));
  };
  const setGroupAll = (category, status) => {
    setForm((f) => ({ ...f, checklist: f.checklist.map((c) => (c.category === category ? { ...c, status } : c)) }));
  };

  const addPhotos = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    setFormError("");
    try {
      const urls = [];
      for (const file of files) {
        if (form && form.photos.length + urls.length >= 8) {
          notify.info("Maximum of 8 photos per inspection");
          break;
        }
        urls.push(await fileToCompressedDataUrl(file));
      }
      setForm((f) => ({ ...f, photos: [...f.photos, ...urls] }));
      notify.success(`${urls.length} photo${urls.length === 1 ? "" : "s"} added`);
    } catch (err) {
      notify.error(err.message || "Could not process images");
    }
  };
  const removePhoto = (idx) => setForm((f) => ({ ...f, photos: f.photos.filter((_, i) => i !== idx) }));

  const liveCounts = form ? inspCounts(form.checklist) : null;
  const liveOverall = form ? computeOverall(form.checklist) : "pending";

  /* ---------- Inspection → Estimate → Work Order workflow ---------- */
  const generateEstimateAndWO = async (inspection) => {
    const checklist = inspection.checklist || [];
    const c = inspCounts(checklist);
    const hasIssues = c.fail > 0 || c.attention > 0;

    // A previous run (or an edit) may already have linked records.
    const existingEstimate = estimates.find((e) => getId(e) === String(inspection.estimateId || ""));
    if (existingEstimate) {
      const linkedWo = workOrders.find((w) => getId(w) === String(inspection.workOrderId || ""));
      return { estimate: existingEstimate, workOrder: linkedWo || null, existing: true };
    }
    if (!hasIssues) return null;

    // 1) Estimate from the detected issues
    const lines = issueLinesFromChecklist(checklist);
    const { total } = estimateTotals(lines, 0, 0);
    const inspRef = inspection.sequence_number || refOf(inspection, "INS");
    const fails = c.fail, atts = c.attention;
    const { data: estimate } = await api.post("/estimates", {
      client: inspection.client,
      clientName: inspection.clientName || "",
      fleet: inspection.fleet,
      vehicleName: inspection.vehicleName || "",
      inspectionId: getId(inspection),
      lines,
      taxPercent: 0,
      discountPercent: 0,
      status: "Pending",
      validUntil: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      total,
      notes: `Auto-generated from inspection ${inspRef} — ${fails} item${fails === 1 ? "" : "s"} failed, ${atts} need${atts === 1 ? "s" : ""} attention. Review prices before sending to the customer.`,
    });

    // 2) Work order linked to the inspection + estimate
    const woSeq = workOrders.length + 101;
    const { data: woRes } = await api.post("/work-orders", {
      client: inspection.client,
      clientName: inspection.clientName || "",
      fleet: inspection.fleet,
      vehicleName: inspection.vehicleName || "",
      inspectionId: getId(inspection),
      estimateId: getId(estimate),
      items: lines.map((l) => ({
        name: l.description,
        quantity: l.quantity,
        price: l.unitPrice,
        total_price: round2(l.quantity * l.unitPrice),
      })),
      notes: inspection.recommendations || inspection.notes || `From inspection ${inspRef}. Waiting for estimate approval.`,
      status: "Pending",
      priority: fails > 0 ? "High" : "Medium",
      packageName: `Inspection ${inspRef}`,
      sequence_number: `WO-2026-${woSeq}`,
      total_price: total,
      totalAmount: total,
      startDate: new Date().toISOString(),
    });
    const workOrder = woRes.workOrder || woRes;

    // 3) Stamp the links on the inspection
    await api.put(`/inspections/${getId(inspection)}`, {
      estimateId: getId(estimate),
      workOrderId: getId(workOrder),
    });

    return { estimate, workOrder, existing: false };
  };

  const generateForViewing = async () => {
    if (!viewing) return;
    setGenerating(true);
    try {
      const result = await generateEstimateAndWO(viewing);
      if (result) {
        setWfResult({ inspRef: refOf(viewing, "INS"), estimate: result.estimate, workOrder: result.workOrder, existing: result.existing });
        setViewing(null);
      } else {
        notify.success("No issues found on this inspection — no estimate required.");
      }
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || "Could not generate the estimate.");
    } finally {
      setGenerating(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.client) { setFormError("Please select a client."); return; }
    if (!form.fleet) { setFormError("Please select a vehicle."); return; }
    if (!form.date) { setFormError("Please set the inspection date."); return; }
    if (liveCounts.blank && liveCounts.pass + liveCounts.attention + liveCounts.fail + liveCounts.na === 0) {
      setFormError("Assess at least one checklist item before saving.");
      return;
    }
    setSaving(true);
    try {
      const clientObj = clientMap[form.client];
      const vehObj = fleetMap[form.fleet];
      const payload = {
        client: form.client,
        clientName: clientObj?.name || "",
        fleet: form.fleet,
        vehicleName: vehObj ? [vehObj.registrationNumber || vehObj.plate, [vehObj.make || vehObj.manufacturer, vehObj.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ") : "",
        mileage: form.mileage ? Number(String(form.mileage).replace(/[^\d.]/g, "")) || form.mileage : null,
        inspector: form.inspector || null,
        inspectedAt: new Date(`${form.date}T12:00:00`).toISOString(),
        checklist: form.checklist,
        photos: form.photos,
        notes: form.notes,
        recommendations: form.recommendations,
        overallStatus: liveOverall,
      };
      let savedInspection;
      if (editingId) {
        const { data } = await api.put(`/inspections/${editingId}`, payload);
        savedInspection = data;
        notify.success("Inspection updated");
      } else {
        const { data } = await api.post("/inspections", { ...payload, sequence_number: `INS-${String(items.length + 1).padStart(3, "0")}` });
        savedInspection = data;
        notify.success("Inspection saved");
      }
      setForm(null);
      setEditingId(null);

      // Auto-generate the linked Estimate + Work Order for a completed inspection
      try {
        const wf = await generateEstimateAndWO(savedInspection);
        if (wf) {
          setWfResult({ inspRef: savedInspection.sequence_number || refOf(savedInspection, "INS"), estimate: wf.estimate, workOrder: wf.workOrder, existing: wf.existing });
        } else {
          notify.success("All checks passed — no estimate required.");
        }
      } catch (wfErr) {
        notify.error(wfErr.response?.data?.message || wfErr.message || "Inspection saved, but the estimate could not be generated.");
      }

      load();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const remove = async (i) => {
    const ok = await confirmAction({
      title: `Delete inspection ${refOf(i, "INS")}?`,
      message: "The inspection report and its photos will be permanently removed.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    setBusyId(getId(i));
    try {
      await api.delete(`/inspections/${getId(i)}`);
      notify.success("Inspection deleted");
      if (viewing && getId(viewing) === getId(i)) setViewing(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const exportCsv = () => {
    downloadCsv("inspections.csv", filtered.map((i) => {
      const cl = checklistOf(i);
      const c = inspCounts(cl);
      return {
        ref: refOf(i, "INS"), customer: clientNameOf(i), vehicle: vehicleOf(i),
        odometer: i.mileage ?? "", inspector: inspectorOf(i), date: dateOf(i),
        result: overallOf(i), pass: c.pass, attention: c.attention, fail: c.fail,
        recommendations: i.recommendations || "", notes: i.notes || "",
      };
    }));
  };

  const filtersActive = Boolean(search || resultFilter);

  const renderChecklistGroups = (checklist, readOnly = false) => (
    INSP_CATALOG.map((group) => {
      const rows = checklist.filter((c) => c.category === group.category);
      if (!rows.length) return null;
      const done = rows.filter((r) => r.status).length;
      return (
        <div className="insp-check-group" key={group.category}>
          <div className="insp-check-head">
            <h5>{group.category}</h5>
            <span className="insp-group-count">
              {readOnly ? `${rows.filter((r) => r.status === "pass").length}/${rows.length} pass` : `${done}/${rows.length} assessed`}
              {!readOnly && done < rows.length && (
                <button type="button" className="secondary-btn sm" style={{ marginLeft: 8 }} onClick={() => setGroupAll(group.category, "pass")}>
                  All pass
                </button>
              )}
            </span>
          </div>
          {rows.map((item) => {
            const idx = checklist.indexOf(item);
            return (
              <div key={`${item.label}-${idx}`} className={`insp-check-row${item.status === "fail" ? " insp-row-fail" : item.status === "attention" ? " insp-row-attn" : ""}`}>
                <span className="insp-item-label">{item.label}</span>
                {readOnly ? (
                  <ResultBadge result={item.status || "na"} />
                ) : (
                  <div className="seg seg-sm" role="group" aria-label={`${item.label} result`}>
                    {INSP_STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`seg-btn${item.status === opt.value ? ` active-${opt.value === "pass" ? "pass" : opt.value === "attention" ? "attn" : opt.value === "fail" ? "fail" : "na"}` : ""}`}
                        onClick={() => setItem(idx, "status", item.status === opt.value ? "" : opt.value)}
                        title={opt.label}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
                {readOnly ? (
                  <span className="cell-sub" style={{ maxWidth: "none" }}>{item.notes || "—"}</span>
                ) : (
                  <input
                    className="insp-item-notes"
                    value={item.notes}
                    onChange={(e) => setItem(idx, "notes", e.target.value)}
                    placeholder="Note / measurement…"
                  />
                )}
              </div>
            );
          })}
        </div>
      );
    })
  );

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Vehicle Inspections</h2>
          <p className="muted">Digital multi-point inspections with photos, notes and a clear verdict for the customer</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary-btn" onClick={exportCsv}><Download size={16} /> Export CSV</button>
          {canEdit && (
            <label className="secondary-btn" style={{ cursor: "pointer" }}>
              <Upload size={16} /> Import CSV
              <input type="file" accept=".csv" hidden onChange={async (e) => {
                const file = e.target.files?.[0]; if (!file) return;
                const text = await file.text();
                const { rows } = parseCsv(text);
                let ok = 0, fail = 0;
                for (const r of rows) {
                  try {
                    if (!r.clientId && !r.client) { fail++; continue; }
                    await api.post("/inspections", {
                      client: r.clientId || r.client,
                      fleet: r.vehicleId || r.fleet,
                      mileage: r.mileage ? Number(r.mileage) : null,
                      overallStatus: normalizeInspStatus(r.status || r.overallStatus || ""),
                      notes: r.notes || "",
                      checklist: [{ label: "Imported item", category: "General", status: "na" }],
                    });
                    ok++;
                  } catch { fail++; }
                }
                notify.success(`Import: ${ok} ok, ${fail} failed`);
                load();
              }} />
            </label>
          )}
          {canEdit && <button className="primary-btn" onClick={openCreate}><Plus size={17} /> New Inspection</button>}
        </div>
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{stats.total}</div>
          <div className="metric-label">Total Inspections</div>
          <div className="metric-note muted">All recorded inspections</div>
        </div>
        <div className="metric-card metric-card--success">
          <div className="metric-value">{stats.pass || 0}</div>
          <div className="metric-label">Pass</div>
          <div className="metric-note muted">Everything in order</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{stats.attention || 0}</div>
          <div className="metric-label">Needs Attention</div>
          <div className="metric-note muted">Monitor / service soon</div>
        </div>
        <div className="metric-card metric-card--danger">
          <div className="metric-value">{stats.fail || 0}</div>
          <div className="metric-label">Fail</div>
          <div className="metric-note muted">Immediate repair needed</div>
        </div>
        <div className="metric-card">
          <div className="metric-value">{stats.pending || 0}</div>
          <div className="metric-label">Pending</div>
          <div className="metric-note muted">Not fully assessed</div>
        </div>
      </div>

      <div className="filters-panel" style={{ marginBottom: 16 }}>
        <div className="filters-row">
          <label className="field">
            <span>Search</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ref, customer, vehicle, inspector…" />
          </label>
          <label className="field">
            <span>Result</span>
            <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)}>
              <option value="">All results</option>
              <option value="pass">Pass</option>
              <option value="attention">Needs Attention</option>
              <option value="fail">Fail</option>
              <option value="pending">Pending</option>
            </select>
          </label>
          {filtersActive && (
            <button type="button" className="secondary-btn sm" style={{ alignSelf: "flex-end" }}
              onClick={() => { setSearch(""); setResultFilter(""); }}>
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ------------- INSPECTION FORM ------------- */}
      {form && (
        <Modal
          title={editingId ? "Edit Inspection" : "New Vehicle Inspection"}
          subtitle="Walk around the vehicle, assess each point and attach photos as evidence"
          onClose={() => { setForm(null); setEditingId(null); }}
          size="lg"
        >
          <form onSubmit={submit} className="form-grid" style={{ paddingBottom: 16 }}>
            {formError && <div className="alert error">{formError}</div>}

            <label className="field">
              <span>Client <em>*</em></span>
              <select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value, fleet: "" })}>
                <option value="">Select client</option>
                {clients.map((c) => <option key={getId(c)} value={getId(c)}>{c.name}{c.phone ? ` — ${c.phone}` : ""}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Vehicle <em>*</em></span>
              <select required value={form.fleet} onChange={(e) => setForm({ ...form, fleet: e.target.value })} disabled={!form.client}>
                <option value="">{form.client ? "Select vehicle" : "Select client first"}</option>
                {filteredFleet.map((v) => (
                  <option key={getId(v)} value={getId(v)}>
                    {[v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Odometer (km / mi)</span>
              <input value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} placeholder="e.g. 28450" />
            </label>
            <label className="field">
              <span>Inspector</span>
              <select value={form.inspector} onChange={(e) => setForm({ ...form, inspector: e.target.value })}>
                <option value="">Select inspector</option>
                {employees.map((e) => <option key={getId(e)} value={getId(e)}>{e.name}{e.designation ? ` — ${e.designation}` : ""}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Inspection date <em>*</em></span>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>

            <div className="full">
              <strong style={{ fontSize: 14 }}>Inspection Checklist</strong>
              <p className="muted" style={{ margin: "4px 0 10px", fontSize: 12.5 }}>
                Tap Pass, Attention or Fail on each point. Use the note field for measurements like “3 mm” or “12.4 V”.
              </p>
              <div style={{ maxHeight: 420, overflowY: "auto", paddingRight: 4 }}>
                {renderChecklistGroups(form.checklist)}
              </div>
            </div>

            <div className="full">
              <strong style={{ fontSize: 14 }}>Photos & Evidence</strong>
              <p className="muted" style={{ margin: "4px 0 10px", fontSize: 12.5 }}>
                Attach photos of damage, worn parts or measurements (max 8, compressed automatically).
              </p>
              <div className="photo-grid">
                {form.photos.map((p, idx) => (
                  <div className="photo-item" key={idx}>
                    <img src={p} alt={`Inspection evidence ${idx + 1}`} />
                    <button type="button" className="photo-remove" onClick={() => removePhoto(idx)} title="Remove photo">
                      <X size={13} />
                    </button>
                  </div>
                ))}
                {form.photos.length < 8 && (
                  <label className="photo-add">
                    <Plus size={18} />
                    Add photo
                    <input type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
                  </label>
                )}
              </div>
            </div>

            <div className="full">
              <strong style={{ fontSize: 14 }}>Summary & Notes</strong>
              <div className="verdict-banner" style={{ marginTop: 10 }}>
                <div>
                  <span style={{ display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--muted)" }}>Overall result</span>
                  <div style={{ marginTop: 4 }}><ResultBadge result={liveOverall} /></div>
                </div>
                <div className="verdict-counts">
                  <span className="verdict-count" style={{ color: "var(--success-ink)" }}><b>{liveCounts.pass}</b> Pass</span>
                  <span className="verdict-count" style={{ color: "var(--warning-ink)" }}><b>{liveCounts.attention}</b> Attention</span>
                  <span className="verdict-count" style={{ color: "var(--danger-ink)" }}><b>{liveCounts.fail}</b> Fail</span>
                  <span className="verdict-count"><b>{liveCounts.na}</b> N/A</span>
                  {liveCounts.blank > 0 && <span className="verdict-count" style={{ color: "var(--muted)" }}><b>{liveCounts.blank}</b> not assessed</span>}
                </div>
              </div>
            </div>

            <label className="field full">
              <span>General notes</span>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Anything the customer should know about the vehicle's condition…" />
            </label>

            <label className="field full">
              <span>Recommendations for customer</span>
              <textarea rows={2} value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
                placeholder="e.g. Replace front brake pads within 1,000 km; re-check alignment after pothole impact…" />
            </label>

            <div className="form-actions full">
              <button type="button" className="secondary-btn" onClick={() => { setForm(null); setEditingId(null); }}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Save Inspection"}</button>
            </div>
          </form>
        </Modal>
      )}

      <div className="card">
        {loading ? <SkeletonTable rows={6} cols={8} /> : items.length === 0 ? (
          <EmptyState
            title="No inspections yet"
            description="Create a digital multi-point inspection the next time a vehicle arrives."
            action={canEdit && <button className="secondary-btn" onClick={openCreate}><Plus size={17} /> New Inspection</button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching inspections"
            description="No inspections match your search or filter."
            action={<button className="secondary-btn" onClick={() => { setSearch(""); setResultFilter(""); }}>Clear filters</button>}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <SortTh label="Ref" field="ref" sort={table.sort} onSort={table.toggleSort} />
                    <SortTh label="Customer" field="client" sort={table.sort} onSort={table.toggleSort} />
                    <th>Vehicle</th>
                    <th>Odometer</th>
                    <SortTh label="Inspector" field="inspector" sort={table.sort} onSort={table.toggleSort} />
                    <SortTh label="Result" field="overall" sort={table.sort} onSort={table.toggleSort} />
                    <th>Findings</th>
                    <SortTh label="Date" field="date" sort={table.sort} onSort={table.toggleSort} />
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((i) => {
                    const cl = checklistOf(i);
                    const c = inspCounts(cl);
                    return (
                      <tr key={getId(i)} style={{ cursor: "pointer" }} onClick={() => setViewing(i)}>
                        <td style={{ fontWeight: 600 }}>{refOf(i, "INS")}</td>
                        <td>{clientNameOf(i)}</td>
                        <td>{vehicleOf(i)}</td>
                        <td>{i.mileage != null && i.mileage !== "" ? i.mileage : "—"}</td>
                        <td>{inspectorOf(i)}</td>
                        <td><ResultBadge result={overallOf(i)} /></td>
                        <td>
                          <span className="cell-sub" style={{ maxWidth: "none" }}>
                            {c.fail > 0 && <span style={{ color: "var(--danger-ink)", fontWeight: 700 }}>{c.fail} fail</span>}
                            {c.fail > 0 && c.attention > 0 && " · "}
                            {c.attention > 0 && <span style={{ color: "var(--warning-ink)", fontWeight: 700 }}>{c.attention} attn</span>}
                            {c.fail === 0 && c.attention === 0 && `${c.pass} pass`}
                            {` · ${c.pass + c.attention + c.fail + c.na}/${cl.length} checked`}
                          </span>
                        </td>
                        <td>{dateOf(i)}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="row-actions">
                            <button type="button" className="action-btn view" title="View report" onClick={() => setViewing(i)}><Eye size={15} /></button>
                            {canEdit && (
                              <button type="button" className="action-btn edit" title="Edit" onClick={() => openEdit(i)}><Pencil size={15} /></button>
                            )}
                            {canAdmin && (
                              <button type="button" className="action-btn delete" title="Delete" disabled={busyId === getId(i)} onClick={() => remove(i)}><Trash2 size={15} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager total={table.total} page={table.page} pageSize={table.pageSize} pageCount={table.pageCount} onPage={table.setPage} onPageSize={table.setPageSize} noun="inspections" />
          </>
        )}
      </div>

      {/* ------------- INSPECTION REPORT VIEW ------------- */}
      {viewing && (() => {
        const cl = checklistOf(viewing);
        const c = inspCounts(cl);
        const linkedEstimate = estimates.find((e) => getId(e) === String(viewing.estimateId || "") || String(e.inspectionId || "") === getId(viewing));
        const linkedWO = workOrders.find((w) => getId(w) === String(viewing.workOrderId || "") || String(w.inspectionId || "") === getId(viewing));
        const hasIssues = c.fail > 0 || c.attention > 0;
        return (
          <Modal
            title={`Inspection Report ${refOf(viewing, "INS")}`}
            subtitle="Multi-point inspection results"
            onClose={() => setViewing(null)}
            size="lg"
          >
            <div style={{ padding: "16px 18px" }}>
              <div className="verdict-banner">
                <div>
                  <span style={{ display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--muted)" }}>Overall result</span>
                  <div style={{ marginTop: 4 }}><ResultBadge result={overallOf(viewing)} /></div>
                </div>
                <div className="verdict-counts">
                  <span className="verdict-count" style={{ color: "var(--success-ink)" }}><b>{c.pass}</b> Pass</span>
                  <span className="verdict-count" style={{ color: "var(--warning-ink)" }}><b>{c.attention}</b> Attention</span>
                  <span className="verdict-count" style={{ color: "var(--danger-ink)" }}><b>{c.fail}</b> Fail</span>
                  <span className="verdict-count"><b>{c.na}</b> N/A</span>
                </div>
              </div>

              <div className="detail-grid" style={{ marginTop: 14 }}>
                <div className="detail-item"><span className="detail-label">Client</span><span className="detail-value">{clientNameOf(viewing)}</span></div>
                <div className="detail-item"><span className="detail-label">Vehicle</span><span className="detail-value">{vehicleOf(viewing)}</span></div>
                <div className="detail-item"><span className="detail-label">Odometer</span><span className="detail-value">{viewing.mileage != null && viewing.mileage !== "" ? viewing.mileage : "—"}</span></div>
                <div className="detail-item"><span className="detail-label">Inspector</span><span className="detail-value">{inspectorOf(viewing)}</span></div>
                <div className="detail-item"><span className="detail-label">Date</span><span className="detail-value">{dateOf(viewing)}</span></div>
              </div>

              {(linkedEstimate || linkedWO) && (
                <div className="linked-records">
                  <span className="linked-records-title">Workflow</span>
                  {linkedEstimate && (
                    <button type="button" className="linked-record-chip" onClick={() => { setViewing(null); navigate(`/estimates?focus=${getId(linkedEstimate)}`); }}>
                      <FileText size={14} />
                      <span>Estimate <b>{linkedEstimate.sequence_number || linkedEstimate.estimateNumber || getId(linkedEstimate)?.slice(-4)}</b></span>
                      <FlowStatusTag status={linkedEstimate.status} />
                      <ArrowUpRight size={13} />
                    </button>
                  )}
                  {linkedWO && (
                    <button type="button" className="linked-record-chip" onClick={() => { setViewing(null); navigate(`/work-orders/${getId(linkedWO)}`); }}>
                      <ClipboardCheck size={14} />
                      <span>Work order <b>{linkedWO.sequence_number || linkedWO.orderNumber || getId(linkedWO)?.slice(-4)}</b></span>
                      <FlowStatusTag status={linkedWO.status} />
                      <ArrowUpRight size={13} />
                    </button>
                  )}
                </div>
              )}

              <div className="detail-section">
                <h4><ClipboardList size={15} /> Checklist results</h4>
                <div style={{ maxHeight: 380, overflowY: "auto", paddingRight: 4 }}>
                  {renderChecklistGroups(cl, true)}
                </div>
              </div>

              {photosOf(viewing).length > 0 && (
                <div className="detail-section">
                  <h4>Photos ({photosOf(viewing).length})</h4>
                  <div className="photo-grid">
                    {photosOf(viewing).map((p, idx) => (
                      <img key={idx} src={p} className="insp-view-photo" alt={`Evidence ${idx + 1}`} onClick={() => setPhotoZoom(p)} />
                    ))}
                  </div>
                </div>
              )}

              {(viewing.notes || viewing.recommendations) && (
                <div className="detail-section">
                  {viewing.notes && (
                    <>
                      <h4>General notes</h4>
                      <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{viewing.notes}</p>
                    </>
                  )}
                  {viewing.recommendations && (
                    <>
                      <h4>Recommendations for customer</h4>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{viewing.recommendations}</p>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="modal-actions">
              {canEdit && !linkedEstimate && hasIssues && (
                <button type="button" className="primary-btn" disabled={generating} onClick={generateForViewing}>
                  <FileText size={15} /> {generating ? "Generating…" : "Generate Estimate & Work Order"}
                </button>
              )}
              {canEdit && (
                <button type="button" className="secondary-btn" onClick={() => { const v = viewing; setViewing(null); openEdit(v); }}>
                  <Pencil size={15} /> Edit
                </button>
              )}
              <button type="button" className="primary-btn" onClick={() => setViewing(null)}>Close</button>
            </div>
          </Modal>
        );
      })()}

      {photoZoom && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setPhotoZoom(null)}>
          <img src={photoZoom} alt="Inspection evidence enlarged" style={{ maxWidth: "92vw", maxHeight: "92vh", borderRadius: 10, boxShadow: "var(--shadow-lg)" }} />
        </div>
      )}

      {/* ------------- WORKFLOW RESULT: ESTIMATE + WORK ORDER CREATED ------------- */}
      {wfResult && (() => {
        const estView = estimateView(wfResult.estimate || {});
        return (
          <Modal
            title="Estimate & Work Order ready"
            subtitle={`Created automatically from inspection ${wfResult.inspRef}`}
            onClose={() => setWfResult(null)}
            size="md"
          >
            <div style={{ padding: "16px 18px" }}>
              {wfResult.existing ? (
                <div className="alert page-alert">
                  <AlertCircle size={17} />
                  This inspection already has an estimate linked. Open it below to review or approve.
                </div>
              ) : (
                <div className="alert success page-alert">
                  <Check size={17} />
                  Detected issues were transferred into a customer estimate, and a work order was opened for the workshop floor.
                </div>
              )}

              <div className="wf-cards">
                <div className="wf-card">
                  <div className="wf-card-head"><FileText size={15} /> Estimate</div>
                  <div className="wf-card-ref">{wfResult.estimate?.sequence_number || wfResult.estimate?.estimateNumber || "—"}</div>
                  <div className="wf-card-meta">{estView.lines.length} line{estView.lines.length === 1 ? "" : "s"} · ${estView.total.toFixed(2)}</div>
                  <FlowStatusTag status={wfResult.estimate?.status} />
                </div>
                <div className="wf-card">
                  <div className="wf-card-head"><ClipboardCheck size={15} /> Work order</div>
                  <div className="wf-card-ref">{wfResult.workOrder ? (wfResult.workOrder.sequence_number || wfResult.workOrder.orderNumber) : "—"}</div>
                  <div className="wf-card-meta">{wfResult.workOrder ? `Priority ${wfResult.workOrder.priority || "Medium"}` : "Not created"}</div>
                  {wfResult.workOrder ? <FlowStatusTag status={wfResult.workOrder.status} /> : <span className="tag tag-muted">—</span>}
                </div>
              </div>

              <p className="muted" style={{ fontSize: 12.5, margin: "12px 0 0" }}>
                Next step: review the estimate prices, then approve it to release the work order to the workshop floor.
              </p>
            </div>
            <div className="modal-actions">
              {wfResult.estimate && (
                <button type="button" className="primary-btn" onClick={() => { const id = getId(wfResult.estimate); setWfResult(null); navigate(`/estimates?focus=${id}`); }}>
                  <FileText size={15} /> Review estimate
                </button>
              )}
              {wfResult.workOrder && (
                <button type="button" className="secondary-btn" onClick={() => { const id = getId(wfResult.workOrder); setWfResult(null); navigate(`/work-orders/${id}`); }}>
                  <ClipboardCheck size={15} /> Open work order
                </button>
              )}
              <button type="button" className="secondary-btn" onClick={() => setWfResult(null)}>Close</button>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

/* ===================== ESTIMATES ===================== */
export function EstimatesPage({ user }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [clients, setClients] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [products, setProducts] = useState([]);
  const [packages, setPackages] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [reviewing, setReviewing] = useState(null); // estimate being reviewed
  const [editMode, setEditMode] = useState(false);
  const [reviewDraft, setReviewDraft] = useState(null); // editable copy while editing
  const [reviewError, setReviewError] = useState("");
  const [form, setForm] = useState({
    client: "", fleet: "", taxPercent: 5, discountPercent: 0, notes: "", packageId: "", bundleId: "",
    lines: [{ description: "", quantity: 1, unitPrice: 0, kind: "part", product: "" }],
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const canEdit = hasAtLeast(user, "estimate", "edit");
  const canAdmin = hasAtLeast(user, "estimate", "admin");

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/estimates"), api.get("/work-orders")])
      .then(([eRes, wRes]) => {
        setItems(Array.isArray(eRes.data) ? eRes.data : []);
        setWorkOrders(unwrapList(wRes.data, ["workOrders", "workorders", "items", "data"]));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  /* Deep links: ?action=add opens the create form; ?focus=<id> opens the review modal */
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "add" && canEdit) setShowForm(true);
      const focusId = params.get("focus");
      if (focusId) {
        api.get(`/estimates/${focusId}`).then(({ data }) => {
          const rec = data && (data._id || data.id) ? data : null;
          if (rec) { setReviewing(rec); setEditMode(false); }
        }).catch(() => {});
      }
      params.delete("action");
      params.delete("focus");
      const clean = params.toString() ? `${window.location.pathname}?${params}` : window.location.pathname;
      window.history.replaceState({}, "", clean);
    } catch (_) {}
  }, [canEdit]);

  useEffect(() => {
    if (showForm) {
      api.get("/clients").then(({ data }) => setClients(unwrapList(data, ["clients", "items"]))).catch(() => {});
      api.get("/fleet").then(({ data }) => setFleet(Array.isArray(data) ? data : unwrapList(data, ["fleet", "items"]))).catch(() => {});
      api.get("/products").then(({ data }) => setProducts(Array.isArray(data) ? data : unwrapList(data, ["products", "items"]))).catch(() => {});
      api.get("/packages").then(({ data }) => setPackages(Array.isArray(data) ? data : unwrapList(data, ["packages", "items"]))).catch(() => {});
    }
  }, [showForm]);

  const clientMap = useMemo(() => {
    const m = {}; clients.forEach((c) => { m[getId(c)] = c; }); return m;
  }, [clients]);
  const fleetMap = useMemo(() => {
    const m = {}; fleet.forEach((v) => { m[getId(v)] = v; }); return m;
  }, [fleet]);

  const clientNameOf = (e) => e.clientName || clientMap[getId(e.client)]?.name || e.client?.name || "—";
  const vehicleNameOf = (e) => {
    if (e.vehicleName) return e.vehicleName;
    const v = fleetMap[getId(e.fleet)];
    if (v) return [v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ") || "—";
    return e.fleet?.registrationNumber || "—";
  };
  const refOfEstimate = (e) => e.sequence_number || e.estimateNumber || `EST-${String(getId(e) || "").slice(-4)}`;
  const linkedWOOf = (e) => workOrders.find((w) => getId(w) === String(e._workOrderId || e.workOrderId || "") || String(w.estimateId || "") === getId(e));
  const sourceInspectionOf = (e) => e.inspectionId || null;

  const stats = useMemo(() => {
    const s = { total: items.length, draft: 0, pending: 0, approved: 0, declined: 0, value: 0 };
    items.forEach((e) => {
      const st = (e.status || "").toLowerCase();
      if (st === "draft") s.draft++;
      else if (st === "pending" || st === "sent") s.pending++;
      else if (st === "approved") s.approved++;
      else if (st === "declined" || st === "rejected") s.declined++;
      s.value += estimateView(e).total;
    });
    return s;
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((e) => {
      const st = (e.status || "").toLowerCase();
      if (statusFilter === "pending" && !(st === "pending" || st === "sent")) return false;
      if (statusFilter && statusFilter !== "pending" && st !== statusFilter) return false;
      if (q) {
        const v = estimateView(e);
        const hay = [refOfEstimate(e), clientNameOf(e), vehicleNameOf(e), e.notes,
          ...v.lines.map((l) => l.description)].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, statusFilter, clients, fleet]);

  const table = useTableState(filtered, {
    accessors: {
      ref: (e) => refOfEstimate(e),
      client: (e) => clientNameOf(e),
      total: (e) => estimateView(e).total,
      created: (e) => e.createdAt || "",
    },
    resetKey: `${search}|${statusFilter}`,
  });

  /* ---------- create form ---------- */
  const lineTotal = (l) => round2(Number(l.quantity || 0) * Number(l.unitPrice || 0));
  const subtotal = form.lines.reduce((s, l) => s + lineTotal(l), 0);
  const discountAmount = round2(subtotal * (Number(form.discountPercent) || 0) / 100);
  const taxAmount = round2((subtotal - discountAmount) * (Number(form.taxPercent) || 0) / 100);
  const grandTotal = round2(subtotal - discountAmount + taxAmount);

  const setLine = (idx, field, val) => {
    setForm((f) => {
      const lines = f.lines.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, [field]: val };
        if (field === "product" && val) {
          const p = products.find((x) => getId(x) === val);
          if (p) {
            next.description = p.name;
            next.unitPrice = p.salePrice || 0;
            next.kind = p.type === "Service" ? "service" : "part";
          }
        }
        return next;
      });
      return { ...f, lines };
    });
  };

  const applyPackage = (packageId) => {
    if (!packageId) return;
    const pkg = packages.find((p) => getId(p) === packageId);
    if (!pkg) return;
    const newItems = (pkg.items || []).map((p) => {
      const prod = typeof p === "object" ? p : products.find((x) => getId(x) === p);
      const price = Number(prod?.salePrice) || Number(pkg.totalPrice) / Math.max(1, (pkg.items || []).length) || 0;
      const kind = (prod?.type === "Service" || prod?.type === "service") ? "service" : "part";
      return {
        product: getId(prod) || "",
        description: prod?.name || pkg.name || "Package item",
        quantity: 1,
        unitPrice: price,
        kind,
      };
    });
    if (newItems.length === 0) { setFormError("This package has no items."); return; }
    setForm((f) => ({ ...f, packageId, lines: [...f.lines.filter((l) => l.description || l.product), ...newItems] }));
    setFormError("");
  };

  const applyBundle = (bundleId) => {
    if (!bundleId) return;
    const bundle = products.find((p) => getId(p) === bundleId && (p.type === "Bundle" || p.isBundle));
    if (!bundle) { setFormError("Bundle not found."); return; }
    const newItems = (bundle.components || []).map((c) => {
      const prod = typeof c.product === "object" ? c.product : products.find((x) => getId(x) === c.product);
      const qty = Math.max(0.01, Number(c.quantity) || 1);
      const price = Number(prod?.salePrice) || 0;
      const kind = c.kind === "labour" ? "labour" : c.kind === "service" || prod?.type === "Service" ? "service" : "part";
      return {
        product: getId(prod) || getId(c.product) || "",
        description: prod?.name || "Bundle component",
        quantity: qty,
        unitPrice: price,
        kind,
      };
    });
    if (Number(bundle.labourCost) > 0) {
      newItems.push({ product: "", description: `${bundle.name} — Labour`, quantity: 1, unitPrice: Number(bundle.labourCost), kind: "labour" });
    }
    if (newItems.length === 0) { setFormError("This bundle has no components. Edit the product and add components first."); return; }
    setForm((f) => ({ ...f, bundleId, lines: [...f.lines.filter((l) => l.description || l.product), ...newItems] }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.client) { setFormError("Please select a client."); return; }
    if (!form.fleet) { setFormError("Please select a vehicle."); return; }
    const validLines = form.lines.filter((l) => String(l.description || "").trim());
    if (validLines.length === 0) { setFormError("Add at least one line item, service or labour."); return; }
    for (const l of validLines) {
      if (Number(l.quantity) <= 0) { setFormError("Quantity must be greater than zero."); return; }
      if (Number(l.unitPrice) < 0) { setFormError("Unit price cannot be negative."); return; }
    }
    const disc = Number(form.discountPercent);
    const tax = Number(form.taxPercent);
    if (!Number.isFinite(disc) || disc < 0 || disc > 100) { setFormError("Discount must be between 0 and 100%."); return; }
    if (!Number.isFinite(tax) || tax < 0 || tax > 100) { setFormError("Tax must be between 0 and 100%."); return; }

    setSaving(true);
    try {
      const clientObj = clientMap[form.client];
      const vehObj = fleetMap[form.fleet];
      const totals = estimateTotals(validLines, tax, disc);
      await api.post("/estimates", {
        client: form.client,
        clientName: clientObj?.name || "",
        fleet: form.fleet,
        vehicleName: vehObj ? [vehObj.registrationNumber || vehObj.plate, [vehObj.make || vehObj.manufacturer, vehObj.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ") : "",
        packageId: form.packageId || undefined,
        bundleId: form.bundleId || undefined,
        lines: validLines.map((l) => ({
          product: l.product || null, description: l.description || "Item",
          quantity: Number(l.quantity) || 1, unitPrice: Number(l.unitPrice) || 0, kind: l.kind || "part",
        })),
        taxPercent: tax || 0,
        discountPercent: disc || 0,
        total: totals.total,
        notes: form.notes, status: "Draft",
        sequence_number: `EST-2026-00${items.length + 43}`,
      });
      notify.success("Estimate created");
      setShowForm(false);
      setForm({
        client: "", fleet: "", taxPercent: 5, discountPercent: 0, notes: "", packageId: "", bundleId: "",
        lines: [{ description: "", quantity: 1, unitPrice: 0, kind: "part", product: "" }],
      });
      load();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      setFormError(msg);
      notify.error(msg);
    } finally { setSaving(false); }
  };

  /* ---------- review / approve / decline ---------- */
  const openReview = (e) => {
    setReviewing(e);
    setEditMode(false);
    setReviewError("");
  };

  const startEdit = () => {
    const v = estimateView(reviewing);
    setReviewDraft({
      lines: v.lines.map((l) => ({ ...l })),
      taxPercent: Number(reviewing.taxPercent) || 0,
      discountPercent: Number(reviewing.discountPercent) || 0,
      notes: reviewing.notes || "",
    });
    setEditMode(true);
    setReviewError("");
  };

  const reviewTotals = editMode && reviewDraft
    ? estimateTotals(reviewDraft.lines, reviewDraft.taxPercent, reviewDraft.discountPercent)
    : estimateView(reviewing || {});

  const setDraftLine = (idx, field, val) => {
    setReviewDraft((d) => ({
      ...d,
      lines: d.lines.map((l, i) => (i === idx ? { ...l, [field]: field === "quantity" || field === "unitPrice" ? Number(val) : val } : l)),
    }));
  };

  const saveReview = async () => {
    if (!reviewDraft) return;
    const validLines = reviewDraft.lines.filter((l) => String(l.description || "").trim());
    if (validLines.length === 0) { setReviewError("The estimate needs at least one line item."); return; }
    for (const l of validLines) {
      if (Number(l.quantity) <= 0) { setReviewError("Quantity must be greater than zero."); return; }
      if (Number(l.unitPrice) < 0) { setReviewError("Unit price cannot be negative."); return; }
    }
    setBusyId(getId(reviewing));
    setReviewError("");
    try {
      const totals = estimateTotals(validLines, reviewDraft.taxPercent, reviewDraft.discountPercent);
      const { data } = await api.put(`/estimates/${getId(reviewing)}`, {
        lines: validLines.map((l) => ({
          description: l.description, quantity: Number(l.quantity) || 1,
          unitPrice: Number(l.unitPrice) || 0, kind: l.kind || "part",
        })),
        taxPercent: Number(reviewDraft.taxPercent) || 0,
        discountPercent: Number(reviewDraft.discountPercent) || 0,
        total: totals.total,
        notes: reviewDraft.notes,
      });
      notify.success("Estimate updated");
      setReviewing(data);
      setEditMode(false);
      load();
    } catch (err) {
      setReviewError(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const approve = async (e) => {
    if (!window.confirm(`Approve estimate ${refOfEstimate(e)} and release its work order to the workshop floor?`)) return;
    setBusyId(getId(e));
    try {
      const { data } = await api.post(`/estimates/${getId(e)}/approve`);
      const wo = data?.workOrder;
      notify.success(wo ? `Estimate approved — work order ${wo.sequence_number || wo.orderNumber || ""} is now In Progress`.replace("  ", " ") : "Estimate approved");
      if (reviewing && getId(reviewing) === getId(e)) { setReviewing({ ...e, status: "Approved" }); setEditMode(false); }
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const decline = async (e) => {
    const ok = await confirmAction({
      title: `Decline estimate ${refOfEstimate(e)}?`,
      message: "The customer declined this quote. The linked work order will be cancelled so the job doesn't stay on the board.",
      tone: "danger",
      confirmLabel: "Decline estimate",
    });
    if (!ok) return;
    setBusyId(getId(e));
    try {
      await api.post(`/estimates/${getId(e)}/decline`);
      notify.success("Estimate declined — linked work order cancelled");
      if (reviewing && getId(reviewing) === getId(e)) { setReviewing({ ...e, status: "Declined" }); setEditMode(false); }
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const remove = async (e) => {
    const ok = await confirmAction({
      title: `Delete estimate ${refOfEstimate(e)}?`,
      message: "This permanently removes the estimate. Linked work orders are not deleted.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    setBusyId(getId(e));
    try {
      await api.delete(`/estimates/${getId(e)}`);
      notify.success("Estimate deleted");
      if (reviewing && getId(reviewing) === getId(e)) setReviewing(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setBusyId(null); }
  };

  const exportCsv = () => {
    downloadCsv("estimates.csv", filtered.map((e) => {
      const v = estimateView(e);
      return {
        ref: refOfEstimate(e), customer: clientNameOf(e), vehicle: vehicleNameOf(e),
        lines: v.lines.length, total: v.total.toFixed(2), status: e.status || "Draft",
        created: e.createdAt ? new Date(e.createdAt).toLocaleDateString() : "",
        notes: e.notes || "",
      };
    }));
  };

  const filteredFleet = form.client ? fleet.filter((v) => String(getId(v.client) || v.client) === String(form.client)) : [];

  const reviewWO = reviewing ? linkedWOOf(reviewing) : null;

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Estimates</h2>
          <p className="muted">Quotes generated from inspections plus manual quotes — review, adjust and approve</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="secondary-btn" onClick={exportCsv}><Download size={16} /> Export CSV</button>
          {canEdit && <button type="button" className="primary-btn" onClick={() => setShowForm(true)}><Plus size={17} /> New Estimate</button>}
        </div>
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary"><div className="metric-value">{stats.total}</div><div className="metric-label">Total estimates</div><div className="metric-note muted">All time</div></div>
        <div className="metric-card metric-card--amber"><div className="metric-value">{stats.pending}</div><div className="metric-label">Awaiting approval</div><div className="metric-note muted">Pending / sent</div></div>
        <div className="metric-card metric-card--success"><div className="metric-value">{stats.approved}</div><div className="metric-label">Approved</div><div className="metric-note muted">Released to workshop</div></div>
        <div className="metric-card metric-card--danger"><div className="metric-value">{stats.declined}</div><div className="metric-label">Declined</div><div className="metric-note muted">Lost quotes</div></div>
        <div className="metric-card metric-card--blue"><div className="metric-value">${stats.value.toFixed(0)}</div><div className="metric-label">Quoted value</div><div className="metric-note muted">Sum of totals</div></div>
      </div>

      <div className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e2) => setSearch(e2.target.value)} placeholder="Search ref, customer, vehicle, service…" />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e2) => setStatusFilter(e2.target.value)}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="pending">Awaiting approval</option>
            <option value="approved">Approved</option>
            <option value="declined">Declined</option>
          </select>
          <span className="result-count">{table.total} {table.total === 1 ? "estimate" : "estimates"}</span>
        </div>

        {loading ? <SkeletonTable cols={8} rows={6} /> : filtered.length === 0 ? (
          <EmptyState
            icon={<FileText size={22} />}
            title={search || statusFilter ? "No estimates match" : "No estimates yet"}
            description={search || statusFilter
              ? "Try a different search term or clear the status filter."
              : "Complete a vehicle inspection with issues and an estimate is generated automatically — or create one manually."}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <SortTh t={table} k="ref">Ref</SortTh>
                    <SortTh t={table} k="client">Customer</SortTh>
                    <th>Vehicle</th>
                    <th>Source</th>
                    <th>Lines</th>
                    <SortTh t={table} k="total">Total</SortTh>
                    <th>Status</th>
                    <SortTh t={table} k="created">Created</SortTh>
                    <th className="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((e) => {
                    const v = estimateView(e);
                    const st = (e.status || "").toLowerCase();
                    const canDecide = canEdit && !["approved", "declined", "rejected"].includes(st);
                    return (
                      <tr key={getId(e)} className="row-click" onClick={() => openReview(e)}>
                        <td><strong>{refOfEstimate(e)}</strong></td>
                        <td><span className="cell-main">{clientNameOf(e)}</span></td>
                        <td><span className="cell-sub">{vehicleNameOf(e)}</span></td>
                        <td>
                          {sourceInspectionOf(e)
                            ? <span className="tag tag-violet">Inspection</span>
                            : <span className="tag tag-muted">Manual</span>}
                        </td>
                        <td>{v.lines.length}</td>
                        <td><strong>${v.total.toFixed(2)}</strong></td>
                        <td><FlowStatusTag status={e.status} /></td>
                        <td>{e.createdAt ? new Date(e.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"}</td>
                        <td onClick={(ev) => ev.stopPropagation()}>
                          <div className="row-actions">
                            <button type="button" className="action-btn view" title="Review" onClick={() => openReview(e)}><Eye size={15} /></button>
                            {canDecide && (
                              <button type="button" className="action-btn approve" title="Approve" disabled={busyId === getId(e)} onClick={() => approve(e)}><Check size={15} /></button>
                            )}
                            {canAdmin && (
                              <button type="button" className="action-btn delete" title="Delete" disabled={busyId === getId(e)} onClick={() => remove(e)}><Trash2 size={15} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager total={table.total} page={table.page} pageSize={table.pageSize} pageCount={table.pageCount} onPage={table.setPage} onPageSize={table.setPageSize} noun="estimates" />
          </>
        )}
      </div>

      {/* ------------- NEW ESTIMATE FORM ------------- */}
      {showForm && (
        <Modal title="New Estimate" subtitle="Quote services, parts and labour for a customer's vehicle" onClose={() => setShowForm(false)} size="lg">
          <form onSubmit={submit} style={{ padding: "16px 18px" }}>
            <div className="form-grid">
              <label className="field">
                <span>Customer <em>*</em></span>
                <select required value={form.client} onChange={(e2) => setForm({ ...form, client: e2.target.value, fleet: "" })}>
                  <option value="">Select customer</option>
                  {clients.map((c) => <option key={getId(c)} value={getId(c)}>{c.name}{c.phone ? ` — ${c.phone}` : ""}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Vehicle <em>*</em></span>
                <select required value={form.fleet} onChange={(e2) => setForm({ ...form, fleet: e2.target.value })}>
                  <option value="">{form.client ? "Select vehicle" : "Select customer first"}</option>
                  {filteredFleet.map((v) => (
                    <option key={getId(v)} value={getId(v)}>
                      {[v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field"><span>Discount %</span><input type="number" min="0" max="100" value={form.discountPercent} onChange={(e2) => setForm({ ...form, discountPercent: e2.target.value })} /></label>
              <label className="field"><span>Tax %</span><input type="number" min="0" max="100" value={form.taxPercent} onChange={(e2) => setForm({ ...form, taxPercent: e2.target.value })} /></label>

              <div className="full">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <strong style={{ fontSize: 14 }}>Line items</strong>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <select value={form.bundleId || ""} onChange={(e2) => { setForm((f) => ({ ...f, bundleId: e2.target.value })); applyBundle(e2.target.value); }} style={{ maxWidth: 200 }}>
                      <option value="">Add bundle…</option>
                      {products.filter((p) => p.type === "Bundle" || p.isBundle).map((b) => (
                        <option key={getId(b)} value={getId(b)}>{b.name} — {Number(b.salePrice || 0).toFixed(2)}</option>
                      ))}
                    </select>
                    <select value={form.packageId || ""} onChange={(e2) => { setForm((f) => ({ ...f, packageId: e2.target.value })); applyPackage(e2.target.value); }} style={{ maxWidth: 180 }}>
                      <option value="">Legacy package…</option>
                      {packages.map((pkg) => (
                        <option key={getId(pkg)} value={getId(pkg)}>{pkg.name} — {Number(pkg.totalPrice || 0).toFixed(2)}</option>
                      ))}
                    </select>
                    <button type="button" className="secondary-btn sm" onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, { description: "", quantity: 1, unitPrice: 0, kind: "part", product: "" }] }))}><Plus size={14} /> Line</button>
                  </div>
                </div>
                {formError && <div className="alert error" style={{ marginBottom: 8 }}><AlertCircle size={15} /> {formError}</div>}
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Product</th><th>Description</th><th>Type</th><th>Qty</th><th>Price</th><th>Total</th><th></th></tr></thead>
                    <tbody>
                      {form.lines.map((l, idx) => (
                        <tr key={idx}>
                          <td>
                            <select value={l.product || ""} onChange={(e2) => setLine(idx, "product", e2.target.value)}>
                              <option value="">Custom</option>
                              {products.map((p) => <option key={getId(p)} value={getId(p)}>{p.name}</option>)}
                            </select>
                          </td>
                          <td><input value={l.description} onChange={(e2) => setLine(idx, "description", e2.target.value)} required placeholder="Description" /></td>
                          <td>
                            <select value={l.kind || "part"} onChange={(e2) => setLine(idx, "kind", e2.target.value)} style={{ width: 96 }}>
                              <option value="part">Part</option>
                              <option value="service">Service</option>
                              <option value="labour">Labour</option>
                              <option value="other">Other</option>
                            </select>
                          </td>
                          <td><input type="number" min="0.01" step="0.01" value={l.quantity} onChange={(e2) => setLine(idx, "quantity", e2.target.value)} style={{ width: 72 }} /></td>
                          <td><input type="number" min="0" step="0.01" value={l.unitPrice} onChange={(e2) => setLine(idx, "unitPrice", e2.target.value)} style={{ width: 92 }} /></td>
                          <td><strong>{lineTotal(l).toFixed(2)}</strong></td>
                          <td>{form.lines.length > 1 && <button type="button" className="action-btn delete" onClick={() => setForm((f) => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }))}><X size={14} /></button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="estimate-totals">
                  <div><span>Subtotal</span><b>${subtotal.toFixed(2)}</b></div>
                  <div><span>Discount</span><b>−${discountAmount.toFixed(2)}</b></div>
                  <div><span>Tax</span><b>${taxAmount.toFixed(2)}</b></div>
                  <div className="estimate-grand"><span>Total</span><b>${grandTotal.toFixed(2)}</b></div>
                </div>
              </div>
              <label className="field full"><span>Notes for the customer</span><textarea rows={2} value={form.notes} onChange={(e2) => setForm({ ...form, notes: e2.target.value })} placeholder="Payment terms, warranty, validity…" /></label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : "Create estimate"}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* ------------- REVIEW / APPROVE MODAL ------------- */}
      {reviewing && (() => {
        const v = editMode && reviewDraft
          ? { lines: reviewDraft.lines, subtotal: reviewTotals.subtotal, discountAmount: reviewTotals.discountAmount, taxAmount: reviewTotals.taxAmount, total: reviewTotals.total }
          : { ...estimateView(reviewing) };
        const st = (reviewing.status || "").toLowerCase();
        const canDecide = canEdit && !["approved", "declined", "rejected"].includes(st);
        return (
          <Modal
            title={`Estimate ${refOfEstimate(reviewing)}`}
            subtitle={editMode ? "Adjust lines, prices and notes" : "Review the quote before sending it to the customer"}
            onClose={() => { setReviewing(null); setEditMode(false); }}
            size="lg"
          >
            <div style={{ padding: "16px 18px" }}>
              <div className="detail-grid">
                <div className="detail-item"><span className="detail-label">Customer</span><span className="detail-value">{clientNameOf(reviewing)}</span></div>
                <div className="detail-item"><span className="detail-label">Vehicle</span><span className="detail-value">{vehicleNameOf(reviewing)}</span></div>
                <div className="detail-item"><span className="detail-label">Status</span><span className="detail-value"><FlowStatusTag status={reviewing.status} /></span></div>
                <div className="detail-item"><span className="detail-label">Created</span><span className="detail-value">{reviewing.createdAt ? new Date(reviewing.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—"}</span></div>
                <div className="detail-item"><span className="detail-label">Valid until</span><span className="detail-value">{reviewing.validUntil || "—"}</span></div>
                <div className="detail-item"><span className="detail-label">Source</span><span className="detail-value">
                  {sourceInspectionOf(reviewing)
                    ? <button type="button" className="linked-record-chip" onClick={() => { const id = sourceInspectionOf(reviewing); setReviewing(null); navigate(`/inspections?view=${id}`); }}><FileText size={13} /> Inspection <ArrowUpRight size={12} /></button>
                    : <span className="tag tag-muted">Manual</span>}
                </span></div>
              </div>

              <div className="detail-section">
                <h4>Line items</h4>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Type</th><th>Description</th><th>Qty</th><th>Price</th><th>Total</th>{editMode && <th></th>}</tr></thead>
                    <tbody>
                      {(editMode ? reviewDraft.lines : v.lines).map((l, idx) => (
                        <tr key={idx}>
                          <td>{editMode
                            ? <select value={l.kind || "part"} onChange={(e2) => setDraftLine(idx, "kind", e2.target.value)} style={{ width: 92 }}>
                                <option value="part">Part</option><option value="service">Service</option><option value="labour">Labour</option><option value="other">Other</option>
                              </select>
                            : <span className={`tag ${l.kind === "service" || l.kind === "labour" ? "tag-sky" : "tag-violet"}`}>{l.kind === "service" ? "Service" : l.kind === "labour" ? "Labour" : l.kind === "other" ? "Other" : "Part"}</span>}
                          </td>
                          <td>{editMode
                            ? <input value={l.description} onChange={(e2) => setDraftLine(idx, "description", e2.target.value)} />
                            : <span className="cell-main">{l.description}</span>}
                          </td>
                          <td>{editMode
                            ? <input type="number" min="0.01" step="0.01" value={l.quantity} onChange={(e2) => setDraftLine(idx, "quantity", e2.target.value)} style={{ width: 70 }} />
                            : l.quantity}
                          </td>
                          <td>{editMode
                            ? <input type="number" min="0" step="0.01" value={l.unitPrice} onChange={(e2) => setDraftLine(idx, "unitPrice", e2.target.value)} style={{ width: 90 }} />
                            : `$${Number(l.unitPrice).toFixed(2)}`}
                          </td>
                          <td><strong>${(Number(l.quantity || 0) * Number(l.unitPrice || 0)).toFixed(2)}</strong></td>
                          {editMode && (
                            <td><button type="button" className="action-btn delete" onClick={() => setReviewDraft((d) => ({ ...d, lines: d.lines.filter((_, i) => i !== idx) }))}><X size={14} /></button></td>
                          )}
                        </tr>
                      ))}
                      {(editMode ? reviewDraft.lines : v.lines).length === 0 && (
                        <tr><td colSpan={editMode ? 6 : 5} className="table-empty-cell">No line items.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {editMode && (
                  <button type="button" className="secondary-btn sm" style={{ marginTop: 8 }} onClick={() => setReviewDraft((d) => ({ ...d, lines: [...d.lines, { description: "", quantity: 1, unitPrice: 0, kind: "part" }] }))}>
                    <Plus size={14} /> Add line
                  </button>
                )}
              </div>

              <div className="estimate-totals">
                <div><span>Subtotal</span><b>${v.subtotal.toFixed(2)}</b></div>
                {(editMode || Number(reviewing.discountPercent) > 0) && (
                  <div>
                    <span>Discount {editMode ? `(${reviewDraft.discountPercent}%)` : `(${reviewing.discountPercent}%)`}</span>
                    <b>−${v.discountAmount.toFixed(2)}</b>
                  </div>
                )}
                {(editMode || Number(reviewing.taxPercent) > 0) && (
                  <div>
                    <span>Tax {editMode ? `(${reviewDraft.taxPercent}%)` : `(${reviewing.taxPercent}%)`}</span>
                    <b>${v.taxAmount.toFixed(2)}</b>
                  </div>
                )}
                <div className="estimate-grand"><span>Total</span><b>${v.total.toFixed(2)}</b></div>
              </div>

              {(editMode || reviewing.notes) && (
                <div className="detail-section">
                  <h4>Notes</h4>
                  {editMode
                    ? <textarea rows={2} value={reviewDraft.notes} onChange={(e2) => setReviewDraft((d) => ({ ...d, notes: e2.target.value }))} style={{ width: "100%" }} />
                    : <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{reviewing.notes}</p>}
                </div>
              )}

              {reviewWO && (
                <div className="linked-records">
                  <span className="linked-records-title">Workflow</span>
                  <button type="button" className="linked-record-chip" onClick={() => { const id = getId(reviewWO); setReviewing(null); navigate(`/work-orders/${id}`); }}>
                    <ClipboardCheck size={14} />
                    <span>Work order <b>{reviewWO.sequence_number || reviewWO.orderNumber || getId(reviewWO)?.slice(-4)}</b></span>
                    <FlowStatusTag status={reviewWO.status} />
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              )}

              {reviewError && <div className="alert error page-alert"><AlertCircle size={16} /> {reviewError}</div>}
            </div>
            <div className="modal-actions">
              {editMode ? (
                <>
                  <button type="button" className="primary-btn" disabled={busyId === getId(reviewing)} onClick={saveReview}><Check size={15} /> Save changes</button>
                  <button type="button" className="secondary-btn" onClick={() => { setEditMode(false); setReviewError(""); }}>Cancel</button>
                </>
              ) : (
                <>
                  {canDecide && <button type="button" className="primary-btn" disabled={busyId === getId(reviewing)} onClick={() => approve(reviewing)}><Check size={15} /> Approve & release</button>}
                  {canDecide && <button type="button" className="danger-btn" disabled={busyId === getId(reviewing)} onClick={() => decline(reviewing)}><Ban size={15} /> Decline</button>}
                  {canEdit && st !== "approved" && st !== "declined" && st !== "rejected" && (
                    <button type="button" className="secondary-btn" onClick={startEdit}><Pencil size={15} /> Edit</button>
                  )}
                  {canAdmin && (
                    <button type="button" className="secondary-btn" disabled={busyId === getId(reviewing)} onClick={() => remove(reviewing)}><Trash2 size={15} /> Delete</button>
                  )}
                  <button type="button" className="secondary-btn" onClick={() => { setReviewing(null); setEditMode(false); }}>Close</button>
                </>
              )}
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

/* ===================== SUPPLIERS ===================== */
export function SuppliersPage({ user }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [saving, setSaving] = useState(false);
  const emptyForm = { name: "", company: "", contactPerson: "", phone: "", email: "", address: "", terms: "Net 30" };
  const [form, setForm] = useState(emptyForm);
  const canEdit = hasAtLeast(user, "supplier", "edit");
  const canDelete = hasAtLeast(user, "supplier", "admin");

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/suppliers"), api.get("/purchases")])
      .then(([sRes, pRes]) => {
        setItems(Array.isArray(sRes.data) ? sRes.data : unwrapList(sRes.data, ["suppliers", "items"]));
        setPurchases(Array.isArray(pRes.data) ? pRes.data : unwrapList(pRes.data, ["purchases", "items"]));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const supplierIdOf = (po) => String(getId(po.supplier) || po.supplierId || "");
  const posFor = (sid) => purchases.filter((p) => supplierIdOf(p) === String(sid) && p.status !== "Cancelled");
  const openPosFor = (sid) => posFor(sid).filter((p) => p.status !== "Received").length;
  const spendFor = (sid) => posFor(sid).reduce((s, p) => s + Number(p.total || 0), 0);

  const totalSpend = purchases.filter((p) => p.status !== "Cancelled").reduce((s, p) => s + Number(p.total || 0), 0);
  const openPOs = purchases.filter((p) => !["Received", "Cancelled"].includes(p.status)).length;
  const activeSuppliers = new Set(purchases.filter((p) => p.status !== "Cancelled").map((p) => supplierIdOf(p))).size;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((s) =>
      [s.name, s.company, s.contactPerson, s.phone, s.email]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [items, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  };
  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name || "",
      company: s.company || "",
      contactPerson: s.contactPerson || "",
      phone: s.phone || "",
      email: s.email || "",
      address: s.address || "",
      terms: s.terms || "Net 30",
    });
    setModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { notify.error("Supplier name is required."); return; }
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      if (editing) {
        await api.put(`/suppliers/${getId(editing)}`, payload);
        notify.success("Supplier updated");
      } else {
        await api.post("/suppliers", payload);
        notify.success("Supplier created");
      }
      setModal(false);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const remove = async (s) => {
    const open = openPosFor(getId(s));
    if (open > 0) {
      notify.error(`Cannot delete ${s.name} — ${open} open purchase order${open === 1 ? "" : "s"} must be received or cancelled first.`);
      return;
    }
    const ok = await confirmAction({
      title: `Delete ${s.name}?`,
      message: "The supplier record will be permanently removed. Past purchase history stays in Reports.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await api.delete(`/suppliers/${getId(s)}`);
      notify.success("Supplier deleted");
      if (detailId === getId(s)) setDetailId(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const importCsv = async (file) => {
    const text = await file.text();
    const { rows } = parseCsv(text);
    let ok = 0, fail = 0;
    for (const r of rows) {
      if (!r.name) { fail++; continue; }
      try {
        await api.post("/suppliers", { name: r.name, company: r.company || "", contactPerson: r.contactPerson || "", phone: r.phone || "", email: r.email || "", address: r.address || "", terms: r.terms || "Net 30" });
        ok++;
      } catch { fail++; }
    }
    notify.success(`Import: ${ok} created, ${fail} failed`);
    load();
  };

  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");
  const detail = detailId ? items.find((s) => getId(s) === String(detailId)) : null;
  const detailPos = detail ? posFor(getId(detail)) : [];
  const detailSpend = detail ? spendFor(getId(detail)) : 0;

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Suppliers</h2>
          <p>Parts and materials suppliers — contacts, payment terms and purchase spend</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="secondary-btn" onClick={() => downloadCsv("suppliers.csv", items.map((s) => ({ name: s.name, company: s.company, contactPerson: s.contactPerson, phone: s.phone, email: s.email, terms: s.terms, address: s.address })))}><Download size={16} /> Export</button>
          {canEdit && (
            <label className="secondary-btn" style={{ cursor: "pointer" }}>
              <Upload size={16} /> Import CSV
              <input type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
            </label>
          )}
          {canEdit && <button className="primary-btn" onClick={openCreate}><Plus size={17} /> Add Supplier</button>}
        </div>
      </section>

      <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 16 }}>
        <StatCard label="Total Suppliers" value={items.length} />
        <StatCard label="Purchase Spend" value={totalSpend.toFixed(0)} note="all non-cancelled POs" />
        <StatCard label="Open POs" value={openPOs} note="awaiting delivery" />
        <StatCard label="Active Suppliers" value={activeSuppliers} note="with purchase history" />
      </div>

      {loading ? <SkeletonTable rows={4} /> : filtered.length === 0 && !search ? (
        <section className="panel table-panel">
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No suppliers yet"
            text="Add suppliers to start purchasing parts and materials."
            action={canEdit ? (
              <button className="primary-btn" onClick={openCreate}><Plus size={17} /> Add Supplier</button>
            ) : null}
          />
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search suppliers by name, company, contact or phone..." />
              {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
            </div>
            <span className="result-count">{filtered.length} of {items.length} {items.length === 1 ? "supplier" : "suppliers"}</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Contact</th>
                  <th>Email</th>
                  <th>Terms</th>
                  <th>Purchase Orders</th>
                  <th>Total Spend</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const open = openPosFor(getId(s));
                  return (
                    <tr key={getId(s)} className="row-click" onClick={() => setDetailId(getId(s))}>
                      <td>
                        <strong>{s.name}</strong>
                        {s.company && <div className="cell-sub">{s.company}</div>}
                      </td>
                      <td>
                        {s.contactPerson || s.phone || "—"}
                        {s.contactPerson && s.phone && <div className="cell-sub">{s.phone}</div>}
                      </td>
                      <td>{s.email || "—"}</td>
                      <td><span className="tag tag-blue">{s.terms || "—"}</span></td>
                      <td>
                        <strong>{posFor(getId(s)).length}</strong>
                        {open > 0 && <span className="tag tag-amber" style={{ marginLeft: 6 }}>{open} open</span>}
                      </td>
                      <td><strong>{spendFor(getId(s)).toFixed(2)}</strong></td>
                      <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          <button className="action-btn" title="View profile & purchase history" onClick={() => setDetailId(getId(s))}><Eye size={14} /></button>
                          {canEdit && <button className="action-btn edit" title="Edit" onClick={() => openEdit(s)}><Pencil size={14} /></button>}
                          {canDelete && <button className="action-btn delete" title="Delete" onClick={() => remove(s)}><Trash2 size={14} /></button>}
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
          title={editing ? `Edit ${editing.name}` : "New Supplier"}
          subtitle="Contact details, payment terms and address"
          size="lg"
          onClose={() => !saving && setModal(false)}
        >
          <form onSubmit={save} style={{ padding: "16px 18px" }}>
            <div className="detail-grid">
              <label className="field" style={{ margin: 0 }}>
                <span>Supplier name *</span>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. AutoZone Pro Commercial" />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Contact person</span>
                <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} placeholder="e.g. David Miller" />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Company</span>
                <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Phone</span>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Email</span>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Payment terms</span>
                <select value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })}>
                  <option>COD</option>
                  <option>Net 7</option>
                  <option>Net 15</option>
                  <option>Net 30</option>
                  <option>Net 60</option>
                </select>
              </label>
              <label className="field full" style={{ margin: 0, gridColumn: "1 / -1" }}>
                <span>Address</span>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button type="button" className="secondary-btn" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create supplier"}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal
          title={detail.name}
          subtitle={`${detail.company || "Supplier"} · ${detail.terms || "No terms set"}`}
          size="lg"
          onClose={() => setDetailId(null)}
        >
          <div style={{ padding: "16px 18px" }}>
            <div className="detail-grid" style={{ marginBottom: 16 }}>
              <div className="detail-item"><span className="detail-label">Contact person</span><span className="detail-value">{detail.contactPerson || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Phone</span><span className="detail-value">{detail.phone || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Email</span><span className="detail-value">{detail.email || "—"}</span></div>
              <div className="detail-item"><span className="detail-label">Address</span><span className="detail-value">{detail.address || "—"}</span></div>
            </div>

            <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 16 }}>
              <StatCard label="Purchase Orders" value={detailPos.length} />
              <StatCard label="Open" value={openPosFor(getId(detail))} />
              <StatCard label="Total Spend" value={detailSpend.toFixed(2)} />
            </div>

            <strong style={{ fontSize: 13 }}>Purchase history</strong>
            {detailPos.length === 0 ? (
              <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>No purchase orders from this supplier yet.</p>
            ) : (
              <div className="table-wrap" style={{ marginTop: 8, border: "1px solid var(--border)", borderRadius: 10 }}>
                <table>
                  <thead>
                    <tr><th>PO Number</th><th>Order date</th><th>Items</th><th>Total</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {detailPos.map((p) => (
                      <tr key={getId(p)}>
                        <td><strong>{p.poNumber || p.sequence_number || "—"}</strong></td>
                        <td>{fmtDate(p.orderDate || p.createdAt)}</td>
                        <td>{(p.items || p.lines || []).length}</td>
                        <td>{Number(p.total || 0).toFixed(2)}</td>
                        <td><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              {canEdit && (
                <button className="primary-btn" onClick={() => navigate(`/purchases?supplier=${getId(detail)}`)}>
                  <Plus size={16} /> New purchase order
                </button>
              )}
              <button className="secondary-btn" onClick={() => setDetailId(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ===================== PURCHASES ===================== */
export function PurchasesPage({ user }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modal, setModal] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ supplier: "", lines: [{ product: "", name: "", quantity: 1, unitCost: 0 }] });
  const canEdit = hasAtLeast(user, "purchase", "edit");
  const canDelete = hasAtLeast(user, "purchase", "admin");

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/purchases"), api.get("/suppliers"), api.get("/products")])
      .then(([pRes, sRes, prRes]) => {
        setItems(Array.isArray(pRes.data) ? pRes.data : unwrapList(pRes.data, ["purchases", "items"]));
        setSuppliers(Array.isArray(sRes.data) ? sRes.data : unwrapList(sRes.data, ["suppliers", "items"]));
        setProducts(unwrapList(prRes.data, ["products", "items"]).filter((p) => p.type === "Storable" || !p.type));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  /* Deep-link support: /purchases?supplier=.. (from a supplier profile) */
  useEffect(() => {
    const preSupplier = searchParams.get("supplier");
    if (preSupplier) {
      setForm({ supplier: preSupplier, lines: [{ product: "", name: "", quantity: 1, unitCost: 0 }] });
      setModal(true);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const supplierNameOf = (po) =>
    po.supplierName ||
    suppliers.find((s) => String(getId(s)) === String(getId(po.supplier)))?.name ||
    (typeof po.supplier === "object" ? po.supplier?.name : "") ||
    "—";
  const productNameOf = (l) => l.name || products.find((p) => String(getId(p)) === String(l.productId || l.product))?.name || "Item";
  const stockOf = (pid) => Number(products.find((p) => String(getId(p)) === String(pid))?.stockQuantity || 0);

  const isOpen = (p) => ["Ordered", "Pending", "Partially Received"].includes(p.status);
  const stats = useMemo(() => {
    const s = { total: items.length, open: 0, received: 0, value: 0 };
    items.forEach((p) => {
      if (isOpen(p)) s.open++;
      if (p.status === "Received") s.received++;
      if (p.status !== "Cancelled") s.value += Number(p.total || 0);
    });
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((p) => {
      const hay = `${p.poNumber || p.sequence_number || ""} ${supplierNameOf(p)}`.toLowerCase();
      const matchesQ = !q || hay.includes(q);
      const matchesStatus = !statusFilter || (statusFilter === "Open" ? isOpen(p) : p.status === statusFilter);
      return matchesQ && matchesStatus;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, search, statusFilter, suppliers]);

  const setLine = (idx, field, val) => {
    setForm((f) => {
      const lines = f.lines.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, [field]: val };
        if (field === "product" && val) {
          const p = products.find((x) => getId(x) === val);
          if (p) { next.name = p.name; next.unitCost = p.costPrice || 0; }
        }
        return next;
      });
      return { ...f, lines };
    });
  };
  const lineTotal = (l) => Math.round(Number(l.quantity || 0) * Number(l.unitCost || 0) * 100) / 100;
  const poTotal = form.lines.reduce((s, l) => s + lineTotal(l), 0);

  const openCreate = () => {
    setForm({ supplier: "", lines: [{ product: "", name: "", quantity: 1, unitCost: 0 }] });
    setModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.supplier) { notify.error("Please select a supplier."); return; }
    const bad = form.lines.find((l) => !l.product || !(Number(l.quantity) > 0));
    if (bad) { notify.error("Every line needs a product and a quantity greater than 0."); return; }
    setSaving(true);
    try {
      const sup = suppliers.find((s) => String(getId(s)) === String(form.supplier));
      await api.post("/purchases", {
        supplier: form.supplier,
        supplierName: sup?.name || "",
        lines: form.lines.map((l) => ({
          product: l.product, name: l.name || "Item",
          quantity: Number(l.quantity) || 1, unitCost: Number(l.unitCost) || 0,
        })),
        status: "Ordered",
      });
      notify.success("Purchase order created — receive it to add stock to inventory");
      setModal(false);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const receive = async (po) => {
    const ok = await confirmAction({
      title: `Receive ${po.poNumber || "purchase order"}?`,
      message: "All items on this order will be added to inventory stock and a stock movement will be recorded.",
      confirmLabel: "Receive & update stock",
    });
    if (!ok) return;
    try {
      await api.post(`/purchases/${getId(po)}/receive`, {});
      notify.success("Purchase received — inventory stock updated");
      setDetailId(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const cancelPo = async (po) => {
    const ok = await confirmAction({
      title: `Cancel ${po.poNumber || "purchase order"}?`,
      message: "Cancelled orders keep their history but no stock will be received.",
      tone: "danger",
      confirmLabel: "Cancel order",
    });
    if (!ok) return;
    try {
      await api.put(`/purchases/${getId(po)}`, { status: "Cancelled", cancelledAt: new Date().toISOString() });
      notify.success("Purchase order cancelled");
      setDetailId(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const remove = async (po) => {
    const ok = await confirmAction({
      title: `Delete ${po.poNumber || "purchase order"}?`,
      message: "This permanently removes the purchase order record.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await api.delete(`/purchases/${getId(po)}`);
      notify.success("Purchase order deleted");
      setDetailId(null);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");
  const detail = detailId ? items.find((p) => getId(p) === String(detailId)) : null;

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Purchase Orders</h2>
          <p>Order parts from suppliers and receive them into inventory</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="secondary-btn" onClick={() => downloadCsv("purchases.csv", items.map((p) => ({
            ref: p.poNumber || p.sequence_number, supplier: supplierNameOf(p), orderDate: p.orderDate || p.createdAt, total: p.total, status: p.status,
          })))}><Download size={16} /> Export CSV</button>
          {canEdit && <button className="primary-btn" onClick={openCreate}><Plus size={17} /> New PO</button>}
        </div>
      </section>

      <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginBottom: 16 }}>
        <StatCard label="Total POs" value={stats.total} />
        <StatCard label="Open" value={stats.open} note="ordered / pending" />
        <StatCard label="Received" value={stats.received} />
        <StatCard label="Spend" value={stats.value.toFixed(0)} note="excludes cancelled" />
      </div>

      {loading ? <SkeletonTable rows={4} /> : filtered.length === 0 && !search && !statusFilter ? (
        <section className="panel table-panel">
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No purchase orders yet"
            text="Create a multi-line PO to restock parts — receiving it updates inventory automatically."
            action={canEdit ? (
              <button className="primary-btn" onClick={openCreate}><Plus size={17} /> New PO</button>
            ) : null}
          />
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by PO number or supplier..." />
              {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
            </div>
            <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="Open">Open</option>
              <option value="Ordered">Ordered</option>
              <option value="Pending">Pending</option>
              <option value="Partially Received">Partially Received</option>
              <option value="Received">Received</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <span className="result-count">{filtered.length} of {items.length} POs</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Supplier</th>
                  <th>Order date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={getId(p)} className="row-click" onClick={() => setDetailId(getId(p))}>
                    <td><strong>{p.poNumber || p.sequence_number || "—"}</strong></td>
                    <td>{supplierNameOf(p)}</td>
                    <td>{fmtDate(p.orderDate || p.createdAt)}</td>
                    <td>{(p.items || p.lines || []).length}</td>
                    <td><strong>{Number(p.total || 0).toFixed(2)}</strong></td>
                    <td><StatusBadge status={p.status} /></td>
                    <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                      <div className="row-actions">
                        {canEdit && isOpen(p) && (
                          <button className="secondary-btn sm" title="Receive all items into inventory" onClick={() => receive(p)}>Receive</button>
                        )}
                        <button className="action-btn" title="View" onClick={() => setDetailId(getId(p))}><Eye size={14} /></button>
                        {canDelete && <button className="action-btn delete" title="Delete" onClick={() => remove(p)}><Trash2 size={14} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modal && (
        <Modal
          title="New Purchase Order"
          subtitle="Pick a supplier, add part lines, then receive to update inventory"
          size="lg"
          onClose={() => !saving && setModal(false)}
        >
          <form onSubmit={save} style={{ padding: "16px 18px" }}>
            <div className="detail-grid" style={{ marginBottom: 14 }}>
              <label className="field" style={{ margin: 0 }}>
                <span>Supplier *</span>
                <select required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}>
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => <option key={getId(s)} value={getId(s)}>{s.name}{s.terms ? ` — ${s.terms}` : ""}</option>)}
                </select>
              </label>
              <div className="detail-item">
                <span className="detail-label">Order date</span>
                <span className="detail-value">{new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 13 }}>Items</strong>
              <button type="button" className="secondary-btn sm" onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, { product: "", name: "", quantity: 1, unitCost: 0 }] }))}>
                <Plus size={14} /> Add line
              </button>
            </div>
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table>
                <thead>
                  <tr><th>Product</th><th>Qty</th><th>Unit cost</th><th>Total</th><th></th></tr>
                </thead>
                <tbody>
                  {form.lines.map((l, idx) => (
                    <tr key={idx}>
                      <td>
                        <select required value={l.product} onChange={(e) => setLine(idx, "product", e.target.value)}>
                          <option value="">Select product</option>
                          {products.map((p) => <option key={getId(p)} value={getId(p)}>{p.name} (stock: {Number(p.stockQuantity || 0)})</option>)}
                        </select>
                      </td>
                      <td><input type="number" min="1" step="1" value={l.quantity} onChange={(e) => setLine(idx, "quantity", e.target.value)} style={{ width: 70 }} /></td>
                      <td><input type="number" min="0" step="0.01" value={l.unitCost} onChange={(e) => setLine(idx, "unitCost", e.target.value)} style={{ width: 90 }} /></td>
                      <td><strong>{lineTotal(l).toFixed(2)}</strong></td>
                      <td>
                        {form.lines.length > 1 && (
                          <button type="button" className="action-btn delete" title="Remove line" onClick={() => setForm((f) => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }))}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ textAlign: "right", marginTop: 10, fontSize: 14 }}>
              Grand total <strong style={{ marginLeft: 8 }}>{poTotal.toFixed(2)}</strong>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button type="button" className="secondary-btn" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : "Create PO"}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal
          title={detail.poNumber || detail.sequence_number || "Purchase order"}
          subtitle={`${supplierNameOf(detail)} · ordered ${fmtDate(detail.orderDate || detail.createdAt)}`}
          size="lg"
          onClose={() => setDetailId(null)}
        >
          <div style={{ padding: "16px 18px" }}>
            <div className="detail-grid" style={{ marginBottom: 14 }}>
              <div className="detail-item"><span className="detail-label">Status</span><span className="detail-value"><StatusBadge status={detail.status} /></span></div>
              <div className="detail-item"><span className="detail-label">Order date</span><span className="detail-value">{fmtDate(detail.orderDate || detail.createdAt)}</span></div>
              <div className="detail-item"><span className="detail-label">Received</span><span className="detail-value">{detail.receivedDate ? fmtDate(detail.receivedDate) : "Not yet received"}</span></div>
              <div className="detail-item"><span className="detail-label">Grand total</span><span className="detail-value"><strong>{Number(detail.total || 0).toFixed(2)}</strong></span></div>
            </div>

            <div className="table-wrap" style={{ border: "1px solid var(--border)", borderRadius: 10 }}>
              <table>
                <thead>
                  <tr><th>Item</th><th>Qty</th><th>Unit cost</th><th>Line total</th></tr>
                </thead>
                <tbody>
                  {(detail.items || detail.lines || []).map((l, i) => (
                    <tr key={i}>
                      <td>{productNameOf(l)}</td>
                      <td>{Number(l.quantity || 0)}</td>
                      <td>{Number(l.unitCost || 0).toFixed(2)}</td>
                      <td><strong>{Number(l.total ?? lineTotal(l)).toFixed(2)}</strong></td>
                    </tr>
                  ))}
                  {(detail.items || detail.lines || []).length === 0 && (
                    <tr><td colSpan={4} className="table-empty-cell">No line items recorded.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end", flexWrap: "wrap" }}>
              {canDelete && (
                <button className="action-btn delete" onClick={() => remove(detail)}><Trash2 size={14} /> Delete</button>
              )}
              {canEdit && isOpen(detail) && (
                <button className="secondary-btn" onClick={() => cancelPo(detail)}>Cancel order</button>
              )}
              {canEdit && isOpen(detail) && (
                <button className="primary-btn" onClick={() => receive(detail)}>Receive & update stock</button>
              )}
              <button className="secondary-btn" onClick={() => setDetailId(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ===================== REMINDERS ===================== */
const REMINDER_TYPES = ["Oil Change", "Brake Service", "General Service", "Inspection", "Tire Rotation", "Registration Renewal", "Custom"];
const NOTIFICATION_METHODS = ["SMS", "Email", "SMS & Email", "Phone Call"];

export function RemindersPage({ user }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [clients, setClients] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    client: "", fleet: "", type: "General Service", customLabel: "", dueDate: "", notificationMethod: "SMS & Email", notes: "", status: "Upcoming",
  });
  const canEdit = hasAtLeast(user, "reminder", "edit");

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/reminders"), api.get("/clients"), api.get("/fleet")])
      .then(([rRes, cRes, fRes]) => {
        setItems(Array.isArray(rRes.data) ? rRes.data : unwrapList(rRes.data, ["reminders", "items"]));
        setClients(unwrapList(cRes.data, ["clients", "items"]));
        setFleet(Array.isArray(fRes.data) ? fRes.data : unwrapList(fRes.data, ["fleet", "fleets", "items"]));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  /* ---------- resolvers: stored ids, embedded names, legacy schemas ---------- */
  const clientNameOf = (r) => {
    const c = clients.find((x) => String(getId(x)) === String(getId(r.client)));
    return c?.name || r.clientName || r.client?.name || "—";
  };
  const vehicleLabelOf = (r) => {
    const v = fleet.find((x) => String(getId(x)) === String(getId(r.fleet)));
    if (v) return [v.registrationNumber || v.plate, [v.make || v.manufacturer, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "—";
    return r.vehicleName || (typeof r.fleet === "object" ? r.fleet?.registrationNumber : "") || "—";
  };
  const typeOf = (r) => r.type || r.reminderType || "General Service";

  const effectiveStatus = (r) => {
    const st = r.status || "Pending";
    if (st === "Completed" || st === "Cancelled") return st;
    if (st === "Pending") return "Upcoming";
    if (r.dueDate) {
      const due = new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (!Number.isNaN(due.getTime()) && due < today) return "Overdue";
    }
    return st;
  };

  const dueInfo = (r) => {
    if (!r.dueDate || ["Completed", "Cancelled"].includes(effectiveStatus(r))) return null;
    const due = new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (Number.isNaN(due.getTime())) return null;
    const days = Math.round((due - today) / 86400000);
    if (days < 0) return { text: `${-days} day${-days === 1 ? "" : "s"} overdue`, tone: "var(--danger-ink, #dc2626)" };
    if (days === 0) return { text: "Due today", tone: "var(--warning-ink, #d97706)" };
    if (days === 1) return { text: "tomorrow", tone: "var(--warning-ink, #d97706)" };
    if (days <= 7) return { text: `in ${days} days`, tone: "var(--muted)" };
    return { text: `in ${days} days`, tone: "var(--muted)" };
  };

  const stats = useMemo(() => {
    const s = { total: items.length, upcoming: 0, overdue: 0, completed: 0 };
    items.forEach((r) => {
      const st = effectiveStatus(r);
      if (st === "Upcoming" || st === "Due") s.upcoming++;
      else if (st === "Overdue") s.overdue++;
      else if (st === "Completed") s.completed++;
    });
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((r) => {
        const hay = `${clientNameOf(r)} ${vehicleLabelOf(r)} ${typeOf(r)} ${r.notes || ""}`.toLowerCase();
        const matchesQ = !q || hay.includes(q);
        const matchesStatus = !statusFilter || effectiveStatus(r) === statusFilter;
        const matchesType = !typeFilter || typeOf(r) === typeFilter;
        return matchesQ && matchesStatus && matchesType;
      })
      .sort((a, b) => {
        const ao = effectiveStatus(a) === "Overdue" ? 0 : 1;
        const bo = effectiveStatus(b) === "Overdue" ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return String(a.dueDate || "").localeCompare(String(b.dueDate || ""));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, search, statusFilter, typeFilter, clients, fleet]);

  const filteredFleet = form.client
    ? fleet.filter((v) => String(getId(v.client) || v.clientId || v.client_id) === String(form.client))
    : fleet;

  const openCreate = () => {
    setEditingId(null);
    setForm({ client: "", fleet: "", type: "General Service", customLabel: "", dueDate: "", notificationMethod: "SMS & Email", notes: "", status: "Upcoming" });
    setModal(true);
  };

  const openEdit = (r) => {
    setEditingId(getId(r));
    setForm({
      client: getId(r.client) || "",
      fleet: getId(r.fleet) || "",
      type: REMINDER_TYPES.includes(typeOf(r)) ? typeOf(r) : "Custom",
      customLabel: r.customLabel || (REMINDER_TYPES.includes(typeOf(r)) ? "" : typeOf(r)),
      dueDate: r.dueDate ? String(r.dueDate).slice(0, 10) : "",
      notificationMethod: r.notificationMethod || "SMS & Email",
      notes: r.notes || "",
      status: r.status === "Pending" ? "Upcoming" : (r.status || "Upcoming"),
    });
    setModal(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.client || !form.fleet || !form.dueDate) {
      notify.error("Client, vehicle and due date are required.");
      return;
    }
    setSaving(true);
    try {
      const clientObj = clients.find((c) => String(getId(c)) === String(form.client));
      const vehObj = fleet.find((v) => String(getId(v)) === String(form.fleet));
      const payload = {
        client: form.client,
        clientName: clientObj?.name || "",
        fleet: form.fleet,
        vehicleName: vehObj ? `${vehObj.registrationNumber || ""} (${[vehObj.make || vehObj.manufacturer, vehObj.model].filter(Boolean).join(" ")})`.trim() : "",
        type: form.type,
        reminderType: form.type === "Custom" ? (form.customLabel || "Custom") : form.type,
        customLabel: form.customLabel,
        dueDate: form.dueDate,
        notificationMethod: form.notificationMethod,
        notes: form.notes,
        status: form.status,
      };
      if (editingId) {
        await api.put(`/reminders/${editingId}`, payload);
        notify.success("Reminder updated");
      } else {
        await api.post("/reminders", payload);
        notify.success("Reminder created");
      }
      setModal(false);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const markComplete = async (r) => {
    try {
      await api.put(`/reminders/${getId(r)}`, { status: "Completed", completedAt: new Date().toISOString() });
      notify.success(`Reminder completed — ${clientNameOf(r)} · ${vehicleLabelOf(r)}`);
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const notifyCustomer = async (r) => {
    try {
      await api.post(`/reminders/${getId(r)}/notify`);
      notify.success(`Notification queued to ${clientNameOf(r)} via ${r.notificationMethod || "SMS & Email"}`);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    }
  };

  const bookAppointment = (r) => {
    navigate(`/appointments?action=add&client=${getId(r.client)}&fleet=${getId(r.fleet)}&service=${encodeURIComponent(typeOf(r))}`);
  };

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Service Reminders</h2>
          <p>Track due services per vehicle, notify customers and book follow-up appointments</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="secondary-btn" onClick={() => downloadCsv("reminders.csv", items.map((r) => ({
            customer: clientNameOf(r), vehicle: vehicleLabelOf(r), type: typeOf(r), dueDate: r.dueDate, status: effectiveStatus(r),
          })))}><Download size={16} /> Export CSV</button>
          {canEdit && (
            <button className="primary-btn" onClick={openCreate}><Plus size={16} /> New Reminder</button>
          )}
        </div>
      </section>

      <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12, marginBottom: 16 }}>
        <div className="metric-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("")}>
          <div className="metric-value">{stats.total}</div>
          <div className="metric-label">Total</div>
        </div>
        <div className="metric-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("Upcoming")}>
          <div className="metric-value">{stats.upcoming}</div>
          <div className="metric-label">Upcoming / Due</div>
        </div>
        <div className="metric-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("Overdue")}>
          <div className="metric-value" style={{ color: stats.overdue > 0 ? "var(--danger-ink, #dc2626)" : undefined }}>{stats.overdue}</div>
          <div className="metric-label">Overdue</div>
        </div>
        <div className="metric-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("Completed")}>
          <div className="metric-value">{stats.completed}</div>
          <div className="metric-label">Completed</div>
        </div>
      </div>

      {loading ? <SkeletonTable rows={4} /> : filtered.length === 0 && !search && !statusFilter && !typeFilter ? (
        <section className="panel table-panel">
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No reminders yet"
            text="Create service reminders per vehicle — they surface on the dashboard so nothing slips through."
            action={canEdit ? (
              <button className="primary-btn" onClick={openCreate}><Plus size={16} /> New Reminder</button>
            ) : null}
          />
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by customer, vehicle, type or notes..." />
              {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
            </div>
            <select className="filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type">
              <option value="">All types</option>
              {REMINDER_TYPES.map((t) => <option key={t} value={t}>{t === "Custom" ? "Custom" : t}</option>)}
            </select>
            <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Due">Due</option>
              <option value="Overdue">Overdue</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <span className="result-count">{filtered.length} of {items.length} reminders</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Service</th>
                  <th>Due date</th>
                  <th>Notify via</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const info = dueInfo(r);
                  const st = effectiveStatus(r);
                  const open = !["Completed", "Cancelled"].includes(st);
                  return (
                    <tr key={getId(r)} className="row-click" onClick={() => canEdit && openEdit(r)}>
                      <td><strong>{clientNameOf(r)}</strong></td>
                      <td>{vehicleLabelOf(r)}</td>
                      <td>{typeOf(r)}{r.type === "Custom" && r.customLabel ? ` — ${r.customLabel}` : ""}</td>
                      <td>
                        {r.dueDate ? new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—"}
                        {info && <div className="cell-sub" style={{ color: info.tone }}>{info.text}</div>}
                      </td>
                      <td>{r.notificationMethod || "—"}</td>
                      <td><StatusBadge status={st} /></td>
                      <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          {canEdit && open && (
                            <button className="secondary-btn sm" title="Book a follow-up appointment with the details prefilled" onClick={() => bookAppointment(r)}>
                              Book
                            </button>
                          )}
                          {canEdit && open && (
                            <button className="action-btn" title="Send notification" onClick={() => notifyCustomer(r)}><Bell size={14} /></button>
                          )}
                          {canEdit && open && (
                            <button className="action-btn edit" title="Edit" onClick={() => openEdit(r)}><Pencil size={14} /></button>
                          )}
                          {canEdit && open && (
                            <button className="action-btn" title="Mark completed" onClick={() => markComplete(r)}><Check size={14} /></button>
                          )}
                          {!open && canEdit && (
                            <button className="action-btn edit" title="Edit" onClick={() => openEdit(r)}><Pencil size={14} /></button>
                          )}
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
          title={editingId ? "Edit reminder" : "New reminder"}
          subtitle="Service due date, customer notification and booking"
          size="lg"
          onClose={() => !saving && setModal(false)}
        >
          <form onSubmit={submit} style={{ padding: "16px 18px" }}>
            <div className="detail-grid">
              <label className="field" style={{ margin: 0 }}>
                <span>Client *</span>
                <select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value, fleet: "" })}>
                  <option value="">Select client</option>
                  {clients.map((c) => <option key={getId(c)} value={getId(c)}>{c.name}</option>)}
                </select>
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Vehicle *</span>
                <select required value={form.fleet} onChange={(e) => setForm({ ...form, fleet: e.target.value })}>
                  <option value="">Select vehicle</option>
                  {filteredFleet.map((v) => <option key={getId(v)} value={getId(v)}>{v.registrationNumber || v.plate || getId(v)}</option>)}
                </select>
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Service type</span>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  {REMINDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              {form.type === "Custom" && (
                <label className="field" style={{ margin: 0 }}>
                  <span>Custom label</span>
                  <input value={form.customLabel} onChange={(e) => setForm({ ...form, customLabel: e.target.value })} placeholder="e.g. Transmission flush" />
                </label>
              )}
              <label className="field" style={{ margin: 0 }}>
                <span>Due date *</span>
                <input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Notify via</span>
                <select value={form.notificationMethod} onChange={(e) => setForm({ ...form, notificationMethod: e.target.value })}>
                  {NOTIFICATION_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <label className="field" style={{ margin: 0 }}>
                <span>Status</span>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Due">Due</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>
              <label className="field" style={{ margin: 0, gridColumn: "1 / -1" }}>
                <span>Notes</span>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button type="button" className="secondary-btn" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Create reminder"}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ===================== TIME TRACKING ===================== */
export function TimeTrackingPage({ user }) {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [empFilter, setEmpFilter] = useState("");
  const [form, setForm] = useState({ employee: "", action: "job_labour", job: "", notes: "", hours: "" });
  const canEdit = hasAtLeast(user, "timetracking", "edit");

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/time-entries"), api.get("/employees"), api.get("/work-orders")])
      .then(([tRes, eRes, wRes]) => {
        setItems(Array.isArray(tRes.data) ? tRes.data : unwrapList(tRes.data, ["timeEntries", "items"]));
        setEmployees(Array.isArray(eRes.data) ? eRes.data : unwrapList(eRes.data, ["employees", "items"]));
        setWorkOrders(unwrapList(wRes.data, ["workOrders", "items"]));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const entryMins = (t) => (t.durationMinutes != null ? Number(t.durationMinutes) : t.hours != null ? Number(t.hours) * 60 : 0);
  const durationFmt = (mins) => {
    if (!mins) return "—";
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h ${m ? `${m}m` : ""}`.trim() : `${m}m`;
  };
  const employeeNameOf = (t) => {
    const e = employees.find((x) => String(getId(x)) === String(getId(t.employee)));
    return t.employeeName || e?.name || t.employee?.name || "—";
  };
  const jobLabelOf = (t) => {
    if (t.jobRef) return t.jobRef;
    const wo = workOrders.find((w) => String(getId(w)) === String(t.jobId || t.jobCard));
    if (wo) return `${wo.orderNumber || wo.sequence_number || "WO"} — ${wo.vehicleName || wo.clientName || ""}`.trim();
    return "";
  };
  const actionOf = (t) => (t.action ? t.action.replace(/_/g, " ") : t.jobRef || t.jobId || t.jobCard ? "job labour" : "—");
  const startedOf = (t) =>
    t.startedAt
      ? new Date(t.startedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
      : t.date
        ? new Date(`${t.date}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
        : "—";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((t) => {
        const hay = `${employeeNameOf(t)} ${jobLabelOf(t)} ${t.description || ""} ${t.notes || ""} ${actionOf(t)}`.toLowerCase();
        const matchesQ = !q || hay.includes(q);
        const matchesEmp = !empFilter || String(getId(t.employee)) === String(empFilter);
        return matchesQ && matchesEmp;
      })
      .sort((a, b) => String(b.startedAt || `${b.date || ""}T23:59`).localeCompare(String(a.startedAt || `${a.date || ""}T23:59`)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, search, empFilter, employees, workOrders]);

  const totalMins = filtered.reduce((s, t) => s + entryMins(t), 0);
  const totalAllMins = items.reduce((s, t) => s + entryMins(t), 0);

  const perTech = useMemo(() => {
    const map = {};
    items.forEach((t) => {
      const key = String(getId(t.employee));
      if (!map[key]) map[key] = { id: key, name: employeeNameOf(t), mins: 0, entries: 0 };
      map[key].mins += entryMins(t);
      map[key].entries += 1;
    });
    return Object.values(map).sort((a, b) => b.mins - a.mins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, employees]);

  const maxTechMins = perTech.reduce((m, t) => Math.max(m, t.mins), 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.employee) { notify.error("Please select a technician."); return; }
    setSaving(true);
    try {
      const emp = employees.find((x) => getId(x) === form.employee);
      const wo = workOrders.find((w) => getId(w) === form.job);
      await api.post("/time-entries", {
        employee: form.employee,
        employeeName: emp?.name || "",
        action: form.action,
        jobId: form.job || null,
        jobRef: wo ? `${wo.orderNumber || wo.sequence_number || "WO"} — ${wo.vehicleName || wo.clientName || ""}`.trim() : "",
        notes: form.notes,
        hours: Number(form.hours) > 0 ? Number(form.hours) : undefined,
        durationMinutes: Number(form.hours) > 0 ? Math.round(Number(form.hours) * 60) : undefined,
        startedAt: new Date().toISOString(),
        date: new Date().toISOString().slice(0, 10),
      });
      notify.success("Time entry recorded");
      setForm({ employee: "", action: "job_labour", job: "", notes: "", hours: "" });
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message);
    } finally { setSaving(false); }
  };

  const openJobs = workOrders.filter((w) => !["Completed", "Cancelled"].includes(w.status));

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Time Tracking</h2>
          <p>Clock-ins, job labour hours and technician workload</p>
        </div>
        <button className="secondary-btn" onClick={() => downloadCsv("time-entries.csv", items.map((t) => ({
          employee: employeeNameOf(t), action: actionOf(t), job: jobLabelOf(t), started: t.startedAt || t.date, minutes: entryMins(t), notes: t.description || t.notes || "",
        })))}><Download size={16} /> Export CSV</button>
      </section>

      <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginBottom: 16 }}>
        <StatCard label="Entries" value={items.length} />
        <StatCard label="Hours logged" value={(totalAllMins / 60).toFixed(1)} note="all records" />
        <StatCard label="Filtered hours" value={(totalMins / 60).toFixed(1)} note={`${filtered.length} entries`} />
        <StatCard label="Technicians" value={perTech.length} note="with logged time" />
      </div>

      <div className="dashboard-grid" style={{ gridTemplateColumns: "1fr", marginBottom: 18 }}>
        <div className="panel" style={{ padding: "16px 18px" }}>
          <div className="panel-heading" style={{ padding: 0, marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Technician workload</h3>
            <span className="tag tag-muted">hours from time entries & job labour</span>
          </div>
          {perTech.length === 0 ? (
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>No time recorded yet — entries appear here as technicians log work.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {perTech.map((t) => (
                <div key={t.id} style={{ display: "grid", gridTemplateColumns: "160px 1fr 110px", alignItems: "center", gap: 12 }}>
                  <strong style={{ fontSize: 13 }}>{t.name}</strong>
                  <div style={{ height: 8, borderRadius: 4, background: "var(--surface-2)", border: "1px solid var(--border)", overflow: "hidden" }}>
                    <div style={{ width: `${maxTechMins ? Math.round((t.mins / maxTechMins) * 100) : 0}%`, height: "100%", background: "var(--primary-ink, #0f766e)" }} />
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--muted)", textAlign: "right" }}>
                    <strong style={{ color: "var(--text)" }}>{(t.mins / 60).toFixed(1)}h</strong> · {t.entries} entr{t.entries === 1 ? "y" : "ies"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="panel" style={{ padding: "16px 18px", marginBottom: 16 }}>
          <div className="panel-heading" style={{ padding: 0, marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Record time</h3>
          </div>
          <form onSubmit={submit} className="form-grid">
            <label className="field" style={{ margin: 0 }}>
              <span>Technician *</span>
              <select required value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })}>
                <option value="">Select technician</option>
                {employees.filter((e2) => e2.status !== "inactive").map((e2) => <option key={getId(e2)} value={getId(e2)}>{e2.name}{e2.designation ? ` — ${e2.designation}` : ""}</option>)}
              </select>
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>Activity</span>
              <select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>
                <option value="job_labour">Job labour</option>
                <option value="clock_in">Clock In</option>
                <option value="clock_out">Clock Out</option>
                <option value="job_start">Job Start</option>
                <option value="job_pause">Job Pause</option>
                <option value="job_complete">Job Complete</option>
              </select>
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>Duration (hours)</span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })}
                placeholder={["clock_in", "clock_out"].includes(form.action) ? "Optional" : "e.g. 1.5"}
              />
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>Linked job (optional)</span>
              <select value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })}>
                <option value="">No specific job</option>
                {openJobs.map((w) => (
                  <option key={getId(w)} value={getId(w)}>{w.orderNumber || "WO"} — {w.vehicleName || w.clientName || ""}</option>
                ))}
              </select>
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>Notes</span>
              <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="What was worked on?" />
            </label>
            <div className="form-actions" style={{ display: "flex", alignItems: "flex-end" }}>
              <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : "Record entry"}</button>
            </div>
          </form>
        </div>
      )}

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by technician, job or notes..." />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
          <select className="filter-select" value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} aria-label="Filter by technician">
            <option value="">All technicians</option>
            {employees.map((e2) => <option key={getId(e2)} value={getId(e2)}>{e2.name}</option>)}
          </select>
          <span className="result-count">{filtered.length} of {items.length} entries</span>
        </div>
        {loading ? <SkeletonTable rows={4} /> : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No time entries yet"
            text="Record clock-ins and job labour hours — hours roll up per technician and feed Reports."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Activity</th>
                  <th>Job</th>
                  <th>Started</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={getId(t)}>
                    <td><strong>{employeeNameOf(t)}</strong>{(t.description || t.notes) && <div className="cell-sub">{t.description || t.notes}</div>}</td>
                    <td style={{ textTransform: "capitalize" }}>{actionOf(t)}</td>
                    <td>{jobLabelOf(t) || "—"}</td>
                    <td>{startedOf(t)}</td>
                    <td><strong>{durationFmt(entryMins(t))}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}


/* ===================== REPORTS ===================== */
const REPORT_PALETTE = { green: "#16a34a", amber: "#d97706", red: "#dc2626", blue: "#2563eb", slate: "#64748b", violet: "#7c3aed" };

export function ReportsPage({ user }) {
  const [loading, setLoading] = useState(true);
  const [dateMode, setDateMode] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [stats, setStats] = useState({
    clients: 0, vehicles: 0, appointments: 0, inspections: 0, estimates: 0,
    jobs: 0, jobsOpen: 0, jobsClosed: 0, products: 0, lowStock: 0,
    purchases: 0, purchaseSpend: 0, reminders: 0, remindersOverdue: 0,
    invoices: 0, invoicedValue: 0, revenueCollected: 0, outstanding: 0,
    partialCount: 0, unpaidCount: 0, paidCount: 0,
    woCounts: {}, inventoryValue: 0,
  });
  const [recentJobs, setRecentJobs] = useState([]);
  const [pendingInvoices, setPendingInvoices] = useState([]);
  const [cashflow, setCashflow] = useState([]);
  const [techProductivity, setTechProductivity] = useState([]);

  const inRange = (raw) => {
    if (dateMode === "all" || !raw) return true;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dateMode === "today") {
      return d >= startToday && d < new Date(startToday.getTime() + 86400000);
    }
    if (dateMode === "week") {
      const day = startToday.getDay();
      const mon = new Date(startToday);
      mon.setDate(mon.getDate() + (day === 0 ? -6 : 1 - day));
      const sun = new Date(mon);
      sun.setDate(sun.getDate() + 7);
      return d >= mon && d < sun;
    }
    if (dateMode === "month") {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    if (dateMode === "custom") {
      if (fromDate) {
        const f = new Date(fromDate);
        f.setHours(0, 0, 0, 0);
        if (d < f) return false;
      }
      if (toDate) {
        const t = new Date(toDate);
        t.setHours(23, 59, 59, 999);
        if (d > t) return false;
      }
      return true;
    }
    return true;
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const safe = async (path, keys = []) => {
          try {
            const { data } = await api.get(path);
            return Array.isArray(data) ? data : (keys.map((k) => data?.[k]).find(Array.isArray) || data?.data || []);
          } catch { return []; }
        };
        const [clients, fleet, apts, ins, est, jobs, products, purchases, reminders, invoices, workOrders, timeEntries, employees] = await Promise.all([
          safe("/clients", ["clients", "items"]),
          safe("/fleet", ["fleet", "items", "vehicles"]),
          safe("/appointments"),
          safe("/inspections"),
          safe("/estimates"),
          safe("/repairing", ["repairing", "repairs", "items"]),
          safe("/products", ["products", "items"]),
          safe("/purchases"),
          safe("/reminders"),
          safe("/invoices", ["invoices", "items"]),
          safe("/work-orders", ["workOrders", "items"]),
          safe("/time-entries", ["timeEntries", "items"]),
          safe("/employees", ["employees", "items"]),
        ]);

        const jobsInRange = jobs.filter((j) => inRange(j.close_datetime || j.createdAt));
        const invInRange = invoices.filter((inv) => inRange(inv.invoice?.issued_date || inv.createdAt));
        const purchInRange = purchases.filter((p) => inRange(p.createdAt || p.orderDate) && p.status !== "Cancelled");
        const woInRange = workOrders.filter((w) => inRange(w.createdAt || w.startDate));

        let invoicedValue = 0;
        let revenueCollected = 0;
        let outstanding = 0;
        let partialCount = 0, unpaidCount = 0, paidCount = 0;
        const pending = [];

        // Outstanding & status: all invoices that still have balance (not filtered by issue date only —
        // use invInRange for "invoices in period" for invoiced value; outstanding uses current balances
        // of those invoices issued in period).
        invInRange.forEach((row) => {
          const inv = row.invoice || row;
          const total = Number(inv.total_amount ?? inv.total ?? 0);
          const paid = Number(inv.paid_amount ?? 0);
          const status = inv.payment_status || (paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "unpaid");
          invoicedValue += total;
          const due = Math.max(total - paid, 0);
          outstanding += due;
          if (status === "paid") paidCount++;
          else if (status === "partial") { partialCount++; pending.push(row); }
          else { unpaidCount++; pending.push(row); }
        });

        // Collected revenue = sum of payment amounts whose paid_at falls in the selected period
        // (not merely invoices issued in the period). This reconciles with payment history.
        invoices.forEach((row) => {
          const inv = row.invoice || row;
          const payments = Array.isArray(inv.payments) ? inv.payments : [];
          payments.forEach((p) => {
            if (!inRange(p.paid_at)) return;
            // Count cash applied to the invoice (exclude pure credit portion for "collected")
            const amt = Number(p.amount || 0);
            const credit = Number(p.credit_applied || 0);
            revenueCollected += Math.max(amt - credit, 0);
          });
        });

        const purchaseSpend = purchInRange.reduce(
          (sum, p) => sum + Number(p.total || p.grandTotal || p.subtotal || 0),
          0
        );

        // Cash flow over the last 6 months (fixed window — independent of the period filter)
        const monthLabel = (d) => d.toLocaleDateString(undefined, { month: "short" });
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: monthLabel(d), revenue: 0, spend: 0 });
        }
        const revByMonth = {};
        invoices.forEach((row) => {
          const inv = row.invoice || row;
          (Array.isArray(inv.payments) ? inv.payments : []).forEach((p) => {
            if (!p.paid_at) return;
            const dt = new Date(p.paid_at);
            if (Number.isNaN(dt.getTime())) return;
            const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
            revByMonth[key] = (revByMonth[key] || 0) + Math.max(Number(p.amount || 0) - Number(p.credit_applied || 0), 0);
          });
        });
        const spendByMonth = {};
        purchases.filter((p) => p.status !== "Cancelled").forEach((p) => {
          const dt = new Date(p.orderDate || p.createdAt);
          if (Number.isNaN(dt.getTime())) return;
          const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
          spendByMonth[key] = (spendByMonth[key] || 0) + Number(p.total || p.grandTotal || p.subtotal || 0);
        });
        const cashflowData = months.map((m) => ({
          month: m.label,
          revenue: Math.round(revByMonth[m.key] || 0),
          spend: Math.round(spendByMonth[m.key] || 0),
        }));

        // Technician productivity within the selected period
        const prodMap = {};
        timeEntries.filter((t) => inRange(t.startedAt || (t.date ? `${t.date}T12:00:00` : null))).forEach((t) => {
          const emp = employees.find((e) => String(e._id || e.id) === String(t.employee));
          const name = t.employeeName || emp?.name || (typeof t.employee === "object" ? t.employee?.name : "") || "Unknown";
          const mins = t.durationMinutes != null ? Number(t.durationMinutes) : (t.hours != null ? Number(t.hours) * 60 : 0);
          if (!prodMap[name]) prodMap[name] = { name, entries: 0, mins: 0, rate: 0 };
          prodMap[name].entries += 1;
          prodMap[name].mins += mins;
          if (emp && Number(emp.hourlyRate) > 0) {
            prodMap[name].rate = Number(emp.hourlyRate);
          }
        });
        const productivity = Object.values(prodMap)
          .map((p) => ({ ...p, hours: p.mins / 60, cost: (p.mins / 60) * p.rate }))
          .sort((a, b) => b.mins - a.mins);

        const woCounts = { Draft: 0, Pending: 0, "In Progress": 0, Completed: 0, Cancelled: 0 };
        woInRange.forEach((w) => { if (woCounts[w.status] !== undefined) woCounts[w.status] += 1; });

        const inventoryValue = products.reduce(
          (sum, p) => sum + (Number(p.stockQuantity || 0) * Number(p.costPrice || 0)),
          0
        );

        const s = {
          clients: clients.length,
          vehicles: fleet.length,
          appointments: apts.filter((a) => inRange(a.scheduledAt || a.createdAt)).length,
          inspections: ins.filter((i) => inRange(i.createdAt)).length,
          estimates: est.filter((e) => inRange(e.createdAt)).length,
          jobs: jobsInRange.length,
          jobsOpen: jobs.filter((j) => !["Closed", "closed", "Completed", "Cancelled"].includes(j.status)).length,
          jobsClosed: jobsInRange.filter((j) => ["Closed", "closed", "Completed"].includes(j.status)).length,
          products: products.length,
          lowStock: products.filter((p) => p.type !== "Service" && Number(p.stockQuantity ?? p.quantity ?? 0) <= Number(p.minimumStockLevel ?? 0)).length,
          purchases: purchInRange.length,
          purchaseSpend,
          reminders: reminders.length,
          remindersOverdue: reminders.filter((r) => {
            const st = r.status || "Pending";
            if (st === "Completed" || st === "Cancelled") return false;
            if (r.dueDate) {
              const due = new Date(`${String(r.dueDate).slice(0, 10)}T00:00:00`);
              const today = new Date(); today.setHours(0, 0, 0, 0);
              return !Number.isNaN(due.getTime()) && due < today;
            }
            return st === "Overdue";
          }).length,
          invoices: invInRange.length,
          invoicedValue,
          revenueCollected,
          outstanding,
          partialCount,
          unpaidCount,
          paidCount,
          woCounts,
          inventoryValue,
        };

        if (!cancelled) {
          setStats(s);
          setRecentJobs(jobs.slice(0, 8));
          setPendingInvoices(pending.slice(0, 10));
          setCashflow(cashflowData);
          setTechProductivity(productivity);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [dateMode, fromDate, toDate]);

  const exportSummary = () => {
    downloadCsv("report-summary.csv", [
      { metric: "Invoiced value", value: stats.invoicedValue.toFixed(2) },
      { metric: "Collected (paid)", value: stats.revenueCollected.toFixed(2) },
      { metric: "Outstanding", value: stats.outstanding.toFixed(2) },
      { metric: "Purchase spend", value: stats.purchaseSpend.toFixed(2) },
      { metric: "Inventory stock value", value: stats.inventoryValue.toFixed(2) },
      { metric: "Customers", value: stats.clients },
      { metric: "Vehicles", value: stats.vehicles },
      { metric: "Appointments", value: stats.appointments },
      { metric: "Inspections", value: stats.inspections },
      { metric: "Estimates", value: stats.estimates },
      { metric: "Jobs (period)", value: stats.jobs },
      { metric: "Open jobs", value: stats.jobsOpen },
      { metric: "Low stock items", value: stats.lowStock },
      { metric: "Overdue reminders", value: stats.remindersOverdue },
    ]);
  };

  const paymentData = [
    { name: "Paid", value: stats.paidCount, color: REPORT_PALETTE.green },
    { name: "Partial", value: stats.partialCount, color: REPORT_PALETTE.amber },
    { name: "Unpaid", value: stats.unpaidCount, color: REPORT_PALETTE.red },
  ].filter((d) => d.value > 0);

  const woData = Object.entries(stats.woCounts || {})
    .map(([name, value]) => ({ name, value }))
    .filter((d) => d.value > 0);

  return (
    <div className="page-wrap">
      <section className="page-heading">
        <div>
          <h2>Reports</h2>
          <p>Live figures from every module — money, jobs, inventory and technician productivity</p>
        </div>
        <button className="secondary-btn" onClick={exportSummary}><Download size={16} /> Export summary CSV</button>
      </section>

      <div className="filters-panel" style={{ marginBottom: 16 }}>
        <div className="filters-row">
          <label className="field">
            <span>Period</span>
            <select value={dateMode} onChange={(e) => setDateMode(e.target.value)}>
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
              <option value="custom">Custom range</option>
            </select>
          </label>
          {dateMode === "custom" && (
            <>
              <label className="field">
                <span>From</span>
                <input type="date" value={fromDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setFromDate(e.target.value)} />
              </label>
              <label className="field">
                <span>To</span>
                <input type="date" value={toDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setToDate(e.target.value)} />
              </label>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={4} />
      ) : (
        <>
          <div className="metrics-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginBottom: 20 }}>
            <StatCard label="Collected revenue" value={stats.revenueCollected.toFixed(0)} note={`${stats.paidCount} invoices fully paid`} />
            <StatCard label="Invoiced value" value={stats.invoicedValue.toFixed(0)} note={`${stats.invoices} invoices in period`} />
            <StatCard label="Outstanding" value={stats.outstanding.toFixed(0)} note={`${stats.unpaidCount} unpaid · ${stats.partialCount} partial`} />
            <StatCard label="Parts spend" value={stats.purchaseSpend.toFixed(0)} note={`${stats.purchases} purchase orders`} />
            <StatCard label="Stock value" value={stats.inventoryValue.toFixed(0)} note={`${stats.lowStock} items at/below min`} />
          </div>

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
                    <Tooltip formatter={(value, name) => [Number(value).toFixed(0), name === "revenue" ? "Revenue" : "Parts spend"]} cursor={{ fill: "var(--surface-2)" }} />
                    <Legend formatter={(v) => (v === "revenue" ? "Revenue collected" : "Parts spend")} />
                    <Bar dataKey="revenue" fill={REPORT_PALETTE.green} radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="spend" fill={REPORT_PALETTE.red} radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <div className="chart-panel-icon"><DollarSign size={16} /></div>
                  <div>
                    <h3>Payment status</h3>
                    <span>Invoices issued in the selected period</span>
                  </div>
                </div>
              </div>
              {paymentData.length === 0 ? (
                <div className="chart-empty"><DollarSign size={22} /> No invoices in this period</div>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={paymentData} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="82%" paddingAngle={3} strokeWidth={0}>
                        {paymentData.map((d) => <Cell key={d.name} fill={d.color} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [`${v} invoice${v === 1 ? "" : "s"}`, n]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <div className="chart-panel-icon"><ClipboardList size={16} /></div>
                  <div>
                    <h3>Work orders by status</h3>
                    <span>Created in the selected period</span>
                  </div>
                </div>
              </div>
              {woData.length === 0 ? (
                <div className="chart-empty"><ClipboardList size={22} /> No work orders in this period</div>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={woData} layout="vertical" margin={{ left: 8, right: 18, top: 6, bottom: 6 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11, fill: "var(--text-2)" }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "var(--surface-2)" }} formatter={(v) => [v, "Work orders"]} />
                      <Bar dataKey="value" fill="var(--primary-ink)" radius={[0, 6, 6, 0]} maxBarSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <div className="chart-panel-icon"><Clock size={16} /></div>
                  <div>
                    <h3>Technician productivity</h3>
                    <span>Logged hours in the selected period</span>
                  </div>
                </div>
              </div>
              {techProductivity.length === 0 ? (
                <div className="chart-empty"><Clock size={22} /> No time logged in this period</div>
              ) : (
                <div style={{ padding: "10px 18px 18px" }}>
                  <table className="data-table" style={{ width: "100%" }}>
                    <thead>
                      <tr><th>Technician</th><th>Entries</th><th>Hours</th><th>Est. labour cost</th></tr>
                    </thead>
                    <tbody>
                      {techProductivity.map((p) => (
                        <tr key={p.name}>
                          <td><strong>{p.name}</strong></td>
                          <td>{p.entries}</td>
                          <td>{p.hours.toFixed(1)}</td>
                          <td>{p.rate > 0 ? p.cost.toFixed(0) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <h3 style={{ margin: "6px 0 8px" }}>Operations</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginBottom: 16 }}>
            <StatCard label="Customers" value={stats.clients} />
            <StatCard label="Vehicles" value={stats.vehicles} />
            <StatCard label="Appointments" value={stats.appointments} />
            <StatCard label="Inspections" value={stats.inspections} />
            <StatCard label="Estimates" value={stats.estimates} />
            <StatCard label="Repair jobs (period)" value={stats.jobs} note={`${stats.jobsClosed} closed`} />
            <StatCard label="Open jobs" value={stats.jobsOpen} />
            <StatCard label="Products" value={stats.products} />
            <StatCard label="Low stock" value={stats.lowStock} />
            <StatCard label="Reminders" value={stats.reminders} note={`${stats.remindersOverdue} overdue`} />
          </div>

          {pendingInvoices.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginTop: 0 }}>Pending / partial payments</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Paid</th>
                      <th>Due</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingInvoices.map((row) => {
                      const inv = row.invoice || {};
                      const total = Number(inv.total_amount || 0);
                      const paid = Number(inv.paid_amount || 0);
                      return (
                        <tr key={getId(row)}>
                          <td>{inv.invoice_number || row.sequence_number}</td>
                          <td>{row.client?.name || "—"}</td>
                          <td>{total.toFixed(2)}</td>
                          <td>{paid.toFixed(2)}</td>
                          <td>{Math.max(total - paid, 0).toFixed(2)}</td>
                          <td><StatusBadge status={inv.payment_status || "unpaid"} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Recent Job Cards</h3>
            {recentJobs.length === 0 ? (
              <EmptyState icon={<ClipboardList size={20} />} title="No jobs yet" text="Jobs will appear here after you create repairs or approve estimates." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Customer</th>
                      <th>Vehicle</th>
                      <th>Status</th>
                      <th>Estimate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentJobs.map((j) => (
                      <tr key={getId(j)}>
                        <td>{j.sequence_number || "—"}</td>
                        <td>{j.client?.name || j.client_id || "—"}</td>
                        <td>{j.fleet?.registrationNumber || j.fleet_id || "—"}</td>
                        <td><StatusBadge status={j.status} /></td>
                        <td>{Number(j.estimate_total || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}


/* ===================== VEHICLE EXIT / DELIVERY ===================== */
const EXIT_CHECKLIST = [
  { key: "repairsCompleted", label: "All repairs completed" },
  { key: "finalInspectionDone", label: "Final inspection done" },
  { key: "customerApproval", label: "Customer approval obtained" },
  { key: "invoiceSettled", label: "Invoice / payment settled" },
  { key: "documentsReady", label: "Documents ready for handover" },
  { key: "replacedPartsReturned", label: "Replaced parts returned / retained" },
  { key: "problemsReported", label: "Reported problems documented" },
  { key: "repairSummaryShared", label: "Repair summary shared with customer" },
  { key: "warrantyExplained", label: "Warranty terms explained" },
  { key: "customerHandoverConfirmed", label: "Customer handover confirmed" },
];

export function VehicleExitsPage({ user }) {
  const canEdit = hasAtLeast(user, "workorder", "edit");
  const [items, setItems] = useState([]);
  const [clients, setClients] = useState([]);
  const [fleets, setFleets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const empty = {
    client: "",
    fleet: "",
    status: "In Progress",
    repairsCompleted: false,
    finalInspectionDone: false,
    customerApproval: false,
    invoiceSettled: false,
    documentsReady: false,
    replacedPartsReturned: false,
    problemsReported: false,
    repairSummaryShared: false,
    warrantyExplained: false,
    customerHandoverConfirmed: false,
    repairSummary: "",
    reportedProblems: "",
    warrantyNotes: "",
    handoverNotes: "",
    notes: "",
  };
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/vehicle-exits");
      setItems(unwrapList(data, ["items", "vehicleExits"]));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load vehicle exits.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    api.get("/clients").then(({ data }) => setClients(unwrapList(data, ["clients", "items"]))).catch(() => {});
    api.get("/fleets").then(({ data }) => setFleets(unwrapList(data, ["fleets", "fleet", "items"]))).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      client: getId(item.client),
      fleet: getId(item.fleet),
      status: item.status || "In Progress",
      repairsCompleted: !!item.repairsCompleted,
      finalInspectionDone: !!item.finalInspectionDone,
      customerApproval: !!item.customerApproval,
      invoiceSettled: !!item.invoiceSettled,
      documentsReady: !!item.documentsReady,
      replacedPartsReturned: !!item.replacedPartsReturned,
      problemsReported: !!item.problemsReported,
      repairSummaryShared: !!item.repairSummaryShared,
      warrantyExplained: !!item.warrantyExplained,
      customerHandoverConfirmed: !!item.customerHandoverConfirmed,
      repairSummary: item.repairSummary || "",
      reportedProblems: item.reportedProblems || "",
      warrantyNotes: item.warrantyNotes || "",
      handoverNotes: item.handoverNotes || "",
      notes: item.notes || "",
    });
    setModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!form.client || !form.fleet) {
      notify.error("Client and vehicle are required.");
      return;
    }
    if (form.status === "Delivered" && !form.customerHandoverConfirmed) {
      notify.error("Tick “Customer handover confirmed” on the checklist before marking the exit as Delivered.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/vehicle-exits/${getId(editing)}`, form);
        notify.success("Vehicle exit updated.");
      } else {
        await api.post("/vehicle-exits", form);
        notify.success("Vehicle exit created.");
      }
      setModal(false);
      await load();
    } catch (err) {
      notify.error(err.response?.data?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const checklistProgress = (item) => {
    const done = EXIT_CHECKLIST.filter((c) => item[c.key]).length;
    return `${done}/${EXIT_CHECKLIST.length}`;
  };

  const clientFleets = form.client
    ? fleets.filter((f) => getId(f.client) === form.client || !f.client)
    : fleets;

  const exitClientName = (item) => {
    const id = getId(item.client);
    const rec = clients.find((c) => getId(c) === id);
    return item.client?.name || rec?.name || id || "—";
  };
  const exitVehicleLabel = (item) => {
    const id = getId(item.fleet);
    const rec = fleets.find((f) => getId(f) === id);
    if (item.fleet?.registrationNumber) return item.fleet.registrationNumber;
    return rec?.registrationNumber || rec?.make || id || "—";
  };

  /* A record that is ALREADY Delivered is read-only; selecting Delivered on a live checklist must still be savable */
  const locked = editing?.status === "Delivered";

  const filteredExits = useMemo(() => {
    const q = search.toLowerCase().trim();
    return items.filter((item) => {
      const hay = [item.gatePassNumber, exitClientName(item), exitVehicleLabel(item)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return (!q || hay.includes(q)) && (!statusFilter || item.status === statusFilter);
    });
  }, [items, search, statusFilter]);

  return (
    <div>
      <section className="page-heading">
        <div>
          <span className="eyebrow">DELIVERY</span>
          <h2>
            Vehicle Exit
            {!canEdit && <span className="tag tag-muted access-badge">View only</span>}
          </h2>
          <p>Complete the delivery checklist before handing the vehicle back to the customer. Marking an exit Delivered checks the vehicle out of the workshop.</p>
        </div>
        {canEdit && (
          <button className="primary-btn" onClick={openCreate}>
            <Plus size={18} /> New Exit Checklist
          </button>
        )}
      </section>

      <div className="metrics-row">
        <div className="metric-card metric-card--primary">
          <div className="metric-value">{items.length}</div>
          <div className="metric-label">Total Exit Checklists</div>
          <div className="metric-note muted">All time</div>
        </div>
        <div className="metric-card metric-card--amber">
          <div className="metric-value">{items.filter((x) => x.status === "In Progress").length}</div>
          <div className="metric-label">In Progress</div>
          <div className="metric-note muted">Checklist being completed</div>
        </div>
        <div className="metric-card metric-card--violet">
          <div className="metric-value">{items.filter((x) => x.status === "Ready for Delivery").length}</div>
          <div className="metric-label">Ready for Delivery</div>
          <div className="metric-note muted">Awaiting customer handover</div>
        </div>
        <div className="metric-card metric-card--success">
          <div className="metric-value">{items.filter((x) => x.status === "Delivered").length}</div>
          <div className="metric-label">Delivered</div>
          <div className="metric-note muted">Vehicles handed back</div>
        </div>
      </div>

      {error && (
        <div className="alert error page-alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {loading ? (
        <SkeletonTable rows={4} />
      ) : items.length === 0 ? (
        <section className="panel table-panel">
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No vehicle exits yet"
            text="Create an exit checklist when a job is ready for delivery — it records repairs, customer handover and the gate pass."
            action={
              canEdit ? (
                <button className="secondary-btn" onClick={openCreate}>
                  <Plus size={17} /> New Exit Checklist
                </button>
              ) : null
            }
          />
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by gate pass, customer or vehicle..."
              />
              {search && (
                <button onClick={() => setSearch("")}>
                  <X size={15} />
                </button>
              )}
            </div>
            <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Ready for Delivery">Ready for Delivery</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <span className="result-count">
              {filteredExits.length} of {items.length} {items.length === 1 ? "exit" : "exits"}
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Gate Pass</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Checklist</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExits.map((item) => {
                  const done = EXIT_CHECKLIST.filter((c) => item[c.key]).length;
                  const pct = Math.round((done / EXIT_CHECKLIST.length) * 100);
                  return (
                    <tr key={getId(item)} className="row-click" onClick={() => openEdit(item)}>
                      <td><strong>{item.gatePassNumber || item.sequence_number || "—"}</strong></td>
                      <td>{exitClientName(item)}</td>
                      <td>{exitVehicleLabel(item)}</td>
                      <td style={{ minWidth: 120 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{done}/{EXIT_CHECKLIST.length}</span>
                        <div style={{ height: 5, borderRadius: 3, background: "var(--surface-2)", border: "1px solid var(--border)", marginTop: 4, overflow: "hidden" }}>
                          <div style={{ width: `${pct}%`, height: "100%", background: pct === 100 ? "var(--success-ink, #16a34a)" : "var(--info-ink, #2563eb)" }} />
                        </div>
                      </td>
                      <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—"}</td>
                      <td><StatusBadge status={item.status} /></td>
                      <td className="actions-col">
                        <button className="action-btn" onClick={(e) => { e.stopPropagation(); openEdit(item); }}>
                          <Eye size={14} /> Open
                        </button>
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
          title={editing ? `Exit ${editing.gatePassNumber || editing.sequence_number || ""}` : "New Vehicle Exit"}
          subtitle="Delivery checklist, handover notes and gate pass"
          size="lg"
          onClose={() => !saving && setModal(false)}
        >
          <form onSubmit={save} style={{ padding: "16px 18px" }}>
            {!editing && (
              <div className="detail-grid" style={{ marginBottom: 14 }}>
                <label className="field" style={{ margin: 0 }}>
                  <span>Client *</span>
                  <select value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value, fleet: "" })} required>
                    <option value="">Select client</option>
                    {clients.map((c) => (
                      <option key={getId(c)} value={getId(c)}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="field" style={{ margin: 0 }}>
                  <span>Vehicle *</span>
                  <select value={form.fleet} onChange={(e) => setForm({ ...form, fleet: e.target.value })} required>
                    <option value="">Select vehicle</option>
                    {clientFleets.map((f) => (
                      <option key={getId(f)} value={getId(f)}>{f.registrationNumber || f.model || getId(f)}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div style={{ marginTop: editing ? 0 : 6 }}>
              <strong style={{ fontSize: 13 }}>Delivery checklist</strong>
              <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                {EXIT_CHECKLIST.map((c) => (
                  <label key={c.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: canEdit && !locked ? "pointer" : "default" }}>
                    <input
                      type="checkbox"
                      checked={!!form[c.key]}
                      disabled={!canEdit || locked}
                      onChange={(e) => setForm({ ...form, [c.key]: e.target.checked })}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>

            <label className="field" style={{ marginTop: 12 }}>
              <span>Repair summary</span>
              <textarea rows={2} value={form.repairSummary} onChange={(e) => setForm({ ...form, repairSummary: e.target.value })} disabled={!canEdit || locked} />
            </label>
            <label className="field">
              <span>Reported problems</span>
              <textarea rows={2} value={form.reportedProblems} onChange={(e) => setForm({ ...form, reportedProblems: e.target.value })} disabled={!canEdit || locked} />
            </label>
            <label className="field">
              <span>Warranty notes</span>
              <textarea rows={2} value={form.warrantyNotes} onChange={(e) => setForm({ ...form, warrantyNotes: e.target.value })} disabled={!canEdit || locked} />
            </label>
            <label className="field">
              <span>Handover notes</span>
              <textarea rows={2} value={form.handoverNotes} onChange={(e) => setForm({ ...form, handoverNotes: e.target.value })} disabled={!canEdit || locked} />
            </label>

            {canEdit && !locked && (
              <label className="field">
                <span>Status</span>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="In Progress">In Progress</option>
                  <option value="Ready for Delivery">Ready for Delivery</option>
                  <option value="Delivered">Delivered (requires customer handover confirmed)</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button type="button" className="secondary-btn" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              {canEdit && !locked && (
                <button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving…" : "Save exit"}</button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

