// Lab 9 tests: the NestJS request pipeline.   npm test
// Every request is sent with  X-Debug-Pipeline: 1,  so the response says which pieces of the pipeline it
// passed through, in order (meta.pipeline on success, pipeline on errors). The tests check that order.
// Uses a temporary database file, so data/db.json is never touched.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.QUIET = "1";
process.env.DB_FILE = path.join(os.tmpdir(), `kashi-pipeline-test-${process.pid}.json`);
const { createApp } = await import("../dist/main.js");

let app, base, admin, customer;
before(async () => {
  fs.rmSync(process.env.DB_FILE, { force: true });
  ({ app } = await createApp());
  await app.listen(0, "127.0.0.1");
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  admin = (await call("POST", "/api/auth/login", { email: "admin@kashighar.pk", password: "admin1234" })).body.data.token;
  customer = (await call("POST", "/api/auth/login", { email: "demo@kashighar.pk", password: "demo1234" })).body.data.token;
});
after(async () => { await app.close(); fs.rmSync(process.env.DB_FILE, { force: true }); });

async function call(method, p, body, { token, headers = {} } = {}) {
  const h = { "X-Debug-Pipeline": "1", ...headers };
  if (body !== undefined && !h["Content-Type"]) h["Content-Type"] = "application/json";
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  const stages = (json && (json.meta?.pipeline || json.pipeline)) || [];
  return { status: res.status, headers: res.headers, body: json, stages, names: stages.map((s) => s.name) };
}

/** The kinds of stages in order, with repeats squashed: middleware, guard, interceptor, pipe, ... */
const kinds = (stages) => stages.map((s) => s.kind).filter((k, i, all) => k !== all[i - 1]);

test("order: middleware → guards → interceptors → pipes → handler → service → interceptors (reverse)", async () => {
  const r = await call("GET", "/api/products?category=lamps&sort=price-asc");
  assert.equal(r.status, 200);
  assert.deepEqual(kinds(r.stages), ["middleware", "guard", "interceptor", "pipe", "handler", "service", "interceptor"]);
  assert.deepEqual(r.names.slice(0, 4), ["RequestIdMiddleware", "LoggerMiddleware", "AuthGuard", "RolesGuard"]);
  const inbound = r.stages.filter((s) => s.kind === "interceptor" && !s.note.startsWith("after")).map((s) => s.name);
  const outbound = r.stages.filter((s) => s.kind === "interceptor" && s.note.startsWith("after")).map((s) => s.name);
  assert.deepEqual(inbound, ["ResponseMetaInterceptor", "TimingInterceptor", "TimeoutInterceptor", "ResponseCacheInterceptor"]);
  assert.deepEqual(outbound, [...inbound].reverse(), "interceptors unwind in the opposite order");
  assert.ok(r.names.includes("ValidationPipe") && r.names.includes("ProductsController.list") && r.names.includes("ProductsService.list"));
  assert.deepEqual(r.body.data.map((p) => p.id), ["p10", "p9"], "the store answer itself is unchanged");
});

test("middleware: request id, response headers, client id kept, logger", async () => {
  const r = await call("GET", "/health");
  assert.match(r.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.equal(r.body.meta.requestId, r.headers.get("x-request-id"));
  assert.match(r.headers.get("x-response-time"), /^[\d.]+ms$/);
  assert.match(r.headers.get("x-pipeline-trace"), /^mw:RequestId\(id [0-9a-f]{8}\) > mw:Logger > guard:Auth/);
  const mine = await call("GET", "/health", undefined, { headers: { "X-Request-Id": "my-trace-12345" } });
  assert.equal(mine.headers.get("x-request-id"), "my-trace-12345", "a safe id from the client is kept");
});

test("middleware (route-scoped): JSON bodies only: 415 not JSON, 400 broken JSON, before any guard", async () => {
  const text = await call("POST", "/api/auth/login", "email=a", { headers: { "Content-Type": "text/plain" } });
  assert.equal(text.status, 415);
  assert.deepEqual(kinds(text.stages), ["middleware", "filter"], "stopped in middleware: no guard, pipe or handler ran");
  const broken = await call("POST", "/api/auth/login", "{oops");
  assert.equal(broken.status, 400);
  assert.match(broken.body.error, /not valid JSON/);
  assert.ok(broken.body.requestId, "even a broken body gets a request id");
  const get = await call("GET", "/api/categories");
  assert.ok(!get.names.includes("JsonBodyMiddleware"), "not bound to GET routes");
});

test("guards: AuthGuard 401, RolesGuard 403, and nothing after a guard runs", async () => {
  const noToken = await call("GET", "/api/orders");
  assert.equal(noToken.status, 401);
  assert.equal(noToken.stages.at(-2).name, "AuthGuard");
  assert.equal(noToken.headers.get("www-authenticate"), "Bearer");

  const product = { name: "Kashi Pen Holder", category: "tableware", price: 900, stock: 15, description: "A small hand-painted pen holder for the study table." };
  const customerTry = await call("POST", "/api/products", product, { token: customer });
  assert.equal(customerTry.status, 403);
  assert.deepEqual(customerTry.names.slice(-3), ["AuthGuard", "RolesGuard", "HttpExceptionFilter"]);
  assert.ok(!customerTry.stages.some((s) => ["interceptor", "pipe", "handler"].includes(s.kind)), "interceptors, pipes and the handler never ran");

  const adminTry = await call("POST", "/api/products", product, { token: admin });
  assert.equal(adminTry.status, 201);
  assert.equal(adminTry.stages.find((s) => s.name === "RolesGuard").note, "admin ok");
});

test("guard (method-scoped): RateLimitGuard allows 10 logins a minute per email, then 429", async () => {
  let r;
  for (let i = 1; i <= 10; i++) {
    r = await call("POST", "/api/auth/login", { email: "guess@example.com", password: `wrong-${i}` });
    assert.equal(r.status, 401, `attempt ${i} reaches the service`);
  }
  assert.equal(r.headers.get("x-ratelimit-remaining"), "0");
  r = await call("POST", "/api/auth/login", { email: "guess@example.com", password: "wrong-11" });
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get("retry-after")) > 0);
  assert.equal(r.stages.at(-2).name, "RateLimitGuard");
  assert.ok(!r.names.includes("AuthService.login"), "the password was not even checked");
  const other = await call("POST", "/api/auth/login", { email: "demo@kashighar.pk", password: "demo1234" });
  assert.equal(other.status, 200, "another email is counted separately");
});

