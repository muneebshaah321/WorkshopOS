# WorkshopOS — Client Info Backend: Viva Preparation Guide

Everything here reflects the code that is actually running. Study this top to bottom and you can answer "walk me through your project" from memory.

---

## 1. The 30-second elevator pitch

> "The Client Info module is the customer master-data module of WorkshopOS, a garage management ERP. The frontend is a React 19 SPA; this module's backend is a .NET 9 Web API built with **Clean Architecture, Domain-Driven Design, CQRS with MediatR, FluentValidation, and EF Core 9 over MySQL 8**. Clients are a DDD aggregate that owns their vehicles, all state changes flow through the aggregate so invariants can't be bypassed, and every API request is dispatched through MediatR with a validation pipeline behavior. The frontend talks to it through a small adapter that also keeps a localStorage mirror so the rest of the app keeps working."

---

## 2. How to run everything (demo script)

Run in this order:

1. **MySQL** (the workshop instance, port 3306):
   ```
   C:\Users\Admin\wos-mysql\mysql-8.0.40\bin\mysqld.exe --defaults-file=C:\Users\Admin\wos-mysql\my.ini --console
   ```
2. **API** (.NET 9, port 5199):
   ```
   cd backend-dotnet\src\WorkshopOS.Api
   dotnet run --launch-profile http
   ```
   In Development it applies EF migrations automatically, then serves Swagger at `http://localhost:5199/swagger`.
3. **Frontend** (Vite, port 5173):
   ```
   cd frontend
   npm run dev
   ```
   Open `http://localhost:5173/clients`.

Demo flow for the viva: add a client with a vehicle → see it appear in the list → edit it → open Swagger and execute GET /api/clients to show the JSON came from the database → delete the client and show cascade delete.

**Connection settings live in** `src/WorkshopOS.Api/appsettings.json` → `ConnectionStrings:Default` → `Server=127.0.0.1;Port=3306;Database=workshopos;User=wos_app;Password=WorkshopOS!2026;`

---

## 3. Architecture — four layers, dependencies point inward

```
        ┌──────────────────────────────────────────────┐
        │  API (WorkshopOS.Api)                        │  Controllers, error middleware,
        │  thin controllers → ISender.Send(...)        │  CORS, Swagger, appsettings
        └──────────────┬───────────────────────────────┘
                       │
        ┌──────────────▼───────────────────────────────┐
        │  Application (WorkshopOS.Application)        │  CQRS commands/queries, handlers,
        │  use cases + validation + DTOs               │  FluentValidation, ValidationBehavior
        └──────────────┬───────────────────────────────┘
                       │ interfaces only
        ┌──────────────▼───────────────────────────────┐
        │  Domain (WorkshopOS.Domain)                  │  Client aggregate, Vehicle, EmailAddress,
        │  ZERO dependencies — pure business rules     │  Guard, DomainException, repo interfaces
        └──────────────▲───────────────────────────────┘
                       │ implements domain interfaces
        ┌──────────────┴───────────────────────────────┐
        │  Infrastructure (WorkshopOS.Infrastructure)  │  EF Core 9 + Pomelo MySQL, configurations,
        │  implements the interfaces                   │  ClientRepository, migrations
        └──────────────────────────────────────────────┘
```

**The dependency rule:** `API → Application + Infrastructure`, `Infrastructure → Domain`, `Domain → nothing`. The domain does not know MySQL, HTTP, or EF Core exist. If the examiner asks "why?": the business rules are testable and reusable, the database is a replaceable detail (the project actually has an opt-in SQLite provider switch in `Infrastructure/DependencyInjection.cs`), and each layer can change without breaking the others.

**What lives in each layer:**

| Layer | Contents |
|---|---|
| Domain | `Client` (aggregate root), `Vehicle` (entity inside the aggregate), `EmailAddress` (value object), `Guard` + `DomainException` (invariants), `IClientRepository` + `IUnitOfWork` (interfaces), `Entity`/`ValueObject`/`IAggregateRoot` base classes |
| Application | One folder per use case: command/query record + validator + handler. `ValidationBehavior<,>` pipeline. DTOs (`ClientDto`, `VehicleDto`, `VehicleInputDto`), `PagedResult<T>`, `ClientMappings`, `VehicleCollectionSync`, `NotFoundException`, `ConflictException` |
| Infrastructure | `ApplicationDbContext`, `ClientConfiguration`, `VehicleConfiguration`, `ClientRepository`, migrations (`InitialCreate`, `AlignClientModelWithFrontend`), DI registration |
| API | `ClientsController` (10 endpoints), `ClientRequests` (request records), `ErrorHandlingMiddleware`, `Program.cs` (CORS, Swagger, JSON options), `clients.http` |

