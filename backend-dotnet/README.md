# WorkshopOS — Client Info backend (.NET 9)

Complete **Client Info module backend**: clients and the vehicles registered to them.
Built with .NET 9 Web API, EF Core 9 + MySQL (Pomelo), MediatR (CQRS), FluentValidation,
Domain-Driven Design and Clean Architecture. The data model mirrors the WorkshopOS
React frontend's Client Info form exactly, and the frontend talks to this API through a
small adapter in `frontend/src/services/api.js`. **Only this module is implemented on the
backend** — the rest of WorkshopOS (auth, subscriptions, work orders, …) stays on the
frontend's localStorage service.

```
backend-dotnet/
├── WorkshopOS.sln
└── src/
    ├── WorkshopOS.Domain/          # Entities, value objects, aggregate, repository interfaces (zero dependencies)
    ├── WorkshopOS.Application/     # CQRS commands/queries + handlers, DTOs, validators, pipeline behavior
    ├── WorkshopOS.Infrastructure/  # EF Core (MySQL), repositories, migrations
    └── WorkshopOS.Api/             # Controllers, error middleware, Swagger, CORS, appsettings
```

## Layers & DDD concepts

| Layer | Contents |
|---|---|
| **Domain** | `Client` **aggregate root** owning `Vehicle` entities (added/updated/removed only through Client methods). `EmailAddress` value object (**optional**, validated + lower-cased). `IClientRepository` + `IUnitOfWork`. `DomainException` for invariant violations (e.g. a vehicle needs at least a registration number, make or model). |
| **Application** | One folder per use case: command/query record + FluentValidation `AbstractValidator` + MediatR handler. `ValidationBehavior<,>` runs all validators before any handler. DTOs: `ClientDto`, `VehicleDto`, `VehicleInputDto`, `PagedResult<T>`. `VehicleCollectionSync` expresses the form's **full-array vehicle save** (upsert by id, remove missing, VIN checks) in one place. Exceptions: `NotFoundException`, `ConflictException`. |
| **Infrastructure** | `ApplicationDbContext` with Pomelo MySQL provider (server version pinned), snake_case tables `clients`/`vehicles`, unique indexes on `email` (nullable → multiple NULLs allowed) and `vin`, cascade delete client→vehicles, private `_vehicles` field mapping, value converters + comparers. `ClientRepository`: paged search across name/phone/city/email + vehicle registration/make/model. |
| **API** | `ClientsController` (thin: binds → MediatR), `ErrorHandlingMiddleware` → RFC 7807 problems, Swagger (dev only), JSON enums as strings, CORS for `localhost`/`127.0.0.1` dev origins, `clients.http` with ready-made requests. |

Dependency flow: `API → Application + Infrastructure`, `Infrastructure → Domain + Application`, `Domain → (nothing)`.

## Data model (mirrors the frontend form)

**Client:** `name` (2–100, required), `phone` (international format `+<dial> <national>`, required, unique per business rule — the form warns on duplicates), `email` (optional, unique when present), `country` (required), `city` (optional), `address` (optional), `notes` (optional), `vehicles[]`.

**Vehicle:** `registrationNumber`, `make`, `model`, `year` (`"1970"–"2030"`, string), `vin` (optional, ≤ 17 alphanumeric, unique when present, upper-cased), `color`, `mileage` (free text, e.g. `"12,500 km"`), `transmission` (default `Automatic`), `fuelType` (default `Petrol`), `notes`. A vehicle must have at least one of registration number / make / model. Shop-status fields (`shopStatus`, `entryAt`, `exitAt`) are **operational data owned by other modules** — the frontend adapter merges them from localStorage into API responses; the backend does not store them.

## API endpoints (base `http://localhost:5199/api`)

| Method | Route | Purpose |
|---|---|---|
| GET | `/clients?search=&page=1&pageSize=100` | Paged list; search hits name, phone, city, email and vehicle registration/make/model |
| GET | `/clients/{id}` | Client with vehicles |
| POST | `/clients` | Create client (optionally with `vehicles[]`) → `201` + full `ClientDto` |
| PUT | `/clients/{id}` | Replace profile; non-null `vehicles[]` **replaces the whole vehicle set** (form semantics) → `200` + `ClientDto` |
| DELETE | `/clients/{id}` | Delete client + vehicles (cascade) → `204` |
| GET | `/clients/{id}/vehicles` | List vehicles of a client |
| GET | `/clients/{id}/vehicles/{vehicleId}` | Single vehicle |
| POST | `/clients/{id}/vehicles` | Add vehicle → `201` + `VehicleDto` |
| PUT | `/clients/{id}/vehicles/{vehicleId}` | Replace vehicle → `200` + `VehicleDto` |
| DELETE | `/clients/{id}/vehicles/{vehicleId}` | Remove vehicle → `204` |

