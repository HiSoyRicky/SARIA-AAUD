ARG NODE_IMAGE=node:22.24.0-alpine3.25@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498

FROM ${NODE_IMAGE} AS dependencies

WORKDIR /workspace

# Install only the backend workspace from the checked-in root lockfile.
COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
RUN npm ci --workspace apps/backend --include-workspace-root=false

COPY apps/backend/prisma ./apps/backend/prisma
RUN npm exec --workspace apps/backend -- prisma generate --schema=prisma/schema.prisma
RUN DATABASE_URL=postgresql://build:build-only@127.0.0.1:5432/build \
    npm exec --workspace apps/backend -- prisma validate --schema=prisma/schema.prisma

FROM dependencies AS migrate

ENV NODE_ENV=production
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm
USER node

CMD ["node", "node_modules/prisma/build/index.js", "migrate", "deploy", "--schema=apps/backend/prisma/schema.prisma"]

FROM dependencies AS production-dependencies

RUN npm prune --workspace apps/backend --omit=dev --include-workspace-root=false

FROM ${NODE_IMAGE} AS runtime

ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app

COPY --from=production-dependencies --chown=node:node /workspace/node_modules ./node_modules
COPY --chown=node:node apps/backend/package.json ./package.json
COPY --chown=node:node apps/backend/src ./src
COPY --chown=node:node apps/backend/prisma ./prisma

RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm

USER node

EXPOSE 3000
CMD ["node", "src/Server.js"]
