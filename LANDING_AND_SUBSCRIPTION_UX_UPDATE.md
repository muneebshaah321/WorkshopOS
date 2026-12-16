# Landing Page + Email-Verified Subscription Redemption

This pass adds a professional public landing page and a new email-OTP-gated
"View Subscription" flow, without changing any existing dashboard
functionality, modules, permissions, business logic, or the 3-hour trial.

## What changed

### Frontend (`frontend/src/App.jsx`, `frontend/src/styles.css`)

- **New `/` route — Landing Page.** Previously the root URL had no real
  page (it fell through to a redirect to `/login`). It now renders a
  modern, responsive marketing page: sticky navbar with a clearly visible
  **Login**, **Sign Up**, and a distinct, pill-styled **View Subscription**
  button; a hero section; a features grid pulled from the existing modules
  (Clients, Fleet, Repairs, Invoices, Dashboards, Permissions); a "how it
  works" section; a pricing teaser; and a footer. Fully responsive
  (desktop / tablet / mobile breakpoints matching the app's existing
  1100px / 768px / 480px breakpoints). Visually distinct from Odoo's
  purple/rounded aesthetic — uses the app's existing teal/navy/indigo
  palette.
- **`/subscription` (`SubscriptionPage`)** — unchanged for logged-in
  users. For logged-out visitors, it now also renders a new
  **`RedeemSubscriptionFlow`** panel implementing the requested flow:
  1. Enter email.
  2. Backend emails a 6-digit verification code (OTP).
  3. Enter the code — with **Resend Code** (cooldown-limited).
  4. Only once verified, the **Subscription Code** field is revealed.
  5. Enter the purchased subscription code → validated & activated via
     the existing backend activation logic.
  6. On success, the visitor is logged in and can continue straight to
     the dashboard.
  All steps have loading states, inline validation, and clear error
  messages.
- **`AuthPage` (Login/Signup)** — unchanged behavior; only added a
  clickable brand mark and a "← Back to home" link for visual consistency
  with the new landing page. No changes to validation, submit logic, or
  API calls.

### Backend — purely additive, existing flows untouched

- **`models/EmailOtp.js`** (new) — short-lived, hashed OTP codes, not
  tied to a User document (works pre-login/pre-signup). Auto-expires via
  a TTL index.
- **`utils/otp.js`** (new) — OTP generation/hashing + configurable
  validity window and resend cooldown.
- **`utils/verificationTicket.js`** (new) — verifies the short-lived
  "email verified" JWT ticket issued after a successful OTP check.
- **`controllers/verificationController.js`** (new) — `sendCode` /
  `confirmCode`, reusing the existing `utils/mailer.js` `sendMail()`
  helper (same Gmail/SMTP config, same console-fallback behavior when
  SMTP isn't configured).
- **`controllers/subscriptionController.js`** — the existing `activate`
  handler's logic was extracted into a shared `runActivation()` helper
  (byte-for-byte the same validation/activation steps as before) so it
  could be reused by both:
  - the existing, unchanged, logged-in `POST /subscriptions/activate`
    endpoint, and
  - the new `POST /subscriptions/redeem` endpoint — public, requires a
    valid email-verification ticket, looks up the pending subscription by
    `customerEmail` + activation code (so only the person who can prove
    they own the purchaser's inbox can redeem it), activates it via the
    same shared logic, then logs the workspace owner in (same response
    shape as `/auth/login`).
- **`controllers/authController.js`** — additive only: exports its
  existing internal `shapeUser`/`shapeAccess` helpers so `redeem` can
  return an identical response shape to `/auth/login` without duplicating
  that logic.
- **`routes/subscriptionRoutes.js`** — three new **public** routes
  (`/verify/send-code`, `/verify/confirm-code`, `/redeem`), added before
  `router.use(protect)` alongside the existing public `/plan` route. The
  existing `/me`, `/purchase`, `/activate` routes are untouched.
- **`.env.example`** — documents two new optional variables,
  `OTP_VALID_MINUTES` (default 10) and `OTP_RESEND_COOLDOWN_SECONDS`
  (default 45).

## Explicitly NOT changed

- The 3-hour trial window, `TrialStickyBanner`, `DashboardSubscriptionCard`,
  auto-logout on access expiry, and `requireAccess` middleware.
- `Protected` / route guarding for the dashboard.
- Every existing Workshop/Fleet/Client/Manufacturer/Model/Product/
  Repairing/Employee/Invoice/Dashboard/permission controller, route, and
  model.
- The existing logged-in purchase → email code → `/activate` flow (still
  works exactly as before; the "already have a code? Activate it here"
  link on `/subscription` is untouched).

## Verified

- `node --check` passes on every backend file.
- The full controller/route require-graph loads without circular-require
  issues.
- `npm run build` (Vite) completes with no errors.
- Diffed against the original upload: only the files listed above were
  touched; every other backend/frontend file is byte-identical to the
  original.
