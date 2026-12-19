# Kashi Ghar API (NestJS). Built in two stages, so the final image has no TypeScript or dev packages.

# --- 1. compile the TypeScript
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# --- 2. the image that runs
FROM node:24-alpine AS runtime
# install the security updates that are newer than the base image
RUN apk upgrade --no-cache
WORKDIR /app
ENV NODE_ENV=production DB_FILE=/app/data/db.json
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# the data folder belongs to the normal user "node"; compose mounts a volume here
RUN mkdir data && chown node:node data
USER node
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --start-interval=1s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "dist/main.js"]
