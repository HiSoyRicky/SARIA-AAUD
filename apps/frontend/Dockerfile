ARG NODE_IMAGE=node:22.23.5-alpine3.25
ARG NGINX_IMAGE=nginx:1.31.9-alpine3.24

FROM ${NODE_IMAGE} AS builder

WORKDIR /workspace

# Use the same workspace lockfile as local and CI installs.
COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
RUN npm ci --workspace apps/frontend --include-workspace-root=false

COPY apps/frontend ./apps/frontend
RUN npm run build --workspace apps/frontend

FROM ${NGINX_IMAGE} AS runtime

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
