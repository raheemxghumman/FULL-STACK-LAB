/* Lab 12 demo page: runs example requests through the store's own axios client (../frontend/js/api). */
import axios from 'axios';
import { http, token, watch } from '../frontend/js/api/http.js';
import { authApi, cartApi, catalogApi, orderApi } from '../frontend/js/api/services.js';

/* The page prints the source of each function, so what you read is what runs. */
const EXAMPLES = {
  'Load products': async () => {
    const answer = await catalogApi.products({ category: 'lamps', sort: 'price-asc' });
    return answer.data;
  },
  'Load several at once': async () => {
    const [categories, delivery] = await Promise.all([
      catalogApi.categories(),
      catalogApi.deliveryOptions()
    ]);
    return { categories: categories.data, delivery: delivery.data };
  },
  'Fill a cart': async () => {
    const cart = (await cartApi.create()).data;
    await cartApi.addItem(cart.id, 'p1', 1);
    await cartApi.setQty(cart.id, 'p1', 2);
    const answer = await cartApi.applyCoupon(cart.id, 'MULTAN10');
    return answer.data.totals.standard;
  },
  'Log in, then get orders': async () => {
    const { data } = await authApi.login('demo@kashighar.pk', 'demo1234', false);
    token.set(data.token, false);
    const orders = await orderApi.list();   // the interceptor adds the token
    return { user: data.user.name, orders: orders.data };
  },
  'Orders without a login': async () => {
    token.clear();
    return orderApi.list();
  },
  'Sign up with mistakes': async () => {
    return authApi.signup({
      name: 'A', email: 'not-an-email', phone: '123',
      city: 'Multan', password: 'short'
    });
  },
  'Cancel an old search': async () => {
    const first = new AbortController();
    const old = catalogApi.products({ q: 'va' }, { signal: first.signal })
      .catch((err) => err.message);
    first.abort();                          // the user typed another letter
    const answer = await catalogApi.products({ q: 'vase' });
    return { old: await old, names: answer.data.map((product) => product.name) };
  },
  'Retry after no answer': async () => {
    // this demo lets the first two attempts fail
    const answer = await http.get('/categories', { demoFailures: 2 });
    return answer.data;
  }
};

const $ = (id) => document.getElementById(id);
const LABELS = { request: 'Request', response: 'Response', error: 'Error', retry: 'Retry', cancelled: 'Cancelled' };

const source = (fn) => {
  const lines = fn.toString().replace(/\r/g, '').split('\n').slice(1, -1);
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return lines.map((l) => l.slice(indent)).join('\n');
};

function describe({ step, config, status, attempt }) {
  const url = axios.getUri({ ...config, baseURL: http.defaults.baseURL });
  const line = `${config.method.toUpperCase()} ${url}`;
  if (step === 'request') return line + (config.headers.has('Authorization') ? '  + token' : '');
  if (step === 'retry') return `${line}  no answer, sending it again (${attempt} of 2)`;
  if (step === 'cancelled') return line;
  return `${line}  ${status || 'no answer'}`;
}

function addStep(info) {
  const li = document.createElement('li');
  li.className = info.step;
  const [label, text, time] = ['b', 'span', 'time'].map((tag) => li.appendChild(document.createElement(tag)));
  label.textContent = LABELS[info.step];
  text.textContent = describe(info);
  if (info.step !== 'request') time.textContent = `${Date.now() - info.config.startedAt} ms`;
  $('steps').append(li);
}

async function run(name) {
  for (const b of $('picker').children) {
    b.setAttribute('aria-pressed', String(b.textContent === name));
    b.disabled = true;
  }
  $('code').textContent = source(EXAMPLES[name]);
  $('steps').replaceChildren();
  $('result').textContent = 'Waiting for the answer…';
  const stop = watch(addStep);
  try {
    $('result').textContent = JSON.stringify(await EXAMPLES[name](), null, 2);
  } catch (err) {
    $('result').textContent = `${err.name}: ${err.message}\n\n` +
      JSON.stringify({ status: err.status, details: err.details }, null, 2);
  }
  stop();
  for (const b of $('picker').children) b.disabled = false;
}

for (const name of Object.keys(EXAMPLES)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name;
  b.addEventListener('click', () => run(name));
  $('picker').append(b);
}
run('Load products');
