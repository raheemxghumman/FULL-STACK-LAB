# Kashi Ghar store: the pages, served by nginx, which also passes /api on to the backend.

# --- 1. get axios from npm, at the version in package-lock.json
FROM node:24-alpine AS packages
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# --- 2. the image that runs (this nginx runs as a normal user, not root)
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
COPY --from=packages /app/node_modules/axios/dist/esm/axios.min.js /usr/share/nginx/html/js/vendor/axios.min.js
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
