# Kashi Ghar store: the pages, served by nginx, which also passes /api on to the backend.

# --- 1. get axios from npm, at the version in package-lock.json
FROM node:24-alpine AS packages
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# --- 2. the image that runs
FROM nginx:stable-alpine AS runtime
# install the security updates that are newer than the base image
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/nginx.conf
COPY --chmod=755 start-nginx.sh /usr/local/bin/start-nginx.sh
COPY . /usr/share/nginx/html
COPY --from=packages /app/node_modules/axios/dist/esm/axios.min.js /usr/share/nginx/html/js/vendor/axios.min.js
# not root; nginx.conf uses port 8080 and writes only to /tmp
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
# BACKEND_URL (optional) tells nginx where the API is when the backend is not the "backend" container
ENTRYPOINT ["/usr/local/bin/start-nginx.sh"]
