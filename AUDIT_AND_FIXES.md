# WorkshopOS audit and fixes

Run the API suite (78 checks): start the backend (with a throwaway MONGO_URI) on PORT=5055, then
`node tests/e2e.js` (BASE / JWT_SECRET env vars override defaults).

## Data relationships
- Fleet now stores a real `modelRef` (Model). The Fleet form shows a Model dropdown filtered by the chosen Manufacturer; the vehicle's `model` name is derived server-side; a model from another manufacturer is rejected.
- Delete protection (409): manufacturer, model, client, vehicle, product, employee when other records use them.
- Repairing / Work Orders validate client, vehicle, products belong to the same company and that the vehicle belongs to the chosen client.
- Package names are unique per company. Default products seed once per company (not again after deleting all).
- Lookup GETs (manufacturers, models, clients, fleet, products, packages, employees) are readable by users whose own module needs them, so dropdowns are never silently empty.

## Smart Inventory
- Stock In / Stock Out / Adjust all open one inline panel under the buttons (product search with current stock, quantity, reason, reference, stock-after preview, validation). View-only users do not see the actions.
- Stock changes are atomic (no overselling under concurrent requests); work orders deduct stock once.

## Admin / access
- Change Password removed everywhere (sidebar, footer, modal file, login-page link, API route).
- Company admins/staff resolve to their assigned company; unassigned or disabled-company users are blocked; tokens are revoked on password/role/company changes.
- Super Admin can create owners, assign staff/admins to a company, set per-module levels (none/view/edit/admin) and admin-portal scopes (companies/users/activity).
- Company admins are confined to their own company's staff; cannot create/promote Super Admins, change subscriptions, or see other companies' users/stats/revenue.
- Owners can only create plain staff. Admin reset OTP is no longer echoed in production.

## Notes
- The seeded "Company Admin" (mazharmehmood436@gmail.com) is not assigned to any company, so it has no portal access until the Super Admin assigns it. Its password is hard-coded in `scripts/seedAdmin.js` — change it before deploying.
- "Client access" was interpreted as access to the Clients module; there is no separate client login role.
- Tested with FerretDB (Mongo-compatible); re-run against real MongoDB before release. The UI was build-checked, not exercised in a browser.
