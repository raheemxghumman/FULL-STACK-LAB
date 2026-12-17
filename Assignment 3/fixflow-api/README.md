# FixFlow: Campus Maintenance and Service Dispatch API (with database)

**Assignment 3 · Full Stack Web Development (CS-301) · Fall 2026 · CLO-3 GA-4**

| | |
|---|---|
| **Student** | Abdul Raheem |
| **Roll number** | 241854 |
| **Class** | BSCS-V-A (Shift-I), Air University Islamabad |
| **Stack** | NestJS 11 · TypeScript 5 · class-validator · JWT · bcrypt · **TypeORM + SQLite database** |

FixFlow replaces phone calls and informal messages with a secure maintenance workflow, in four steps:
1. A campus member (**REQUESTER**) submits a service request.
2. A **DISPATCHER** assigns an eligible **TECHNICIAN**.
3. The technician records the work.
4. The requester confirms completion (or reopens the request) and leaves feedback.

The API enforces the role permissions, record ownership, capacity limits and the status transitions, and records an audit history of every status change.

> **Task:** integrate a database in Assignment 2 to create a full working backend. All data that Assignment 2 kept in memory is now stored in an SQL database: users, categories, requests, assignments, status history and feedback. Section 9 explains the database.

---

## Contents

1. [Tested versions](#1-tested-versions)
2. [Install, configure, seed, start, test](#2-install-configure-seed-start-test)
3. [Demonstration accounts and seed data](#3-demonstration-accounts-and-seed-data)
4. [Architecture](#4-architecture)
5. [Request workflow](#5-request-workflow)
6. [Endpoints and sample payloads](#6-endpoints-and-sample-payloads)
7. [Validation and HTTP behaviour](#7-validation-and-http-behaviour)
8. [Cross-cutting behaviour: request ids, wrapping, lifecycle](#8-cross-cutting-behaviour-request-ids-wrapping-lifecycle)
9. [Database](#9-database)
10. [Tests and evidence](#10-tests-and-evidence)
11. [Requirement-to-code map](#11-requirement-to-code-map)
12. [Data and reset behaviour](#12-data-and-reset-behaviour)
13. [Design decisions and known limitations](#13-design-decisions-and-known-limitations)
14. [Acknowledgements](#14-acknowledgements)

---

## 1. Tested versions

| Tool | Version |
|---|---|
| Node.js | **26.10.0** (Node 20 or newer is supported) |
| npm | 11.19.1 |
| NestJS (`@nestjs/core`, `common`, `platform-express`, `testing`) | **11.2.10** |
| `@nestjs/cli` · `@nestjs/config` · `@nestjs/jwt` · `@nestjs/swagger` | 11.0.24 · 4.0.4 · 11.0.2 · 11.4.8 |
| TypeORM · `@nestjs/typeorm` · sqlite3 | 0.3.31 · 11 · 6.0.1 |
| TypeScript | 5.9.3 |
| class-validator · class-transformer | 0.15.1 · 0.5.1 |
| bcryptjs (password hashing) | 3.0.3 |
| Jest · supertest · Newman | 29.7.0 · 7.3.2 · 6.2.3 |

## 2. Install, configure, seed, start, test

```bash
npm install          # also installs SQLite; no database server is needed
npm run setup        # creates .env with a random JWT_SECRET
npm start            # http://localhost:3000/api   ·   Swagger UI: http://localhost:3000/api/docs
```

The first start creates `data/fixflow.sqlite`, runs the migrations and adds the demo data. Later starts keep the existing data.

| Command | What it does |
|---|---|
| `npm run setup` | Creates `.env` from `.env.example` with a random secret. An existing `.env` is kept. |
| `npm run seed` | Resets the database to the demo data (**deletes everything else**) and prints the demo accounts. Stop the API first. |
| `npm run migration:generate -- src/database/migrations/Name` | Writes a migration for changes made in `entities.ts`. Add it to `migrations/index.ts`. |
| `npm run migration:run` / `npm run migration:revert` | Applies or undoes migrations by hand. The API also applies pending ones when it starts. |
| `npm start` / `npm run start:dev` | Builds and starts the API (`start:dev` restarts on changes). |
| `npm test` | Runs the **84 end-to-end tests** (Jest + supertest) on the real application with fresh seed data. No server is needed. |
| `npm run test:postman` | Runs the **Postman collection** with Newman against a running API with freshly seeded data. The expired token is created for you. |
| `npm run token:expired` | Prints a correctly signed token that has already expired, for manual Postman runs. |
| `npm run demo:concurrency` | Sends competing requests to the running API near the capacity limits. |
| `npm run demo:fake-store` | Starts the app with `FIXFLOW_STORE` bound to a fake store and runs a short workflow. |
| `LIFECYCLE_TRACE=true npm start` | Logs every lifecycle stage of the instrumented route `PATCH /api/requests/:id`. On Windows PowerShell: `$env:LIFECYCLE_TRACE="true"; npm start` |

**Configuration (`.env`; see [.env.example](.env.example)):**

| Variable | Meaning | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `JWT_SECRET` | Signing secret for access tokens (**required**, at least 16 characters; the app refuses to start without it) | – |
| `JWT_EXPIRES_IN` | Token lifetime (`900`, `15m`, `1h`, `1d`) | `1h` |
| `BCRYPT_ROUNDS` | bcrypt cost factor | `10` |
| `DB_PATH` | SQLite database file | `data/fixflow.sqlite` |
| `LIFECYCLE_TRACE` | Print the lifecycle trace for the instrumented route | `false` |

Secrets are read only from the environment through `@nestjs/config`, and the variables are validated at start-up. `.env` is git-ignored and is not in the submission ZIP.

## 3. Demonstration accounts and seed data

These are documented demo values, not real credentials. Passwords are stored only as bcrypt hashes.

| Id | Role | Name | Email | Password | Supported categories |
|---|---|---|---|---|---|
| 1 | DISPATCHER | Nadia Qureshi | `dispatcher@fixflow.test` | `Dispatch2026` | – |
| 2 | REQUESTER | Ali Raza | `ali@fixflow.test` | `Requester2026` | – |
| 3 | REQUESTER | Sara Ahmed | `sara@fixflow.test` | `Requester2026` | – |
| 4 | REQUESTER | Usman Tariq | `usman@fixflow.test` | `Requester2026` | – |
| 5 | TECHNICIAN | Bilal Hussain | `bilal@fixflow.test` | `Technician2026` | Electrical, IT Support |
| 6 | TECHNICIAN | Imran Khan | `imran@fixflow.test` | `Technician2026` | Plumbing, Furniture |
| 7 | TECHNICIAN | Zara Malik | `zara@fixflow.test` | `Technician2026` | Electrical, IT Support, Furniture, HVAC |

Technician and dispatcher accounts exist **only** through the seed command. There is no public route that creates a privileged account.

**Categories:** 1 Electrical, 2 Plumbing, 3 IT Support, 4 Furniture, and 5 HVAC, which is **deactivated** but still has a historical request.

**Seven representative requests, one in every status**, each with a full history:

| # | Owner | Category | Status |
|---|---|---|---|
| 1 | Ali | IT Support | OPEN |
| 2 | Ali | Plumbing | ASSIGNED to Imran |
| 3 | Sara | Electrical | IN_PROGRESS (Bilal) |
| 4 | Sara | IT Support | RESOLVED by Zara |
| 5 | Ali | Furniture | CLOSED (Imran) + feedback 4★ |
| 6 | Sara | HVAC, inactive category | CLOSED (Zara) + feedback 5★ |
| 7 | Sara | Furniture | CANCELLED |

## 4. Architecture

```
AppModule ── ConfigModule (global, validated .env)
   ├── StorageModule    provides FIXFLOW_STORE → DatabaseFixflowStore, SeedService     exports FIXFLOW_STORE
   │     └── DatabaseModule   TypeORM connection, entities, migrations
   ├── UsersModule      UsersService, UsersController                                  exports UsersService
   ├── AuthModule       AuthService, AuthController, JwtAuthGuard, RolesGuard, JwtModule
   ├── CategoriesModule CategoriesService, CategoriesController                        exports CategoriesService
   ├── RequestsModule   RequestsService (workflow rules), RequestAccessPolicy (ownership), RequestsController
   └── ReportsModule    ReportsService, ReportsController (/dashboard, /reports/technicians)

Global pipeline (registered with APP_* providers in AppModule):
RequestIdMiddleware → JwtAuthGuard → RolesGuard → ResponseEnvelopeInterceptor → ValidationPipe / param pipes
→ Controller → Service → FIXFLOW_STORE → TypeORM → SQLite → Interceptor (wrap) → Middleware "finish" log
```

- **Controllers handle HTTP only.** They define routes, `@Roles`, pipes and `@HttpCode`. Every business rule lives in a service.
- **Constructor injection everywhere.** Nothing is created with `new`. Shared providers are exported and imported through modules.
- **Custom injection token.** [`src/storage/fixflow-store.interface.ts`](src/storage/fixflow-store.interface.ts) defines `FIXFLOW_STORE` (a `Symbol`) and the typed `FixflowStore` contract. `StorageModule` binds `{ provide: FIXFLOW_STORE, useClass: DatabaseFixflowStore }` and exports the token. Services inject it with `@Inject(FIXFLOW_STORE)`, so moving from memory to a database did not change the workflow rules.
- **Second implementation.** [`test/fakes/fake-fixflow.store.ts`](test/fakes/fake-fixflow.store.ts) is a small array-based store that records every call. `.overrideProvider(FIXFLOW_STORE).useClass(FakeFixflowStore)` binds it in [`test/e2e/09-storage-replacement.spec.ts`](test/e2e/09-storage-replacement.spec.ts) and in `npm run demo:fake-store`, without editing any service.
- **No request data in singletons.** User identity and filters are passed as parameters. The request id and trace flag live in `AsyncLocalStorage` ([`src/common/request-context.ts`](src/common/request-context.ts)).

## 5. Request workflow

```
              assign (dispatcher)        start (assigned tech)       resolve + note (assigned tech)
   OPEN ─────────────────────▶ ASSIGNED ─────────────────▶ IN_PROGRESS ─────────────────────▶ RESOLVED
    │ ▲                                                                                       │   │
    │ └──────────────────────── reopen + reason (owner; clears the assignment) ────────────────┘   │
    │ cancel (owner)                                                              close (owner)    │
    ▼                                                                                              ▼
 CANCELLED (final)                                                                         CLOSED (final) → feedback (owner, once)
```

All transitions not shown are refused with **409**; the table is in [`src/requests/request-transitions.ts`](src/requests/request-transitions.ts).

**Limits:**
- At most **5 active requests** per requester ("active" means any status except CLOSED and CANCELLED). The limit applies to creating and to reopening.
- A technician can hold at most **3 ASSIGNED or IN_PROGRESS jobs**.

**Assignment:**
- The technician must exist, have the TECHNICIAN role and support the request's category.
- Reassigning an already assigned request is out of scope; only OPEN requests can be assigned.

**History:** every successful status change records the old status, new status, actor id, time and note. A creation event is recorded first. Edits are not status changes, so they add no history and never change the owner, status or assignment.

**Feedback** is allowed only on CLOSED requests, by the owner, once. It is attributed to `resolvedByTechnicianId`, the technician who completed the **final** successful repair. Dispatcher reports show each technician's feedback count and average rating, rounded to 2 decimals, or `null` when there is no feedback.

## 6. Endpoints and sample payloads

All routes use the `/api` prefix. Every route except register, login and health needs `Authorization: Bearer <accessToken>`. Successful responses are wrapped as `{ "success": true, "data": …, "requestId": "…" }`. **Scoped** means requesters see only their own records, technicians only the requests assigned to them, and dispatchers everything.

| Method | Route | Who | Success | Purpose |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | 201 | Register a **REQUESTER** (`fullName`, `email`, `password`) |
| POST | `/api/auth/login` | public | 200 | Log in; returns `accessToken` |
| GET | `/api/health` | public | 200 | Status and the storage driver in use |
| GET | `/api/users/me` | any | 200 | Own profile |
| GET | `/api/users/technicians` | dispatcher | 200 | Technicians and their supported categories |
| GET | `/api/categories` | any | 200 | Active categories (`?includeInactive=true` for dispatchers) |
| POST | `/api/categories` | dispatcher | 201 | Create a category |
| PATCH | `/api/categories/:id` | dispatcher | 200 | Update or deactivate (`{ "active": false }`) |
| POST | `/api/requests` | requester | 201 | Create a request |
| GET | `/api/requests` | scoped | 200 | Search, filter and paginate (`q`, `categoryId`, `status`, `priority`, `page`, `limit`) |
| GET | `/api/requests/:id` | scoped | 200 | Request, current assignment, assignment history, chronological status history, feedback |
| PATCH | `/api/requests/:id` | owner | 200 | Edit own **OPEN** request |
| POST | `/api/requests/:id/cancel` | owner | 200 | OPEN → CANCELLED |
| POST | `/api/requests/:id/assign` | dispatcher | 200 | OPEN → ASSIGNED (`technicianId`) |
| POST | `/api/requests/:id/start` | assigned technician | 200 | ASSIGNED → IN_PROGRESS |
| POST | `/api/requests/:id/resolve` | assigned technician | 200 | IN_PROGRESS → RESOLVED (`resolutionNote`) |
| POST | `/api/requests/:id/close` | owner | 200 | RESOLVED → CLOSED |
| POST | `/api/requests/:id/reopen` | owner | 200 | RESOLVED → OPEN (`reason`; clears the assignment) |
| POST | `/api/requests/:id/feedback` | owner | 201 | Rating 1-5 and optional comment, for CLOSED requests only |
| GET | `/api/dashboard` | any | 200 | Role-specific summary |
| GET | `/api/reports/technicians` | dispatcher | 200 | Workload, resolved jobs, feedback count and average rating per technician |

Swagger UI with every schema is at `http://localhost:3000/api/docs`, and a copy is on the project page.

### Sample payloads

```jsonc
// POST /api/auth/register                                      -> 201
{ "fullName": "Hamza Ali", "email": "Hamza@FixFlow.test", "password": "Campus2026" }
// data: { "id": 8, "fullName": "Hamza Ali", "email": "hamza@fixflow.test", "role": "REQUESTER", "createdAt": "…" }

// POST /api/auth/login                                          -> 200
{ "email": "ali@fixflow.test", "password": "Requester2026" }
// data: { "accessToken": "eyJ…", "tokenType": "Bearer", "expiresIn": "1h", "user": { "id": 2, "role": "REQUESTER", … } }

// POST /api/requests  (requester)                               -> 201
{ "title": "Projector flickering in Room A-12",
  "description": "The projector flickers every few seconds and then switches itself off.",
  "categoryId": 3, "building": "Academic Block A", "room": "A-12", "priority": "HIGH" }
// data: { "id": 8, …, "status": "OPEN", "requesterId": 2, "assignedTechnicianId": null, "createdAt": "…", "updatedAt": "…" }

// PATCH /api/requests/8  (owner, only while OPEN)               -> 200
{ "room": "A-14", "priority": "MEDIUM" }

// POST /api/requests/8/assign   (dispatcher)                    -> 200
{ "technicianId": 5 }

// POST /api/requests/8/resolve  (assigned technician)           -> 200
{ "resolutionNote": "Replaced the faulty HDMI cable and tested the projector twice." }

// POST /api/requests/8/reopen   (owner)                         -> 200
{ "reason": "The projector is flickering again today." }

// POST /api/requests/8/feedback (owner, CLOSED only)            -> 201
{ "rating": 5, "comment": "Fixed quickly and politely." }

// POST /api/categories (dispatcher) -> 201      PATCH /api/categories/6 -> 200
{ "name": "Painting", "description": "Walls, doors and railings." }      { "active": false }

// GET /api/requests?q=projector&categoryId=3&status=OPEN&priority=HIGH&page=1&limit=10   -> 200
// data: { "items": [ … ], "page": 1, "limit": 10, "total": 4, "totalPages": 1 }
```

**Error example:** standard Nest exception responses, never wrapped and without stack traces:

```json
{ "statusCode": 409, "message": "Technician 5 already has 3 ASSIGNED/IN_PROGRESS jobs (maximum 3).", "error": "Conflict" }
```

## 7. Validation and HTTP behaviour

**Global `ValidationPipe`:** `transform: true`, `whitelist: true`, `forbidNonWhitelisted: true` and **no implicit conversion**.
- **Bodies and queries** use class-based DTOs ([`src/requests/dto/request.dto.ts`](src/requests/dto/request.dto.ts), [`src/auth/auth.dto.ts`](src/auth/auth.dto.ts), [`src/categories/categories.dto.ts`](src/categories/categories.dto.ts)).
- **Numeric query values** are converted explicitly (`toInteger`: digits only), then range-checked. `1.5`, `abc`, `1e2` and `0x10` are rejected.
- **Route ids** go through `ParsePositiveIntPipe`, a custom equivalent of `ParseIntPipe` at parameter scope. It accepts only `1…` written as digits. The global pipe deliberately leaves route params alone; otherwise its primitive conversion would already turn `"1.5"` into `1.5` before the param pipe runs.
- **Text** is trimmed before its length is measured, and whitespace-only values are rejected. **Passwords are never trimmed or changed.**

| Field | Rule |
|---|---|
| fullName | 3-80 characters |
| email | valid; trimmed and lower-cased; unique |
| password | 8-72 characters, at least one letter and one digit |
| category name | 3-50 characters, unique (case-insensitive) |
| category description | 10-300 characters |
| active | a real JSON boolean |
| title | 5-100 characters |
| description | 20-1000 characters |
| building | 2-80 characters |
| room | 1-30 characters |
| priority | LOW / MEDIUM / HIGH |
| status filter | one of the six statuses |
| categoryId / technicianId | positive JSON integers that refer to existing, eligible records |
| page | at least 1 (default 1) |
| limit | 1-50 (default 10) |
| resolutionNote | 20-1000 characters |
| reopen reason | 10-500 characters |
| feedback rating | integer 1-5 |
| feedback comment | 1-500 characters when given |
| update bodies | must not be empty; may not contain `status`, `requesterId`, `assignedTechnicianId`, timestamps, `history` or unknown fields |
| register | `role`, `id`, `userId` and any other unknown field are rejected |

| Code | Used for |
|---|---|
| 201 | new resources: register, create request, create category, feedback |
| 200 | reads and successful actions (login, assign, start, resolve, close, reopen, cancel, edit) |
| 400 | invalid input (DTOs, pipes, empty update, malformed id) |
| 401 | missing, malformed, wrongly signed or **expired** token; wrong login |
| 403 | wrong role (`RolesGuard`), or an existing record the caller may not access (`RequestAccessPolicy`) |
| 404 | unknown request, category or technician id; unknown route |
| 409 | duplicate email or category name; 5 active requests; technician at capacity; unsupported category; non-technician; deactivated category; invalid transition; duplicate or early feedback; stale write |

For an existing record the caller may not access, the API always answers **403**, and authorization is checked **before** any state detail is revealed. Every action follows the same order: load (404), then authorize (403), then transition (409), then limits (409), then one atomic write.

## 8. Cross-cutting behaviour: request ids, wrapping, lifecycle

- **Middleware** ([`request-id.middleware.ts`](src/common/request-id.middleware.ts)) generates a UUID for every request, attaches it to the request and returns it in `X-Request-Id`. When the response **finishes** it logs `METHOD path status duration rid=…`. This also covers 401s, 404s and pipe errors that never reach the interceptor. Only the path is logged: no query string, body, password, token or authorization header.
- **Interceptor** ([`response-envelope.interceptor.ts`](src/common/response-envelope.interceptor.ts)) wraps successes as `{ success: true, data, requestId }`. It keeps the status code and never wraps twice. Errors pass through unchanged as standard Nest responses (`catchError` re-throws the original exception).
- **Lifecycle evidence:** run `LIFECYCLE_TRACE=true npm start`. The instrumented route `PATCH /api/requests/:id` then logs each stage: middleware → JwtAuthGuard → RolesGuard → interceptor (before) → pipes → controller → service → interceptor (after or error) → middleware finish.
  - **401:** the guard rejects; the interceptor, pipes, controller and service are skipped.
  - **400:** guards and interceptor pass, the `ValidationPipe` rejects, the interceptor sees the error and re-throws it, and the controller and service are skipped.
  - The order is asserted in [test/e2e/08-lifecycle.spec.ts](test/e2e/08-lifecycle.spec.ts).

## 9. Database

**SQLite through TypeORM.** It is a real SQL database in one file, so the project runs after `npm install` with nothing else to set up.

```mermaid
erDiagram
  users ||--o{ technician_categories : "technician supports"
  categories ||--o{ technician_categories : ""
  categories ||--o{ service_requests : "category of"
  users ||--o{ service_requests : "requester / technician"
  service_requests ||--o{ request_history : "status changes"
  service_requests ||--o{ assignments : "past and current"
  service_requests ||--o| feedback : "at most one"
  users { int id PK
    text email UK
    text passwordHash
    text role }
  categories { int id PK
    text name UK
    bool active }
  service_requests { int id PK
    text title
    text status
    text priority
    int categoryId FK
    int requesterId FK
    int assignedTechnicianId FK
    int resolvedByTechnicianId FK
    int version }
  request_history { int id PK
    int requestId FK
    text fromStatus
    text toStatus
    int actorId FK }
  assignments { int id PK
    int requestId FK
    int technicianId FK
    int assignedById FK
    text clearedAt }
  feedback { int id PK
    int requestId FK
    int technicianId FK
    int rating }
```

| File | Purpose |
|---|---|
| [`src/database/entities.ts`](src/database/entities.ts) | The tables, relations, indexes and constraints |
| [`src/database/migrations/`](src/database/migrations) | The migration that creates the schema (`synchronize` is off) |
| [`src/database/database.module.ts`](src/database/database.module.ts) | Opens the connection using `DB_PATH` |
| [`src/storage/database-fixflow.store.ts`](src/storage/database-fixflow.store.ts) | Every query, behind the `FixflowStore` interface |

**Integrity rules inside the database:**
- Foreign keys on every relation. A user or category that is in use cannot be deleted.
- Unique email, unique category name (ignoring case), and one feedback per request.
- A partial unique index allows only one active assignment per request.
- CHECK constraints on role, status, priority and rating (1-5).

**Transactions.** `runExclusive()` opens one database transaction around a service's whole "read, check the rules, write" sequence. The request, its history event and its assignment are saved together, and any error rolls all of them back.

**Concurrency.**
- SQLite allows one writer, so transactions take turns through a small mutex ([`mutex.ts`](src/storage/mutex.ts)).
- Each request also has a `version` column. An update runs `WHERE id = ? AND version = ?`, so a stale change updates no rows and gets 409.
- Results: 5 simultaneous creates with 3 active requests give exactly 2 × 201 and 3 × 409. 4 simultaneous assignments to a technician with 1 job give exactly 2 × 200 and 2 × 409, with no history on the refused ones.

**Queries.** Search, filters, the caller's scope, sorting and pagination run in SQL with bound parameters, using indexes on requester + status, technician + status and creation time.

## 10. Tests and evidence

- **Jest end-to-end suite** ([`test/e2e`](test/e2e)): 11 files and **84 tests**, run against the real `AppModule` and a real SQLite database. The 76 Assignment 2 tests still pass, and 8 new ones cover the database:
  - [`10-database.spec.ts`](test/e2e/10-database.spec.ts): migrations, constraints, rollback, password hashes, and search text treated as data.
  - [`11-persistence.spec.ts`](test/e2e/11-persistence.spec.ts): accounts, requests and history are still there after a restart.
- **Postman** ([`postman/`](postman)): 138 requests and 218 assertions, 0 failures. Run `npm run seed`, start the API, then `npm run test:postman`.

| All tests | Postman run | Data in the tables |
|---|---|---|
| ![](docs/tests.png) | ![](docs/postman.png) | ![](docs/database.png) |

## 11. Requirement-to-code map

| Requirement | Where |
|---|---|
| **Database integration (Assignment 3)** | [`database/`](src/database), [`storage/database-fixflow.store.ts`](src/storage/database-fixflow.store.ts), [`storage/seed.service.ts`](src/storage/seed.service.ts) |
| Registration & login | [`auth/auth.service.ts`](src/auth/auth.service.ts), [`auth/auth.dto.ts`](src/auth/auth.dto.ts), [`users/users.service.ts`](src/users/users.service.ts) (role fixed to REQUESTER), store email uniqueness |
| Authentication | [`auth/jwt-auth.guard.ts`](src/auth/jwt-auth.guard.ts) (global), `JwtModule.registerAsync` in [`auth/auth.module.ts`](src/auth/auth.module.ts), [`config/env.validation.ts`](src/config/env.validation.ts) |
| Authorization | `@Roles` in [`common/decorators.ts`](src/common/decorators.ts), [`auth/roles.guard.ts`](src/auth/roles.guard.ts), [`requests/request-access.policy.ts`](src/requests/request-access.policy.ts) |
| Category management | [`categories/`](src/categories) |
| Search & filters · Pagination & details | `RequestsService.list` / `details`, `ListRequestsQueryDto` |
| Create & manage requests · Assignment · Progress & completion | [`requests/requests.service.ts`](src/requests/requests.service.ts), [`requests/request-transitions.ts`](src/requests/request-transitions.ts) |
| Consistency & audit history | `applyRequestChange` in [`storage/database-fixflow.store.ts`](src/storage/database-fixflow.store.ts), `runExclusive` + [`storage/mutex.ts`](src/storage/mutex.ts) |
| Role-specific summaries · Technician ratings | [`reports/reports.service.ts`](src/reports/reports.service.ts) |
| Feedback | `RequestsService.submitFeedback` |
| Modules & DI | [`app.module.ts`](src/app.module.ts) and the six feature modules |
| Custom injection token | [`storage/fixflow-store.interface.ts`](src/storage/fixflow-store.interface.ts), [`storage/storage.module.ts`](src/storage/storage.module.ts), [`test/fakes/fake-fixflow.store.ts`](test/fakes/fake-fixflow.store.ts) |
| DTOs & transformation · Parameter pipes | [`common/pipes.ts`](src/common/pipes.ts), [`common/transformers.ts`](src/common/transformers.ts), DTO files |
| Middleware · Interceptor · Lifecycle evidence | [`common/request-id.middleware.ts`](src/common/request-id.middleware.ts), [`common/response-envelope.interceptor.ts`](src/common/response-envelope.interceptor.ts), [`common/request-context.ts`](src/common/request-context.ts) |

## 12. Data and reset behaviour

- Data is saved in `data/fixflow.sqlite` and **survives restarts**.
- The demo data is added only when the database is empty.
- `npm run seed` deletes everything and loads the demo data again. Deleting the `data` folder has the same effect on the next start.
- Tests use their own databases and never touch `data/fixflow.sqlite`.

## 13. Design decisions and known limitations

- **404 vs 409 for references.** A referenced id that does not exist gives **404**. One that exists but is not eligible gives **409**: a deactivated category, a user who is not a technician, an unsupported category, or a technician at capacity.
- **Reopen limit.** A RESOLVED request is already active. Reopening is therefore refused when the owner has 5 active requests **including the one being reopened**; with any other reading the required rejection could never happen.
- **Technician visibility.** Technicians see the requests **currently** assigned to them. A reopen clears the assignment, so the previous technician loses access until they are assigned again. The assignment history keeps the record.
- **Concurrency.** The mutex works inside one Node process. SQLite suits a single server; several API servers would need a server database such as PostgreSQL. Only `DatabaseFixflowStore` and the connection options would change.
- **Tokens.** Seed passwords are demo values. JWTs cannot be revoked before they expire.
- **Reassignment** of an ASSIGNED or IN_PROGRESS request is out of scope, as the brief says.
- **The Postman collection expects freshly seeded data.** Run `npm run seed` first. The Jest suite needs no running server.

## 14. Acknowledgements

- **Frameworks and libraries:** NestJS, TypeORM, SQLite, class-validator, class-transformer, `@nestjs/jwt`, bcryptjs, Jest, supertest and Newman.
- **Documentation used:** the official NestJS documentation on custom providers, validation, guards, interceptors and the request lifecycle (docs.nestjs.com).
- **AI assistance:** the course policy asks students to acknowledge AI tools. I used an AI assistant while building and documenting this project.
