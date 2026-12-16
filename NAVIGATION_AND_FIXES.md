# WorkshopOS — End-to-end fixes (this revision)

## 1. Back button / navigation (primary issue)

**Root cause:** App modules lived inside a nested `<Routes>` tree under a splat parent (`path="/*"`). Absolute child paths plus a catch-all `<Navigate replace />` caused history entries to be replaced during module transitions, so the browser Back button skipped modules or left the app shell.

**Fix:**
- Switched to React Router layout routes with a **pathless parent** and `<Outlet />` in `AppLayout`.
- Module routes are siblings under that layout (`path="dashboard"`, `path="clients"`, …) instead of a second absolute `Routes` tree.
- Preserved permission guards (`RequireAccess`) and all existing paths.

Files: `frontend/src/App.jsx`

## 2. Back button icons

In-app “Back …” actions used a right chevron (`ChevronRight`). They now use `ChevronLeft` for correct affordance.

## 3. Signup without SMTP (dev)

Signup OTP was deleted when email could not be sent, blocking local signup. OTP is retained and returned in the API body when SMTP is not configured so development and automated tests can complete signup.

Files: `backend/controllers/verificationController.js`

## 4. Sidebar active state

Dashboard nav item uses `end` so it is only active on `/dashboard`, not on every path. Module links still highlight for nested routes.

Files: `frontend/src/ui/Shell.jsx`

## Architecture preserved
- Single large `App.jsx` + `CrudPage` pattern
- Lazy admin + inventory
- Token design system (`ui/tokens.css`, `Shell`, `kit`)
- Multi-tenant `createdBy` / permissions model
- Existing API contracts

## How to run
```bash
# Backend
cd backend && cp .env.example .env   # set MONGO_URI, JWT_SECRET, CLIENT_URL
npm install && npm run dev

# Frontend
cd frontend && npm install && npm run dev
```

Open http://localhost:5173 — sign up (or use existing account), open modules from the sidebar, use browser Back; history should restore the previous module/page correctly.

## 5. Breadcrumb back (follow-up)

**Issue:** On modules such as Estimates the crumb bar still showed “Dashboard” (missing rules), workspace was not clickable, and there was no Back control.

**Fix (`frontend/src/ui/Shell.jsx` + `ui/ui.css`):**
- Full breadcrumb rules for Appointments, Inspections, Estimates, Suppliers, Purchases, Reminders, Time Tracking, Reports, Testing, fleet/employee/work-order dashboards, etc.
- Fallback crumbs derived from the URL path (not always “Dashboard”).
- Workspace name links to `/dashboard`.
- Back arrow (←) next to crumbs: navigates to hierarchical parent, then history, then dashboard.
