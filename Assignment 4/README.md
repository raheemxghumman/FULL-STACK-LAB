# FixFlow: Campus Maintenance and Service Dispatch

**Assignment 4 · Full Stack Web Development (CS-301) · Fall 2026 · CLO-3 GA-4**
**Abdul Raheem · 241854 · BSCS-V-A (Shift-I) · Air University Islamabad**

The complete FixFlow application: a **React** frontend connected to the **NestJS + SQLite** backend from Assignment 3.
A requester reports a fault, a dispatcher assigns a technician, the technician records the work, and the requester confirms the repair and rates it.

| Dispatcher dashboard | One request, from report to feedback |
|---|---|
| ![](docs/dashboard-dispatcher.png) | ![](docs/request-details.png) |

## Run it

Node.js 20.19 or newer is needed. There is no database server to install.

```bash
npm run setup     # installs backend and frontend, creates backend/.env with a random secret
npm start         # builds the frontend and serves everything on http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm start` | The whole application on http://localhost:3000 (API docs: http://localhost:3000/api/docs) |
| `npm run dev` | Development: frontend on http://localhost:5173 with live reload, API on port 3000 |
| `npm test` | 84 backend tests and 14 frontend tests |
| `npm run seed` | Resets the database to the demo data (stop the app first) |

### Demo accounts

The login page has a button for the first account of each role.

| Role | Email | Password |
|---|---|---|
| Requester | `ali@fixflow.test`, `sara@fixflow.test`, `usman@fixflow.test` | `Requester2026` |
| Technician | `bilal@fixflow.test`, `imran@fixflow.test`, `zara@fixflow.test` | `Technician2026` |
| Dispatcher | `dispatcher@fixflow.test` | `Dispatch2026` |

### Try the whole workflow

1. Log in as **Requester** and choose *Report a fault*. Pick the category *Electrical*.
2. Log in as **Dispatcher**, open the new request and assign Bilal Hussain.
3. Log in as **Technician** (Bilal), start the work, then mark it as resolved with a note.
4. Log in as **Requester** again, confirm that it is fixed and give feedback.

## How the requirements are met

### 1. React components

| Where | Components |
|---|---|
| [`components/ui.jsx`](frontend/src/components/ui.jsx) | Reusable pieces driven only by props: `Field`, `Modal`, `StatusTag`, `PriorityTag`, `Pagination`, `WorkloadMeter`, `Rating`, `FormErrors`, `LoadError`, `Empty` |
| [`components/`](frontend/src/components) | `Layout` (sidebar and phone menu), `RequestTicket`, `ActionPanel` (workflow buttons and dialogs), `RouteGuards`, `Toasts` |
| [`pages/`](frontend/src/pages) | One component per route |
| [`utils/useForm.js`](frontend/src/utils/useForm.js) | A custom hook used by all eight forms: values, validation, server errors, sending state |

### 2. State management (Redux Toolkit)

| Slice | Holds |
|---|---|
| [`authSlice`](frontend/src/store/authSlice.js) | The logged-in user and session status |
| [`requestsSlice`](frontend/src/store/requestsSlice.js) | The request list with paging, and the open request |
| [`categoriesSlice`](frontend/src/store/categoriesSlice.js) | Categories |
| [`reportsSlice`](frontend/src/store/reportsSlice.js) | Dashboard numbers and the technician report |
| [`toastsSlice`](frontend/src/store/toastsSlice.js) | Short confirmation messages |

- API calls are async thunks, so every page has real loading, error and empty states.
- If a slow search finishes after a newer one, its result is ignored.
- Logging out clears every slice, so the next user never sees old data.
- State that belongs to one form or dialog stays in that component with `useState`. Filters and the page number live in the URL.

### 3. Routing (React Router)

| Path | Page | Who |
|---|---|---|
| `/login`, `/register` | Log in, create an account | Visitors |
| `/` | Dashboard, different for each role | Logged in |
| `/requests?q=&status=&priority=&categoryId=&page=` | Search, filter and page through requests | Logged in |
| `/requests/:id` | Details, history and next steps | Logged in |
| `/requests/new`, `/requests/:id/edit` | Report or edit a fault | Requester |
| `/technicians`, `/categories` | Technician report, category management | Dispatcher |
| `*` | Page not found | |

`RequireAuth`, `GuestOnly` and `RequireRole` in [`RouteGuards.jsx`](frontend/src/components/RouteGuards.jsx) protect the routes. After logging in, the user returns to the page they first asked for.

### 4. Frontend and backend connectivity

```
React page → thunk → api/client.js ──/api──▶ NestJS guards, pipes, services → TypeORM → SQLite
                                   ◀── { success, data, requestId } or { statusCode, message }
```

- [`api/client.js`](frontend/src/api/client.js) is the only file that calls the server. It adds the JWT, unwraps the response and turns failures into readable messages.
- The session survives a page refresh. An expired token (401) logs the user out with an explanation.
- Forms check the same limits as the backend before sending. The backend still checks everything, and its messages are shown in the form.
- If an action is refused because somebody else changed the request (409), the message is shown and the page reloads the request.
- In development, Vite passes `/api` on to port 3000. In normal use, NestJS serves the built frontend, so both share one address and CORS is not needed.

## Structure

```
├── package.json          setup, dev, start, seed, test
├── backend/              NestJS API + SQLite (documented in backend/README.md)
└── frontend/
    ├── src/
    │   ├── api/          client.js
    │   ├── store/        Redux store and slices
    │   ├── components/   shared components
    │   ├── pages/        one per route
    │   ├── utils/        useForm, validation, workflow rules
    │   └── styles/       app.css
    └── test/             14 tests (Vitest + Testing Library)
```

Only two things changed in the backend since Assignment 3: it can serve the built frontend ([`src/frontend.ts`](backend/src/frontend.ts)), and it has an optional `CORS_ORIGIN` setting.

## More screenshots

| Requests | Assigning a technician | Phone |
|---|---|---|
| ![](docs/requests.png) | ![](docs/assign.png) | <img src="docs/phone.png" width="220"> |

## Known limitations

- The JWT is kept in `localStorage`, and it cannot be revoked before it expires (1 hour).
- Other users' changes appear when a page is opened or reloaded; there are no live updates.

## Acknowledgements

- **Libraries:** React, React Router, Redux Toolkit, Vite, Vitest, Testing Library, the Barlow typeface, and the backend libraries listed in [`backend/README.md`](backend/README.md).
- **AI assistance:** I used an AI assistant while building and documenting this project.
