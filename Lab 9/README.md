# Full Stack Web Development — Lab 9: The NestJS request pipeline

**Student:** Abdul Raheem · 241854 · BSCS-V-A (Shift-I) · Air University, Islamabad

> **Task:** Modify the e-commerce store already built in the previous lab and add the complete request pipeline of NestJS to the application.

| [Preview page (GitHub Pages)](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%209/) | [API docs (Swagger)](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%209/docs/) | [Store demo](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%209/frontend/) |
|---|---|---|

The Lab 8 project (the *Kashi Ghar* store with its NestJS backend) was **copied** into this folder; [`Lab 8`](../Lab%208/) is unchanged.
In Lab 9 every request to the backend now passes through **all** the parts of the NestJS request pipeline:

```
 request
   │
   ▼
 MIDDLEWARE ──► GUARDS ──► INTERCEPTORS (in) ──► PIPES ──► CONTROLLER ──► SERVICE
                                                                              │
 response ◄── EXCEPTION FILTERS (only on error) ◄── INTERCEPTORS (out) ◄──────┘
```

| Part | In this app | How many |
|---|---|---|
| **Middleware** | `RequestIdMiddleware`, `LoggerMiddleware`, `JsonBodyMiddleware` | 3 |
| **Guards** | `AuthGuard`, `RolesGuard`, `RateLimitGuard` | 3 |
| **Interceptors** | `ResponseMetaInterceptor`, `TimingInterceptor`, `TimeoutInterceptor`, `ResponseCacheInterceptor` | 4 |
| **Pipes** | `ValidationPipe` (global), `ParseProductIdPipe` (custom), `ParseCartIdPipe` (built-in `ParseUUIDPipe`), `DefaultValuePipe` + `ParseIntPipe` (built-in) | 5 |
| **Exception filters** | `AllExceptionsFilter`, `HttpExceptionFilter`, `OutOfStockFilter` (+ the `OutOfStockException` it catches) | 3 |

Each part also **records itself** when it runs, so the order can be seen from outside: in a response header, in the response body, in the server console, in the tests, and in an animated player on the preview page.

![Preview page: a request replayed through the pipeline](screenshots/player-browse.png)

## Running it

You need Node.js 20 or newer.

```bash
cd "Lab 9/backend"
npm install
npm start              # http://localhost:3000/store/  the store, using this backend
npm run start:trace    # the same, and every stage of every request is printed in the console
npm test               # 19 tests: the 9 store tests from Lab 8 + 10 pipeline tests
npm run traces         # records 14 example requests for the preview page (docs/pipeline-traces.json)
npm run openapi        # writes the Swagger document to docs/openapi.json
```

| Open | What it is |
|---|---|
| http://localhost:3000/store/ | the store (copied from Lab 3/8), now behind the full pipeline |
| http://localhost:3000/api/pipeline | every piece of the pipeline, in order, as JSON |
| http://localhost:3000/docs | Swagger UI. The new "Pipeline (Lab 9)" section is at the top |

| Account | Email | Password |
|---|---|---|
| customer | `demo@kashighar.pk` | `demo1234` |
| admin | `admin@kashighar.pk` | `admin1234` |

## The pipeline, piece by piece

All the new code is in [`backend/src/pipeline/`](backend/src/pipeline/). The order below is the order a request meets each piece. `GET /api/pipeline` returns the same list, with the parameter pipes in one row.