## Error handling (RFC 7807, `application/problem+json`)

| Status | When |
|---|---|
| 400 | FluentValidation failures (`errors` map, camelCase keys) or malformed JSON/model binding |
| 404 | Client or vehicle not found (also when addressing a vehicle through the wrong client) |
| 409 | Duplicate email, duplicate VIN across clients, or the same VIN twice in one submission |
| 422 | Domain invariant violated |
| 500 | Unexpected — details logged, opaque message to caller |

Re-saving a vehicle's own VIN is allowed; the VIN conflict check excludes the vehicle being updated.

## Frontend integration (`frontend/src/services/api.js`)

The mock API service routes Client Info calls to this backend (anti-corruption adapter):

- **Routed to the API:** `GET/POST /clients`, `GET/PUT/DELETE /clients/:id`, and `POST /fleet` when the target client lives in the backend (so demo/fleet-added vehicles become real vehicles of that client).
- **Response shaping:** backend DTOs are reshaped to the frontend record (`_id`/`id`, `plate`, `manufacturer` aliases, ISO dates) so every consumer works unchanged.
- **Write-through mirror:** every backend client is mirrored into `wos_clients` (localStorage) with its **tracking overlays preserved** (`shopStatus`, `entryAt`, `exitAt`) and merged back into GET responses by registration number. The derived `/fleet` view keeps working from the mirror.
- **One-time import:** existing localStorage clients/vehicles are imported into MySQL on first use; legacy ids (`client_1`, `veh_3`) are mapped to backend Guids and **cross-module references** (invoices, appointments, inspections, estimates, work orders, reminders, repairs, vehicle exits) are rewritten so history/detail linkage survives. Demo payloads without a country get one inferred from the phone dial code.
- **Fallback:** if the API is unreachable, the previous localStorage handlers take over transparently.

## Run it

1. **MySQL** — a local MySQL 8 server is expected on `127.0.0.1:3306`. (The one used during
   development: `C:\Users\Admin\wos-mysql\mysql-8.0.40\bin\mysqld.exe --defaults-file=C:\Users\Admin\wos-mysql\my.ini --console`.)
   Database `workshopos`, app user `wos_app` — see `src/WorkshopOS.Api/appsettings.json`.
2. **Migrations** — committed under `src/WorkshopOS.Infrastructure/Persistence/Migrations/`
   (`InitialCreate`, then `AlignClientModelWithFrontend`). In Development they apply
   automatically on startup; otherwise:
   ```
   dotnet ef database update --project src/WorkshopOS.Infrastructure --startup-project src/WorkshopOS.Api
   ```
   (`dotnet-ef` is a local tool of this repo — `dotnet tool restore` first if needed.)
3. **Run**
   ```
   cd src/WorkshopOS.Api
   dotnet run --launch-profile http     # http://localhost:5199
   ```
   Swagger UI: `http://localhost:5199/swagger` (Development only). `clients.http` has one request per scenario.
4. **Frontend** — `npm run dev` in `frontend/`; the Client Info module now reads/writes this API. To force the old pure-localStorage behavior, stop the API — the adapter falls back automatically.

## Verification performed

- `dotnet build` — clean, zero warnings.
- Migrations applied to MySQL 8.0.40; schema verified with `SHOW CREATE TABLE` (nullable
  optional fields, `varchar(4)` year, `transmission`/`fuel_type` required, unique email/VIN).
- CRUD + search + paging exercised over HTTP (curl): create with vehicles, update keeping
  a vehicle's own VIN (200), cross-client VIN conflict (409), duplicate email (409),
  validation failure (400 with field errors), cascade delete.
- Browser-verified end-to-end against the real UI: list/search/CSV, add client with vehicle
  (persisted in MySQL), edit preserving vehicle identity (same Guid after save), details
  modal with tracking overlays, vehicle history modal showing pre-integration records,
  dashboard counts, demo data generator (country inferred from dial code, fleet POSTs
  creating backend vehicles), and the Appointments module (unaffected consumer).
