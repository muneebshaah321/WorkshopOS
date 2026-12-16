# .NET migration: where things stand

| Folder | What it is | State |
|---|---|---|
| `frontend/` | React + Vite app | Original, unchanged |
| `backend/` | Node/Express/MongoDB API | **The complete, working backend.** |
| `backend-dotnet/` | .NET 9 / MySQL / DDD / Clean Architecture rewrite | **Partial: phases 1-3 of 6 written** (see `backend-dotnet/README.md`) |
| `tests/` | Original Node end-to-end scripts | Original, unchanged |

## Which one should I run?

Run the **Node backend** (`backend/`) for the full application. The .NET backend now covers login, clients, fleet,
manufacturers, models, employees, **products, packages and inventory**, but not yet signup/OTP, subscriptions,
repairs, work orders, estimates, invoices, the admin portal or the Mongo-to-MySQL data migrator, so the frontend
cannot fully run against it yet.

Both listen on port 5000 and the frontend calls `http://localhost:5000/api`. Run only one at a time.

## Compilation status (important)

There is no .NET SDK in the environment these phases were written in. Phases 1-2 were compiled on .NET 8 earlier
(Domain, Application, API, tests); **phase 3 and all of `Infrastructure` have never been compiled or run.**
Expect the first `dotnet build` to report a few errors there; send the output and they can be fixed quickly.

## Remaining work

| Phase | Scope |
|---|---|
| 4 | WorkOrders, Repairing (invoice/payments/credit), Estimates, Inspections, Appointments, Suppliers, PurchaseOrders, VehicleExits, ServiceReminders, TimeEntries; stock auto-deduct; wire real counts into the `PHASE 4` markers |
| 5 | Signup + OTP, forgot-password, Subscriptions, Admin portal, ActivityLog (replaces `NoOpActivityLogger`), mailing |
| 6 | Mongo -> MySQL data migrator with verification |
