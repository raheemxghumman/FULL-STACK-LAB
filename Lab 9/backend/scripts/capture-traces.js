// npm run traces
// Starts the real NestJS app on a temporary database, sends one request for each pipeline scenario
// with X-Debug-Pipeline: 1, and saves what came back (status, headers, body, every pipeline stage)
// to ../docs/pipeline-traces.json. The Lab 9 preview page on GitHub Pages replays these recordings,
// because GitHub Pages cannot run NestJS itself.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.QUIET = "1";
process.env.DB_FILE = path.join(os.tmpdir(), `kashi-traces-${process.pid}.json`);
fs.rmSync(process.env.DB_FILE, { force: true });
const { createApp } = await import("../dist/main.js");
const { app } = await createApp();
await app.listen(0, "127.0.0.1");
const base = `http://127.0.0.1:${app.getHttpServer().address().port}`;

async function call(method, p, body, { token, headers = {} } = {}) {
  const h = { "X-Debug-Pipeline": "1", ...headers };
  if (body !== undefined && !h["Content-Type"]) h["Content-Type"] = "application/json";
  if (token) h.Authorization = `Bearer ${token}`;
  const raw = body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  const res = await fetch(base + p, { method, headers: h, body: raw });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  return { method, path: p, sent: raw, sentHeaders: h, status: res.status, headers: res.headers, body: json };
}

/* Keeps the recording small: long lists are cut to 2 items, tokens shortened. */
function shorten(v, key = "") {
  if (Array.isArray(v)) return v.length > 2 ? [...v.slice(0, 2).map((x) => shorten(x)), `… ${v.length - 2} more`] : v.map((x) => shorten(x));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([k]) => k !== "pipeline").map(([k, x]) => [k, shorten(x, k)]));
  if (key === "token" && typeof v === "string") return v.slice(0, 8) + "…";
  if (key === "description" && typeof v === "string" && v.length > 70) return v.slice(0, 67) + "…";
  return v;
}

const scenarios = [];
function record(id, title, story, r) {
  const stages = (r.body && (r.body.meta?.pipeline || r.body.pipeline)) || [];
  const pick = ["x-request-id", "x-response-time", "x-cache", "x-ratelimit-remaining", "retry-after", "x-pipeline-trace"];
  scenarios.push({
    id, title, story,
    request: {
      method: r.method, path: r.path,
      headers: Object.fromEntries(Object.entries(r.sentHeaders).map(([k, v]) => [k, k === "Authorization" ? v.slice(0, 15) + "…" : v])),
      body: r.sent && r.sent.startsWith("{") ? (() => { try { return shorten(JSON.parse(r.sent)); } catch { return r.sent; } })() : r.sent ?? null
    },
    status: r.status,
    headers: Object.fromEntries(pick.filter((k) => r.headers.get(k)).map((k) => [k, r.headers.get(k)])),
    body: shorten(r.body),
    stages
  });
  console.log(`${String(r.status).padEnd(4)} ${title.padEnd(44)} ${stages.length} stages`);
}

// tokens and a cart to work with
const customer = (await call("POST", "/api/auth/login", { email: "demo@kashighar.pk", password: "demo1234" })).body.data.token;
const admin = (await call("POST", "/api/auth/login", { email: "admin@kashighar.pk", password: "admin1234" })).body.data.token;
const cart = (await call("POST", "/api/carts")).body.data.id;

record("browse", "Browse the catalogue", "A shopper opens the Lamps category. Every piece of the pipeline runs: the cache has nothing yet (MISS), so the ValidationPipe checks the query, the controller calls the service, and the answer is stored on the way out.",
  await call("GET", "/api/products?category=lamps&sort=price-asc"));
record("cache-hit", "The same page again (cache HIT)", "The same URL a moment later. ResponseCacheInterceptor answers from memory: the pipes, the controller and the service are skipped, and the response is much faster.",
  await call("GET", "/api/products?category=lamps&sort=price-asc"));
record("login", "Log in", "POST with a JSON body: JsonBodyMiddleware parses it, the method-scoped RateLimitGuard counts the attempt, the ValidationPipe checks the LoginDto, and AuthService checks the password hash.",
  await call("POST", "/api/auth/login", { email: "demo@kashighar.pk", password: "demo1234" }));
