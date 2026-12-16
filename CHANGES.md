# Changes in this revision

## Design system
- `frontend/src/ui/tokens.css`: one token set for Light and Dark (surfaces, text, brand, semantic, violet/sky, shadows, density). ~880 hard-coded colours (CSS + inline styles) now resolve to tokens; the old dark-mode patch layer in polish.css was removed.
- `ui/kit.jsx`: toasts, confirm dialog (replaces window.confirm), accessible Modal (Esc, focus, scroll-lock, ARIA), skeletons, sortable headers, pager, empty states.
- `ui/Shell.jsx` + `ui/ui.css`: grouped sidebar, compact topbar (breadcrumb, Ctrl K search, notifications from existing low-stock data, theme toggle, profile menu), responsive rules.
- Inter is self-hosted (@fontsource-variable/inter); no third-party font CDN.
- Entry bundle 1,100 kB -> 498 kB; admin portal and Inventory are lazy-loaded; React and charts are vendor chunks.

## Bug fixes
- Dark mode: white dashboard hero, invisible card labels, light alert banners/pills, Work Order notes overlap.
- Contrast: 37 failing spots -> 0 (computed audit, both themes, owner + admin).
- Admin dashboard: removed fabricated growth data and hard-coded "+12%"; donut no longer invents "Active: 1". Now uses real data (backend: `growth` and `trialCompanies` added to GET /admin/dashboard stats). Fixed NaN console error.
- Invoice Details payment history: "Paid So Far" / "Status" columns always showed 0.00 / "—"; now computed, plus Credit Applied column.
- Modal: Esc closes; Inventory route guard matches nav (inventory-only staff); /admin/admins redirects non-super admins.
- Duplicate page titles removed; Models/Inventory no longer share an icon.

## Verified
API suite 78/78; all owner (29) and admin (5) routes load with 0 console/network errors; role matrix for Owner, Company Admin, Staff (edit/view/inventory-only/none); CRUD 14/14; lifecycle (start -> job card -> close -> invoice -> partial/full/over payment) 9/9; contrast 0 failures; no page-level horizontal overflow at 1440/820/390.

## Not verifiable here (tested on FerretDB, not MongoDB) - please check on real MongoDB
- PUT /users/:id (disable/enable/permissions) and GET /inventory/products?status=in_stock|low_stock return 500 on FerretDB ("$expr"/findAndModify projection not implemented). The code is standard Mongoose/Mongo and was left unchanged.

## Known gaps / notes
- Product combobox in Inventory has no ARIA roles.
- Currency is hard-coded as "$" in Products/Inventory (business decision, untouched).
- backend/.env (SMTP, Mongo URI) and scripts/seedAdmin.js contain real-looking secrets: rotate them. .env files are NOT included in this archive.
