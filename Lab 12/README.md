# Lab 12: Connecting the frontend and backend with axios

**Abdul Raheem · 241854 · BSCS-V-A (Shift-I) · Air University, Islamabad · Full Stack Web Development Lab**

> **Task:** Use the e-commerce store from the previous labs and connect its frontend and backend using axios.

| [**Demo page**](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2012/) | [**Store demo**](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2012/frontend/) | [API docs (Swagger)](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2012/docs/) |
|---|---|---|

The *Kashi Ghar* store now runs as two separate programs: the pages on port **5173** and the NestJS backend on port **3000**. Every request between them goes through one axios client. The earlier labs are unchanged; this folder is a copy.

![The store, with the axios panel listing its requests](screenshots/store-axios.png)

## Run it

You need Node.js 20 or newer.

```bash
cd "Lab 12"
npm run setup     # installs the backend and the frontend
npm start         # starts both; open http://localhost:5173
npm test          # 19 backend tests and 9 axios tests
```

| Account | Email | Password |
|---|---|---|
| Customer | `demo@kashighar.pk` | `demo1234` |
| Admin | `admin@kashighar.pk` | `admin1234` |

The **axios** button in the corner of the store lists every request with its method, URL, status and time.

## How it is connected

```
page (shop.js, cart.js …)
  └─ app.js               KG.addToCart("p1", 1)
      └─ services.js      cartApi.addItem(cartId, "p1", 1)
          └─ http.js      axios instance: token added, errors handled
              └─ HTTP     POST http://localhost:3000/api/carts/:id/items
                  └─ NestJS backend  →  { "data": { …cart } }
```

| File in [`frontend/js/api/`](frontend/js/api/) | What it does |
|---|---|
| [`http.js`](frontend/js/api/http.js) | The axios instance and its two interceptors |
| [`services.js`](frontend/js/api/services.js) | One function per backend endpoint |
| [`config.js`](frontend/js/api/config.js) | Finds the address of the backend |
| [`activity.js`](frontend/js/api/activity.js) | The panel that lists the requests |
| [`demo-adapter.js`](frontend/js/api/demo-adapter.js) | Replaces the network in the online demo only |

### What axios is used for

| Feature | Use in the store |
|---|---|
| `axios.create()` | One instance with the base URL, a 10 second timeout and JSON headers |
| `get` `post` `put` `patch` `delete` | Products, cart, coupon, login, reviews and orders |
| `params` | Builds `?category=lamps&sort=price-asc`; empty filters are left out |
| Request interceptor | Adds `Authorization: Bearer <token>` after login |
| Response interceptor | Turns every failure into one `ApiError` with a status, a message and the invalid fields |
| 401 handling | Removes an expired token and asks the user to log in again |
| Retry | A `GET` that gets no answer is sent up to two more times. A `POST` is never repeated, so an order cannot be placed twice |
| `AbortController` | A new search cancels the one before it, so an old answer cannot replace a newer one |
| `Promise.all` | Loads the products, categories, delivery options, reviews and cart together |

### CORS

The two ports are two origins, so the browser blocks the answers unless the backend allows the frontend. [`main.ts`](backend/src/main.ts) allows `http://localhost:5173`, and a test checks that an unknown origin is refused. Set `CORS_ORIGIN` to change the list.

## The online demo

GitHub Pages can only serve files, so it cannot run NestJS. On the demo pages, axios uses a custom **adapter** that gets its answers from a small stand-in API in the browser ([`frontend/demo-api`](frontend/demo-api/)), with the same endpoints. The axios instance, the interceptors and the services are the same code that talks to the real backend. A test compares the two.

The [demo page](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2012/) runs eight example requests and shows the code, what axios did, and the result:

![Demo page: a GET retried after no answer](screenshots/console.png)

## What changed from Lab 9

| Part | Change |
|---|---|
| `frontend/js/api.js` (used `fetch`) | Replaced by the axios files in `frontend/js/api/` |
| `frontend/js/app.js` | Calls the services instead of building requests |
| `frontend/js/shop.js` | Cancelled searches are ignored |
| Frontend pages | Load `app.js` as an ES module and import axios through an import map |
| `backend/src/main.ts` | CORS allows only the frontend's address |
| `frontend/test/` | New: 9 tests of the axios client against the real backend |

## More screenshots

| Checkout, after logging in | Order history |
|---|---|
| ![](screenshots/checkout.png) | ![](screenshots/account.png) |

## Structure

```
Lab 12/
├── package.json        setup, start and test for both parts
├── backend/            NestJS API (from Lab 9), data saved in backend/data/db.json
├── frontend/           the store
│   ├── js/api/         the axios client
│   ├── js/vendor/      axios 1.22.0, copied from npm
│   ├── demo-api/       stand-in API for GitHub Pages
│   └── test/           axios tests
├── docs/               Swagger page
└── index.html, assets/ demo page
```