| # | Kind | Name | Bound to | What it does |
|---|---|---|---|---|
| 1 | Middleware | [`RequestIdMiddleware`](backend/src/pipeline/middleware/request-id.middleware.ts) | **global**: every route | Gives the request an id (or keeps a safe `X-Request-Id` from the client), returns it as `X-Request-Id`, and opens the trace that the other pieces write into (`AsyncLocalStorage`). |
| 2 | Middleware | [`LoggerMiddleware`](backend/src/pipeline/middleware/logger.middleware.ts) | **global** | One log line per request when the response is sent: method, path, status, time, request id. With `start:trace` it also prints every stage. |
| 3 | Middleware | [`JsonBodyMiddleware`](backend/src/pipeline/middleware/json-body.middleware.ts) | **route**: `POST` `PUT` `PATCH` under `/api` | Reads the JSON body. Nest's own body parser is switched off, so parsing is a visible step of the pipeline. A body that is not JSON → **415**, broken JSON → **400**, over 100 kB → **413**. |
| 4 | Guard | [`AuthGuard`](backend/src/auth/auth.guard.ts) | **global** (`APP_GUARD`) | *Who are you?* Reads `Authorization: Bearer <token>` and attaches the user. A route marked `@Auth("user")` or `@Auth("admin")` without a valid token → **401**. |
| 5 | Guard | [`RolesGuard`](backend/src/auth/roles.guard.ts) | **global** (`APP_GUARD`, after AuthGuard) | *Are you allowed?* A route marked `@Auth("admin")` used by a customer → **403**. (In Lab 8 one guard did both jobs.) |
| 6 | Guard | [`RateLimitGuard`](backend/src/pipeline/guards/rate-limit.guard.ts) | **method**: `login`, `signup` (`@UseGuards` + `@RateLimit`) | Stops password guessing: 10 attempts a minute per IP and email, then **429** with a `Retry-After` header. |
| 7 | Interceptor | [`ResponseMetaInterceptor`](backend/src/pipeline/interceptors/response-meta.interceptor.ts) | **global** (`APP_INTERCEPTOR`, outermost) | On the way out it adds `meta: { requestId, durationMs, cache }` to every JSON answer, without changing the fields the store reads. It also writes the `X-Pipeline-Trace` header. |
| 8 | Interceptor | [`TimingInterceptor`](backend/src/pipeline/interceptors/timing.interceptor.ts) | **global** | Times the handler and sends `X-Response-Time`. It warns in the log if a request is slower than 500 ms. |
| 9 | Interceptor | [`TimeoutInterceptor`](backend/src/pipeline/interceptors/timeout.interceptor.ts) | **global** (a route can change it with `@RequestTimeout(ms)`) | RxJS `timeout`: if the handler has not answered in 8 s → **408**. |
| 10 | Interceptor | [`ResponseCacheInterceptor`](backend/src/pipeline/interceptors/response-cache.interceptor.ts) | **method / controller**: the catalogue `GET` routes | Answers a repeated `GET` from memory (`X-Cache: HIT`) **without running the pipes, the controller or the service**. Every save to the database raises a version number that is part of the cache key, so a change (an order, a review, an admin edit) is shown at once. |
| 11 | Pipe | [`ValidationPipe`](backend/src/common/validation.ts) | **global** (`useGlobalPipes`) | Checks every body and query string against its DTO class (class-validator): unknown fields are refused, and errors give **422** with `details: [{ field, message }]`. |
| 12 | Pipe | [`ParseProductIdPipe`](backend/src/pipeline/pipes/param.pipes.ts) | **parameter**: `@Param("id", ParseProductIdPipe)` | A custom pipe. Product ids look like `p12`, so `abc` → **400** before the controller looks it up. It also normalises `P3` → `p3`. |
| 13 | Pipe | [`ParseCartIdPipe`](backend/src/pipeline/pipes/param.pipes.ts) | **parameter**: every cart `:id` | The built-in `ParseUUIDPipe` (cart ids are UUIDs), extended with a clearer message. A malformed id → **400**. |
| 14 | Pipe | `DefaultValuePipe` + `ParseIntPipe` | **parameter**: `?limit=` of `GET /api/products/:id/reviews` | Two built-in pipes in a chain: the first fills in `"20"` when `limit` is missing, the second turns it into a number. `?limit=ten` → **400**. |
| 15 | Controller | the route method | – | It gets clean, checked input and calls a service. `@TraceHandlers()` records it. |
| 16 | Service | `ProductsService`, `CartsService`, `OrdersService` … + `DatabaseService` | – | The business rules (stock, coupons, totals), then saving to `data/db.json`. |
| 17 | Exception filter | [`OutOfStockFilter`](backend/src/pipeline/filters/out-of-stock.filter.ts) | **controller**: `CartsController`, `OrdersController` (`@UseFilters`) | Catches only the new `OutOfStockException` (409) and adds `code: "OUT_OF_STOCK"` and a `hint`. Filters bound to a controller are asked before the global ones. |
| 18 | Exception filter | [`HttpExceptionFilter`](backend/src/pipeline/filters/http-exception.filter.ts) | **global** (`useGlobalFilters`) | Every `HttpException` (400, 401, 403, 404, 408, 409, 415, 422, 429 …) gets one shape: `{ statusCode, error, details?, requestId }`. |
| 19 | Exception filter | [`AllExceptionsFilter`](backend/src/pipeline/filters/all-exceptions.filter.ts) | **global**, `@Catch()` with no type | The safety net for bugs (a `TypeError` …). It logs the stack with the request id and sends a plain **500** that leaks nothing. |