record("add-to-cart", "Add to cart", "Two parameter sources: ParseCartIdPipe checks the :id in the URL is a UUID, then the ValidationPipe checks the body (AddItemDto). The service caps the quantity at the stock and saves.",
  await call("POST", `/api/carts/${cart}/items`, { productId: "p9", qty: 1 }));
record("checkout", "Checkout (place an order)", "A logged-in customer places an order. AuthGuard attaches the user, the nested CreateOrderDto is validated, and OrdersService takes the items out of stock.",
  await call("POST", "/api/orders", {
    cartId: cart, deliveryMethod: "standard",
    contact: { name: "Abdul Raheem", email: "demo@kashighar.pk", phone: "03001234567" },
    shipping: { address: "House 12, Street 4, Gulgasht", city: "Multan", postal: "60000" },
    payment: { method: "cod" }
  }, { token: customer }));
record("no-login", "Not logged in (401)", "My orders need a login. AuthGuard finds no token and stops the request at once: no interceptor, pipe or handler runs. HttpExceptionFilter writes the 401.",
  await call("GET", "/api/orders"));
record("not-admin", "Customer tries an admin route (403)", "AuthGuard knows who it is (a customer), then RolesGuard refuses because adding products needs the admin.",
  await call("POST", "/api/products", { name: "Kashi Pen Holder", category: "tableware", price: 900, stock: 15, description: "A small hand-painted pen holder." }, { token: customer }));
for (let i = 1; i <= 10; i++) await call("POST", "/api/auth/login", { email: "guess@example.com", password: `guess-${i}` });
record("rate-limit", "Password guessing (429)", "The 11th login attempt for the same email within a minute. The method-scoped RateLimitGuard stops it with 429 and a Retry-After header; the password is never checked.",
  await call("POST", "/api/auth/login", { email: "guess@example.com", password: "guess-11" }));
record("not-json", "Body is not JSON (415)", "A body sent as text/plain is refused by the route-scoped JsonBodyMiddleware before any guard runs.",
  await call("POST", "/api/auth/login", "email=demo@kashighar.pk&password=demo1234", { headers: { "Content-Type": "text/plain" } }));
record("invalid", "Invalid signup form (422)", "The ValidationPipe checks the SignupDto and lists every problem in details, so the signup page can show each message next to its field.",
  await call("POST", "/api/auth/signup", { name: "A", email: "not-an-email", phone: "123", city: "Paris", password: "short" }));
record("bad-id", "Malformed product id (400)", "ParseProductIdPipe sees that \"abc\" cannot be a product id (they look like p12) and refuses it before the controller looks it up.",
  await call("GET", "/api/products/abc"));
const cart2 = (await call("POST", "/api/carts")).body.data.id;
await call("POST", `/api/carts/${cart2}/items`, { productId: "p7", qty: 10 });
record("stock", "More than the stock (409)", "The cart already holds all 4 tile panels. CartsService throws OutOfStockException, and the controller-scoped OutOfStockFilter (not the global one) adds a code and a hint.",
  await call("POST", `/api/carts/${cart2}/items`, { productId: "p7" }));
record("timeout", "Too slow (408)", "An admin demo route that waits 2.5 s, with @RequestTimeout(1500). TimeoutInterceptor stops waiting after 1.5 s and answers 408.",
  await call("GET", "/api/pipeline/demo/slow?ms=2500", undefined, { token: admin }));
record("crash", "A bug in a handler (500)", "An admin demo route that reads a property of undefined. The TypeError is not an HttpException, so the catch-all AllExceptionsFilter logs the stack on the server and sends a plain 500.",
  await call("GET", "/api/pipeline/demo/crash", undefined, { token: admin }));

const pipeline = (await call("GET", "/api/pipeline")).body.data;
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "pipeline-traces.json");
fs.writeFileSync(out, JSON.stringify({ recordedAt: new Date().toISOString(), pipeline, scenarios }, null, 1));
await app.close();
fs.rmSync(process.env.DB_FILE, { force: true });
console.log(`\nWrote ${scenarios.length} recorded requests to ${out}`);
