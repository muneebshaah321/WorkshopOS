# WorkshopOS — Production fixes & improvements (2026-10-11)

## Summary

Implemented the requested validation, date-filter, Estimate packages/labour, and Employee contact improvements across backend and frontend. Existing features preserved; no dummy logic left in the changed paths.

---

## 1. Shared validation (`backend/utils/validation.js`) — NEW

- `validatePhone` — 8–15 digits, optional `+` country code, clear messages
- `validateEmail` — strict format, max length
- `validateRequiredString` / `validateNumber`
- `buildDateRangeFilter(mode, { from, to })` — **today**, **this_week**, **next_week**, **this_month**, **custom** with from≤to validation
- `recalcTotals(lines, discount%, tax%)` — consistent subtotal → discount → tax → total

## 2. Employees

### Backend
- Required: name, designation, phone
- Optional validated email
- Phone normalised and validated with country code
- Hourly rate required when mechanic hourly flag is on
- **Duplicate checks** on phone and email per company (409 with conflicting name)
- Sparse unique indexes on `(createdBy, phone)` and `(createdBy, email)`
- Search includes email

### Frontend (`EmployeesPage`)
- Email column and field
- Phone field uses country-code dial selector (`type: "phone"`)
- Hourly rate field only shown when mechanic hourly = Yes
- Client-side validation before submit (name, designation, phone length, email, hourly rate)

## 3. Estimates

### Backend
- Line normalisation with kinds: `part | service | labour | other`
- **Package expand**: `packageId` appends package products/services as lines
- Quantity > 0 and unitPrice ≥ 0 enforced
- Discount/tax 0–100 validated
- Uses shared `recalcTotals`
- List supports `dateMode` / `from` / `to` query params
- Client & fleet ownership checks

### Frontend (`EstimatesPage` in NewModules.jsx)
- Load packages; **Add package** dropdown expands lines
- **+ Labour** / **+ Service** quick buttons
- **Type** column (part / service / labour / other)
- Live subtotal / discount / tax / total
- Form validation with clear error messages before API call

## 4. Date filters (dashboards)

- Shared `getProductDateRange` now supports **today**, **this week**, **next week**, **this month**, **year**, **custom**
- Custom range: invalid from>to returns empty result set (no silent wrong data)
- `matchesQuickDateMode` uses the shared helper
- Repair Dashboard, Product Dashboard, Invoice Dashboard (and related) dropdowns include:
  - Today
  - This week
  - Next week
  - This month
  - This year
  - Custom range

## 5. Clients

Already had solid phone/email/country validation — left intact; now aligned with the same phone rules as Employees.

---

## How to run

```bash
cd backend && npm install && cp .env.example .env   # set MONGO_URI, JWT_SECRET
npm run dev

cd frontend && npm install && npm run dev
```

## Suggested verification checklist

1. Employees: create with invalid phone → error; duplicate phone/email → 409; hourly rate required when Yes.
2. Estimates: create with package → lines populated; labour line; totals recalculate; approve → job card.
3. Repair / Product / Invoice dashboards: switch date mode to Today / This week / Next week / Custom (from > to should show empty or clear behaviour).
4. Existing CRUD flows (clients, fleet, products, repairing, invoices) still load and save.

## Notes

- Full browser E2E was not run in this environment (no MongoDB). Re-run the existing `tests/e2e.js` suite against real MongoDB before production deploy.
- Rotate any secrets in `scripts/seedAdmin.js` before go-live.

---

## Round 2 — Audit & workflow fixes

### Appointments
- Backend: ownership checks (client, fleet, technician must belong to workspace; vehicle must belong to client)
- Invalid datetime rejected; duration min 15 min
- Date mode filters (today / this_week / next_week) on list API
- Sequence uniqueness scoped per workspace
- Frontend: full create/edit, status actions (Confirm, Check in, Complete), delete, search, status & date filters, calendar click-to-edit, technician assignment, filtered vehicle list by client

### Clients
- Duplicate phone and email checks on create/update (409 with conflicting name)

### Inspections & Reminders
- Ownership validation on create (client + fleet + vehicle-belongs-to-client)
- Reminder invalid due date rejected
- Inspection sequence scoped per workspace

### Permissions (cross-module dropdowns)
- Packages list: estimate + repair
- Products list: estimate
- Employees list: appointment + estimate
- Clients / Fleet list: appointment, estimate, inspection, reminder

### Estimates (from Round 1)
- Packages, labour/service lines, live totals, validation


---

## Round 3 — Job cards / stock, payments, reports

### 1. Repair Job Cards & Inventory Stock Deduction
- Added `stockDeducted` boolean on Repairing model
- Invoice generation claims the flag **atomically** (`findOneAndUpdate` with `stockDeducted: { $ne: true }`) before deducting — prevents concurrent double-deduction
- `autoDeductItemsStock` is **idempotent**: skips if a StockMovement already exists for the same product + referenceType + referenceId
- Stock never goes below 0 (conditional `$gte` update + retries)
- Only **Storable** products are deducted; services/labour lines are ignored
- If stock deduct throws after invoice is saved, the error is logged and the invoice remains issued (flag stays true so we never retry and oversell)

### 2. Invoice Payment History
- Recording a payment requires an existing invoice number
- Payment history UI shows **Remaining** balance after each payment
- Backend remains source of truth for `paid_amount`, `payment_status`, `payments[]`, and client credit on overpayment

### 3. Reports & Analytics
- Reports use **real** invoice data:
  - Invoiced value (`total_amount`)
  - Collected revenue (`paid_amount`, capped to total)
  - Outstanding balance
  - Paid / partial / unpaid counts
  - Purchase spend from POs
- Date period filter: All time / Today / This week / This month / Custom
- Pending/partial payments table with customer, total, paid, due

### 4. Automated tests
- `tests/validation.unit.js` — 8 tests for phone, email, recalcTotals, date ranges (no Mongo required)


---

## Round 4 — Critical workflow completion (Job card / Stock / Payments / Reports)

### 1. Invoice generation (atomic, no double invoice / double stock)
- Invoice is created with **atomic** `findOneAndUpdate` only when `invoice.invoice_number` is empty — concurrent requests cannot create two invoices.
- Stock flag claimed separately with `stockDeducted: { $ne: true }`.
- `autoDeductItemsStock` skips if a movement already exists for the same product + reference.
- Pre-invoice **stock warnings** returned when available < requested (still deducts min available, never negative).
- Accepts status `closed` or `Closed`.

### 2. Partial payments
- Multiple payments accumulate on `invoice.payments[]`.
- **Duplicate submission guard**: same amount + method within 5 seconds → 409.
- Payment requires existing invoice number.
- UI: Date, Amount, Method, Credit, Paid So Far, **Remaining**.

### 3. Reports reconciliation
- **Collected revenue** = sum of payment amounts with `paid_at` in the selected period (minus credit_applied), **not** invoice issue-date × paid_amount.
- Outstanding = unpaid balances on invoices in period.
- Invoiced value from totals; pending table for partial/unpaid.

### 4. Automated tests run
```
node tests/validation.unit.js          → 8 passed
node tests/payments-reports.unit.js    → 5 passed
node tests/workflow.integration.js     → requires complete mongoose + MongoDB
  (mongodb-memory-server was installed; full node_modules install timed out in CI sandbox)
```

Integration test file is ready at `tests/workflow.integration.js` and covers:
stock once, duplicate invoice claim, idempotent deduct, partial→paid history, report date math, insufficient stock → floor at 0.