### Where each part is bound

NestJS can bind a guard, interceptor, pipe or filter at four levels, and this app uses all of them:

| Level | How | Examples here |
|---|---|---|
| Global | `APP_GUARD` / `APP_INTERCEPTOR` providers, or `app.useGlobalPipes / useGlobalFilters` in `main.ts` | `AuthGuard`, `RolesGuard`, the 3 global interceptors, `ValidationPipe`, `HttpExceptionFilter`, `AllExceptionsFilter` |
| Controller | `@UseInterceptors()` / `@UseFilters()` on the class | `ResponseCacheInterceptor` on `CatalogController`, `OutOfStockFilter` on `CartsController` and `OrdersController` |
| Method (route) | `@UseGuards()` / `@UseInterceptors()` on one route | `RateLimitGuard` on login and signup, `ResponseCacheInterceptor` on `GET /api/products` |
| Parameter | a pipe inside `@Param()` / `@Query()` | `ParseProductIdPipe`, `ParseCartIdPipe`, `DefaultValuePipe` + `ParseIntPipe` |

Middleware is bound in `PipelineModule.configure()` with `MiddlewareConsumer`: two pieces for every route, and `JsonBodyMiddleware` only for `POST`/`PUT`/`PATCH` under `/api`.

**Order rules this app relies on** (the tests check each one):
- Middleware runs in the order it is applied, before any guard.
- Global guards run in the order they are registered (`AuthGuard` then `RolesGuard`), then method guards (`RateLimitGuard`).
- Interceptors wrap each other: global ones in their registration order, then controller ones, then method ones. On the way out they run in reverse.
- Pipes run after the interceptors' "before" code, one argument at a time: the global `ValidationPipe` first, then the parameter's own pipes.
- Exception filters are searched from the most specific (method, then controller) to global. Among the global ones, Nest asks the one registered **last** first. That is why `main.ts` registers `AllExceptionsFilter` before `HttpExceptionFilter`.

## Seeing the pipeline

**1. Every response has headers:**

```
X-Request-Id:      16179767-d9d9-4e9b-94f5-ae6727afc446
X-Cache:           MISS
X-Response-Time:   1.06ms
X-Pipeline-Trace:  mw:RequestId(id 16179767) > mw:Logger > guard:Auth(public route) > guard:Roles(no role needed) >
                   int:ResponseMeta(before) > int:Timing(before: timer started) > int:Timeout(before: limit 8000 ms) >
                   int:ResponseCache(MISS: calling handler) > pipe:ParseProductId(param "id" = p9) >
                   handler:ProductsController.one > svc:ProductsService.find > int:ResponseCache(after: stored for 30 s) >
                   int:Timeout(after: in time) > int:Timing(after: 1.06 ms) > int:ResponseMeta(after: meta added)
```

**2. Send `X-Debug-Pipeline: 1`, and the body lists every stage with its time:**

