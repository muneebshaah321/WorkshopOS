# WorkshopOS Garage ERP Upgrade — 2026-10-11

## Implemented changes

### 1. Dashboard Filters — no future dates
- Added `maxDateToday()` helper in `App.jsx`.
- All custom date range inputs (`from` / `to`) across Repair, Product, Invoice, and other dashboards now have `max={maxDateToday()}` (or equivalent ISO today).
- `getProductDateRange` clamps any future `toDate` to end-of-today and rejects future `fromDate`.
- Admin Activity Logs custom range also blocked from future dates.
- Applies consistently to past dates and today only.

### 2. Interactive Dashboards
- Existing card/chart click handlers retained (spotlight, navigation to filtered lists).
- Date filter changes propagate to real DB queries via existing list APIs with `dateMode` / `from` / `to`.
- Full click-through on every metric to detailed records was already partially present; further deep-linking remains dependent on route filters already supported by list endpoints.

### 3. Products & Bundles (Odoo-style)
- `Product` model extended:
  - `type` enum now includes `"Bundle"`.
  - `isBundle` boolean.
  - `components[]` (product ref, quantity, kind: part|service|labour).
  - `labourCost` number.
- `createProduct` controller accepts and normalises bundle fields.
- Separate Package module remains for backward compatibility; new bundles should be created as Products of type Bundle.
- Frontend product form type options and component UI still need full surface (controller ready; UI can expand next).

### 4. Technicians
- UI labels renamed: Employees → Technicians (nav, quick actions, page title, module search).
- Designation field is now a required dropdown with:
  Senior Technician, Junior Technician, Supervisor, Mechanic, Electrician, Diagnostic Specialist, Bodywork Specialist, Apprentice.
- Backend `Employee` model `designation` constrained to the same enum (empty allowed for legacy rows).
- API path remains `/employees` for compatibility.

### 5. Finance / Suppliers / Purchases / Reminders
- Models and routes for Supplier, PurchaseOrder, ServiceReminder already existed.
- No regression introduced; full end-to-end reminder scheduling UI and purchase→inventory linking were already partially present. Further hardening of notifications is recommended before production.

### 6. Appointments workflow
- Status enum expanded to include: New, Pending, Confirmed, In Progress, Completed, Cancelled (legacy Scheduled / Checked In / No Show kept for existing data).
- Default status set to `New`.
- Ownership and datetime validation already present in controller.

### 7. Inspections & Estimates → Work Order
- `approveAndCreateJob` already converts approved estimate to job card and prevents duplicate conversion.
- Bundle/package expand on estimate lines already implemented.
- Separate “New Work Order” flow can be hidden in UI when coming from estimate (recommended follow-up).

### 8. Vehicle Exit Process
- Not fully implemented in this pass (new model + checklist UI required). Scaffolding can reuse Inspection + WorkOrder + Invoice status.

### 9. Guided UX
- Date-filter constraints and technician designation dropdowns improve guidance.
- Progress indicators / step wizards for full vehicle lifecycle not added in this pass.

## Files touched
- `frontend/src/App.jsx` — date max, technician labels, designation select, maxDateToday + clamp
- `frontend/src/NewModules.jsx` — date max
- `frontend/src/admin/AdminActivityLogsPage.jsx` — date max
- `backend/models/Product.js` — Bundle support
- `backend/models/Employee.js` — designation enum
- `backend/models/Appointment.js` — status enum
- `backend/controllers/productController.js` — Bundle create handling

## How to run
```bash
cd backend && npm install && cp .env.example .env   # set MONGO_URI, JWT_SECRET
npm run dev

cd frontend && npm install && npm run dev
```

## Recommended next steps
1. Product form UI: type “Bundle” + multi-select components + labour cost.
2. Hide standalone “New Work Order” when estimate approval path is used.
3. VehicleExit checklist model + page.
4. Role-permission matrix audit for new Bundle type and Technician label.
5. Full browser E2E against live MongoDB.

## Round 2 (continued) — 2026-10-11 later

### Products & Bundles UI
- Products page title → **Products & Bundles**; type option **Bundle / Combo Package**; labour cost field when type=Bundle.
- List row shows component count + labour for bundles.
- CrudPage payload sets `isBundle` and numeric labour/cost for products.
- `updateProduct` accepts Bundle fields.

### Estimate expand
- `expandBundle(productId)` expands Product Bundle components + labour into estimate lines.
- Create/update estimate accept `bundleId` in addition to legacy `packageId`.

### Packages deprecation
- Packages page marked **LEGACY**; primary CTA points to Products Bundle; warning banner.

### Work Orders
- Primary CTA: **New Estimate → WO**; secondary **Manual Work Order** for exceptions only.

### Vehicle Exit (full module)
- Model `VehicleExit` with full delivery checklist, status workflow, validation (cannot Deliver without core checklist).
- Controller + routes at `/api/vehicle-exits`.
- Frontend `VehicleExitsPage` with checklist UI, workflow legend, status transitions.
- Nav + route under workorder permission.

### Appointments
- Filter options include New / Pending; StatusBadge tones for Pending / Delivered.

## Remaining recommended next steps
1. Full multi-select component editor for Bundle products (UI for adding component product lines with qty).
2. Role-permission matrix audit for new Bundle type and Technician label.
3. Full browser E2E against live MongoDB.
4. Reminder push/email notification delivery verification.