---

## 4. MySQL database structure

Two tables, snake_case, mapped in the two `*Configuration.cs` files.

**`clients`** (the aggregate root)

| Column | Type | Rules |
|---|---|---|
| id | char(36) PK | GUID **generated in code** (`ValueGeneratedNever`) |
| name | varchar(100) NOT NULL | 2–100 chars (validated above the DB) |
| phone | varchar(40) NOT NULL | international format `+\d{1,4}…` (validated) |
| email | varchar(254) NULL, **UNIQUE** | nullable → MySQL unique index ignores NULLs, so many clients may have no email but no two may share one |
| country | varchar(80) NOT NULL | |
| city | varchar(80) NULL | |
| address | varchar(250) NULL | |
| notes | varchar(500) NULL | |
| created_at_utc / updated_at_utc | datetime(6) | |

**`vehicles`** (entity inside the Client aggregate)

| Column | Type | Rules |
|---|---|---|
| id | char(36) PK | |
| client_id | char(36) **FK → clients.id ON DELETE CASCADE** (`fk_vehicles_client`) | |
| make / model / year / registration_number / vin / color / mileage | varchar, NULL | year is `varchar(4)` because the form treats it as text ("2022"); VIN unique when present, ≤17 alphanumeric, upper-cased |
| transmission | varchar(20) NOT NULL | default `Automatic` |
| fuel_type | varchar(30) NOT NULL | default `Petrol` |
| notes | varchar(500) NULL | |

**Key talking points about the schema:**
- **Nullable unique indexes**: MySQL allows many NULLs in a unique index, so "email optional, unique when present" and "VIN optional, unique when present" are enforced by the DB itself — with a second guard in the application layer so the user gets a friendly 409 instead of a raw DB error.
- **GUIDs assigned in code** (`Entity.Id = Guid.NewGuid()`): the aggregate can reference children before saving, and ids never reveal row counts.
- **Migrations**: `InitialCreate` → `AlignClientModelWithFrontend` (when the model changed from the older contact/clientType design to the frontend-faithful one). The model snapshot (`ApplicationDbContextModelSnapshot.cs`) is EF's memory of the last schema; `dotnet ef migrations add` diffs against it.
- **Cascade delete**: enforced by the FK; also semantically correct because vehicles live *inside* the Client aggregate.

---

## 5. API surface (base `http://localhost:5199/api`)