```json
{
  "data": { "id": "p1", "name": "Blue Kashi Surahi Vase", "...": "..." },
  "meta": {
    "requestId": "bb6a8ebb-…",
    "durationMs": 0.6,
    "cache": "MISS",
    "pipeline": [
      { "step": 1, "kind": "middleware", "name": "RequestIdMiddleware", "note": "id bb6a8ebb", "at": 0.01 },
      { "step": 3, "kind": "guard", "name": "AuthGuard", "note": "public route", "at": 0.11 },
      { "step": 9, "kind": "pipe", "name": "ParseProductIdPipe", "note": "param \"id\" = p1", "at": 0.49 },
      { "step": 10, "kind": "handler", "name": "ProductsController.one", "at": 0.49 },
      { "step": 15, "kind": "interceptor", "name": "ResponseMetaInterceptor", "note": "after: meta added", "at": 0.59 }
    ]
  }
}
```
*(shortened: the real list has all 15 stages)*

Errors have the same list in `pipeline`, so you can see **where** a request was stopped:

| Request | Status | Stopped by | Pieces that never ran |
|---|---|---|---|
| `POST /api/auth/login` with a `text/plain` body | 415 | `JsonBodyMiddleware` | guards, interceptors, pipes, handler |
| `GET /api/orders` without a token | 401 | `AuthGuard` | everything after it |
| `POST /api/products` as a customer | 403 | `RolesGuard` | interceptors, pipes, handler |
| 11th login attempt in a minute | 429 | `RateLimitGuard` | the password check |
| `GET /api/products/abc` | 400 | `ParseProductIdPipe` | handler, service |
| `POST /api/auth/signup` with bad fields | 422 | `ValidationPipe` | handler, service |
| Adding more than the stock to a cart | 409 | `CartsService` → `OutOfStockFilter` | – |
| Admin demo route that takes 2.5 s | 408 | `TimeoutInterceptor` | – |
| Admin demo route with a bug | 500 | `AllExceptionsFilter` | – |
| The same catalogue page twice | 200 | `ResponseCacheInterceptor` (HIT) | pipes, handler, service |

**3. The console:** `npm run start:trace` prints the stages under each log line (screenshot below).

**4. The preview page** replays 14 recordings of the real backend, stage by stage, with the phases lighting up and the skipped ones greyed out.

## What changed from Lab 8

| File | Change |
|---|---|
| `backend/src/pipeline/` | **new**: the request context and trace, 3 middleware classes, `RateLimitGuard`, 4 interceptors, the parameter pipes, 3 exception filters, `@TraceHandlers()`, `PipelineModule`, and `PipelineController` (`GET /api/pipeline` plus two admin demo routes for 408 and 500) |
| `backend/src/auth/roles.guard.ts` | **new**: the admin check moved out of `AuthGuard` |
| `backend/src/auth/auth.guard.ts` | now authentication only, and it records its decision |
| `backend/src/common/validation.ts` | `ValidationPipe` extended with tracing. It leaves single route/query values to the parameter pipes |
| `backend/src/common/api-exception.filter.ts` | replaced by `HttpExceptionFilter` + `AllExceptionsFilter` (same error shape, plus `requestId`) |
| `backend/src/main.ts` | Nest body parser off (JSON is read by `JsonBodyMiddleware`), the two global filters in the right order, trace headers exposed to the browser. The inline logger function became `LoggerMiddleware` |
| controllers | pipes on `:id` parameters, the cache interceptor on catalogue routes, `@UseFilters(OutOfStockFilter)` on carts and orders, the rate limit on login and signup, `@TraceHandlers()` |
| services | `OutOfStockException` instead of a plain 409; one `trace()` line in the main methods; `DatabaseService` has a version number for the cache |
| `backend/test/pipeline.test.js` | **new**: 10 tests of the order and of every piece |
| `frontend/js/app.js` | a malformed cart id now gets 400 (from `ParseCartIdPipe`) instead of 404, so the store starts a new cart in both cases. The footer text was updated |
| `index.html`, `assets/` | new preview page with the pipeline player |

The store's API is otherwise the same: all 9 Lab 8 tests still pass. The only test change is the cart id case (404 → 400) and the endpoint count (32 → 35).

## Tests

`npm test` builds the TypeScript and runs **19 tests** against the real NestJS app (on a temporary data file):

