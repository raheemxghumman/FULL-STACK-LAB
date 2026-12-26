# Lab 13: Docker deployment and CI/CD pipeline

**Abdul Raheem · 241854 · BSCS-V-A (Shift-I) · Air University, Islamabad · Full Stack Web Development Lab**

> **Task:** Deploy your e-commerce store using Docker images and design a complete CI/CD pipeline for the e-commerce store application.

[![Lab 13 CI/CD](https://github.com/raheemxghumman/FULL-STACK-LAB/actions/workflows/lab-13-ci-cd.yml/badge.svg?branch=main)](https://github.com/raheemxghumman/FULL-STACK-LAB/actions/workflows/lab-13-ci-cd.yml)

| [**Live store (Alternate Clouds)**](https://kashi-ghar-store-app.alternatefutures.ai) | [**Demo page**](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2013/) | [**Pipeline runs**](https://github.com/raheemxghumman/FULL-STACK-LAB/actions/workflows/lab-13-ci-cd.yml) | [Store demo](https://raheemxghumman.github.io/FULL-STACK-LAB/Lab%2013/frontend/) | [Docker images](https://github.com/raheemxghumman?tab=packages&repo_name=FULL-STACK-LAB) |
|---|---|---|---|---|

The *Kashi Ghar* store from [Lab 12](../Lab%2012/) now runs in two Docker containers. A GitHub Actions pipeline tests every change, builds and scans the images, publishes them, deploys them to a staging machine, checks the running store, releases them, and then deploys the release to **Alternate Clouds**, where the store is live.

![The demo page, showing a real run of the pipeline](screenshots/pipeline.png)

## Deploy the store

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), running.

```bash
cd "Lab 13"
docker compose up -d --build --wait     # build the two images and start the store
```

Open **http://localhost:8085** and log in with `demo@kashighar.pk` / `demo1234`.

| Command | What it does |
|---|---|
| `docker compose up -d --pull always --no-build --wait` | Deploys the images released by the pipeline, without building anything |
| `node scripts/smoke.mjs` | Checks the running store the way the pipeline does |
| `docker compose logs -f` | Shows the logs |
| `docker compose down` | Stops the store. Accounts and orders are kept; add `-v` to delete them too |

To go back to an older version, set `IMAGE_TAG` to its commit or release number before deploying. `STORE_PORT` changes the port.

![The store running in Docker](screenshots/store-docker.png)

## The containers

```
browser ──► localhost:8085 ──► frontend container ──► backend container ──► volume
                               nginx, the pages        NestJS API            store-data
                               passes /api on          no open port          accounts, carts, orders
```

| | [Frontend image](frontend/Dockerfile) | [Backend image](backend/Dockerfile) |
|---|---|---|
| Stage 1 | Installs axios from npm | Compiles the TypeScript |
| Final stage | `nginx:stable-alpine` with the pages | `node:24-alpine` with the compiled code and production packages only |
| Security updates | Installed at every build | Installed at every build |
| Runs as | `nginx` (not root) | `node` (not root) |
| Health check | The store page | `GET /health` |

[`compose.yml`](compose.yml) connects them:

- The frontend starts only after the backend is healthy.
- Only the frontend has an open port.
- Both containers are read-only, apart from the data volume and nginx's temporary files.
- nginx and the API share one address, so axios needs no CORS here.
- Containers restart by themselves after a crash.

## The CI/CD pipeline

The workflow is in [`.github/workflows/lab-13-ci-cd.yml`](../.github/workflows/lab-13-ci-cd.yml), because GitHub only runs workflows from that folder. It starts on every push that changes the application.

```
 push ──► Test backend ──┐
          Test frontend ─┼─► Build backend image ──┐
          Check Docker ──┘   Build frontend image ─┴─► Deploy to staging ──► Release ──► Deploy to production
          files              scan, publish              check like a customer   tag "latest"   Alternate Clouds, checked again
```

| Stage | What happens | It stops the release when |
|---|---|---|
| **Test** | 19 backend tests, 9 axios tests and `npm audit` | a test fails, or a package has a serious known problem |
| **Check Docker files** | Hadolint and `docker compose config` | a file is wrong or breaks good practice |
| **Build and scan** | Builds both images, scans them with Grype, and publishes them to the GitHub Container Registry under the commit's id | an image has a critical vulnerability that already has a fix |
| **Deploy to staging** | Starts the published images on a fresh machine with `compose.yml`. [`smoke.mjs`](scripts/smoke.mjs) opens the store, logs in, and places and cancels an order. Then the containers are replaced, and it checks that the order is still saved | any check fails |
| **Release** | Gives the same tested images the tags `latest` and `1.<run number>` | – |
| **Deploy to production** | Deploys the images of this commit to the two services on Alternate Clouds, then runs [`smoke.mjs`](scripts/smoke.mjs) against the live store and checks its version | the deploy or any check fails |

- **Build once:** the image that was scanned and tested is the one that is released. It is never built again.
- **Version check:** `/health` returns the commit the image was built from, and the smoke test compares it.
- **Pull requests** are tested, built and scanned, but not published or deployed.
- **Safety:** each job gets only the permissions it needs, there are no stored passwords, and every action is pinned to an exact commit.

### The pipeline catching real problems

The first runs failed, and both problems were real:

1. **Test stage:** the test command worked with Node 26 on my computer but not with Node 24, the version in the image.
2. **Scan stage:** the first nginx base image was two months old and had critical vulnerabilities. I changed to the official `nginx` image, and both images now install the latest security updates each time they are built.

### Where it is deployed

**Production: Alternate Clouds.** The store is live at **https://kashi-ghar-store-app.alternatefutures.ai**.

| Service on Alternate Clouds | Image | Address |
|---|---|---|
| `kashi-ghar-store` | the frontend image (nginx) | https://kashi-ghar-store-app.alternatefutures.ai |
| `store-backend` | the backend image (NestJS) | https://store-backend-app.alternatefutures.ai |

On a cloud the two containers do not share a Docker network, so the frontend gets the backend's address as `BACKEND_URL` and nginx passes `/api` to it ([`start-nginx.sh`](frontend/start-nginx.sh)). Without `BACKEND_URL` it uses `backend:3000`, as in `compose.yml`. Each deployment has a spending limit of 1 USD and stops by itself after 7 days.

The pipeline logs in with the secret `AF_TOKEN` (a personal access token) and finds the services through the repository variables `AF_PROJECT_ID`, `AF_BACKEND_SERVICE`, `AF_FRONTEND_SERVICE` and `STORE_URL`. The same deploy by hand:

```bash
npx @alternatefutures/acc services deploy <service id> --image ghcr.io/raheemxghumman/kashi-ghar-frontend:<commit>
```

**Staging** is a temporary machine from GitHub, which is removed after the checks. The released images also run on any computer with Docker, using the command at the top. The store demo on GitHub Pages uses a stand-in API in the browser, as in Lab 12.

![The store running on Alternate Clouds](screenshots/store-cloud.png)

## Structure

```
.github/workflows/lab-13-ci-cd.yml    the pipeline
Lab 13/
├── compose.yml                       the two containers and the data volume
├── backend/Dockerfile                NestJS API image
├── frontend/Dockerfile, nginx.conf   store image
├── scripts/smoke.mjs                 checks a running store
├── index.html, assets/               demo page with the live pipeline
└── docs/                             Swagger page, saved pipeline run
```

Without Docker, `npm run setup` and `npm run dev` start the store as in Lab 12.
