import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  CarFront,
  Check,
  ChevronDown,
  Plus,
  Save,
  Users,
  X
} from "lucide-react";

import api from "../services/api";
import { toast as notify, confirmAction } from "../ui/kit";
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  OTHER_COUNTRIES,
  PRIORITY_COUNTRIES,
  cleanNational,
  formatPhone,
  getCountryByIso,
  getCountryByName,
  parsePhone,
  phoneKey,
  validateNational,
} from "../data/geoData";
import "./ClientForm.css";

/* =========================================================
   CLIENT TABS — "All Client Info | Add Client Info"
========================================================= */

export function ClientTabs({ canEdit = true }) {
  const cls = ({ isActive }) => `client-tab${isActive ? " active" : ""}`;
  return (
    <nav className="client-tabs" aria-label="Client Info management">
      <NavLink to="/clients" end className={cls}>
        <Users size={16} /> All Client Info
      </NavLink>
      {canEdit && (
        <NavLink to="/clients/new" className={cls}>
          <Plus size={16} /> Add Client Info
        </NavLink>
      )}
    </nav>
  );
}

/* =========================================================
   HELPERS & VALIDATION
========================================================= */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { name: 100, email: 254, city: 80, address: 250, notes: 500 };
const CUSTOM_CITY = "__custom_city__";

