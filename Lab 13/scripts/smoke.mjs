// Checks a running store from the outside, the way a customer uses it. The pipeline runs this after each deployment.
//   node scripts/smoke.mjs http://localhost:8085 [--version <git sha>] [--orders <minimum number of old orders>]
import assert from 'node:assert/strict';

const [base = 'http://localhost:8085', ...args] = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

let token;
async function call(method, path, body) {
  const res = await fetch(base + path, {
    method, signal: AbortSignal.timeout(10000),
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}\n      ${err.message}`);
    process.exit(1);
  }
}

await check('the store page and axios are served', async () => {
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Kashi Ghar/);
  assert.equal((await fetch(`${base}/js/vendor/axios.min.js`)).status, 200);
});
await check('the API is healthy and is the expected version', async () => {
  const { body } = await call('GET', '/health');
  assert.equal(body.status, 'ok');
  if (option('--version')) assert.equal(body.version, option('--version'));
});
await check('the catalogue has 12 products', async () => {
  assert.equal((await call('GET', '/api/products')).body.total, 12);
});
await check('orders are refused without a login', async () => {
  assert.equal((await call('GET', '/api/orders')).status, 401);
});
await check('a customer can log in', async () => {
  const { status, body } = await call('POST', '/api/auth/login', { email: 'demo@kashighar.pk', password: 'demo1234' });
  assert.equal(status, 200);
  token = body.data.token;
});
if (option('--orders')) {
  await check(`at least ${option('--orders')} earlier order is still saved`, async () => {
    assert.ok((await call('GET', '/api/orders')).body.data.length >= Number(option('--orders')));
  });
}
await check('an order can be placed and cancelled', async () => {
  const cart = (await call('POST', '/api/carts')).body.data;
  assert.equal((await call('POST', `/api/carts/${cart.id}/items`, { productId: 'p1', qty: 1 })).status, 200);
  const order = await call('POST', '/api/orders', {
    cartId: cart.id, deliveryMethod: 'standard',
    contact: { name: 'Smoke Test', email: 'demo@kashighar.pk', phone: '03001234567' },
    shipping: { address: 'House 12, Gulgasht Colony', city: 'Multan', postal: '60000' },
    payment: { method: 'cod' }
  });
  assert.equal(order.status, 201);
  const cancelled = await call('PATCH', `/api/orders/${order.body.data.id}`, { status: 'Cancelled' });   // gives the stock back
  assert.equal(cancelled.body.data.status, 'Cancelled');
});
console.log(`\nThe store at ${base} works.`);