test("interceptors: meta added, cache MISS → HIT (handler skipped) → MISS after a change", async () => {
  const url = "/api/products?category=vases";
  const first = await call("GET", url);
  assert.equal(first.headers.get("x-cache"), "MISS");
  assert.equal(first.body.meta.cache, "MISS");
  assert.equal(typeof first.body.meta.durationMs, "number");

  const second = await call("GET", url);
  assert.equal(second.headers.get("x-cache"), "HIT");
  assert.deepEqual(second.body.data, first.body.data);
  assert.ok(!second.stages.some((s) => ["pipe", "handler", "service"].includes(s.kind)), "on a HIT the pipes, handler and service are skipped");

  const vase = first.body.data[0].id;
  await call("PATCH", `/api/products/${vase}`, { stock: 99 }, { token: admin });   // any save changes the data version
  const third = await call("GET", url);
  assert.equal(third.headers.get("x-cache"), "MISS", "the change made the cached answer out of date");
  assert.equal(third.body.data.find((p) => p.id === vase).stock, 99, "and the new stock is shown at once");
});

test("interceptor: TimeoutInterceptor answers 408 when the handler is too slow", async () => {
  const fast = await call("GET", "/api/pipeline/demo/slow?ms=10", undefined, { token: admin });
  assert.equal(fast.status, 200);
  const slow = await call("GET", "/api/pipeline/demo/slow?ms=2500", undefined, { token: admin });
  assert.equal(slow.status, 408);
  assert.ok(slow.stages.some((s) => s.name === "TimeoutInterceptor" && s.note.startsWith("408")));
});

test("pipes: ValidationPipe 422, ParseProductIdPipe / ParseCartIdPipe 400, DefaultValuePipe + ParseIntPipe", async () => {
  const invalid = await call("POST", "/api/reviews", { productId: "p1", rating: 9, name: "A", text: "x" });
  assert.equal(invalid.status, 422);
  assert.ok(invalid.body.details.length >= 3);
  assert.match(invalid.stages.find((s) => s.name === "ValidationPipe").note, /CreateReviewDto 422/);

  const badProduct = await call("GET", "/api/products/abc");
  assert.equal(badProduct.status, 400);
  assert.ok(!badProduct.names.includes("ProductsController.one"), "the handler never ran");
  assert.equal((await call("GET", "/api/products/P3")).body.data.id, "p3", "the pipe also normalises the id");

  assert.equal((await call("GET", "/api/carts/12345")).status, 400);

  const reviews = await call("GET", "/api/products/p1/reviews");
  assert.deepEqual(reviews.names.filter((n) => /Pipe$/.test(n)), ["ParseProductIdPipe", "DefaultValuePipe", "ParseIntPipe"]);
  assert.equal(reviews.stages.find((s) => s.name === "ParseIntPipe").note, 'query "limit" = 20');
  assert.equal((await call("GET", "/api/products/p1/reviews?limit=1")).body.data.length, 1);
  assert.equal((await call("GET", "/api/products/p1/reviews?limit=ten")).status, 400);
});

test("filters: controller-scoped OutOfStockFilter, global HttpExceptionFilter, AllExceptionsFilter for bugs", async () => {
  const cart = (await call("POST", "/api/carts")).body.data.id;
  await call("POST", `/api/carts/${cart}/items`, { productId: "p7", qty: 10 });   // all 4 in stock
  const stock = await call("POST", `/api/carts/${cart}/items`, { productId: "p7" });
  assert.equal(stock.status, 409);
  assert.equal(stock.body.code, "OUT_OF_STOCK");
  assert.equal(stock.body.details[0].available, 4);
  assert.equal(stock.stages.at(-1).name, "OutOfStockFilter");

  const missing = await call("GET", "/api/products/p999");
  assert.equal(missing.status, 404);
  assert.equal(missing.stages.at(-1).name, "HttpExceptionFilter");
  assert.equal(missing.body.code, undefined, "the stock filter only applies to its own exception");

  const bug = await call("GET", "/api/pipeline/demo/crash", undefined, { token: admin });
  assert.equal(bug.status, 500);
  assert.equal(bug.stages.at(-1).name, "AllExceptionsFilter");
  assert.equal(bug.body.error, "Something went wrong on the server. Please try again.");
  assert.ok(!JSON.stringify(bug.body).includes("TypeError"), "no internal details leak to the client");

  const unknown = await call("GET", "/api/nothing-here");
  assert.equal(unknown.status, 404);
  assert.ok(unknown.body.requestId, "even an unknown route has a request id");
});

test("GET /api/pipeline lists the 18 pieces in order", async () => {
  const r = await call("GET", "/api/pipeline");
  assert.equal(r.body.count, 18);
  assert.deepEqual([...new Set(r.body.data.map((p) => p.kind))], ["middleware", "guard", "interceptor", "pipe", "handler", "service", "filter"]);
});
