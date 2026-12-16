# Client Management update

## Frontend
- `src/clients/ClientFormPage.jsx` (new): one page for **Add client** (`/clients/new`) and **Edit client** (`/clients/:id/edit`).
  - Phone with country dropdown (Pakistan, India first, then 29 more). Pasting `+92 300 …` auto-selects the country.
  - City dropdown follows the selected country; **+ Add another city…** adds a custom city
    (cities already used by your clients are offered again automatically).
  - Inline validation, character counters, duplicate-phone warning, Save / Save & add another,
    discard-changes prompt.
  - After saving you return to **All Clients**, which reloads from the server, so the new client is there immediately.
- `src/clients/ClientForm.css` (new): styles using the app's design tokens (light/dark).
- `src/data/geoData.js` (new): countries, dial codes, phone-length rules, cities.
- `src/App.jsx`: routes, **All Clients | Add Client** tabs, **Add Client** button on the Client Dashboard,
  `CrudPage` got optional `onCreate` / `onEdit` props, dashboard quick action points to `/clients/new`.
  Fixed double-escaped regexes (`\\D`, `\\s`, `\\+`) that rejected every valid email and broke the phone dropdown.
- `src/ui/Shell.jsx`: breadcrumbs for Add / Edit client.

## Backend
- `models/Client.js`: added `country` field (default Pakistan) and a `createdBy + phone` index.
- `controllers/clientController.js`: one shared validator for create/update (name, email, phone 7–15 digits,
  field lengths); country defaults to Pakistan when an API caller omits it; search input is regex-escaped.

## Tests
- `tests/e2e.js`: client phone numbers changed to valid values (the old `"0300"`, `"1"`, `"9"` fail the new phone validation).
