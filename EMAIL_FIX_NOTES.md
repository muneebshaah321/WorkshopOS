# Gmail activation-code email — root cause & fix

## Root cause

`backend/.env` had **no `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` values at all**
(not even empty placeholders — the keys were simply missing). `utils/mailer.js`
was written to *silently fall back* to console-logging the email instead of
sending it whenever those vars aren't set, specifically so subscription
purchases never fail just because mail isn't configured yet.

That fallback is exactly what you were seeing: the activation code was
generated and saved correctly, `purchase()` returned `200 OK`, but the email
was only ever printed to the backend console — never handed to Gmail. This
was confirmed directly:

```
SMTP_HOST= undefined
SMTP_USER= undefined
SMTP_PASS= undefined
isMailConfigured() = false
```

## What was fixed

1. **`backend/.env` / `.env.example`** — added the missing `SMTP_HOST`,
   `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` keys, defaulted
   `SMTP_HOST`/`SMTP_PORT` to Gmail's (`smtp.gmail.com:587`), and added
   step-by-step comments for generating a Gmail **App Password** (a normal
   Gmail password is rejected by Google over SMTP).

2. **`backend/utils/mailer.js`** — rewritten to be production-ready:
   - Defaults to Gmail's host/port so you only need to set `SMTP_USER`
     and `SMTP_PASS`; also supports `SMTP_SERVICE=gmail` shorthand.
   - Added `connectionTimeout`/`socketTimeout` so a network/firewall block
     fails within ~10s with a clear error instead of hanging the request.
   - Added a new `verifyConnection()` export that logs in to Gmail without
     sending anything — used to fail fast and loud at server boot.
   - Classifies common failures (`EAUTH` → bad/missing App Password,
     `ETIMEDOUT`/`ENOTFOUND`/etc. → network/firewall block) into a plain
     -English, actionable log line instead of a raw stack trace.
   - Logs the Gmail `messageId` on success and any server-side rejections.
   - Still **never throws** — a mail failure can never break subscription
     purchase, and the JSON response shape (`emailSent`, `activationCode`
     fallback) is unchanged, so nothing on the frontend breaks.

3. **`backend/server.js`** — calls `verifyConnection()` once at startup
   (non-blocking) so a misconfigured Gmail account shows up immediately in
   the logs when the server boots, not only when a customer complains.

4. **`backend/controllers/subscriptionController.js`** — added explicit
   `console.log`/`console.error` lines around the existing `sendMail()`
   call so a failed send is unmistakable in the backend logs (includes the
   workspace id, recipient, and the *reason* mail failed), while the code
   generation → DB save → response flow is untouched.

5. **`backend/scripts/testMail.js`** (new) — a standalone script to
   verify Gmail delivery end-to-end on your own machine:
   ```bash
   cd backend
   node scripts/testMail.js you@gmail.com
   ```
   It runs the same `verifyConnection()` the server runs at boot, then
   sends one real test email, and prints a clear ✅/❌ result.

## How to actually enable Gmail delivery

1. Turn on **2-Step Verification** on the Gmail account you want to send
   from: https://myaccount.google.com/security
2. Create an **App Password**: https://myaccount.google.com/apppasswords
   (app: "Mail", device: "Other" — name it e.g. "Workshop SaaS"). Google
   gives you a 16-character password.
3. In `backend/.env`, set:
   ```
   SMTP_USER=your-account@gmail.com
   SMTP_PASS=the16charapppassword     # no spaces
   ```
   (`SMTP_HOST`/`SMTP_PORT` are already defaulted to Gmail's.)
4. Restart the backend (`npm run dev` / `npm start`) and check the log
   line: `[mailer] SMTP ready — sending as ...` — if it instead logs
   `SMTP verification FAILED: ...`, the message tells you exactly what to
   fix (usually the App Password).
5. Run `node scripts/testMail.js you@gmail.com` to confirm real delivery
   before relying on the app.

## What I could and couldn't test from here

This sandbox's outbound network is restricted to package registries only
(npm/pip/GitHub) — it cannot reach `smtp.gmail.com`. So I verified:

- ✅ Root cause reproduced (`isMailConfigured()` was `false`).
- ✅ Fallback path (no creds) still logs the email and never throws.
- ✅ Failure path (creds present, server unreachable) fails fast (~10s)
  with a clear, actionable log message instead of hanging or crashing.
- ✅ Activation code generation format unchanged (`WS-XXXX-XXXX-XX`).
- ✅ All edited files pass `node --check` (no syntax errors).
- ✅ The `purchase`/`activate` JSON response shape is unchanged, so the
  frontend keeps working exactly as before.
- ❌ Could not run a live send against real Gmail, or a live MongoDB, from
  this environment (both require network access this sandbox doesn't
  have). Use `scripts/testMail.js` on your machine, with real MongoDB
  running, to confirm live delivery — steps 1–5 above.

Nothing in the DB save, code-generation, or activation/validation logic
was changed — only the mail layer, its logging, and its `.env` config.