| # | Method + route | Purpose | Success |
|---|---|---|---|
| 1 | GET `/clients?search=&page=1&pageSize=100` | Paged list with vehicles; search hits name, phone, city, email + vehicle registration/make/model | 200 |
| 2 | GET `/clients/{id}` | One client with vehicles | 200 |
| 3 | POST `/clients` | Create client (optionally with `vehicles[]`) | **201 + Location header** |
| 4 | PUT `/clients/{id}` | Replace profile; `vehicles:null` leaves vehicles untouched, `vehicles:[...]` **replaces the whole set** (upsert by id, remove missing — the form's semantics) | 200 |
| 5 | DELETE `/clients/{id}` | Delete client + cascade vehicles | 204 |
| 6 | GET `/clients/{id}/vehicles` | List vehicles of a client | 200 |
| 7 | GET `/clients/{id}/vehicles/{vehicleId}` | One vehicle | 200 |
| 8 | POST `/clients/{id}/vehicles` | Add vehicle | 201 |
| 9 | PUT `/clients/{id}/vehicles/{vehicleId}` | Replace vehicle details | 200 |
| 10 | DELETE `/clients/{id}/vehicles/{vehicleId}` | Remove vehicle | 204 |

**Error contract (RFC 7807 `application/problem+json`), produced by `ErrorHandlingMiddleware`:**

| Exception | Status | Meaning |
|---|---|---|
| FluentValidation `ValidationException` | **400** | input malformed; `errors` map = field → messages (camelCase keys) |
| `NotFoundException` | **404** | client/vehicle missing, or vehicle addressed via the wrong client |
| `ConflictException` | **409** | duplicate email, VIN used by another client, same VIN twice in one submission |
| `DomainException` | **422** | a domain invariant failed (e.g. email `user@localhost` passes the 400-level format check but the domain's stricter rule rejects it) |
| anything else | **500** | logged server-side, opaque detail to caller |

---

## 6. THE request lifecycle — memorise this trace

### Trace A: creating a client (POST /api/clients)

1. **React form** (`ClientFormPage.jsx`) submits → `services/api.js` sends `POST http://127.0.0.1:5199/api/clients` with JSON `{name, phone, email, country, city, address, notes, vehicles:[…]}`.
2. **CORS** (`Program.cs`): browser preflight `OPTIONS` → the `WorkshopOSLocalDev` policy allows localhost/127.0.0.1 on any port → actual request proceeds.
3. **Controller** (`ClientsController.CreateClient`): ASP.NET model binding deserialises JSON into `CreateClientRequest`; the controller does **no business logic** — it maps the request to a `CreateClientCommand` and calls `_sender.Send(command)`.
4. **MediatR pipeline**: because the API registered `ValidationBehavior<,>` as an open pipeline behavior, MediatR runs it *before* the handler. It collects every `IValidator<CreateClientCommand>` (`CreateClientCommandValidator`, plus `VehicleInputDtoValidator` for each vehicle via `RuleForEach`) and, if anything fails, throws `ValidationException` → 400 with the field-error map. **The handler never sees invalid input.**
5. **Handler** (`CreateClientCommandHandler`):
   - `EnsureNoDuplicateVins` — same VIN twice in the submission → 409.
   - `EmailExistsAsync` — normalises the email via `EmailAddress.Create` **before** the query (a domain-invalid email throws `DomainException` → 422); duplicate → 409.
   - `EnsureVinsAreFreeAsync(replacedVehicleIds: empty)` — VIN already used by another client's vehicle → 409.
   - `new Client(...)` — the **domain** validates and normalises (Guard trims, EmailAddress value object lower-cases and validates).
   - `VehicleCollectionSync.Sync(client, vehicles)` — adds vehicles **through the aggregate root** (`client.AddVehicle`), never directly.
   - `AddAsync` + `SaveChangesAsync` (IUnitOfWork → the DbContext).
6. **EF Core**: builds INSERT statements from the change tracker, sends them to MySQL in one transaction. Unique indexes are the last line of defense.
7. **Response**: `client.ToDto()` (Application mapping) → `CreatedAtAction` → **201 Created** with `Location: /api/clients/{id}` and the full `ClientDto`.
8. **Frontend**: `api.js` writes the response into the localStorage **mirror** (`wos_clients`), preserving module-local fields, then React state updates and the list re-renders.

### Trace B: editing a client (PUT /api/clients/{id}) — the interesting one

Same path until the handler, then:

- `GetByIdAsync` loads the **whole aggregate** (client + `Include(Vehicles)`) — tracked, because EF must compute the diff. Missing → 404.
- Email check excludes **this** client (`excludeClientId`).
- VIN checks: `replacedVehicleIds = client.Vehicles.Select(v => v.Id)` — every vehicle currently owned by this client is being replaced/removed by this submission, so **moving a VIN between the client's own vehicles is allowed**; a VIN held by *another* client still gives 409.
- `client.UpdateDetails(...)` re-checks all invariants (422 if violated).
- `VehicleCollectionSync.Sync` compares the submitted array with the aggregate: vehicles absent from the array are **removed**, ones with a matching id are **updated in place** (their Guids survive), new ones are **added**.
- `SaveChangesAsync` → EF issues exactly the needed UPDATE/DELETE/INSERT set → MySQL.
- Return 200 with the updated `ClientDto`.

**One-sentence version for the viva:** *"The controller translates HTTP into a command, MediatR validates it through the pipeline, the handler orchestrates the domain aggregate, EF Core persists the aggregate's change set to MySQL, and the saved aggregate is mapped to a DTO and returned — each layer knowing nothing about the layer above it."*

---

## 7. Validation — three levels of defense

1. **FluentValidation (Application, → 400)**: shapes and formats — required fields, regexes (phone `^\+\d{1,4}[\s\d\-()]{6,20}$`, year 4 digits), length limits, email format. Centralised in `ValidationBehavior` so no handler can be called with unvalidated data.
2. **Domain invariants (Domain, → 422)**: rules that are true *always*, enforced inside the aggregate so nothing bypasses them: a vehicle needs at least one of registration/make/model; VIN alphanumeric ≤17 upper-cased; `EmailAddress` can never hold an invalid value (its constructor is private; only `Create` succeeds); notes normalized (empty → null).
3. **Database constraints (MySQL, final guard)**: NOT NULL, varchar lengths, unique indexes on `email` and `vin`, FK with cascade. Even a bug that skipped the app layers could not corrupt the data.

---

## 8. How the frontend works together with the backend

`frontend/src/services/api.js` is the **anti-corruption layer**:

- **Routing**: client + fleet calls go to the .NET API (`http://127.0.0.1:5199/api`); all other modules stay on the localStorage mock API.
- **ID mapping**: legacy localStorage ids (`client_x`, `veh_x`) ↔ backend GUIDs, stored in `wos_client_id_map` / `wos_vehicle_id_map`.
- **One-time import** (versioned flag `wos_backend_imported = "v2"`): existing localStorage clients are pushed into MySQL (matched by phone/email), then all cross-module references (invoices, appointments, inspections, estimates, work orders, reminders, repairs, time entries, exits) are rewritten to the new ids.
- **Mirror**: every API response is written back into `wos_clients` so module-local fields (shop status `shopStatus`, `entryAt`/`exitAt` tracking, appointment links) survive — those belong to *other* modules and are merged back into API responses on read.
- **Fallback**: if the API is unreachable (3.5 s timeout), calls transparently fall back to the old mock handlers with a 30-second circuit-breaker cooldown — **the app never breaks**, which is why other modules were unaffected.

---

## 9. Concepts you must be able to define

**CQRS** — Command Query Responsibility Segregation: writes (commands: `CreateClientCommand`) and reads (queries: `GetClientsQuery`) are separate use-case objects with separate return shapes. Commands enforce invariants and return DTOs; queries are optimised reads (`AsNoTracking` in the repository for the list). Here it's *single-model CQRS* (one database, two kinds of handlers) — say that if asked how far you took it.

**MediatR** — an in-process mediator: the controller only knows `ISender.Send(request)`, not the handler class. Benefits: decoupling, and the **pipeline behaviors** — cross-cutting concerns (validation now; logging/caching/transactions later) that wrap every handler without touching it.

**Aggregate root** — the only entry point for changing a cluster of objects. `Client` owns `_vehicles` (private list); vehicles are added/updated/removed only via `AddVehicle`/`UpdateVehicle`/`RemoveVehicle`, so "a vehicle always belongs to a valid client" and "a vehicle needs reg/make/model" can never be bypassed. `IAggregateRoot` marks it; repositories exist only for roots.

**Entity vs Value Object** — an entity has identity (`Vehicle`: two vehicles with equal data but different ids are different); a value object is defined by its values (`EmailAddress`: two instances with the same value ARE equal — `ValueObject` base implements component-wise equality and hashing).

**Repository** — hides persistence behind the domain's vocabulary (`GetByIdAsync`, `EmailExistsAsync`, `GetPagedAsync`). The domain depends on the interface; Infrastructure binds `ClientRepository` to it. Swap MySQL for anything else without touching a handler.

**IUnitOfWork** — `SaveChangesAsync` abstraction so Application code triggers persistence without referencing EF Core. `ApplicationDbContext` itself implements it (one transaction per use case).

**Value conversions (EF)** — `EmailAddress` is stored as its string value via `HasConversion` with a `ValueComparer` so EF can (a) materialise it (`FromPersistence`), (b) compare it in queries (`EmailExistsAsync` works because of the converter).

---

## 10. Rapid-fire Q&A bank

1. **Walk me through what happens on Save.** → Trace A/B above.
2. **Why CQRS?** → Different shapes/needs for reads vs writes; keeps handlers single-purpose; validation belongs to commands; queries stay cheap.
3. **What is a pipeline behavior?** → MediatR middleware around every handler; `ValidationBehavior` runs all validators and throws before the handler executes.
4. **Why FluentValidation, not DataAnnotations?** → Complex, reusable, testable rules (`VehicleInputDtoValidator` shared across 4 commands), rule sets per use case, structured `errors` map for the frontend.
5. **400 vs 422?** → 400 = the *input* is malformed (validator); 422 = input is well-formed but violates a *business/domain* rule.
6. **Why is Client the aggregate root?** → The workshop's unit of truth is "a customer and their vehicles"; every invariant spans that cluster; deleting the client deletes its vehicles.
7. **Why can many clients have NULL email but not the same email twice?** → MySQL unique index ignores NULLs; the app also checks first for a friendly 409.
8. **Why GUIDs over auto-increment?** → Generated in code (aggregate can reference children pre-save), merge-friendly, non-enumerable.
9. **How is cascade delete done?** → FK `ON DELETE CASCADE`; also correct DDD-wise (children can't outlive the root).
10. **What does `[ApiController]` give you?** → Automatic 400 for binding errors, attribute routing inference, `ProblemDetails` for malformed JSON.
11. **What is `CreatedAtAction`?** → Returns 201 with a `Location` header pointing at GET /clients/{id}.
12. **PUT semantics for vehicles?** → `vehicles: null` = untouched; array = full replace (upsert by id, remove the rest) — mirrors the form.
13. **How does paging work?** → `Skip((page-1)*pageSize).Take(pageSize)` with `CountAsync` for `totalCount`; the UI fetches a large page (500 max) and filters client-side.
14. **How does search work?** → `EF.Functions.Like('%term%')` over name/phone/city/email + `Vehicles.Any(...)` over registration/make/model.
15. **How would you add a new client field (e.g. taxId)?** → Domain property + Guard → Application DTO/command/validator → EF configuration + migration → controller request record → frontend form. (Be ready to name the files.)
16. **Why snake_case columns?** → MySQL convention via explicit `HasColumnName` in the configuration classes.
17. **Where is the connection string?** → `appsettings.json` → `ConnectionStrings:Default`; `AddInfrastructure` reads it and registers the DbContext (MySQL by default, SQLite opt-in).
18. **Migrations — how do they apply?** → `MigrateOnStartup` in Development on API boot; otherwise `dotnet ef database update`. The DB tracks applied migrations in `__efmigrationshistory`.
19. **What if the API is down?** → Adapter falls back to localStorage mocks (30 s cooldown) — other modules unaffected.
20. **Concurrency on unique fields?** → App-level pre-checks give friendly 409s; the unique indexes guarantee correctness even under a race.
21. **Why thin controllers?** → HTTP concerns only (bind, return status codes); business logic lives in handlers → testable without a web server.
22. **How do you keep domain objects out of the API contract?** → Domain entities are never serialized; explicit `ClientMappings` produce DTOs.

---

## 11. File map (when they say "show me")

| Question | File |
|---|---|
| Aggregate root + invariants | `src/WorkshopOS.Domain/Clients/Client.cs`, `Vehicle.cs` |
| Value object | `src/WorkshopOS.Domain/Clients/ValueObjects/EmailAddress.cs` |
| Repository interface | `src/WorkshopOS.Domain/Clients/IClientRepository.cs` |
| A command + validator + handler | `src/WorkshopOS.Application/Clients/Commands/CreateClient/CreateClientCommand.cs` |
| The full-array sync logic | `src/WorkshopOS.Application/Clients/Commands/VehicleCollectionSync.cs` |
| Validation pipeline | `src/WorkshopOS.Application/Common/Behaviors/ValidationBehavior.cs` |
| DTOs / mappings | `src/WorkshopOS.Application/Clients/DTOs/ClientDtos.cs`, `Mappings/ClientMappings.cs` |
| EF mapping | `src/WorkshopOS.Infrastructure/Persistence/Configurations/*.cs` |
| Repository implementation | `src/WorkshopOS.Infrastructure/Persistence/Repositories/ClientRepository.cs` |
| Migrations | `src/WorkshopOS.Infrastructure/Persistence/Migrations/` |
| Controller | `src/WorkshopOS.Api/Controllers/ClientsController.cs` |
| Error mapping | `src/WorkshopOS.Api/Middleware/ErrorHandlingMiddleware.cs` |
| Composition root | `src/WorkshopOS.Api/Program.cs` |
| Frontend adapter | `frontend/src/services/api.js` |
| Client form | `frontend/src/clients/ClientFormPage.jsx` |

---

## 12. Known honest caveats (good to volunteer in a viva)

- Duplicate **phones** are allowed by the backend by design (the form warns the user); only email and VIN are uniqueness-enforced.
- `year` is stored as text (`varchar(4)`) because the form treats it as free text; range 1970–2030 is validated at the application level.
- Shop-floor tracking (`shopStatus`, `entryAt`, `exitAt`) is deliberately **not** in this backend — it belongs to the workshop-operations modules and is merged by the frontend adapter.
- Auth/roles are not part of this module's backend scope.
