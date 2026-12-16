# WorkshopOS — Frontend-Only Workshop & Garage Management

WorkshopOS is a comprehensive, standalone **Frontend-Only** workshop and garage management application built with React, Vite, and Tailwind CSS.

It runs **100% in the browser** with zero external backend, database, or server dependencies. All data persistence is managed via React state and browser `localStorage`, pre-seeded with rich, realistic automotive workshop data.

---

## Key Features

- **Client Info (Merged with Fleet)**: Unified management of client contact profiles and their registered vehicles in a single place.
  - **Integrated Form**: Adding or editing a client includes both Client Details and Vehicle Details (Make, Model, Year, Registration Number, VIN, Mileage, Color, Transmission, Fuel Type, and Notes).
  - **Multiple Vehicles**: Full support for multiple vehicles per client, with vehicle badges and quick vehicle actions.
- **Smart Inventory & Parts Catalog**:
  - Live stock level monitoring, low-stock / out-of-stock notification alerts.
  - Stock movements tracking (Stock In, Stock Out, Adjustments).
  - Categorized automotive parts catalog.
- **Workshop Operations**:
  - **Job Cards & Repairs**: Full lifecycle tracking (Received, In Progress, Completed, Invoiced).
  - **Work Orders**: Technician assignment, parts consumption with automatic stock deduction.
  - **Service Packages**: Pre-configured service bundles.
  - **Technicians & Mechanics**: Labor rates, specialties, and statuses.
  - **Appointments**: Interactive scheduling and calendar overview.
  - **Vehicle Inspections**: Multi-point inspection checklists (Brakes, Engine, Tires, Electrical).
  - **Estimates**: Formal quotations and approvals.
  - **Vehicle Exits**: Handover checklist and gate pass generation.
  - **Time Tracking**: Clocked technician labor hours per job card.
- **Finance & Purchasing**:
  - **Invoices**: Itemized parts & labor, payments, due balances, and status tracking (Paid, Partial, Unpaid).
  - **Suppliers & Purchase Orders**: Automated stock increments upon receiving purchase orders.
  - **Service Reminders**: Customer maintenance reminders with notification triggers.
  - **Reports**: Financial overview, job card volume, technician hours, and spending analysis.
- **Super Admin Portal**:
  - Multi-tenant workshop companies management.
  - Global dashboard metrics and subscription oversight.
  - Activity audit logs.
- **Offline / Standalone Architecture**:
  - Uses a client-side mock service and `localStorage`.
  - Zero backend servers, databases, or API configuration required.

---

## Getting Started

### Prerequisites

- Node.js 18+ (tested on Node v20 & v24)
- npm 9+

### Running the Application

```bash
cd frontend
npm install
npm run dev
```

Open your browser at:
**http://localhost:5173**

### Demo Credentials

The application is pre-configured with active session credentials so you can start testing immediately without signing in:

- **Workshop Owner Portal**:
  - Email: `owner@workshopos.com`
  - Access: Full owner access to all modules, billing, and settings.
- **Super Admin Portal**:
  - URL: `http://localhost:5173/admin/login`
  - Email: `admin@superadmin.com`
  - Access: Platform companies, global metrics, and activity logs.

---

## Building for Production

To create an optimized production build:

```bash
cd frontend
npm run build
```

The compiled static assets will be in `frontend/dist`. You can deploy them to any static hosting provider (Vercel, Netlify, GitHub Pages, AWS S3, Cloudflare Pages, etc.).
