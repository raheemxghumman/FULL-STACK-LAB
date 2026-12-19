// npm test: the store's own axios client (js/api) against the real NestJS backend, over HTTP.
// Uses a temporary database file, so backend/data/db.json is never touched.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

process.env.QUIET = '1';
process.env.DB_FILE = path.join(os.tmpdir(), `kashi-axios-test-${process.pid}.json`);

/* The two browser objects the client needs. */
const memoryStorage = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
};
globalThis.localStorage = memoryStorage();
globalThis.sessionStorage = memoryStorage();

let app, client, api;
before(async () => {
  const { createApp } = await import('../../backend/dist/main.js');
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  globalThis.KG_API_URL = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  client = await import('../js/api/http.js');
  api = await import('../js/api/services.js');
});
after(async () => { await app.close(); fs.rmSync(process.env.DB_FILE, { force: true }); });
beforeEach(() => client.token.clear());

/* Runs fn and returns the steps the interceptors reported. */
async function record(fn) {
  const steps = [];
  const stop = client.watch((s) => steps.push(s));
  try { await fn(); } finally { stop(); }
  return steps;
}

test('GET: params become the query string, undefined ones are left out', async () => {
  const steps = await record(async () => {
    const lamps = await api.catalogApi.products({ category: 'lamps', sort: 'price-asc', q: undefined });
    assert.deepEqual(lamps.data.map((p) => p.id), ['p10', 'p9']);
  });
  assert.deepEqual(steps[0].config.params, { category: 'lamps', sort: 'price-asc', q: undefined });
  assert.ok(!steps[1].response.request.path.includes('q='));
});

test('request interceptor: the login token is added to later requests', async () => {
  await assert.rejects(api.orderApi.list(), (e) => e.status === 401);
  const { data } = await api.authApi.login('demo@kashighar.pk', 'demo1234', false);
  client.token.set(data.token, false);
  const steps = await record(() => api.authApi.me());
  assert.equal(steps[0].config.headers.get('Authorization'), `Bearer ${data.token}`);
  assert.ok(Array.isArray((await api.orderApi.list()).data));
});

test('the whole purchase: POST, PATCH, PUT, DELETE, then an order', async () => {
  const { data } = await api.authApi.login('demo@kashighar.pk', 'demo1234', false);
  client.token.set(data.token, false);
  const cart = (await api.cartApi.create()).data;
  assert.equal((await api.cartApi.addItem(cart.id, 'p1', 1)).data.count, 1);
  assert.equal((await api.cartApi.setQty(cart.id, 'p1', 2)).data.count, 2);
  assert.equal((await api.cartApi.applyCoupon(cart.id, 'multan10')).data.coupon, 'MULTAN10');
  await api.cartApi.addItem(cart.id, 'p5', 1);
  assert.equal((await api.cartApi.removeItem(cart.id, 'p5')).data.count, 2);
  const order = (await api.orderApi.place({
    cartId: cart.id, deliveryMethod: 'standard',
    contact: { name: 'Demo Customer', email: 'demo@kashighar.pk', phone: '03001234567' },
    shipping: { address: 'House 12, Gulgasht Colony', area: '', city: 'Multan', postal: '60000' },
    payment: { method: 'cod' }, notes: ''
  })).data;
  assert.equal((await api.orderApi.cancel(order.id)).data.status, 'Cancelled');
});

test('errors: one ApiError with the status, message and field details of the API', async () => {
  await assert.rejects(api.authApi.signup({ name: 'A', email: 'x', phone: '1', city: 'Paris', password: 'short' }), (e) => {
    assert.ok(e instanceof client.ApiError);
    assert.equal(e.status, 422);
    assert.equal(e.details.length, 5);
    assert.match(e.message, /Password/);
    return true;
  });
  await assert.rejects(api.cartApi.get('00000000-0000-4000-8000-000000000000'), (e) => e.status === 404 && /Cart not found/.test(e.message));
});

test('401 with a token: the session ends; a wrong password does not end it', async () => {
  let ended = 0;
  client.onSessionEnded(() => ended++);
  client.token.set('not-a-real-token', true);
  await assert.rejects(api.authApi.login('demo@kashighar.pk', 'wrong-password', false), (e) => e.status === 401);
  assert.equal(ended, 0);
  await assert.rejects(api.authApi.me(), (e) => e.status === 401);
  assert.equal(ended, 1);
  assert.equal(client.token.get(), null);
});

test('AbortController: a cancelled request is marked and never retried', async () => {
  const controller = new AbortController();
  const steps = await record(async () => {
    const search = api.catalogApi.products({ q: 'vase' }, { signal: controller.signal });
    controller.abort();
    await assert.rejects(search, (e) => e.cancelled === true);
  });
  assert.ok(!steps.some((s) => s.step === 'retry'));
});

test('no answer: a GET is sent three times, a POST only once', async () => {
  let hits = 0;
  const dead = http.createServer((req) => { hits++; req.socket.destroy(); });
  await new Promise((done) => dead.listen(0, '127.0.0.1', done));
  const baseURL = `http://127.0.0.1:${dead.address().port}`;
  await assert.rejects(client.http.get('/x', { baseURL }), (e) => e.status === 0 && /could not be reached/.test(e.message));
  assert.equal(hits, 3);
  await assert.rejects(client.http.post('/x', {}, { baseURL }));
  assert.equal(hits, 4);
  dead.close();
});

test('CORS: the API allows the frontend origin and no unknown one', async () => {
  const preflight = (origin) => fetch(`${globalThis.KG_API_URL}/api/orders`, {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' }
  });
  assert.equal((await preflight('http://localhost:5173')).headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal((await preflight('https://evil.example')).headers.get('access-control-allow-origin'), null);
});

test('demo adapter: the online demo gives the same answers through the same client', async () => {
  const { demoAdapter } = await import('../js/api/demo-adapter.js');
  const demo = { adapter: demoAdapter, baseURL: '/api' };
  const real = (await client.http.get('/products', { params: { category: 'tiles' } })).data;
  const fake = (await client.http.get('/products', { ...demo, params: { category: 'tiles' } })).data;
  assert.deepEqual(fake.data.map((p) => p.id), real.data.map((p) => p.id));
  await assert.rejects(client.http.get('/orders', demo), (e) => e.status === 401);
  const steps = await record(() => client.http.get('/categories', { ...demo, demoFailures: 2 }));
  assert.deepEqual(steps.map((s) => s.step), ['request', 'retry', 'request', 'retry', 'request', 'response']);
});
