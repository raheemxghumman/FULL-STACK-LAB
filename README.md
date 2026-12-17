# Full Stack Web Development — Lab Work

**Abdulraheem** · BSCS-V-A (Shift-I) · Air University, Islamabad

| Lab | Contents |
|-----|----------|
| [Lab 2](Lab%202/) | Five HTML + CSS tasks: class timetable, Facebook home page, personal portfolio, "Nova Home" custom UI, IEEE paper template |
| [Lab 3](Lab%203/) | Bootstrap versions of all Lab 2 tasks, and "Kashi Ghar", a Bootstrap e-commerce store with signup, login, cart, reviews and checkout |
| [Assignment 1](Assignment%201/) | "ConnecFriend" social networking UI in Bootstrap: login, profile, news feed, invitations with ignore list, friend ratings, news sharing, likes/dislikes, and private messaging with a Socket.IO chat server |
| [Lab 4](Lab%204/) | Hands-on Practice on JavaScript: biography with `var` and objects, next prime, `createPhoneNumber()`, `roundMe()`, abs/ceil/floor, sum of multiples |
| [Lab 5](Lab%205/) | Advanced JavaScript in Node.js (CampusFlow): data sanitisation, array methods, immutable updates, classes and `this`, ES modules and JSON errors, callbacks, Promises, async/await with AbortController |
| [Lab - 6](Lab%20-%206/) | async/await `fetchUser()` returning a valid user or an error, and `Promise.all` accepting or rejecting a main promise based on two fetched results, with an animated [test UI](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%20-%206/) |
| [Lab 7](Lab%207/) | **Part 1:** Student Management System, the uploaded in-memory `node:http` API extended with Student, Teacher, Attendance and Marks CRUD, plus a [test UI](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%207/Part%201/public/) with 37 requirement checks. **Part 2:** persistent REST API (JSON file) for the Lab 3 "Kashi Ghar" store, with a copy of the [store](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%207/Part%202/store/) that uses it |
| [Lab 8](Lab%208/) | **NestJS backend** for the Lab 3 "Kashi Ghar" store: modules, controllers, services, DTO validation, auth guard and JSON-file persistence, with a copy of the store that uses it. [Preview page](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%208/) · [Swagger docs](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%208/docs/) |
| [Assignment 2](Assignment%202/) | **FixFlow**: a NestJS + TypeScript campus maintenance and dispatch API with JWT auth, roles and ownership, a request workflow with an audit history, an injection-token storage provider, validation pipes, middleware and an interceptor. 76 end-to-end tests and a Postman collection. [Project page](https://raheemxghumman.github.io/FULL-STACK-LAB/Assignment%202/) |
| [Lab 9](Lab%209/) | **The complete NestJS request pipeline** added to a copy of the Lab 8 store backend: 3 middleware, 3 guards (auth, roles, rate limit), 4 interceptors (response meta, timing, timeout, cache), global/custom/built-in pipes and 3 exception filters, bound at global, controller, route and parameter level. Each piece records itself (`X-Pipeline-Trace`), and 19 tests check the order. [Preview page with a pipeline player](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%209/) · [Swagger docs](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%209/docs/) |

| [Assignment 3](Assignment%203/fixflow-api/) | **FixFlow with a database**: the Assignment 2 API on SQLite through TypeORM, with migrations, foreign keys and constraints, transactions, optimistic locking and SQL filtering. 84 tests and a Postman collection with 218 assertions |
| [Assignment 4](Assignment%204/) | **The complete FixFlow application**: a React frontend (Redux Toolkit, React Router, role-protected pages) connected to the NestJS + SQLite backend. Requesters report faults, dispatchers assign technicians, and technicians record the repair |
Each lab folder has its own README with task descriptions, screenshots and live preview links
(served through GitHub Pages from this repository).