- The 9 store tests from Lab 8: catalogue, accounts, cart, orders, persistence across a restart, cancelling, reviews, admin CRUD, errors.
- The 10 pipeline tests:
  - the full order: middleware → guards → interceptors → pipes → handler → service → interceptors in reverse;
  - the request id and response headers;
  - the route-scoped body middleware (415, 400);
  - `AuthGuard` 401 and `RolesGuard` 403, with nothing running after them;
  - `RateLimitGuard` 429;
  - the meta interceptor, and the cache going MISS → HIT → MISS after a change;
  - `TimeoutInterceptor` 408;
  - the pipes: 422, 400s, and the `DefaultValuePipe` + `ParseIntPipe` chain;
  - all three exception filters, including that a 500 leaks no details;
  - `GET /api/pipeline`.

![npm test](screenshots/pipeline-tests.png)

## Screenshots

**`npm run start:trace`**: the request log with every stage. Shown in order: a login, the catalogue (cache MISS, then HIT), a customer stopped by `RolesGuard`, and a malformed id stopped by `ParseProductIdPipe`.

![console trace](screenshots/pipeline-console.png)

**Preview page.** The player replays real recordings:

| Cache HIT: pipes, controller and service skipped | 403: stopped by RolesGuard |
|---|---|
| ![](screenshots/player-hit.png) | ![](screenshots/player-403.png) |

| 409: the controller-scoped OutOfStockFilter | 500: a bug caught by AllExceptionsFilter |
|---|---|
| ![](screenshots/player-409.png) | ![](screenshots/player-500.png) |

| Preview page header | On a phone |
|---|---|
| ![](screenshots/preview-hero.png) | ![](screenshots/player-mobile.png) |

**The store on the Lab 9 backend.** Every request below went through the pipeline:

| Home | Added to cart (`POST /api/carts/:id/items`) |
|---|---|
| ![](screenshots/store-home.png) | ![](screenshots/store-shop.png) |

| Cart | Swagger: the new Pipeline (Lab 9) section |
|---|---|
| ![](screenshots/store-cart.png) | ![](screenshots/swagger-pipeline.png) |

## Structure

```
Lab 9/
├── index.html · assets/          preview page with the pipeline player (GitHub Pages)
├── backend/                      the NestJS backend (TypeScript)
│   ├── src/
│   │   ├── pipeline/             ← Lab 9
│   │   │   ├── request-context.ts            AsyncLocalStorage trace, X-Pipeline-Trace
│   │   │   ├── middleware/                   request-id, logger, json-body
│   │   │   ├── guards/rate-limit.guard.ts
│   │   │   ├── interceptors/                 response-meta, timing, timeout, response-cache
│   │   │   ├── pipes/param.pipes.ts          ParseProductIdPipe, ParseCartIdPipe, traced()
│   │   │   ├── filters/                      all-exceptions, http-exception, out-of-stock
│   │   │   ├── trace-handlers.decorator.ts   @TraceHandlers()
│   │   │   ├── pipeline.module.ts            middleware + global interceptors
│   │   │   └── pipeline.controller.ts        GET /api/pipeline, demo routes
│   │   ├── auth/                 AuthGuard (401), RolesGuard (403), @Auth, @CurrentUser
│   │   ├── catalog/ · reviews/ · carts/ · orders/ · health/ · database/   (from Lab 8)
│   │   ├── common/validation.ts  the global ValidationPipe
│   │   └── main.ts               body parser off, global pipe and filters, Swagger
│   ├── scripts/capture-traces.js npm run traces
│   └── test/                     api.test.js (Lab 8) · pipeline.test.js (Lab 9)
├── frontend/                     the store (Lab 3 → Lab 8 → here)
├── preview-api/                  browser stand-in API for the GitHub Pages store demo (from Lab 8)
├── docs/                         Swagger UI page, openapi.json, pipeline-traces.json
└── screenshots/
```

> GitHub Pages can only serve files; it cannot run NestJS. The preview page's player therefore replays recordings of the real backend (`npm run traces`), and the store demo there uses the browser stand-in API from Lab 8. To see the real pipeline, run the backend as shown above.