const makeEmptyVehicle = () => ({
  id: `veh_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
  make: "",
  model: "",
  year: new Date().getFullYear().toString(),
  registrationNumber: "",
  vin: "",
  mileage: "",
  color: "",
  transmission: "Automatic",
  fuelType: "Petrol",
  notes: ""
});

const makeEmpty = () => {
  const pk = getCountryByName(DEFAULT_COUNTRY);
  return {
    name: "",
    email: "",
    dialIso: pk.iso,
    phone: "",
    country: pk.name,
    city: "",
    address: "",
    notes: "",
    vehicles: [makeEmptyVehicle()]
  };
};

const sortText = (list) => [...list].sort((a, b) => a.localeCompare(b));

function validate(form) {
  const errors = {};
  const name = form.name.trim();
  const email = form.email.trim();

  if (!name) errors.name = "Enter the client's full name.";
  else if (name.length < 2) errors.name = "Name must be at least 2 characters.";
  else if (name.length > LIMITS.name) errors.name = `Name can be at most ${LIMITS.name} characters.`;

  const phoneError = validateNational(form.phone, getCountryByIso(form.dialIso));
  if (phoneError) errors.phone = phoneError;

  if (email && !EMAIL_RE.test(email)) errors.email = "Enter a valid email address, like name@example.com.";
  else if (email.length > LIMITS.email) errors.email = "Email address is too long.";

  if (!form.country) errors.country = "Select a country.";
  if (form.city.length > LIMITS.city) errors.city = `City can be at most ${LIMITS.city} characters.`;
  if (form.address.length > LIMITS.address) errors.address = `Address can be at most ${LIMITS.address} characters.`;
  if (form.notes.length > LIMITS.notes) errors.notes = `Notes can be at most ${LIMITS.notes} characters.`;

  return errors;
}

/* =========================================================
   FIELD WRAPPER
========================================================= */

function Field({ id, label, required, error, hint, counter, full, children }) {
  return (
    <div className={`field cf-field${full ? " cf-full" : ""}${error ? " has-error" : ""}`}>
      <label className="cf-label" htmlFor={id}>
        {label}
        {required ? <em aria-hidden="true"> *</em> : <span className="cf-optional"> (optional)</span>}
      </label>
      {children}
      {(error || hint || counter) && (
        <div className="cf-meta">
          {error ? (
            <small id={`${id}-msg`} className="cf-error">{error}</small>
          ) : hint ? (
            <small id={`${id}-msg`} className="cf-hint">{hint}</small>
          ) : (
            <span />
          )}
          {counter}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   ADD / EDIT CLIENT INFO PAGE
========================================================= */

export default function ClientFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(makeEmpty);
  const [extraVehicles, setExtraVehicles] = useState([]);
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");

  const [existing, setExisting] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [customCities, setCustomCities] = useState([]);
  const [addingCity, setAddingCity] = useState(false);
  const [cityDraft, setCityDraft] = useState("");
  const [cityError, setCityError] = useState("");

  const initialRef = useRef(JSON.stringify(makeEmpty()));
  const leavingRef = useRef(false);
  const cityInputRef = useRef(null);

  /* ---------- load existing clients & manufacturers ---------- */
  useEffect(() => {
    let alive = true;
    api.get("/clients").then(({ data }) => {
      if (!alive) return;
      const list = Array.isArray(data) ? data : data?.clients || data?.items || [];
      setExisting(list);
    }).catch(() => {});

    api.get("/manufacturers").then(({ data }) => {
      if (!alive) return;
      const list = Array.isArray(data) ? data : data?.manufacturers || data?.items || [];
      setManufacturers(list);
    }).catch(() => {});

    return () => { alive = false; };
  }, []);

  /* ---------- load the client being edited ---------- */
  useEffect(() => {
    if (!isEdit) {
      const fresh = makeEmpty();
      setForm(fresh);
      setExtraVehicles([]);
      initialRef.current = JSON.stringify(fresh);
      setTouched({});
      setLoading(false);
      setLoadError("");
      return;
    }

    let alive = true;
    setLoading(true);
    setLoadError("");

    api.get(`/clients/${id}`).then(({ data: c }) => {
      if (!alive) return;
      const countryObj = getCountryByName(c.country);
      const parsed = parsePhone(c.phone, countryObj?.iso);
      const dialCountry = parsed.country || countryObj || getCountryByName(DEFAULT_COUNTRY);
      const clientVehicles = Array.isArray(c.vehicles) && c.vehicles.length > 0
        ? c.vehicles.map((v) => ({
            id: v._id || v.id || makeEmptyVehicle().id,
            make: v.make || v.manufacturer || "",
            model: v.model || "",
            year: v.year ? String(v.year) : "",
            registrationNumber: v.registrationNumber || v.plate || "",
            vin: v.vin || "",
            mileage: v.mileage || "",
            color: v.color || "",
            transmission: v.transmission || "Automatic",
            fuelType: v.fuelType || "Petrol",
            notes: v.notes || ""
          }))
        : [makeEmptyVehicle()];

      // One editable primary vehicle in the form; any additional vehicles
      // already on file stay read-only below (they are preserved on save).
      const next = {
        name: c.name || "",
        email: c.email || "",
        dialIso: dialCountry.iso,
        phone: cleanNational(parsed.national, dialCountry),
        country: c.country || "",
        city: c.city || "",
        address: c.address || "",
        notes: c.notes || "",
        vehicles: clientVehicles.slice(0, 1)
      };
      setExtraVehicles(Array.isArray(c.vehicles) ? c.vehicles.slice(1) : []);
      setForm(next);
      initialRef.current = JSON.stringify(next);
    }).catch((err) => {
      if (alive) setLoadError(err.response?.data?.message || "Could not load this client.");
    }).finally(() => {
      if (alive) setLoading(false);
    });

    return () => { alive = false; };
  }, [id, isEdit]);

  /* ---------- derived data ---------- */
  const errors = useMemo(() => validate(form), [form]);
  const dialCountry = getCountryByIso(form.dialIso) || getCountryByName(DEFAULT_COUNTRY);
  const countryObj = getCountryByName(form.country);

  const cityGroups = useMemo(() => {
    const base = countryObj?.cities || [];
    const seen = new Set(base.map((c) => c.toLowerCase()));
    const extra = [];
    const addExtra = (city) => {
      const clean = String(city || "").trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        extra.push(clean);
      }
    };
    const sameCountry = (name) => String(name || "").trim().toLowerCase() === (form.country || "").trim().toLowerCase();

    existing.filter((c) => sameCountry(c.country)).forEach((c) => addExtra(c.city));
    customCities.filter((c) => sameCountry(c.country)).forEach((c) => addExtra(c.city));
    addExtra(form.city);

    return { base: sortText(base), extra: sortText(extra) };
  }, [countryObj, existing, customCities, form.country, form.city]);

  const nationalDigits = cleanNational(form.phone, dialCountry);

  const duplicate = useMemo(() => {
    if (!nationalDigits || errors.phone) return null;
    const key = phoneKey(dialCountry, nationalDigits);
    return existing.find((c) => {
      if (isEdit && String(c._id || c.id) === String(id)) return false;
      const cParsed = parsePhone(c.phone, getCountryByName(c.country)?.iso);
      const cCountry = cParsed.country || getCountryByName(c.country);
      if (!cCountry) return false;
      return phoneKey(cCountry, cParsed.national) === key;
    }) || null;
  }, [nationalDigits, errors.phone, dialCountry, existing, isEdit, id]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFormError("");
  };

  const markTouched = (key) => setTouched((prev) => ({ ...prev, [key]: true }));
  const showError = (key) => (touched[key] ? errors[key] : "");
  const describe = (key, extraHint) => {
    const bits = [];
    if (showError(key)) bits.push(`${key}-msg`);
    if (extraHint) bits.push(`${key}-hint`);
    return bits.length ? bits.join(" ") : undefined;
  };

  /* ---------- Country / City changes ---------- */
  const onCountryChange = (name) => {
    const nextCountry = getCountryByName(name);
    setForm((prev) => {
      const changed = { ...prev, country: name, city: "" };
      if (nextCountry) changed.dialIso = nextCountry.iso;
      return changed;
    });
    setTouched((prev) => ({ ...prev, country: true, city: false }));
    setAddingCity(false);
  };

  const onDialChange = (iso) => {
    setForm((prev) => ({ ...prev, dialIso: iso }));
  };

  const onPhoneChange = (raw) => {
    setField("phone", raw.replace(/[^\d\s()-]/g, ""));
  };

  const onCityChange = (val) => {
    if (val === CUSTOM_CITY) {
      setAddingCity(true);
      setCityDraft("");
      setCityError("");
    } else {
      setAddingCity(false);
      setField("city", val);
      markTouched("city");
    }
  };

  const confirmCustomCity = () => {
    const clean = cityDraft.trim();
    if (!clean) {
      setCityError("City name cannot be blank.");
      return;
    }
    setCustomCities((prev) => [...prev, { country: form.country, city: clean }]);
    setField("city", clean);
    markTouched("city");
    setAddingCity(false);
  };

  const cancelCustomCity = () => {
    setAddingCity(false);
    setCityError("");
  };

  /* ---------- Vehicle handlers (single primary vehicle) ---------- */
  const updateVehicle = (index, key, value) => {
    setForm((prev) => {
      const list = [...prev.vehicles];
      list[index] = { ...list[index], [key]: value };
      return { ...prev, vehicles: list };
    });
  };

  /* ---------- Submit handler ---------- */
  const submit = async (e, addAnother = false) => {
    if (e) e.preventDefault();

    const allTouched = { name: true, phone: true, email: true, country: true, city: true, address: true, notes: true };
    setTouched(allTouched);

    if (Object.keys(errors).length > 0) {
      setFormError("Please resolve the highlighted issues before saving.");
      return;
    }

    // Clean the single primary vehicle; keep any additional vehicles that
    // already existed on file untouched so no data is lost on edit.
    const cleanedVehicles = (form.vehicles || [])
      .filter((v) => v.registrationNumber?.trim() || v.make?.trim() || v.model?.trim())
      .map((v) => ({
        ...v,
        _id: v._id || v.id || `veh_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        id: v.id || v._id || `veh_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        registrationNumber: (v.registrationNumber || "").trim().toUpperCase(),
        make: (v.make || "").trim(),
        model: (v.model || "").trim(),
        year: (v.year || "").trim(),
        vin: (v.vin || "").trim().toUpperCase(),
        mileage: (v.mileage || "").trim(),
        color: (v.color || "").trim(),
        transmission: v.transmission || "Automatic",
        fuelType: v.fuelType || "Petrol",
        notes: (v.notes || "").trim()
      }))
      .concat(
        (extraVehicles || []).map((v) => ({
          ...v,
          _id: v._id || v.id,
          id: v.id || v._id
        }))
      );

    const payload = {
      name: form.name.trim().replace(/\s+/g, " "),
      email: form.email.trim().toLowerCase(),
      phone: formatPhone(dialCountry, form.phone),
      country: form.country,
      city: form.city.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
      vehicles: cleanedVehicles
    };

    setSaving(true);
    setFormError("");

    try {
      if (isEdit) {
        await api.put(`/clients/${id}`, payload);
        notify.success(`${payload.name} updated successfully.`);
        leavingRef.current = true;
        navigate("/clients");
        return;
      }

      const { data: created } = await api.post("/clients", payload);
      notify.success(`${payload.name} added to Client Info.`);

      if (addAnother) {
        setExisting((prev) => [created, ...prev]);
        const fresh = { ...makeEmpty(), country: form.country, dialIso: form.dialIso };
        setForm(fresh);
        initialRef.current = JSON.stringify(fresh);
        setTouched({});
        setCustomCities([]);
        requestAnimationFrame(() => document.getElementById("cf-name")?.focus());
      } else {
        leavingRef.current = true;
        navigate("/clients", { state: { savedClientId: created?._id || created?.id } });
      }
    } catch (err) {
      setFormError(err.response?.data?.message || "Could not save Client Info.");
    } finally {
      setSaving(false);
    }
  };

  const cancel = async () => {
    leavingRef.current = true;
    navigate("/clients");
  };

  if (loading) {
    return (
      <>
        <ClientTabs />
        <section className="panel cf-panel"><p className="muted">Loading Client Info…</p></section>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <ClientTabs />
        <section className="panel cf-panel">
          <div className="alert error form-error"><AlertCircle size={17} /> {loadError}</div>
          <div className="cf-actions">
            <button type="button" className="secondary-btn" onClick={() => navigate("/clients")}>
              <Users size={16} /> Back to All Client Info
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <ClientTabs />

      <section className="page-heading">
        <div>
          <h2>{isEdit ? "Edit Client Info" : "Add Client Info"}</h2>
          <p>
            {isEdit
              ? "Update this client's profile and registered vehicles."
              : "Register a customer along with their vehicle details in one complete form."}
          </p>
        </div>
      </section>

      <form className="panel cf-panel" onSubmit={(e) => submit(e, false)} noValidate>
        {formError && (
          <div className="alert error form-error" role="alert">
            <AlertCircle size={17} /> {formError}
          </div>
        )}

        {/* SECTION 1: CLIENT CONTACT */}
        <fieldset className="cf-section">
          <legend>Client Details</legend>
          <div className="cf-grid">
            <Field id="cf-name" label="Full name" required error={showError("name")}
              counter={<small className="cf-count">{form.name.length}/{LIMITS.name}</small>}>
              <input
                id="cf-name"
                value={form.name}
                maxLength={LIMITS.name + 20}
                onChange={(e) => setField("name", e.target.value)}
                onBlur={() => markTouched("name")}
                placeholder="e.g. Michael Chang"
                autoComplete="name"
                autoFocus={!isEdit}
                aria-invalid={Boolean(showError("name"))}
                aria-describedby={describe("name")}
              />
            </Field>

            <Field id="cf-phone" label="Phone / Mobile" required error={showError("phone")}
              hint={
                !errors.phone && nationalDigits
                  ? `Saved as +${dialCountry.dial} ${nationalDigits}`
                  : `${dialCountry.name}: digits without country code`
              }>
              <div className="cf-phone">
                <div className="cf-dial">
                  <span className="cf-dial-face" aria-hidden="true">
                    {dialCountry.flag} +{dialCountry.dial} <ChevronDown size={14} />
                  </span>
                  <select
                    aria-label="Country calling code"
                    value={form.dialIso}
                    onChange={(e) => onDialChange(e.target.value)}
                  >
                    <optgroup label="Most used">
                      {PRIORITY_COUNTRIES.map((c) => (
                        <option key={c.iso} value={c.iso}>{c.flag} {c.name} (+{c.dial})</option>
                      ))}
                    </optgroup>
                    <optgroup label="All countries">
                      {OTHER_COUNTRIES.map((c) => (
                        <option key={c.iso} value={c.iso}>{c.flag} {c.name} (+{c.dial})</option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <input
                  id="cf-phone"
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(e) => onPhoneChange(e.target.value)}
                  onBlur={() => markTouched("phone")}
                  placeholder={dialCountry.example}
                  aria-invalid={Boolean(showError("phone"))}
                />
              </div>
              {duplicate && !showError("phone") && (
                <small className="cf-warning" role="status">
                  This number is already saved for <strong>{duplicate.name}</strong>.
                </small>
              )}
            </Field>

            <Field id="cf-email" label="Email address" error={showError("email")} full>
              <input
                id="cf-email"
                type="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                onBlur={() => markTouched("email")}
                placeholder="client@example.com"
                autoComplete="email"
                aria-invalid={Boolean(showError("email"))}
              />
            </Field>
          </div>
        </fieldset>

        {/* SECTION 2: LOCATION & ADDRESS */}
        <fieldset className="cf-section">
          <legend>Location</legend>
          <div className="cf-grid">
            <Field id="cf-country" label="Country" required error={showError("country")}>
              <select
                id="cf-country"
                value={form.country}
                onChange={(e) => onCountryChange(e.target.value)}
                onBlur={() => markTouched("country")}
              >
                <option value="">Select country</option>
                <optgroup label="Most used">
                  {PRIORITY_COUNTRIES.map((c) => <option key={c.iso} value={c.name}>{c.name}</option>)}
                </optgroup>
                <optgroup label="All countries">
                  {OTHER_COUNTRIES.map((c) => <option key={c.iso} value={c.name}>{c.name}</option>)}
                </optgroup>
              </select>
            </Field>

            <Field id="cf-city" label="City" error={showError("city") || ""}>
              <select
                id="cf-city"
                value={form.city}
                onChange={(e) => onCityChange(e.target.value)}
                disabled={!form.country}
              >
                <option value="">{form.country ? "Select city" : "Select country first"}</option>
                {cityGroups.base.length > 0 && (
                  <optgroup label={`Cities in ${form.country}`}>
                    {cityGroups.base.map((c) => <option key={c} value={c}>{c}</option>)}
                  </optgroup>
                )}
                {cityGroups.extra.length > 0 && (
                  <optgroup label="Added by you">
                    {cityGroups.extra.map((c) => <option key={c} value={c}>{c}</option>)}
                  </optgroup>
                )}
                <option value={CUSTOM_CITY}>+ Add another city…</option>
              </select>

              {addingCity && (
                <div className="cf-custom-city">
                  <input
                    ref={cityInputRef}
                    value={cityDraft}
                    onChange={(e) => { setCityDraft(e.target.value); setCityError(""); }}
                    placeholder={`City in ${form.country}`}
                  />
                  <button type="button" className="primary-btn" onClick={confirmCustomCity}>
                    <Check size={16} /> Add
                  </button>
                  <button type="button" className="secondary-btn" onClick={cancelCustomCity}>
                    <X size={16} />
                  </button>
                </div>
              )}
            </Field>

            <Field id="cf-address" label="Street Address" error={showError("address")} full
              counter={<small className="cf-count">{form.address.length}/{LIMITS.address}</small>}>
              <input
                id="cf-address"
                value={form.address}
                onChange={(e) => setField("address", e.target.value)}
                onBlur={() => markTouched("address")}
                placeholder="Street address, area, or postal code"
              />
            </Field>
          </div>
        </fieldset>

        {/* SECTION 3: VEHICLE DETAILS (INTEGRATED — ONE VEHICLE PER FORM) */}
        <fieldset className="cf-section">
          <legend style={{ padding: 0, margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
            <CarFront size={18} color="var(--primary)" />
            Vehicle Details
          </legend>

          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
            Register the client's vehicle together with their contact details. This vehicle becomes available across appointments, inspections, estimates and work orders.
          </p>

          {form.vehicles.map((veh, idx) => (
            <div key={veh.id || idx} className="cf-vehicle-card">
              <div className="cf-vehicle-card-header">
                <div className="cf-vehicle-card-title">
                  <CarFront size={16} />
                  {veh.registrationNumber || "New vehicle"}{veh.make ? ` — ${veh.make} ${veh.model || ""}` : ""}
                </div>
              </div>

              <div className="cf-grid">
                {/* Registration Number */}
                <div className="field cf-field">
                  <label className="cf-label">License Plate / Registration Number</label>
                  <input
                    value={veh.registrationNumber}
                    onChange={(e) => updateVehicle(idx, "registrationNumber", e.target.value.toUpperCase())}
                    placeholder="e.g. TX-784-KPL"
                    style={{ textTransform: "uppercase", fontWeight: 600 }}
                  />
                </div>

                {/* Make / Manufacturer */}
                <div className="field cf-field">
                  <label className="cf-label">Vehicle Make</label>
                  <input
                    list={`mfr-list-${idx}`}
                    value={veh.make}
                    onChange={(e) => updateVehicle(idx, "make", e.target.value)}
                    placeholder="e.g. Toyota, Honda, Ford"
                  />
                  <datalist id={`mfr-list-${idx}`}>
                    {manufacturers.map((m) => (
                      <option key={m._id || m.id || m.name} value={m.name} />
                    ))}
                    <option value="Toyota" />
                    <option value="Honda" />
                    <option value="Ford" />
                    <option value="BMW" />
                    <option value="Mercedes-Benz" />
                    <option value="Audi" />
                    <option value="Nissan" />
                    <option value="Hyundai" />
                    <option value="Chevrolet" />
                    <option value="Volkswagen" />
                    <option value="Tesla" />
                  </datalist>
                </div>

                {/* Model */}
                <div className="field cf-field">
                  <label className="cf-label">Model</label>
                  <input
                    value={veh.model}
                    onChange={(e) => updateVehicle(idx, "model", e.target.value)}
                    placeholder="e.g. Camry, Civic, F-150"
                  />
                </div>

                {/* Year */}
                <div className="field cf-field">
                  <label className="cf-label">Model Year</label>
                  <input
                    type="number"
                    min="1970"
                    max="2030"
                    value={veh.year}
                    onChange={(e) => updateVehicle(idx, "year", e.target.value)}
                    placeholder="e.g. 2022"
                  />
                </div>

                {/* VIN */}
                <div className="field cf-field">
                  <label className="cf-label">VIN / Chassis Number</label>
                  <input
                    value={veh.vin}
                    onChange={(e) => updateVehicle(idx, "vin", e.target.value.toUpperCase())}
                    placeholder="e.g. 4T1B11HK5NU109283"
                    style={{ textTransform: "uppercase", fontFamily: "monospace" }}
                  />
                </div>

                {/* Mileage */}
                <div className="field cf-field">
                  <label className="cf-label">Current Mileage / Odometer</label>
                  <input
                    value={veh.mileage}
                    onChange={(e) => updateVehicle(idx, "mileage", e.target.value)}
                    placeholder="e.g. 28,450 mi or km"
                  />
                </div>

                {/* Color */}
                <div className="field cf-field">
                  <label className="cf-label">Color</label>
                  <input
                    value={veh.color}
                    onChange={(e) => updateVehicle(idx, "color", e.target.value)}
                    placeholder="e.g. Magnetic Gray"
                  />
                </div>

                {/* Transmission & Fuel Type */}
                <div className="field cf-field">
                  <label className="cf-label">Transmission</label>
                  <select
                    value={veh.transmission}
                    onChange={(e) => updateVehicle(idx, "transmission", e.target.value)}
                  >
                    <option value="Automatic">Automatic</option>
                    <option value="Manual">Manual</option>
                    <option value="CVT">CVT</option>
                    <option value="Dual-Clutch">Dual-Clutch</option>
                  </select>
                </div>

                <div className="field cf-field">
                  <label className="cf-label">Fuel Type</label>
                  <select
                    value={veh.fuelType}
                    onChange={(e) => updateVehicle(idx, "fuelType", e.target.value)}
                  >
                    <option value="Petrol">Petrol / Gasoline</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Plug-in Hybrid">Plug-in Hybrid</option>
                    <option value="Electric">Electric (EV)</option>
                  </select>
                </div>

                {/* Vehicle Notes */}
                <div className="field cf-field cf-full">
                  <label className="cf-label">Vehicle Notes & Observations</label>
                  <input
                    value={veh.notes}
                    onChange={(e) => updateVehicle(idx, "notes", e.target.value)}
                    placeholder="e.g. Factory warranty active, aftermarket wheels, scratch on rear bumper"
                  />
                </div>
              </div>
            </div>
          ))}

          {extraVehicles.length > 0 && (
            <div className="cf-extra-vehicles">
              <div className="cf-extra-vehicles-title">
                Other vehicles on file ({extraVehicles.length})
              </div>
              {extraVehicles.map((v) => (
                <div key={v._id || v.id} className="cf-extra-vehicle-row">
                  <CarFront size={14} />
                  <strong>{v.registrationNumber || v.plate || "No plate"}</strong>
                  <span>{[v.make || v.manufacturer, v.model].filter(Boolean).join(" ") || "—"}</span>
                </div>
              ))}
              <p className="cf-extra-vehicles-hint">
                These vehicles were added earlier and are kept on this client's record.
              </p>
            </div>
          )}
        </fieldset>

        {/* SECTION 4: CLIENT NOTES */}
        <fieldset className="cf-section">
          <legend>Internal Notes</legend>
          <div className="cf-grid">
            <Field id="cf-notes" label="Client Preferences & Terms" error={showError("notes")} full
              counter={<small className="cf-count">{form.notes.length}/{LIMITS.notes}</small>}>
              <textarea
                id="cf-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
                onBlur={() => markTouched("notes")}
                placeholder="VIP client, communication preferences, payment terms, or special instructions"
              />
            </Field>
          </div>
        </fieldset>

        <div className="cf-actions">
          <button type="button" className="secondary-btn" onClick={cancel} disabled={saving}>
            Cancel
          </button>
          <div className="cf-actions-end">
            {!isEdit && (
              <button type="button" className="secondary-btn" onClick={() => submit(null, true)} disabled={saving}>
                <Plus size={16} /> Save &amp; add another
              </button>
            )}
            <button type="submit" className="primary-btn" disabled={saving}>
              <Save size={16} /> {saving ? "Saving…" : isEdit ? "Save changes" : "Save Client Info"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
