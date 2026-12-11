ARG NODE_IMAGE=node:22.24.0-alpine3.25@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498
ARG NGINX_IMAGE=nginx:1.31.11-alpine3.24@sha256:05bbdd396baa23e1a0d84ea5d8794b5fc2ff3f1039570159041fd859d7fec96e

FROM ${NODE_IMAGE} AS builder

WORKDIR /workspace

# Use the same workspace lockfile as local and CI installs.
COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
RUN npm ci --workspace apps/frontend --include-workspace-root=false

COPY apps/frontend ./apps/frontend
RUN npm run build --workspace apps/frontend

FROM ${NGINX_IMAGE} AS nginx-base

# The upstream tag was published before Alpine released the fixed BusyBox build.
RUN apk upgrade --no-cache

FROM nginx-base AS runtime

COPY --from=builder /workspace/apps/frontend/dist /usr/share/nginx/html
COPY infrastructure/docker/default.conf /etc/nginx/conf.d/default.conf

# Nginx only serves static files and proxies requests; it does not need root.
RUN mkdir -p /var/cache/nginx /run \
    && touch /run/nginx.pid \
    && chown -R 101:101 /var/cache/nginx /usr/share/nginx/html \
    && chown 101:101 /run/nginx.pid

USER 101:101

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]

FROM nginx-base AS files-runtime

USER 101:101

EXPOSE 8081
CMD ["nginx", "-g", "daemon off;"]
